// Модель ядер размытия для урока 42/17: веса box и Гаусса, разделимость, «линейная выборка» (два texel за одну выборку).

export type KernelKind = 'box' | 'gauss';
export type BlurMode = '2d' | 'separable' | 'linear';

/** Веса одной строки ядра от −radius до +radius, сумма — 1. Гаусс: exp(−x²/(2σ²)), затем деление на сумму. */
export function weights1D(kind: KernelKind, radius: number, sigma: number): number[] {
  const raw = Array.from({ length: 2 * radius + 1 }, (_, i) => {
    const x = i - radius;
    return kind === 'box' ? 1 : Math.exp(-(x * x) / (2 * sigma * sigma));
  });
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((w) => w / sum);
}

/** 2D-ядро разделимого фильтра: w(x, y) = w(x) · w(y). Строки — сверху вниз, как на рисунке. */
export function weights2D(w: number[]): number[][] {
  return w.map((wy) => w.map((wx) => wx * wy));
}

export interface Tap {
  offset: number;
  weight: number;
}

/**
 * Линейная выборка: соседние texel k и k+1 с весами a и b читаются ОДНОЙ выборкой texture() в точке между ними,
 * offset = (k·a + (k+1)·b) / (a + b) — билинейный фильтр сам смешает их в пропорции a : b; вес выборки — a + b.
 * Центр (offset 0) остаётся отдельной выборкой. w — веса от −r до +r.
 */
export function linearTaps(w: number[]): Tap[] {
  const r = (w.length - 1) / 2;
  const right: Tap[] = [];
  for (let k = 1; k <= r; k += 2) {
    const a = w[r + k];
    const b = k + 1 <= r ? w[r + k + 1] : 0;
    right.push({ offset: b === 0 ? k : (k * a + (k + 1) * b) / (a + b), weight: a + b });
  }
  return [...right.map((t) => ({ offset: -t.offset, weight: t.weight })).reverse(), { offset: 0, weight: w[r] }, ...right];
}

/** Выборок texture() на один пиксель итоговой картинки. */
export function samplesPerPixel(radius: number, mode: BlurMode): number {
  const n = 2 * radius + 1;
  if (mode === '2d') return n * n;
  if (mode === 'separable') return 2 * n;
  return 2 * (1 + 2 * Math.ceil(radius / 2));
}

/** Свёртка строки с весами (за краем — крайнее значение, как CLAMP_TO_EDGE). */
export function convolve(row: number[], w: number[]): number[] {
  const r = (w.length - 1) / 2;
  return row.map((_, x) => w.reduce((s, wk, i) => s + wk * row[Math.min(row.length - 1, Math.max(0, x + i - r))], 0));
}

/** Линейная интерполяция строки в дробной точке (центр texel x — в x), за краем — крайнее значение. */
export function sampleLinear(row: number[], x: number): number {
  const c = Math.min(row.length - 1, Math.max(0, x));
  const i = Math.min(row.length - 2, Math.floor(c));
  const f = c - i;
  return row.length === 1 ? row[0] : row[i] * (1 - f) + row[i + 1] * f;
}
