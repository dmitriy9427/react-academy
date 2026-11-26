// Модель для BlendViz (урок 39/08): что делает смешивание с одним пикселем.
// Видеокарта берёт src — цвет из шейдера (числа 0…1, для буфера RGBA8 обрезаются до 0…1) и dst — то, что уже лежит
// в буфере (байт / 255), и для каждого канала считает уравнение: FUNC_ADD — src · S + dst · D, FUNC_SUBTRACT —
// src · S − dst · D, FUNC_REVERSE_SUBTRACT — dst · D − src · S, MIN / MAX — min / max(src, dst) без множителей.
// Итог обрезается до 0…1 и записывается байтом round(x · 255). Видеокарта считает с меньшей точностью, и когда
// x · 255 ровно на границе .5 (0.9 · 255 = 229.5), её байт может быть на 1 меньше или больше: 229 вместо 230.
// Ни float32, ни float16 эту разницу точно не повторяют (проверено), поэтому сверка — с допуском 1.
// Множители — таблица 4.2 спецификации OpenGL ES 3.0; запрет CONSTANT_COLOR + CONSTANT_ALPHA — раздел 6.13 WebGL 1
// (для blendFuncSeparate проверяется только пара цвета). Числа сверены с WebGL2 в Chrome (blend.test.ts).

export type Rgba = [number, number, number, number];

export const FACTORS = [
  'ZERO',
  'ONE',
  'SRC_COLOR',
  'ONE_MINUS_SRC_COLOR',
  'DST_COLOR',
  'ONE_MINUS_DST_COLOR',
  'SRC_ALPHA',
  'ONE_MINUS_SRC_ALPHA',
  'DST_ALPHA',
  'ONE_MINUS_DST_ALPHA',
  'CONSTANT_COLOR',
  'ONE_MINUS_CONSTANT_COLOR',
  'CONSTANT_ALPHA',
  'ONE_MINUS_CONSTANT_ALPHA',
  'SRC_ALPHA_SATURATE',
] as const;
export type Factor = (typeof FACTORS)[number];

export const EQUATIONS = ['FUNC_ADD', 'FUNC_SUBTRACT', 'FUNC_REVERSE_SUBTRACT', 'MIN', 'MAX'] as const;
export type Equation = (typeof EQUATIONS)[number];

/** Значения констант WebGL — чтобы вызывать настоящий gl.blendFunc без gl под рукой. */
export const GL_ENUM: Record<Factor | Equation, number> = {
  ZERO: 0,
  ONE: 1,
  SRC_COLOR: 0x0300,
  ONE_MINUS_SRC_COLOR: 0x0301,
  SRC_ALPHA: 0x0302,
  ONE_MINUS_SRC_ALPHA: 0x0303,
  DST_ALPHA: 0x0304,
  ONE_MINUS_DST_ALPHA: 0x0305,
  DST_COLOR: 0x0306,
  ONE_MINUS_DST_COLOR: 0x0307,
  SRC_ALPHA_SATURATE: 0x0308,
  CONSTANT_COLOR: 0x8001,
  ONE_MINUS_CONSTANT_COLOR: 0x8002,
  CONSTANT_ALPHA: 0x8003,
  ONE_MINUS_CONSTANT_ALPHA: 0x8004,
  FUNC_ADD: 0x8006,
  MIN: 0x8007,
  MAX: 0x8008,
  FUNC_SUBTRACT: 0x800a,
  FUNC_REVERSE_SUBTRACT: 0x800b,
};

export interface Setup {
  /** Цвет фона, которым очищен буфер (clearColor), 0…1. В буфер он попадает байтами. */
  dst: Rgba;
  /** Цвет, который шейдер передаёт в outColor, 0…1 (в режиме «предумноженный» — до умножения на α). */
  src: Rgba;
  /** Шейдер умножает цвет на альфу: outColor = vec4(c.rgb * c.a, c.a). */
  premultiply: boolean;
  /** gl.enable(gl.BLEND). Выключено — src просто записывается. */
  blend: boolean;
  /** blendFuncSeparate: свои множители для альфы. */
  separate: boolean;
  srcRGB: Factor;
  dstRGB: Factor;
  srcA: Factor;
  dstA: Factor;
  equation: Equation;
  /** gl.blendColor. */
  constant: Rgba;
}

