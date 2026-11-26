// Модель для BlendOrderViz (урок 39/13): что получится в одном пикселе, когда mini-three рисует белую стену и три
// полупрозрачных стекла. Стена — непрозрачный объект, рисуется в первом проходе и пишет глубину. Стёкла — второй список:
// по расстоянию (sortObjects = true, дальние раньше) или как добавлены в сцену (sortObjects = false). Каждое стекло,
// накрывшее пиксель, проходит проверку глубины (LESS: ближе того, что записано) и смешивается с тем, что уже лежит на
// экране: src · α + dst · (1 − α) по каналам (blendPixel из blend.ts, тот же blendFuncSeparate, что в setTransparent).
// После каждого стекла буфер хранит байты — следующий шаг смешивает уже округлённое значение, как видеокарта.
// Флажок «писать глубину» заменяет setTransparent версией без depthMask(false): стекло, нарисованное раньше и ближе,
// записывает свою глубину, и дальнее стекло после него проверку не проходит.
// Числа сверены с настоящим WebGL2 в Chrome на той же библиотеке MINI_THREE_13 (blendorder.test.ts).

import { DEFAULT_SETUP, blendPixel, toByte, type Rgba } from './blend';

export type GlassId = 'g' | 'b' | 'r';
export type Rgb = [number, number, number];

/** Где стоят стёкла: дальнее — z = 0, среднее — 1, ближнее — 2. Стена — z = −1, камера — z = 6. */
export const LAYOUT: Record<GlassId, { center: [number, number]; z: number; where: string }> = {
  g: { center: [-0.7, 0.5], z: 0, where: 'дальнее' },
  b: { center: [0.7, 0.5], z: 1, where: 'среднее' },
  r: { center: [0, -0.6], z: 2, where: 'ближнее' },
};
export const GLASS_SIZE = 2.6;
export const WALL_Z = -1;
export const CAMERA_Z = 6;
export const FOV = 50;
/** Размер холста визуализации и теста. */
export const SIZE = 240;
/** clearColor рендерера mini-three: под стеной его не видно, стена закрывает весь кадр. */
export const CLEAR: Rgba = [0.08, 0.09, 0.14, 1];

export interface GlassState {
  id: GlassId;
  rgb: Rgb;
  alpha: number;
}

export interface OrderConfig {
  /** Стёкла в порядке scene.add. */
  glasses: GlassState[];
  /** renderer.sortObjects: true — прозрачные по расстоянию, дальние раньше; false — как добавили. */
  sort: boolean;
  /** Стёкла пишут глубину (setTransparent без depthMask(false)). */
  depthWrite: boolean;
}

/** Порядок рисования прозрачного списка — как sortLists в MINI_THREE_13: z — расстояние до камеры, по убыванию. */
export function drawOrder(c: OrderConfig): GlassState[] {
  if (!c.sort) return c.glasses.slice();
  return c.glasses.slice().sort((a, b) => CAMERA_Z - LAYOUT[b.id].z - (CAMERA_Z - LAYOUT[a.id].z));
}

const TAN = Math.tan((FOV * Math.PI) / 360);

/** Где на холсте (в пикселях, y снизу, как у readPixels) край стекла: левый, правый, нижний, верхний. */
export function glassRect(id: GlassId, size = SIZE): [number, number, number, number] {
  const { center, z } = LAYOUT[id];
  const scale = TAN * (CAMERA_Z - z);                  // половина видимой ширины на расстоянии стекла
  const toPx = (world: number) => ((world / scale + 1) / 2) * size;
  const h = GLASS_SIZE / 2;
  return [toPx(center[0] - h), toPx(center[0] + h), toPx(center[1] - h), toPx(center[1] + h)];
}

