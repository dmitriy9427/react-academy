// Модель чтения вершинных атрибутов для AttribLayoutViz (урок 39/03): буфер — просто байты, vertexAttribPointer —
// описание «откуда и как читать». Для вершины i атрибут берёт size компонент типа type, начиная с байта
// offset + i · stride (stride = 0 → «плотно»: size · байт типа). Недостающие компоненты vec4 — (0, 0, 0, 1).
// Сверена с WebGL2 в Chrome (attriblayout.test.ts): значения — через transform feedback, ошибки — через getError.

export type AttribType = 'FLOAT' | 'UNSIGNED_BYTE' | 'BYTE' | 'UNSIGNED_SHORT' | 'SHORT';
export const ATTRIB_TYPES: AttribType[] = ['FLOAT', 'UNSIGNED_BYTE', 'BYTE', 'UNSIGNED_SHORT', 'SHORT'];
export const TYPE_SIZE: Record<AttribType, number> = { FLOAT: 4, UNSIGNED_BYTE: 1, BYTE: 1, UNSIGNED_SHORT: 2, SHORT: 2 };
/** Числовые значения констант WebGL — для кода, который выполняется в настоящем контексте. */
export const TYPE_ENUM: Record<AttribType, number> = { FLOAT: 0x1406, UNSIGNED_BYTE: 0x1401, BYTE: 0x1400, UNSIGNED_SHORT: 0x1403, SHORT: 0x1402 };

/** Аргументы vertexAttribPointer одного атрибута (+ включён ли массив и постоянное значение, если выключен). */
export interface Pointer {
  name: string;
  location: number;
  enabled: boolean;
  size: number;
  type: AttribType;
  normalized: boolean;
  stride: number;
  offset: number;
  /** Значение vertexAttrib4f — им атрибут равен у всех вершин, когда массив выключен. */
  constant: [number, number, number, number];
}

/** Поле вершины в буфере — что туда ЗАПИСАНО (раскладка данных, которую задумал автор). */
export interface Field {
  name: string;
  type: AttribType;
  count: number;
}

export interface Preset {
  id: string;
  label: string;
  fields: Field[];
  /** Значения полей каждой вершины подряд: для полей [pos×2, color×3] — [x, y, r, g, b]. */
  vertices: number[][];
  pointers: Pointer[];
  note: string;
}

export type GlErrorName = 'INVALID_VALUE' | 'INVALID_OPERATION';

export interface ByteOwner {
  field: number;
  vertex: number;
  component: number;
}

/** Байты буфера и «чей» каждый байт (какое поле какой вершины туда записано). Little-endian, как во всех браузерах. */
export function packVertices(fields: Field[], vertices: number[][]): { bytes: Uint8Array; owners: ByteOwner[] } {
  const record = recordSize(fields);
  const bytes = new Uint8Array(record * vertices.length);
  const view = new DataView(bytes.buffer);
  const owners: ByteOwner[] = [];
  vertices.forEach((values, v) => {
    let at = v * record;
    let k = 0;
    fields.forEach((f, fi) => {
      for (let c = 0; c < f.count; c++) {
        const value = values[k++];
        writeValue(view, at, f.type, value);
        for (let b = 0; b < TYPE_SIZE[f.type]; b++) owners.push({ field: fi, vertex: v, component: c });
        at += TYPE_SIZE[f.type];
      }
    });
  });
  return { bytes, owners };
}

export const recordSize = (fields: Field[]) => fields.reduce((s, f) => s + f.count * TYPE_SIZE[f.type], 0);

function writeValue(view: DataView, at: number, type: AttribType, v: number) {
  if (type === 'FLOAT') view.setFloat32(at, v, true);
  else if (type === 'UNSIGNED_BYTE') view.setUint8(at, v);
  else if (type === 'BYTE') view.setInt8(at, v);
  else if (type === 'UNSIGNED_SHORT') view.setUint16(at, v, true);
  else view.setInt16(at, v, true);
}

function readValue(view: DataView, at: number, type: AttribType): number {
  if (type === 'FLOAT') return view.getFloat32(at, true);
  if (type === 'UNSIGNED_BYTE') return view.getUint8(at);
  if (type === 'BYTE') return view.getInt8(at);
  if (type === 'UNSIGNED_SHORT') return view.getUint16(at, true);
  return view.getInt16(at, true);
}

/** Шаг между вершинами в байтах: stride = 0 означает «плотно упаковано» — size · байт типа. */
export const effectiveStride = (p: Pointer) => p.stride || p.size * TYPE_SIZE[p.type];

