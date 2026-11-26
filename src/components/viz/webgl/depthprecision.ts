// Модель для DepthPrecisionViz (урок 39/08): как расстояние превращается в глубину и сколько миллиметров в одном шаге
// буфера глубины. Перспективная проекция переводит точку на расстоянии d (z = −d перед камерой) в
// z_clip = −(f + n)/(f − n) · (−d) − 2fn/(f − n), w = d; после деления на w и перевода −1…1 → 0…1 (depthRange [0, 1])
// глубина(d) = f · (d − n) / (d · (f − n)). Буфер хранит её 24-битным числом: шаг 2⁻²⁴. Обратная формула
// d(z) = f · n / (f − z · (f − n)) даёт точное расстояние, которому соответствует следующее значение буфера.
// Два слоя (дальний рисуется первым, ближний вторым, depthFunc LESS): ближний виден, только если его значение в буфере
// строго меньше. polygonOffset(−1, −1) у плоскости, параллельной экрану (наклон m = 0), сдвигает ближний на один шаг.
// Видеокарта считает вершину во float32, поэтому у самой границы результат «шумит»: в Chrome (Apple M) ошибка доходила
// до 2.1 шага, и даже polygonOffset(−1, −1) у слоёв с разными вершинами на крошечном зазоре иногда проигрывал. Поэтому
// при разнице меньше 2.5 шага модель говорит «на границе». Одна и та же плоскость (те же вершины) даёт одинаковую
// глубину точно — там смещение выигрывает всегда. Сверено с WebGL2 в Chrome (depthprecision.test.ts).

/** Шаг 24-битного буфера глубины. */
export const STEP = 2 ** -24;
/** Сколько значений у 24-битного буфера (значение = round(глубина · SCALE)). */
export const SCALE = 2 ** 24 - 1;

export const depth = (d: number, n: number, f: number) => (f * (d - n)) / (d * (f - n));
export const distanceOf = (z: number, n: number, f: number) => (f * n) / (f - z * (f - n));

/** Приближённый шаг: Δd ≈ 2⁻²⁴ · d² · (f − n) / (f · n) — формула урока. */
export const stepApprox = (d: number, n: number, f: number) => (STEP * d * d * (f - n)) / (f * n);

/** Точный шаг: на сколько дальше лежит расстояние, которому соответствует следующее значение буфера. */
export function stepExact(d: number, n: number, f: number) {
  const q = Math.round(depth(d, n, f) * SCALE);
  if (q >= SCALE) return Infinity;
  return distanceOf((q + 1) / SCALE, n, f) - distanceOf(q / SCALE, n, f);
}

export interface Layers {
  near: number;
  far: number;
  /** Расстояние до дальнего слоя, м. */
  d: number;
  /** Насколько ближний слой ближе к камере, м. */
  gap: number;
  /** polygonOffset(−1, −1) для ближнего слоя. */
  offset: boolean;
}

export interface LayersResult {
  zBack: number;
  zFront: number;
  qBack: number;
  qFront: number;
  /** На сколько шагов буфера ближний слой ближе (с учётом смещения). Больше 0 — ближний выигрывает. */
  margin: number;
  frontWins: boolean;
  /** Разница меньше 2.5 шага: видеокарта может решить иначе (в Chrome шум доходил до 2.1 шага). */
  borderline: boolean;
  /** Слой вне [near, far] — обрезается. */
  clipped: boolean;
}

export function layers({ near, far, d, gap, offset }: Layers): LayersResult {
  const zBack = depth(d, near, far);
  const zFront = depth(d - gap, near, far);
  const shift = offset ? 1 : 0;
  const qBack = Math.round(zBack * SCALE);
  const qFront = Math.round(zFront * SCALE) - shift;
  const margin = (zBack - zFront) * SCALE + shift;
  return {
    zBack,
    zFront,
    qBack,
    qFront,
    margin,
    frontWins: qFront < qBack,
    borderline: gap > 0 && Math.abs(margin) < 2.5,
    clipped: d > far || d - gap < near,
  };
}

/** Шейдеры: прямоугольник на расстоянии uDist перед камерой, проекция — uProj (как perspective урока 07). */
export const VS = `#version 300 es
layout(location = 0) in vec2 aPos;
uniform mat4 uProj;
uniform float uDist;
uniform vec2 uHalf;
uniform float uScale;
void main() {
  vec2 xy = aPos * uScale * uHalf * uDist;
  gl_Position = uProj * vec4(xy, -uDist, 1.0);
}`;
export const FS = `#version 300 es
precision highp float;
uniform vec3 uColor;
out vec4 outColor;
void main() { outColor = vec4(uColor, 1.0); }`;

/** Матрица perspective (по столбцам, как в уроке 07): fovy в радианах. */
export function perspective(fovy: number, aspect: number, n: number, f: number) {
  const t = 1 / Math.tan(fovy / 2);
  return [t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0];
}

export const FOVY = Math.PI / 3;
/** Цвета слоёв: дальний синий, ближний оранжевый (байты, чтобы узнать победителя по readPixels). */
export const BACK_RGB = [40, 90, 220] as const;
export const FRONT_RGB = [255, 150, 30] as const;

export interface Preset {
  id: string;
  label: string;
  layers: Layers;
  note: string;
}

export const PRESETS: Preset[] = [
  {
    id: 'mm2',
    label: 'near 0.1, 90 м, зазор 2 мм',
    layers: { near: 0.1, far: 100, d: 90, gap: 0.002, offset: false },
    note: 'Шаг на 90 м при near 0.1 — около 4.8 мм. Слой на 2 мм ближе попадает в то же значение буфера и проигрывает: LESS не пропускает «равно».',
  },
  {
    id: 'cm1',
    label: 'near 0.1, 90 м, 1 см',
    layers: { near: 0.1, far: 100, d: 90, gap: 0.01, offset: false },
    note: 'Зазор 1 см — две ступеньки по 4.8 мм: ближний слой уже выигрывает, но запас всего две ступеньки.',
  },
  {
    id: 'near001',
    label: 'near 0.01, 90 м, 1 см',
    layers: { near: 0.01, far: 100, d: 90, gap: 0.01, offset: false },
    note: 'near в 10 раз меньше — шаг в 10 раз больше (4.8 см). Тот же сантиметр теперь не различается. Попробуй зазор 5 см.',
  },
  {
    id: 'near1',
    label: 'near 1, 90 м, 2 мм',
    layers: { near: 1, far: 100, d: 90, gap: 0.002, offset: false },
    note: 'near = 1: шаг на 90 м — 0.48 мм, и 2 мм различаются с запасом в четыре ступеньки.',
  },
  {
    id: 'far1000',
    label: 'far 1000 вместо 100',
    layers: { near: 0.1, far: 1000, d: 90, gap: 0.002, offset: false },
    note: 'far в 10 раз больше, а шаг почти не изменился: (f − n)/f ≈ 1. Точность решает near.',
  },
  {
    id: 'offset',
    label: 'одна плоскость + polygonOffset',
    layers: { near: 0.1, far: 100, d: 90, gap: 0, offset: true },
    note: 'Разметка лежит прямо в плоскости дороги (зазор 0). polygonOffset(−1, −1) сдвигает её на одну ступеньку ближе — и она всегда выигрывает.',
  },
];
