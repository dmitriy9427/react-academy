/**
 * Модель для GltfInspectViz (урок 40/05): маленькие glTF-файлы с настоящими байтами и разметка «какой байт буфера
 * принадлежит какому accessor, элементу и компоненте».
 *
 * Правила чтения — из спецификации glTF 2.0 (§3.6.2 «Accessors», §3.6.2.4 «Data Alignment»): элемент i accessor
 * начинается с байта bufferView.byteOffset + accessor.byteOffset + i · шаг, где шаг = bufferView.byteStride, если он
 * задан, иначе размер элемента (число компонент · размер компоненты). Числа — little-endian.
 *
 * Данные взяты из урока и задачи readAccessor: треугольник (0,0,0), (1,0,0), (0,1,0) + индексы 0 1 2 (42 байта);
 * две вершины с позицией VEC2 и uv VEC2: (10, 20) / (0.5, 0.25) и (30, 40) / (1, 0.75).
 */

export type AccType = 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4';
export type Accessor = {
  name: string; // имя атрибута, к которому привязан accessor (для подписи)
  bufferView: number;
  byteOffset?: number;
  componentType: 5121 | 5123 | 5125 | 5126;
  count: number;
  type: AccType;
};
export type BufferView = { buffer: 0; byteOffset: number; byteLength: number; byteStride?: number };
export type Gltf = { bufferViews: BufferView[]; accessors: Accessor[] };
export type Preset = 'triangle' | 'tight' | 'stride';

export const COMPONENTS: Record<AccType, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
export const COMPONENT: Record<number, { name: string; size: number }> = {
  5121: { name: 'Uint8', size: 1 },
  5123: { name: 'Uint16', size: 2 },
  5125: { name: 'Uint32', size: 4 },
  5126: { name: 'Float32', size: 4 },
};

export type Sample = { preset: Preset; label: string; json: Gltf; bytes: Uint8Array };

function make(preset: Preset, label: string, json: Gltf, length: number, fill: (dv: DataView) => void): Sample {
  const buf = new ArrayBuffer(length);
  fill(new DataView(buf));
  return { preset, label, json, bytes: new Uint8Array(buf) };
}

const XY = [10, 20, 30, 40];
const UV = [0.5, 0.25, 1, 0.75];

export const SAMPLES: Record<Preset, Sample> = {
  triangle: make(
    'triangle',
    'Треугольник из урока',
    {
      bufferViews: [
        { buffer: 0, byteOffset: 0, byteLength: 36 },
        { buffer: 0, byteOffset: 36, byteLength: 6 },
      ],
      accessors: [
        { name: 'POSITION', bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
        { name: 'indices', bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
      ],
    },
    42,
    (dv) => {
      [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((x, i) => dv.setFloat32(i * 4, x, true));
      [0, 1, 2].forEach((x, i) => dv.setUint16(36 + i * 2, x, true));
    },
  ),
  tight: make(
    'tight',
    'Позиция и uv: плотно',
    {
      bufferViews: [
        { buffer: 0, byteOffset: 0, byteLength: 16 },
        { buffer: 0, byteOffset: 16, byteLength: 16 },
      ],
      accessors: [
        { name: 'POSITION', bufferView: 0, componentType: 5126, count: 2, type: 'VEC2' },
        { name: 'TEXCOORD_0', bufferView: 1, componentType: 5126, count: 2, type: 'VEC2' },
      ],
    },
    32,
    (dv) => {
      XY.forEach((x, i) => dv.setFloat32(i * 4, x, true));
      UV.forEach((x, i) => dv.setFloat32(16 + i * 4, x, true));
    },
  ),
  stride: make(
    'stride',
    'Позиция и uv: byteStride 16',
    {
      bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 32, byteStride: 16 }],
      accessors: [
        { name: 'POSITION', bufferView: 0, componentType: 5126, count: 2, type: 'VEC2' },
        { name: 'TEXCOORD_0', bufferView: 0, byteOffset: 8, componentType: 5126, count: 2, type: 'VEC2' },
      ],
    },
    32,
    (dv) => {
      [0, 1].forEach((v) => {
        dv.setFloat32(v * 16, XY[v * 2], true);
        dv.setFloat32(v * 16 + 4, XY[v * 2 + 1], true);
        dv.setFloat32(v * 16 + 8, UV[v * 2], true);
        dv.setFloat32(v * 16 + 12, UV[v * 2 + 1], true);
      });
    },
  ),
};

/** Одна компонента одного элемента: где лежит и что прочитано. */
export type Slot = { element: number; component: number; start: number; size: number; value: number };
export type Layout = {
  base: number; // bufferView.byteOffset + accessor.byteOffset
  viewOffset: number;
  accOffset: number;
  stride: number;
  strideFromView: boolean;
  elementSize: number;
  slots: Slot[];
};

export function layout(sample: Sample, index: number): Layout {
  const acc = sample.json.accessors[index];
  const view = sample.json.bufferViews[acc.bufferView];
  const n = COMPONENTS[acc.type];
  const size = COMPONENT[acc.componentType].size;
  const elementSize = n * size;
  const stride = view.byteStride || elementSize;
  const accOffset = acc.byteOffset ?? 0;
  const base = view.byteOffset + accOffset;
  const dv = new DataView(sample.bytes.buffer);
  const slots: Slot[] = [];
  for (let i = 0; i < acc.count; i++) {
    for (let c = 0; c < n; c++) {
      const start = base + i * stride + c * size;
      const value =
        acc.componentType === 5126
          ? dv.getFloat32(start, true)
          : acc.componentType === 5125
            ? dv.getUint32(start, true)
            : acc.componentType === 5123
              ? dv.getUint16(start, true)
              : dv.getUint8(start);
      slots.push({ element: i, component: c, start, size, value });
    }
  }
  return { base, viewOffset: view.byteOffset, accOffset, stride, strideFromView: !!view.byteStride, elementSize, slots };
}

/** Элементы accessor: массивы компонент (как readAccessor из урока, но SCALAR тоже массивом). */
export const elements = (l: Layout, count: number): number[][] =>
  Array.from({ length: count }, (_, i) => l.slots.filter((s) => s.element === i).map((s) => s.value));

/** Кому принадлежит байт: accessor, элемент, компонента — или null (байт ни в один accessor не попал). */
export function owner(sample: Sample, byte: number): { accessor: number; slot: Slot } | null {
  for (let a = 0; a < sample.json.accessors.length; a++) {
    const slot = layout(sample, a).slots.find((s) => byte >= s.start && byte < s.start + s.size);
    if (slot) return { accessor: a, slot };
  }
  return null;
}

/** Какому bufferView принадлежит байт (для цвета полосы). */
export const viewOf = (sample: Sample, byte: number) =>
  sample.json.bufferViews.findIndex((v) => byte >= v.byteOffset && byte < v.byteOffset + v.byteLength);
