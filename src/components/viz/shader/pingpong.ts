// Модель для PingPongViz (урок 42/18): игра «Жизнь» на сетке, как её считает GPU.
// Сетка — массив 0/1 построчно СНИЗУ вверх (как gl_FragCoord и текстура): индекс = y * w + x.
// Края склеены (тор), как у текстуры с REPEAT.

export type Grid = number[];

export const wrapIndex = (x: number, y: number, w: number, h: number) => (((y % h) + h) % h) * w + (((x % w) + w) % w);

/** Живых соседей у клетки (x, y) — восемь клеток вокруг, сама клетка не считается. */
export function neighbours(grid: Grid, w: number, h: number, x: number, y: number): number {
  let n = 0;
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) if (dx || dy) n += grid[wrapIndex(x + dx, y + dy, w, h)];
  return n;
}

/** Правило Конвея B3/S23: живая выживает при 2–3 соседях, мёртвая рождается при ровно 3. */
export const rule = (alive: number, n: number) => (n === 3 || (alive === 1 && n === 2) ? 1 : 0);

/** Правильный шаг (ping-pong): всё новое поколение считается только по старому. */
export function lifeStep(grid: Grid, w: number, h: number): Grid {
  const out = new Array<number>(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) out[y * w + x] = rule(grid[y * w + x], neighbours(grid, w, h, x, y));
  return out;
}

/**
 * Неправильный шаг «в одной текстуре»: клетки считаются по очереди (снизу вверх, слева направо) и пишут результат
 * туда же, откуда читают соседи. Клетки, посчитанные позже, видят часть соседей уже из НОВОГО поколения.
 * На GPU порядок вообще не определён — поэтому WebGL запрещает читать текстуру, в которую сейчас рисуешь.
 */
export function lifeStepInPlace(grid: Grid, w: number, h: number): Grid {
  const g = grid.slice();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) g[y * w + x] = rule(g[y * w + x], neighbours(g, w, h, x, y));
  return g;
}

/** Сетка w × h с живыми клетками в точках [x, y] (y — снизу). */
export function fromCells(w: number, h: number, cells: [number, number][]): Grid {
  const g = new Array<number>(w * h).fill(0);
  for (const [x, y] of cells) g[wrapIndex(x, y, w, h)] = 1;
  return g;
}

/** Глайдер, летящий вправо-вниз (в координатах «y снизу» — вправо и вниз по экрану). */
export const GLIDER: [number, number][] = [
  [1, 5],
  [2, 4],
  [0, 3],
  [1, 3],
  [2, 3],
];
