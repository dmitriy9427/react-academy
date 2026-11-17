import { exercise, playground, predict, quiz } from '../../src/data/types';

// Урок 43/12 — процедурная генерация. Алгоритмы совпадают с моделью визуализации
// src/components/viz/game/procgen.ts (тест procgen.test.ts сверяет решения ниже с моделью на многих зёрнах).

const MULBERRY = `
// mulberry32: состояние — одно 32-битное целое; каждый вызов next() — число в [0, 1).
function mulberry32(seed) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
`;

const RNG_FNS = `
function createRng(seed) {
  const next = mulberry32(seed);
  return {
    next,
    int: (a, b) => a + Math.floor(next() * (b - a + 1)), // целое от a до b включительно
    range: (a, b) => a + next() * (b - a),               // дробное в [a, b)
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}

// Фишер — Йетс: с конца; элемент i меняется со случайным из 0…i (включая себя). Исходный массив не трогаем.
function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
`;

const RNG = MULBERRY + RNG_FNS;

const HASH = `
// Хеш двух целых координат и зерна → [0, 1). Чистая функция: не важно, в каком порядке её вызывают.
function hash2(x, y, seed) {
  let h = (seed | 0) ^ Math.imul(x | 0, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= Math.imul(y | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
`;

const BSP = `
function bsp(w, h, rng, opts = {}) {
  const minLeaf = opts.minLeaf ?? 8, minRoom = opts.minRoom ?? 3, margin = opts.margin ?? 1;
  const leaves = [];
  // 1. Деление: поперёк длинной стороны; если её не разрезать — поперёк другой; обе короче 2·minLeaf — лист.
  function split(n) {
    const canX = n.w >= 2 * minLeaf, canY = n.h >= 2 * minLeaf;
    let dir = null;
    if (canX && (n.w >= n.h || !canY)) dir = 'x';
    else if (canY) dir = 'y';
    if (!dir) { leaves.push(n); return; }
    const at = rng.int(minLeaf, (dir === 'x' ? n.w : n.h) - minLeaf);
    if (dir === 'x') { n.a = { x: n.x, y: n.y, w: at, h: n.h }; n.b = { x: n.x + at, y: n.y, w: n.w - at, h: n.h }; }
    else { n.a = { x: n.x, y: n.y, w: n.w, h: at }; n.b = { x: n.x, y: n.y + at, w: n.w, h: n.h - at }; }
    split(n.a);
    split(n.b);
  }
  const root = { x: 0, y: 0, w, h };
  split(root);
  // 2. Комната в каждом листе: отступ margin от краёв, сторона от minRoom до «сколько влезает».
  const rooms = [];
  for (const leaf of leaves) {
    const rw = rng.int(minRoom, leaf.w - 2 * margin);
    const rh = rng.int(minRoom, leaf.h - 2 * margin);
    const rx = rng.int(leaf.x + margin, leaf.x + leaf.w - margin - rw);
    const ry = rng.int(leaf.y + margin, leaf.y + leaf.h - margin - rh);
    leaf.room = { x: rx, y: ry, w: rw, h: rh };
    rooms.push(leaf.room);
  }
  // 3. Коридоры снизу вверх: в узле — пара комнат (из a × из b) с ближайшими центрами, излом по монетке.
  const corridors = [];
  const center = (r) => [r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2)];
  const roomsIn = (n) => (n.room ? [n.room] : [...roomsIn(n.a), ...roomsIn(n.b)]);
  function connect(n) {
    if (!n.a) return;
    connect(n.a);
    connect(n.b);
    let best = null, bd = Infinity;
    for (const ra of roomsIn(n.a))
      for (const rb of roomsIn(n.b)) {
        const [ax, ay] = center(ra), [bx, by] = center(rb);
        const d = Math.abs(ax - bx) + Math.abs(ay - by);
        if (d < bd) { bd = d; best = [[ax, ay], [bx, by]]; }
      }
    const [[ax, ay], [bx, by]] = best;
    corridors.push(rng.chance(0.5) ? [[ax, ay], [bx, ay], [bx, by]] : [[ax, ay], [ax, by], [bx, by]]);
  }
  connect(root);
  return { root, leaves, rooms, corridors };
}
`;

const CARVE = `
// Карта строками: '#' камень, '.' пол комнат и коридоров. Коридор — ломаная из точек, каждый отрезок прямой.
function carve(w, h, rooms, corridors) {
  const g = Array.from({ length: h }, () => Array(w).fill('#'));
  for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) g[y][x] = '.';
  for (const c of corridors)
    for (let k = 1; k < c.length; k++) {
      const [x0, y0] = c[k - 1], [x1, y1] = c[k];
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
        for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) g[y][x] = '.';
    }
  return g.map((r) => r.join(''));
}
`;

const CAVE = `
// Шум: у края карты — стена; внутри — стена с вероятностью fill. rng.next() — один раз на внутреннюю клетку, по строкам.
function caveNoise(w, h, rng, fill) {
  const g = [];
  for (let y = 0; y < h; y++) {
    let row = '';
    for (let x = 0; x < w; x++) {
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      row += edge || rng.next() < fill ? '#' : '.';
    }
    g.push(row);
  }
  return g;
}

// Стен в квадрате 3×3 вокруг (x, y), включая саму клетку; за краем карты — стена.
function wallsAround(g, x, y) {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const yy = y + dy, xx = x + dx;
      if (yy < 0 || yy >= g.length || xx < 0 || xx >= g[0].length || g[yy][xx] === '#') n++;
    }
  return n;
}

// Правило 4–5: стена, если в 3×3 стен ≥ 5; край — всегда стена. Новая карта считается целиком по старой.
function caveStep(g) {
  const h = g.length, w = g[0].length;
  return g.map((row, y) => {
    let out = '';
    for (let x = 0; x < w; x++) {
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      out += edge || wallsAround(g, x, y) >= 5 ? '#' : '.';
    }
    return out;
  });
}
`;

const REGIONS = `
// Области пола по 4 соседям. label[y·w + x] — номер области (−1 у стен), номера — в порядке обхода строк.
function regions(g) {
  const h = g.length, w = g[0].length;
  const label = new Array(w * h).fill(-1);
  const sizes = [];
  for (let s = 0; s < w * h; s++) {
    if (label[s] !== -1 || g[Math.floor(s / w)][s % w] === '#') continue;
    const id = sizes.length;
    const queue = [s];
    label[s] = id;
    for (let head = 0; head < queue.length; head++) {
      const i = queue[head], x = i % w, y = (i - x) / w;
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || g[ny][nx] === '#') continue;
        const j = ny * w + nx;
        if (label[j] !== -1) continue;
        label[j] = id;
        queue.push(j);
      }
    }
    sizes.push(queue.length);
  }
  return { label, sizes };
}

// Оставить самую большую область (при равных — с меньшим номером), остальной пол залить стеной.
function keepLargest(g) {
  const { label, sizes } = regions(g);
  if (sizes.length === 0) return g.slice();
  let best = 0;
  for (let k = 1; k < sizes.length; k++) if (sizes[k] > sizes[best]) best = k;
  const w = g[0].length;
  return g.map((row, y) => row.split('').map((ch, x) => (ch === '.' && label[y * w + x] !== best ? '#' : ch)).join(''));
}
`;

const NOISE = `
const smooth = (t) => t * t * (3 - 2 * t);       // smoothstep: 0 → 0, 1 → 1, в концах — без излома
const lerp = (a, b, t) => a + (b - a) * t;

// Value noise: случайные числа в целых узлах, между узлами — плавная смесь по x, потом по y.
function valueNoise(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const u = smooth(x - x0), v = smooth(y - y0);
  const top = lerp(hash2(x0, y0, seed), hash2(x0 + 1, y0, seed), u);
  const bottom = lerp(hash2(x0, y0 + 1, seed), hash2(x0 + 1, y0 + 1, seed), u);
  return lerp(top, bottom, v);
}

// Октавы: частота ×2, вклад ×½, у октавы k зерно seed + k; сумма делится на сумму вкладов — снова [0, 1).
function fbm(x, y, seed, octaves) {
  let sum = 0, amp = 1, freq = 1, norm = 0;
  for (let k = 0; k < octaves; k++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + k);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}
`;

const WFC1D = `
function wfc1d(n, tiles, canFollow, rng) {
  const dom = Array.from({ length: n }, () => tiles.map((t) => t.name));
  for (;;) {
    // 1. Клетки с наименьшим числом вариантов (> 1); из равных — случайная.
    let ties = [];
    for (let i = 0; i < n; i++) {
      if (dom[i].length <= 1) continue;
      if (ties.length === 0 || dom[i].length < dom[ties[0]].length) ties = [i];
      else if (dom[i].length === dom[ties[0]].length) ties.push(i);
    }
    if (ties.length === 0) return dom.map((d) => d[0]);
    const cell = ties[Math.floor(rng.next() * ties.length)];
    // 2. Выбор с весами: r = next() · сумма весов, идём по вариантам и вычитаем вес, пока r не станет < 0.
    const opts = tiles.filter((t) => dom[cell].includes(t.name));
    let r = rng.next() * opts.reduce((s, t) => s + t.weight, 0);
    let pick = opts[opts.length - 1].name;
    for (const t of opts) {
      r -= t.weight;
      if (r < 0) { pick = t.name; break; }
    }
    dom[cell] = [pick];
    // 3. Распространение: сузить соседей до совместимых — и их соседей, пока что-то меняется.
    const stack = [cell];
    while (stack.length) {
      const i = stack.pop();
      for (const j of [i + 1, i - 1]) {
        if (j < 0 || j >= n) continue;
        const keep = dom[j].filter((b) => dom[i].some((a) => (j > i ? canFollow(a, b) : canFollow(b, a))));
        if (keep.length === dom[j].length) continue;
        if (keep.length === 0) return null; // противоречие
        dom[j] = keep;
        stack.push(j);
      }
    }
  }
}
`;

// Эталоны для тестов: те же функции под именами ref… (код ученика и тесты — в одной области видимости).
function ref(code: string, names: string[]) {
  return names.reduce((c, n) => c.replace(new RegExp(`\\b${n}\\b`, 'g'), 'ref' + n[0].toUpperCase() + n.slice(1)), code);
}
const REF_RNG = ref(RNG, ['mulberry32', 'createRng', 'shuffle']);

// Сцена превью: подпись внизу холста 480×300.
const CAPTION = `
function caption(a, b) {
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px sans-serif';
  ctx.fillText(a, 8, 281);
  if (b) ctx.fillText(b, 8, 296);
}
`;

