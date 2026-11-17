// Модель урока 43/12 (процедурная генерация). Те же алгоритмы, что в решениях задач урока
// (content/43-gamedev/12-procgen.ex.ts) — тест сверяет их на многих зёрнах. Все числа текста урока — отсюда.

// ---------- ГПСЧ ----------

/** mulberry32: 32-битное состояние, каждый вызов — число в [0, 1). Одно зерно — одна последовательность. */
export function mulberry32(seed: number) {
  let a = seed | 0;
  return function next() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Rng = {
  next: () => number;
  int: (a: number, b: number) => number;
  range: (a: number, b: number) => number;
  pick: <T>(arr: T[]) => T;
  chance: (p: number) => boolean;
};

export function createRng(seed: number): Rng {
  const next = mulberry32(seed);
  return {
    next,
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    range: (a, b) => a + next() * (b - a),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
}

/** Тасование Фишера — Йетса: с конца, каждый элемент меняется со случайным из ещё не тронутых (включая себя). */
export function shuffle<T>(arr: T[], rng: Rng): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Хеш двух целых координат и зерна → [0, 1). Чистая функция: порядок вызовов не важен. */
export function hash2(x: number, y: number, seed: number) {
  let h = (seed | 0) ^ Math.imul(x | 0, 0x27d4eb2d);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= Math.imul(y | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// ---------- BSP-подземелье ----------

export type Rect = { x: number; y: number; w: number; h: number };
export type BspNode = Rect & { a?: BspNode; b?: BspNode; cut?: { dir: 'x' | 'y'; at: number }; room?: Rect };
export type Corridor = [number, number][]; // точки ломаной: начало, излом, конец
export type BspOpts = { minLeaf?: number; minRoom?: number; margin?: number };
export type BspEvent =
  | { kind: 'split'; node: Rect; dir: 'x' | 'y'; at: number }
  | { kind: 'leaf'; node: Rect }
  | { kind: 'room'; room: Rect; leaf: Rect }
  | { kind: 'corridor'; corridor: Corridor; from: Rect; to: Rect };

export const centerOf = (r: Rect): [number, number] => [r.x + Math.floor(r.w / 2), r.y + Math.floor(r.h / 2)];

export function bsp(w: number, h: number, rng: Rng, opts: BspOpts = {}) {
  const minLeaf = opts.minLeaf ?? 8;
  const minRoom = opts.minRoom ?? 3;
  const margin = opts.margin ?? 1;
  const events: BspEvent[] = [];
  const leaves: BspNode[] = [];

  // 1. Деление: режем поперёк длинной стороны; если она короче 2·minLeaf — поперёк другой; обе коротки — лист.
  function split(n: BspNode) {
    const canX = n.w >= 2 * minLeaf;
    const canY = n.h >= 2 * minLeaf;
    let dir: 'x' | 'y' | null = null;
    if (canX && (n.w >= n.h || !canY)) dir = 'x';
    else if (canY) dir = 'y';
    if (!dir) {
      leaves.push(n);
      events.push({ kind: 'leaf', node: { x: n.x, y: n.y, w: n.w, h: n.h } });
      return;
    }
    const size = dir === 'x' ? n.w : n.h;
    const at = rng.int(minLeaf, size - minLeaf);
    n.cut = { dir, at };
    events.push({ kind: 'split', node: { x: n.x, y: n.y, w: n.w, h: n.h }, dir, at });
    if (dir === 'x') {
      n.a = { x: n.x, y: n.y, w: at, h: n.h };
      n.b = { x: n.x + at, y: n.y, w: n.w - at, h: n.h };
    } else {
      n.a = { x: n.x, y: n.y, w: n.w, h: at };
      n.b = { x: n.x, y: n.y + at, w: n.w, h: n.h - at };
    }
    split(n.a);
    split(n.b);
  }
  const root: BspNode = { x: 0, y: 0, w, h };
  split(root);

  // 2. Комната в каждом листе: отступ margin от краёв листа, сторона от minRoom до «сколько влезает».
  const rooms: Rect[] = [];
  for (const leaf of leaves) {
    const rw = rng.int(minRoom, leaf.w - 2 * margin);
    const rh = rng.int(minRoom, leaf.h - 2 * margin);
    const rx = rng.int(leaf.x + margin, leaf.x + leaf.w - margin - rw);
    const ry = rng.int(leaf.y + margin, leaf.y + leaf.h - margin - rh);
    leaf.room = { x: rx, y: ry, w: rw, h: rh };
    rooms.push(leaf.room);
    events.push({ kind: 'room', room: leaf.room, leaf: { x: leaf.x, y: leaf.y, w: leaf.w, h: leaf.h } });
  }

  // 3. Коридоры снизу вверх: в каждом узле — пара комнат (левая половина × правая) с ближайшими центрами, L-образно.
  const corridors: Corridor[] = [];
  const roomsIn = (n: BspNode): Rect[] => (n.room ? [n.room] : [...roomsIn(n.a!), ...roomsIn(n.b!)]);
  function connect(n: BspNode) {
    if (!n.a || !n.b) return;
    connect(n.a);
    connect(n.b);
    let best: [Rect, Rect] | null = null;
    let bd = Infinity;
    for (const ra of roomsIn(n.a))
      for (const rb of roomsIn(n.b)) {
        const [ax, ay] = centerOf(ra);
        const [bx, by] = centerOf(rb);
        const d = Math.abs(ax - bx) + Math.abs(ay - by);
        if (d < bd) (bd = d), (best = [ra, rb]);
      }
    const [ra, rb] = best!;
    const [ax, ay] = centerOf(ra);
    const [bx, by] = centerOf(rb);
    // излом: сначала по x, потом по y — или наоборот (монетка)
    const c: Corridor = rng.chance(0.5) ? [[ax, ay], [bx, ay], [bx, by]] : [[ax, ay], [ax, by], [bx, by]];
    corridors.push(c);
    events.push({ kind: 'corridor', corridor: c, from: ra, to: rb });
  }
  connect(root);
  return { root, leaves, rooms, corridors, events };
}

/** Карта строками: '#' — камень, '.' — пол комнат и коридоров. */
export function carve(w: number, h: number, rooms: Rect[], corridors: Corridor[]): string[] {
  const g = Array.from({ length: h }, () => Array<string>(w).fill('#'));
  for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) g[y][x] = '.';
  for (const c of corridors)
    for (let k = 1; k < c.length; k++) {
      const [x0, y0] = c[k - 1];
      const [x1, y1] = c[k];
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) g[y][x] = '.';
    }
  return g.map((r) => r.join(''));
}

// ---------- Пещера: клеточный автомат ----------

/** Шум: у края карты — стена, внутри — стена с вероятностью fill. Один вызов rng на внутреннюю клетку, по строкам. */
export function caveNoise(w: number, h: number, rng: Rng, fill: number): string[] {
  const g: string[] = [];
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

/** Стен в квадрате 3×3 вокруг (x, y), включая саму клетку; за краем — стена. */
export function wallsAround(g: string[], x: number, y: number) {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) {
      const yy = y + dy;
      const xx = x + dx;
      if (yy < 0 || yy >= g.length || xx < 0 || xx >= g[0].length || g[yy][xx] === '#') n++;
    }
  return n;
}

/** Один шаг правила «4–5»: стена, если в квадрате 3×3 стен ≥ 5; край карты — всегда стена. */
export function caveStep(g: string[]): string[] {
  const h = g.length;
  const w = g[0].length;
  return g.map((_, y) => {
    let out = '';
    for (let x = 0; x < w; x++) {
      const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
      out += edge || wallsAround(g, x, y) >= 5 ? '#' : '.';
    }
    return out;
  });
}

/** Области пола (4-связность), номера по порядку обхода строк; sizes[k] — клеток в области k. */
export function regions(g: string[]) {
  const h = g.length;
  const w = g[0].length;
  const label = new Array<number>(w * h).fill(-1);
  const sizes: number[] = [];
  for (let s = 0; s < w * h; s++) {
    if (label[s] !== -1 || g[Math.floor(s / w)][s % w] === '#') continue;
    const id = sizes.length;
    const queue = [s];
    label[s] = id;
    for (let head = 0; head < queue.length; head++) {
      const i = queue[head];
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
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

/** Оставить самую большую область пола (при равных — первую), остальные залить стеной. */
export function keepLargest(g: string[]): string[] {
  const { label, sizes } = regions(g);
  if (sizes.length === 0) return g.slice();
  let best = 0;
  for (let k = 1; k < sizes.length; k++) if (sizes[k] > sizes[best]) best = k;
  const w = g[0].length;
  return g.map((row, y) => row.split('').map((ch, x) => (ch === '.' && label[y * w + x] !== best ? '#' : ch)).join(''));
}

export function cave(w: number, h: number, seed: number, fill = 0.45, steps = 4) {
  const rng = createRng(seed);
  const frames = [caveNoise(w, h, rng, fill)];
  for (let k = 0; k < steps; k++) frames.push(caveStep(frames[frames.length - 1]));
  const last = frames[frames.length - 1];
  return { frames, regions: regions(last), cleaned: keepLargest(last) };
}

// ---------- Шум: value noise и октавы ----------

export const smooth = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Value noise: случайные числа в целых узлах (hash2), между ними — плавная смесь (smoothstep по x и по y). */
export function valueNoise(x: number, y: number, seed: number) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const u = smooth(x - x0);
  const v = smooth(y - y0);
  const top = lerp(hash2(x0, y0, seed), hash2(x0 + 1, y0, seed), u);
  const bottom = lerp(hash2(x0, y0 + 1, seed), hash2(x0 + 1, y0 + 1, seed), u);
  return lerp(top, bottom, v);
}

/** Октавы (fBm): частота ×2, амплитуда ×½, у каждой октавы своё зерно seed + k; сумма делится на сумму амплитуд → [0, 1). */
export function fbm(x: number, y: number, seed: number, octaves: number) {
  let sum = 0;
  let amp = 1;
  let freq = 1;
  let norm = 0;
  for (let k = 0; k < octaves; k++) {
    sum += amp * valueNoise(x * freq, y * freq, seed + k);
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

export const BIOMES = [
  { id: 'deep', label: 'глубина', below: 0.3, color: '#1e3a8a' },
  { id: 'water', label: 'вода', below: 0.42, color: '#2563eb' },
  { id: 'sand', label: 'песок', below: 0.47, color: '#e7c77a' },
  { id: 'grass', label: 'трава', below: 0.6, color: '#4ade80' },
  { id: 'forest', label: 'лес', below: 0.7, color: '#15803d' },
  { id: 'rock', label: 'скалы', below: 0.8, color: '#78716c' },
  { id: 'snow', label: 'снег', below: Infinity, color: '#f1f5f9' },
] as const;

export const biomeOf = (v: number) => BIOMES.findIndex((b) => v < b.below);

// ---------- Wave Function Collapse ----------

export type Tile = { id: string; label: string; weight: number; color: string; edges?: [number, number, number, number] };
export type Tileset = { id: 'terrain' | 'pipes'; label: string; tiles: Tile[]; fits: (a: number, b: number, dir: number) => boolean; border?: (t: number, dir: number) => boolean };

// Направления: 0 → вправо, 1 ↓ вниз, 2 ← влево, 3 ↑ вверх. fits(a, b, dir): тайл b может стоять со стороны dir от a.
export const DIRS: [number, number][] = [[1, 0], [0, 1], [-1, 0], [0, -1]];

const TERRAIN: Tile[] = [
  { id: 'water', label: 'вода', weight: 4, color: '#2563eb' },
  { id: 'sand', label: 'песок', weight: 1, color: '#e7c77a' },
  { id: 'grass', label: 'трава', weight: 3, color: '#4ade80' },
  { id: 'forest', label: 'лес', weight: 2, color: '#15803d' },
  { id: 'rock', label: 'горы', weight: 1, color: '#78716c' },
];

// Трубы: у тайла выходы [→, ↓, ←, ↑] (1 — труба выходит в эту сторону). Тупиков нет — поэтому бывают противоречия.
const PIPE_EDGES: [string, [number, number, number, number], number][] = [
  [' ', [0, 0, 0, 0], 6],
  ['─', [1, 0, 1, 0], 2],
  ['│', [0, 1, 0, 1], 2],
  ['┌', [1, 1, 0, 0], 1],
  ['┐', [0, 1, 1, 0], 1],
  ['┘', [0, 0, 1, 1], 1],
  ['└', [1, 0, 0, 1], 1],
  ['├', [1, 1, 0, 1], 0.5],
  ['┬', [1, 1, 1, 0], 0.5],
  ['┤', [0, 1, 1, 1], 0.5],
  ['┴', [1, 0, 1, 1], 0.5],
  ['┼', [1, 1, 1, 1], 0.5],
];

export const TILESETS: Tileset[] = [
  {
    id: 'terrain',
    label: 'рельеф',
    tiles: TERRAIN,
    // соседи отличаются не больше чем на одну ступень: вода — песок — трава — лес — горы
    fits: (a, b) => Math.abs(a - b) <= 1,
  },
  {
    id: 'pipes',
    label: 'трубы',
    tiles: PIPE_EDGES.map(([id, edges, weight]) => ({ id, label: id === ' ' ? 'пусто' : id, weight, color: '#94a3b8', edges })),
    // выход a в сторону dir совпадает со входом b с обратной стороны
    fits: (a, b, dir) => PIPE_EDGES[a][1][dir] === PIPE_EDGES[b][1][(dir + 2) % 4],
    // у края карты труба наружу не выходит
    border: (t, dir) => PIPE_EDGES[t][1][dir] === 0,
  },
];

export const popcount = (m: number) => {
  let c = 0;
  for (; m; m &= m - 1) c++;
  return c;
};

export type WfcStep = {
  attempt: number;
  cell: number; // -1 — начальное сужение у края
  tile: number;
  domains: number[]; // маски вариантов после шага
  contradiction: number; // клетка, где вариантов не осталось (-1 — нет)
  changed: number; // сколько клеток сузило распространение
};

export function wfc(w: number, h: number, set: Tileset, seed: number, maxAttempts = 30) {
  const n = set.tiles.length;
  const all = (1 << n) - 1;
  // allow[dir][a] — маска тайлов, которые могут стоять со стороны dir от a
  const allow = DIRS.map((_, dir) => set.tiles.map((_, a) => set.tiles.reduce((m, _, b) => (set.fits(a, b, dir) ? m | (1 << b) : m), 0)));
  const rng = createRng(seed);
  const steps: WfcStep[] = [];
  let result: number[] | null = null;
  let attempt = 1;
  for (; attempt <= maxAttempts && !result; attempt++) {
    const dom = new Array<number>(w * h).fill(all);
    const stack: number[] = [];
    if (set.border) {
      for (let i = 0; i < w * h; i++) {
        const x = i % w;
        const y = (i - x) / w;
        let m = dom[i];
        for (let dir = 0; dir < 4; dir++) {
          const nx = x + DIRS[dir][0];
          const ny = y + DIRS[dir][1];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) for (let t = 0; t < n; t++) if (!set.border(t, dir)) m &= ~(1 << t);
        }
        if (m !== dom[i]) (dom[i] = m), stack.push(i);
      }
    }
    const narrowed = stack.length;
    let bad = propagate(dom, stack, w, h, allow);
    if (set.border) steps.push({ attempt, cell: -1, tile: -1, domains: dom.slice(), contradiction: bad.at, changed: narrowed + bad.changed });
    while (bad.at < 0) {
      // клетки с наименьшим числом вариантов (> 1); из равных — случайная
      let ties: number[] = [];
      let best = Infinity;
      for (let i = 0; i < w * h; i++) {
        const c = popcount(dom[i]);
        if (c <= 1) continue;
        if (c < best) (best = c), (ties = [i]);
        else if (c === best) ties.push(i);
      }
      if (ties.length === 0) {
        result = dom.map((m) => 31 - Math.clz32(m));
        break;
      }
      const cell = ties[Math.floor(rng.next() * ties.length)];
      // выбор с весами: r = next() · сумма весов, идём по вариантам по порядку
      let total = 0;
      for (let t = 0; t < n; t++) if (dom[cell] & (1 << t)) total += set.tiles[t].weight;
      let r = rng.next() * total;
      let tile = -1;
      for (let t = 0; t < n; t++) {
        if (!(dom[cell] & (1 << t))) continue;
        tile = t;
        r -= set.tiles[t].weight;
        if (r < 0) break;
      }
      dom[cell] = 1 << tile;
      bad = propagate(dom, [cell], w, h, allow);
      steps.push({ attempt, cell, tile, domains: dom.slice(), contradiction: bad.at, changed: bad.changed });
    }
  }
  return { steps, result, attempts: attempt - 1, allow };
}

/** Распространение: пока есть изменённые клетки — сузить их соседей до совместимых. at ≥ 0 — где вариантов не осталось. */
function propagate(dom: number[], stack: number[], w: number, h: number, allow: number[][]) {
  const touched = new Set<number>();
  while (stack.length) {
    const i = stack.pop()!;
    const x = i % w;
    const y = (i - x) / w;
    for (let dir = 0; dir < 4; dir++) {
      const nx = x + DIRS[dir][0];
      const ny = y + DIRS[dir][1];
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const j = ny * w + nx;
      let ok = 0;
      for (let t = 0, m = dom[i]; m; t++, m >>= 1) if (m & 1) ok |= allow[dir][t];
      const nd = dom[j] & ok;
      if (nd === dom[j]) continue;
      dom[j] = nd;
      touched.add(j);
      if (nd === 0) return { at: j, changed: touched.size };
      stack.push(j);
    }
  }
  return { at: -1, changed: touched.size };
}

/** WFC на полоске (как в задаче урока): tiles — [{ name, weight }], canFollow(a, b) — b может стоять справа от a.
 *  Противоречие (у клетки не осталось вариантов) → result = null; повтор попытки — дело вызывающего. */
export function wfc1d(n: number, tiles: { name: string; weight: number }[], canFollow: (a: string, b: string) => boolean, rng: Rng) {
  const log: { cell: number; ties: number[]; tile: string; domains: string[][] }[] = [];
  const dom = Array.from({ length: n }, () => tiles.map((t) => t.name));
  for (;;) {
    let ties: number[] = [];
    for (let i = 0; i < n; i++) {
      if (dom[i].length <= 1) continue;
      if (ties.length === 0 || dom[i].length < dom[ties[0]].length) ties = [i];
      else if (dom[i].length === dom[ties[0]].length) ties.push(i);
    }
    if (ties.length === 0) return { result: dom.map((d) => d[0]), log };
    const cell = ties[Math.floor(rng.next() * ties.length)];
    const opts = tiles.filter((t) => dom[cell].includes(t.name));
    let r = rng.next() * opts.reduce((s, t) => s + t.weight, 0);
    let pick = opts[opts.length - 1].name;
    for (const t of opts) {
      r -= t.weight;
      if (r < 0) {
        pick = t.name;
        break;
      }
    }
    dom[cell] = [pick];
    // распространение: от изменённой клетки к соседям, пока что-то сужается
    const stack = [cell];
    let failed = false;
    while (stack.length && !failed) {
      const i = stack.pop()!;
      for (const j of [i + 1, i - 1]) {
        if (j < 0 || j >= n) continue;
        const keep = dom[j].filter((b) => dom[i].some((a) => (j > i ? canFollow(a, b) : canFollow(b, a))));
        if (keep.length === dom[j].length) continue;
        dom[j] = keep;
        if (keep.length === 0) {
          failed = true;
          break;
        }
        stack.push(j);
      }
    }
    log.push({ cell, ties, tile: pick, domains: dom.map((d) => d.slice()) });
    if (failed) return { result: null, log };
  }
}
