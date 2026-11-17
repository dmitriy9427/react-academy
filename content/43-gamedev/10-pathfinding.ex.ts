import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общие куски кода. Карта — массив строк: '.' пол (цена 1), '~' болото (цена 5), '#' стена; клетка (x, y) — grid[y][x].
const MAP = `
const SWAMP = 5;
const passable = (grid, x, y) => y >= 0 && y < grid.length && x >= 0 && x < grid[0].length && grid[y][x] !== '#';
const costOf = (grid, x, y) => (grid[y][x] === '~' ? SWAMP : 1);
`;

const NEIGHBORS = `
// Соседи: →, ↓, ←, ↑, потом ↘, ↙, ↖, ↗; по диагонали — только если обе клетки по сторонам проходимы.
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
function neighbors(grid, x, y, diagonal) {
  const out = [];
  for (let k = 0; k < (diagonal ? 8 : 4); k++) {
    const [dx, dy] = DIRS[k];
    const nx = x + dx, ny = y + dy;
    if (!passable(grid, nx, ny)) continue;
    if (dx !== 0 && dy !== 0 && (!passable(grid, x + dx, y) || !passable(grid, x, y + dy))) continue;
    out.push({ x: nx, y: ny, step: dx !== 0 && dy !== 0 ? Math.SQRT2 : 1 });
  }
  return out;
}
`;

const HEAP = `
// Двоичная куча: less(a, b) — «a выходит раньше b». push(v), pop() → самый ранний (undefined, если пусто), size().
function createHeap(less) {
  const a = [];
  return {
    size: () => a.length,
    peek: () => a[0],
    push(v) {
      a.push(v);
      let i = a.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (!less(a[i], a[p])) break;
        [a[i], a[p]] = [a[p], a[i]];
        i = p;
      }
    },
    pop() {
      if (a.length === 0) return undefined;
      const top = a[0], last = a.pop();
      if (a.length > 0) {
        a[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < a.length && less(a[l], a[m])) m = l;
          if (r < a.length && less(a[r], a[m])) m = r;
          if (m === i) break;
          [a[i], a[m]] = [a[m], a[i]];
          i = m;
        }
      }
      return top;
    },
  };
}
`;

const HEUR = `
const manhattan = (dx, dy) => Math.abs(dx) + Math.abs(dy);
const octile = (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy)) + (Math.SQRT2 - 1) * Math.min(Math.abs(dx), Math.abs(dy));
`;

const ASTAR = `
function astar(grid, start, goal, opts = {}) {
  const diagonal = opts.diagonal || false, h = opts.h || manhattan, weight = opts.weight ?? 1;
  const W = grid[0].length;
  const key = (x, y) => y * W + x;
  const g = new Map(), parent = new Map(), closed = new Set();
  // При равных f — клетка ближе к цели (меньше h), при равных и h — кто раньше положен.
  const open = createHeap((a, b) => Math.abs(a.f - b.f) > 1e-9 ? a.f < b.f : Math.abs(a.h - b.h) > 1e-9 ? a.h < b.h : a.seq < b.seq);
  let seq = 0, expanded = 0;
  const t = key(goal[0], goal[1]);
  g.set(key(start[0], start[1]), 0);
  const h0 = h(goal[0] - start[0], goal[1] - start[1]);
  open.push({ x: start[0], y: start[1], f: weight * h0, h: h0, seq: seq++ });
  while (open.size() > 0) {
    const cur = open.pop();
    const ck = key(cur.x, cur.y);
    if (closed.has(ck)) continue; // устаревшая запись: клетку уже раскрыли дешевле
    closed.add(ck);
    expanded++;
    if (ck === t) {
      const path = [];
      for (let k = t; k !== undefined; k = parent.get(k)) path.push([k % W, Math.floor(k / W)]);
      path.reverse();
      return { path, cost: g.get(t), expanded };
    }
    for (const n of neighbors(grid, cur.x, cur.y, diagonal)) {
      const nk = key(n.x, n.y);
      if (closed.has(nk)) continue;
      const ng = g.get(ck) + costOf(grid, n.x, n.y) * n.step;
      if (ng >= (g.get(nk) ?? Infinity)) continue;
      g.set(nk, ng);
      parent.set(nk, ck);
      const hn = h(goal[0] - n.x, goal[1] - n.y);
      open.push({ x: n.x, y: n.y, f: ng + weight * hn, h: hn, seq: seq++ });
    }
  }
  return { path: [], cost: Infinity, expanded };
}
`;

// Сцена для превью: карта 20×11 клеток по 24 px (480×264), строка текста внизу (холст 480×300).
const DRAW = `
const CELL = 24;
const DEMO = [
  '....................',
  '..####.......~~~....',
  '.....#.......~~~....',
  '.....#..###..~~~.#..',
  '.....#....#......#..',
  '..........#..#####..',
  '.###......#.........',
  '...#..~~~.#....#....',
  '...#..~~~.....##....',
  '...#..........#.....',
  '....................',
];
function drawMap(grid) {
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  for (let y = 0; y < grid.length; y++)
    for (let x = 0; x < grid[0].length; x++) {
      const ch = grid[y][x];
      ctx.fillStyle = ch === '#' ? '#475569' : ch === '~' ? '#1d3b2c' : '#171c27';
      ctx.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
    }
}
function drawPath(path, color, lw = 3) {
  if (!path || path.length < 2) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.beginPath();
  path.forEach(([x, y], k) => (k ? ctx.lineTo(x * CELL + CELL / 2, y * CELL + CELL / 2) : ctx.moveTo(x * CELL + CELL / 2, y * CELL + CELL / 2)));
  ctx.stroke();
}
function dot(c, color, label) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(c[0] * CELL + CELL / 2, c[1] * CELL + CELL / 2, CELL * 0.38, 0, Math.PI * 2);
  ctx.fill();
  if (label) {
    ctx.fillStyle = '#0b0e14';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(label, c[0] * CELL + CELL / 2 - 4, c[1] * CELL + CELL / 2 + 4);
  }
}
const mouseCell = () => [Math.max(0, Math.min(19, Math.floor(mouse.x / CELL))), Math.max(0, Math.min(10, Math.floor(mouse.y / CELL)))];
function caption(a, b) {
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px sans-serif';
  ctx.fillText(a, 8, 281);
  if (b) ctx.fillText(b, 8, 296);
}
`;

// Помощники тестов: свои имена, чтобы не столкнуться с кодом ученика (код и тесты — в одной области видимости).
const TESTLIB = `
const refPass = (g, x, y) => y >= 0 && y < g.length && x >= 0 && x < g[0].length && g[y][x] !== '#';
const refCost = (g, x, y) => (g[y][x] === '~' ? 5 : 1);
function refNb(g, x, y, diag) {
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]], out = [];
  for (let k = 0; k < (diag ? 8 : 4); k++) {
    const [dx, dy] = D[k];
    if (!refPass(g, x + dx, y + dy)) continue;
    if (dx && dy && (!refPass(g, x + dx, y) || !refPass(g, x, y + dy))) continue;
    out.push([x + dx, y + dy, dx && dy ? Math.SQRT2 : 1]);
  }
  return out;
}
// Эталон: Беллман — Форд (все рёбра, пока что-то меняется) — медленно, но очевидно верно. Цены от (sx, sy) до всех клеток.
function refDist(g, sx, sy, diag, flat = false) {
  const d = g.map((r) => r.split('').map(() => Infinity));
  d[sy][sx] = 0;
  for (let changed = true; changed; ) {
    changed = false;
    for (let y = 0; y < g.length; y++)
      for (let x = 0; x < g[0].length; x++)
        if (d[y][x] < Infinity)
          for (const [nx, ny, st] of refNb(g, x, y, diag)) {
            const v = d[y][x] + (flat ? 1 : refCost(g, nx, ny) * st);
            if (v < d[ny][nx] - 1e-9) { d[ny][nx] = v; changed = true; }
          }
  }
  return d;
}
function refValid(g, path, diag) {
  for (let i = 1; i < path.length; i++)
    if (!refNb(g, path[i - 1][0], path[i - 1][1], diag).some(([x, y]) => x === path[i][0] && y === path[i][1])) return false;
  return true;
}
const refPathCost = (g, path) => path.slice(1).reduce((s, [x, y], i) => s + refCost(g, x, y) * (x !== path[i][0] && y !== path[i][1] ? Math.SQRT2 : 1), 0);
const REF_SMALL = ['.......', '...#...', '...#...', '...#...', '.......'];
const REF_WALL = [
  '..................', '..................', '.........#........', '.........#........', '.........#........', '.........#........',
  '.........#........', '.........#........', '.........#........', '..................', '..................',
];
const REF_MAZE = [
  '..................', '.####.#####.####..', '.#..........#.....', '.#.######.#.#.###.', '...#....#.#...#...', '...#.##.#.####....',
  '...#..#...#....#..', '.#.####.###.##.#..', '.#......#....#....', '.########.##.####.', '..................',
];
const REF_SWAMP = [
  '..................', '..................', '.......~~~~.......', '.......~~~~.......', '.......~~~~.......', '.......~~~~.......',
  '.......~~~~.......', '.......~~~~.......', '.......~~~~.......', '..................', '..................',
];
function refRandom(seed, w = 14, h = 9) {
  let s = seed;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    if ((x === 0 && y === 0) || (x === w - 1 && y === h - 1)) return '.';
    const r = rnd();
    return r < 0.25 ? '#' : r < 0.4 ? '~' : '.';
  }).join(''));
}
`;