// ---------- Песочницы ----------

export const dungeonPlay = playground({
  id: 'game-pg-dungeon',
  title: 'Подземелье по зерну: стрелки — герой, N / P — следующее / прошлое зерно, L — показать листья BSP',
  env: 'game',
  size: [480, 300],
  code: `${RNG}${BSP}${CARVE}${CAPTION}
const W = 48, H = 26, CELL = 10;
let seed = 1, showLeaves = false, map, level, hero, moveTimer = 0;

function build() {
  level = bsp(W, H, createRng(seed));
  map = carve(W, H, level.rooms, level.corridors);
  const r = level.rooms[0];
  hero = [r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2)];
}
build();

addEventListener('keydown', (e) => {
  if (e.code === 'KeyN') { seed++; build(); }
  if (e.code === 'KeyP' && seed > 0) { seed--; build(); }
  if (e.code === 'KeyL') showLeaves = !showLeaves;
});

runGame({
  update(dt) {
    moveTimer -= dt;
    if (moveTimer > 0) return;
    const dx = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    const dy = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
    if (!dx && !dy) return;
    const nx = hero[0] + dx, ny = hero[1] + dy;
    if (map[ny][nx] === '.') hero = [nx, ny];
    moveTimer = 0.08; // шаг по клетке раз в 80 мс, пока клавиша зажата
  },
  draw() {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        ctx.fillStyle = map[y][x] === '.' ? '#cbd5e1' : '#1e293b';
        ctx.fillRect(x * CELL, y * CELL, CELL - 1, CELL - 1);
      }
    if (showLeaves) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      for (const l of level.leaves) ctx.strokeRect(l.x * CELL + 1, l.y * CELL + 1, l.w * CELL - 2, l.h * CELL - 2);
    }
    ctx.fillStyle = '#22c55e';
    ctx.beginPath();
    ctx.arc(hero[0] * CELL + CELL / 2, hero[1] * CELL + CELL / 2, CELL * 0.45, 0, Math.PI * 2);
    ctx.fill();
    caption('зерно ' + seed + ': комнат ' + level.rooms.length + ', коридоров ' + level.corridors.length + '. N / P — другое зерно, L — листья',
      'вернись к прежнему зерну — подземелье будет то же клетка в клетку');
  },
});
`,
});

export const cavePlay = playground({
  id: 'game-pg-cave-play',
  title: 'Пещера клеточным автоматом: пробел — шаг правила, R — новый шум, ↑ / ↓ — доля стен, C — убрать отрезанные области, щелчок — стена/пол',
  env: 'game',
  size: [480, 300],
  code: `${RNG}${CAVE}${REGIONS}${CAPTION}
const W = 80, H = 44, CELL = 6;
let seed = 2, fill = 0.45, grid, steps, cleaned;

function reroll() {
  grid = caveNoise(W, H, createRng(seed), fill);
  steps = 0;
  cleaned = false;
}
reroll();

addEventListener('keydown', (e) => {
  if (e.code === 'Space') { grid = caveStep(grid); steps++; }
  if (e.code === 'KeyR') { seed++; reroll(); }
  if (e.code === 'ArrowUp') { fill = Math.min(0.65, Math.round((fill + 0.01) * 100) / 100); reroll(); }
  if (e.code === 'ArrowDown') { fill = Math.max(0.3, Math.round((fill - 0.01) * 100) / 100); reroll(); }
  if (e.code === 'KeyC') { grid = keepLargest(grid); cleaned = true; }
});
addEventListener('mousedown', (e) => {
  const x = Math.floor(e.x / CELL), y = Math.floor(e.y / CELL);
  if (x <= 0 || y <= 0 || x >= W - 1 || y >= H - 1) return;
  grid[y] = grid[y].slice(0, x) + (grid[y][x] === '#' ? '.' : '#') + grid[y].slice(x + 1);
});

runGame({
  update() {},
  draw() {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    const { label, sizes } = regions(grid);
    const big = sizes.indexOf(Math.max(...sizes));
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const id = label[y * W + x];
        // стена — тёмная; самая большая область — светлая; отрезанные — цветные
        ctx.fillStyle = id < 0 ? '#1e293b' : id === big ? '#cbd5e1' : 'hsl(' + ((id * 137.5) % 360) + ', 70%, 55%)';
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    let walls = 0;
    for (const row of grid) for (const ch of row) if (ch === '#') walls++;
    caption('зерно ' + seed + ', доля стен ' + fill.toFixed(2) + ', шагов правила: ' + steps + ', стен ' + Math.round((walls / (W * H)) * 100) + ' %',
      'областей пола: ' + sizes.length + (cleaned ? ' (отрезанные залиты)' : ' — цветные отрезаны от большой; C — залить'));
  },
});
`,
});

export const worldPlay = playground({
  id: 'game-pg-world',
  title: 'Бесконечный мир по чанкам: стрелки — лететь, M — как раздавать случайность чанкам (хеш / общий поток)',
  env: 'game',
  size: [480, 300],
  code: `${RNG}${HASH}${NOISE}${CAPTION}
const SEED = 2026, CHUNK = 16, CELL = 6, SCALE = 16;
const COLORS = ['#1e3a8a', '#2563eb', '#e7c77a', '#4ade80', '#15803d', '#78716c', '#f1f5f9'];
const LEVELS = [0.3, 0.42, 0.47, 0.6, 0.7, 0.8];
let cam = { x: 0, y: 0 }, mode = 'hash', chunks = new Map(), stream = createRng(SEED), made = 0;

// Чанк: высоты из шума (чистая функция координат) и деревья — им нужны случайные числа.
function makeChunk(cx, cy) {
  made++;
  const tiles = [];
  for (let y = 0; y < CHUNK; y++)
    for (let x = 0; x < CHUNK; x++) {
      const v = fbm((cx * CHUNK + x) / SCALE, (cy * CHUNK + y) / SCALE, SEED, 4);
      let b = 0;
      while (b < LEVELS.length && v >= LEVELS[b]) b++;
      tiles.push(b);
    }
  // hash: у каждого чанка свой генератор из (зерно мира, cx, cy). stream: один генератор на весь мир.
  const rng = mode === 'hash' ? createRng(Math.floor(hash2(cx, cy, SEED) * 4294967296)) : stream;
  const trees = [];
  for (let k = 0; k < 24; k++) {
    const x = rng.int(0, CHUNK - 1), y = rng.int(0, CHUNK - 1);
    if (tiles[y * CHUNK + x] === 3 || tiles[y * CHUNK + x] === 4) trees.push([x, y]);
  }
  return { tiles, trees };
}

addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') { mode = mode === 'hash' ? 'stream' : 'hash'; chunks.clear(); stream = createRng(SEED); }
});

runGame({
  update(dt) {
    const sp = 260 * dt;
    if (keys.has('ArrowRight')) cam.x += sp;
    if (keys.has('ArrowLeft')) cam.x -= sp;
    if (keys.has('ArrowDown')) cam.y += sp;
    if (keys.has('ArrowUp')) cam.y -= sp;
  },
  draw() {
    const size = CHUNK * CELL;
    const c0 = Math.floor(cam.x / size), c1 = Math.floor((cam.x + width) / size);
    const r0 = Math.floor(cam.y / size), r1 = Math.floor((cam.y + 270) / size);
    // в памяти — только видимые чанки: улетел и вернулся — чанк строится заново
    const keep = new Map();
    for (let cy = r0; cy <= r1; cy++)
      for (let cx = c0; cx <= c1; cx++) {
        const key = cx + ',' + cy;
        keep.set(key, chunks.get(key) || makeChunk(cx, cy));
      }
    chunks = keep;
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    for (const [key, ch] of chunks) {
      const [cx, cy] = key.split(',').map(Number);
      const ox = cx * size - cam.x, oy = cy * size - cam.y;
      for (let i = 0; i < ch.tiles.length; i++) {
        ctx.fillStyle = COLORS[ch.tiles[i]];
        ctx.fillRect(Math.floor(ox + (i % CHUNK) * CELL), Math.floor(oy + Math.floor(i / CHUNK) * CELL), CELL, CELL);
      }
      ctx.fillStyle = '#052e16';
      for (const [x, y] of ch.trees) {
        ctx.beginPath();
        ctx.arc(ox + x * CELL + 3, oy + y * CELL + 3, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.15)';
      ctx.strokeRect(ox, oy, size, size);
    }
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 270, width, 30);
    caption('режим: ' + (mode === 'hash' ? 'хеш (зерно, cx, cy) — деревья на месте' : 'общий поток — деревья зависят от порядка обхода') + '. M — сменить',
      'камера ' + Math.round(cam.x) + ', ' + Math.round(cam.y) + '; построено чанков: ' + made + '. Улети стрелкой и вернись');
  },
});
`,
});

// ---------- Задачи ----------

export const rngTask = exercise({
  id: 'game-pg-rng',
  title: 'Генератор с зерном: int, range, pick, chance и честное тасование',
  level: 'J',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * mulberry32(seed) уже есть: возвращает функцию next(), каждый вызов — число в [0, 1).
 *
 * createRng(seed) → объект:
 *   next()       — то же число в [0, 1);
 *   int(a, b)    — целое от a до b ВКЛЮЧИТЕЛЬНО, ровно один вызов next();
 *   range(a, b)  — дробное в [a, b);
 *   pick(arr)    — случайный элемент массива;
 *   chance(p)    — true с вероятностью p.
 *
 * shuffle(arr, rng) → НОВЫЙ массив в случайном порядке (исходный не менять), все порядки равновероятны.
 *   Фишер — Йетс: i от последнего индекса до 1; j = rng.int(0, i); поменять a[i] и a[j].
 *
 * Math.random не вызывать — иначе зерно ничего не решает.
 */
${MULBERRY}
function createRng(seed) {
  // твой код
}

function shuffle(arr, rng) {
  // твой код
}
`,
  solution: RNG,
  demo: `${CAPTION}
let seed = 1;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight') seed++;
  if (e.code === 'ArrowLeft' && seed > 0) seed--;
});
runGame({
  update() {},
  draw(alpha) {
    ctx.fillStyle = '#070a12';
    ctx.fillRect(0, 0, width, height);
    // небо целиком — из зерна: каждый кадр заново, и каждый кадр то же самое
    const rng = createRng(seed);
    for (let i = 0; i < 160; i++) {
      const x = rng.int(0, width - 1), y = rng.int(0, 200), r = rng.range(0.4, 1.8);
      ctx.fillStyle = rng.pick(['#e2e8f0', '#fde68a', '#93c5fd']);
      ctx.fillRect(x, y, r, r);
    }
    if (rng.chance(0.5)) {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(rng.int(60, 420), rng.int(40, 160), rng.int(12, 30), 0, Math.PI * 2);
      ctx.fill();
    }
    const cards = shuffle(['A', 'B', 'C', 'D', 'E'], rng);
    ctx.font = 'bold 16px sans-serif';
    cards.forEach((c, i) => {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(140 + i * 42, 214, 34, 44);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(c, 151 + i * 42, 242);
    });
    caption('зерно ' + seed + ' (← / →). Небо и порядок карт — из зерна', 'верни прежнее зерно — всё совпадёт до звезды');
  },
});
`,
  tests: `${REF_RNG}
