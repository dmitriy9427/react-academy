// Модель LineRasterViz (38/02): какие пиксели закрашивают четыре способа нарисовать отрезок между центрами
// пикселей (x0, y0) → (x1, y1). Ряды идут сверху вниз, как в ImageData. Формулы — те же, что в уроке и в
// решениях задач 02-lines.ex.ts (тест lineraster.test.ts сверяет контрольные числа урока).

export type Pt = [number, number];
export type LineMode = 'naive' | 'dda' | 'bresenham' | 'wu';

export interface Px {
  x: number;
  y: number;
  /** Доля яркости 0…1 (для Ву; у остальных 1). */
  a: number;
}

/** Шаг Брезенхэма: какой пиксель поставлен и как изменилось d. */
export interface BresStep {
  i: number;
  x: number;
  y: number;
  d: number;
  /** d ≥ 0 — следующий пиксель сдвинется и по короткой оси. */
  shift: boolean;
  next: number;
}

/** Шаг Ву: точное смещение t по короткой оси, два пикселя и их доли. */
export interface WuStep {
  i: number;
  t: number;
  q: number;
  f: number;
  a: Px;
  b: Px;
}

export interface LineResult {
  pixels: Px[];
  /** Пояснение для наивного способа: почему пикселей меньше, чем нужно, или нет совсем. */
  note?: string;
  /** Для наивного: пиксель (0, 0), закрашенный из-за NaN (data.set со смещением NaN). */
  nanCorner?: boolean;
  bres?: { M: number; m: number; steep: boolean; sx: number; sy: number; steps: BresStep[] };
  wu?: WuStep[];
  dda?: { steps: number; dx: number; dy: number };
}

const sign = (v: number) => (v >= 0 ? 1 : -1);

/** y = kx + b, цикл по x от x0 до x1 — ровно код урока, с его поломками. */
export function naiveLine([x0, y0]: Pt, [x1, y1]: Pt): LineResult {
  const k = (y1 - y0) / (x1 - x0);
  const b = y0 - k * x0;
  const pixels: Px[] = [];
  let nanCorner = false;
  for (let x = x0; x <= x1; x++) {
    const y = Math.round(k * x + b);
    if (Number.isNaN(y)) nanCorner = true;
    else pixels.push({ x, y, a: 1 });
  }
  let note: string | undefined;
  if (x1 < x0) note = 'x1 < x0: условие x <= x1 ложно сразу — цикл не выполнился ни разу.';
  else if (x1 === x0 && y1 !== y0) note = 'x1 = x0: k = ±Infinity, k·x + b = NaN — вместо линии одна точка в углу (0, 0).';
  else if (Math.abs(y1 - y0) > Math.abs(x1 - x0)) note = `Круче 45°: ${pixels.length} пикс. на ${Math.abs(y1 - y0) + 1} рядов — дырки.`;
  else if (x1 === x0) note = 'Начало = конец: k = 0 / 0 = NaN — точка в углу (0, 0).';
  return { pixels, note, nanCorner };
}

/** DDA: шаги по длинной оси, каждая точка — от начала (без накопления ошибки). */
export function ddaLine([x0, y0]: Pt, [x1, y1]: Pt): LineResult {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  const dx = steps === 0 ? 0 : (x1 - x0) / steps;
  const dy = steps === 0 ? 0 : (y1 - y0) / steps;
  const pixels: Px[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = steps === 0 ? x0 : x0 + ((x1 - x0) * i) / steps;
    const y = steps === 0 ? y0 : y0 + ((y1 - y0) * i) / steps;
    pixels.push({ x: Math.round(x), y: Math.round(y), a: 1 });
  }
  return { pixels, dda: { steps, dx, dy } };
}

/** Брезенхэм для восьми направлений — как решение задачи lineBresenham. */
export function bresenhamLine([x0, y0]: Pt, [x1, y1]: Pt): LineResult {
  const ax = Math.abs(x1 - x0);
  const ay = Math.abs(y1 - y0);
  const sx = sign(x1 - x0);
  const sy = sign(y1 - y0);
  const steep = ay > ax;
  const M = steep ? ay : ax;
  const m = steep ? ax : ay;
  let d = 2 * m - M;
  let x = x0;
  let y = y0;
  const pixels: Px[] = [];
  const steps: BresStep[] = [];
  for (let i = 0; i <= M; i++) {
    pixels.push({ x, y, a: 1 });
    const was = d;
    const shift = d >= 0;
    if (shift) {
      if (steep) x += sx;
      else y += sy;
      d -= 2 * M;
    }
    d += 2 * m;
    if (steep) y += sy;
    else x += sx;
    steps.push({ i, x: pixels[i].x, y: pixels[i].y, d: was, shift, next: d });
  }
  return { pixels, bres: { M, m, steep, sx, sy, steps } };
}

/** Упрощённый Ву (целые концы): два пикселя на шаг, доли 1 − f и f — как решение задачи lineWu. */
export function wuLine([x0, y0]: Pt, [x1, y1]: Pt): LineResult {
  const ax = Math.abs(x1 - x0);
  const ay = Math.abs(y1 - y0);
  const sx = sign(x1 - x0);
  const sy = sign(y1 - y0);
  const steep = ay > ax;
  const M = steep ? ay : ax;
  const m = steep ? ax : ay;
  const pixels: Px[] = [];
  const wu: WuStep[] = [];
  for (let i = 0; i <= M; i++) {
    const t = M === 0 ? 0 : (i * m) / M;
    const q = Math.floor(t);
    const f = t - q;
    const at = (off: number, a: number): Px => ({
      x: x0 + sx * (steep ? off : i),
      y: y0 + sy * (steep ? i : off),
      a,
    });
    const a = at(q, 1 - f);
    const b = at(q + 1, f);
    pixels.push(a);
    if (f > 0) pixels.push(b);
    wu.push({ i, t, q, f, a, b });
  }
  return { pixels, wu };
}

export function rasterLine(mode: LineMode, p0: Pt, p1: Pt): LineResult {
  if (mode === 'naive') return naiveLine(p0, p1);
  if (mode === 'dda') return ddaLine(p0, p1);
  if (mode === 'bresenham') return bresenhamLine(p0, p1);
  return wuLine(p0, p1);
}

/** Расстояние от центра пикселя до идеальной прямой — по короткой оси (как свойство «близкий к идеалу»). */
export function shortAxisError(p: Px, [x0, y0]: Pt, [x1, y1]: Pt): number {
  const ax = Math.abs(x1 - x0);
  const ay = Math.abs(y1 - y0);
  if (ax === 0 && ay === 0) return Math.hypot(p.x - x0, p.y - y0);
  if (ay > ax) {
    const x = x0 + ((x1 - x0) * (p.y - y0)) / (y1 - y0);
    return Math.abs(p.x - x);
  }
  const y = y0 + ((y1 - y0) * (p.x - x0)) / (x1 - x0);
  return Math.abs(p.y - y);
}

/** Есть ли дырки: соседние по длинной оси пиксели должны касаться стороной или углом. */
export function hasGaps(pixels: Px[]): boolean {
  for (let i = 1; i < pixels.length; i++) {
    const p = pixels[i - 1];
    const q = pixels[i];
    if (Math.abs(p.x - q.x) > 1 || Math.abs(p.y - q.y) > 1) return true;
  }
  return false;
}