export const DEFAULT_SETUP: Setup = {
  dst: [0, 0, 1, 1],
  src: [1, 0, 0, 0.5],
  premultiply: false,
  blend: true,
  separate: false,
  srcRGB: 'SRC_ALPHA',
  dstRGB: 'ONE_MINUS_SRC_ALPHA',
  srcA: 'ONE',
  dstA: 'ONE_MINUS_SRC_ALPHA',
  equation: 'FUNC_ADD',
  constant: [0, 0, 0, 0],
};

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Как число 0…1 записывается в буфер RGBA8. */
export const toByte = (x: number) => Math.round(clamp01(x) * 255);

const isConstColor = (f: Factor) => f === 'CONSTANT_COLOR' || f === 'ONE_MINUS_CONSTANT_COLOR';
const isConstAlpha = (f: Factor) => f === 'CONSTANT_ALPHA' || f === 'ONE_MINUS_CONSTANT_ALPHA';

/** INVALID_OPERATION: в одной паре нельзя смешать CONSTANT_COLOR и CONSTANT_ALPHA. */
export function constantConflict(s: Factor, d: Factor): boolean {
  return (isConstColor(s) && isConstAlpha(d)) || (isConstAlpha(s) && isConstColor(d));
}

/** Значение множителя f для канала ch (0 — R … 3 — A). */
export function factorValue(f: Factor, ch: number, src: Rgba, dst: Rgba, c: Rgba): number {
  switch (f) {
    case 'ZERO':
      return 0;
    case 'ONE':
      return 1;
    case 'SRC_COLOR':
      return src[ch];
    case 'ONE_MINUS_SRC_COLOR':
      return 1 - src[ch];
    case 'DST_COLOR':
      return dst[ch];
    case 'ONE_MINUS_DST_COLOR':
      return 1 - dst[ch];
    case 'SRC_ALPHA':
      return src[3];
    case 'ONE_MINUS_SRC_ALPHA':
      return 1 - src[3];
    case 'DST_ALPHA':
      return dst[3];
    case 'ONE_MINUS_DST_ALPHA':
      return 1 - dst[3];
    case 'CONSTANT_COLOR':
      return c[ch];
    case 'ONE_MINUS_CONSTANT_COLOR':
      return 1 - c[ch];
    case 'CONSTANT_ALPHA':
      return c[3];
    case 'ONE_MINUS_CONSTANT_ALPHA':
      return 1 - c[3];
    case 'SRC_ALPHA_SATURATE':
      return ch < 3 ? Math.min(src[3], 1 - dst[3]) : 1;
  }
}

/** Словами — что значит множитель (для подписи в таблице расчёта). */
export function factorText(f: Factor, ch: number): string {
  const k = 'RGBA'[ch];
  switch (f) {
    case 'ZERO':
      return '0';
    case 'ONE':
      return '1';
    case 'SRC_COLOR':
      return `src.${k}`;
    case 'ONE_MINUS_SRC_COLOR':
      return `1 − src.${k}`;
    case 'DST_COLOR':
      return `dst.${k}`;
    case 'ONE_MINUS_DST_COLOR':
      return `1 − dst.${k}`;
    case 'SRC_ALPHA':
      return 'src.A';
    case 'ONE_MINUS_SRC_ALPHA':
      return '1 − src.A';
    case 'DST_ALPHA':
      return 'dst.A';
    case 'ONE_MINUS_DST_ALPHA':
      return '1 − dst.A';
    case 'CONSTANT_COLOR':
      return `const.${k}`;
    case 'ONE_MINUS_CONSTANT_COLOR':
      return `1 − const.${k}`;
    case 'CONSTANT_ALPHA':
      return 'const.A';
    case 'ONE_MINUS_CONSTANT_ALPHA':
      return '1 − const.A';
    case 'SRC_ALPHA_SATURATE':
      return ch < 3 ? 'min(src.A, 1 − dst.A)' : '1';
  }
}

export interface Channel {
  src: number;
  dst: number;
  /** Множители (для MIN / MAX не используются). */
  S: number;
  D: number;
  sFactor: Factor;
  dFactor: Factor;
  srcS: number;
  dstD: number;
  /** До обрезки. */
  raw: number;
  out: number;
  byte: number;
}

