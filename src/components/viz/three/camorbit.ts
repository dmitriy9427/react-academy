/**
 * Модель камеры «вокруг цели» для CameraOrbitViz (урок 40/07).
 *
 * Сферические координаты — как у THREE.Spherical: phi — от оси y (0 — сверху, π — снизу), theta — вокруг оси y
 * (0 — на оси z, π/2 — на оси x). Вписывание сферы в кадр — d = R / sin(min(α_v, α_h)), α_v = fov / 2,
 * α_h = atan(tan α_v · aspect). Перелёт — сравнение lerp позиций и интерполяции сферических (в лоб и по кратчайшей дуге).
 * Всё сверяется с настоящим three в camorbit.test.ts.
 */

export type Vec3 = [number, number, number];
export type Sph = { r: number; phi: number; theta: number };

export const DEG = Math.PI / 180;

/** Числа → точка: x = r·sinφ·sinθ, y = r·cosφ, z = r·sinφ·cosθ. */
export function toCartesian({ r, phi, theta }: Sph): Vec3 {
  return [
    r * Math.sin(phi) * Math.sin(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.cos(theta),
  ];
}

/** Точка → числа (как Spherical.setFromVector3): theta = atan2(x, z), phi = acos(y / r). */
export function toSpherical([x, y, z]: Vec3): Sph {
  const r = Math.hypot(x, y, z);
  if (r === 0) return { r: 0, phi: 0, theta: 0 };
  return {
    r,
    phi: Math.acos(Math.min(1, Math.max(-1, y / r))),
    theta: Math.atan2(x, z),
  };
}

export const len = (v: Vec3) => Math.hypot(v[0], v[1], v[2]);

/** Разность углов, приведённая в [−π, π): по кратчайшей дуге. */
export function shortestDelta(from: number, to: number): number {
  const d = to - from;
  const TAU = 2 * Math.PI;
  return ((((d + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function lerpVec(a: Vec3, b: Vec3, t: number): Vec3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/** Интерполяция сферических: shortest — theta по кратчайшей дуге, иначе «в лоб» (разность как есть). */
export function lerpSpherical(
  a: Sph,
  b: Sph,
  t: number,
  shortest: boolean,
): Sph {
  const dTheta = shortest ? shortestDelta(a.theta, b.theta) : b.theta - a.theta;
  return {
    r: lerp(a.r, b.r, t),
    phi: lerp(a.phi, b.phi, t),
    theta: a.theta + dTheta * t,
  };
}

export type Fit = {
  alphaV: number; // половина угла по вертикали, рад
  alphaH: number; // половина угла по горизонтали, рад
  vertical: boolean; // решает вертикальный угол (он меньше или равен)
  d: number; // расстояние от камеры до центра сферы
  /** Расстояния от центра сферы до боковых плоскостей кадра: верх/низ и лево/право. */
  planeV: number;
  planeH: number;
};

/** Вписать сферу радиуса R: fov — полный вертикальный угол в градусах (как у PerspectiveCamera). */
export function fit(fovDeg: number, aspect: number, R = 1): Fit {
  const alphaV = (fovDeg / 2) * DEG;
  const alphaH = Math.atan(Math.tan(alphaV) * aspect);
  const vertical = alphaV <= alphaH;
  const d = R / Math.sin(Math.min(alphaV, alphaH));
  return {
    alphaV,
    alphaH,
    vertical,
    d,
    planeV: d * Math.sin(alphaV),
    planeH: d * Math.sin(alphaH),
  };
}