// ---------- Песочницы ----------

export const bfsWavePlay = playground({
  id: 'game-pf-bfs-wave',
  title: 'BFS: волна по очереди. Щелчок — стена/пол, пробел — заново, D — диагонали',
  env: 'game',
  size: [480, 300],
  code: `${MAP}${NEIGHBORS}${DRAW}
const grid = DEMO.map((r) => r.replace(/~/g, '.')); // BFS цены не видит — болото убрано
const start = [1, 5];
let diagonal = false;
let dist, queue, head, timer;

function restart() {
  dist = grid.map((r) => r.split('').map(() => -1));
  dist[start[1]][start[0]] = 0;
  queue = [start];
  head = 0; // индекс начала очереди: shift() был бы O(n)
  timer = 0;
}
restart();

// Одна клетка из очереди: раскрыть, соседей без номера — в конец очереди с номером +1.
function stepBfs() {
  if (head >= queue.length) return;
  const [x, y] = queue[head++];
  for (const n of neighbors(grid, x, y, diagonal)) {
    if (dist[n.y][n.x] !== -1) continue;
    dist[n.y][n.x] = dist[y][x] + 1;
    queue.push([n.x, n.y]);
  }
}

addEventListener('mousedown', () => {
  const [x, y] = mouseCell();
  if (x === start[0] && y === start[1]) return;
  grid[y] = grid[y].slice(0, x) + (grid[y][x] === '#' ? '.' : '#') + grid[y].slice(x + 1);
  restart();
});
addEventListener('keydown', (e) => {
  if (e.code === 'Space') restart();
  if (e.code === 'KeyD') { diagonal = !diagonal; restart(); }
});

runGame({
  update(dt) {
    timer += dt;
    while (timer > 0.03) { timer -= 0.03; stepBfs(); }
  },
  draw() {
    drawMap(grid);
    ctx.font = '10px sans-serif';
    for (let y = 0; y < grid.length; y++)
      for (let x = 0; x < grid[0].length; x++) {
        const d = dist[y][x];
        if (d < 0) continue;
        // раскрытые — голубые, ещё в очереди — жёлтые; яркость по номеру слоя
        const inQueue = queue.slice(head).some(([qx, qy]) => qx === x && qy === y);
        ctx.fillStyle = inQueue ? 'rgba(234,179,8,0.55)' : 'hsla(195, 80%, ' + (55 - (d % 10) * 2) + '%, 0.45)';
        ctx.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillText(String(d), x * CELL + 5, y * CELL + 15);
      }
    dot(start, '#22c55e', 'S');
    caption('в очереди: ' + (queue.length - head) + ', раскрыто: ' + head + ', диагонали: ' + (diagonal ? 'да (D)' : 'нет (D)'),
      'число в клетке — шагов от старта; номера растут слоями: сначала все 1, потом все 2…');
  },
});
`,
});

export const smoothPlay = playground({
  id: 'game-pf-smooth',
  title: 'Путь по клеткам и «натянутая нить». Щелчок — новая цель, S — показать проверки видимости',
  env: 'game',
  size: [480, 300],
  code: `${MAP}${NEIGHBORS}${HEAP}${HEUR}${ASTAR}${DRAW}
const grid = DEMO;
const R = 0.3; // радиус юнита в клетках: проверяем видимость четырьмя углами его квадрата

// Видно ли из центра клетки a центр клетки b: идём по отрезку шагом 0,1 клетки и смотрим, не стена ли под углами юнита.
function clearLine(a, b) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1);
  for (let k = 0; k <= n; k++) {
    const t = n ? k / n : 0;
    const px = a[0] + (b[0] - a[0]) * t + 0.5, py = a[1] + (b[1] - a[1]) * t + 0.5;
    for (const [ox, oy] of [[-R, -R], [R, -R], [-R, R], [R, R]])
      if (!passable(grid, Math.floor(px + ox), Math.floor(py + oy))) return false;
  }
  return true;
}
// Натянуть нить: от опорной точки тянемся как можно дальше по пути, пока видно; не видно — предыдущая точка становится опорной.
function smooth(path) {
  if (path.length < 3) return path.slice();
  const out = [path[0]];
  let anchor = path[0];
  for (let k = 2; k < path.length; k++)
    if (!clearLine(anchor, path[k])) { anchor = path[k - 1]; out.push(anchor); }
  out.push(path[path.length - 1]);
  return out;
}
const len = (p) => p.slice(1).reduce((s, c, i) => s + Math.hypot(c[0] - p[i][0], c[1] - p[i][1]), 0);

let goal = [16, 0];
let raw = [], smoothed = [], showChecks = false;
const units = [
  { color: '#38bdf8', x: 0, y: 0, k: 1, t: 0, path: [] },
  { color: '#f97316', x: 0, y: 0, k: 1, t: 0, path: [] },
];
function plan() {
  raw = astar(grid, [1, 9], goal).path;
  smoothed = smooth(raw);
  units[0].path = raw; units[1].path = smoothed;
  for (const u of units) { u.x = 1.5 * CELL; u.y = 9.5 * CELL; u.k = 1; u.t = 0; }
}
plan();

addEventListener('mousedown', () => {
  const c = mouseCell();
  if (!passable(grid, c[0], c[1])) return;
  goal = c;
  plan();
});
addEventListener('keydown', (e) => { if (e.code === 'KeyS') showChecks = !showChecks; });

runGame({
  update(dt) {
    for (const u of units) {
      if (u.k >= u.path.length) continue;
      u.t += dt;
      let move = 90 * dt; // 90 px/с у обоих
      while (move > 0 && u.k < u.path.length) {
        const tx = u.path[u.k][0] * CELL + CELL / 2, ty = u.path[u.k][1] * CELL + CELL / 2;
        const d = Math.hypot(tx - u.x, ty - u.y);
        if (d <= move) { u.x = tx; u.y = ty; move -= d; u.k++; }
        else { u.x += ((tx - u.x) / d) * move; u.y += ((ty - u.y) / d) * move; move = 0; }
      }
    }
  },
  draw() {
    drawMap(grid);
    if (showChecks && smoothed.length > 1) {
      // лучи от каждой опорной точки ко всем дальнейшим клеткам пути: зелёный — видно, красный — нет
      ctx.lineWidth = 1;
      for (let a = 0; a < smoothed.length - 1; a++) {
        const from = smoothed[a];
        const i0 = raw.findIndex((c) => c[0] === from[0] && c[1] === from[1]);
        for (let k = i0 + 2; k < raw.length; k += 2) {
          ctx.strokeStyle = clearLine(from, raw[k]) ? 'rgba(34,197,94,0.35)' : 'rgba(239,68,68,0.25)';
          ctx.beginPath();
          ctx.moveTo(from[0] * CELL + CELL / 2, from[1] * CELL + CELL / 2);
          ctx.lineTo(raw[k][0] * CELL + CELL / 2, raw[k][1] * CELL + CELL / 2);
          ctx.stroke();
        }
      }
    }
    drawPath(raw, 'rgba(56,189,248,0.7)', 2);
    drawPath(smoothed, '#f97316', 3);
    for (const c of smoothed) dot(c, '#f97316');
    dot(goal, '#ef4444', 'G');
    for (const u of units) {
      ctx.fillStyle = u.color;
      ctx.beginPath();
      ctx.arc(u.x, u.y, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    const f = (v) => v.toFixed(1).replace('.', ',');
    caption('по клеткам (голубой): ' + Math.max(0, raw.length - 1) + ' шагов, ' + f(len(raw)) + ' клеток пути, ' + f(units[0].t) + ' с',
      'натянутая нить (оранжевый): ' + Math.max(0, smoothed.length - 1) + ' отрезков, ' + f(len(smoothed)) + ' клеток пути, ' + f(units[1].t) + ' с');
  },
});
`,
});

// ---------- Задачи ----------

