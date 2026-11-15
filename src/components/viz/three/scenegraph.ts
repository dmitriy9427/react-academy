// Модель графа сцены для SceneGraphViz (40/01): вид сверху на плоскость x–z three.js.
// Точка (x, z) three рисуется как (x, −z): тогда поворот rotation.y = θ — это поворот на θ против часовой.
import { apply, multiply, rotation, scaling, translation, type M3, type V2 } from '../math/math2d';

export interface SgNode {
  id: string;
  parent: string | null;
  /** position (x, −z) */
  pos: V2;
  /** rotation.y, радианы */
  rot: number;
  /** равномерный scale */
  scale: number;
}
export type Sg = Record<string, SgNode>;

/** matrix = T · R · S, как compose(position, quaternion, scale) в three. */
export const localMatrix = (n: SgNode): M3 => multiply(translation(n.pos[0], n.pos[1]), multiply(rotation(n.rot), scaling(n.scale, n.scale)));

/** Цепочка от корня до узла: в этом порядке перемножаются матрицы. */
export function chain(sg: Sg, id: string): string[] {
  const out: string[] = [];
  for (let cur: string | null = id; cur; cur = sg[cur].parent) out.unshift(cur);
  return out;
}

/** matrixWorld = matrixWorld родителя · matrix. */
export function worldMatrix(sg: Sg, id: string | null): M3 {
  if (!id) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  return chain(sg, id).reduce<M3>((acc, k) => multiply(acc, localMatrix(sg[k])), [1, 0, 0, 0, 1, 0, 0, 0, 1]);
}

export const worldPos = (sg: Sg, id: string): V2 => {
  const m = worldMatrix(sg, id);
  return [m[2], m[5]];
};

export function invertAffine(m: M3): M3 {
  const [a, c, tx, b, d, ty] = m;
  const det = a * d - b * c;
  const ia = d / det;
  const ic = -c / det;
  const ib = -b / det;
  const id = a / det;
  return [ia, ic, -(ia * tx + ic * ty), ib, id, -(ib * tx + id * ty), 0, 0, 1];
}

/** Мировая точка → координаты в пространстве узла (parent.worldToLocal). */
export const worldToLocal = (sg: Sg, id: string | null, p: V2): V2 => apply(invertAffine(worldMatrix(sg, id)), p);

/** Разложить матрицу T·R·S с равномерным масштабом обратно на position, rotation, scale. */
export function decompose(m: M3): Pick<SgNode, 'pos' | 'rot' | 'scale'> {
  return { pos: [m[2], m[5]], rot: Math.atan2(m[3], m[0]), scale: Math.hypot(m[0], m[3]) };
}

/** parent.add(child): локальные числа те же, поэтому в мире объект прыгает. */
export const addTo = (sg: Sg, id: string, parent: string | null): Sg => ({ ...sg, [id]: { ...sg[id], parent } });

/** parent.attach(child): локальные числа пересчитаны так, чтобы мировая матрица не изменилась. */
export function attachTo(sg: Sg, id: string, parent: string | null): Sg {
  const local = multiply(invertAffine(worldMatrix(sg, parent)), worldMatrix(sg, id));
  return { ...sg, [id]: { ...sg[id], parent, ...decompose(local) } };
}

/** Снимок matrixWorld всех узлов — то, что лежит в памяти после последнего updateMatrixWorld. */
export const snapshot = (sg: Sg): Record<string, M3> => Object.fromEntries(Object.keys(sg).map((k) => [k, worldMatrix(sg, k)]));

/** getWorldPosition(id): three обновляет matrixWorld предков и самого узла, но не потомков. */
export function refreshAncestors(sg: Sg, cache: Record<string, M3>, id: string): Record<string, M3> {
  const next = { ...cache };
  for (const k of chain(sg, id)) next[k] = worldMatrix(sg, k);
  return next;
}
