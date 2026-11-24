import { exercise, playground, quiz } from '../../src/data/types';

// Урок 39/14. Живого WebGPU в песочнице нет: задачи — чистые функции (env js) про то, что в WebGPU приходится считать
// руками (раскладка uniform-буфера, строки при чтении картинки, кэш конвейеров). Все числа раскладки сверены в Chrome
// (скрипт с navigator.gpu: размер привязки структуры = минимальный размер буфера, который принимает createBindGroup).

// ───────────────────────── песочница: треугольник на WebGL ─────────────────────────

export const triangleGlPlay = playground({
  id: 'webgl-webgpu-triangle-gl',
  title: 'Треугольник на WebGL: считай вызовы, потом сравни с WebGPU в уроке',
  env: 'webgl',
  size: [64, 64],
  pixelated: true,
  code: `const gl = canvas.getContext('webgl2');

// Шейдеры без буфера вершин: три точки зашиты в код, номер вершины — gl_VertexID.
const VS = \`#version 300 es
const vec2 P[3] = vec2[3](vec2(-0.5, -0.5), vec2(0.5, -0.5), vec2(0.0, 0.5));
void main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }\`;
const FS = \`#version 300 es
precision mediump float;
out vec4 color;
void main() { color = vec4(1.0, 0.5, 0.0, 1.0); }\`;

// 1. Настройка (один раз): шейдеры → программа.
const vs = gl.createShader(gl.VERTEX_SHADER);
gl.shaderSource(vs, VS);
gl.compileShader(vs);
const fs = gl.createShader(gl.FRAGMENT_SHADER);
gl.shaderSource(fs, FS);
gl.compileShader(fs);
const program = gl.createProgram();
gl.attachShader(program, vs);
gl.attachShader(program, fs);
gl.linkProgram(program);

// 2. Кадр: состояние → рисование. Каждая строка меняет ГЛОБАЛЬНОЕ состояние контекста.
function frame() {
  gl.viewport(0, 0, 64, 64);
  gl.clearColor(0, 0, 0.5, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
frame();
`,
});

// ───────────────────────── задача 1: строки при чтении картинки ─────────────────────────

