// Модель raymarching в 2D-срезе (урок 42/15): сцена из кругов, прямоугольников и «пола», точные функции
// расстояния со знаком (SDF) и шаги луча. Те же формулы, что в шейдере, только vec2 вместо vec3.

export type V = [number, number];

export type Shape =
  | { kind: 'circle'; c: V; r: number }
  | { kind: 'box'; c: V; b: V }
  | { kind: 'floor'; y: number };

const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1]];
const len = (a: V) => Math.hypot(a[0], a[1]);

/** Точное расстояние со знаком от точки p до фигуры: > 0 снаружи, < 0 внутри, 0 на границе. */
export function sdShape(s: Shape, p: V): number {
  if (s.kind === 'circle') return len(sub(p, s.c)) - s.r;
  if (s.kind === 'floor') return p[1] - s.y;
  // прямоугольник: q — насколько точка вылезает за полуразмеры по каждой оси
  const q: V = [Math.abs(p[0] - s.c[0]) - s.b[0], Math.abs(p[1] - s.c[1]) - s.b[1]];
  const outside = len([Math.max(q[0], 0), Math.max(q[1], 0)]);
  const inside = Math.min(Math.max(q[0], q[1]), 0);
  return outside + inside;
}

/** Расстояние до всей сцены — объединение фигур (min) и номер ближайшей. */
export function sdScene(scene: Shape[], p: V): { d: number; id: number } {
  let d = Infinity;
  let id = -1;
  scene.forEach((s, i) => {
    const di = sdShape(s, p);
    if (di < d) {
      d = di;
      id = i;
    }
  });
  return { d, id };
}

export type MarchMode = 'sphere' | 'fixed' | 'over';

export interface MarchOptions {
  /** Попадание: расстояние меньше eps. */
  eps: number;
  maxSteps: number;
  maxDist: number;
  mode: MarchMode;
  /** Длина шага в режиме fixed. */
  fixedStep?: number;
  /** Во сколько раз «завышено» расстояние в режиме over (неточная SDF). */
  over?: number;
}

export interface MarchStep {
  /** Пройдено вдоль луча до этой точки. */
  t: number;
  p: V;
  /** Расстояние до сцены в этой точке (настоящее). */
  d: number;
  id: number;
  /** На сколько луч шагнул после этой точки (0 — остановился). */
  step: number;
}

export type MarchEnd = 'hit' | 'far' | 'steps' | 'inside';

export interface MarchResult {
  steps: MarchStep[];
  end: MarchEnd;
  /** Где остановился. */
  t: number;
}

export const DEFAULT_SCENE: Shape[] = [
  { kind: 'floor', y: 0.5 },
  { kind: 'circle', c: [7.6, 3.6], r: 1.3 },
  { kind: 'box', c: [10.6, 1.8], b: [0.9, 1.3] },
  { kind: 'circle', c: [4.2, 1.3], r: 0.8 },
  { kind: 'box', c: [4.6, 5.4], b: [0.07, 1.0] },
];

/**
 * Идёт по лучу ro + rd·t. sphere — шаг ровно на расстояние до сцены (sphere tracing); fixed — постоянный шаг,
 * попадание — когда точка оказалась внутри (d < 0); over — шаг на over·d, как с SDF, которая завышает расстояние.
 * rd должен быть единичным.
 */
export function march(scene: Shape[], ro: V, rd: V, o: MarchOptions): MarchResult {
  const steps: MarchStep[] = [];
  let t = 0;
  for (let i = 0; i < o.maxSteps; i++) {
    const p: V = [ro[0] + rd[0] * t, ro[1] + rd[1] * t];
    const { d, id } = sdScene(scene, p);
    if (o.mode === 'fixed' ? d < 0 : d < o.eps) {
      steps.push({ t, p, d, id, step: 0 });
      return { steps, end: o.mode !== 'fixed' && d < -o.eps ? 'inside' : 'hit', t };
    }
    const step = o.mode === 'fixed' ? (o.fixedStep ?? 0.4) : o.mode === 'over' ? d * (o.over ?? 1.8) : d;
    steps.push({ t, p, d, id, step });
    t += step;
    if (t > o.maxDist) {
      steps.push({ t, p: [ro[0] + rd[0] * t, ro[1] + rd[1] * t], d: sdScene(scene, [ro[0] + rd[0] * t, ro[1] + rd[1] * t]).d, id: -1, step: 0 });
      return { steps, end: 'far', t };
    }
  }
  return { steps, end: 'steps', t };
}
