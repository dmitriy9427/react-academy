/**
 * Модель для DrawCallViz (40/08): «город» из одинаковых построек, вид сверху, камера-клин и пять стратегий
 * рисования. Считает то же, что показал бы renderer.info.render (calls, triangles) для three r187:
 *  - обычный Mesh: один вызов на объект (на группу, если материалов массив);
 *  - InstancedMesh: один вызов на весь набор, отсечение — по одной сфере, охватывающей все экземпляры;
 *  - BatchedMesh: один multiDrawArrays (при WEBGL_multi_draw), отсечение — по каждому объекту отдельно;
 *  - слитая геометрия (mergeGeometries): один Mesh на материал, сфера охватывает все его постройки;
 *  - тень от DirectionalLight: проход глубины рисует тех же «отбрасывателей» ещё раз, и info это считает
 *    (WebGLRenderer.render сбрасывает info до shadowMap.render).
 * Отсечение — срез настоящего: камера и сферы на высоте y = 0, поэтому верх и низ пирамиды видимости
 * ничего не режут и остаются 4 плоскости: лево, право, near, far (тест сверяет с THREE.Frustum).
 */

export type Strategy = 'separate' | 'shared' | 'merged' | 'instanced' | 'batched';

export interface Kind {
  name: string;
  /** Треугольников в геометрии (как index.count / 3 в three). */
  tris: number;
  /** Радиус ограничивающей сферы геометрии. */
  r: number;
}

/** Коробка 0.6³, цилиндр r 0.3 h 0.8 (16 сегментов), сфера r 0.3 (16×12). */
export const KINDS: Kind[] = [
  { name: 'коробка', tris: 12, r: Math.sqrt(3 * 0.3 * 0.3) },
  { name: 'цилиндр', tris: 64, r: Math.sqrt(0.3 * 0.3 + 0.4 * 0.4) },
  { name: 'сфера', tris: 352, r: 0.3 },
];

export const MATERIAL_COLORS = ['#e0565b', '#4a7fe0', '#3fa66a', '#d08a1c'];

export interface House {
  id: number;
  x: number;
  z: number;
  kind: number;
  mat: number;
}

export const GRID = 12;

/** Сетка GRID×GRID с шагом 1, центр в начале координат. Вид и цвет — по простому детерминированному правилу. */
export function makeCity(n = GRID): House[] {
  const out: House[] = [];
  const half = (n - 1) / 2;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const id = i * n + j;
      out.push({
        id,
        x: j - half,
        z: i - half,
        kind: (i * 7 + j * 3) % 3,
        mat: (i * 5 + j * 11 + ((i * j) % 3)) % MATERIAL_COLORS.length,
      });
    }
  }
  return out;
}

export interface Cam2D {
  x: number;
  z: number;
  /** Куда смотрит: угол в плоскости xz, 0 — вдоль −z (как камера three по умолчанию), против часовой сверху. */
  yaw: number;
  /** Половина горизонтального угла обзора, рад. */
  halfFov: number;
  near: number;
  far: number;
}

export interface Circle {
  x: number;
  z: number;
  r: number;
}

/** Направление взгляда в плоскости xz. yaw = 0 → (0, −1). */
export function forward(yaw: number): [number, number] {
  return [-Math.sin(yaw), -Math.cos(yaw)];
}

/** Пересекает ли круг (срез сферы на y = 0) пирамиду видимости: как Frustum.intersectsSphere — по всем плоскостям. */
export function inFrustum(cam: Cam2D, c: Circle): boolean {
  const [fx, fz] = forward(cam.yaw);
  const dx = c.x - cam.x;
  const dz = c.z - cam.z;
  const depth = dx * fx + dz * fz;
  if (depth < cam.near - c.r) return false;
  if (depth > cam.far + c.r) return false;
  // боковые плоскости: нормали внутрь, повернуты на ±(90° − halfFov) от направления взгляда
  const s = Math.sin(cam.halfFov);
  const co = Math.cos(cam.halfFov);
  // правый вектор камеры (вид сверху, y вверх): right = (cos yaw, −sin yaw)
  const rx = Math.cos(cam.yaw);
  const rz = -Math.sin(cam.yaw);
  const side = dx * rx + dz * rz;
  // расстояние до левой и правой плоскостей (единичные нормали): depth·sin − |side|·cos
  if (depth * s - side * co < -c.r) return false;
  if (depth * s + side * co < -c.r) return false;
  return true;
}

/** Охватывающий круг группы: центр ограничивающего прямоугольника и самый дальний край (так BufferGeometry.computeBoundingSphere; у InstancedMesh сфера собирается union-ом — чуть иначе, но тоже охватывает всё). */
export function boundingCircle(houses: House[]): Circle {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const h of houses) {
    minX = Math.min(minX, h.x);
    maxX = Math.max(maxX, h.x);
    minZ = Math.min(minZ, h.z);
    maxZ = Math.max(maxZ, h.z);
  }
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  let r = 0;
  for (const h of houses) r = Math.max(r, Math.hypot(h.x - cx, h.z - cz) + KINDS[h.kind].r);
  return { x: cx, z: cz, r };
}

export interface Draw {
  /** Подпись в «ленте команд». */
  label: string;
  /** Какие постройки нарисованы этим вызовом. */
  ids: number[];
  tris: number;
  pass: 'shadow' | 'main';
  /** Номер материала (цвет блока) или −1, если материал один на всех. */
  mat: number;
}

