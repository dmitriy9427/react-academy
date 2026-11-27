// Модель для PipelineViz (урок 38/01): весь путь треугольника по конвейеру на маленьком кадре 32×18 — вершины →
// вершинный шейдер (M, V, P из 37/05 и 39/07) → проверка отсечения → деление на w → окно просмотра → растеризация
// (функции рёбер по центрам пикселей) → фрагментный шейдер (цвет по весам с поправкой на перспективу) → тест глубины →
// смешивание → буфер кадра. Кадр — как ImageData: RGBA, ряды СВЕРХУ вниз, поэтому y при переходе в пиксели
// переворачивается. Матрицы и их порядок взяты из mvp.ts (сверены с WebGL2 в mvp.test.ts).

import { apply, identity, lookAt, perspective, rotateY, type Mat4, type Vec3, type Vec4 } from '../webgl/mvp';

export const FW = 32;
export const FH = 18;
export type RGB = [number, number, number];

/** Цвет очистки кадра (тёмный фон) и глубина очистки — дальше всего. */
export const CLEAR: RGB = [16, 19, 26];

/** Треугольник, который мы ведём по конвейеру: локальные координаты и цвет каждой вершины. */
export const TRI_A: { pos: Vec3; color: RGB }[] = [
  { pos: [-1, -0.9, 0], color: [235, 80, 70] },
  { pos: [1, -0.9, 0], color: [70, 205, 100] },
  { pos: [0, 1, 0], color: [80, 130, 245] },
];

/** Второй треугольник уже нарисован раньше: наклонён так, что его верх ближе к камере, а низ дальше. */
export const TRI_B: { pos: Vec3; color: RGB }[] = [
  { pos: [-1.5, -1.2, -0.9], color: [150, 152, 165] },
  { pos: [1.5, -1.2, -0.9], color: [150, 152, 165] },
  { pos: [0, 1.3, 0.9], color: [150, 152, 165] },
];

export interface PipelineParams {
  /** Камера вокруг вертикальной оси, градусы (0 — смотрит вдоль −z). */
  yaw: number;
  /** Камера вверх-вниз, градусы. */
  pitch: number;
  /** Поворот треугольника A вокруг его вертикальной оси — модельная матрица. */
  spin: number;
  /** Прозрачность треугольника A (1 — непрозрачный). */
  alpha: number;
}

export const DEFAULTS: PipelineParams = { yaw: 0, pitch: 0, spin: 0, alpha: 1 };

export const CAMERA = { dist: 3.2, fov: 60, near: 0.5, far: 10 };

export function eyeOf(p: PipelineParams): Vec3 {
  const y = (p.yaw * Math.PI) / 180;
  const x = (p.pitch * Math.PI) / 180;
  return [CAMERA.dist * Math.sin(y) * Math.cos(x), CAMERA.dist * Math.sin(x), CAMERA.dist * Math.cos(y) * Math.cos(x)];
}

export interface VertexTrace {
  local: Vec4;
  world: Vec4;
  view: Vec4;
  clip: Vec4;
  /** −w ≤ x, y, z ≤ w и w > 0 — вершина внутри объёма видимости. */
  inside: boolean;
  ndc: Vec3 | null;
  /** Пиксели: x вправо, y ВНИЗ (как ряды ImageData), z — глубина 0…1. */
  screen: Vec3 | null;
  color: RGB;
}

export interface Fragment {
  x: number;
  y: number;
  /** Барицентрические веса в экране: доли площади, сумма 1. */
  bary: [number, number, number];
  /** Веса с поправкой на перспективу (урок 04): bᵢ/wᵢ, нормированные. Ими смешивается цвет. */
  persp: [number, number, number];
  depth: number;
  color: RGB;
}

export interface DepthResult extends Fragment {
  /** Глубина, которая уже лежала в буфере глубины. */
  stored: number;
  pass: boolean;
  /** Цвет пикселя до и после записи этого фрагмента. */
  before: RGB;
  after: RGB;
}

/** «Функция ребра»: удвоенная ориентированная площадь треугольника a, b, p. Знак говорит, по какую сторону от a→b лежит p. */
export const edge = (a: Vec3 | number[], b: Vec3 | number[], p: number[]) => (p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0]);

export function trace(pos: Vec3, color: RGB, M: Mat4, V: Mat4, P: Mat4): VertexTrace {
  const local: Vec4 = [...pos, 1];
  const world = apply(M, local);
  const view = apply(V, world);
  const clip = apply(P, view);
  const [x, y, z, w] = clip;
  const inside = w > 0 && -w <= x && x <= w && -w <= y && y <= w && -w <= z && z <= w;
  const ndc: Vec3 | null = w > 0 ? [x / w, y / w, z / w] : null;
  const screen: Vec3 | null = ndc ? [((ndc[0] + 1) / 2) * FW, ((1 - ndc[1]) / 2) * FH, (ndc[2] + 1) / 2] : null;
  return { local, world, view, clip, inside, ndc, screen, color };
}

