// Модель для UniformLayoutViz (урок 39/14): раскладка структуры WGSL в uniform-буфере.
// Правило (спецификация WGSL, «Alignment and Size»): у типа есть size и align; поле начинается с конца предыдущего,
// округлённого вверх до своего align; размер структуры — конец последнего поля, округлённый до наибольшего align.
// Матрицы — столбцы: у matCxR столбец — vecR, шаг столбцов = align столбца (mat3x3f: 3 столбца по 16, в каждом 4 пустых).
// Размеры сверены в Chrome: минимальный буфер, который принимает createBindGroup, равен size (uniformlayout.test.ts).

export const TYPES = {
  f32: { size: 4, align: 4, cols: 1, rows: 1, stride: 4 },
  vec2f: { size: 8, align: 8, cols: 1, rows: 2, stride: 8 },
  vec3f: { size: 12, align: 16, cols: 1, rows: 3, stride: 16 },
  vec4f: { size: 16, align: 16, cols: 1, rows: 4, stride: 16 },
  mat2x2f: { size: 16, align: 8, cols: 2, rows: 2, stride: 8 },
  mat3x3f: { size: 48, align: 16, cols: 3, rows: 3, stride: 16 },
  mat4x4f: { size: 64, align: 16, cols: 4, rows: 4, stride: 16 },
} as const;
export type WgslType = keyof typeof TYPES;
export const TYPE_NAMES = Object.keys(TYPES) as WgslType[];

export interface Field {
  name: string;
  type: WgslType;
}

export const alignUp = (x: number, a: number) => Math.ceil(x / a) * a;

export interface PlacedField extends Field {
  index: number;
  /** Где кончилось предыдущее поле. */
  from: number;
  offset: number;
  size: number;
  align: number;
  /** Номера float в буфере: [столбец][строка] → индекс в Float32Array. */
  slots: number[][];
}

export interface Layout {
  fields: PlacedField[];
  end: number;
  maxAlign: number;
  size: number;
  /** Расчёт по шагам, словами. */
  steps: string[];
}

export function layoutStruct(fields: Field[]): Layout {
  let end = 0;
  let maxAlign = 1;
  const steps: string[] = [];
  const placed = fields.map((f, index): PlacedField => {
    const t = TYPES[f.type];
    const offset = alignUp(end, t.align);
    const slots = Array.from({ length: t.cols }, (_, c) =>
      Array.from({ length: t.rows }, (_, r) => (offset + c * t.stride + r * 4) / 4),
    );
    steps.push(
      `${f.name}: ${f.type} (size ${t.size}, align ${t.align}) — конец ${end} → alignUp(${end}, ${t.align}) = ${offset}` +
        (offset > end ? ` (пропуск ${offset - end} Б)` : '') +
        `, занимает ${offset}..${offset + t.size}`,
    );
    const p = { ...f, index, from: end, offset, size: t.size, align: t.align, slots };
    end = offset + t.size;
    maxAlign = Math.max(maxAlign, t.align);
    return p;
  });
  const size = fields.length ? alignUp(end, maxAlign) : 0;
  if (fields.length)
    steps.push(`размер: конец ${end} → alignUp(${end}, наибольший align ${maxAlign}) = ${size}`);
  return { fields: placed, end, maxAlign, size, steps };
}

/** «Вплотную», как буфер вершин: компоненты подряд, без выравнивания (столбцы матриц — тоже подряд). */
export function layoutTight(fields: Field[]): Layout {
  let end = 0;
  const placed = fields.map((f, index): PlacedField => {
    const t = TYPES[f.type];
    const offset = end;
    const slots = Array.from({ length: t.cols }, (_, c) => Array.from({ length: t.rows }, (_, r) => offset / 4 + c * t.rows + r));
    end = offset + t.cols * t.rows * 4;
    return { ...f, index, from: offset, offset, size: t.cols * t.rows * 4, align: 4, slots };
  });
  return { fields: placed, end, maxAlign: 4, size: end, steps: [] };
}

/** Значения для показа: компоненты всех полей подряд — 1, 2, 3… (как в задаче sceneBug). */
export function demoValues(fields: Field[]): number[][][] {
  let n = 1;
  return fields.map((f) => {
    const t = TYPES[f.type];
    return Array.from({ length: t.cols }, () => Array.from({ length: t.rows }, () => n++));
  });
}

