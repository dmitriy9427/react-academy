import { describe, expect, it } from 'vitest';
import { costOf, Heap, heuristic, neighbors, parseMap, passable, PRESETS, search, type Algo, type Cell, type Heur } from './pathfind';

// Эталон: Беллман — Форд (релаксация всех рёбер, пока что-то меняется) — медленно, но очевидно верно.
function bellman(g: string[], start: Cell, goal: Cell, diagonal: boolean) {
  const w = g[0].length;
  const d = new Map<number, number>([[start[1] * w + start[0], 0]]);
  for (let changed = true; changed; ) {
    changed = false;
    for (let y = 0; y < g.length; y++)
      for (let x = 0; x < w; x++) {
        const dv = d.get(y * w + x);
        if (dv === undefined) continue;
        for (const nb of neighbors(g, x, y, diagonal)) {
          const nv = dv + costOf(g, nb.x, nb.y) * nb.step;
          const k = nb.y * w + nb.x;
          if (nv < (d.get(k) ?? Infinity) - 1e-9) (d.set(k, nv), (changed = true));
        }
      }
  }
  return d.get(goal[1] * w + goal[0]) ?? Infinity;
}

function randomMap(seed: number, w = 14, h = 9): string[] {
  let s = seed;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) => {
      if ((x === 0 && y === 0) || (x === w - 1 && y === h - 1)) return '.';
      const r = rnd();
      return r < 0.25 ? '#' : r < 0.4 ? '~' : '.';
    }).join(''),
  );
}

function validPath(g: string[], path: Cell[], diagonal: boolean) {
  for (let i = 1; i < path.length; i++) {
    const [px, py] = path[i - 1];
    const ok = neighbors(g, px, py, diagonal).some((n) => n.x === path[i][0] && n.y === path[i][1]);
    if (!ok) return false;
  }
  return true;
}

describe('pathfind', () => {
  it('эвристики на (3, 5)', () => {
    expect(heuristic('manhattan', 3, -5)).toBe(8);
    expect(heuristic('chebyshev', 3, 5)).toBe(5);
    expect(heuristic('octile', 3, 5)).toBeCloseTo(5 + 3 * (Math.SQRT2 - 1), 12);
    expect(heuristic('euclid', 3, 5)).toBeCloseTo(Math.sqrt(34), 12);
    expect(heuristic('zero', 3, 5)).toBe(0);
  });

  it('соседи: стены, края, срезание углов', () => {
    const g = ['...', '.#.', '...'];
    expect(neighbors(g, 0, 0, true).map((n) => [n.x, n.y])).toEqual([
      [1, 0],
      [0, 1],
    ]);
    expect(neighbors(g, 1, 0, true).map((n) => [n.x, n.y])).toEqual([
      [2, 0],
      [0, 0],
    ]);
    expect(neighbors(['...', '...', '...'], 1, 1, true)).toHaveLength(8);
    expect(passable(g, -1, 0)).toBe(false);
  });

  it('куча отдаёт по возрастанию', () => {
    const h = new Heap<number>((a, b) => a < b);
    const xs = [5, 3, 9, 1, 1, 7, 2, 8, 0, 6];
    xs.forEach((x) => h.push(x));
    const out: number[] = [];
    while (h.size) out.push(h.pop()!);
    expect(out).toEqual([...xs].sort((a, b) => a - b));
    expect(h.pop()).toBeUndefined();
  });

  const admissible: [boolean, Heur[]][] = [
    [false, ['manhattan', 'octile', 'euclid', 'chebyshev', 'zero']],
    [true, ['octile', 'euclid', 'chebyshev', 'zero']],
  ];
  const maps = [...PRESETS.map((p) => parseMap(p.rows)), ...[1, 2, 3, 4, 5, 6].map((sd) => ({ grid: randomMap(sd), start: [0, 0] as Cell, goal: [13, 8] as Cell }))];

  it('Дейкстра и A* с допустимой эвристикой дают цену эталона', () => {
    for (const m of maps)
      for (const [diagonal, hs] of admissible) {
        const best = bellman(m.grid, m.start, m.goal, diagonal);
        const d = search(m.grid, m.start, m.goal, { algo: 'dijkstra', heur: 'zero', weight: 1, diagonal });
        expect(d.cost).toBeCloseTo(best, 9);
        for (const heur of hs) {
          const a = search(m.grid, m.start, m.goal, { algo: 'astar', heur, weight: 1, diagonal });
          expect(a.cost).toBeCloseTo(best, 9);
          expect(a.order.length).toBeLessThanOrEqual(d.order.length);
          if (a.found) expect(validPath(m.grid, a.path, diagonal)).toBe(true);
        }
      }
  });

  it('BFS — наименьшее число шагов; путь из соседних клеток', () => {
    for (const m of maps)
      for (const diagonal of [false, true]) {
        const flat = m.grid.map((r) => r.replace(/~/g, '.'));
        const b = search(m.grid, m.start, m.goal, { algo: 'bfs', heur: 'zero', weight: 1, diagonal });
        // на карте без болота цена шага 1 (без диагоналей) — BFS оптимален по шагам
        const steps = search(flat, m.start, m.goal, { algo: 'bfs', heur: 'zero', weight: 1, diagonal: false });
        if (!diagonal && steps.found) expect(steps.cost).toBeCloseTo(bellman(flat, m.start, m.goal, false), 9);
        if (b.found) expect(validPath(m.grid, b.path, diagonal)).toBe(true);
      }
  });

  it('вес и жадный поиск не хуже по раскрытиям, но могут дать путь дороже', () => {
    const { grid, start, goal } = parseMap(PRESETS.find((p) => p.id === 'maze')!.rows);
    const o = (algo: Algo, weight = 1) => search(grid, start, goal, { algo, heur: 'manhattan', weight, diagonal: false });
    expect(o('astar').cost).toBe(26);
    expect(o('astar', 2).cost).toBe(34);
    expect(o('greedy').order.length).toBeLessThan(o('astar').order.length);
  });

  it('limit останавливает после стольких раскрытий; недостижимая цель', () => {
    const { grid, start, goal } = parseMap(PRESETS[0].rows);
    const s = search(grid, start, goal, { algo: 'astar', heur: 'manhattan', weight: 1, diagonal: false }, 5);
    expect(s.order).toHaveLength(5);
    expect(s.done).toBe(false);
    expect(s.state[s.current]).toBe(2);
    const closed = ['.#.', '##.', '...'];
    const u = search(closed, [0, 0], [2, 2], { algo: 'dijkstra', heur: 'zero', weight: 1, diagonal: true });
    expect(u).toMatchObject({ done: true, found: false, path: [] });
    expect(u.order).toHaveLength(1);
  });
});
