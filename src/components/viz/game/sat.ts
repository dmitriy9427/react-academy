// Модель SatViz (урок 43/05): теорема о разделяющей оси для двух выпуклых многоугольников.
// Координаты экранные, как на игровом холсте: x вправо, y вниз.

export type P = [number, number];

export interface Body {
  /** Вершины относительно центра, по часовой стрелке на экране. */
  shape: P[];
  /** Центр (сдвиг) и поворот в градусах. */
  at: P;
  angle: number;
}

export interface Axis {
  /** Подпись: «A0» — нормаль ребра 0 фигуры A; у параллельных рёбер одна ось: «B0 = B2». */
  label: string;
  owner: 'A' | 'B';
  /** Единичная нормаль. */
  n: P;
  /** Проекции фигур на ось: [min, max]. */
  a: [number, number];
  b: [number, number];
  /** Перекрытие проекций; ≤ 0 — зазор (ось разделяющая). */
  overlap: number;
}

export interface SatResult {
  axes: Axis[];
  /** Номер первой разделяющей оси или null — фигуры пересекаются. */
  separating: number | null;
  /** Ось наименьшего перекрытия (если пересекаются). */
  best: number | null;
  /** Вектор выталкивания фигуры B из A (направление от A к B), или null. */
  mtv: P | null;
}

/** Допуск: перекрытие меньше этого — касание (погрешность округления при повороте и проекции). */
export const EPS = 1e-6;

export const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1];
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1]];

/** Вершины в мире: поворот вокруг центра и сдвиг. */
export function worldPoints(b: Body): P[] {
  const r = (b.angle * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return b.shape.map(([x, y]) => [b.at[0] + x * c - y * s, b.at[1] + x * s + y * c]);
}

/** Внешние единичные нормали рёбер (ребро i: вершина i → i+1). */
export function normals(pts: P[]): P[] {
  const center = centroid(pts);
  return pts.map((p, i) => {
    const q = pts[(i + 1) % pts.length];
    const [ex, ey] = sub(q, p);
    const len = Math.hypot(ex, ey);
    let n: P = [-ey / len + 0, ex / len + 0];
    // Внешняя — смотрит от центра фигуры.
    if (dot(n, sub(p, center)) < 0) n = [-n[0] + 0, -n[1] + 0];
    return n;
  });
}

export function centroid(pts: P[]): P {
  const sx = pts.reduce((s, p) => s + p[0], 0);
  const sy = pts.reduce((s, p) => s + p[1], 0);
  return [sx / pts.length, sy / pts.length];
}

/** Проекция многоугольника на ось: отрезок [min, max] скалярных произведений вершин на n. */
export function project(pts: P[], n: P): [number, number] {
  let min = Infinity;
  let max = -Infinity;
  for (const p of pts) {
    const d = dot(p, n);
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}

/** Перекрытие отрезков: сколько сдвинуть, чтобы разошлись (меньший из двух путей). ≤ 0 — зазор. */
export function overlap(a: [number, number], b: [number, number]): number {
  return Math.min(a[1] - b[0], b[1] - a[0]);
}

const parallel = (m: P, n: P) => Math.abs(m[0] * n[1] - m[1] * n[0]) < 1e-9;

export function sat(A: P[], B: P[]): SatResult {
  const axes: Axis[] = [];
  const add = (owner: 'A' | 'B', ns: P[]) => {
    ns.forEach((outward, i) => {
      // Направление оси для таблицы — «в плюс» (x > 0, при x = 0 — y > 0), как в тексте урока; на SAT это не влияет.
      const flip = outward[0] < -1e-9 || (Math.abs(outward[0]) <= 1e-9 && outward[1] < 0);
      const n: P = flip ? [-outward[0] + 0, -outward[1] + 0] : outward;
      const same = axes.find((ax) => parallel(ax.n, n));
      if (same) {
        same.label += ` = ${owner}${i}`;
        return;
      }
      const a = project(A, n);
      const b = project(B, n);
      axes.push({ label: `${owner}${i}`, owner, n, a, b, overlap: overlap(a, b) });
    });
  };
  add('A', normals(A));
  add('B', normals(B));

  const sepIndex = axes.findIndex((ax) => ax.overlap <= EPS);
  if (sepIndex >= 0) return { axes, separating: sepIndex, best: null, mtv: null };

  let best = 0;
  axes.forEach((ax, i) => {
    if (ax.overlap < axes[best].overlap) best = i;
  });
  const ax = axes[best];
  // Толкаем B от A. Если меньший путь — «конец A минус начало B», B лежит дальше по оси: толкаем по +n, иначе по −n.
  const n: P = ax.a[1] - ax.b[0] <= ax.b[1] - ax.a[0] ? ax.n : [-ax.n[0], -ax.n[1]];
  return { axes, separating: null, best, mtv: [n[0] * ax.overlap, n[1] * ax.overlap] };
}

// ---------- Готовые сцены визуализации ----------

export const SHAPES: Record<string, P[]> = {
  // Прямоугольник 120×70.
  box: [
    [-60, -35],
    [60, -35],
    [60, 35],
    [-60, 35],
  ],
  // Треугольник.
  tri: [
    [0, -55],
    [55, 40],
    [-55, 40],
  ],
  // Пятиугольник.
  penta: [0, 1, 2, 3, 4].map((i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return [Math.round(Math.cos(a) * 50 * 10) / 10, Math.round(Math.sin(a) * 50 * 10) / 10] as P;
  }),
  // Квадрат 80×80.
  square: [
    [-40, -40],
    [40, -40],
    [40, 40],
    [-40, 40],
  ],
};

export interface Scene {
  id: string;
  label: string;
  a: Body;
  b: Body;
}

export const SCENES: Scene[] = [
  // Пример из текста урока: квадрат 100…160 и прямоугольный треугольник (155,170) (205,120) (205,170).
  {
    id: 'text',
    label: 'пример из текста',
    a: { shape: SHAPES.square.map(([x, y]) => [x * 0.75, y * 0.75] as P), at: [130, 130], angle: 0 },
    b: { shape: [[-25, 20], [25, -30], [25, 20]], at: [180, 150], angle: 0 },
  },
  { id: 'tri-box', label: 'треугольник и прямоугольник', a: { shape: SHAPES.box, at: [170, 150], angle: 20 }, b: { shape: SHAPES.tri, at: [300, 140], angle: 0 } },
  { id: 'aabb', label: 'два AABB', a: { shape: SHAPES.box, at: [170, 150], angle: 0 }, b: { shape: SHAPES.square, at: [250, 110], angle: 0 } },
  { id: 'penta', label: 'пятиугольник и квадрат', a: { shape: SHAPES.penta, at: [180, 150], angle: 0 }, b: { shape: SHAPES.square, at: [290, 160], angle: 30 } },
];

/** Число с одним знаком после запятой, запятая — как в тексте урока. */
export const f1 = (v: number) => (Math.abs(v) < 0.05 ? '0' : v.toFixed(1).replace('.', ',').replace('-', '−'));
