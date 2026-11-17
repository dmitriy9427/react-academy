// Модель BroadPhaseViz (урок 43/06): широкая фаза столкновений четырьмя способами — все пары, sweep and prune,
// равномерная сетка (spatial hash), quadtree. Каждый способ возвращает найденные пересечения (они обязаны совпасть
// с перебором) и число проверок пар — сколько раз пришлось сравнить два прямоугольника.

export type Box = { x: number; y: number; w: number; h: number };
export type Pair = [number, number];
export type Method = 'brute' | 'sap' | 'grid' | 'quad';

export type Result = {
  /** Проверок «пересекаются ли два прямоугольника» (узкая фаза для AABB). */
  checks: number;
  /** Пересекающиеся пары, i < j, по возрастанию. */
  pairs: Pair[];
};

export type GridResult = Result & {
  /** Пар, перебранных в ячейках, с повторами (одна пара в двух ячейках — два раза). */
  raw: number;
  cells: Map<string, number[]>;
};

export type QuadNode = {
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  items: number[];
  kids: QuadNode[] | null;
};

export type QuadResult = Result & { root: QuadNode; nodes: number };

/** Касание — не пересечение (как в уроке 05). */
export const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

export const pairCount = (n: number) => (n * (n - 1)) / 2;

const sortPairs = (pairs: Pair[]) => pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
const ordered = (i: number, j: number): Pair => (i < j ? [i, j] : [j, i]);

export function brute(boxes: Box[]): Result {
  const pairs: Pair[] = [];
  let checks = 0;
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      checks++;
      if (overlaps(boxes[i], boxes[j])) pairs.push([i, j]);
    }
  return { checks, pairs };
}

/** Sweep and prune по оси x: сортировка по левому краю и список «активных» — тех, чья тень ещё не кончилась. */
export function sap(boxes: Box[]): Result & { order: number[] } {
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[a].x - boxes[b].x || a - b);
  const active: number[] = [];
  const pairs: Pair[] = [];
  let checks = 0;
  for (const i of order) {
    const b = boxes[i];
    // Выбросить тех, чья правая сторона левее (или ровно на) левой стороны b: дальше по x они уже никого не встретят.
    for (let k = active.length - 1; k >= 0; k--) {
      const a = boxes[active[k]];
      if (a.x + a.w <= b.x) active.splice(k, 1);
    }
    for (const j of active) {
      checks++;
      if (overlaps(boxes[j], b)) pairs.push(ordered(i, j));
    }
    active.push(i);
  }
  return { checks, pairs: sortPairs(pairs), order };
}

/** Ячейки, которые накрывает прямоугольник: от floor(лево / size) до floor(право / size). */
export function cellRange(b: Box, size: number) {
  return {
    x0: Math.floor(b.x / size),
    y0: Math.floor(b.y / size),
    x1: Math.floor((b.x + b.w) / size),
    y1: Math.floor((b.y + b.h) / size),
  };
}

export function grid(boxes: Box[], size: number): GridResult {
  const cells = new Map<string, number[]>();
  boxes.forEach((b, i) => {
    const r = cellRange(b, size);
    for (let cy = r.y0; cy <= r.y1; cy++)
      for (let cx = r.x0; cx <= r.x1; cx++) {
        const key = cx + ',' + cy;
        const list = cells.get(key);
        if (list) list.push(i);
        else cells.set(key, [i]);
      }
  });
  const seen = new Set<number>();
  const pairs: Pair[] = [];
  let raw = 0;
  const n = boxes.length;
  for (const list of cells.values())
    for (let a = 0; a < list.length; a++)
      for (let b = a + 1; b < list.length; b++) {
        raw++;
        const [i, j] = ordered(list[a], list[b]);
        const key = i * n + j;
        if (seen.has(key)) continue;
        seen.add(key);
        if (overlaps(boxes[i], boxes[j])) pairs.push([i, j]);
      }
  return { checks: seen.size, raw, pairs: sortPairs(pairs), cells };
}