it('одно зерно — одна последовательность; разные зёрна — разные', () => {
  const a = createRng(42), b = createRng(42), c = createRng(43);
  const xa = [a.next(), a.next(), a.next()], xb = [b.next(), b.next(), b.next()], xc = [c.next(), c.next(), c.next()];
  expect(xa).toEqual(xb);
  expect(xa).not.toEqual(xc);
  expect(xa[0]).toBeCloseTo(0.601104, 6); // первое число mulberry32(42)
});
it('int(1, 6): кубик из урока — 4 3 6 5 2 4 2 4 6 3 для зерна 42, один next() на вызов', () => {
  const r = createRng(42);
  expect(Array.from({ length: 10 }, () => r.int(1, 6))).toEqual([4, 3, 6, 5, 2, 4, 2, 4, 6, 3]);
  expect(createRng(5).int(7, 7)).toBe(7);
});
it('int: все значения от a до b включительно, примерно поровну', () => {
  const r = createRng(1), cnt = {};
  for (let i = 0; i < 60000; i++) { const v = r.int(1, 6); cnt[v] = (cnt[v] || 0) + 1; }
  expect(Object.keys(cnt).map(Number).sort()).toEqual([1, 2, 3, 4, 5, 6]);
  for (const v of Object.values(cnt)) expect(Math.abs(v - 10000)).toBeLessThan(500);
});
it('range, pick и chance — как у эталона', () => {
  const r = createRng(9), e = refCreateRng(9);
  for (let i = 0; i < 50; i++) {
    const v = r.range(-2, 3);
    expect(v).toBeGreaterThanOrEqual(-2);
    expect(v).toBeLessThan(3);
    expect(v).toBeCloseTo(e.range(-2, 3), 12);
    expect(r.pick(['a', 'b', 'c', 'd'])).toBe(e.pick(['a', 'b', 'c', 'd']));
    expect(r.chance(0.3)).toBe(e.chance(0.3));
  }
  const z = createRng(3);
  for (let i = 0; i < 100; i++) { expect(z.chance(0)).toBe(false); expect(z.chance(1)).toBe(true); }
});
it('shuffle: новый массив, та же начинка, порядок — как у Фишера — Йетса с конца', () => {
  const src = [1, 2, 3, 4, 5, 6, 7, 8];
  const out = shuffle(src, createRng(1));
  expect(src).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  expect(out).not.toBe(src);
  expect([...out].sort((a, b) => a - b)).toEqual(src);
  expect(out).toEqual(refShuffle(src, refCreateRng(1)));
  expect(shuffle([], createRng(1))).toEqual([]);
});
it('shuffle берёт из rng ровно n − 1 чисел — дальше поток тот же, что у эталона', () => {
  const r = createRng(4), e = refCreateRng(4);
  shuffle([1, 2, 3, 4, 5], r);
  refShuffle([1, 2, 3, 4, 5], e);
  expect(r.next()).toBe(e.next());
});
it('shuffle: все 6 порядков трёх элементов равновероятны', () => {
  const r = createRng(7), cnt = {};
  for (let i = 0; i < 60000; i++) { const k = shuffle([1, 2, 3], r).join(''); cnt[k] = (cnt[k] || 0) + 1; }
  expect(Object.keys(cnt).length).toBe(6);
  for (const v of Object.values(cnt)) expect(Math.abs(v - 10000)).toBeLessThan(600);
});
it('Math.random не вызывается', () => {
  const orig = Math.random;
  Math.random = () => { throw new Error('Math.random вызван — зерно ничего не решает'); };
  try {
    const r = createRng(5);
    r.next(); r.int(0, 9); r.range(0, 1); r.pick([1, 2]); r.chance(0.5);
    shuffle([1, 2, 3, 4], r);
  } finally { Math.random = orig; }
});
`,
  hints: [
    'int(a, b): next() даёт [0, 1); умножь на количество значений (b − a + 1), округли вниз и прибавь a.',
    'pick — это int(0, arr.length − 1), только по индексу; chance(p) — next() < p.',
    'shuffle: скопируй массив (slice), потом for (let i = a.length − 1; i > 0; i−−) { j = rng.int(0, i); поменять a[i] и a[j] }.',
  ],
  walkthrough: {
    steps: [
      { title: 'Один источник — next()', text: 'Всё случайное в генераторе уровня должно идти из одного места, которое зависит только от зерна. mulberry32 даёт поток чисел в [0, 1); остальное — удобные обёртки над ним. Каждая обёртка вызывает next() ровно столько раз, сколько нужно, — тогда последовательность вызовов, а значит и карта, определяется зерном целиком.', code: `function createRng(seed) {\n  const next = mulberry32(seed);\n  return {\n    next,\n    int: (a, b) => a + Math.floor(next() * (b - a + 1)),\n    range: (a, b) => a + next() * (b - a),\n    pick: (arr) => arr[Math.floor(next() * arr.length)],\n    chance: (p) => next() < p,\n  };\n}` },
      { title: 'int на числах', text: 'Для int(1, 6) значений 6. next() = 0,601 → 0,601 · 6 = 3,61 → вниз 3 → 1 + 3 = 4. Самое большое next() чуть меньше 1: 0,9999 · 6 = 5,9994 → 5 → 6. Самое маленькое 0 → 1. Каждому значению достаётся отрезок длиной 1/6 — поровну. Ошибка «Math.round(next() · 5) + 1» даёт крайним значениям вдвое меньше: к 1 округляется только [0; 0,1), к 2 — [0,1; 0,3).' },
      { title: 'Фишер — Йетс', text: 'Идём с конца: на место i ставим случайный элемент из ещё не тронутых 0…i (включая сам i — иначе элемент никогда не останется на месте). Для n элементов выборов n · (n − 1) · … · 2 = n! — ровно по одному на каждый порядок, поэтому все порядки равновероятны.', code: `function shuffle(arr, rng) {\n  const a = arr.slice();\n  for (let i = a.length - 1; i > 0; i--) {\n    const j = rng.int(0, i);\n    [a[i], a[j]] = [a[j], a[i]];\n  }\n  return a;\n}` },
    ],
    mistakes: [
      'Math.round вместо Math.floor в int: крайние значения выпадают вдвое реже, а b + 1 иногда вылезает за предел.',
      'j = rng.int(0, i − 1) — «тасование Саттоло»: элемент никогда не остаётся на месте, порядки уже не равновероятны.',
      'j = rng.int(0, n − 1) на каждом шаге — n^n исходов на n! порядков: n^n не делится на n! нацело, перекос неизбежен.',
      'arr.sort(() => rng.next() − 0.5) — сортировке нужен честный компаратор; со случайным перекос огромный (см. урок).',
      'Мешать исходный массив на месте — вызывающий код потом удивится, что его список поменялся.',
    ],
  },
});

export const seedBug = exercise({
  id: 'game-pg-seed-bug',
  title: 'Зерно то же, уровень другой',
  level: 'J',
  kind: 'bug',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * makeLevel(seed) должна давать один и тот же уровень для одного зерна — на этом держатся повтор матча,
 * «ежедневный забег» с общим зерном и баг-репорты «на зерне 7 застрял в стене».
 * Задумано так: комнат rng.int(4, 7); у комнаты w = rng.int(3, 8), h = rng.int(3, 6), добыча — с вероятностью ½
 * (rng.chance(0.5)), тогда предмет rng.pick(LOOT); затем порядок волны врагов — перетасованный ENEMIES (shuffle).
 * Тестер жалуется: «зерно 7, перезапустил — добыча и волна другие». Найди и исправь.
 * createRng и shuffle — исправные (из прошлой задачи).
 */
${RNG}
const LOOT = ['зелье', 'ключ', 'меч', 'щит', 'золото'];
const ENEMIES = ['крыса', 'скелет', 'гоблин', 'паук'];

function makeLevel(seed) {
  const rng = createRng(seed);
  const rooms = [];
  const n = rng.int(4, 7);
  for (let i = 0; i < n; i++) {
    const room = { w: rng.int(3, 8), h: rng.int(3, 6), loot: null };
    if (Math.random() < 0.5) room.loot = rng.pick(LOOT);
    rooms.push(room);
  }
  const wave = ENEMIES.slice().sort(() => Math.random() - 0.5);
  return { rooms, wave };
}
`,
  solution: `${RNG}
const LOOT = ['зелье', 'ключ', 'меч', 'щит', 'золото'];
const ENEMIES = ['крыса', 'скелет', 'гоблин', 'паук'];

function makeLevel(seed) {
  const rng = createRng(seed);
  const rooms = [];
  const n = rng.int(4, 7);
  for (let i = 0; i < n; i++) {
    const room = { w: rng.int(3, 8), h: rng.int(3, 6), loot: null };
    if (rng.chance(0.5)) room.loot = rng.pick(LOOT);
    rooms.push(room);
  }
  const wave = shuffle(ENEMIES, rng);
  return { rooms, wave };
}
`,
  demo: `${CAPTION}
let seed = 7;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight') seed++;
  if (e.code === 'ArrowLeft' && seed > 0) seed--;
});
function drawLevel(lv, ox, title) {
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(title, ox, 22);
  ctx.font = '12px sans-serif';
  lv.rooms.forEach((r, i) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(ox, 34 + i * 30, r.w * 8, 24);
    ctx.fillStyle = r.loot ? '#fde68a' : '#94a3b8';
    ctx.fillText(r.w + '×' + r.h + (r.loot ? '  ' + r.loot : ''), ox + 4, 50 + i * 30);
  });
  ctx.fillStyle = '#fca5a5';
  ctx.fillText('волна: ' + lv.wave.join(', '), ox, 262);
}
runGame({
  update() {},
  draw() {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    // каждый кадр — два запуска с одним зерном, как «до перезапуска» и «после»
    const a = makeLevel(seed), b = makeLevel(seed);
    drawLevel(a, 10, 'запуск 1, зерно ' + seed);
    drawLevel(b, 250, 'запуск 2, зерно ' + seed);
    const same = JSON.stringify(a) === JSON.stringify(b);
    caption(same ? 'Совпадают: уровень зависит только от зерна' : 'НЕ совпадают: где-то случайность не из зерна (мигает)', '← / → — другое зерно');
  },
});
`,
  tests: `${REF_RNG}
function refLevel(seed) {
  const rng = refCreateRng(seed);
  const rooms = [];
  const n = rng.int(4, 7);
  for (let i = 0; i < n; i++) {
    const room = { w: rng.int(3, 8), h: rng.int(3, 6), loot: null };
    if (rng.chance(0.5)) room.loot = rng.pick(['зелье', 'ключ', 'меч', 'щит', 'золото']);
    rooms.push(room);
  }
  return { rooms, wave: refShuffle(['крыса', 'скелет', 'гоблин', 'паук'], rng) };
}
function withRandom(values, fn) {
  const orig = Math.random;
  let i = 0;
  Math.random = () => values[i++ % values.length];
  try { return fn(); } finally { Math.random = orig; }
}
it('один и тот же уровень, что бы ни возвращал Math.random', () => {
  for (const seed of [1, 7, 42, 2026]) {
    const a = withRandom([0.01, 0.99, 0.3], () => makeLevel(seed));
    const b = withRandom([0.97, 0.02, 0.6, 0.45], () => makeLevel(seed));
    expect(a).toEqual(b);
  }
});
it('уровень — как задумано: те же вызовы rng в том же порядке', () => {
  for (let seed = 0; seed < 40; seed++) expect(makeLevel(seed)).toEqual(refLevel(seed));
});
it('волна — перестановка врагов, исходный ENEMIES не тронут', () => {
  const lv = makeLevel(7);
  expect([...lv.wave].sort()).toEqual(['гоблин', 'крыса', 'паук', 'скелет']);
  expect(ENEMIES).toEqual(['крыса', 'скелет', 'гоблин', 'паук']);
});
`,
  hints: [
    'Ищи всё случайное, что идёт не через rng: Math.random, Date.now, performance.now, порядок ключей из сети.',
    'Добыча: rng.chance(0.5). Волна: shuffle(ENEMIES, rng) — он и честный, и из зерна.',
  ],
  walkthrough: {
    steps: [
      { title: 'Два источника случайности', text: 'Размеры комнат берутся из rng — от зерна. А решение «есть ли добыча» — из Math.random, у которого своё, неуправляемое зерно. Поэтому размеры одни и те же, а добыча и волна — каждый раз другие. Хуже: rng.pick вызывается не всегда, а только когда Math.random разрешил, — значит, сдвигается вся последовательность rng, и при большом уровне «поплывут» и комнаты после первой развилки.' },
      { title: 'sort со случайным компаратором', text: 'Вторая ошибка — тасование через sort(() => Math.random() − 0.5). Оно не от зерна, и оно нечестное: сортировка ждёт согласованных ответов «a < b», а получает монетку. В V8 для [1, 2, 3] порядок 123 выпадает в 37 % случаев вместо 17 %. Правильно — Фишер — Йетс из rng.', code: `if (rng.chance(0.5)) room.loot = rng.pick(LOOT);\n// ...\nconst wave = shuffle(ENEMIES, rng);` },
      { title: 'Как ловить такие баги', text: 'Тест «дважды с одним зерном → одинаково» и запуск с подменённым Math.random (как в тестах задачи). В большом проекте — правило линтера no-restricted-properties на Math.random в папке генерации и запись зерна в баг-репорт.' },
    ],
    mistakes: [
      'Починить только добычу и оставить sort с Math.random — волна всё равно «плывёт».',
      'Заменить Math.random на rng.next() внутри sort — от зерна, но перекос порядков остаётся.',
      'Создавать rng один раз на модуль, а не внутри makeLevel: второй вызов makeLevel(7) продолжит поток и даст другой уровень.',
      'Использовать Date.now() как зерно «по умолчанию» и не сохранять его — баг не повторить.',
    ],
  },
});