export const neighborsTask = exercise({
  id: 'game-pf-neighbors',
  title: 'Соседи клетки: 4 или 8 направлений, без срезания углов',
  level: 'J',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * Карта — массив строк: '.' пол, '~' болото, '#' стена. Клетка (x, y) — это grid[y][x].
 * passable(grid, x, y) — уже есть: false за краем карты и в стене.
 *
 * neighbors(grid, x, y, diagonal) → массив { x, y, step } — куда можно шагнуть из (x, y).
 *   Порядок: → (x+1), ↓ (y+1), ←, ↑; если diagonal — дальше ↘ (+1, +1), ↙ (−1, +1), ↖ (−1, −1), ↗ (+1, −1).
 *   step — длина шага: 1 по стороне, Math.SQRT2 по диагонали.
 *   Срезать угол нельзя: шаг по диагонали разрешён, только если ОБЕ клетки по сторонам проходимы
 *   (для ↘ из (x, y) это (x + 1, y) и (x, y + 1)).
 */
${MAP}
function neighbors(grid, x, y, diagonal) {
  // твой код
}
`,
  solution: `
${MAP}${NEIGHBORS}`,
  demo: `${DRAW}
let demoDiag = true;
addEventListener('keydown', (e) => { if (e.code === 'KeyD') demoDiag = !demoDiag; });
runGame({
  update() {},
  draw() {
    drawMap(DEMO);
    const c = mouseCell();
    const list = neighbors(DEMO, c[0], c[1], demoDiag) || [];
    for (const n of list) {
      ctx.fillStyle = n.step > 1 ? 'rgba(234,179,8,0.5)' : 'rgba(56,189,248,0.5)';
      ctx.fillRect(n.x * CELL + 1, n.y * CELL + 1, CELL - 2, CELL - 2);
    }
    dot(c, '#22c55e');
    caption('клетка (' + c[0] + ', ' + c[1] + '): соседей ' + list.length + '. Наведи мышь; D — диагонали: ' + (demoDiag ? 'да' : 'нет'),
      'голубые — по стороне (шаг 1), жёлтые — по диагонали (шаг √2); у стены диагональ запрещена');
  },
});
`,
  tests: `
const at = (list) => list.map((n) => [n.x, n.y]);
it('в чистом поле: 4 соседа в порядке →, ↓, ←, ↑, шаг 1', () => {
  const g = ['...', '...', '...'];
  expect(neighbors(g, 1, 1, false)).toEqual([{ x: 2, y: 1, step: 1 }, { x: 1, y: 2, step: 1 }, { x: 0, y: 1, step: 1 }, { x: 1, y: 0, step: 1 }]);
});
it('с диагоналями — 8, диагональные с шагом √2, порядок ↘, ↙, ↖, ↗', () => {
  const r = neighbors(['...', '...', '...'], 1, 1, true);
  expect(at(r)).toEqual([[2, 1], [1, 2], [0, 1], [1, 0], [2, 2], [0, 2], [0, 0], [2, 0]]);
  expect(r.slice(4).every((n) => n.step === Math.SQRT2)).toBe(true);
});
it('край карты: из угла (0, 0) — 3 соседа', () => {
  expect(at(neighbors(['...', '...'], 0, 0, true))).toEqual([[1, 0], [0, 1], [1, 1]]);
});
it('в стену не шагают, болото — можно', () => {
  expect(at(neighbors(['.#.', '.~.', '...'], 1, 1, false))).toEqual([[2, 1], [1, 2], [0, 1]]);
});
it('угол не срезать: диагональ запрещена, если хоть одна клетка по сторонам — стена', () => {
  // из (1, 1): ← стена (0, 1), поэтому ↙ (0, 2) и ↖ (0, 0) запрещены, хотя сами клетки свободны
  expect(at(neighbors(['..', '#.', '..'], 1, 1, true))).toEqual([[1, 2], [1, 0]]);
  expect(at(neighbors(['.#', '..'], 0, 0, true))).toEqual([[0, 1]]);
  expect(at(neighbors(['.#', '..'], 0, 1, true))).toEqual([[1, 1], [0, 0]]);
});
`,
  hints: [
    'Заведи массив направлений [[1, 0], [0, 1], [−1, 0], [0, −1], [1, 1], [−1, 1], [−1, −1], [1, −1]] и бери первые 4 или все 8.',
    'Для диагонали (dx и dy оба не ноль) проверь ещё две клетки: passable(grid, x + dx, y) и passable(grid, x, y + dy).',
  ],
  walkthrough: {
    steps: [
      { title: 'Сетка — это граф', text: 'Вершины графа — проходимые клетки, рёбра — шаги между соседями. Алгоритмы поиска пути ничего не знают о сетке: они просят «дай соседей клетки» — и всё. Поэтому функция соседей — единственное место, где живут правила движения: 4 или 8 направлений, стены, углы, цена шага.' },
      { title: 'Направления и порядок', text: 'Порядок соседей не меняет длину кратчайшего пути, но решает, КАКОЙ из равных путей найдётся. Зафиксируй его — тогда поиск детерминирован, а тесты и повторы матча дают тот же путь.', code: `const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];\nfor (let k = 0; k < (diagonal ? 8 : 4); k++) {\n  const [dx, dy] = DIRS[k];\n  const nx = x + dx, ny = y + dy;\n  if (!passable(grid, nx, ny)) continue;\n  // ...\n}` },
      { title: 'Срезание углов', text: 'Без проверки по сторонам юнит проходит по диагонали между двумя стенами, касающимися углами, — сквозь щель нулевой ширины. Правило «обе клетки по сторонам свободны» запрещает и это, и «задевание» угла одной стены. Цена шага по диагонали — √2 ≈ 1,414: это длина диагонали квадрата со стороной 1.', code: `if (dx !== 0 && dy !== 0 && (!passable(grid, x + dx, y) || !passable(grid, x, y + dy))) continue;\nout.push({ x: nx, y: ny, step: dx !== 0 && dy !== 0 ? Math.SQRT2 : 1 });` },
    ],
    mistakes: [
      'Перепутать grid[x][y] и grid[y][x]: строка массива — это y, символ в строке — x.',
      'Проверять только целевую клетку диагонали — юнит протискивается между стенами, соприкасающимися углами.',
      'Цена диагонального шага 1 — путь «лесенкой» и путь по диагонали стоят одинаково, юниты ходят зигзагами.',
      'Не проверять края карты: grid[−1] — undefined, и grid[−1][x] бросает TypeError.',
    ],
  },
});

export const heuristicsTask = exercise({
  id: 'game-pf-heuristics',
  title: 'Эвристики: манхэттен, Чебышёв, октиль, евклид',
  level: 'J',
  starter: `
/**
 * Оценка расстояния до цели по разнице координат dx, dy (могут быть отрицательными).
 *   manhattan(dx, dy) — |dx| + |dy|: только шаги по сторонам.
 *   chebyshev(dx, dy) — max(|dx|, |dy|): диагональ стоит как сторона (1).
 *   octile(dx, dy)    — max + (√2 − 1) · min: диагональ стоит √2; точная цена на пустом поле с 8 направлениями.
 *   euclid(dx, dy)    — √(dx² + dy²): прямая линия.
 */
function manhattan(dx, dy) {}
function chebyshev(dx, dy) {}
function octile(dx, dy) {}
function euclid(dx, dy) {}
`,
  solution: `
const manhattan = (dx, dy) => Math.abs(dx) + Math.abs(dy);
const chebyshev = (dx, dy) => Math.max(Math.abs(dx), Math.abs(dy));
function octile(dx, dy) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  return Math.max(ax, ay) + (Math.SQRT2 - 1) * Math.min(ax, ay);
}
const euclid = (dx, dy) => Math.hypot(dx, dy);
`,
  tests: `
it('пример из урока: dx = 3, dy = 5', () => {
  expect(manhattan(3, 5)).toBe(8);
  expect(chebyshev(3, 5)).toBe(5);
  expect(octile(3, 5)).toBeCloseTo(6.2426, 4);
  expect(euclid(3, 5)).toBeCloseTo(5.831, 3);
});
it('знак не важен', () => {
  expect(manhattan(-3, 5)).toBe(8);
  expect(chebyshev(3, -5)).toBe(5);
  expect(octile(-5, -3)).toBeCloseTo(6.2426, 4);
  expect(euclid(-3, -4)).toBe(5);
});
it('по прямой (dy = 0) все равны |dx|, на месте — 0', () => {
  for (const f of [manhattan, chebyshev, octile, euclid]) {
    expect(f(-4, 0)).toBeCloseTo(4, 12);
    expect(f(0, 0)).toBe(0);
  }
});
it('чистая диагональ 4 × 4: октиль = 4√2, Чебышёв = 4, манхэттен = 8', () => {
  expect(octile(4, 4)).toBeCloseTo(4 * Math.SQRT2, 12);
  expect(euclid(4, 4)).toBeCloseTo(4 * Math.SQRT2, 12);
  expect(chebyshev(4, 4)).toBe(4);
  expect(manhattan(4, 4)).toBe(8);
});
it('порядок на любом (dx, dy): Чебышёв ≤ евклид ≤ октиль ≤ манхэттен', () => {
  for (let dx = -6; dx <= 6; dx++)
    for (let dy = -6; dy <= 6; dy++) {
      expect(chebyshev(dx, dy)).toBeLessThanOrEqual(euclid(dx, dy) + 1e-9);
      expect(euclid(dx, dy)).toBeLessThanOrEqual(octile(dx, dy) + 1e-9);
      expect(octile(dx, dy)).toBeLessThanOrEqual(manhattan(dx, dy) + 1e-9);
    }
});
`,
  hints: [
    'Сначала возьми модули: ax = Math.abs(dx), ay = Math.abs(dy).',
    'Октиль: идём min(ax, ay) шагов по диагонали (по √2) и остаток max − min по прямой: √2·min + (max − min) = max + (√2 − 1)·min.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что оценивает эвристика', text: 'h — сколько ещё идти от клетки до цели, если бы стен не было. Каждая формула — точная длина пути на пустом поле при своих правилах движения: манхэттен — только по сторонам, октиль — 8 направлений с диагональю √2, Чебышёв — 8 направлений с диагональю 1 (король в шахматах), евклид — по прямой в любую сторону.' },
      { title: 'Октиль на числах', text: 'dx = 3, dy = 5: три шага по диагонали сокращают обе разницы на 3, остаётся 2 по прямой. Цена 3·√2 + 2 = 4,243 + 2 = 6,243. Та же формула: max + (√2 − 1)·min = 5 + 0,414·3 = 6,243.', code: `const ax = Math.abs(dx), ay = Math.abs(dy);\nreturn Math.max(ax, ay) + (Math.SQRT2 - 1) * Math.min(ax, ay);` },
      { title: 'Порядок величин', text: 'Чебышёв (5) ≤ евклид (5,83) ≤ октиль (6,24) ≤ манхэттен (8) — всегда. Для A* это значит: при движении в 8 сторон с диагональю √2 октиль точный, евклид и Чебышёв недооценивают (допустимы, но раскрывают больше), а манхэттен переоценивает (8 > 6,24) — и A* может вернуть не кратчайший путь.' },
    ],
    mistakes: [
      'Забыть Math.abs — при цели левее или выше получаются отрицательные оценки.',
      'Октиль как √2·max — переоценка на всех не-диагональных направлениях.',
      'Евклид без корня (dx² + dy²) — это квадрат расстояния, он растёт слишком быстро и переоценивает.',
    ],
  },
});

