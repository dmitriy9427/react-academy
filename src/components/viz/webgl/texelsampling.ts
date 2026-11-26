// Модель для TexelSamplingViz (урок 39/06): как texture() берёт цвет в точке (u, v).
// Часть 1 — картинка 2×2 (красный, зелёный внизу; синий, жёлтый наверху), фильтр NEAREST / LINEAR и режимы wrap
// по осям S и T. Правило — как в спецификации OpenGL ES 3.0 (раздел 3.8.10): точка переводится в «координаты
// текселей» u' = u · N, выбираются целые номера текселей, и wrap применяется к ЦЕЛЫМ номерам.
// Часть 2 — шахматка 16×16 в области 4×4 пикселя и её mip-уровни.
// Числа сверены с WebGL2 в Chrome (texelsampling.test.ts выполняет те же выборки и сравнивает пиксели).

export type Rgba = [number, number, number, number];
export type Filter = 'NEAREST' | 'LINEAR';
export type Wrap = 'REPEAT' | 'MIRRORED_REPEAT' | 'CLAMP_TO_EDGE';
export const FILTERS: Filter[] = ['NEAREST', 'LINEAR'];
export const WRAPS: Wrap[] = ['REPEAT', 'MIRRORED_REPEAT', 'CLAMP_TO_EDGE'];

/** Картинка 2×2: строка 0 — низ (v от 0 до 0.5). */
export const TEX_N = 2;
export const TEXELS: Rgba[][] = [
  [
    [255, 0, 0, 255],
    [0, 255, 0, 255],
  ],
  [
    [0, 0, 255, 255],
    [255, 255, 0, 255],
  ],
];
export const TEXEL_NAMES = [
  ['красный', 'зелёный'],
  ['синий', 'жёлтый'],
];
export const TEX_BYTES = TEXELS.flat().flat();

/** Номер текселя после wrap (спецификация: wrap делается над целыми номерами). */
export function wrapIndex(i: number, n: number, mode: Wrap): number {
  const mod = (a: number, b: number) => ((a % b) + b) % b;
  switch (mode) {
    case 'REPEAT':
      return mod(i, n);
    case 'CLAMP_TO_EDGE':
      return Math.min(n - 1, Math.max(0, i));
    case 'MIRRORED_REPEAT': {
      const a = mod(i, 2 * n) - n;
      return n - 1 - (a >= 0 ? a : -(1 + a));
    }
  }
}

export interface Corner {
  /** «Виртуальный» номер текселя — как будто картинка продолжается бесконечно. */
  vi: number;
  vj: number;
  /** Настоящий номер после wrap. */
  i: number;
  j: number;
  weight: number;
  color: Rgba;
}

export interface Sample {
  filter: Filter;
  /** Координаты в текселях: u' = u · N. */
  us: number;
  vs: number;
  /** Для LINEAR: доли α (по u) и β (по v); для NEAREST — 0. */
  alpha: number;
  beta: number;
  /** NEAREST — один угол с весом 1, LINEAR — четыре: (i0,j0), (i1,j0), (i0,j1), (i1,j1). */
  corners: Corner[];
  /** Точный цвет (дробный) и округлённый до байта — так его вернёт видеокарта (±1). */
  exact: [number, number, number, number];
  color: Rgba;
}

function mixCorners(corners: Corner[]): { exact: Sample['exact']; color: Rgba } {
  const exact: Sample['exact'] = [0, 0, 0, 0];
  for (const c of corners) for (let k = 0; k < 4; k++) exact[k] += c.weight * c.color[k];
  return { exact, color: exact.map((x) => Math.round(x)) as Rgba };
}