export const bspTask = exercise({
  id: 'game-pg-bsp',
  title: '🔧 BSP-подземелье: деление, комнаты, коридоры',
  level: 'S',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * bsp(w, h, rng, opts) → { root, leaves, rooms, corridors }. opts: minLeaf = 8, minRoom = 3, margin = 1.
 * Узел — { x, y, w, h }; у разрезанного узла есть дети a и b. rng — из createRng (int, chance...).
 *
 * 1. split(узел), начиная с корня { x: 0, y: 0, w, h }:
 *    canX = узел.w >= 2·minLeaf, canY = узел.h >= 2·minLeaf;
 *    режем по x (вертикальной линией), если canX и (w >= h или !canY); иначе по y, если canY; иначе — лист (в leaves).
 *    at = rng.int(minLeaf, сторона − minLeaf); по x: a = { x, y, w: at, h }, b = { x: x + at, y, w: w − at, h };
 *    по y — так же по высоте. Потом split(a), затем split(b).
 * 2. Для каждого листа по порядку leaves: rw = rng.int(minRoom, leaf.w − 2·margin), rh — так же по высоте,
 *    rx = rng.int(leaf.x + margin, leaf.x + leaf.w − margin − rw), ry — так же. leaf.room = { x: rx, y: ry, w: rw, h: rh }.
 * 3. connect(узел), начиная с корня: если у узла нет детей — ничего; иначе connect(a), connect(b), затем
 *    среди пар (комната из поддерева a, комната из поддерева b) взять пару с наименьшим |ax − bx| + |ay − by|
 *    между центрами (центр = [x + floor(w / 2), y + floor(h / 2)]; при равных — первая найденная, a и b по порядку rooms);
 *    коридор: rng.chance(0.5) ? [[ax, ay], [bx, ay], [bx, by]] : [[ax, ay], [ax, by], [bx, by]].
 * carve(w, h, rooms, corridors) уже есть: превращает это в карту строками.
 */
${RNG}${CARVE}
function bsp(w, h, rng, opts = {}) {
  // твой код
}
`,
  solution: `${RNG}${CARVE}${BSP}`,
  demo: `${CAPTION}
let seed = 3, showLeaves = true;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight') seed++;
  if (e.code === 'ArrowLeft' && seed > 0) seed--;
  if (e.code === 'Space') showLeaves = !showLeaves;
});
runGame({
  update() {},
  draw() {
    const W = 48, H = 26, C = 10;
    const lv = bsp(W, H, createRng(seed));
    const map = carve(W, H, lv.rooms, lv.corridors);
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        ctx.fillStyle = map[y][x] === '.' ? '#cbd5e1' : '#1e293b';
        ctx.fillRect(x * C, y * C, C - 1, C - 1);
      }
    if (showLeaves) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      for (const l of lv.leaves) ctx.strokeRect(l.x * C + 1, l.y * C + 1, l.w * C - 2, l.h * C - 2);
    }
    caption('зерно ' + seed + ' (← / →): листьев ' + lv.leaves.length + ', коридоров ' + lv.corridors.length, 'пробел — рамки листьев; коридоров всегда на один меньше, чем комнат');
  },
});
`,
  tests: `${REF_RNG}${ref(BSP, ['bsp'])}