export const bfsTask = exercise({
  id: 'game-pf-bfs',
  title: 'BFS: путь с наименьшим числом шагов',
  level: 'M',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * bfs(grid, start, goal, diagonal = false) → { path, expanded }
 *   Поиск в ширину. start и goal — [x, y]. Соседей даёт neighbors(grid, x, y, diagonal) (готова).
 *   path     — клетки [x, y] от start до goal включительно с наименьшим числом шагов (цены клеток не учитывать);
 *              [] — если пути нет.
 *   expanded — сколько клеток вынуто из очереди, вместе с самой целью: вынули цель — стоп.
 *   Клетку кладём в очередь один раз — при первой встрече, и сразу запоминаем, откуда пришли.
 *   Очередь — массив и индекс начала (shift() сдвигает весь массив).
 */
${MAP}${NEIGHBORS}
function bfs(grid, start, goal, diagonal = false) {
  // твой код
}
`,
  solution: `
${MAP}${NEIGHBORS}
function bfs(grid, start, goal, diagonal = false) {
  const W = grid[0].length;
  const key = (x, y) => y * W + x;
  const from = new Map([[key(start[0], start[1]), -1]]); // «откуда пришли»; заодно — «уже видели»
  const queue = [start];
  let head = 0;
  while (head < queue.length) {
    const [x, y] = queue[head++];
    if (x === goal[0] && y === goal[1]) {
      const path = [];
      for (let k = key(x, y); k !== -1; k = from.get(k)) path.push([k % W, Math.floor(k / W)]);
      return { path: path.reverse(), expanded: head };
    }
    for (const n of neighbors(grid, x, y, diagonal)) {
      const k = key(n.x, n.y);
      if (from.has(k)) continue;
      from.set(k, key(x, y));
      queue.push([n.x, n.y]);
    }
  }
  return { path: [], expanded: head };
}
`,
  demo: `${DRAW}
const demoStart = [1, 5];
let demoGoal = [18, 9], demoRes = { path: [], expanded: 0 }, demoDiag = false;
function demoRun() { demoRes = bfs(DEMO, demoStart, demoGoal, demoDiag) || { path: [], expanded: 0 }; }
demoRun();
addEventListener('mousedown', () => { const c = mouseCell(); if (passable(DEMO, c[0], c[1])) { demoGoal = c; demoRun(); } });
addEventListener('keydown', (e) => { if (e.code === 'KeyD') { demoDiag = !demoDiag; demoRun(); } });
runGame({
  update() {},
  draw() {
    drawMap(DEMO);
    drawPath(demoRes.path, '#38bdf8');
    dot(demoStart, '#22c55e', 'S');
    dot(demoGoal, '#ef4444', 'G');
    const p = demoRes.path;
    const cost = p.slice(1).reduce((s, [x, y], i) => s + costOf(DEMO, x, y) * (x !== p[i][0] && y !== p[i][1] ? Math.SQRT2 : 1), 0);
    caption('BFS: шагов ' + Math.max(0, p.length - 1) + ', раскрыто ' + demoRes.expanded + ', цена пути с болотом ' + cost.toFixed(1).replace('.', ','),
      'щёлкни — новая цель; D — диагонали (' + (demoDiag ? 'да' : 'нет') + '). Болото BFS не обходит — для него все шаги равны');
  },
});
`,
  tests: `${TESTLIB}
it('пример из урока: стена между S и G — путь снизу, 8 шагов, раскрыто 30', () => {
  const r = bfs(REF_SMALL, [1, 2], [5, 2]);
  expect(r.path).toEqual([[1, 2], [2, 2], [2, 3], [2, 4], [3, 4], [4, 4], [5, 4], [5, 3], [5, 2]]);
  expect(r.expanded).toBe(30);
});
it('старт = цель: путь из одной клетки, раскрыта 1', () => {
  expect(bfs(['...'], [1, 0], [1, 0])).toEqual({ path: [[1, 0]], expanded: 1 });
});
it('пути нет: [] и раскрыты все достижимые', () => {
  expect(bfs(['..#.', '..#.'], [0, 0], [3, 1])).toEqual({ path: [], expanded: 4 });
});
it('на картах урока — наименьшее число шагов, путь из соседних клеток', () => {
  for (const g of [REF_WALL, REF_MAZE, REF_SWAMP, refRandom(3), refRandom(8)])
    for (const diag of [false, true]) {
      const goal = [g[0].length - 1, g.length - 1];
      const best = refDist(g, 0, 0, diag, true)[goal[1]][goal[0]];
      const r = bfs(g, [0, 0], goal, diag);
      if (best === Infinity) { expect(r.path).toEqual([]); continue; }
      expect(r.path.length - 1).toBe(best);
      expect(r.path[0]).toEqual([0, 0]);
      expect(r.path[r.path.length - 1]).toEqual(goal);
      expect(refValid(g, r.path, diag)).toBe(true);
    }
});
it('болото BFS не видит: идёт напрямик (13 шагов, цена 29)', () => {
  const r = bfs(REF_SWAMP, [2, 5], [15, 5]);
  expect(r.path.length - 1).toBe(13);
  expect(refPathCost(REF_SWAMP, r.path)).toBe(29);
});
`,
  hints: [
    'Ключ клетки — число y · ширина + x: удобно для Map, и обратно: x = k % W, y = Math.floor(k / W).',
    'Map from: ключ клетки → ключ клетки, откуда пришли (у старта −1). Есть в Map — значит, уже видели, второй раз в очередь не класть.',
    'Путь — от цели по from назад до −1, потом reverse(). expanded — это и есть head в момент, когда вынули цель.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему очередь даёт кратчайший', text: 'Очередь — «первым пришёл, первым ушёл». Старт (0 шагов) кладёт соседей (1 шаг) в конец; пока все клетки с 1 шагом не вынуты, клетки с 2 шагами стоят за ними. Значит, клетки выходят слоями 0, 1, 2, …, и первая встреча с клеткой — по самому короткому пути. Поэтому «откуда пришли» записывают один раз — при первой встрече.' },
      { title: 'Очередь без shift', text: 'queue.shift() сдвигает все элементы — O(n) на каждый вынутый, O(n²) за поиск. Индекс head просто идёт вперёд; память освободится, когда поиск кончится.', code: `const queue = [start];\nlet head = 0;\nwhile (head < queue.length) {\n  const [x, y] = queue[head++];\n  // ...\n}` },
      { title: 'Восстановление пути', text: 'Каждая клетка знает только «родителя». От цели идём по родителям до старта и разворачиваем. На примере урока: цель (5, 2) ← (5, 3) ← (5, 4) ← … ← (2, 2) ← (1, 2).', code: `const path = [];\nfor (let k = key(x, y); k !== -1; k = from.get(k)) path.push([k % W, Math.floor(k / W)]);\nreturn { path: path.reverse(), expanded: head };` },
    ],
    mistakes: [
      'Помечать клетку «виденной» только при выемке из очереди: одна клетка попадает в очередь много раз, работа растёт в разы.',
      'Останавливаться, когда очередь пуста, а не когда вынули цель, — лишняя работа (тест считает expanded).',
      'Ключ клетки строкой x + "" + y: (1, 23) и (12, 3) дают одно и то же "123". Нужен разделитель или число y · W + x.',
      'Использовать BFS при разной цене клеток: он находит путь с наименьшим числом шагов, а не самый дешёвый — прямо через болото.',
    ],
  },
});