/** Как texture() читает картинку размера n×n (texels[строка][столбец]) в точке (u, v). */
export function sampleGrid(texels: Rgba[][], n: number, u: number, v: number, filter: Filter, wrapS: Wrap, wrapT: Wrap): Sample {
  const us = u * n;
  const vs = v * n;
  const corner = (vi: number, vj: number, weight: number): Corner => {
    const i = wrapIndex(vi, n, wrapS);
    const j = wrapIndex(vj, n, wrapT);
    return { vi, vj, i, j, weight, color: texels[j][i] };
  };
  if (filter === 'NEAREST') {
    const corners = [corner(Math.floor(us), Math.floor(vs), 1)];
    return { filter, us, vs, alpha: 0, beta: 0, corners, ...mixCorners(corners) };
  }
  const i0 = Math.floor(us - 0.5);
  const j0 = Math.floor(vs - 0.5);
  const alpha = us - 0.5 - i0;
  const beta = vs - 0.5 - j0;
  const corners = [
    corner(i0, j0, (1 - alpha) * (1 - beta)),
    corner(i0 + 1, j0, alpha * (1 - beta)),
    corner(i0, j0 + 1, (1 - alpha) * beta),
    corner(i0 + 1, j0 + 1, alpha * beta),
  ];
  return { filter, us, vs, alpha, beta, corners, ...mixCorners(corners) };
}

export const sample2x2 = (u: number, v: number, filter: Filter, wrapS: Wrap, wrapT: Wrap) =>
  sampleGrid(TEXELS, TEX_N, u, v, filter, wrapS, wrapT);

/** Область на схеме: u и v от −1 до 2 (сама картинка — квадрат 0…1 в середине). */
export const VIEW_LO = -1;
export const VIEW_HI = 2;
/** Холст настоящего WebGL: 128 пикселей на единицу u, 64 на тексель. Точка ставится с шагом 1/256. */
export const VIEW_PX = 384;
export const SNAP = 256;
export const snap = (x: number) => Math.round(x * SNAP) / SNAP;

export interface Setup {
  u: number;
  v: number;
  filter: Filter;
  wrapS: Wrap;
  wrapT: Wrap;
}

export const PRESETS: { id: string; label: string; note: string; setup: Setup }[] = [
  {
    id: 'center',
    label: 'Центр, LINEAR',
    note: 'Точка (0.5, 0.5) — ровно между четырьмя центрами: все веса по ¼, цвет (127.5, 127.5, 63.75) → (128, 128, 64).',
    setup: { u: 0.5, v: 0.5, filter: 'LINEAR', wrapS: 'REPEAT', wrapT: 'REPEAT' },
  },
  {
    id: 'clamp',
    label: 'Край x = 0, CLAMP',
    note: 'Пиксель x = 0 холста 64: u = 1/128 — левее центра красного. Левого соседа нет, CLAMP_TO_EDGE берёт красный ещё раз → (251, 0, 4).',
    setup: { u: 1 / 128, v: 33 / 128, filter: 'LINEAR', wrapS: 'CLAMP_TO_EDGE', wrapT: 'CLAMP_TO_EDGE' },
  },
  {
    id: 'seam',
    label: 'Край x = 0, REPEAT — шов',
    note: 'Та же точка, но REPEAT: левый сосед — тексель −1, после wrap это тексель 1 (зелёный) с другого края → (131, 124, 2): шов.',
    setup: { u: 1 / 128, v: 33 / 128, filter: 'LINEAR', wrapS: 'REPEAT', wrapT: 'REPEAT' },
  },
  {
    id: 'mirror',
    label: 'За краем, MIRRORED',
    note: 'u = 1.3: виртуальный тексель 2. MIRRORED_REPEAT отражает: 2 → 1 (зелёный), 3 → 0. Картинка идёт обратно.',
    setup: { u: 1.3, v: 0.2, filter: 'NEAREST', wrapS: 'MIRRORED_REPEAT', wrapT: 'MIRRORED_REPEAT' },
  },
];

// ——— Часть 2: шахматка 16×16 в области 4×4 пикселя ———

export const CHECKER = 16;
export const MIP_PIXELS = 4;
export const MIP_LEVELS = Math.floor(Math.log2(CHECKER)) + 1; // 5: 16, 8, 4, 2, 1