/** Растеризация: пиксель покрыт, если его ЦЕНТР (x + 0.5, y + 0.5) не снаружи ни одного из трёх рёбер. */
export function rasterize(v: VertexTrace[]): { fragments: Fragment[]; area: number } {
  if (v.some((t) => !t.screen)) return { fragments: [], area: 0 };
  const s = v.map((t) => t.screen!) as [Vec3, Vec3, Vec3];
  const area = edge(s[0], s[1], s[2]);
  if (Math.abs(area) < 1e-9) return { fragments: [], area: 0 };
  const x0 = Math.max(0, Math.floor(Math.min(s[0][0], s[1][0], s[2][0])));
  const x1 = Math.min(FW - 1, Math.ceil(Math.max(s[0][0], s[1][0], s[2][0])));
  const y0 = Math.max(0, Math.floor(Math.min(s[0][1], s[1][1], s[2][1])));
  const y1 = Math.min(FH - 1, Math.ceil(Math.max(s[0][1], s[1][1], s[2][1])));
  const invW = v.map((t) => 1 / t.clip[3]);
  const fragments: Fragment[] = [];
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const p = [x + 0.5, y + 0.5];
      const b: [number, number, number] = [edge(s[1], s[2], p) / area, edge(s[2], s[0], p) / area, edge(s[0], s[1], p) / area];
      if (b[0] < 0 || b[1] < 0 || b[2] < 0) continue;
      const q = b.map((bi, i) => bi * invW[i]);
      const sum = q[0] + q[1] + q[2];
      const persp = q.map((qi) => qi / sum) as [number, number, number];
      const color = [0, 1, 2].map((c) => Math.round(persp[0] * v[0].color[c] + persp[1] * v[1].color[c] + persp[2] * v[2].color[c])) as RGB;
      // z/w меняется по экрану линейно — глубину смешивают экранными весами, без поправки
      const depth = b[0] * s[0][2] + b[1] * s[1][2] + b[2] * s[2][2];
      fragments.push({ x, y, bary: b, persp, depth, color });
    }
  }
  return { fragments, area };
}

/** Пиксели-«помощники»: в квадратах 2×2, где есть покрытый пиксель, но сами не покрыты. GPU считает шейдер и для них. */
export function helperPixels(frags: { x: number; y: number }[]): [number, number][] {
  const covered = new Set(frags.map((f) => f.y * FW + f.x));
  const quads = new Set(frags.map((f) => (f.y >> 1) * FW + (f.x >> 1)));
  const out: [number, number][] = [];
  for (const q of quads) {
    const qx = (q % FW) * 2;
    const qy = Math.floor(q / FW) * 2;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = qx + dx;
      const y = qy + dy;
      if (x < FW && y < FH && !covered.has(y * FW + x)) out.push([x, y]);
    }
  }
  return out;
}

const mix = (src: RGB, dst: RGB, a: number): RGB => [0, 1, 2].map((c) => Math.round(src[c] * a + dst[c] * (1 - a))) as RGB;

export interface PipelineResult {
  M: Mat4;
  V: Mat4;
  P: Mat4;
  eye: Vec3;
  a: VertexTrace[];
  b: VertexTrace[];
  /** Ориентированная площадь A в пикселях ×2 (0 — треугольник ребром к камере). */
  area: number;
  fragments: Fragment[];
  helpers: [number, number][];
  depth: DepthResult[];
  /** Кадр после треугольника B (что уже было в буфере), RGBA. */
  before: Uint8ClampedArray;
  beforeDepth: Float32Array;
  /** Итоговый кадр, RGBA. */
  frame: Uint8ClampedArray;
}

function newFrame(): Uint8ClampedArray {
  const d = new Uint8ClampedArray(FW * FH * 4);
  for (let i = 0; i < FW * FH; i++) d.set([...CLEAR, 255], i * 4);
  return d;
}

const getRGB = (d: Uint8ClampedArray, x: number, y: number): RGB => {
  const i = (y * FW + x) * 4;
  return [d[i], d[i + 1], d[i + 2]];
};

/** Весь конвейер: B рисуется непрозрачным и пишет глубину; потом A проходит тест LESS и смешивается с альфой alpha. */
export function runPipeline(p: PipelineParams): PipelineResult {
  const eye = eyeOf(p);
  // Камера над «полюсом» смотрит почти вертикально — up (0, 1, 0) тогда почти параллелен взгляду; ползунок наклона
  // ограничен ±60°, этого достаточно.
  const V = lookAt(eye, [0, 0, 0]);
  const P = perspective(CAMERA.fov, FW / FH, CAMERA.near, CAMERA.far);
  const M = rotateY(p.spin);
  const I = identity();
  const a = TRI_A.map((t) => trace(t.pos, t.color, M, V, P));
  const b = TRI_B.map((t) => trace(t.pos, t.color, I, V, P));

  const before = newFrame();
  const beforeDepth = new Float32Array(FW * FH).fill(1);
  for (const f of rasterize(b).fragments) {
    if (f.depth < 0 || f.depth > 1 || f.depth >= beforeDepth[f.y * FW + f.x]) continue;
    beforeDepth[f.y * FW + f.x] = f.depth;
    before.set(f.color, (f.y * FW + f.x) * 4);
  }

  const { fragments, area } = rasterize(a);
  const frame = new Uint8ClampedArray(before);
  const depthBuf = new Float32Array(beforeDepth);
  const depth: DepthResult[] = fragments.map((f) => {
    const k = f.y * FW + f.x;
    const stored = depthBuf[k];
    const prev = getRGB(frame, f.x, f.y);
    const pass = f.depth >= 0 && f.depth <= 1 && f.depth < stored;
    let after = prev;
    if (pass) {
      after = mix(f.color, prev, p.alpha);
      frame.set(after, k * 4);
      depthBuf[k] = f.depth;
    }
    return { ...f, stored, pass, before: prev, after };
  });

  return { M, V, P, eye, a, b, area, fragments, helpers: helperPixels(fragments), depth, before, beforeDepth, frame };
}

/** Число для подписей: до digits знаков, запятая, настоящий минус. */
export function num(n: number, digits = 2): string {
  const r = Number(n.toFixed(digits));
  return String(Object.is(r, -0) ? 0 : r).replace('.', ',').replace('-', '−');
}
