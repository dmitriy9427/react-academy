// Модель для MvpViz (урок 39/07): одна вершина куба проходит через модельную, видовую и проекционную матрицы,
// деление на w и viewport — с числами на каждом шаге. Матрицы хранятся как в WebGL: 16 чисел ПО СТОЛБЦАМ
// (элемент «строка r, столбец c» лежит в m[c * 4 + r]). Сверка с WebGL2 в Chrome — mvp.test.ts.

export type Mat4 = number[];
export type Vec3 = [number, number, number];
export type Vec4 = [number, number, number, number];

/** Убрать «шум» вроде cos(90°) = 6e-17, чтобы в таблицах стояли честные нули. */
const clean = (n: number) => (Math.abs(n) < 1e-12 ? 0 : n);

export const identity = (): Mat4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** Элемент «строка r, столбец c». */
export const at = (m: Mat4, r: number, c: number) => m[c * 4 + r];

/** a · b (сначала применяется b, потом a). */
export function mul(a: Mat4, b: Mat4): Mat4 {
  const out = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out.map(clean);
}

/** m · v: компонента r — строка r матрицы, умноженная на вектор. */
export function apply(m: Mat4, v: Vec4): Vec4 {
  const out: Vec4 = [0, 0, 0, 0];
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[r] += m[k * 4 + r] * v[k];
  return out.map(clean) as Vec4;
}

export const transpose = (m: Mat4): Mat4 => m.map((_, i) => m[(i % 4) * 4 + Math.floor(i / 4)]);

export const translate = (x: number, y: number, z: number): Mat4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];

export function rotateY(deg: number): Mat4 {
  const a = (deg * Math.PI) / 180;
  const c = clean(Math.cos(a));
  const s = clean(Math.sin(a));
  return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1].map(clean);
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** View-матрица (37/05): строки — оси камеры s, u, −f; перенос — минус проекции eye на оси. */
export function lookAt(eye: Vec3, target: Vec3, up: Vec3 = [0, 1, 0]): Mat4 {
  const f = norm(sub(target, eye));
  const s = norm(cross(f, up));
  const u = cross(s, f);
  return [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, eye), -dot(u, eye), dot(f, eye), 1].map(clean);
}

/** Перспективная проекция (37/05), z в NDC от −1 (near) до +1 (far), как в WebGL. */
export function perspective(fovDeg: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan((fovDeg * Math.PI) / 360);
  const nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0].map(clean);
}

/** Восемь углов куба со стороной 2: бит 0 — x, бит 1 — y, бит 2 — z. Угол 7 — (1, 1, 1). */
export const CORNERS: Vec3[] = Array.from({ length: 8 }, (_, i) => [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1]);

export interface MvpParams {
  corner: number;
  rotY: number;
  tx: number;
  eyeY: number;
  eyeZ: number;
  fov: number;
  near: number;
  far: number;
  width: number;
  height: number;
  /** 🐞 матрицы отданы видеокарте «по строкам» (как пишут на бумаге) — видеокарта читает их транспонированными. */
  rowMajorBug: boolean;
}

/** Пример урока: (1, 1, 1) → clip (1, 1, 4, 5) → NDC (0.2, 0.2, 0.8) → пиксель (120, 60), глубина 0.9. */
export const LESSON_PARAMS: MvpParams = { corner: 7, rotY: 90, tx: 1, eyeY: 0, eyeZ: 4, fov: 90, near: 1, far: 9, width: 200, height: 100, rowMajorBug: false };

export interface Stages {
  M: Mat4;
  V: Mat4;
  P: Mat4;
  /** Матрицы так, как их применяет видеокарта (при 🐞 — транспонированные). */
  used: [Mat4, Mat4, Mat4];
  local: Vec4;
  world: Vec4;
  view: Vec4;
  clip: Vec4;
  /** null — w ≤ 0: точка за камерой, делить нельзя (видеокарта отсекает её раньше). */
  ndc: Vec3 | null;
  /** Оконные координаты: x, y в пикселях от ЛЕВОГО НИЖНЕГО угла (как gl_FragCoord и readPixels), z — глубина 0…1. */
  win: Vec3 | null;
  /** Какие из условий −w ≤ x, y, z ≤ w выполнены. */
  inside: { x: boolean; y: boolean; z: boolean; w: boolean };
  visible: boolean;
}