export const heapTask = exercise({
  id: 'game-pf-heap',
  title: '🔧 Двоичная куча для открытого списка',
  level: 'M',
  starter: `
/**
 * createHeap(less) — очередь с приоритетом на двоичной куче. less(a, b) → true, если a должен выйти раньше b.
 *   push(v)  — добавить;
 *   pop()    — вынуть и вернуть самый ранний (undefined, если пусто);
 *   peek()   — вернуть самый ранний, не вынимая (undefined, если пусто);
 *   size()   — сколько элементов.
 * Хранить в массиве: у элемента i дети 2i + 1 и 2i + 2, родитель — Math.floor((i − 1) / 2).
 * push — в конец и «всплыть», пока раньше родителя; pop — отдать a[0], последний поставить на его место и «утопить».
 * push и pop — O(log n) сравнений (тест считает вызовы less).
 */
function createHeap(less) {
  // твой код
}
`,
  solution: HEAP,
  tests: `
const drain = (h) => { const out = []; while (h.size() > 0) out.push(h.pop()); return out; };
it('числа выходят по возрастанию', () => {
  const h = createHeap((a, b) => a < b);
  [5, 3, 9, 1, 1, 7, 2, 8, 0, 6].forEach((v) => h.push(v));
  expect(h.size()).toBe(10);
  expect(h.peek()).toBe(0);
  expect(h.size()).toBe(10);
  expect(drain(h)).toEqual([0, 1, 1, 2, 3, 5, 6, 7, 8, 9]);
  expect(h.pop()).toBeUndefined();
  expect(h.peek()).toBeUndefined();
});
it('объекты с приоритетом f; pop и push вперемешку', () => {
  const h = createHeap((a, b) => a.f < b.f);
  h.push({ id: 'A', f: 6 }); h.push({ id: 'B', f: 4 }); h.push({ id: 'C', f: 8 });
  expect(h.pop().id).toBe('B');
  h.push({ id: 'D', f: 5 }); h.push({ id: 'E', f: 7 });
  expect(drain(h).map((v) => v.id)).toEqual(['D', 'A', 'E', 'C']);
});
it('только что положенный самый ранний — сразу наверху', () => {
  const h = createHeap((a, b) => a < b);
  h.push(5);
  h.push(1);
  expect(h.peek()).toBe(1);
  h.push(3); h.push(0);
  expect(h.pop()).toBe(0);
  expect(h.pop()).toBe(1);
});
it('1000 случайных — тот же порядок, что у sort', () => {
  let s = 7;
  const xs = Array.from({ length: 1000 }, () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) % 500);
  const h = createHeap((a, b) => a < b);
  xs.forEach((v) => h.push(v));
  expect(drain(h)).toEqual([...xs].sort((a, b) => a - b));
});
it('сравнений O(n log n), а не O(n²): 2000 push + 2000 pop', () => {
  let calls = 0;
  const h = createHeap((a, b) => { calls++; return a < b; });
  let s = 3;
  for (let i = 0; i < 2000; i++) h.push((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) % 100000);
  let prev = -1;
  for (let i = 0; i < 2000; i++) { const v = h.pop(); expect(v).toBeGreaterThanOrEqual(prev); prev = v; }
  expect(calls).toBeLessThan(40 * 2000);
});
`,
  hints: [
    'Всплытие: пока i > 0 и less(a[i], a[родитель]) — поменять местами и подняться: i = родитель.',
    'Утопление: из i и двух детей выбрать самый ранний m; если это i — стоп, иначе поменять a[i] и a[m] и продолжить с m.',
    'В pop не забудь случай одного элемента: после a.pop() массив пуст, на место a[0] ставить нечего.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем куча', text: 'Дейкстра и A* каждый шаг берут клетку с наименьшим приоритетом и кладут несколько новых. Массив с поиском минимума — O(n) на выемку; отсортированный массив — O(n) на вставку. Куча делает оба за O(log n): на открытом списке в 1 000 клеток это ~10 сравнений вместо ~1 000.' },
      { title: 'Свойство кучи', text: 'Каждый родитель «раньше» своих детей. Корень a[0] — самый ранний. Дерево хранится в массиве без указателей: дети i — 2i + 1 и 2i + 2. Высота — log₂ n, поэтому всплытие и утопление проходят не больше log₂ n уровней.', code: `push(v) {\n  a.push(v);\n  let i = a.length - 1;\n  while (i > 0) {\n    const p = (i - 1) >> 1;\n    if (!less(a[i], a[p])) break;\n    [a[i], a[p]] = [a[p], a[i]];\n    i = p;\n  }\n}` },
      { title: 'Выемка', text: 'Отдаём a[0]; на его место — последний элемент (он «большой» и тонет вниз). На каждом уровне сравниваем с двумя детьми и меняемся с более ранним — иначе родитель окажется позже другого ребёнка.', code: `const top = a[0], last = a.pop();\nif (a.length > 0) {\n  a[0] = last;\n  let i = 0;\n  for (;;) {\n    const l = 2 * i + 1, r = l + 1;\n    let m = i;\n    if (l < a.length && less(a[l], a[m])) m = l;\n    if (r < a.length && less(a[r], a[m])) m = r;\n    if (m === i) break;\n    [a[i], a[m]] = [a[m], a[i]];\n    i = m;\n  }\n}\nreturn top;` },
    ],
    mistakes: [
      'В pop ставить last на место a[0] без проверки длины — при одном элементе он возвращается обратно в кучу.',
      'Тонуть, меняясь с ЛЮБЫМ ребёнком, который раньше, — а не с самым ранним из двух: свойство кучи ломается.',
      'Сортировать массив после каждого push — O(n log n) на вставку; тест считает сравнения.',
      'Ждать от кучи стабильности: равные элементы выходят в любом порядке. Нужен порядок — добавь в less счётчик вставки (seq).',
    ],
  },
});