export const readbackTask = exercise({
  id: 'webgpu-readback-layout',
  title: '🔧 Округление до 256: строки при чтении картинки с видеокарты',
  level: 'J',
  starter: `
// WebGPU копирует картинку в буфер СТРОКАМИ, и длина строки в байтах (bytesPerRow) обязана делиться на 256.
//
// alignUp(n, a)  — наименьшее число ≥ n, которое делится на a. alignUp(5, 4) → 8, alignUp(8, 4) → 8, alignUp(0, 4) → 0.
// readbackLayout(width, height, bytesPerPixel)
//     → { bytesPerRow, size }: bytesPerRow — длина строки в буфере (ширина в байтах, округлённая вверх до 256),
//       size — сколько байт выделить под весь буфер: bytesPerRow * height.
//       Пример: 100 × 3 пикселя по 4 байта → ширина 400 байт → bytesPerRow 512, size 1536.
// unpadRows(padded, width, height, bytesPerPixel)
//     → новый Uint8Array без «хвостов» строк: у каждой строки оставить первые width * bytesPerPixel байт.
//       padded — как вернула видеокарта (строки по bytesPerRow байт, bytesPerRow считать через readbackLayout).

function alignUp(n, a) {
  return n;
}

function readbackLayout(width, height, bytesPerPixel) {
  return { bytesPerRow: width * bytesPerPixel, size: width * bytesPerPixel * height };
}

function unpadRows(padded, width, height, bytesPerPixel) {
  return padded;
}
`,
  solution: `
function alignUp(n, a) {
  return Math.ceil(n / a) * a;
}

function readbackLayout(width, height, bytesPerPixel) {
  const bytesPerRow = alignUp(width * bytesPerPixel, 256);
  return { bytesPerRow, size: bytesPerRow * height };
}

function unpadRows(padded, width, height, bytesPerPixel) {
  const { bytesPerRow } = readbackLayout(width, height, bytesPerPixel);
  const rowBytes = width * bytesPerPixel;
  const out = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    out.set(padded.subarray(y * bytesPerRow, y * bytesPerRow + rowBytes), y * rowBytes);
  }
  return out;
}
`,
  tests: `
it('alignUp: округляет вверх до кратного, кратное не трогает', () => {
  expect(alignUp(5, 4)).toBe(8);
  expect(alignUp(8, 4)).toBe(8);
  expect(alignUp(0, 4)).toBe(0);
  expect(alignUp(1, 256)).toBe(256);
  expect(alignUp(256, 256)).toBe(256);
  expect(alignUp(257, 256)).toBe(512);
  expect(alignUp(12, 16)).toBe(16);
});

it('readbackLayout: 64 × 64 по 4 байта — ровно 256 на строку, без хвостов', () => {
  expect(readbackLayout(64, 64, 4)).toEqual({ bytesPerRow: 256, size: 16384 });
});

it('readbackLayout: 100 × 3 — строка 400 байт округляется до 512', () => {
  expect(readbackLayout(100, 3, 4)).toEqual({ bytesPerRow: 512, size: 1536 });
});

it('readbackLayout: 65 пикселей — 260 байт → 512; 1 пиксель → 256', () => {
  expect(readbackLayout(65, 2, 4)).toEqual({ bytesPerRow: 512, size: 1024 });
  expect(readbackLayout(1, 5, 4)).toEqual({ bytesPerRow: 256, size: 1280 });
});

it('readbackLayout: другой размер пикселя (1 байт на пиксель)', () => {
  expect(readbackLayout(300, 2, 1)).toEqual({ bytesPerRow: 512, size: 1024 });
});

it('unpadRows: убирает хвост каждой строки, порядок байт сохраняется', () => {
  // 3 × 2 пикселя по 1 байту: строка 3 байта, в буфере каждая строка занимает 256
  const padded = new Uint8Array(512).fill(99);
  padded.set([1, 2, 3], 0);
  padded.set([4, 5, 6], 256);
  expect(Array.from(unpadRows(padded, 3, 2, 1))).toEqual([1, 2, 3, 4, 5, 6]);
});

it('unpadRows: пиксели по 4 байта, ширина 2 — строка 8 байт', () => {
  const padded = new Uint8Array(768).fill(77);
  padded.set([10, 11, 12, 13, 20, 21, 22, 23], 0);
  padded.set([30, 31, 32, 33, 40, 41, 42, 43], 256);
  padded.set([50, 51, 52, 53, 60, 61, 62, 63], 512);
  const out = unpadRows(padded, 2, 3, 4);
  expect(out.length).toBe(24);
  expect(Array.from(out.slice(8, 16))).toEqual([30, 31, 32, 33, 40, 41, 42, 43]);
  expect(Array.from(out.slice(16))).toEqual([50, 51, 52, 53, 60, 61, 62, 63]);
});

it('unpadRows: ширина, где хвоста нет (64 пикселя), даёт копию без изменений', () => {
  const padded = new Uint8Array(256 * 2).map((_, i) => i % 251);
  const out = unpadRows(padded, 64, 2, 4);
  expect(Array.from(out)).toEqual(Array.from(padded));
  expect(out).not.toBe(padded);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем 256',
        text: 'Копия картинки в буфер — одна из операций видеокарты, и ей удобно, когда каждая строка начинается с адреса, кратного 256. Поэтому WebGPU требует, чтобы `bytesPerRow` делилось на 256 (когда строк больше одной). Ширина картинки в байтах — `width * bytesPerPixel`: для 100 пикселей по 4 байта это 400.',
      },
      {
        title: 'alignUp',
        text: '«Округлить вверх до кратного a»: делим на `a`, округляем вверх, умножаем обратно. 400 / 256 = 1,56 → 2 → 2 · 256 = 512.',
        code: `function alignUp(n, a) {\n  return Math.ceil(n / a) * a;\n}`,
      },
      {
        title: 'readbackLayout',
        text: 'Строка в буфере — `alignUp(width * bytesPerPixel, 256)` байт, весь буфер — столько строк, сколько высота картинки. 100 × 3: строка 512, буфер 1536 (из них полезных 1200).',
      },
      {
        title: 'unpadRows',
        text: 'Читаем по `bytesPerRow` байт на строку, а оставляем только первые `width * bytesPerPixel`. `subarray` не копирует байты, `out.set(...)` копирует в нужное место нового массива.',
        code: `out.set(padded.subarray(y * bytesPerRow, y * bytesPerRow + rowBytes), y * rowBytes);`,
      },
    ],
    mistakes: [
      'Использовать `width * bytesPerPixel` как `bytesPerRow` без округления: на ширине 64 всё работает (256 само делится), на ширине 100 WebGPU отвечает ошибкой проверки — «bytesPerRow (400) is not a multiple of 256».',
      'Брать `alignUp` через `%`: `n + (a - n % a)` для уже кратного `n` даёт `n + a`, а не `n`.',
      'Забыть, что в `unpadRows` шаг по входному массиву — `bytesPerRow`, а по выходному — `width * bytesPerPixel`.',
    ],
  },
  hints: [
    'alignUp: поделить на `a`, округлить вверх (`Math.ceil`), умножить на `a`.',
    'readbackLayout: сначала `alignUp(width * bytesPerPixel, 256)`, потом умножить на `height`.',
    'unpadRows: цикл по строкам; из padded брать отрезок `[y * bytesPerRow, y * bytesPerRow + rowBytes)`.',
  ],
});

// ───────────────────────── задача 2: раскладка структуры ─────────────────────────

export const layoutTask = exercise({
  id: 'webgpu-struct-layout',
  title: '🔧 Раскладка структуры в uniform-буфере (WGSL)',
  level: 'M',
  starter: `
// Структура WGSL в буфере: у каждого поля есть размер (size) и выравнивание (align) — адрес поля обязан делиться на align.
//   тип      size align
//   f32      4    4        (так же i32, u32)
//   vec2f    8    8
//   vec3f    12   16       ← занимает 12 байт, но начинается только с адреса, кратного 16
//   vec4f    16   16
//   mat2x2f  16   8
//   mat3x3f  48   16       (три столбца по 16 байт, в каждом 4 байта пустых)
//   mat4x4f  64   16
//
// layoutStruct(fields) — fields: [{ name, type }, ...] в порядке объявления.
// Вернуть { offsets, size }:
//   offsets — { имя: смещение в байтах };
//   size    — размер структуры: конец последнего поля, округлённый вверх до наибольшего align среди полей.
// Пример: [{ name: 'dir', type: 'vec3f' }, { name: 'time', type: 'f32' }]
//   dir на 0 (занимает 0..12), time на 12 (12 делится на 4) → конец 16 → size 16.

const TYPES = {
  f32: { size: 4, align: 4 },
  i32: { size: 4, align: 4 },
  u32: { size: 4, align: 4 },
  vec2f: { size: 8, align: 8 },
  vec3f: { size: 12, align: 16 },
  vec4f: { size: 16, align: 16 },
  mat2x2f: { size: 16, align: 8 },
  mat3x3f: { size: 48, align: 16 },
  mat4x4f: { size: 64, align: 16 },
};

function alignUp(n, a) {
  return Math.ceil(n / a) * a;
}

function layoutStruct(fields) {
  const offsets = {};
  let end = 0;
  for (const f of fields) {
    offsets[f.name] = end;
    end += TYPES[f.type].size;
  }
  return { offsets, size: end };
}
`,
  solution: `
const TYPES = {
  f32: { size: 4, align: 4 },
  i32: { size: 4, align: 4 },
  u32: { size: 4, align: 4 },
  vec2f: { size: 8, align: 8 },
  vec3f: { size: 12, align: 16 },
  vec4f: { size: 16, align: 16 },
  mat2x2f: { size: 16, align: 8 },
  mat3x3f: { size: 48, align: 16 },
  mat4x4f: { size: 64, align: 16 },
};

function alignUp(n, a) {
  return Math.ceil(n / a) * a;
}

function layoutStruct(fields) {
  const offsets = {};
  let end = 0;
  let structAlign = 1;
  for (const f of fields) {
    const { size, align } = TYPES[f.type];
    const offset = alignUp(end, align);
    offsets[f.name] = offset;
    end = offset + size;
    structAlign = Math.max(structAlign, align);
  }
  return { offsets, size: alignUp(end, structAlign) };
}
`,
  tests: `
const L = (...types) => layoutStruct(types.map((type, i) => ({ name: 'f' + i, type })));
const offs = (l) => Object.values(l.offsets);

it('одно поле f32: смещение 0, размер 4', () => {
  expect(L('f32')).toEqual({ offsets: { f0: 0 }, size: 4 });
});

it('vec3f один: размер округляется до 16 (12 → 16)', () => {
  expect(L('vec3f')).toEqual({ offsets: { f0: 0 }, size: 16 });
});

it('vec3f, f32: число влезает в «дырку» после вектора — смещение 12, размер 16', () => {
  const l = L('vec3f', 'f32');
  expect(offs(l)).toEqual([0, 12]);
  expect(l.size).toBe(16);
});

it('f32, vec3f: вектор отодвигается на 16 — размер 32', () => {
  const l = L('f32', 'vec3f');
  expect(offs(l)).toEqual([0, 16]);
  expect(l.size).toBe(32);
});

it('vec3f, vec3f: второй на 16, размер 32 (28 округляется)', () => {
  const l = L('vec3f', 'vec3f');
  expect(offs(l)).toEqual([0, 16]);
  expect(l.size).toBe(32);
});

it('vec2f, f32, vec2f: смещения 0, 8, 16, размер 24 (кратно 8, а не 16)', () => {
  const l = L('vec2f', 'f32', 'vec2f');
  expect(offs(l)).toEqual([0, 8, 16]);
  expect(l.size).toBe(24);
});

it('f32, vec2f: vec2f выравнивается по 8 — смещение 8, размер 16', () => {
  const l = L('f32', 'vec2f');
  expect(offs(l)).toEqual([0, 8]);
  expect(l.size).toBe(16);
});

it('f32, f32, f32: подряд 0, 4, 8; размер 12', () => {
  const l = L('f32', 'f32', 'f32');
  expect(offs(l)).toEqual([0, 4, 8]);
  expect(l.size).toBe(12);
});

it('vec3f, f32, vec3f: 0, 12, 16; размер 32', () => {
  const l = L('vec3f', 'f32', 'vec3f');
  expect(offs(l)).toEqual([0, 12, 16]);
  expect(l.size).toBe(32);
});

it('mat4x4f, vec3f, f32: 0, 64, 76; размер 80', () => {
  const l = L('mat4x4f', 'vec3f', 'f32');
  expect(offs(l)).toEqual([0, 64, 76]);
  expect(l.size).toBe(80);
});

it('mat4x4f, f32, vec3f: 0, 64, 80; размер 96', () => {
  const l = L('mat4x4f', 'f32', 'vec3f');
  expect(offs(l)).toEqual([0, 64, 80]);
  expect(l.size).toBe(96);
});

it('f32, mat3x3f: матрица на 16, размер 64', () => {
  const l = L('f32', 'mat3x3f');
  expect(offs(l)).toEqual([0, 16]);
  expect(l.size).toBe(64);
});

it('mat2x2f, f32: матрица выравнивается по 8, размер 24', () => {
  const l = L('mat2x2f', 'f32');
  expect(offs(l)).toEqual([0, 16]);
  expect(l.size).toBe(24);
});

it('u32, vec3f: 0, 16; размер 32', () => {
  const l = L('u32', 'vec3f');
  expect(offs(l)).toEqual([0, 16]);
  expect(l.size).toBe(32);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Правило',
        text: 'Идём по полям. Для каждого: смещение = конец предыдущего, **округлённый вверх до `align`** поля; новый конец = смещение + `size`. Размер структуры — последний конец, округлённый вверх до **наибольшего `align`** среди полей.',
      },
      {
        title: 'Пример по шагам',
        text: 'Поля `f32, vec3f`. Первое: смещение 0, конец 4. Второе (align 16): `alignUp(4, 16)` = 16 → смещение 16, конец 28. Наибольший align — 16 → `alignUp(28, 16)` = 32. Между полями 12 байт пустоты.',
        code: `const offset = alignUp(end, align);\noffsets[f.name] = offset;\nend = offset + size;`,
      },
      {
        title: 'Размер структуры',
        text: 'Для `vec2f, f32, vec2f` конец равен 20, наибольший align — 8, итого `alignUp(20, 8)` = 24 (а не 32). Поэтому нельзя просто «всегда до 16».',
        code: `structAlign = Math.max(structAlign, align);\n// ...\nreturn { offsets, size: alignUp(end, structAlign) };`,
      },
    ],
    mistakes: [
      'Считать `vec3f` размером 16 — это размер только в конце структуры; следом за `vec3f` число `f32` честно ложится на смещение 12.',
      'Округлять итоговый размер всегда до 16 вместо наибольшего align: `vec2f, f32, vec2f` даёт 24, а не 32.',
      'Забыть про начальное значение `structAlign`: структура из одних `f32` должна дать размер, кратный 4 (12), а не 0.',
    ],
  },
  hints: [
    'Для каждого поля: `offset = alignUp(end, align)`, потом `end = offset + size`.',
    'Размер структуры считать после цикла: `alignUp(end, наибольший align)`.',
    'Проверь на бумаге `f32, vec3f` (ответ 16 и 32) и `vec3f, f32` (12 и 16).',
  ],
});