const box = (r) => ({ x: r.x, y: r.y, w: r.w, h: r.h });
function connectedFloor(map) {
  const H = map.length, W = map[0].length, seen = new Set();
  let start = -1, total = 0;
  for (let i = 0; i < W * H; i++) if (map[Math.floor(i / W)][i % W] === '.') { total++; if (start < 0) start = i; }
  const q = [start]; seen.add(start);
  for (let h = 0; h < q.length; h++) {
    const x = q[h] % W, y = Math.floor(q[h] / W);
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const nx = x + dx, ny = y + dy, j = ny * W + nx;
      if (nx >= 0 && ny >= 0 && nx < W && ny < H && map[ny][nx] === '.' && !seen.has(j)) { seen.add(j); q.push(j); }
    }
  }
  return seen.size === total;
}
it('пример урока: 30×16, зерно 3, minLeaf 7 — 6 листьев, первый разрез по x на 19', () => {
  const lv = bsp(30, 16, createRng(3), { minLeaf: 7 });
  expect(lv.leaves.map(box)).toEqual([
    { x: 0, y: 0, w: 7, h: 8 }, { x: 0, y: 8, w: 7, h: 8 }, { x: 7, y: 0, w: 12, h: 7 },
    { x: 7, y: 7, w: 12, h: 9 }, { x: 19, y: 0, w: 11, h: 9 }, { x: 19, y: 9, w: 11, h: 7 },
  ]);
  expect(lv.rooms[0]).toEqual({ x: 1, y: 1, w: 4, h: 4 });
  expect(lv.corridors[0]).toEqual([[3, 3], [3, 12], [3, 12]]);
  expect(lv.corridors.length).toBe(5);
});
it('листья покрывают карту без наложений и не меньше minLeaf', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const minLeaf = 6 + (seed % 4);
    const lv = bsp(48, 30, createRng(seed), { minLeaf });
    const hit = new Array(48 * 30).fill(0);
    for (const l of lv.leaves) {
      expect(l.w).toBeGreaterThanOrEqual(minLeaf);
      expect(l.h).toBeGreaterThanOrEqual(minLeaf);
      expect(l.w >= 2 * minLeaf && l.h >= 2 * minLeaf).toBe(false);
      expect(l.w >= 2 * minLeaf || l.h >= 2 * minLeaf).toBe(false);
      for (let y = l.y; y < l.y + l.h; y++) for (let x = l.x; x < l.x + l.w; x++) hit[y * 48 + x]++;
    }
    expect(hit.every((v) => v === 1)).toBe(true);
  }
});
it('комната — внутри своего листа с отступом, не меньше minRoom', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const lv = bsp(48, 30, createRng(seed), { minRoom: 3, margin: 1 });
    expect(lv.rooms.length).toBe(lv.leaves.length);
    lv.leaves.forEach((l, i) => {
      const r = lv.rooms[i];
      expect(r.w).toBeGreaterThanOrEqual(3);
      expect(r.h).toBeGreaterThanOrEqual(3);
      expect(r.x).toBeGreaterThanOrEqual(l.x + 1);
      expect(r.y).toBeGreaterThanOrEqual(l.y + 1);
      expect(r.x + r.w).toBeLessThanOrEqual(l.x + l.w - 1);
      expect(r.y + r.h).toBeLessThanOrEqual(l.y + l.h - 1);
    });
  }
});
it('коридоров на один меньше, чем комнат, и все комнаты связаны', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const lv = bsp(48, 30, createRng(seed));
    expect(lv.corridors.length).toBe(lv.rooms.length - 1);
    expect(connectedFloor(carve(48, 30, lv.rooms, lv.corridors))).toBe(true);
  }
});
it('то же, что у эталона, на многих зёрнах и размерах', () => {
  for (let seed = 0; seed < 30; seed++) {
    const opts = { minLeaf: 6 + (seed % 5), margin: 1 + (seed % 2) };
    const a = bsp(40 + seed, 24 + (seed % 7), createRng(seed), opts);
    const b = refBsp(40 + seed, 24 + (seed % 7), refCreateRng(seed), opts);
    expect(a.leaves.map(box)).toEqual(b.leaves.map(box));
    expect(a.rooms).toEqual(b.rooms);
    expect(a.corridors).toEqual(b.corridors);
  }
});
`,
  hints: [
    'split — рекурсия: лист кладём в leaves и выходим; иначе считаем at, создаём n.a и n.b и вызываем split для обоих (сначала a).',
    'Порядок вызовов rng важен: сначала ВСЕ разрезы (split целиком), потом комнаты по листьям, потом коридоры (connect).',
    'roomsIn(узел) — рекурсивно: у листа [leaf.room], у узла [...roomsIn(a), ...roomsIn(b)]. Ближайшая пара — двойной цикл, «<» (а не «<=»), чтобы при равных оставалась первая.',
  ],
  walkthrough: {
    steps: [
      { title: 'Деление пространства', text: 'BSP (binary space partitioning — двоичное разбиение пространства): прямоугольник режем на два, каждый из кусков — снова, пока куски не станут маленькими. Получается дерево: корень — вся карта, листья — куски, которые уже не режутся. Режем поперёк длинной стороны — иначе листья выходят длинными «лапшинами». Положение разреза — от minLeaf до сторона − minLeaf, чтобы обе половины были не меньше minLeaf.', code: `const canX = n.w >= 2 * minLeaf, canY = n.h >= 2 * minLeaf;\nlet dir = null;\nif (canX && (n.w >= n.h || !canY)) dir = 'x';\nelse if (canY) dir = 'y';\nif (!dir) { leaves.push(n); return; }\nconst at = rng.int(minLeaf, (dir === 'x' ? n.w : n.h) - minLeaf);` },
      { title: 'Комнаты в листьях', text: 'Листья не пересекаются — значит, и комнаты внутри них не пересекутся, проверять ничего не надо. Отступ margin оставляет стену между комнатами соседних листьев. Сторона комнаты: от minRoom до «сколько влезает» (leaf.w − 2·margin), потом место: x от leaf.x + margin до leaf.x + leaf.w − margin − rw.', code: `const rw = rng.int(minRoom, leaf.w - 2 * margin);\nconst rh = rng.int(minRoom, leaf.h - 2 * margin);\nconst rx = rng.int(leaf.x + margin, leaf.x + leaf.w - margin - rw);\nconst ry = rng.int(leaf.y + margin, leaf.y + leaf.h - margin - rh);` },
      { title: 'Коридоры снизу вверх — связность бесплатно', text: 'В каждом разрезанном узле соединяем одним коридором его две половины. По индукции: если внутри a все комнаты связаны и внутри b — тоже, то один коридор a ↔ b связывает всё в узле. На корне — всё подземелье. Коридоров — ровно на один меньше, чем комнат (у дерева с k листьями k − 1 внутренних узлов). Ближайшая пара центров — чтобы коридоры были короткими и не тянулись через полкарты.', code: `function connect(n) {\n  if (!n.a) return;\n  connect(n.a);\n  connect(n.b);\n  // ближайшая пара (ra из a, rb из b) по |ax − bx| + |ay − by|\n  corridors.push(rng.chance(0.5) ? [[ax, ay], [bx, ay], [bx, by]] : [[ax, ay], [ax, by], [bx, by]]);\n}` },
    ],
    mistakes: [
      'Резать всегда по x (или по очереди x, y) — на широкой карте листья выходят узкими полосами.',
      'at = rng.int(0, сторона) — половина бывает нулевой или в одну клетку, комната не помещается.',
      'Вызывать rng для комнаты прямо в split при создании листа — карта получится другой (порядок вызовов rng — часть алгоритма), но и тесты на зерно, и повтор у других игроков сломаются.',
      'Соединять коридором соседние листья по списку leaves — соседи по списку не обязательно рядом на карте; коридоры пересекают чужие комнаты.',
      'Центр комнаты как (x + w / 2) без floor — дробные координаты, и carve рисует мимо клеток.',
    ],
  },
});

export const caveTask = exercise({
  id: 'game-pg-cave',
  title: 'Пещера клеточным автоматом: шум и правило 4–5',
  level: 'M',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * caveNoise(w, h, rng, fill) → массив строк: '#' стена, '.' пол.
 *   Клетка у края карты (x = 0, y = 0, x = w − 1, y = h − 1) — стена, rng НЕ вызывается.
 *   Внутренняя клетка — стена, если rng.next() < fill. Обход: по строкам y, внутри по x.
 *
 * wallsAround(g, x, y) → сколько стен в квадрате 3×3 с центром (x, y), включая саму клетку; за краем — стена.
 *
 * caveStep(g) → НОВАЯ карта: край — стена; внутри — стена, если wallsAround(g, x, y) >= 5, иначе пол.
 *   Все клетки считаются по СТАРОЙ карте g (не по уже обновлённым).
 */
${RNG}
function caveNoise(w, h, rng, fill) {
  // твой код
}

function wallsAround(g, x, y) {
  // твой код
}

function caveStep(g) {
  // твой код
}
`,
  solution: `${RNG}${CAVE}`,
  demo: `${CAPTION}
let seed = 2, grid = null, steps = 0, timer = 0;
const W = 80, H = 44, C = 6;
function reroll() { grid = caveNoise(W, H, createRng(seed), 0.45); steps = 0; timer = 0; }
reroll();
addEventListener('keydown', (e) => {
  if (e.code === 'Space') { seed++; reroll(); }
});
runGame({
  update(dt) {
    timer += dt;
    if (timer > 0.8 && steps < 5) { timer = 0; grid = caveStep(grid); steps++; }
  },
  draw() {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        ctx.fillStyle = grid[y][x] === '#' ? '#1e293b' : '#cbd5e1';
        ctx.fillRect(x * C, y * C, C, C);
      }
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 264, width, 36);
    caption('зерно ' + seed + ': шагов правила ' + steps + ' из 5 (раз в 0,8 с)', 'пробел — новое зерно');
  },
});
`,
  tests: `${REF_RNG}${ref(CAVE, ['caveNoise', 'wallsAround', 'caveStep'])}
