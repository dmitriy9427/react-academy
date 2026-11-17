// Модель урока 43/10: поиск пути по сетке. Карта — массив строк: '.' пол (цена 1), '~' болото (цена SWAMP),
// '#' стена. Цена шага — цена клетки, в которую входишь; по диагонали — ×√2. Срезать угол нельзя: диагональ
// разрешена, только если обе соседние по сторонам клетки проходимы.
// Одна функция search() ведёт BFS, Дейкстру, A* и жадный поиск; limit — сколько клеток раскрыть (для пошагового показа).

export type Cell = [number, number];
export type Algo = 'bfs' | 'dijkstra' | 'astar' | 'greedy';
export type Heur = 'manhattan' | 'octile' | 'euclid' | 'chebyshev' | 'zero';
export type Opts = { algo: Algo; heur: Heur; weight: number; diagonal: boolean };

export const SWAMP = 5;
export const EPS = 1e-9;

export const width = (g: string[]) => g[0].length;
export const passable = (g: string[], x: number, y: number) =>
  y >= 0 && y < g.length && x >= 0 && x < g[0].length && g[y][x] !== '#';
export const costOf = (g: string[], x: number, y: number) => (g[y][x] === '~' ? SWAMP : 1);

// Порядок соседей фиксирован: →, ↓, ←, ↑, потом диагонали ↘, ↙, ↖, ↗ — от него зависит, какой из равных путей найдётся.
const DIRS: Cell[] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
  [1, -1],
];

export function neighbors(g: string[], x: number, y: number, diagonal: boolean): { x: number; y: number; step: number }[] {
  const out: { x: number; y: number; step: number }[] = [];
  for (let k = 0; k < (diagonal ? 8 : 4); k++) {
    const [dx, dy] = DIRS[k];
    const nx = x + dx;
    const ny = y + dy;
    if (!passable(g, nx, ny)) continue;
    if (dx !== 0 && dy !== 0 && (!passable(g, x + dx, y) || !passable(g, x, y + dy))) continue;
    out.push({ x: nx, y: ny, step: dx !== 0 && dy !== 0 ? Math.SQRT2 : 1 });
  }
  return out;
}

export function heuristic(kind: Heur, dx: number, dy: number): number {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  switch (kind) {
    case 'manhattan':
      return ax + ay;
    case 'octile':
      return Math.max(ax, ay) + (Math.SQRT2 - 1) * Math.min(ax, ay);
    case 'euclid':
      return Math.hypot(ax, ay);
    case 'chebyshev':
      return Math.max(ax, ay);
    default:
      return 0;
  }
}

export function pathCost(g: string[], path: Cell[]): number {
  let c = 0;
  for (let i = 1; i < path.length; i++) {
    const [x, y] = path[i];
    const diag = x !== path[i - 1][0] && y !== path[i - 1][1];
    c += costOf(g, x, y) * (diag ? Math.SQRT2 : 1);
  }
  return c;
}

// Минимальная двоичная куча с функцией «a раньше b».
export class Heap<T> {
  items: T[] = [];
  constructor(private less: (a: T, b: T) => boolean) {}
  get size() {
    return this.items.length;
  }
  push(v: T) {
    const a = this.items;
    a.push(v);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(a[i], a[p])) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }
  pop(): T | undefined {
    const a = this.items;
    if (!a.length) return undefined;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.less(a[l], a[m])) m = l;
        if (r < a.length && this.less(a[r], a[m])) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}

export type State = {
  w: number;
  h: number;
  g: Float64Array; // BFS — число шагов, остальные — цена пути от старта; Infinity — ещё не видели
  hv: Float64Array; // эвристика клетки (0 у BFS и Дейкстры)
  state: Uint8Array; // 0 — не видели, 1 — в открытом списке, 2 — раскрыта (закрытый список)
  parent: Int32Array;
  order: number[]; // клетки в порядке раскрытия
  current: number; // последняя раскрытая клетка, -1 — ещё ни одной
  pushes: number; // сколько раз клали в открытый список (с повторами)
  maxOpen: number; // наибольший размер открытого списка
  done: boolean;
  found: boolean;
  path: Cell[];
  cost: number; // настоящая цена найденного пути (у BFS тоже — по ценам клеток)
};

type Node = { i: number; pri: number; hv: number; seq: number };