/** Уровень 0 — шахматка (тексель (0,0) чёрный), каждый следующий — среднее блока 2×2 предыдущего, с округлением до байта. */
export const MIP_CHAIN: Rgba[][][] = (() => {
  const g = (x: number): Rgba => [x, x, x, 255];
  const levels: Rgba[][][] = [
    Array.from({ length: CHECKER }, (_, y) => Array.from({ length: CHECKER }, (_, x) => g((x + y) % 2 === 0 ? 0 : 255))),
  ];
  for (let n = CHECKER / 2; n >= 1; n /= 2) {
    const prev = levels.at(-1)!;
    levels.push(
      Array.from({ length: n }, (_, y) =>
        Array.from({ length: n }, (_, x) =>
          g(Math.round((prev[2 * y][2 * x][0] + prev[2 * y][2 * x + 1][0] + prev[2 * y + 1][2 * x][0] + prev[2 * y + 1][2 * x + 1][0]) / 4)),
        ),
      ),
    );
  }
  return levels;
})();
export const CHECKER_BYTES = MIP_CHAIN[0].flat().flat();

/** Режим выборки при уменьшении: уровень задан вручную (BASE_LEVEL = MAX_LEVEL = level) или выбирает видеокарта. */
export type MipMode = { kind: 'level'; level: number; filter: Filter } | { kind: 'auto'; min: 'NEAREST_MIPMAP_NEAREST' | 'LINEAR_MIPMAP_LINEAR' };

/** Сколько текселей уровня 0 на пиксель (4) и λ = log2 — номер уровня, который берёт видеокарта. */
export const TEXELS_PER_PIXEL = CHECKER / MIP_PIXELS;
export const AUTO_LAMBDA = Math.log2(TEXELS_PER_PIXEL);

export function mipLevelOf(mode: MipMode): { level: number; filter: Filter } {
  if (mode.kind === 'level') return mode;
  // λ = 2 ровно: оба режима берут уровень 2 (у LINEAR_MIPMAP_LINEAR вес уровня 3 — дробная часть λ — равен 0)
  return { level: AUTO_LAMBDA, filter: mode.min === 'NEAREST_MIPMAP_NEAREST' ? 'NEAREST' : 'LINEAR' };
}

/** Точка выборки для пикселя (px, py) области 4×4: центр пикселя, картинка сдвинута на shift текселей уровня 0 по u. */
export function mipPoint(px: number, py: number, shift: number): { u: number; v: number } {
  return { u: (px + 0.5) / MIP_PIXELS + shift / CHECKER, v: (py + 0.5) / MIP_PIXELS };
}

export function mipSample(mode: MipMode, px: number, py: number, shift: number): Sample & { level: number } {
  const { level, filter } = mipLevelOf(mode);
  const n = CHECKER >> level;
  const { u, v } = mipPoint(px, py, shift);
  return { ...sampleGrid(MIP_CHAIN[level], n, u, v, filter, 'REPEAT', 'REPEAT'), level };
}

/** Результат 4×4: [строка][столбец], строка 0 — низ. */
export function mipResult(mode: MipMode, shift: number): Rgba[][] {
  return Array.from({ length: MIP_PIXELS }, (_, py) => Array.from({ length: MIP_PIXELS }, (_, px) => mipSample(mode, px, py, shift).color));
}

export const SHIFTS = [0, 0.5, 1, 1.5, 2];

export const GL_ENUM: Record<Filter | Wrap | 'NEAREST_MIPMAP_NEAREST' | 'LINEAR_MIPMAP_LINEAR', number> = {
  NEAREST: 0x2600,
  LINEAR: 0x2601,
  NEAREST_MIPMAP_NEAREST: 0x2700,
  LINEAR_MIPMAP_LINEAR: 0x2703,
  REPEAT: 0x2901,
  CLAMP_TO_EDGE: 0x812f,
  MIRRORED_REPEAT: 0x8370,
};

export const VS = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
/** Часть 1: фон — область uLo…uHi целиком; «зонд» (uProbe = 1) — одна точка uPoint (рисуется в пиксель 0,0 и читается). */
export const FS_VIEW = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec2 uLo, uHi, uPoint;
uniform bool uProbe;
in vec2 vUv;
out vec4 color;
void main() {
  vec2 uv = uProbe ? uPoint : mix(uLo, uHi, vUv);
  color = texture(uTex, uv);
}`;
/** Часть 2: шахматка на холсте 4×4, сдвиг по u. */
export const FS_MIP = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uShift;
in vec2 vUv;
out vec4 color;
void main() {
  color = texture(uTex, vUv + vec2(uShift, 0.0));
}`;