export interface BlendResult {
  /** Что вернул шейдер (после умножения на α в режиме «предумноженный»), обрезано до 0…1. */
  src: Rgba;
  /** Что лежало в буфере, байты и 0…1. */
  dstBytes: Rgba;
  dst: Rgba;
  channels: Channel[];
  bytes: Rgba;
  /** Ошибка вызова blendFunc / blendFuncSeparate: множители остались по умолчанию (ONE, ZERO). */
  error: 'INVALID_OPERATION' | null;
  /** Какие множители на самом деле действуют. */
  used: { srcRGB: Factor; dstRGB: Factor; srcA: Factor; dstA: Factor };
}

/** Цвет, который выходит из шейдера. */
export function shaderOut(s: Setup): Rgba {
  const [r, g, b, a] = s.src.map(clamp01) as Rgba;
  return s.premultiply ? [r * a, g * a, b * a, a] : [r, g, b, a];
}

export function blendPixel(s: Setup): BlendResult {
  const src = shaderOut(s);
  const dstBytes = s.dst.map(toByte) as Rgba;
  const dst = dstBytes.map((x) => x / 255) as Rgba;
  const c = s.constant.map(clamp01) as Rgba;
  // Как в WebGL: вызов с запрещённой парой ничего не меняет, остаётся ONE, ZERO
  const error = s.blend && constantConflict(s.srcRGB, s.dstRGB) ? 'INVALID_OPERATION' : null;
  const used = error
    ? { srcRGB: 'ONE' as Factor, dstRGB: 'ZERO' as Factor, srcA: 'ONE' as Factor, dstA: 'ZERO' as Factor }
    : s.separate
      ? { srcRGB: s.srcRGB, dstRGB: s.dstRGB, srcA: s.srcA, dstA: s.dstA }
      : { srcRGB: s.srcRGB, dstRGB: s.dstRGB, srcA: s.srcRGB, dstA: s.dstRGB };
  const channels: Channel[] = [0, 1, 2, 3].map((ch) => {
    const sFactor = ch < 3 ? used.srcRGB : used.srcA;
    const dFactor = ch < 3 ? used.dstRGB : used.dstA;
    const S = factorValue(sFactor, ch, src, dst, c);
    const D = factorValue(dFactor, ch, src, dst, c);
    const srcS = src[ch] * S;
    const dstD = dst[ch] * D;
    let raw: number;
    if (!s.blend) raw = src[ch];
    else
      switch (s.equation) {
        case 'FUNC_ADD':
          raw = srcS + dstD;
          break;
        case 'FUNC_SUBTRACT':
          raw = srcS - dstD;
          break;
        case 'FUNC_REVERSE_SUBTRACT':
          raw = dstD - srcS;
          break;
        case 'MIN':
          raw = Math.min(src[ch], dst[ch]);
          break;
        case 'MAX':
          raw = Math.max(src[ch], dst[ch]);
          break;
      }
    const out = clamp01(raw);
    return { src: src[ch], dst: dst[ch], S, D, sFactor, dFactor, srcS, dstD, raw, out, byte: toByte(out) };
  });
  return { src, dstBytes, dst, channels, bytes: channels.map((x) => x.byte) as Rgba, error, used };
}

// ───────── Страница: как браузер складывает холст с фоном ─────────

export const PAGES = { white: [255, 255, 255], dark: [32, 32, 32] } as const;
export type Page = keyof typeof PAGES;

/** Итог на странице: premultipliedAlpha true — цвет + фон · (1 − α), false — цвет · α + фон · (1 − α). */
export function composite(buf: Rgba, page: readonly number[], premultipliedAlpha: boolean): [number, number, number] {
  const a = buf[3] / 255;
  return [0, 1, 2].map((i) =>
    Math.min(255, Math.round((premultipliedAlpha ? buf[i] : buf[i] * a) + page[i] * (1 - a))),
  ) as [number, number, number];
}

/** Предумноженный формат требует цвет ≤ альфы; иначе результат на странице не определён спецификацией. */
export const premultInvalid = (buf: Rgba) => buf.slice(0, 3).some((x) => x > buf[3]);

// ───────── Готовые примеры — строки таблиц урока ─────────