const EX0 = [
  '################', '#.##....#.#.##.#', '#.#.#.#.####...#', '#.#.##.##..#.#.#', '#.#.#...#.#....#',
  '#.#...#..###.###', '#...##....###.##', '##.#.###...##.##', '################',
];
const EX1 = [
  '################', '######.#########', '##.#...######.##', '##.#.#.####....#', '##.#.....##...##',
  '##.......###..##', '##...##...######', '########..######', '################',
];
it('шум примера урока: 16×9, зерно 2, fill 0,45', () => {
  expect(caveNoise(16, 9, createRng(2), 0.45)).toEqual(EX0);
});
it('шум: край — стена, rng только для внутренних клеток (по строкам)', () => {
  for (const seed of [1, 5, 9]) expect(caveNoise(30, 20, createRng(seed), 0.5)).toEqual(refCaveNoise(30, 20, refCreateRng(seed), 0.5));
  expect(caveNoise(5, 4, createRng(1), 0)).toEqual(['#####', '#...#', '#...#', '#####']);
  expect(caveNoise(5, 4, createRng(1), 1)).toEqual(['#####', '#####', '#####', '#####']);
});
it('wallsAround: считает саму клетку и край карты как стены', () => {
  const g = ['...', '.#.', '...'];
  expect(wallsAround(g, 1, 1)).toBe(1);
  expect(wallsAround(g, 0, 0)).toBe(6); // 5 клеток за краем + (1, 1)
  expect(wallsAround(g, 2, 2)).toBe(6); // и правый нижний угол
  expect(wallsAround(['.....', '.....', '.....'], 2, 1)).toBe(0);
  expect(wallsAround(EX0, 3, 3)).toBe(6);
  expect(wallsAround(EX0, 7, 4)).toBe(4);
});
it('шаг правила на примере урока и дальше', () => {
  expect(caveStep(EX0)).toEqual(EX1);
  let a = EX0, b = EX0;
  for (let k = 0; k < 4; k++) { a = caveStep(a); b = refCaveStep(b); expect(a).toEqual(b); }
});
it('край — всегда стена, даже если на старой карте там пол', () => {
  expect(caveStep(['.....', '.....', '.....', '.....'])).toEqual(['#####', '#...#', '#...#', '#####']);
  expect(caveStep(['......', '......', '......'])).toEqual(['######', '#....#', '######']);
});
it('новая карта считается по старой, старая не меняется', () => {
  // если обновлять на месте, левая клетка успеет стать стеной и «перетянет» правую
  const g = ['#######', '###.###', '##...##', '###.###', '#######'];
  const copy = g.slice();
  const r = caveStep(g);
  expect(g).toEqual(copy);
  expect(r).toEqual(refCaveStep(copy));
  for (const seed of [3, 4]) {
    const n = refCaveNoise(40, 25, refCreateRng(seed), 0.47);
    expect(caveStep(n)).toEqual(refCaveStep(n));
  }
});
`,
  hints: [
    'caveNoise: const edge = x === 0 || y === 0 || x === w − 1 || y === h − 1; клетка — стена, если edge || rng.next() < fill. «||» не вызовет rng у края.',
    'wallsAround: два цикла dy, dx от −1 до 1; за краем или «#» — считать.',
    'caveStep: строй новые строки, а читай только из g — тогда все клетки считаются по старой карте.',
  ],
  walkthrough: {
    steps: [
      { title: 'Шум', text: 'Начинаем с «соли с перцем»: каждая клетка — стена с вероятностью fill (обычно 0,45). Край — всегда стена, чтобы пещера была замкнута. Шум ещё не похож на пещеру: одиночные камни и дырки.', code: `const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;\nrow += edge || rng.next() < fill ? '#' : '.';` },
      { title: 'Правило 4–5', text: 'Клетка смотрит на квадрат 3×3 вокруг себя (9 клеток с ней самой). Стен ≥ 5 — большинство — станет стеной, иначе полом. Это «голосование соседей»: одиночный камень посреди пола (1 стена из 9) исчезает, дырка в стене (8 из 9) зарастает, а на границе пол и камень сглаживаются. Отсюда название: стена «выживает» при ≥ 4 соседях-стенах, пол «превращается» в стену при ≥ 5.', code: `out += edge || wallsAround(g, x, y) >= 5 ? '#' : '.';` },
      { title: 'Одновременно', text: 'Все клетки нового поколения считаются по старой карте. Если менять карту на месте, клетка справа видит уже обновлённую соседку слева — результат зависит от направления обхода, и пещера «стекает» в одну сторону. Поэтому caveStep возвращает новую карту.' },
    ],
    mistakes: [
      'Считать стены только среди 8 соседей, а порог оставить 5 — правило становится строже, пещера зарастает быстрее.',
      'Обновлять карту на месте — пещера вытягивается по направлению обхода.',
      'Вызывать rng.next() и для краевых клеток — карта другая, чем у всех, кто читал правило (и тесты по зерну падают).',
      'Сравнивать > 5 вместо >= 5 — при ровно 5 стенах клетка становится полом, и пещера превращается в один зал.',
    ],
  },
});

export const regionsTask = exercise({
  id: 'game-pg-regions',
  title: 'Отрезанные пещеры: области пола и «оставить самую большую»',
  level: 'M',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * regions(g) → { label, sizes }.
 *   label — массив длины w·h: номер области для клетки (x, y) в label[y·w + x], у стен −1.
 *   Область — клетки пола, связанные шагами → ↓ ← ↑ (по диагонали — НЕ связаны).
 *   Номера по порядку: идём по клеткам строками; первая ещё не помеченная клетка пола начинает область с новым номером.
 *   sizes[k] — сколько клеток в области k.
 *   Карты бывают 300×300 — рекурсия упрётся в предел стека; нужна очередь (как BFS в уроке 10).
 *
 * keepLargest(g) → новая карта: пол остаётся только в самой большой области (при равных — с меньшим номером),
 *   остальной пол — '#'. Карта без пола — копия как есть.
 */
${RNG}${CAVE}
function regions(g) {
  // твой код
}

function keepLargest(g) {
  // твой код
}
`,
  solution: `${RNG}${CAVE}${REGIONS}`,
  demo: `${CAPTION}
let seed = 2, clean = false;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight') { seed++; clean = false; }
  if (e.code === 'ArrowLeft' && seed > 0) { seed--; clean = false; }
  if (e.code === 'Space') clean = !clean;
});
runGame({
  update() {},
  draw() {
    const W = 80, H = 44, C = 6;
    let g = caveNoise(W, H, createRng(seed), 0.47);
    for (let k = 0; k < 4; k++) g = caveStep(g);
    if (clean) g = keepLargest(g);
    const r = regions(g);
    const big = r.sizes.indexOf(Math.max(...r.sizes));
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const id = r.label[y * W + x];
        ctx.fillStyle = id < 0 ? '#1e293b' : id === big ? '#cbd5e1' : 'hsl(' + ((id * 137.5) % 360) + ', 70%, 55%)';
        ctx.fillRect(x * C, y * C, C, C);
      }
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 264, width, 36);
    caption('зерно ' + seed + ' (← / →): областей ' + r.sizes.length + ', размеры ' + [...r.sizes].sort((a, b) => b - a).slice(0, 6).join(', '),
      clean ? 'оставлена только самая большая; пробел — вернуть' : 'цветные — отрезаны от большой (светлой); пробел — залить их');
  },
});
`,
  tests: `${REF_RNG}${ref(CAVE, ['caveNoise', 'wallsAround', 'caveStep'])}${ref(REGIONS, ['regions', 'keepLargest'])}
it('маленькая карта: номера по строкам, диагональ не связывает', () => {
  const g = ['..#.', '.#..', '#..#', '...#'];
  const r = regions(g);
  // (0,0)-(1,0)-(0,1) — область 0; (3,0),(2,1),(3,1),(1,2),(2,2),(0,3)… — область 1 (через (2,1)–(2,2))
  expect(r.sizes).toEqual([3, 8]);
  expect(r.label).toEqual([0, 0, -1, 1, 0, -1, 1, 1, -1, 1, 1, -1, 1, 1, 1, -1]);
  expect(regions(['.#', '#.']).sizes).toEqual([1, 1]);
});
it('пещера урока: 48×30, зерно 2, 4 шага — области 9, 712, 5, 44', () => {
  let g = refCaveNoise(48, 30, refCreateRng(2), 0.45);
  for (let k = 0; k < 4; k++) g = refCaveStep(g);
  const r = regions(g);
  expect(r.sizes).toEqual([9, 712, 5, 44]);
  expect(r.label).toEqual(refRegions(g).label);
});
it('keepLargest: остаётся одна область — самая большая; стены не трогает', () => {
  for (const seed of [2, 3, 11, 19]) {
    let g = refCaveNoise(48, 30, refCreateRng(seed), 0.5);
    for (let k = 0; k < 4; k++) g = refCaveStep(g);
    const out = keepLargest(g);
    expect(out).toEqual(refKeepLargest(g));
    const r = refRegions(out);
    expect(r.sizes.length).toBeLessThanOrEqual(1);
    expect(r.sizes[0]).toBe(Math.max(...refRegions(g).sizes));
  }
  expect(keepLargest(['..#..', '#####'])).toEqual(['..###', '#####']); // равные — побеждает первая
  expect(keepLargest(['###'])).toEqual(['###']);
});
it('карта 300×300 без стен — без переполнения стека', () => {
  const g = Array.from({ length: 300 }, () => '.'.repeat(300));
  const r = regions(g);
  expect(r.sizes).toEqual([90000]);
});
`,
  hints: [
    'Внешний цикл s от 0 до w·h − 1: если клетка — пол и label[s] === −1, начни новую область: очередь [s], label[s] = id.',
    'Очередь — массив и индекс head, как в BFS урока 10: для каждой клетки из очереди проверь 4 соседей, непомеченный пол — пометить и в очередь.',
    'keepLargest: найди номер с самым большим sizes (сравнение «>», чтобы при равных остался меньший номер) и замени «.» на «#», где label не он.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Клеточный автомат не знает про связность: после сглаживания остаются «карманы» — пол, до которого не дойти. Если там окажется выход или сундук, уровень не пройти. Заливка (flood fill) находит все связные области; дальше — либо оставить самую большую, либо прорыть к остальным коридоры.' },
      { title: 'Заливка очередью', text: 'Это BFS из урока 10 без цели: из клетки идём во всех соседей того же цвета, пока очередь не опустеет. Метку ставим при добавлении в очередь — иначе одна клетка попадёт туда несколько раз. Рекурсивная заливка проще на вид, но на карте 300×300 глубина рекурсии доходит до 90 000 — стек кончается раньше.', code: `const queue = [s];\nlabel[s] = id;\nfor (let head = 0; head < queue.length; head++) {\n  const i = queue[head], x = i % w, y = (i - x) / w;\n  for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {\n    // пол без метки → label[j] = id; queue.push(j)\n  }\n}\nsizes.push(queue.length);` },
      { title: 'Оставить большую', text: 'Номер с наибольшим размером — и всё, что не он, — в стену. Цена: часть пола пропадает (в примере урока 58 клеток из 770). Альтернатива — соединить карманы коридорами с большой областью (как в BSP): ничего не теряется, но коридоры видны «рукотворными».', code: `let best = 0;\nfor (let k = 1; k < sizes.length; k++) if (sizes[k] > sizes[best]) best = k;\nreturn g.map((row, y) => row.split('').map((ch, x) => (ch === '.' && label[y * w + x] !== best ? '#' : ch)).join(''));` },
    ],
    mistakes: [
      'Ставить метку при выемке из очереди, а не при добавлении: клетки попадают в очередь по нескольку раз, размеры завышены.',
      'Связывать по диагонали — игрок с движением в 4 стороны не пройдёт между двумя стенами, касающимися углами.',
      'Рекурсивный flood fill на большой карте — RangeError: Maximum call stack size exceeded.',
      'Ключ клетки строкой x + "" + y без разделителя: (1, 23) и (12, 3) — одна и та же «123».',
    ],
  },
});

export const noiseTask = exercise({
  id: 'game-pg-noise',
  title: 'Рельеф из шума: value noise, октавы, местность',
  level: 'M',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * hash2(x, y, seed) уже есть: для ЦЕЛЫХ x, y — «случайное» число в [0, 1), всегда одно и то же.
 *
 * smooth(t) = t·t·(3 − 2t) — «мягкая» смесь: 0 → 0, 0,5 → 0,5, 1 → 1, без излома на концах.
 *
 * valueNoise(x, y, seed) — для дробных x, y:
 *   x0 = floor(x), y0 = floor(y); u = smooth(x − x0), v = smooth(y − y0);
 *   top = смесь hash2(x0, y0) и hash2(x0 + 1, y0) с весом u; bottom — то же для строки y0 + 1;
 *   ответ — смесь top и bottom с весом v. Смесь: lerp(a, b, t) = a + (b − a)·t.
 *
 * fbm(x, y, seed, octaves): сумма octaves слагаемых amp·valueNoise(x·freq, y·freq, seed + k), k = 0, 1, …;
 *   сначала amp = 1, freq = 1; после каждого слагаемого amp ×0,5, freq ×2.
 *   Ответ — сумма, делённая на сумму всех amp (тогда снова [0, 1)).
 */
${HASH}
function smooth(t) {
  // твой код
}

function valueNoise(x, y, seed) {
  // твой код
}

function fbm(x, y, seed, octaves) {
  // твой код
}
`,
  solution: `${HASH}${NOISE}`,
  demo: `${CAPTION}
const COLORS = ['#1e3a8a', '#2563eb', '#e7c77a', '#4ade80', '#15803d', '#78716c', '#f1f5f9'];
const LEVELS = [0.3, 0.42, 0.47, 0.6, 0.7, 0.8];
let octaves = 4, ox = 0, oy = 0;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowUp') octaves = Math.min(6, octaves + 1);
  if (e.code === 'ArrowDown') octaves = Math.max(1, octaves - 1);
});
runGame({
  update(dt) {
    if (keys.has('ArrowRight')) ox += 20 * dt;
    if (keys.has('ArrowLeft')) ox -= 20 * dt;
  },
  draw() {
    const C = 6;
    for (let y = 0; y < 44; y++)
      for (let x = 0; x < 80; x++) {
        const v = fbm((x + ox) / 16, (y + oy) / 16, 42, octaves);
        let b = 0;
        while (b < LEVELS.length && v >= LEVELS[b]) b++;
        ctx.fillStyle = COLORS[b];
        ctx.fillRect(x * C, y * C, C, C);
      }
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 264, width, 36);
    caption('октав: ' + octaves + ' (↑ / ↓), сдвиг ' + ox.toFixed(1) + ' (← / →)', 'зерно 42: тот же берег на том же месте, сколько ни листай');
  },
});
`,
  tests: `${ref(HASH, ['hash2'])}${ref(NOISE, ['smooth', 'lerp', 'valueNoise', 'fbm']).replace(/\bhash2\b/g, 'refHash2')}