// ───────────────────────── задача 3: упаковка значений в буфер ─────────────────────────

const LAYOUT_CODE = `
const TYPES = {
  f32: { size: 4, align: 4 },
  i32: { size: 4, align: 4 },
  u32: { size: 4, align: 4 },
  vec2f: { size: 8, align: 8 },
  vec3f: { size: 12, align: 16 },
  vec4f: { size: 16, align: 16 },
  mat2x2f: { size: 16, align: 8 },
  mat3x3f: { size: 48, align: 16 },
  mat4x4f: { size: 64, align: 16 },
};

function alignUp(n, a) {
  return Math.ceil(n / a) * a;
}

function layoutStruct(fields) {
  const offsets = {};
  let end = 0;
  let structAlign = 1;
  for (const f of fields) {
    const { size, align } = TYPES[f.type];
    const offset = alignUp(end, align);
    offsets[f.name] = offset;
    end = offset + size;
    structAlign = Math.max(structAlign, align);
  }
  return { offsets, size: alignUp(end, structAlign) };
}
`;

export const packTask = exercise({
  id: 'webgpu-pack-uniforms',
  title: '🔧 Упаковать значения в буфер по раскладке',
  level: 'M',
  starter: `${LAYOUT_CODE}
// packUniforms(fields, values) → ArrayBuffer нужного размера (layoutStruct уже написан выше).
//   fields — [{ name, type }], values — { имя: значение }:
//     f32 / i32 / u32 — число;
//     vec2f / vec3f / vec4f — массив из 2 / 3 / 4 чисел;
//     mat2x2f / mat3x3f / mat4x4f — плоский массив по столбцам: 4 / 9 / 16 чисел.
//   Числа пишем в «little-endian» (младший байт первым) — так принято в WebGPU: DataView.setFloat32(offset, v, true).
//   Столбцы матриц лежат не вплотную: у mat3x3f столбец занимает 16 байт (3 числа + 4 байта пустых), у mat2x2f — 8 байт,
//   у mat4x4f — 16 байт (вплотную). Незаполненные байты остаются нулями.

function packUniforms(fields, values) {
  const { offsets, size } = layoutStruct(fields);
  const buffer = new ArrayBuffer(size);
  const view = new DataView(buffer);
  return buffer;
}
`,
  solution: `${LAYOUT_CODE}
const COLUMNS = { mat2x2f: [2, 8], mat3x3f: [3, 16], mat4x4f: [4, 16] }; // [число столбцов, шаг столбца в байтах]

function packUniforms(fields, values) {
  const { offsets, size } = layoutStruct(fields);
  const buffer = new ArrayBuffer(size);
  const view = new DataView(buffer);
  for (const f of fields) {
    const base = offsets[f.name];
    const v = values[f.name];
    if (f.type === 'f32') view.setFloat32(base, v, true);
    else if (f.type === 'i32') view.setInt32(base, v, true);
    else if (f.type === 'u32') view.setUint32(base, v, true);
    else if (f.type in COLUMNS) {
      const [columns, stride] = COLUMNS[f.type];
      for (let c = 0; c < columns; c++) {
        for (let r = 0; r < columns; r++) view.setFloat32(base + c * stride + r * 4, v[c * columns + r], true);
      }
    } else {
      v.forEach((x, i) => view.setFloat32(base + i * 4, x, true));
    }
  }
  return buffer;
}
`,
  tests: `
const F = (buf) => Array.from(new Float32Array(buf));

it('f32: число в начале буфера, размер 4', () => {
  const buf = packUniforms([{ name: 't', type: 'f32' }], { t: 2.5 });
  expect(buf.byteLength).toBe(4);
  expect(F(buf)).toEqual([2.5]);
});

it('vec3f + f32: время сразу за вектором (смещение 12), буфер 16 байт', () => {
  const buf = packUniforms([{ name: 'dir', type: 'vec3f' }, { name: 'time', type: 'f32' }], { dir: [1, 2, 3], time: 4 });
  expect(F(buf)).toEqual([1, 2, 3, 4]);
});

it('f32 + vec3f: вектор с 16, между ними пустота, буфер 32 байта', () => {
  const buf = packUniforms([{ name: 'time', type: 'f32' }, { name: 'dir', type: 'vec3f' }], { time: 9, dir: [1, 2, 3] });
  expect(buf.byteLength).toBe(32);
  expect(F(buf)).toEqual([9, 0, 0, 0, 1, 2, 3, 0]);
});

it('два vec3f: второй на смещении 16', () => {
  const buf = packUniforms([{ name: 'a', type: 'vec3f' }, { name: 'b', type: 'vec3f' }], { a: [1, 2, 3], b: [4, 5, 6] });
  expect(F(buf)).toEqual([1, 2, 3, 0, 4, 5, 6, 0]);
});

it('vec2f, f32, vec2f: 0, 8, 16', () => {
  const fields = [{ name: 'a', type: 'vec2f' }, { name: 'b', type: 'f32' }, { name: 'c', type: 'vec2f' }];
  const buf = packUniforms(fields, { a: [1, 2], b: 3, c: [4, 5] });
  expect(buf.byteLength).toBe(24);
  expect(F(buf)).toEqual([1, 2, 3, 0, 4, 5]);
});

it('mat4x4f: 16 чисел вплотную, в порядке столбцов', () => {
  const m = Array.from({ length: 16 }, (_, i) => i + 1);
  const buf = packUniforms([{ name: 'm', type: 'mat4x4f' }], { m });
  expect(F(buf)).toEqual(m);
});

it('mat3x3f: у каждого столбца 4 байта пустых (3 числа + 1 пропуск)', () => {
  const buf = packUniforms([{ name: 'm', type: 'mat3x3f' }], { m: [1, 2, 3, 4, 5, 6, 7, 8, 9] });
  expect(buf.byteLength).toBe(48);
  expect(F(buf)).toEqual([1, 2, 3, 0, 4, 5, 6, 0, 7, 8, 9, 0]);
});

it('mat2x2f: столбцы по 8 байт', () => {
  const buf = packUniforms([{ name: 'm', type: 'mat2x2f' }, { name: 'k', type: 'f32' }], { m: [1, 2, 3, 4], k: 5 });
  expect(buf.byteLength).toBe(24);
  expect(F(buf)).toEqual([1, 2, 3, 4, 5, 0]);
});

it('mat4x4f, vec3f, f32: итоговый размер 80, значения на своих местах', () => {
  const m = Array.from({ length: 16 }, (_, i) => i);
  const buf = packUniforms(
    [{ name: 'mvp', type: 'mat4x4f' }, { name: 'color', type: 'vec3f' }, { name: 'time', type: 'f32' }],
    { mvp: m, color: [0.5, 0.25, 0.125], time: 7 },
  );
  expect(buf.byteLength).toBe(80);
  const f = F(buf);
  expect(f.slice(0, 16)).toEqual(m);
  expect(f.slice(16, 20)).toEqual([0.5, 0.25, 0.125, 7]);
});

it('u32 и i32 пишутся целыми, а не числами с плавающей точкой', () => {
  const buf = packUniforms([{ name: 'n', type: 'u32' }, { name: 'k', type: 'i32' }], { n: 3000000000, k: -5 });
  expect(new Uint32Array(buf)[0]).toBe(3000000000);
  expect(new Int32Array(buf)[1]).toBe(-5);
});

it('порядок байт — little-endian: 1.0 = 00 00 80 3F', () => {
  const buf = packUniforms([{ name: 't', type: 'f32' }], { t: 1 });
  expect(Array.from(new Uint8Array(buf))).toEqual([0, 0, 0x80, 0x3f]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что дано',
        text: '`layoutStruct` из прошлой задачи уже готов: он говорит, где лежит каждое поле и сколько байт всего. Остаётся записать значения. Для этого — `DataView`: он пишет число по любому байтовому адресу и в нужном порядке байт.',
        code: `const { offsets, size } = layoutStruct(fields);\nconst view = new DataView(new ArrayBuffer(size));`,
      },
      {
        title: 'Скаляры и векторы',
        text: '`f32` — `view.setFloat32(offset, v, true)` (третий аргумент `true` — little-endian). У вектора числа лежат подряд: `offset + i * 4`. Для `u32` и `i32` — `setUint32` и `setInt32`: целое не равно тому же числу как float.',
      },
      {
        title: 'Матрицы',
        text: 'Матрицу в WGSL хранят по столбцам. У `mat4x4f` четыре столбца по 16 байт — вплотную. У `mat3x3f` столбец из трёх чисел занимает **16** байт (четвёртое число пропускаем), у `mat2x2f` столбец — 8 байт. Элемент строки `r` столбца `c` в плоском массиве — `v[c * n + r]`, в буфере — `base + c * stride + r * 4`.',
        code: `const [columns, stride] = COLUMNS[f.type]; // mat3x3f: [3, 16]\nview.setFloat32(base + c * stride + r * 4, v[c * columns + r], true);`,
      },
    ],
    mistakes: [
      'Писать матрицу 3×3 девятью числами подряд: у неё три столбца по 16 байт, и шейдер прочитает всё, кроме первого столбца, со сдвигом.',
      'Забыть `true` (little-endian): число 1.0 запишется как `3F 80 00 00`, и шейдер увидит мусор.',
      'Писать `u32` через `setFloat32`: 3 000 000 000 станет совсем другими байтами.',
    ],
  },
  hints: [
    'Для каждого поля возьми `base = offsets[f.name]` и пиши по типу: скаляр, вектор (в цикле), матрица (два цикла).',
    'Матрица: столбцов `n` (2, 3 или 4), шаг столбца в байтах — 8 / 16 / 16.',
    'Все `setFloat32` — с третьим аргументом `true`.',
  ],
});

