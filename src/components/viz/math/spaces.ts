// Цепочка пространств камеры в срезе «вид сверху»: плоскость x–z (y = 0). Камера в view-пространстве смотрит вдоль −z.

export type XZ = [number, number];

export interface Camera2 {
  pos: XZ;
  target: XZ;
  fovDeg: number;
  near: number;
  far: number;
  ortho: boolean;
  /** Полуширина видимой области для ортографической проекции. */
  halfWidth: number;
}

export interface Basis2 {
  /** Куда смотрит камера (единичный). */
  forward: XZ;
  /** Вправо от камеры: forward × up при up = +y. */
  right: XZ;
}

export function cameraBasis(pos: XZ, target: XZ): Basis2 | null {
  const dx = target[0] - pos[0];
  const dz = target[1] - pos[1];
  const l = Math.hypot(dx, dz);
  if (l === 0) return null;
  const forward: XZ = [dx / l, dz / l];
  return { forward, right: [-forward[1], forward[0]] };
}

/** World → view: координаты в системе камеры (x вправо, z назад; видимое — при z < 0). */
export function toView(b: Basis2, pos: XZ, p: XZ): XZ {
  const d: XZ = [p[0] - pos[0], p[1] - pos[1]];
  return [d[0] * b.right[0] + d[1] * b.right[1], -(d[0] * b.forward[0] + d[1] * b.forward[1])];
}

/** View → world (обратное к toView). */
export function fromView(b: Basis2, pos: XZ, v: XZ): XZ {
  return [pos[0] + b.right[0] * v[0] - b.forward[0] * v[1], pos[1] + b.right[1] * v[0] - b.forward[1] * v[1]];
}

/** Строки x, z, w матрицы проекции, ограниченной на срез (y = 0): clip = (x, z, w). */
export function toClip(cam: Camera2, v: XZ): [number, number, number] {
  const { near: n, far: f } = cam;
  if (cam.ortho) return [v[0] / cam.halfWidth, (-2 / (f - n)) * v[1] - (f + n) / (f - n), 1];
  const k = 1 / Math.tan((cam.fovDeg * Math.PI) / 360);
  return [k * v[0], ((f + n) / (n - f)) * v[1] + (2 * f * n) / (n - f), -v[1]];
}

/** Деление на w; null — точка на плоскости камеры или за ней (w ≤ 0), её отсекают раньше деления. */
export function toNdc(clip: [number, number, number]): XZ | null {
  const w = clip[2];
  return w <= 0 ? null : [clip[0] / w, clip[1] / w];
}

export const insideNdc = (p: XZ) => Math.abs(p[0]) <= 1 && Math.abs(p[1]) <= 1;

export const toScreenX = (ndcX: number, width: number) => ((ndcX + 1) / 2) * width;

/** NDC z → значение в буфере глубины [0, 1]. */
export const toDepth = (ndcZ: number) => (ndcZ + 1) / 2;

/** NDC z точки на расстоянии d перед камерой. */
export function ndcZAt(cam: Camera2, d: number): number {
  const clip = toClip(cam, [0, -d]);
  return clip[1] / clip[2];
}

/**
 * Шаг глубины на расстоянии d при буфере в `bits` бит: на сколько надо сдвинуть точку, чтобы значение в буфере
 * изменилось на одну ступень. Перспектива: Δd = (f − n)·d² / (f·n·2^bits), орто: (f − n) / 2^bits.
 */
export function depthStep(cam: Camera2, d: number, bits = 24): number {
  const { near: n, far: f } = cam;
  const steps = 2 ** bits;
  return cam.ortho ? (f - n) / steps : ((f - n) * d * d) / (f * n * steps);
}

/** Пиксель экрана → луч в мир (picking): точки на ближней и дальней плоскостях, направление от первой ко второй. */
export function screenToRay(cam: Camera2, b: Basis2, px: number, width: number): { origin: XZ; dir: XZ } {
  const x = (px / width) * 2 - 1;
  if (cam.ortho) {
    const origin = fromView(b, cam.pos, [x * cam.halfWidth, -cam.near]);
    return { origin, dir: b.forward };
  }
  const t = Math.tan((cam.fovDeg * Math.PI) / 360);
  const nearPoint = fromView(b, cam.pos, [x * t * cam.near, -cam.near]);
  const farPoint = fromView(b, cam.pos, [x * t * cam.far, -cam.far]);
  const dx = farPoint[0] - nearPoint[0];
  const dz = farPoint[1] - nearPoint[1];
  const l = Math.hypot(dx, dz);
  return { origin: nearPoint, dir: [dx / l, dz / l] };
}

/** Четыре угла усечённой пирамиды (в срезе — трапеции) в view-пространстве: near-left, near-right, far-right, far-left. */
export function frustumView(cam: Camera2): XZ[] {
  const { near: n, far: f } = cam;
  if (cam.ortho) {
    const h = cam.halfWidth;
    return [[-h, -n], [h, -n], [h, -f], [-h, -f]];
  }
  const t = Math.tan((cam.fovDeg * Math.PI) / 360);
  return [[-t * n, -n], [t * n, -n], [t * f, -f], [-t * f, -f]];
}