it('smooth: 0, 0,25, 0,5, 1', () => {
  expect(smooth(0)).toBe(0);
  expect(smooth(1)).toBe(1);
  expect(smooth(0.5)).toBe(0.5);
  expect(smooth(0.25)).toBeCloseTo(0.15625, 12);
});
it('в целых узлах — ровно hash2', () => {
  for (const [x, y] of [[0, 0], [3, 5], [-2, 7], [11, -4]]) expect(valueNoise(x, y, 42)).toBe(hash2(x, y, 42));
});
it('пример урока: valueNoise(1,25; 0,5; 42) = 0,780', () => {
  expect(valueNoise(1.25, 0.5, 42)).toBeCloseTo(0.780, 3);
  expect(valueNoise(1.25, 0.5, 42)).toBeCloseTo(refValueNoise(1.25, 0.5, 42), 12);
});
it('непрерывно: маленький шаг — маленькое изменение, и на границе клетки тоже', () => {
  for (let i = 0; i < 400; i++) {
    const x = i * 0.0731 - 7, y = i * 0.0457 - 3;
    expect(Math.abs(valueNoise(x + 1e-4, y, 9) - valueNoise(x, y, 9))).toBeLessThan(1e-3);
    expect(valueNoise(x, y, 9)).toBeCloseTo(refValueNoise(x, y, 9), 12);
  }
  expect(Math.abs(valueNoise(2 - 1e-9, 0.3, 5) - valueNoise(2, 0.3, 5))).toBeLessThan(1e-6);
});
it('fbm: одна октава — это valueNoise; пример урока — 0,544 при 4 октавах', () => {
  expect(fbm(1.7, 2.2, 3, 1)).toBeCloseTo(valueNoise(1.7, 2.2, 3), 12);
  expect(fbm(37 / 16, 21 / 16, 42, 4)).toBeCloseTo(0.544, 3);
});
it('fbm: как у эталона и в [0, 1)', () => {
  for (let i = 0; i < 300; i++) {
    const x = (i % 30) / 7, y = Math.floor(i / 30) / 5, o = 1 + (i % 6);
    const v = fbm(x, y, 11, o);
    expect(v).toBeCloseTo(refFbm(x, y, 11, o), 12);
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThan(1);
  }
});
`,
  hints: [
    'valueNoise: четыре угла hash2(x0, y0), hash2(x0 + 1, y0), hash2(x0, y0 + 1), hash2(x0 + 1, y0 + 1); смешай верхние по u, нижние по u, потом их — по v.',
    'Не забудь smooth: смесь по «голым» x − x0 даёт изломы на границах клеток — тест на непрерывность их не поймает, но картинка будет в ромбиках.',
    'fbm: в цикле копи и sum, и norm (сумму amp); у октавы k зерно seed + k.',
  ],
  walkthrough: {
    steps: [
      { title: 'Случайно, но плавно', text: 'Если взять hash2 для каждой клетки — получится телевизионный «снег»: соседние клетки никак не связаны. Value noise задаёт случайные числа только в узлах решётки (целые x, y), а между ними плавно смешивает. Соседние точки близки — получаются холмы, а не снег.' },
      { title: 'Смесь на числах', text: 'Точка (1,25; 0,5), зерно 42. Углы: (1, 0) = 0,745, (2, 0) = 0,041, (1, 1) = 0,942, (2, 1) = 0,830. u = smooth(0,25) = 0,156, v = smooth(0,5) = 0,5. Верх: 0,745 + (0,041 − 0,745)·0,156 = 0,635. Низ: 0,942 + (0,830 − 0,942)·0,156 = 0,925. Ответ: 0,635 + (0,925 − 0,635)·0,5 = 0,780.', code: `const x0 = Math.floor(x), y0 = Math.floor(y);\nconst u = smooth(x - x0), v = smooth(y - y0);\nconst top = lerp(hash2(x0, y0, seed), hash2(x0 + 1, y0, seed), u);\nconst bottom = lerp(hash2(x0, y0 + 1, seed), hash2(x0 + 1, y0 + 1, seed), u);\nreturn lerp(top, bottom, v);` },
      { title: 'Октавы', text: 'Один слой шума — пологие холмы без деталей. Добавляем тот же шум вдвое чаще и вдвое слабее, потом ещё — как в природе: горы, на них холмы, на холмах камни. Делим на сумму вкладов (1 + 0,5 + 0,25 + 0,125 = 1,875), чтобы ответ остался в [0, 1). Своё зерно у октавы — чтобы узлы разных октав не совпадали в точке (0, 0).', code: `for (let k = 0; k < octaves; k++) {\n  sum += amp * valueNoise(x * freq, y * freq, seed + k);\n  norm += amp;\n  amp *= 0.5;\n  freq *= 2;\n}\nreturn sum / norm;` },
    ],
    mistakes: [
      'Смешивать без smooth — на границах клеток излом, рельеф выглядит «ромбиками».',
      'Math.round или (x | 0) вместо Math.floor: для отрицательных x узел берётся не тот — шов вдоль x = 0.',
      'Не делить на сумму амплитуд — значения выходят за 1, пороги местности сдвигаются при смене числа октав.',
      'Одно зерно у всех октав — в узлах, общих для всех октав, значения складываются одинаково, видна решётка.',
      'Брать Math.random в узлах — мир меняется при каждом запуске и между кусками карты появляются швы.',
    ],
  },
});

export const wfcTask = exercise({
  id: 'game-pg-wfc',
  title: '🔧 Wave Function Collapse на полоске',
  level: 'S',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * wfc1d(n, tiles, canFollow, rng) → массив из n имён тайлов или null, если случилось противоречие.
 *   tiles — [{ name, weight }] (порядок важен); canFollow(a, b) — может ли b стоять СПРАВА от a.
 *
 * Варианты клетки — массив имён; сначала у всех клеток все имена в порядке tiles.
 * Повторять:
 *   1. Клетки, где вариантов > 1. Нет таких — вернуть имена (у каждой клетки остался один).
 *      Из них — с наименьшим числом вариантов; при равных — случайная: ties[Math.floor(rng.next() · ties.length)]
 *      (ties — номера таких клеток по возрастанию).
 *   2. Выбор с весами: варианты клетки в порядке tiles; r = rng.next() · (сумма их весов);
 *      по вариантам по порядку: r −= weight; как только r < 0 — берём этот (не взяли ни одного — последний).
 *   3. Распространение от этой клетки: стек [клетка]; для клетки i со стека — соседи j = i + 1 и i − 1:
 *      справа оставить варианты b, для которых есть a из клетки i с canFollow(a, b);
 *      слева — b, для которых есть a с canFollow(b, a). Сузилось — j в стек. Стало пусто — вернуть null.
 * createRng — из первой задачи урока, уже есть.
 */
${RNG}
function wfc1d(n, tiles, canFollow, rng) {
  // твой код
}
`,
  solution: `${RNG}${WFC1D}`,
  demo: `${CAPTION}
// Профиль местности сбоку: тайл — высота столбика 0…5, соседи отличаются не больше чем на 1.
const TILES = [0, 1, 2, 3, 4, 5].map((h) => ({ name: 'h' + h, weight: h === 0 ? 1 : h === 5 ? 1 : 2 }));
const canFollow = (a, b) => Math.abs(Number(a.slice(1)) - Number(b.slice(1))) <= 1;
let seed = 5, strip = null;
function make() { strip = wfc1d(40, TILES, canFollow, createRng(seed)); }
make();
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight') { seed++; make(); }
  if (e.code === 'ArrowLeft' && seed > 0) { seed--; make(); }
});
runGame({
  update() {},
  draw() {
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, width, height);
    if (!strip) { caption('противоречие — для полоски такого быть не должно', '← / → — другое зерно'); return; }
    strip.forEach((t, i) => {
      const h = Number(t.slice(1));
      ctx.fillStyle = h === 0 ? '#2563eb' : h === 1 ? '#e7c77a' : h < 4 ? '#4ade80' : h === 4 ? '#15803d' : '#78716c';
      ctx.fillRect(i * 12, 250 - (h + 1) * 34, 11, (h + 1) * 34);
    });
    caption('зерно ' + seed + ' (← / →): 40 клеток, высоты ' + strip.map((t) => t.slice(1)).join(''), 'соседние столбики отличаются не больше чем на 1 — так заданы правила');
  },
});
`,
  tests: `${REF_RNG}${ref(WFC1D, ['wfc1d'])}
const T = [{ name: 'вода', weight: 3 }, { name: 'песок', weight: 1 }, { name: 'трава', weight: 2 }, { name: 'лес', weight: 2 }];
const lvl = (n) => T.findIndex((t) => t.name === n);
const near = (a, b) => Math.abs(lvl(a) - lvl(b)) <= 1;
it('пример урока: 8 клеток, зерно 5', () => {
  expect(wfc1d(8, T, near, createRng(5))).toEqual(['вода', 'песок', 'трава', 'лес', 'лес', 'лес', 'трава', 'лес']);
});
it('соседи всегда совместимы, результат — как у эталона', () => {
  for (let seed = 0; seed < 60; seed++) {
    const out = wfc1d(25, T, near, createRng(seed));
    expect(out).toEqual(refWfc1d(25, T, near, refCreateRng(seed)));
    for (let i = 1; i < out.length; i++) expect(near(out[i - 1], out[i])).toBe(true);
  }
});
it('несимметричные правила: canFollow(a, b) — b справа от a', () => {
  // «лестница вверх»: справа от ступени — та же или на одну выше
  const S = [{ name: 's0', weight: 1 }, { name: 's1', weight: 1 }, { name: 's2', weight: 1 }];
  const up = (a, b) => Number(b[1]) - Number(a[1]) === 0 || Number(b[1]) - Number(a[1]) === 1;
  for (let seed = 0; seed < 30; seed++) {
    const out = wfc1d(7, S, up, createRng(seed));
    expect(out).toEqual(refWfc1d(7, S, up, refCreateRng(seed)));
    for (let i = 1; i < 7; i++) expect(up(out[i - 1], out[i])).toBe(true);
  }
});
it('веса: одна клетка, «вода» 3 против «песка» 1 — примерно 75 % на 25 %', () => {
  let water = 0;
  for (let seed = 0; seed < 4000; seed++) if (wfc1d(1, [{ name: 'вода', weight: 3 }, { name: 'песок', weight: 1 }], () => true, createRng(seed))[0] === 'вода') water++;
  expect(Math.abs(water - 3000)).toBeLessThan(150);
});
it('противоречие — null', () => {
  // за «A» может стоять только «B», за «B» — ничего: третьей клетке места нет
  const AB = [{ name: 'A', weight: 1 }, { name: 'B', weight: 1 }];
  const f = (a, b) => a === 'A' && b === 'B';
  for (let seed = 0; seed < 20; seed++) expect(wfc1d(3, AB, f, createRng(seed))).toBe(null);
  // на двух клетках — как повезёт с первым выбором: «A B» или противоречие (выбрали «B» слева или «A» справа)
  const outs = Array.from({ length: 20 }, (_, seed) => wfc1d(2, AB, f, createRng(seed)));
  outs.forEach((o, seed) => expect(o).toEqual(refWfc1d(2, AB, f, refCreateRng(seed))));
  expect(outs.some((o) => o === null)).toBe(true);
  expect(outs.some((o) => o && o.join() === 'A,B')).toBe(true);
});
`,
  hints: [
    'Варианты храни массивами имён: dom = Array.from({ length: n }, () => tiles.map((t) => t.name)).',
    'Шаг 1 — один проход: ties = [i], если вариантов меньше, чем у ties[0]; ties.push(i), если столько же.',
    'Распространение — как обход графа: stack.pop(), для j = i + 1 и i − 1 отфильтровать dom[j]; если длина уменьшилась — в стек.',
  ],
  walkthrough: {
    steps: [
      { title: 'Суперпозиция и наблюдение', text: 'Сначала каждая клетка — «всё сразу»: в ней все тайлы. Шаг алгоритма: выбрать клетку, где выбор самый узкий (меньше всего вариантов), и «наблюсти» её — оставить один вариант с учётом весов. Узкие клетки первыми — потому что у них больше шансов упереться в противоречие: лучше решить их, пока вокруг есть свобода. Отсюда название — «коллапс волновой функции» по аналогии с квантовой механикой.' },
      { title: 'Пример урока по шагам', text: 'Зерно 5, тайлы вода 3, песок 1, трава 2, лес 2. Шаг 1: у всех 8 клеток по 4 варианта, next() = 0,690 → 0,690·8 = 5,5 → клетка 5. next() = 0,773 → r = 0,773·8 = 6,18: вода 3 → 3,18, песок → 2,18, трава → 0,18, лес → −1,82 < 0 — лес. Распространение: клетка 4 — {трава, лес}, клетка 6 — {трава, лес}, клетки 3 и 7 — {песок, трава, лес}. Шаг 2: меньше всех — клетки 4 и 6 (по 2), next() = 0,220 → клетка 4. И так далее, 8 выборов.', code: `const cell = ties[Math.floor(rng.next() * ties.length)];\nconst opts = tiles.filter((t) => dom[cell].includes(t.name));\nlet r = rng.next() * opts.reduce((s, t) => s + t.weight, 0);\nlet pick = opts[opts.length - 1].name;\nfor (const t of opts) {\n  r -= t.weight;\n  if (r < 0) { pick = t.name; break; }\n}` },
      { title: 'Распространение', text: 'После выбора соседям остаются только совместимые варианты; если сосед сузился — сужаем и его соседей. Это и есть главная работа WFC: один выбор может «прокатиться» через всю карту. Если у кого-то вариантов не осталось — противоречие. На полоске после полного распространения его не бывает (у цепочки нет циклов), в 2D — бывает: тогда начинают заново или откатывают последние выборы.', code: `const stack = [cell];\nwhile (stack.length) {\n  const i = stack.pop();\n  for (const j of [i + 1, i - 1]) {\n    if (j < 0 || j >= n) continue;\n    const keep = dom[j].filter((b) => dom[i].some((a) => (j > i ? canFollow(a, b) : canFollow(b, a))));\n    if (keep.length === dom[j].length) continue;\n    if (keep.length === 0) return null;\n    dom[j] = keep;\n    stack.push(j);\n  }\n}` },
    ],
    mistakes: [
      'Сужать только непосредственных соседей и не идти дальше — дальние клетки остаются с несовместимыми вариантами, противоречие всплывает позже и непонятно где.',
      'Путать направление: для соседа слева нужно canFollow(b, a) — b стоит слева от a.',
      'Выбирать вариант без весов (rng.pick) — редкие тайлы (песок, сундуки) выпадают так же часто, как фон.',
      'Брать всегда первую клетку из равных — генерация «ползёт» с левого края, картинка однообразнее.',
    ],
  },
});