export interface FrameStats {
  draws: Draw[];
  calls: number;
  triangles: number;
  /** Геометрий на GPU (info.memory.geometries). */
  geometries: number;
  /** Объектов-материалов в JS. */
  materials: number;
  /** Сколько раз подряд идущие вызовы меняли материал (после сортировки three по material.id). */
  materialSwitches: number;
  /** Постройки, которые попали на экран (в главный проход). */
  visible: Set<number>;
  /** Круги, по которым three решает «рисовать или нет» (для слитых и инстансов — один на группу). */
  cullCircles: { circle: Circle; inside: boolean; label: string }[];
}

export interface FrameOptions {
  strategy: Strategy;
  culling: boolean;
  shadows: boolean;
  /** Есть ли WEBGL_multi_draw. Без него BatchedMesh рисует каждый объект отдельным вызовом. */
  multiDraw?: boolean;
}

function sumTris(houses: House[]): number {
  return houses.reduce((s, h) => s + KINDS[h.kind].tris, 0);
}

function circleOf(h: House): Circle {
  return { x: h.x, z: h.z, r: KINDS[h.kind].r };
}

/** Вызовы одного прохода. `test` — попадает ли круг в кадр этого прохода. */
function passDraws(
  houses: House[],
  o: FrameOptions,
  pass: 'shadow' | 'main',
  test: (c: Circle) => boolean,
  circles: FrameStats['cullCircles'] | null,
): Draw[] {
  const draws: Draw[] = [];
  const passTest = (c: Circle) => !o.culling || test(c);
  switch (o.strategy) {
    case 'separate':
    case 'shared': {
      // three сортирует непрозрачные по material.id: при общих материалах вызовы одного цвета идут подряд
      const vis = houses.filter((h) => passTest(circleOf(h)));
      const ordered = o.strategy === 'shared' ? [...vis].sort((a, b) => a.mat - b.mat || a.id - b.id) : vis;
      for (const h of ordered) {
        draws.push({ label: `#${h.id}`, ids: [h.id], tris: KINDS[h.kind].tris, pass, mat: h.mat });
      }
      return draws;
    }
    case 'merged': {
      for (let m = 0; m < MATERIAL_COLORS.length; m++) {
        const group = houses.filter((h) => h.mat === m);
        if (!group.length) continue;
        const c = boundingCircle(group);
        const inside = passTest(c);
        circles?.push({ circle: c, inside, label: `слитый ${m + 1}` });
        if (inside) draws.push({ label: `слитый ${m + 1}`, ids: group.map((h) => h.id), tris: sumTris(group), pass, mat: m });
      }
      return draws;
    }
    case 'instanced': {
      for (let k = 0; k < KINDS.length; k++) {
        const group = houses.filter((h) => h.kind === k);
        if (!group.length) continue;
        const c = boundingCircle(group);
        const inside = passTest(c);
        circles?.push({ circle: c, inside, label: KINDS[k].name });
        if (inside) {
          draws.push({ label: `${KINDS[k].name} ×${group.length}`, ids: group.map((h) => h.id), tris: sumTris(group), pass, mat: -1 });
        }
      }
      return draws;
    }
    case 'batched': {
      const vis = houses.filter((h) => passTest(circleOf(h)));
      if (!vis.length) return draws;
      if (o.multiDraw === false) {
        for (const h of vis) draws.push({ label: `#${h.id}`, ids: [h.id], tris: KINDS[h.kind].tris, pass, mat: -1 });
      } else {
        draws.push({ label: `multiDraw ×${vis.length}`, ids: vis.map((h) => h.id), tris: sumTris(vis), pass, mat: -1 });
      }
      return draws;
    }
  }
}

/** Один кадр: сначала проход теней (если включены), затем основной — как в WebGLRenderer.render. */
export function frameStats(houses: House[], cam: Cam2D, o: FrameOptions): FrameStats {
  const cullCircles: FrameStats['cullCircles'] = [];
  const draws: Draw[] = [];
  // камера тени подогнана под весь город (40/03), поэтому в проходе теней в кадр попадает всё
  if (o.shadows) draws.push(...passDraws(houses, o, 'shadow', () => true, null));
  const main = passDraws(houses, o, 'main', (c) => inFrustum(cam, c), cullCircles);
  draws.push(...main);

  const visible = new Set<number>();
  for (const d of main) for (const id of d.ids) visible.add(id);

  let materialSwitches = 0;
  for (let i = 1; i < main.length; i++) {
    const a = main[i - 1];
    const b = main[i];
    // у «отдельных» каждый объект со своим материалом — любой следующий вызов меняет материал
    if (o.strategy === 'separate' || a.mat !== b.mat) materialSwitches++;
  }

  const geometries =
    o.strategy === 'merged' ? MATERIAL_COLORS.length : o.strategy === 'batched' ? 1 : KINDS.length;
  const materials =
    o.strategy === 'separate'
      ? houses.length
      : o.strategy === 'shared' || o.strategy === 'merged'
        ? MATERIAL_COLORS.length
        : 1;

  return {
    draws,
    calls: draws.length,
    triangles: draws.reduce((s, d) => s + d.tris, 0),
    geometries,
    materials,
    materialSwitches,
    visible,
    cullCircles,
  };
}