export const astarTask = exercise({
  id: 'game-pf-astar',
  title: '🔧 A*: открытый список, f = g + h, восстановление пути',
  level: 'S',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * astar(grid, start, goal, { diagonal = false, h = manhattan, weight = 1 } = {}) → { path, cost, expanded }
 *   Готовы: neighbors (→, ↓, ←, ↑, ↘, ↙, ↖, ↗), costOf (цена входа в клетку: пол 1, болото 5),
 *   createHeap(less) (push, pop, size), manhattan(dx, dy), octile(dx, dy).
 *   Цена шага в соседа n: costOf(grid, n.x, n.y) · n.step (step: 1 или √2).
 *   g — цена пути от старта, h(dx, dy) — оценка остатка (dx = goal[0] − x, dy = goal[1] − y), f = g + weight · h.
 *   Открытый список — куча по f; при равных f раньше клетка с меньшим h, при равных и h — кто раньше положен.
 *   Нашёлся путь дешевле в клетку — обновить g и родителя и положить её в кучу ещё раз;
 *   старая запись останется — при выемке уже раскрытую клетку пропускать.
 *   Стоп, когда вынули цель. expanded — сколько клеток раскрыто (вынуто и не пропущено), вместе с целью.
 *   path — от start до goal включительно ([] — пути нет); cost — цена пути (Infinity — пути нет).
 */
${MAP}${NEIGHBORS}${HEAP}${HEUR}
function astar(grid, start, goal, opts = {}) {
  const diagonal = opts.diagonal || false, h = opts.h || manhattan, weight = opts.weight ?? 1;
  // твой код
}
`,
  solution: `
${MAP}${NEIGHBORS}${HEAP}${HEUR}${ASTAR}`,
  demo: `${DRAW}
let demoDiag = false, demoW = 1, demoGoal = [18, 9], demoRes = { path: [], cost: Infinity, expanded: 0 };
const unit = { x: 1.5 * CELL, y: 5.5 * CELL, k: 1 };
function demoPlan() {
  const from = [Math.floor(unit.x / CELL), Math.floor(unit.y / CELL)];
  demoRes = astar(DEMO, from, demoGoal, { diagonal: demoDiag, h: demoDiag ? octile : manhattan, weight: demoW }) || demoRes;
  unit.k = 1;
}
demoPlan();
addEventListener('mousedown', () => { const c = mouseCell(); if (passable(DEMO, c[0], c[1])) { demoGoal = c; demoPlan(); } });
addEventListener('keydown', (e) => {
  if (e.code === 'KeyD') { demoDiag = !demoDiag; demoPlan(); }
  if (e.code === 'KeyW') { demoW = demoW === 1 ? 3 : 1; demoPlan(); }
});
runGame({
  update(dt) {
    const p = demoRes.path;
    if (!p || unit.k >= p.length) return;
    // скорость делим на цену клетки: по болоту юнит идёт в 5 раз медленнее
    const cx = Math.floor(unit.x / CELL), cy = Math.floor(unit.y / CELL);
    let move = (110 / costOf(DEMO, cx, cy)) * dt;
    const tx = p[unit.k][0] * CELL + CELL / 2, ty = p[unit.k][1] * CELL + CELL / 2;
    const d = Math.hypot(tx - unit.x, ty - unit.y);
    if (d <= move) { unit.x = tx; unit.y = ty; unit.k++; }
    else { unit.x += ((tx - unit.x) / d) * move; unit.y += ((ty - unit.y) / d) * move; }
  },
  draw() {
    drawMap(DEMO);
    drawPath(demoRes.path, '#f97316');
    dot(demoGoal, '#ef4444', 'G');
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(unit.x, unit.y, 8, 0, Math.PI * 2);
    ctx.fill();
    const c = demoRes.cost;
    caption('A*: шагов ' + Math.max(0, (demoRes.path || []).length - 1) + ', цена ' + (Number.isFinite(c) ? c.toFixed(2).replace('.', ',') : '—') + ', раскрыто ' + demoRes.expanded,
      'щёлкни — цель; D — диагонали (' + (demoDiag ? 'да, октиль' : 'нет, манхэттен') + '); W — вес h: ' + demoW);
  },
});
`,
  tests: `${TESTLIB}
it('пример из урока: путь в обход стены, цена 8, раскрыто не больше 13', () => {
  const r = astar(REF_SMALL, [1, 2], [5, 2]);
  expect(r.cost).toBe(8);
  expect(r.path[0]).toEqual([1, 2]);
  expect(r.path[r.path.length - 1]).toEqual([5, 2]);
  expect(r.path).toHaveLength(9);
  expect(r.expanded).toBeLessThanOrEqual(13);
});
it('болото: A* обходит его (цена 21), а не идёт напрямик (29)', () => {
  const r = astar(REF_SWAMP, [2, 5], [15, 5]);
  expect(r.cost).toBe(21);
  expect(refPathCost(REF_SWAMP, r.path)).toBe(21);
});
it('цена — как у эталона на 12 картах, с диагоналями и без; путь из соседних клеток', () => {
  const maps = [REF_WALL, REF_MAZE, REF_SWAMP, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((s) => refRandom(s))];
  for (const g of maps)
    for (const diag of [false, true]) {
      const goal = [g[0].length - 1, g.length - 1];
      const best = refDist(g, 0, 0, diag)[goal[1]][goal[0]];
      const r = astar(g, [0, 0], goal, { diagonal: diag, h: diag ? octile : manhattan });
      if (best === Infinity) { expect(r).toMatchObject({ path: [], cost: Infinity }); continue; }
      expect(r.cost).toBeCloseTo(best, 9);
      expect(refPathCost(g, r.path)).toBeCloseTo(best, 9);
      expect(refValid(g, r.path, diag)).toBe(true);
    }
});
it('эвристика экономит работу: стена 18×11 — раскрыто не больше 70 (Дейкстра — 178)', () => {
  const r = astar(REF_WALL, [3, 5], [14, 5]);
  expect(r.cost).toBe(19);
  expect(r.expanded).toBeLessThanOrEqual(70);
  const z = astar(REF_WALL, [3, 5], [14, 5], { h: () => 0 });
  expect(z.cost).toBe(19);
  expect(z.expanded).toBeGreaterThan(150);
});
it('вес 2 в лабиринте: раскрыто меньше, путь дороже (34 вместо 26)', () => {
  const s = [1, 5], t = [15, 5];
  const a = astar(REF_MAZE, s, t), b = astar(REF_MAZE, s, t, { weight: 2 });
  expect(a.cost).toBe(26);
  expect(b.cost).toBe(34);
  expect(b.expanded).toBeLessThan(a.expanded);
});
it('пути нет', () => {
  expect(astar(['.#.', '##.', '...'], [0, 0], [2, 2], { diagonal: true, h: octile })).toEqual({ path: [], cost: Infinity, expanded: 1 });
});
`,
  hints: [
    'Храни g и родителя в Map по ключу y · W + x, раскрытые — в Set closed. В кучу клади объекты { x, y, f, h, seq }.',
    'less: если |a.f − b.f| > 1e−9 — по f; иначе если h различаются — по h; иначе по seq (счётчик вставок).',
    'Цикл: вынуть; если в closed — continue; добавить в closed, expanded++; если цель — собрать путь; иначе по соседям: ng = g(текущей) + costOf · step; если ng < g(соседа) — обновить и положить в кучу.',
    'Путь: от цели по parent до старта (у старта родителя нет — undefined), потом reverse().',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Дейкстра раскрывает клетки по g — цене от старта, волна идёт во все стороны. A* добавляет h — оценку остатка — и раскрывает по f = g + h: «цена через эту клетку до цели, если дальше без препятствий». Клетки, уводящие от цели, получают большой f и ждут. Пока h не переоценивает, первая вынутая цель — с кратчайшим путём.' },
      { title: 'Открытый и закрытый списки', text: 'Открытый — куча кандидатов «уже знаем путь, ещё не раскрыли». Закрытый — раскрытые: их g окончательный. Нашёлся путь дешевле в клетку из открытого — не ищем её в куче (это O(n)), а кладём ещё раз; старая запись выйдет позже и будет пропущена по closed. Это «ленивое удаление».', code: `const cur = open.pop();\nconst ck = key(cur.x, cur.y);\nif (closed.has(ck)) continue;\nclosed.add(ck);\nexpanded++;` },
      { title: 'Релаксация соседа', text: 'Цена шага — цена клетки, в которую входим, умноженная на длину шага. Если новый g меньше известного — запоминаем g и родителя, кладём в кучу с f = g + weight · h.', code: `for (const n of neighbors(grid, cur.x, cur.y, diagonal)) {\n  const nk = key(n.x, n.y);\n  if (closed.has(nk)) continue;\n  const ng = g.get(ck) + costOf(grid, n.x, n.y) * n.step;\n  if (ng >= (g.get(nk) ?? Infinity)) continue;\n  g.set(nk, ng);\n  parent.set(nk, ck);\n  const hn = h(goal[0] - n.x, goal[1] - n.y);\n  open.push({ x: n.x, y: n.y, f: ng + weight * hn, h: hn, seq: seq++ });\n}` },
      { title: 'Равные f', text: 'На открытом поле десятки клеток имеют одинаковый f. Если среди равных брать клетку с меньшим h (ближе к цели), A* идёт к цели «носом», а не раскрывает всю полосу равных f. На стене урока: 62 раскрытия с этим правилом против 178 у Дейкстры.' },
    ],
    mistakes: [
      'Проверять «цель найдена» при добавлении в кучу, а не при выемке: путь через дорогую клетку может оказаться в куче раньше дешёвого.',
      'Не пропускать устаревшие записи — клетка раскрывается дважды, expanded растёт, а родитель может перезаписаться хуже.',
      'Считать цену шага по клетке, ИЗ которой идём, а не В которую, — тогда выход из болота стоит 5, а вход 1.',
      'Сравнивать f через ===: 1 + √2 + √2 и √2 + 1 + √2 могут отличаться в последнем бите. Сравнивай с допуском.',
    ],
  },
});

export const overestimateBug = exercise({
  id: 'game-pf-overestimate-bug',
  title: '🐞 Юниты ходят по диагонали, но путь не кратчайший',
  level: 'M',
  kind: 'bug',
  env: 'game',
  size: [480, 300],
  starter: `
// Юниты ходят в 8 направлений. Тестировщик пишет: «на некоторых картах юнит делает крюк — путь на 1–2 клетки длиннее,
// чем видно глазами». A* ниже — тот же, что в задаче выше, и он верный. Ищи ошибку в findPath.
${MAP}${NEIGHBORS}${HEAP}${HEUR}${ASTAR}
function findPath(grid, start, goal) {
  return astar(grid, start, goal, { diagonal: true, h: manhattan });
}
`,
  solution: `
${MAP}${NEIGHBORS}${HEAP}${HEUR}${ASTAR}
function findPath(grid, start, goal) {
  // С диагоналями манхэттен переоценивает (диагональ стоит √2, а он считает 2) — A* теряет гарантию кратчайшего.
  return astar(grid, start, goal, { diagonal: true, h: octile });
}
`,
  demo: `${DRAW}
const BUGMAP = ['......#', '..#....', '..#....', '....#..', '.##....'];
// эталон для сравнения — Дейкстра (h = 0) из того же astar
runGame({
  update() {},
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const S = 2;
    ctx.save();
    ctx.translate(60, 10);
    ctx.scale(S, S);
    drawMap(BUGMAP);
    const mine = findPath(BUGMAP, [0, 0], [6, 4]) || { path: [], cost: Infinity };
    const best = astar(BUGMAP, [0, 0], [6, 4], { diagonal: true, h: () => 0 });
    drawPath(best.path, '#22c55e', 4);
    drawPath(mine.path, '#ef4444', 2);
    dot([0, 0], '#38bdf8', 'S');
    dot([6, 4], '#f97316', 'G');
    ctx.restore();
    const f = (v) => (Number.isFinite(v) ? v.toFixed(2).replace('.', ',') : '—');
    caption('красный — findPath: ' + Math.max(0, mine.path.length - 1) + ' шагов, цена ' + f(mine.cost),
      'зелёный — кратчайший (Дейкстра): ' + (best.path.length - 1) + ' шагов, цена ' + f(best.cost));
  },
});
`,
  tests: `${TESTLIB}
it('карта из урока: кратчайший путь — 7 шагов, цена 4 + 3√2 ≈ 8,24', () => {
  const r = findPath(['......#', '..#....', '..#....', '....#..', '.##....'], [0, 0], [6, 4]);
  expect(r.cost).toBeCloseTo(4 + 3 * Math.SQRT2, 9);
  expect(r.path).toHaveLength(8);
});
it('цена — как у эталона на случайных картах', () => {
  for (const s of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    const g = refRandom(s);
    const goal = [g[0].length - 1, g.length - 1];
    const best = refDist(g, 0, 0, true)[goal[1]][goal[0]];
    const r = findPath(g, [0, 0], goal);
    if (best === Infinity) expect(r.path).toEqual([]);
    else expect(r.cost).toBeCloseTo(best, 9);
  }
});
it('и эвристика при этом работает: на стене раскрыто не больше 60 (Дейкстра — 164)', () => {
  const r = findPath(REF_WALL, [3, 5], [14, 5]);
  expect(r.cost).toBeCloseTo(3 + 8 * Math.SQRT2, 9);
  expect(r.expanded).toBeLessThanOrEqual(60);
});
`,
  hints: [
    'Сравни, сколько стоит шаг по диагонали в движении (n.step) и сколько за него «насчитывает» эвристика.',
    'Из (0, 0) в (1, 1): шаг по диагонали стоит √2 ≈ 1,41, а manhattan(1, 1) = 2. Оценка больше правды — эвристика недопустима.',
    'Нужна эвристика, точная на пустом поле при 8 направлениях с диагональю √2. Она уже есть в коде.',
  ],
  walkthrough: {
    steps: [
      { title: 'Симптом', text: 'Путь находится, он проходимый, но дороже кратчайшего: на карте урока 9 шагов и цена 9,41 вместо 7 шагов и 8,24. Значит, сам поиск работает, а ломается гарантия «первая вынутая цель — кратчайшая».' },
      { title: 'Причина — переоценка', text: 'Гарантия A* держится на допустимости: h(клетка) ≤ настоящей цене от клетки до цели. Манхэттен считает диагональный шаг за 2, а он стоит √2 ≈ 1,41. Клетки на настоящем кратчайшем пути получают завышенный f и ждут в куче, а цель тем временем вынимается через другой, более дорогой путь — и поиск останавливается.' },
      { title: 'Исправление', text: 'Октиль — точная цена на пустом поле при 8 направлениях: max + (√2 − 1)·min. Она никогда не больше настоящей цены (стены и болото только удорожают путь) и при этом ближе к правде, чем евклид или Чебышёв, — поэтому и раскрывает меньше.', code: `return astar(grid, start, goal, { diagonal: true, h: octile });` },
    ],
    mistakes: [
      'Поставить h = 0 — путь станет кратчайшим, но это Дейкстра: раскрытий втрое больше (тест на стене).',
      'Выключить диагонали, чтобы манхэттен стал допустимым, — меняется поведение юнитов, а баг был в эвристике.',
      'Умножить манхэттен на 0,5 «для надёжности» — допустимо, но оценка грубая: на стене раскрывается заметно больше клеток.',
    ],
  },
});

export const flowFieldTask = exercise({
  id: 'game-pf-flow-field',
  title: 'Поле потока: один поиск — путь для всех',
  level: 'S',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * flowField(grid, goal) → { dist, next }   (4 направления, без диагоналей)
 *   dist[y][x] — цена пути из (x, y) до goal: сумма costOf клеток, в которые входишь
 *                ((x, y) не считается, goal считается). У цели 0; у стен и недостижимых — Infinity.
 *   next[y][x] — [nx, ny]: сосед, в которого шагнуть из (x, y), чтобы идти к цели по кратчайшему:
 *                тот, у кого costOf(сосед) + dist(сосед) меньше всех (при равных — первый в порядке →, ↓, ←, ↑).
 *                У цели, стен и недостижимых — null.
 *   Считать Дейкстрой ОТ цели: из раскрытой клетки c её сосед n получает dist(c) + costOf(c) —
 *   ведь из n в c ты входишь в c.
 *   Готовы: neighbors, costOf, createHeap.
 */
${MAP}${NEIGHBORS}${HEAP}
function flowField(grid, goal) {
  // твой код
}
`,
  solution: `
${MAP}${NEIGHBORS}${HEAP}
function flowField(grid, goal) {
  const H = grid.length, W = grid[0].length;
  const dist = Array.from({ length: H }, () => new Array(W).fill(Infinity));
  const next = Array.from({ length: H }, () => new Array(W).fill(null));
  if (!passable(grid, goal[0], goal[1])) return { dist, next };
  dist[goal[1]][goal[0]] = 0;
  const open = createHeap((a, b) => a.d < b.d);
  open.push({ x: goal[0], y: goal[1], d: 0 });
  while (open.size() > 0) {
    const c = open.pop();
    if (c.d > dist[c.y][c.x]) continue; // устаревшая запись
    const enter = costOf(grid, c.x, c.y); // цена входа в c — из любого соседа
    for (const n of neighbors(grid, c.x, c.y, false)) {
      const nd = c.d + enter;
      if (nd < dist[n.y][n.x]) {
        dist[n.y][n.x] = nd;
        open.push({ x: n.x, y: n.y, d: nd });
      }
    }
  }
  // Направление: в соседа, через которого дешевле всего до цели.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (dist[y][x] === Infinity || dist[y][x] === 0) continue;
      let best = null, bv = Infinity;
      for (const n of neighbors(grid, x, y, false)) {
        const v = costOf(grid, n.x, n.y) + dist[n.y][n.x];
        if (v < bv) { bv = v; best = [n.x, n.y]; }
      }
      next[y][x] = best;
    }
  return { dist, next };
}
`,
  demo: `${DRAW}
let field = { dist: [], next: [] }, fGoal = [18, 9], showArrows = true;
function refield() { field = flowField(DEMO, fGoal) || field; }
refield();
let rs = 5;
const rnd = () => (rs = (Math.imul(rs, 1664525) + 1013904223) >>> 0) / 4294967296;
const crowd = [];
while (crowd.length < 150) {
  const x = Math.floor(rnd() * 20), y = Math.floor(rnd() * 11);
  if (DEMO[y][x] !== '#') crowd.push({ x: (x + 0.2 + rnd() * 0.6) * CELL, y: (y + 0.2 + rnd() * 0.6) * CELL });
}
addEventListener('mousedown', () => { const c = mouseCell(); if (passable(DEMO, c[0], c[1])) { fGoal = c; refield(); } });
addEventListener('keydown', (e) => { if (e.code === 'KeyA') showArrows = !showArrows; });
runGame({
  update(dt) {
    for (const u of crowd) {
      const cx = Math.floor(u.x / CELL), cy = Math.floor(u.y / CELL);
      const nx = field.next[cy] && field.next[cy][cx];
      if (!nx) continue;
      // к центру следующей клетки; по болоту — медленнее
      const tx = (nx[0] + 0.5) * CELL, ty = (nx[1] + 0.5) * CELL;
      const d = Math.hypot(tx - u.x, ty - u.y) || 1;
      const sp = 70 / costOf(DEMO, cx, cy);
      u.x += ((tx - u.x) / d) * sp * dt;
      u.y += ((ty - u.y) / d) * sp * dt;
    }
  },
  draw() {
    drawMap(DEMO);
    if (showArrows && field.next.length)
      for (let y = 0; y < 11; y++)
        for (let x = 0; x < 20; x++) {
          const n = field.next[y][x];
          if (!n) continue;
          const px = x * CELL + CELL / 2, py = y * CELL + CELL / 2;
          ctx.strokeStyle = 'rgba(148,163,184,0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px + (n[0] - x) * 8, py + (n[1] - y) * 8);
          ctx.stroke();
        }
    ctx.fillStyle = '#f97316';
    for (const u of crowd) ctx.fillRect(u.x - 2, u.y - 2, 4, 4);
    dot(fGoal, '#ef4444', 'G');
    caption('150 юнитов, один поиск от цели: каждый смотрит стрелку в своей клетке',
      'щёлкни — новая цель (поле пересчитывается один раз для всех); A — стрелки');
  },
});
`,
  tests: `${TESTLIB}
const SMALL = ['....', '.#~.', '....'];
it('пример из урока: цены до цели (3, 1)', () => {
  const { dist } = flowField(SMALL, [3, 1]);
  expect(dist).toEqual([[4, 3, 2, 1], [5, Infinity, 1, 0], [4, 3, 2, 1]]);
});
it('пример из урока: стрелки', () => {
  const { next } = flowField(SMALL, [3, 1]);
  expect(next.map((r) => r.length)).toEqual([4, 4, 4]);
  expect(next[1][3]).toBe(null);
  expect(next[1][1]).toBe(null);
  expect(next[1][2]).toEqual([3, 1]); // из болота — сразу в цель
  expect(next[0][2]).toEqual([3, 0]); // не через болото: 1 + 1 < 5 + 1
  expect(next[1][0]).toEqual([0, 2]); // равные: ↓ раньше ↑
  expect(next[0][0]).toEqual([1, 0]);
});
it('из любой клетки стрелки приводят к цели, и сумма цен = dist', () => {
  for (const g of [REF_MAZE, REF_SWAMP, refRandom(2), refRandom(5)]) {
    const goal = [g[0].length - 1, g.length - 1];
    const { dist, next } = flowField(g, goal);
    const ref = refDist(g, goal[0], goal[1], false);
    for (let y = 0; y < g.length; y++)
      for (let x = 0; x < g[0].length; x++) {
        // reverse: в refDist цена — вход в клетку от цели; для пути «к цели» — сумма входов по дороге
        if (ref[y][x] === Infinity) { expect(dist[y][x]).toBe(Infinity); expect(next[y][x]).toBe(null); continue; }
        let cx = x, cy = y, sum = 0, steps = 0;
        while ((cx !== goal[0] || cy !== goal[1]) && steps < 500) {
          const n = next[cy][cx];
          expect(Math.abs(n[0] - cx) + Math.abs(n[1] - cy)).toBe(1);
          [cx, cy] = n;
          sum += refCost(g, cx, cy);
          steps++;
        }
        expect(sum).toBe(dist[y][x]);
      }
  }
});
it('цена из клетки = цене кратчайшего пути от неё (эталон)', () => {
  const g = REF_SWAMP, goal = [15, 5];
  const { dist } = flowField(g, goal);
  for (const [x, y] of [[2, 5], [0, 0], [8, 5], [10, 10]]) expect(dist[y][x]).toBe(refDist(g, x, y, false)[goal[1]][goal[0]]);
});
it('цель в стене — всё Infinity и null', () => {
  const r = flowField(['.#', '..'], [1, 0]);
  expect(r.dist).toEqual([[Infinity, Infinity], [Infinity, Infinity]]);
  expect(r.next).toEqual([[null, null], [null, null]]);
});
`,
  hints: [
    'Это Дейкстра без цели: начинаешь от goal с dist 0 и раскрываешь всё. Ключ кучи — d.',
    'Из раскрытой клетки c сосед n получает c.d + costOf(grid, c.x, c.y): чтобы из n попасть в c, входишь в c.',
    'Устаревшая запись: если вынутый c.d больше dist[c.y][c.x] — пропусти.',
    'Стрелки — вторым проходом: для каждой достижимой не-цели выбрать соседа с наименьшим costOf(n) + dist(n), сравнение строгое (<) — тогда при равных останется первый.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '300 юнитов идут к одному игроку. A* для каждого — 300 поисков за кадр, и каждый раз почти одна и та же работа. Поле потока — один поиск от цели ко всем клеткам: в каждой клетке записано «сколько до цели» и «куда шагнуть». Юнит ничего не ищет — читает стрелку в своей клетке.' },
      { title: 'Обратная Дейкстра', text: 'Ищем от цели. Цена пути считается по клеткам, в которые входишь, поэтому, раскрыв клетку c, её соседу n записываем dist(c) + costOf(c): шаг n → c входит в c. На примере урока из болота (2, 1) в цель — 1 (входишь в пол цели), а в болото из (2, 0) — 5.', code: `const enter = costOf(grid, c.x, c.y);\nfor (const n of neighbors(grid, c.x, c.y, false)) {\n  const nd = c.d + enter;\n  if (nd < dist[n.y][n.x]) { dist[n.y][n.x] = nd; open.push({ x: n.x, y: n.y, d: nd }); }\n}` },
      { title: 'Стрелки', text: 'Из клетки шагаем в соседа, через которого до цели дешевле всего: costOf(сосед) + dist(сосед). Из (2, 0): вправо (3, 0) — 1 + 1 = 2, вниз в болото — 5 + 1 = 6. Идём вправо.', code: `for (const n of neighbors(grid, x, y, false)) {\n  const v = costOf(grid, n.x, n.y) + dist[n.y][n.x];\n  if (v < bv) { bv = v; best = [n.x, n.y]; }\n}` },
    ],
    mistakes: [
      'Прибавлять costOf(n) вместо costOf(c) — получается цена пути от цели к клетке, а не от клетки к цели: из болота выйти станет дорого, а войти дёшево.',
      'Выбирать стрелку по наименьшему dist(сосед) без цены входа: в болото с dist 1 юнит шагнёт охотнее, чем на пол с dist 2.',
      'Пересчитывать поле каждый кадр, хотя цель стоит на месте. Пересчёт — когда цель сменила клетку или поменялась карта.',
    ],
  },
});