// ───────────────────────── задача 4: 🐞 сдвиг в буфере ─────────────────────────

export const sceneBug = exercise({
  id: 'webgpu-scene-bug',
  title: '🐞 Свет «уехал»: упаковка uniform-структуры',
  level: 'M',
  kind: 'bug',
  starter: `
// Шейдер ждёт такую структуру (WGSL):
//   struct Scene {
//     cameraPos: vec3f,
//     lightPos: vec3f,
//     lightColor: vec3f,
//     time: f32,
//   }
// Программист собрал данные «по порядку, вплотную», как делают для буфера вершин:
// камера видит свет не там, цвет света смещён, а WebGPU ещё и ругается на размер привязки.
// Найди причину и поправь: packScene(cameraPos, lightPos, lightColor, time) → ArrayBuffer.
// Подсказка по раскладке: у vec3f размер 12, а выравнивание 16.

function packScene(cameraPos, lightPos, lightColor, time) {
  return new Float32Array([...cameraPos, ...lightPos, ...lightColor, time]).buffer;
}
`,
  solution: `
// Раскладка: cameraPos 0, lightPos 16, lightColor 32, time 44, размер 48.
function packScene(cameraPos, lightPos, lightColor, time) {
  const f = new Float32Array(12);
  f.set(cameraPos, 0);
  f.set(lightPos, 4);
  f.set(lightColor, 8);
  f[11] = time;
  return f.buffer;
}
`,
  tests: `
it('размер буфера — 48 байт (минимальный размер привязки этой структуры)', () => {
  expect(packScene([1, 2, 3], [4, 5, 6], [7, 8, 9], 10).byteLength).toBe(48);
});

it('камера в начале буфера', () => {
  const f = new Float32Array(packScene([1, 2, 3], [4, 5, 6], [7, 8, 9], 10));
  expect(Array.from(f.slice(0, 3))).toEqual([1, 2, 3]);
});

it('позиция света — со смещения 16 (4-й float)', () => {
  const f = new Float32Array(packScene([1, 2, 3], [4, 5, 6], [7, 8, 9], 10));
  expect(Array.from(f.slice(4, 7))).toEqual([4, 5, 6]);
});

it('цвет света — со смещения 32 (8-й float)', () => {
  const f = new Float32Array(packScene([1, 2, 3], [4, 5, 6], [7, 8, 9], 10));
  expect(Array.from(f.slice(8, 11))).toEqual([7, 8, 9]);
});

it('время — сразу за цветом, смещение 44 (12-й float)', () => {
  const f = new Float32Array(packScene([1, 2, 3], [4, 5, 6], [7, 8, 9], 10));
  expect(f[11]).toBe(10);
});

it('пропуски между векторами — нули', () => {
  const f = new Float32Array(packScene([1, 2, 3], [4, 5, 6], [7, 8, 9], 10));
  expect([f[3], f[7]]).toEqual([0, 0]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что видит шейдер',
        text: 'Шейдер не знает, как вы упаковали данные: он читает по смещениям из раскладки. `lightPos` для него лежит на байте 16 — то есть числа №4, 5, 6 (нумерация с нуля; 16 байт = 4 числа по 4 байта). А в буфере программиста на этих местах лежат `lightPos.y`, `lightPos.z` и `lightColor.x`: свет оказывается не там, цвет сдвинут ещё сильнее.',
      },
      {
        title: 'Считаем раскладку',
        text: '`cameraPos` — 0..12; `lightPos` (align 16) → 16..28; `lightColor` → 32..44; `time` (align 4) сразу за ним на 44; конец 48, итого 48 байт. Вплотную получилось бы 10 float = 40 байт: и сдвиг, и размер привязки меньше минимума.',
        code: `// байты:  0   12 16  28 32  44 48\n//         [cam ] .. [light] .. [color] [t]`,
      },
      {
        title: 'Поправка',
        text: 'Массив из 12 `float` (48 байт) и запись каждого значения по своему смещению в float: 0, 4, 8, 11.',
        code: `const f = new Float32Array(12);\nf.set(cameraPos, 0);\nf.set(lightPos, 4);\nf.set(lightColor, 8);\nf[11] = time;`,
      },
    ],
    mistakes: [
      'Считать, что три числа вектора «занимают место трёх»: в буфере `vec3f` резервирует 16 байт, и следующее поле, которому нужно выравнивание 16, начнётся только после этого.',
      'Лечить сдвиг добавлением нулей наугад (`0, cameraPos, 0, …`) вместо того, чтобы посчитать смещения по правилу.',
      'Поправить только `lightPos` и забыть `lightColor`: цвет окажется на смещении 24 вместо 32.',
    ],
  },
  hints: [
    'Размер правильного буфера — 48 байт (12 чисел типа float), а не 10 чисел.',
    'Смещения полей в float: камера 0, свет 4, цвет 8, время 11 — вектор занимает 3 из 4 ячеек.',
    'Создай `new Float32Array(12)` и пиши в него через `.set(вектор, индекс)`.',
  ],
});