/** Ошибка, которую vertexAttribPointer поставит в getError (null — вызов принят). Порядок проверок как в Chrome. */
export function pointerError(p: Pointer): { error: GlErrorName; why: string } | null {
  const ts = TYPE_SIZE[p.type];
  if (p.size < 1 || p.size > 4) return { error: 'INVALID_VALUE', why: `size = ${p.size}: компонент может быть только 1–4.` };
  if (p.stride < 0 || p.stride > 255) return { error: 'INVALID_VALUE', why: `stride = ${p.stride}: допустимо 0–255 байт.` };
  if (p.offset < 0) return { error: 'INVALID_VALUE', why: `offset = ${p.offset}: отрицательный.` };
  if (p.stride % ts)
    return { error: 'INVALID_OPERATION', why: `stride = ${p.stride} не делится на ${ts} (размер ${p.type} в байтах).` };
  if (p.offset % ts)
    return { error: 'INVALID_OPERATION', why: `offset = ${p.offset} не делится на ${ts} (размер ${p.type} в байтах).` };
  return null;
}

/** Сколько байт нужно атрибуту, чтобы прочитать count вершин; больше длины буфера — drawArrays даст INVALID_OPERATION. */
export function bytesNeeded(p: Pointer, count: number) {
  return p.offset + (count - 1) * effectiveStride(p) + p.size * TYPE_SIZE[p.type];
}

export function drawError(pointers: Pointer[], byteLength: number, count: number): { error: GlErrorName; why: string } | null {
  for (const p of pointers) {
    if (!p.enabled || count === 0) continue;
    // vertexAttribPointer с ошибкой ничего не запомнил: атрибут включён, а буфера у него нет
    if (pointerError(p))
      return { error: 'INVALID_OPERATION', why: `${p.name} включён, но vertexAttribPointer не выполнился — у атрибута нет буфера.` };
    const need = bytesNeeded(p, count);
    if (need > byteLength)
      return {
        error: 'INVALID_OPERATION',
        why: `${p.name} для вершины ${count - 1} читает байты до ${need - 1}, а в буфере только 0–${byteLength - 1}.`,
      };
  }
  return null;
}

/** Целое → число с плавающей точкой: без normalized — как есть, с normalized — в 0…1 (или −1…1 у знаковых). */
export function convert(raw: number, type: AttribType, normalized: boolean): number {
  if (type === 'FLOAT' || !normalized) return Math.fround(raw);
  if (type === 'UNSIGNED_BYTE') return Math.fround(raw / 255);
  if (type === 'UNSIGNED_SHORT') return Math.fround(raw / 65535);
  // знаковые (правило OpenGL ES 3.0): max(c / (2^(b−1) − 1), −1) — у −128 и −127 обоих −1
  const max = type === 'BYTE' ? 127 : 32767;
  return Math.fround(Math.max(raw / max, -1));
}

export interface AttribRead {
  /** Первый и последний+1 байт, которые прочитаны для этой вершины. */
  start: number;
  end: number;
  /** Сырые значения из буфера (до нормализации). */
  raw: number[];
  /** Что получит шейдер в `in vec4`: недостающие компоненты — 0, 0, 0, 1. */
  value: [number, number, number, number];
}

