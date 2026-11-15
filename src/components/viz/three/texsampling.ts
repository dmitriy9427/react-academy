/**
 * Модель выборки текстуры видеокартой для TextureSamplingViz (урок 40/04).
 *
 * Текстура — шахматка 1024 × 1024 текселей, 16 × 16 клеток по 64 текселя (0 — чёрный, 1 — белый, числа линейные:
 * для 0 и 1 sRGB и linear совпадают). Мипмапы — честное усреднение 2 × 2 предыдущего уровня, поэтому уровни 0–6
 * (клетка ≥ 1 текселя) — та же шахматка, а с уровня 7 (8 × 8 текселей, в каждом 2 × 2 клетки) всё серое 0.5.
 *
 * «След» пикселя на текстуре упрощён до прямоугольника du × dv (в текселях уровня 0): du — сколько текселей пиксель
 * накрывает поперёк, dv — вдоль глубины (при наклоне плоскости dv = du / cos θ).
 *
 * Правила выбора уровня — из спецификации OpenGL ES 3.0 (§3.8.10) и расширения EXT_texture_filter_anisotropic:
 * λ = log₂ ρ, ρ = max(du, dv); при анизотропии N = min(⌈Pmax / Pmin⌉, maxAniso), λ = log₂(Pmax / N) и N проб вдоль
 * длинной оси (как именно раскладывать пробы, спецификация оставляет видеокарте — здесь равномерно).
 */

export const SIZE = 1024;
export const CELL = 64;
export const LEVELS = 11; // 1024, 512, …, 1

export type Filter = 'nearest' | 'linear' | 'trilinear' | 'aniso';

/** Размер уровня мипмапа L в текселях. */
export const levelSize = (L: number) => SIZE >> L;

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** Тексель (i, j) уровня L — среднее блока 2^L × 2^L уровня 0 (повторение текстуры — RepeatWrapping). */
export function texel(L: number, i: number, j: number): number {
  const n = levelSize(L);
  const span = 1 << L; // текселей уровня 0 в одном текселе уровня L
  if (span > CELL) return 0.5; // в блок попало чётное число клеток каждого цвета
  const x = mod(i, n) * span;
  const y = mod(j, n) * span;
  return (Math.floor(x / CELL) + Math.floor(y / CELL)) % 2 === 0 ? 1 : 0;
}

/** Ближайший тексель уровня L для точки (x, y) в текселях уровня 0. */
export function sampleNearest(L: number, x: number, y: number): number {
  const s = 1 << L;
  return texel(L, Math.floor(x / s), Math.floor(y / s));
}

/** Билинейная смесь четырёх соседей уровня L; центры текселей — в (i + 0.5). */
export function sampleBilinear(L: number, x: number, y: number): number {
  const s = 1 << L;
  const fx = x / s - 0.5;
  const fy = y / s - 0.5;
  const i = Math.floor(fx);
  const j = Math.floor(fy);
  const a = fx - i;
  const b = fy - j;
  const top = texel(L, i, j) * (1 - a) + texel(L, i + 1, j) * a;
  const bot = texel(L, i, j + 1) * (1 - a) + texel(L, i + 1, j + 1) * a;
  return top * (1 - b) + bot * b;
}

/** Какие уровни берёт LinearMipmapLinear при данном λ: два соседних и вес второго. */
export function mipLevels(lambda: number): { lo: number; hi: number; w: number; magnify: boolean } {
  if (lambda <= 0) return { lo: 0, hi: 0, w: 0, magnify: true };
  const l = Math.min(lambda, LEVELS - 1);
  const lo = Math.floor(l);
  const hi = Math.min(lo + 1, LEVELS - 1);
  return { lo, hi, w: hi === lo ? 0 : l - lo, magnify: false };
}

export const lambdaOf = (du: number, dv: number) => Math.log2(Math.max(du, dv));

/** Трилинейная выборка: билинейно на двух уровнях и смесь по дробной части λ. */
export function sampleTrilinear(x: number, y: number, lambda: number): number {
  const { lo, hi, w } = mipLevels(lambda);
  const a = sampleBilinear(lo, x, y);
  return w === 0 ? a : a * (1 - w) + sampleBilinear(hi, x, y) * w;
}

/** Параметры анизотропной выборки: число проб, λ и ось. */
export function anisoPlan(du: number, dv: number, maxAniso: number) {
  const pmax = Math.max(du, dv);
  const pmin = Math.max(Math.min(du, dv), 1e-9);
  const n = Math.max(1, Math.min(Math.ceil(pmax / pmin - 1e-9), maxAniso));
  return { n, lambda: Math.log2(pmax / n), alongV: dv >= du, pmax };
}

/** Точки проб анизотропной выборки (в текселях уровня 0): равномерно вдоль длинной оси следа. */
export function anisoPoints(x: number, y: number, du: number, dv: number, maxAniso: number): [number, number][] {
  const { n, alongV, pmax } = anisoPlan(du, dv, maxAniso);
  return Array.from({ length: n }, (_, k) => {
    const t = ((k + 0.5) / n - 0.5) * pmax;
    return alongV ? [x, y + t] : [x + t, y];
  });
}

export function sampleAniso(x: number, y: number, du: number, dv: number, maxAniso: number): number {
  const { lambda } = anisoPlan(du, dv, maxAniso);
  const pts = anisoPoints(x, y, du, dv, maxAniso);
  return pts.reduce((s, [px, py]) => s + sampleTrilinear(px, py, lambda), 0) / pts.length;
}

/** Первообразная «меандра» +1/−1 с периодом 2·CELL: треугольная волна. */
function sqIntegral(x: number): number {
  const p = mod(x, 2 * CELL);
  return p < CELL ? p : 2 * CELL - p;
}

/** Среднее меандра на отрезке [a, b]. */
function sqMean(a: number, b: number): number {
  if (b - a < 1e-9) return Math.floor(mod(a, 2 * CELL) / CELL) === 0 ? 1 : -1;
  return (sqIntegral(b) - sqIntegral(a)) / (b - a);
}

/**
 * Честный ответ: среднее шахматки уровня 0 под прямоугольником du × dv с центром (x, y).
 * Шахматка = 0.5 + 0.5 · sq(x) · sq(y), а среднее произведения независимых множителей — произведение средних.
 */
export function idealAverage(x: number, y: number, du: number, dv: number): number {
  return 0.5 + 0.5 * sqMean(x - du / 2, x + du / 2) * sqMean(y - dv / 2, y + dv / 2);
}

export function sample(filter: Filter, x: number, y: number, du: number, dv: number, maxAniso: number): number {
  switch (filter) {
    case 'nearest':
      return sampleNearest(0, x, y);
    case 'linear':
      return sampleBilinear(0, x, y);
    case 'trilinear':
      return sampleTrilinear(x, y, lambdaOf(du, dv));
    case 'aniso':
      return sampleAniso(x, y, du, dv, maxAniso);
  }
}

/* ---------- цвет ---------- */

export function srgbToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function linearToSrgb(c: number): number {
  return c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055;
}

/** CSS-цвет серого: на экран уходят sRGB-коды. */
export const grayCss = (code: number) => {
  const v = Math.round(Math.min(1, Math.max(0, code)) * 255);
  return `rgb(${v}, ${v}, ${v})`;
};