export function search(g: string[], start: Cell, goal: Cell, o: Opts, limit = Infinity): State {
  const w = width(g);
  const h = g.length;
  const n = w * h;
  const s: State = {
    w,
    h,
    g: new Float64Array(n).fill(Infinity),
    hv: new Float64Array(n),
    state: new Uint8Array(n),
    parent: new Int32Array(n).fill(-1),
    order: [],
    current: -1,
    pushes: 0,
    maxOpen: 0,
    done: false,
    found: false,
    path: [],
    cost: Infinity,
  };
  const useH = o.algo === 'astar' || o.algo === 'greedy';
  const hOf = (x: number, y: number) => (useH ? heuristic(o.heur, goal[0] - x, goal[1] - y) : 0);
  const pri = (gv: number, hv: number) =>
    o.algo === 'astar' ? gv + o.weight * hv : o.algo === 'greedy' ? hv : gv;
  // При равном приоритете: у A* и жадного — клетка ближе к цели (меньше h), потом — кто раньше положен (как очередь).
  const heap = new Heap<Node>((a, b) =>
    Math.abs(a.pri - b.pri) > EPS ? a.pri < b.pri : Math.abs(a.hv - b.hv) > EPS ? a.hv < b.hv : a.seq < b.seq,
  );
  let seq = 0;
  const si = start[1] * w + start[0];
  const gi = goal[1] * w + goal[0];
  if (!passable(g, start[0], start[1]) || !passable(g, goal[0], goal[1])) {
    s.done = true;
    return s;
  }
  s.g[si] = 0;
  s.hv[si] = hOf(start[0], start[1]);
  s.state[si] = 1;
  heap.push({ i: si, pri: pri(0, s.hv[si]), hv: s.hv[si], seq: seq++ });
  s.pushes = 1;
  s.maxOpen = 1;
  while (heap.size) {
    if (s.order.length >= limit) return s;
    const cur = heap.pop()!;
    if (s.state[cur.i] === 2) continue; // устаревшая запись: клетку уже раскрыли с меньшей ценой
    s.state[cur.i] = 2;
    s.order.push(cur.i);
    s.current = cur.i;
    if (cur.i === gi) {
      s.found = true;
      break;
    }
    const cx = cur.i % w;
    const cy = (cur.i - cx) / w;
    for (const nb of neighbors(g, cx, cy, o.diagonal)) {
      const ni = nb.y * w + nb.x;
      if (s.state[ni] === 2) continue;
      let ng: number;
      if (o.algo === 'bfs') {
        if (s.state[ni] === 1) continue; // BFS: первая встреча — самая короткая по шагам
        ng = s.g[cur.i] + 1;
      } else {
        ng = s.g[cur.i] + costOf(g, nb.x, nb.y) * nb.step;
        if (ng >= s.g[ni] - EPS) continue;
      }
      s.g[ni] = ng;
      s.hv[ni] = hOf(nb.x, nb.y);
      s.parent[ni] = cur.i;
      s.state[ni] = 1;
      heap.push({ i: ni, pri: pri(ng, s.hv[ni]), hv: s.hv[ni], seq: seq++ });
      s.pushes++;
    }
    let open = 0;
    for (let k = 0; k < n; k++) if (s.state[k] === 1) open++;
    if (open > s.maxOpen) s.maxOpen = open;
  }
  s.done = true;
  if (s.found) {
    for (let i = gi; i !== -1; i = s.parent[i]) s.path.push([i % w, Math.floor(i / w)]);
    s.path.reverse();
    s.cost = pathCost(g, s.path);
  }
  return s;
}

// Карта с буквами S и G → сетка без букв, старт и цель.
export function parseMap(rows: string[]): { grid: string[]; start: Cell; goal: Cell } {
  let start: Cell = [0, 0];
  let goal: Cell = [0, 0];
  const grid = rows.map((row, y) => {
    const sx = row.indexOf('S');
    const gx = row.indexOf('G');
    if (sx >= 0) start = [sx, y];
    if (gx >= 0) goal = [gx, y];
    return row.replace(/[SG]/g, '.');
  });
  return { grid, start, goal };
}

export type Preset = 'wall' | 'cup' | 'swamp' | 'maze';
export const PRESETS: { id: Preset; label: string; rows: string[] }[] = [
  {
    id: 'wall',
    label: 'стена',
    rows: [
      '..................',
      '..................',
      '.........#........',
      '.........#........',
      '.........#........',
      '...S.....#....G...',
      '.........#........',
      '.........#........',
      '.........#........',
      '..................',
      '..................',
    ],
  },
  {
    id: 'cup',
    label: 'подкова',
    rows: [
      '..................',
      '..................',
      '......#######.....',
      '............#.....',
      '............#.....',
      '...S........#..G..',
      '............#.....',
      '............#.....',
      '......#######.....',
      '..................',
      '..................',
    ],
  },
  {
    id: 'swamp',
    label: 'болото',
    rows: [
      '..................',
      '..................',
      '.......~~~~.......',
      '.......~~~~.......',
      '.......~~~~.......',
      '..S....~~~~....G..',
      '.......~~~~.......',
      '.......~~~~.......',
      '.......~~~~.......',
      '..................',
      '..................',
    ],
  },
  {
    id: 'maze',
    label: 'лабиринт',
    rows: [
      '..................',
      '.####.#####.####..',
      '.#..........#.....',
      '.#.######.#.#.###.',
      '...#....#.#...#...',
      '.S.#.##.#.####.G..',
      '...#..#...#....#..',
      '.#.####.###.##.#..',
      '.#......#....#....',
      '.########.##.####.',
      '..................',
    ],
  },
];

export const ALGOS: { id: Algo; label: string }[] = [
  { id: 'bfs', label: 'BFS' },
  { id: 'dijkstra', label: 'Дейкстра' },
  { id: 'astar', label: 'A*' },
  { id: 'greedy', label: 'жадный' },
];

export const HEURS: { id: Heur; label: string }[] = [
  { id: 'manhattan', label: 'манхэттен' },
  { id: 'octile', label: 'октиль' },
  { id: 'euclid', label: 'евклид' },
  { id: 'chebyshev', label: 'Чебышёв' },
  { id: 'zero', label: 'ноль' },
];