export function readAttrib(bytes: Uint8Array, p: Pointer, vertex: number): AttribRead {
  if (!p.enabled) {
    const c = p.constant.map(Math.fround) as AttribRead['value'];
    return { start: -1, end: -1, raw: [], value: c };
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ts = TYPE_SIZE[p.type];
  const start = p.offset + vertex * effectiveStride(p);
  const raw: number[] = [];
  for (let c = 0; c < p.size; c++) {
    const at = start + c * ts;
    raw.push(at + ts <= bytes.length ? readValue(view, at, p.type) : NaN);
  }
  const value: AttribRead['value'] = [0, 0, 0, 1];
  raw.forEach((r, c) => (value[c] = convert(r, p.type, p.normalized)));
  return { start, end: start + p.size * ts, raw, value };
}

/** Для каждого байта буфера — какие атрибуты каких вершин его читают. */
export function readers(bytes: Uint8Array, pointers: Pointer[], count: number): { pointer: number; vertex: number }[][] {
  const out: { pointer: number; vertex: number }[][] = Array.from({ length: bytes.length }, () => []);
  pointers.forEach((p, pi) => {
    if (!p.enabled || pointerError(p)) return;
    for (let v = 0; v < count; v++) {
      const { start, end } = readAttrib(bytes, p, v);
      for (let b = Math.max(0, start); b < Math.min(bytes.length, end); b++) out[b].push({ pointer: pi, vertex: v });
    }
  });
  return out;
}

/** Строка кода вызова — для показа. */
export function pointerCode(p: Pointer): string {
  return `gl.vertexAttribPointer(${p.location}, ${p.size}, gl.${p.type}, ${p.normalized}, ${p.stride}, ${p.offset});`;
}

// ── Сценарии ──────────────────────────────────────────────────────────────────────────────────────────────────────

const POS: [number, number][] = [
  [-0.8, -0.7],
  [0.8, -0.7],
  [0, 0.8],
];
const RGB: [number, number, number][] = [
  [1, 0.25, 0.25],
  [0.25, 0.75, 0.25],
  [0.25, 0.5, 1],
];
const RGB_BYTES: [number, number, number, number][] = [
  [255, 64, 64, 255],
  [64, 191, 64, 255],
  [64, 128, 255, 255],
];

const ptr = (o: Partial<Pointer> & Pick<Pointer, 'name' | 'location'>): Pointer => ({
  enabled: true,
  size: 2,
  type: 'FLOAT',
  normalized: false,
  stride: 0,
  offset: 0,
  constant: [0, 0, 0, 1],
  ...o,
});

const interleaved: Field[] = [
  { name: 'позиция', type: 'FLOAT', count: 2 },
  { name: 'цвет', type: 'FLOAT', count: 3 },
];

export const PRESETS: Preset[] = [
  {
    id: 'positions',
    label: 'Только позиции',
    fields: [{ name: 'позиция', type: 'FLOAT', count: 2 }],
    vertices: POS.map((p) => [...p]),
    pointers: [
      ptr({ name: 'aPosition', location: 0 }),
      ptr({ name: 'aColor', location: 1, enabled: false, size: 4, constant: [1, 0.6, 0.2, 1] }),
    ],
    note: '3 вершины × 2 float × 4 байта = 24 байта. stride = 0 — «плотно»: шаг = 2 · 4 = 8 байт. Цвет — не массив, а постоянное значение vertexAttrib4f: одно на все вершины.',
  },
  {
    id: 'interleaved',
    label: 'Позиция + цвет вперемешку',
    fields: interleaved,
    vertices: POS.map((p, i) => [...p, ...RGB[i]]),
    pointers: [
      ptr({ name: 'aPosition', location: 0, stride: 20, offset: 0 }),
      ptr({ name: 'aColor', location: 1, size: 3, stride: 20, offset: 8 }),
    ],
    note: 'Вершина — 5 float = 20 байт: stride = 20 у обоих атрибутов. Цвет начинается после двух float позиции: offset = 2 · 4 = 8. Цвет между вершинами интерполируется.',
  },
  {
    id: 'bytes',
    label: 'Цвет в байтах (normalized)',
    fields: [
      { name: 'позиция', type: 'FLOAT', count: 2 },
      { name: 'цвет', type: 'UNSIGNED_BYTE', count: 4 },
    ],
    vertices: POS.map((p, i) => [...p, ...RGB_BYTES[i]]),
    pointers: [
      ptr({ name: 'aPosition', location: 0, stride: 12, offset: 0 }),
      ptr({ name: 'aColor', location: 1, size: 4, type: 'UNSIGNED_BYTE', normalized: true, stride: 12, offset: 8 }),
    ],
    note: 'Цвет — 4 байта вместо 16: 8 + 4 = 12 байт на вершину. normalized = true делит на 255: 255 → 1.0, 64 → 0.251. Сними галочку normalized — шейдер получит 255.0 и 64.0, всё станет белым.',
  },
  {
    id: 'bug-elements',
    label: '🐞 stride в элементах',
    fields: interleaved,
    vertices: POS.map((p, i) => [...p, ...RGB[i]]),
    pointers: [
      ptr({ name: 'aPosition', location: 0, stride: 5, offset: 0 }),
      ptr({ name: 'aColor', location: 1, size: 3, stride: 5, offset: 2 }),
    ],
    note: 'Частая ошибка: «5 чисел на вершину, цвет с 2-го числа» — но stride и offset в БАЙТАХ. 5 не делится на 4 (размер FLOAT) → INVALID_OPERATION, атрибут не настроен. Исправь на 20 и 8.',
  },
  {
    id: 'bug-zero',
    label: '🐞 забыли stride',
    fields: interleaved,
    vertices: POS.map((p, i) => [...p, ...RGB[i]]),
    pointers: [
      ptr({ name: 'aPosition', location: 0, stride: 0, offset: 0 }),
      ptr({ name: 'aColor', location: 1, size: 3, stride: 0, offset: 8 }),
    ],
    note: 'stride = 0 при перемежающихся данных: WebGL считает вершины плотными (позиция — шаг 8 байт) и читает цвет первой вершины как позицию второй. Ошибки нет — просто мусорная фигура.',
  },
];

export function presetBuffer(p: Preset) {
  return packVertices(p.fields, p.vertices);
}