const fits = (node: Box, b: Box) => b.x >= node.x && b.y >= node.y && b.x + b.w <= node.x + node.w && b.y + b.h <= node.y + node.h;

/** Quadtree: в узле не больше capacity объектов, иначе — деление на 4; объект, который не влезает целиком ни в
 *  одного ребёнка (лежит на границе), остаётся в узле. Пары — запросом каждого объекта, j > i. */
export type Straddle = 'parent' | 'leaves';

export function quadtree(boxes: Box[], bounds: Box, capacity: number, maxDepth: number, straddle: Straddle = 'parent'): QuadResult {
  if (straddle === 'leaves') return quadLeaves(boxes, bounds, capacity, maxDepth);
  let nodes = 1;
  const make = (x: number, y: number, w: number, h: number, depth: number): QuadNode => ({ x, y, w, h, depth, items: [], kids: null });
  const root = make(bounds.x, bounds.y, bounds.w, bounds.h, 0);

  const childFor = (node: QuadNode, b: Box) => node.kids!.find((k) => fits(k, b)) ?? null;
  const insert = (node: QuadNode, i: number) => {
    if (node.kids) {
      const k = childFor(node, boxes[i]);
      if (k) return insert(k, i);
      node.items.push(i);
      return;
    }
    node.items.push(i);
    if (node.items.length > capacity && node.depth < maxDepth) {
      const hw = node.w / 2;
      const hh = node.h / 2;
      const d = node.depth + 1;
      node.kids = [make(node.x, node.y, hw, hh, d), make(node.x + hw, node.y, hw, hh, d), make(node.x, node.y + hh, hw, hh, d), make(node.x + hw, node.y + hh, hw, hh, d)];
      nodes += 4;
      const old = node.items;
      node.items = [];
      for (const j of old) {
        const k = childFor(node, boxes[j]);
        if (k) insert(k, j);
        else node.items.push(j);
      }
    }
  };
  boxes.forEach((_, i) => insert(root, i));

  const pairs: Pair[] = [];
  let checks = 0;
  boxes.forEach((b, i) => {
    query(root, b, (j) => {
      if (j <= i) return;
      checks++;
      if (overlaps(b, boxes[j])) pairs.push([i, j]);
    });
  });
  return { checks, pairs: sortPairs(pairs), root, nodes };
}

/** Вариант «во все листья»: объект на границе кладётся во всех детей, которых задевает; объекты живут только в
 *  листьях, пары — внутри листьев, повторы отсекаются множеством (как у сетки). */
function quadLeaves(boxes: Box[], bounds: Box, capacity: number, maxDepth: number): QuadResult & { raw: number } {
  let nodes = 1;
  const make = (x: number, y: number, w: number, h: number, depth: number): QuadNode => ({ x, y, w, h, depth, items: [], kids: null });
  const root = make(bounds.x, bounds.y, bounds.w, bounds.h, 0);
  const insert = (node: QuadNode, i: number) => {
    if (!overlaps(node, boxes[i]) && !fits(node, boxes[i])) return;
    if (node.kids) {
      for (const k of node.kids) insert(k, i);
      return;
    }
    node.items.push(i);
    if (node.items.length > capacity && node.depth < maxDepth) {
      const hw = node.w / 2;
      const hh = node.h / 2;
      const d = node.depth + 1;
      node.kids = [make(node.x, node.y, hw, hh, d), make(node.x + hw, node.y, hw, hh, d), make(node.x, node.y + hh, hw, hh, d), make(node.x + hw, node.y + hh, hw, hh, d)];
      nodes += 4;
      const old = node.items;
      node.items = [];
      for (const j of old) for (const k of node.kids) insert(k, j);
    }
  };
  boxes.forEach((_, i) => insert(root, i));
  const seen = new Set<number>();
  const pairs: Pair[] = [];
  let raw = 0;
  const n = boxes.length;
  eachNode(root, (node) => {
    const list = node.items;
    for (let a = 0; a < list.length; a++)
      for (let b = a + 1; b < list.length; b++) {
        raw++;
        const [i, j] = ordered(list[a], list[b]);
        if (seen.has(i * n + j)) continue;
        seen.add(i * n + j);
        if (overlaps(boxes[i], boxes[j])) pairs.push([i, j]);
      }
  });
  return { checks: seen.size, raw, pairs: sortPairs(pairs), root, nodes };
}

