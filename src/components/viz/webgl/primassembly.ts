// Модель сборщика примитивов (урок 39/04): поток вершин (drawArrays — по порядку, drawElements — по индексам)
// + режим → точки, отрезки, треугольники; у треугольников — знак ориентированной площади и судьба при CULL_FACE.
// Правила — спецификация OpenGL ES 3.0 (§2.8.1, §3.6.1); сверено с WebGL2 в Chrome (primassembly.test.ts):
// у нечётных треугольников полосы первые две вершины меняются местами, 65535 в Uint16 — всегда разрыв (в WebGL 2
// PRIMITIVE_RESTART_FIXED_INDEX включён навсегда, даже для TRIANGLES), индекс за пределами — INVALID_OPERATION.

export const MODES = ['POINTS', 'LINES', 'LINE_STRIP', 'LINE_LOOP', 'TRIANGLES', 'TRIANGLE_STRIP', 'TRIANGLE_FAN'] as const;
export type Mode = (typeof MODES)[number];
export const MODE_ENUM: Record<Mode, number> = {
  POINTS: 0,
  LINES: 1,
  LINE_LOOP: 2,
  LINE_STRIP: 3,
  TRIANGLES: 4,
  TRIANGLE_STRIP: 5,
  TRIANGLE_FAN: 6,
};

/** Индекс разрыва для UNSIGNED_SHORT. */
export const RESTART = 65535;

export interface Vec2 {
  x: number;
  y: number;
}

export type CullFace = 'BACK' | 'FRONT' | 'FRONT_AND_BACK';
export interface Cull {
  enabled: boolean;
  face: CullFace;
  front: 'CCW' | 'CW';
}
export const CULL_FACE_ENUM: Record<CullFace, number> = { FRONT: 0x404, BACK: 0x405, FRONT_AND_BACK: 0x408 };
export const FRONT_FACE_ENUM = { CW: 0x900, CCW: 0x901 } as const;

export interface Prim {
  kind: 'point' | 'line' | 'tri';
  /** Номера вершин в порядке, в каком их видит растеризатор (у нечётных треугольников полосы — уже переставлены). */
  verts: number[];
  /** Позиции в потоке, откуда взяты вершины. */
  pos: number[];
  /** Номер куска потока между разрывами 65535. */
  run: number;
  /** Нечётный треугольник полосы: первые две вершины переставлены. */
  swapped?: boolean;
  /** Замыкающий отрезок LINE_LOOP. */
  closing?: boolean;
  /** Ориентированная площадь s = a.x·b.y − a.y·b.x (a = P1 − P0, b = P2 − P0). */
  s?: number;
  facing?: 'front' | 'back' | 'degenerate';
  culled?: boolean;
}

export interface Assembly {
  prims: Prim[];
  /** Ошибка draw call: тогда не рисуется ничего. */
  error: { error: 'INVALID_OPERATION'; why: string } | null;
  /** Позиции потока, которые не вошли ни в один примитив (кроме разрывов). */
  unused: number[];
  /** Позиции потока с индексом 65535. */
  restarts: number[];
}

export interface Parsed {
  indices: number[];
  bad: string | null;
}

/** Строка «0 1 2, 65535 3» → числа Uint16. Неверный кусок — в bad. */
export function parseIndices(text: string): Parsed {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  const indices: number[] = [];
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return { indices, bad: `«${p}» — не целое число ≥ 0` };
    const n = Number(p);
    if (n > 65535) return { indices, bad: `${p} не помещается в Uint16Array (наибольшее — 65535)` };
    indices.push(n);
  }
  return { indices, bad: null };
}

/** Ориентированная площадь (удвоенная, со знаком). */
export function signedArea(p0: Vec2, p1: Vec2, p2: Vec2): number {
  const ax = p1.x - p0.x;
  const ay = p1.y - p0.y;
  const bx = p2.x - p0.x;
  const by = p2.y - p0.y;
  return ax * by - ay * bx;
}

function facingOf(s: number, cull: Cull): { facing: Prim['facing']; culled: boolean } {
  if (s === 0) return { facing: 'degenerate', culled: false };
  const ccw = s > 0;
  const front = cull.front === 'CCW' ? ccw : !ccw;
  const facing = front ? 'front' : 'back';
  const culled = cull.enabled && (cull.face === 'FRONT_AND_BACK' || (cull.face === 'FRONT') === front);
  return { facing, culled };
}