// ───────────────────────── задача 5: кэш конвейеров ─────────────────────────

export const pipelineCacheTask = exercise({
  id: 'webgpu-pipeline-cache',
  title: '🔧 Кэш конвейеров: один и тот же набор настроек — один конвейер',
  level: 'S',
  starter: `
// В WebGPU конвейер (pipeline) создают заранее и дорого: шейдеры, формат вершин, смешивание, глубина — всё в одном
// объекте. Менять его нельзя, зато можно вместо ста одинаковых хранить один. Так делает и Three.js (поле caches в Pipelines).
//
// createPipelineCache(create) — create(desc) создаёт конвейер (в тестах — любая функция).
//   cache.get(desc)  — вернуть конвейер для описания desc; если описание уже встречалось — тот же самый объект,
//                      create не вызывать. Описание — обычный объект (вложенные объекты, массивы, числа, строки,
//                      булевы значения). Ключ описания не должен зависеть от порядка ключей объекта:
//                      { a: 1, b: 2 } и { b: 2, a: 1 } — одно и то же. Порядок элементов массива важен
//                      ([1, 2] ≠ [2, 1]). Ключ со значением undefined — как отсутствующий ключ.
//   cache.stats()    — { created: сколько раз вызвали create, hits: сколько раз get вернул готовый, size: сколько в кэше }.
//   cache.clear()    — забыть всё (size → 0); created и hits остаются накопленными.

function createPipelineCache(create) {
  return {
    get(desc) {
      return create(desc);
    },
    stats() {
      return { created: 0, hits: 0, size: 0 };
    },
    clear() {},
  };
}
`,
  solution: `
function stableKey(v) {
  if (Array.isArray(v)) return '[' + v.map(stableKey).join(',') + ']';
  if (v && typeof v === 'object') {
    const keys = Object.keys(v).filter((k) => v[k] !== undefined).sort();
    return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableKey(v[k])).join(',') + '}';
  }
  return JSON.stringify(v);
}

function createPipelineCache(create) {
  const map = new Map();
  let created = 0;
  let hits = 0;
  return {
    get(desc) {
      const key = stableKey(desc);
      if (map.has(key)) {
        hits++;
        return map.get(key);
      }
      created++;
      const pipeline = create(desc);
      map.set(key, pipeline);
      return pipeline;
    },
    stats() {
      return { created, hits, size: map.size };
    },
    clear() {
      map.clear();
    },
  };
}
`,
  tests: `
const make = () => {
  let n = 0;
  const calls = [];
  const cache = createPipelineCache((desc) => {
    calls.push(desc);
    return { id: ++n };
  });
  return { cache, calls };
};

it('первое обращение создаёт конвейер, повторное с тем же описанием возвращает тот же объект', () => {
  const { cache, calls } = make();
  const a = cache.get({ shader: 'basic', blend: false });
  const b = cache.get({ shader: 'basic', blend: false });
  expect(a).toBe(b);
  expect(calls.length).toBe(1);
  expect(cache.stats()).toEqual({ created: 1, hits: 1, size: 1 });
});

it('разное описание — разные конвейеры', () => {
  const { cache } = make();
  const a = cache.get({ shader: 'basic', blend: false });
  const b = cache.get({ shader: 'basic', blend: true });
  expect(a).not.toBe(b);
  expect(cache.stats()).toEqual({ created: 2, hits: 0, size: 2 });
});

it('порядок ключей объекта не важен, в том числе во вложенных объектах', () => {
  const { cache, calls } = make();
  const a = cache.get({ a: 1, b: { x: 1, y: 2 } });
  const b = cache.get({ b: { y: 2, x: 1 }, a: 1 });
  expect(a).toBe(b);
  expect(calls.length).toBe(1);
});

it('порядок элементов массива важен', () => {
  const { cache } = make();
  const a = cache.get({ attrs: ['position', 'uv'] });
  const b = cache.get({ attrs: ['uv', 'position'] });
  expect(a).not.toBe(b);
});

it('ключ со значением undefined — то же, что отсутствующий ключ', () => {
  const { cache } = make();
  const a = cache.get({ shader: 'basic' });
  const b = cache.get({ shader: 'basic', depth: undefined });
  expect(a).toBe(b);
});

it('число 1 и строка "1" — разные описания; null и 0 тоже', () => {
  const { cache } = make();
  const a = cache.get({ v: 1 });
  const b = cache.get({ v: '1' });
  const c = cache.get({ v: null });
  const d = cache.get({ v: 0 });
  expect(new Set([a, b, c, d]).size).toBe(4);
});

it('имя ключа с двоеточием и запятой не склеивается с соседними ключами', () => {
  const { cache } = make();
  const a = cache.get({ 'a:1,b': 2 });
  const b = cache.get({ a: 1, b: 2 });
  expect(a).not.toBe(b);
});

it('create получает исходное описание', () => {
  const { cache, calls } = make();
  const desc = { shader: 'basic', targets: [{ format: 'bgra8unorm' }] };
  cache.get(desc);
  expect(calls[0]).toBe(desc);
});

it('clear забывает всё: следующий get создаёт заново, счётчики накапливаются', () => {
  const { cache } = make();
  const a = cache.get({ k: 1 });
  cache.get({ k: 1 });
  cache.clear();
  expect(cache.stats().size).toBe(0);
  const b = cache.get({ k: 1 });
  expect(b).not.toBe(a);
  expect(cache.stats()).toEqual({ created: 2, hits: 1, size: 1 });
});

it('кадр из 1000 объектов с тремя разными настройками создаёт 3 конвейера', () => {
  const { cache } = make();
  const kinds = [{ shader: 'lit' }, { shader: 'lit', blend: true }, { shader: 'unlit' }];
  for (let i = 0; i < 1000; i++) cache.get({ ...kinds[i % 3] });
  expect(cache.stats()).toEqual({ created: 3, hits: 997, size: 3 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем кэш',
        text: 'Конвейер в WebGPU создаётся один раз и потом только используется: `pass.setPipeline(p)`. Создание дорогое (шейдеры компилируются, состояние проверяется). Если у тысячи объектов настройки одинаковы, конвейер должен быть один. Кэш — это `Map`: ключ описания → готовый объект.',
      },
      {
        title: 'Ключ описания',
        text: 'Описание — объект, а `Map` сравнивает ключи по ссылке: два одинаковых по содержанию объекта — два разных ключа. Нужна строка. `JSON.stringify` не годится: `{a:1,b:2}` и `{b:2,a:1}` дают разные строки. Делаем «стабильную» строку: у объектов сортируем ключи, у массивов оставляем порядок, `undefined`-ключи пропускаем.',
        code: `const keys = Object.keys(v).filter((k) => v[k] !== undefined).sort();\nreturn '{' + keys.map((k) => JSON.stringify(k) + ':' + stableKey(v[k])).join(',') + '}';`,
      },
      {
        title: 'get и счётчики',
        text: 'Вычислили ключ → если он в `Map`, прибавляем `hits` и возвращаем найденное; иначе прибавляем `created`, зовём `create(desc)`, кладём результат в `Map`. `clear` очищает только `Map`.',
      },
    ],
    mistakes: [
      'Использовать сам объект как ключ `Map`: каждый новый литерал `{...}` будет промахом, кэш не работает, а конвейеров создаётся столько же, сколько вызовов.',
      '`JSON.stringify(desc)` как ключ: при другом порядке ключей — тот же конвейер создаётся второй раз; а ещё `{ k: undefined }` и `{}` дают разные строки.',
      'Сортировать и массивы тоже: `[position, uv]` и `[uv, position]` — разные раскладки вершин, это должны быть разные конвейеры.',
    ],
  },
  hints: [
    'Нужна функция, превращающая описание в строку: у объектов — ключи по алфавиту, у массивов — как есть, рекурсивно.',
    'Хранить в `Map`: ключ-строка → конвейер; `hits` и `created` — обычные счётчики.',
    '`undefined`-значения отфильтровать до сортировки ключей: `Object.keys(v).filter((k) => v[k] !== undefined)`.',
  ],
});

// ───────────────────────── квизы ─────────────────────────

export const submitQuiz = quiz({
  id: 'webgpu-submit-quiz',
  level: 'M',
  question: 'Что происходит на видеокарте, когда выполняется строка `pass.draw(3)` в коде WebGPU?',
  code: `const encoder = device.createCommandEncoder();
const pass = encoder.beginRenderPass({ colorAttachments: [/* … */] });
pass.setPipeline(pipeline);
pass.draw(3);        // ← здесь?
pass.end();
device.queue.submit([encoder.finish()]);`,
  options: [
    { text: 'Ничего: команда записана в командный буфер; видеокарта начнёт работу после `queue.submit`', correct: true, explain: 'Кодировщик (encoder) только записывает команды. `finish()` превращает запись в готовый командный буфер, а `submit` отдаёт его очереди. Поэтому ошибка «No pipeline set» видна не на `draw`, а при `finish()` / `submit`.' },
    { text: 'Видеокарта сразу рисует треугольник, как `gl.drawArrays` в WebGL', explain: 'В WebGL вызов тоже уходит в очередь, но порядок другой: там нет этапа «записали пачку → отправили». В WebGPU граница явная — `submit`.' },
    { text: 'Браузер ждёт готовности видеокарты и блокирует JavaScript до конца рисования', explain: 'Ни `draw`, ни `submit` не блокируют JavaScript. Блокирующими бывают только чтения результата (в WebGPU — асинхронные, `mapAsync`).' },
    { text: 'Создаётся новый конвейер для этого вызова', explain: 'Конвейер создаётся отдельно (`createRenderPipeline`) и заранее. `draw` лишь использует выбранный `setPipeline`.' },
  ],
});

export const layoutQuiz = quiz({
  id: 'webgpu-layout-quiz',
  level: 'M',
  question: 'Структура в uniform-буфере: сколько байт она займёт?',
  code: `struct Light {
  position: vec3f,
  intensity: f32,
  color: vec3f,
}`,
  options: [
    { text: '32', correct: true, explain: '`position` 0..12, `intensity` встаёт на 12 (кратно 4), `color` (align 16) начинается с 16 и кончается на 28; 28 округляется до кратного 16 — 32.' },
    { text: '28', explain: 'Это конец последнего поля, но размер структуры округляется вверх до наибольшего выравнивания (16).' },
    { text: '40', explain: 'Так выйдет, если считать каждый `vec3f` как 16 байт и ещё добавить `f32` отдельно — число влезает в «дырку» после первого вектора.' },
    { text: '36', explain: '36 = 12 + 4 + 12 + 8 непонятно откуда; раскладку надо считать по смещениям, а не складывать размеры.' },
  ],
});

export const chooseQuiz = quiz({
  id: 'webgpu-choose-quiz',
  level: 'M',
  question: 'В каких случаях переезд с WebGL на WebGPU реально даёт выигрыш? (несколько ответов)',
  options: [
    { text: 'Сто тысяч частиц, которые обновляются на видеокарте compute-шейдером', correct: true, explain: 'Расчёты без рисования — то, чего в WebGL нет (приходилось рисовать в текстуру).' },
    { text: 'Тысячи объектов с разными настройками, где процессор не успевает отправлять команды (замер показал)', correct: true, explain: 'Заранее собранные конвейеры, группы привязок и командные буферы снижают нагрузку на процессор. Но выводить это надо замером, а не предположением.' },
    { text: 'Лендинг с одной моделью и тремя материалами', explain: 'Узкое место там не процессор; зато поддержка и риск откатов дороже. WebGL 2 работает везде.' },
    { text: 'Нужно, чтобы шейдеры стали короче', explain: 'WGSL не короче GLSL; код шейдеров придётся переписывать (или взять TSL).' },
  ],
});