export interface Preset {
  id: string;
  label: string;
  setup: Setup;
  /** Ожидаемые байты (из урока, проверено в Chrome). */
  expect: Rgba;
  note: string;
}

const RED_ON_BLUE = { dst: [0, 0, 1, 1] as Rgba, src: [1, 0, 0, 0.5] as Rgba };
const P = (patch: Partial<Setup>): Setup => ({ ...DEFAULT_SETUP, ...patch });

export const PRESETS: Preset[] = [
  {
    id: 'normal',
    label: 'прозрачность',
    setup: P({ ...RED_ON_BLUE }),
    expect: [128, 0, 128, 191],
    note: 'Обычная прозрачность: S = src.A = 0.5, D = 1 − 0.5. Цвет — фиолетовый (128, 0, 128). Но и альфа посчитана той же формулой: 0.5 · 0.5 + 1 · 0.5 = 0.75 → 191, а не 255.',
  },
  {
    id: 'separate',
    label: 'separate',
    setup: P({ ...RED_ON_BLUE, separate: true }),
    expect: [128, 0, 128, 255],
    note: 'blendFuncSeparate: для цвета та же пара, для альфы ONE, ONE_MINUS_SRC_ALPHA — «накопить непрозрачность»: 0.5 · 1 + 1 · 0.5 = 1 → 255. Так включает NormalBlending Three.js.',
  },
  {
    id: 'replace',
    label: 'замена',
    setup: P({ ...RED_ON_BLUE, srcRGB: 'ONE', dstRGB: 'ZERO' }),
    expect: [255, 0, 0, 128],
    note: 'ONE, ZERO — значение по умолчанию: итог = src · 1 + dst · 0 = src. Синий фон пропал, альфа 0.5 просто записалась в буфер (128).',
  },
  {
    id: 'additive',
    label: 'сложение',
    setup: P({ ...RED_ON_BLUE, srcRGB: 'SRC_ALPHA', dstRGB: 'ONE' }),
    expect: [128, 0, 255, 255],
    note: 'SRC_ALPHA, ONE: фон не ослабляется, к нему прибавляется src · α. Свет, огонь, частицы: чем больше слоёв, тем ярче, а порядок рисования не важен.',
  },
  {
    id: 'addOne',
    label: 'ONE, ONE',
    setup: P({ dst: [0.5, 0.5, 0.5, 1], src: [0.5, 0.25, 0.75, 1], srcRGB: 'ONE', dstRGB: 'ONE' }),
    expect: [255, 192, 255, 255],
    note: 'Сложение без альфы: серый 128 + (0.5, 0.25, 0.75). В R и B получилось больше 1 — обрезано до 255 (смотри столбец «до обрезки»).',
  },
  {
    id: 'multiply',
    label: 'умножение',
    setup: P({ dst: [0.8, 0.4, 1, 1], src: [0.5, 0.5, 1, 1], srcRGB: 'DST_COLOR', dstRGB: 'ZERO' }),
    expect: [102, 51, 255, 255],
    note: 'DST_COLOR, ZERO: итог = src · dst по каналам. Умножение на число меньше 1 только затемняет — так рисуют тени и затемнение.',
  },
  {
    id: 'screen',
    label: 'экран',
    setup: P({ dst: [0.8, 0.4, 1, 1], src: [0.5, 0.5, 0.5, 1], srcRGB: 'ONE', dstRGB: 'ONE_MINUS_SRC_COLOR' }),
    expect: [229, 178, 255, 255],
    note: '«Экран»: src + dst · (1 − src). Обратное умножению — только осветляет и никогда не выходит за 1. В R ровно 0.9 · 255 = 229.5: модель округляет вверх (230), видеокарта — вниз (229, как в таблице урока). Разница в 1 на границе .5 — обычное дело, сравнивать байты GPU надо с допуском.',
  },
  {
    id: 'subtract',
    label: 'SUBTRACT',
    setup: P({ dst: [0.8, 0.4, 1, 1], src: [0.5, 0.5, 0.5, 1], srcRGB: 'ONE', dstRGB: 'ONE', equation: 'FUNC_SUBTRACT' }),
    expect: [0, 25, 0, 0],
    note: 'FUNC_SUBTRACT: src · S − dst · D. 0.5 − 0.8 и 0.5 − 1 меньше нуля — обрезаны до 0. Альфа 1 − 1 = 0: пиксель стал прозрачным.',
  },
  {
    id: 'revsub',
    label: 'REVERSE_SUBTRACT',
    setup: P({ dst: [0.8, 0.4, 1, 1], src: [0.5, 0.5, 0.5, 1], srcRGB: 'ONE', dstRGB: 'ONE', equation: 'FUNC_REVERSE_SUBTRACT' }),
    expect: [77, 0, 128, 0],
    note: 'FUNC_REVERSE_SUBTRACT: dst · D − src · S. Константа называется именно gl.FUNC_REVERSE_SUBTRACT — gl.REVERSE_SUBTRACT равна undefined.',
  },
  {
    id: 'min',
    label: 'MIN',
    setup: P({ dst: [0.8, 0.4, 1, 1], src: [0.5, 0.5, 0.5, 1], srcRGB: 'ONE', dstRGB: 'ONE', equation: 'MIN' }),
    expect: [128, 102, 128, 255],
    note: 'MIN берёт меньшее из src и dst в каждом канале; множители S и D он не использует — поменяй их, итог не изменится.',
  },
  {
    id: 'constant',
    label: 'blendColor',
    setup: P({ ...RED_ON_BLUE, src: [1, 0, 0, 1], srcRGB: 'CONSTANT_ALPHA', dstRGB: 'ONE_MINUS_CONSTANT_ALPHA', constant: [0, 0, 0, 0.25] }),
    expect: [64, 0, 191, 255],
    note: 'blendColor(0, 0, 0, 0.25) и CONSTANT_ALPHA, ONE_MINUS_CONSTANT_ALPHA: всё, что рисуется, — на 25% видно, хотя шейдер отдаёт α = 1. Поставь D = ONE_MINUS_CONSTANT_COLOR — получишь INVALID_OPERATION.',
  },
  {
    id: 'canvasBad',
    label: 'холст: blendFunc',
    setup: P({ dst: [0, 0, 0, 0], src: [1, 0.4, 0.4, 0.5] }),
    expect: [128, 51, 51, 64],
    note: 'Прозрачный холст (0, 0, 0, 0). Одна пара на все каналы даёт альфу 0.5 · 0.5 = 0.25 → 64 — вдвое меньше нужной. На белой странице спрайт бледный: (255, 242, 242) вместо (255, 178, 178).',
  },
  {
    id: 'canvasSep',
    label: 'холст: separate',
    setup: P({ dst: [0, 0, 0, 0], src: [1, 0.4, 0.4, 0.5], separate: true }),
    expect: [128, 51, 51, 128],
    note: 'Тот же холст с blendFuncSeparate(…, ONE, ONE_MINUS_SRC_ALPHA): альфа 0.5 → 128, цвет 0.5 · (1, 0.4, 0.4) — уже предумноженный. На белой странице ровно (255, 178, 178).',
  },
  {
    id: 'premult',
    label: 'предумноженный',
    setup: P({ dst: [0, 0, 0, 0], src: [1, 0.4, 0.4, 0.5], premultiply: true, srcRGB: 'ONE', dstRGB: 'ONE_MINUS_SRC_ALPHA' }),
    expect: [128, 51, 51, 128],
    note: 'Шейдер сам умножает цвет на α: выходит (0.5, 0.2, 0.2, 0.5). Формула для такого цвета — ONE, ONE_MINUS_SRC_ALPHA, одна пара годится и для альфы. Байты те же, что у separate.',
  },
  {
    id: 'noBlend',
    label: 'без BLEND',
    setup: P({ dst: [0, 0, 0, 0], src: [1, 0.4, 0.4, 0.5], blend: false }),
    expect: [255, 102, 102, 128],
    note: 'Без смешивания цвет (1, 0.4, 0.4) с альфой 0.5 записан как есть. Для страницы с premultipliedAlpha: true цвет больше альфы — некорректное сочетание, Chrome показывает (255, 229, 229).',
  },
];

// ───────── Шейдеры: и для визуализации, и для теста ─────────

export const VS = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

export const FS = `#version 300 es
precision highp float;
uniform vec4 uColor;
uniform bool uPremultiply;
out vec4 outColor;
void main() { outColor = uPremultiply ? vec4(uColor.rgb * uColor.a, uColor.a) : uColor; }`;