/** Собрать примитивы одного куска потока (без разрывов). */
function assembleRun(run: { v: number; pos: number }[], mode: Mode, runNo: number): { prims: Prim[]; used: Set<number> } {
  const prims: Prim[] = [];
  const used = new Set<number>();
  const take = (items: { v: number; pos: number }[], extra: Partial<Prim>, kind: Prim['kind']) => {
    items.forEach((it) => used.add(it.pos));
    prims.push({ kind, verts: items.map((it) => it.v), pos: items.map((it) => it.pos), run: runNo, ...extra });
  };
  const n = run.length;
  switch (mode) {
    case 'POINTS':
      for (let i = 0; i < n; i++) take([run[i]], {}, 'point');
      break;
    case 'LINES':
      for (let i = 0; i + 1 < n; i += 2) take([run[i], run[i + 1]], {}, 'line');
      break;
    case 'LINE_STRIP':
    case 'LINE_LOOP':
      for (let i = 0; i + 1 < n; i++) take([run[i], run[i + 1]], {}, 'line');
      // Петля из двух вершин — два отрезка туда и обратно; из одной вершины — ничего.
      if (mode === 'LINE_LOOP' && n >= 2) take([run[n - 1], run[0]], { closing: true }, 'line');
      break;
    case 'TRIANGLES':
      for (let i = 0; i + 2 < n; i += 3) take([run[i], run[i + 1], run[i + 2]], {}, 'tri');
      break;
    case 'TRIANGLE_STRIP':
      for (let i = 0; i + 2 < n; i++) {
        const odd = i % 2 === 1;
        take(odd ? [run[i + 1], run[i], run[i + 2]] : [run[i], run[i + 1], run[i + 2]], odd ? { swapped: true } : {}, 'tri');
      }
      break;
    case 'TRIANGLE_FAN':
      for (let i = 1; i + 1 < n; i++) take([run[0], run[i], run[i + 1]], {}, 'tri');
      break;
  }
  return { prims, used };
}

/**
 * Что соберёт видеокарта. indices = null — drawArrays(mode, 0, vertices.length), иначе
 * drawElements(mode, indices.length, UNSIGNED_SHORT, 0) с буфером из vertices.length вершин.
 */
export function assemble(vertices: Vec2[], indices: number[] | null, mode: Mode, cull: Cull): Assembly {
  const stream = indices ?? vertices.map((_, i) => i);
  const restarts: number[] = [];
  if (indices) {
    const badPos = indices.findIndex((v) => v !== RESTART && v >= vertices.length);
    if (badPos >= 0)
      return {
        prims: [],
        error: {
          error: 'INVALID_OPERATION',
          why: `индекс ${indices[badPos]} (позиция ${badPos}) — за пределами буфера: вершин всего ${vertices.length}, наибольший номер ${vertices.length - 1}.`,
        },
        unused: [],
        restarts: [],
      };
  }
  const runs: { v: number; pos: number }[][] = [[]];
  stream.forEach((v, pos) => {
    if (indices && v === RESTART) {
      restarts.push(pos);
      runs.push([]);
    } else runs[runs.length - 1].push({ v, pos });
  });
  const prims: Prim[] = [];
  const used = new Set<number>();
  runs.forEach((run, r) => {
    const res = assembleRun(run, mode, r);
    prims.push(...res.prims);
    res.used.forEach((p) => used.add(p));
  });
  for (const p of prims) {
    if (p.kind !== 'tri') continue;
    const [a, b, c] = p.verts.map((v) => vertices[v]);
    p.s = signedArea(a, b, c);
    Object.assign(p, facingOf(p.s, cull));
  }
  const unused = stream.map((_, pos) => pos).filter((pos) => !used.has(pos) && !restarts.includes(pos));
  return { prims, error: null, unused, restarts };
}

/** Сколько примитивов дойдёт до растеризатора (отсечённые и вырожденные не рисуют пикселей). */
export function drawnCount(a: Assembly): number {
  return a.prims.filter((p) => !p.culled && p.facing !== 'degenerate').length;
}

export const ZIGZAG: Vec2[] = [
  { x: -0.8, y: -0.5 },
  { x: -0.5, y: 0.5 },
  { x: -0.2, y: -0.5 },
  { x: 0.1, y: 0.5 },
  { x: 0.4, y: -0.5 },
  { x: 0.7, y: 0.5 },
];