/** Накрывает ли стекло центр пикселя; 'edge' — ближе полутора пикселей к краю (там решает растеризация, не сверяем). */
export function covers(id: GlassId, px: number, py: number, size = SIZE): 'in' | 'out' | 'edge' {
  const [l, r, b, t] = glassRect(id, size);
  const x = px + 0.5;
  const y = py + 0.5;
  const d = Math.min(Math.abs(x - l), Math.abs(x - r), Math.abs(y - b), Math.abs(y - t));
  const inside = x > l && x < r && y > b && y < t;
  if (d < 1.5) return 'edge';
  return inside ? 'in' : 'out';
}

export interface Step {
  id: GlassId | 'wall';
  /** Не накрывает пиксель / накрывает, но проверка глубины не пропустила / смешано. */
  result: 'miss' | 'depth' | 'blend' | 'write';
  /** Что лежало на экране до шага и после, байты. */
  before: Rgba;
  after: Rgba;
  src?: Rgb;
  alpha?: number;
  /** Глубина в буфере (как z стекла) до шага. */
  depthBefore: number;
}

export interface PixelResult {
  steps: Step[];
  bytes: Rgba;
  /** Пиксель у края какого-то стекла: результат видеокарты может отличаться. */
  edge: boolean;
  /** Какие стёкла накрывают пиксель. */
  over: GlassId[];
}

export function pixelSteps(c: OrderConfig, px: number, py: number, size = SIZE): PixelResult {
  let bytes = CLEAR.map(toByte) as Rgba;
  let depth = Infinity;                                  // «дальше всего» — как clearDepth(1)
  const steps: Step[] = [];
  const white: Rgba = [255, 255, 255, 255];
  steps.push({ id: 'wall', result: 'write', before: bytes, after: white, depthBefore: depth });
  bytes = white;
  depth = WALL_Z;
  let edge = false;
  const over: GlassId[] = [];
  for (const g of drawOrder(c)) {
    const cov = covers(g.id, px, py, size);
    if (cov === 'edge') edge = true;
    const z = LAYOUT[g.id].z;
    const base = { id: g.id, before: bytes, src: g.rgb, alpha: g.alpha, depthBefore: depth };
    if (cov !== 'in') {
      steps.push({ ...base, result: 'miss', after: bytes });
      continue;
    }
    over.push(g.id);
    if (!(z > depth)) {                                  // LESS по глубине = «ближе к камере», то есть больше z
      steps.push({ ...base, result: 'depth', after: bytes });
      continue;
    }
    const r = blendPixel({
      ...DEFAULT_SETUP,
      dst: bytes.map((x) => x / 255) as Rgba,
      src: [...g.rgb, g.alpha],
      separate: true,                                    // как setTransparent: альфа экрана — ONE, ONE_MINUS_SRC_ALPHA
    });
    bytes = r.bytes;
    if (c.depthWrite) depth = z;
    steps.push({ ...base, result: 'blend', after: bytes });
  }
  return { steps, bytes, edge, over };
}

// ───────── Сцена для настоящего WebGL: тот же код и в визуализации, и в тесте ─────────

