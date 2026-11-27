// Модель ColorSpaceViz (урок 38/07): кривая sRGB, смешивание и размытие в байтах и в свете, экспозиция и
// тональная компрессия. Байт — 0…255 (то, что лежит в картинке), свет — 0…1 и больше (сколько энергии).
// Формулы: sRGB — IEC 61966-2-1 (как ColorManagement в three); Рейнхард — ReinhardToneMapping в three;
// ACES — приближение Наркевича (2016): (x(2,51x + 0,03)) / (x(2,43x + 0,59) + 0,14), 1 → ≈ 0,8.

export type Rgb = [number, number, number];

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** Код sRGB 0…1 → свет 0…1: линейный участок у нуля, дальше степень 2,4. */
export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Свет 0…1 → код sRGB 0…1. */
export function linearToSrgb(l: number): number {
  return l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055;
}

/** Приближение «гамма 2,2» — без линейного участка. */
export const gammaToLinear = (c: number) => c ** 2.2;
export const linearToGamma = (l: number) => l ** (1 / 2.2);

export const toByte = (x: number) => Math.round(clamp01(x) * 255);
export const byteToLight = (b: number) => srgbToLinear(b / 255);
export const lightToByte = (l: number) => toByte(linearToSrgb(clamp01(l)));

/* ---------- градиент ---------- */

export type MixStep = {
  /** смешали байты как числа */
  srgb: Rgb;
  /** свет концов, смешанный свет и байт после обратного перевода */
  lightA: Rgb;
  lightB: Rgb;
  light: Rgb;
  linear: Rgb;
};

export function mixBoth(a: Rgb, b: Rgb, t: number): MixStep {
  const lightA = a.map(byteToLight) as Rgb;
  const lightB = b.map(byteToLight) as Rgb;
  const light = lightA.map((x, i) => x + (lightB[i] - x) * t) as Rgb;
  return {
    srgb: a.map((x, i) => Math.round(x + (b[i] - x) * t)) as Rgb,
    lightA,
    lightB,
    light,
    linear: light.map(lightToByte) as Rgb,
  };
}

export const PAIRS: { id: string; title: string; a: Rgb; b: Rgb }[] = [
  { id: 'bw', title: 'чёрный → белый', a: [0, 0, 0], b: [255, 255, 255] },
  { id: 'rg', title: 'красный → зелёный', a: [255, 0, 0], b: [0, 255, 0] },
  { id: 'by', title: 'синий → жёлтый', a: [0, 0, 255], b: [255, 255, 0] },
];

/* ---------- размытие ---------- */

export type Image = { width: number; height: number; data: Uint8ClampedArray };

export const BLUR_SIZE = { width: 72, height: 24 };

/**
 * Картинка из трёх частей по 24 пикселя: полосы чёрный/белый через пиксель, шахматка красный/зелёный через пиксель,
 * белая полоса шириной 4 на чёрном. Издалека полосы — серый с 50 % света, то есть байт 188, а не 128.
 */
export function blurSource(): Image {
  const { width, height } = BLUR_SIZE;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      let c: Rgb;
      if (x < 24) c = x % 2 ? [255, 255, 255] : [0, 0, 0];
      else if (x < 48) c = (x + y) % 2 ? [0, 255, 0] : [255, 0, 0];
      else c = x >= 58 && x < 62 ? [255, 255, 255] : [0, 0, 0];
      data.set([...c, 255], (y * width + x) * 4);
    }
  return { width, height, data };
}

export type BlurPixel = {
  /** соседи окна: байты */
  samples: Rgb[];
  srgb: Rgb;
  linear: Rgb;
  /** средний свет окна */
  light: Rgb;
};

/** Среднее по окну (2r + 1) × (2r + 1) у пикселя (x, y); за краем — ближайший пиксель картинки. */
export function blurPixel(img: Image, x: number, y: number, r: number): BlurPixel {
  const samples: Rgb[] = [];
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const sx = Math.min(img.width - 1, Math.max(0, x + dx));
      const sy = Math.min(img.height - 1, Math.max(0, y + dy));
      const o = (sy * img.width + sx) * 4;
      samples.push([img.data[o], img.data[o + 1], img.data[o + 2]]);
    }
  const n = samples.length;
  const sum = (f: (v: number) => number) =>
    [0, 1, 2].map((i) => samples.reduce((s, c) => s + f(c[i]), 0) / n) as Rgb;
  const bytes = sum((v) => v);
  const light = sum(byteToLight);
  return { samples, srgb: bytes.map(Math.round) as Rgb, linear: light.map(lightToByte) as Rgb, light };
}

export function blurImage(img: Image, r: number, space: 'srgb' | 'linear'): Image {
  const out = new Uint8ClampedArray(img.data.length);
  for (let y = 0; y < img.height; y++)
    for (let x = 0; x < img.width; x++) out.set([...blurPixel(img, x, y, r)[space], 255], (y * img.width + x) * 4);
  return { ...img, data: out };
}

/* ---------- HDR ---------- */

export type Curve = 'clamp' | 'reinhard' | 'aces';

export const CURVES: { id: Curve; title: string; formula: string }[] = [
  { id: 'clamp', title: 'обрезка', formula: 'min(x, 1)' },
  { id: 'reinhard', title: 'Рейнхард', formula: 'x / (1 + x)' },
  { id: 'aces', title: 'ACES (приближение)', formula: 'x(2,51x + 0,03) / (x(2,43x + 0,59) + 0,14)' },
];

export function toneCurve(curve: Curve, x: number): number {
  switch (curve) {
    case 'clamp':
      return clamp01(x);
    case 'reinhard':
      return x / (1 + x);
    case 'aces':
      return clamp01((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14));
  }
}

export type HdrItem = { name: string; color: Rgb };

/** Сцена из 42/17: небо, красный шар, белый лист, фонарь. */
export const HDR_SCENE: HdrItem[] = [
  { name: 'небо', color: [0.2, 0.3, 0.5] },
  { name: 'шар', color: [0.95, 0.35, 0.25] },
  { name: 'лист бумаги', color: [1, 1, 1] },
  { name: 'фонарь', color: [6, 5, 2.5] },
];

export type ToneStep = {
  /** свет × 2^EV */
  exposed: Rgb;
  /** после кривой, ещё линейный 0…1 */
  mapped: Rgb;
  /** байты на экран после sRGB */
  bytes: Rgb;
};

export function toneMap(color: Rgb, curve: Curve, ev: number): ToneStep {
  const k = 2 ** ev;
  const exposed = color.map((c) => c * k) as Rgb;
  const mapped = exposed.map((c) => toneCurve(curve, c)) as Rgb;
  return { exposed, mapped, bytes: mapped.map(lightToByte) as Rgb };
}