/** Все объекты из узлов, чьи границы пересекают range (с касанием: объект может лежать ровно на краю узла). */
export function query(node: QuadNode, range: Box, visit: (i: number) => void) {
  const touch = range.x <= node.x + node.w && node.x <= range.x + range.w && range.y <= node.y + node.h && node.y <= range.y + range.h;
  if (!touch) return;
  node.items.forEach(visit);
  if (node.kids) for (const k of node.kids) query(k, range, visit);
}

export function eachNode(node: QuadNode, fn: (n: QuadNode) => void) {
  fn(node);
  if (node.kids) for (const k of node.kids) eachNode(k, fn);
}

// ---------- Сцены ----------

export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

export type Body = Box & { vx: number; vy: number };
export type Layout = 'uniform' | 'cluster' | 'column' | 'mixed';

export const LAYOUTS: { id: Layout; label: string }[] = [
  { id: 'uniform', label: 'равномерно' },
  { id: 'cluster', label: 'кучками' },
  { id: 'column', label: 'столбом' },
  { id: 'mixed', label: 'мелкие + крупные' },
];

export const FIELD = { w: 480, h: 300 };

/** n объектов 6–12 px на поле 480×300; одинаковый seed — одинаковая сцена (числа урока берутся отсюда). */
export function makeScene(n: number, layout: Layout, seed = 7): Body[] {
  const r = rng(seed);
  const out: Body[] = [];
  const centers = [
    [110, 90],
    [330, 200],
    [380, 70],
  ];
  for (let i = 0; i < n; i++) {
    let w = 6 + Math.floor(r() * 7);
    let h = 6 + Math.floor(r() * 7);
    if (layout === 'mixed' && i % 25 === 0) {
      w = 60 + Math.floor(r() * 40);
      h = 40 + Math.floor(r() * 30);
    }
    let x: number;
    let y: number;
    if (layout === 'cluster') {
      const c = centers[i % 3];
      // Сумма трёх равномерных — почти нормальное распределение вокруг центра кучки.
      x = c[0] + (r() + r() + r() - 1.5) * 60;
      y = c[1] + (r() + r() + r() - 1.5) * 50;
    } else if (layout === 'column') {
      x = 220 + r() * 40;
      y = r() * (FIELD.h - h);
    } else {
      x = r() * (FIELD.w - w);
      y = r() * (FIELD.h - h);
    }
    x = Math.round(Math.min(FIELD.w - w, Math.max(0, x)));
    y = Math.round(Math.min(FIELD.h - h, Math.max(0, y)));
    const a = r() * Math.PI * 2;
    const sp = 20 + r() * 40;
    out.push({ x, y, w, h, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
  }
  return out;
}

/** Шаг движения с отскоком от краёв поля. */
export function stepScene(bodies: Body[], dt: number) {
  for (const b of bodies) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < 0) (b.x = 0), (b.vx = Math.abs(b.vx));
    if (b.x + b.w > FIELD.w) (b.x = FIELD.w - b.w), (b.vx = -Math.abs(b.vx));
    if (b.y < 0) (b.y = 0), (b.vy = Math.abs(b.vy));
    if (b.y + b.h > FIELD.h) (b.y = FIELD.h - b.h), (b.vy = -Math.abs(b.vy));
  }
}

export function run(method: Method, boxes: Box[], opts: { cell: number; capacity: number; maxDepth?: number; straddle?: Straddle }): Result {
  if (method === 'brute') return brute(boxes);
  if (method === 'sap') return sap(boxes);
  if (method === 'grid') return grid(boxes, opts.cell);
  return quadtree(boxes, { x: 0, y: 0, w: FIELD.w, h: FIELD.h }, opts.capacity, opts.maxDepth ?? 6, opts.straddle);
}