// ---------- Predict и квизы ----------

export const seedPredict = predict({
  id: 'game-pg-seed-predict',
  level: 'J',
  code: `
function mulberry32(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const a = mulberry32(7), b = mulberry32(7);
console.log(a() === b());
a();
console.log(a() === b());
const c = mulberry32(7);
c(); c();
console.log(c() === b());
console.log(mulberry32(7)().toFixed(3));
`,
  expected: ['true', 'false', 'true', '0.012'],
});

export const seedQuiz = quiz({
  id: 'game-pg-seed-quiz',
  level: 'J',
  question: 'Зачем генератору уровней зерно и свой ГПСЧ вместо Math.random?',
  options: [
    { text: 'Чтобы одно и то же зерно давало тот же уровень: баг-репорт «зерно 7», повтор матча, «забег дня» для всех', correct: true, explain: 'Уровень — чистая функция от зерна. Хранить и передавать нужно одно число, а не всю карту.' },
    { text: 'Чтобы сервер и клиент построили одинаковый мир, не пересылая его', correct: true, explain: 'Так делают и Minecraft (зерно мира), и мультиплеерные roguelike: пересылается зерно, карта строится на месте.' },
    { text: 'Math.random нельзя посеять, а порядок его чисел разный при каждом запуске', correct: true, explain: 'В JS нет способа задать зерно Math.random — поэтому пишут свой (mulberry32, sfc32, xorshift) или берут пакет.' },
    { text: 'Свой ГПСЧ даёт «более случайные» числа', explain: 'Нет: mulberry32 — простой генератор, по качеству не лучше встроенного. Выигрыш — в воспроизводимости, а не в качестве.' },
    { text: 'Для генерации ключей и паролей тоже годится mulberry32 с зерном', explain: 'Нет: по нескольким числам состояние восстанавливается. Для безопасности — crypto.getRandomValues.' },
  ],
});

export const chunkQuiz = quiz({
  id: 'game-pg-chunk-quiz',
  level: 'M',
  question: 'Бесконечный мир строится по чанкам 16×16 по мере того, как игрок их видит. Как раздавать чанкам случайные числа?',
  options: [
    { text: 'Свой генератор на чанк: зерно = хеш(зерно мира, cx, cy)', correct: true, explain: 'Чанк зависит только от своих координат — не важно, в каком порядке их обходили и сколько раз выгружали.' },
    { text: 'Для плавного рельефа — шум от мировых координат, а не случайность «на чанк»', correct: true, explain: 'Шум — чистая функция (x, y): соседние чанки сходятся на границе без швов.' },
    { text: 'Один генератор на весь мир, чанки берут числа по очереди', explain: 'Тогда чанк зависит от порядка обхода: пошёл сначала на запад — получил другой мир. Видно в песочнице «Бесконечный мир» (M).' },
    { text: 'Math.random — всё равно чанк потом сохраняется на диск', explain: 'Сохранять каждый посещённый чанк дорого; и у других игроков с тем же зерном мир будет другим.' },
  ],
});

export const caveQuiz = quiz({
  id: 'game-pg-cave-quiz',
  level: 'M',
  question: 'Пещера клеточным автоматом 48×30. Что верно (числа — из урока)?',
  options: [
    { text: 'Больше доля стен в шуме — меньше пола и больше отрезанных карманов', correct: true, explain: 'По 50 зёрнам: 0,40 — в среднем 935 клеток пола и 1,2 области; 0,50 — 379 клеток и 5,2 области.' },
    { text: 'После нескольких шагов карта почти перестаёт меняться', correct: true, explain: 'Зерно 2: стен 722 → 689 → 680 → 671 → 670. Обычно хватает 4–5 шагов.' },
    { text: 'Правило гарантирует, что весь пол связан', explain: 'Нет: на том же зерне 2 — четыре области (9, 712, 5, 44). Связность — отдельный шаг: заливка и чистка или коридоры.' },
    { text: 'Клетки можно обновлять на месте, по одной', explain: 'Нет: правило считается по старой карте целиком; иначе результат зависит от направления обхода.' },
  ],
});

export const wfcQuiz = quiz({
  id: 'game-pg-wfc-quiz',
  level: 'S',
  question: 'Что верно про Wave Function Collapse?',
  options: [
    { text: 'Выбирают клетку с наименьшей неопределённостью: меньше вариантов — раньше', correct: true, explain: 'Узкие клетки решают первыми, пока вокруг свобода. Так противоречий меньше.' },
    { text: 'После выбора варианты соседей сужаются — и дальше, пока что-то меняется', correct: true, explain: 'Распространение — главная работа: один выбор может прокатиться через всю карту.' },
    { text: 'Противоречие (у клетки ноль вариантов) лечат перезапуском или откатом последних выборов', correct: true, explain: 'Простой путь — начать заново со следующими числами того же генератора; сложнее — стек выборов и откат (backtracking).' },
    { text: 'WFC гарантирует связность и «играбельность» уровня', explain: 'Нет: правила только про соседей. Связность, вход и выход проверяют отдельно (заливкой) или закладывают заранее, зафиксировав клетки до запуска.' },
    { text: 'WFC сам «учится» по примеру и понимает смысл уровня', explain: 'Нет: в режиме по примеру (overlapping) он лишь выписывает, какие кусочки N×N встречаются рядом. Никакого смысла — только локальные правила.' },
  ],
});