// ---------- Predict и квизы ----------

export const heurPredict = predict({
  id: 'game-pf-heur-predict',
  level: 'J',
  code: `
const dx = 3, dy = 5;
const manhattan = Math.abs(dx) + Math.abs(dy);
const chebyshev = Math.max(dx, dy);
const octile = Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
const euclid = Math.hypot(dx, dy);
console.log(manhattan, chebyshev);
console.log(octile.toFixed(2), euclid.toFixed(2));
// юнит ходит в 8 сторон, диагональ стоит √2; стен нет — какая оценка равна настоящей цене?
console.log(octile.toFixed(2) === (3 * Math.SQRT2 + 2).toFixed(2));
`,
  expected: ['8 5', '6.24 5.83', 'true'],
});

export const bfsQuiz = quiz({
  id: 'game-pf-bfs-quiz',
  level: 'M',
  question: 'Когда BFS достаточно, а когда нужна Дейкстра или A*?',
  options: [
    { text: 'BFS даёт кратчайший путь, когда все шаги стоят одинаково (4 направления, без болот и дорог)', correct: true, explain: 'Очередь выдаёт клетки слоями по числу шагов, а при равной цене шага «меньше шагов» = «дешевле».' },
    { text: 'Если клетки разной цены (болото 5, пол 1), BFS может вернуть дорогой путь', correct: true, explain: 'На карте «болото» из урока: BFS — 13 шагов напрямик через болото, цена 29; Дейкстра — 21 шаг в обход, цена 21.' },
    { text: 'С диагоналями (√2) BFS всегда находит самый дешёвый путь', explain: 'Нет: BFS считает шаги, а диагональ дороже. 1 диагональ + 1 прямо (2,41) и 2 диагонали (2,83) — для BFS одинаковые 2 шага.' },
    { text: 'Дейкстра всегда раскрывает меньше клеток, чем BFS', explain: 'Нет: на ровной карте они раскрывают почти одно и то же (178 и 178 на «стене» урока), Дейкстра лишь дороже на куче. Меньше раскрывает A* — за счёт эвристики.' },
  ],
});