/** Дописывается после MINI_THREE_13; buildOrderScene(gl) возвращает { renderer, scene, camera, apply(config) }. */
export const ORDER_SCENE = `
// Тот же режим прозрачного прохода, только глубину стёкла ПИШУТ (depthMask не трогаем — остаётся true)
function setTransparentWritingDepth(on) {
  const gl = this.gl;
  if (on) {
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  } else {
    gl.disable(gl.BLEND);
  }
}
function buildOrderScene(gl) {
  const renderer = new Renderer(gl);
  const scene = new Scene();
  const camera = new PerspectiveCamera(${FOV}, 1, 0.1, 50);
  camera.position = [0, 0, ${CAMERA_Z}];
  // Стена — непрозрачный материал без света, чтобы белый был ровно (255, 255, 255)
  const wall = new Mesh(planeGeometry(8, 8), glassMaterial([1, 1, 1], 1));
  wall.material.transparent = false;
  wall.position = [0, 0, ${WALL_Z}];
  const layout = ${JSON.stringify(LAYOUT)};
  const glasses = {};
  for (const [id, { center, z }] of Object.entries(layout)) {
    const glass = new Mesh(planeGeometry(${GLASS_SIZE}, ${GLASS_SIZE}), glassMaterial([1, 1, 1], 0.5));
    glass.position = [center[0], center[1], z];
    glass.name = id;
    glasses[id] = glass;
  }
  function apply(config) {
    for (const child of scene.children.slice()) scene.remove(child);
    scene.add(wall);
    for (const g of config.glasses) {
      const glass = glasses[g.id];
      glass.material.uniforms.uColor.value = g.rgb;
      glass.material.uniforms.uOpacity.value = g.alpha;
      scene.add(glass);
    }
    renderer.sortObjects = config.sort;
    renderer.setTransparent = config.depthWrite ? setTransparentWritingDepth : Renderer.prototype.setTransparent;
  }
  return { renderer, scene, camera, apply };
}
`;

// ───────── Примеры — строки таблицы урока ─────────

export const COLORS: Record<GlassId, Rgb> = { g: [0, 1, 0], b: [0, 0, 1], r: [1, 0, 0] };
const glass = (id: GlassId, alpha = 0.5): GlassState => ({ id, rgb: COLORS[id], alpha });
/** Как в задаче урока: ближнее стекло добавлено первым. */
export const ADDED: GlassState[] = [glass('r'), glass('b'), glass('g')];

/** Пиксель, где перекрываются только зелёное (дальнее) и красное (ближнее), — ровно случай таблицы урока. */
export const PIXEL_GR: [number, number] = [64, 124];

export interface OrderPreset {
  id: string;
  label: string;
  config: OrderConfig;
  pixel: [number, number];
  expect: Rgba;
  note: string;
}

export const PRESETS: OrderPreset[] = [
  {
    id: 'sorted',
    label: 'по расстоянию',
    config: { glasses: ADDED, sort: true, depthWrite: false },
    pixel: PIXEL_GR,
    expect: [191, 128, 64, 255],
    note: 'sortObjects = true: прозрачные идут от дальнего к ближнему, как бы их ни добавили. Зелёное легло на белую стену — (128, 255, 128), красное поверх — (191, 128, 64). Первая строка таблицы урока.',
  },
  {
    id: 'added',
    label: 'как добавили',
    config: { glasses: ADDED, sort: false, depthWrite: false },
    pixel: PIXEL_GR,
    expect: [128, 191, 64, 255],
    note: 'sortObjects = false: порядок — как scene.add, ближнее красное первым. Те же два стекла дают (128, 191, 64): больше зелёного, хотя зелёное дальше. Вторая строка таблицы.',
  },
  {
    id: 'depth',
    label: 'ближнее первым + запись глубины',
    config: { glasses: ADDED, sort: false, depthWrite: true },
    pixel: PIXEL_GR,
    expect: [255, 128, 128, 255],
    note: 'Красное нарисовано первым и записало глубину. Зелёное дальше — проверка глубины его не пропускает: в пикселе только красное на белом, (255, 128, 128). Зелёного не видно вовсе — поэтому прозрачный проход не пишет глубину.',
  },
  {
    id: 'depthSorted',
    label: 'по расстоянию + запись глубины',
    config: { glasses: ADDED, sort: true, depthWrite: true },
    pixel: PIXEL_GR,
    expect: [191, 128, 64, 255],
    note: 'При верном порядке запись глубины не мешает: каждое следующее стекло ближе записанного и проходит проверку. Сломается только там, где порядок неверен, — у пересекающихся стёкол или когда центр объекта обманывает сортировку.',
  },
];

export const hex = (c: Rgb) => '#' + c.map((x) => toByte(x).toString(16).padStart(2, '0')).join('');
export const fromHex = (h: string): Rgb => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as Rgb;