/** Float32Array по раскладке: пропуски — 0. */
export function pack(layout: Layout, values: number[][][]): Float32Array {
  const out = new Float32Array(layout.size / 4);
  layout.fields.forEach((f, k) => f.slots.forEach((col, c) => col.forEach((slot, r) => (out[slot] = values[k][c][r]))));
  return out;
}

export interface Cell {
  /** Номер поля или null — пропуск между полями / хвост структуры. */
  field: number | null;
  /** Подпись компонента: x, y, z, w; у матрицы — номер столбца и компонент. */
  label: string;
  /** Пустое место внутри поля: 4-я ячейка столбца mat3x3f, хвост vec3f не считается — он вне size. */
  innerPad: boolean;
}

const COMP = 'xyzw';

/** Ячейки по 4 байта: кому принадлежит каждая. */
export function cells(layout: Layout): Cell[] {
  const out: Cell[] = Array.from({ length: layout.size / 4 }, () => ({ field: null, label: '', innerPad: false }));
  for (const f of layout.fields) {
    const t = TYPES[f.type];
    for (let i = f.offset / 4; i < (f.offset + f.size) / 4; i++) out[i] = { field: f.index, label: '', innerPad: true };
    f.slots.forEach((col, c) =>
      col.forEach((slot, r) => (out[slot] = { field: f.index, label: t.cols > 1 ? `${c}${COMP[r]}` : COMP[r], innerPad: false })),
    );
  }
  return out;
}

/** Что прочитает шейдер (раскладка layout) из буфера, собранного другой раскладкой. */
export function readAs(layout: Layout, buffer: Float32Array): (number | null)[][][] {
  return layout.fields.map((f) => f.slots.map((col) => col.map((slot) => (slot < buffer.length ? buffer[slot] : null))));
}

// ───────── Примеры — таблица урока ─────────

const F = (spec: string): Field[] =>
  spec.split(',').map((s) => {
    const [name, type] = s.split(':').map((x) => x.trim());
    return { name, type: type as WgslType };
  });

export interface LayoutPreset {
  id: string;
  label: string;
  fields: Field[];
  offsets: number[];
  size: number;
}

/** Строки таблицы урока «Структура / Смещения / Размер (измерено)». */
export const LESSON_TABLE: LayoutPreset[] = [
  ['a: f32', [0], 4],
  ['a: vec3f', [0], 16],
  ['a: vec3f, b: f32', [0, 12], 16],
  ['a: f32, b: vec3f', [0, 16], 32],
  ['a: vec3f, b: vec3f', [0, 16], 32],
  ['a: vec2f, b: f32, c: vec2f', [0, 8, 16], 24],
  ['a: vec3f, b: f32, c: vec3f', [0, 12, 16], 32],
  ['m: mat4x4f, c: vec3f, t: f32', [0, 64, 76], 80],
  ['m: mat4x4f, t: f32, c: vec3f', [0, 64, 80], 96],
  ['m: mat3x3f', [0], 48],
  ['t: f32, m: mat3x3f', [0, 16], 64],
  ['m: mat2x2f, a: f32', [0, 16], 24],
].map(([spec, offsets, size]) => ({
  id: spec as string,
  label: spec as string,
  fields: F(spec as string),
  offsets: offsets as number[],
  size: size as number,
}));

export const SCENE_BUG: Field[] = F('cameraPos: vec3f, lightPos: vec3f, lightColor: vec3f, time: f32');

export const PRESETS: LayoutPreset[] = [
  ...['a: vec3f, b: f32', 'a: f32, b: vec3f', 'a: vec2f, b: f32, c: vec2f', 'm: mat4x4f, c: vec3f, t: f32', 'm: mat4x4f, t: f32, c: vec3f', 't: f32, m: mat3x3f'].map(
    (spec) => LESSON_TABLE.find((p) => p.id === spec)!,
  ),
  { id: 'scene', label: '🐞 sceneBug', fields: SCENE_BUG, offsets: [0, 16, 32, 44], size: 48 },
];