export const admissibleQuiz = quiz({
  id: 'game-pf-admissible-quiz',
  level: 'M',
  question: 'Юниты ходят в 8 направлений, диагональ стоит √2, пол — 1, болото — 5. Какие эвристики допустимы (никогда не больше настоящей цены)?',
  options: [
    { text: 'Октиль: max + (√2 − 1)·min', correct: true, explain: 'Это точная цена на пустом поле из одного пола. Стены и болото только удорожают путь — оценка остаётся снизу.' },
    { text: 'Евклид: √(dx² + dy²)', correct: true, explain: 'Прямая — самый короткий путь вообще, сеточный путь не короче. Допустим, но грубее октиля — раскрывает больше.' },
    { text: 'Ноль', correct: true, explain: 'Допустим (0 ≤ всего), но это Дейкстра — эвристика ничего не подсказывает.' },
    { text: 'Манхэттен: |dx| + |dy|', explain: 'Для (1, 1) даёт 2, а шаг по диагонали стоит 1,41. Переоценка — A* может вернуть не кратчайший путь (🐞-задача урока).' },
    { text: 'Октиль × 5 — «болото же стоит 5»', explain: 'Переоценивает везде, где путь идёт по полу. Это взвешенный A*: быстрее, но без гарантии кратчайшего.' },
  ],
});

export const flowQuiz = quiz({
  id: 'game-pf-flow-quiz',
  level: 'S',
  question: 'В стратегии 400 юнитов идут к одной базе через карту 200×200 клеток. Что разумно?',
  options: [
    { text: 'Одно поле потока от базы: поиск один раз, юниты читают стрелку своей клетки', correct: true, explain: 'Обратная Дейкстра от цели раскрывает карту один раз (40 000 клеток), а не 400 раз по A*. Пересчёт — только когда база или карта поменялись.' },
    { text: 'A* для каждого юнита каждый кадр', explain: '400 поисков × 60 кадров в секунду. Даже если поиск — доли миллисекунды, это сотни миллисекунд работы в секунду. Путь пересчитывают по событию, а не каждый кадр.' },
    { text: 'Один A* для «вожака», остальные идут за ним', explain: 'Работает для отряда, который держится вместе. Юниты, разбросанные по карте, сначала должны дойти до вожака — им нужен свой путь.' },
    { text: 'Поле потока подходит и когда у каждого юнита своя цель', explain: 'Нет: поле считается для одной цели. 400 разных целей — 400 полей, это дороже 400 A*. Здесь — A*, растянутый на несколько кадров, и кэш путей.' },
  ],
});