export function eyeOf(p: MvpParams): Vec3 {
  return [0, p.eyeY, p.eyeZ];
}

export function stages(p: MvpParams): Stages {
  const M = mul(translate(p.tx, 0, 0), rotateY(p.rotY));
  const V = lookAt(eyeOf(p), [0, 0, 0]);
  const P = perspective(p.fov, p.width / p.height, p.near, p.far);
  const used: [Mat4, Mat4, Mat4] = p.rowMajorBug ? [transpose(M), transpose(V), transpose(P)] : [M, V, P];
  const local: Vec4 = [...CORNERS[p.corner], 1];
  const world = apply(used[0], local);
  const view = apply(used[1], world);
  const clip = apply(used[2], view);
  const [x, y, z, w] = clip;
  const inside = { x: -w <= x && x <= w, y: -w <= y && y <= w, z: -w <= z && z <= w, w: w > 0 };
  const ndc: Vec3 | null = w > 0 ? [x / w, y / w, z / w] : null;
  const win: Vec3 | null = ndc ? [((ndc[0] + 1) / 2) * p.width, ((ndc[1] + 1) / 2) * p.height, (ndc[2] + 1) / 2] : null;
  return { M, V, P, used, local, world, view, clip, ndc, win, inside, visible: inside.x && inside.y && inside.z && inside.w };
}

/** Число для таблиц: до 3 знаков, без хвостовых нулей, настоящий минус. */
export function fmt(n: number, digits = 3): string {
  const r = Number(n.toFixed(digits));
  const s = String(Object.is(r, -0) ? 0 : r);
  return s.replace('-', '−');
}

/** Расписать компоненту r произведения m · v: «0·1 + 0·1 + 1·1 + 1·1 = 2». Нулевые слагаемые пропускаются. */
export function rowTerms(m: Mat4, v: Vec4, r: number): string {
  const terms: string[] = [];
  for (let k = 0; k < 4; k++) {
    const a = at(m, r, k);
    if (a === 0 || v[k] === 0) continue;
    terms.push(`${fmt(a)}·${fmt(v[k])}`);
  }
  const sum = apply(m, v)[r];
  return `${terms.length ? terms.join(' + ').replace(/\+ −/g, '− ') : '0'} = ${fmt(sum)}`;
}

/** Грани куба для рисования в WebGL: 6 граней × 4 вершины (позиция + цвет) и 36 индексов. */
export function cubeMesh() {
  const faces: { n: Vec3; color: Vec3 }[] = [
    { n: [1, 0, 0], color: [0.91, 0.36, 0.33] },
    { n: [-1, 0, 0], color: [0.55, 0.2, 0.2] },
    { n: [0, 1, 0], color: [0.35, 0.78, 0.45] },
    { n: [0, -1, 0], color: [0.2, 0.45, 0.25] },
    { n: [0, 0, 1], color: [0.3, 0.5, 0.95] },
    { n: [0, 0, -1], color: [0.2, 0.28, 0.55] },
  ];
  const data: number[] = [];
  const index: number[] = [];
  faces.forEach(({ n, color }, f) => {
    const axis = n.findIndex((v) => v !== 0);
    const [ua, va] = [0, 1, 2].filter((a) => a !== axis);
    for (const [su, sv] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      const pos: Vec3 = [0, 0, 0];
      pos[axis] = n[axis];
      pos[ua] = su;
      pos[va] = sv;
      data.push(...pos, ...color);
    }
    const b = f * 4;
    index.push(b, b + 1, b + 2, b, b + 2, b + 3);
  });
  return { data: new Float32Array(data), index: new Uint16Array(index) };
}
