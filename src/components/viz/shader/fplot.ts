// Модель FunctionPlot (урок 42/03): встроенные функции GLSL как функции от x с параметрами.
// Формулы — ровно те, что даёт спецификация GLSL ES 3.00 (раздел 8 «Built-in Functions»):
// mod(x, y) = x − y·floor(x/y), fract(x) = x − floor(x), smoothstep = t²(3 − 2t) при t = clamp((x − e0)/(e1 − e0)),
// clamp(x, a, b) = min(max(x, a), b), mix(a, b, t) = a(1 − t) + b·t. «Не определено» (pow от отрицательного, log от
// неположительного, smoothstep при e0 ≥ e1) — NaN: на графике это разрыв и штриховка.

export type FnId =
  | 'step'
  | 'smoothstep'
  | 'fract'
  | 'mod'
  | 'floor'
  | 'ceil'
  | 'clamp'
  | 'mix'
  | 'min'
  | 'max'
  | 'abs'
  | 'sign'
  | 'pow'
  | 'exp'
  | 'log'
  | 'sqrt'
  | 'sin';

export interface Param {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
}

export type P = Record<string, number>;

export interface FnDef {
  id: FnId;
  /** Вызов в GLSL с подставленными параметрами. */
  call: (p: P) => string;
  params: Param[];
  domain: [number, number];
  range: [number, number];
  f: (x: number, p: P) => number;
  /** Расчёт для конкретного x по шагам (строки для подписи под графиком). */
  steps: (x: number, p: P) => string[];
  /** Кривая для сравнения (пунктир). */
  ghost?: { label: string; f: (x: number, p: P) => number };
  /** Когда результат по спецификации не определён при этих параметрах (весь график). */
  undefinedWhen?: (p: P) => string | null;
  note: string;
}

/** Число для подписи: до 4 знаков, без хвостовых нулей. */
export function fmt(n: number, digits = 4): string {
  if (Number.isNaN(n)) return 'NaN';
  if (!Number.isFinite(n)) return n > 0 ? '+∞' : '−∞';
  const s = n.toFixed(digits).replace(/\.?0+$/, '');
  return (s === '-0' ? '0' : s).replace('-', '−');
}

/** Литерал float для GLSL: всегда с точкой (2 → 2.0). */
export function lit(n: number): string {
  const s = fmt(n, 2).replace('−', '-');
  return s.includes('.') ? s : `${s}.0`;
}

export const glslFloor = Math.floor;
export const glslFract = (x: number) => x - Math.floor(x);
export const glslMod = (x: number, y: number) => x - y * Math.floor(x / y);
export const glslClamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
export const glslMix = (a: number, b: number, t: number) => a * (1 - t) + b * t;
export const glslStep = (edge: number, x: number) => (x < edge ? 0 : 1);
export const glslSign = (x: number) => (x > 0 ? 1 : x < 0 ? -1 : 0);
export function glslSmoothstep(e0: number, e1: number, x: number) {
  const t = glslClamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}
/** pow по спецификации: не определён при x < 0 и при x = 0, y ≤ 0. */
export const glslPow = (x: number, y: number) => (x < 0 || (x === 0 && y <= 0) ? NaN : Math.pow(x, y));
export const glslLog = (x: number) => (x <= 0 ? NaN : Math.log(x));
export const glslSqrt = (x: number) => (x < 0 ? NaN : Math.sqrt(x));
/** Остаток как у оператора % в JavaScript: знак делимого (отбрасывание дроби). */
export const jsRem = (x: number, y: number) => x % y;

const TAU = Math.PI * 2;

export const FNS: Record<FnId, FnDef> = {
  step: {
    id: 'step',
    call: (p) => `step(${lit(p.edge)}, x)`,
    params: [{ key: 'edge', label: 'edge (порог)', min: -0.5, max: 1.5, step: 0.05, value: 0.5 }],
    domain: [-1, 2],
    range: [-0.5, 1.5],
    f: (x, p) => glslStep(p.edge, x),
    steps: (x, p) => [`x = ${fmt(x)} ${x < p.edge ? '<' : '≥'} edge = ${fmt(p.edge)} → ${x < p.edge ? '0' : '1'}`],
    ghost: { label: '1.0 − step(edge, x) — обратная ступенька', f: (x, p) => 1 - glslStep(p.edge, x) },
    note: 'Ровно на пороге (x = edge) результат 1: step возвращает 0 только при x < edge. Аргументы — сначала порог, потом x (частая ошибка — наоборот).',
  },
  smoothstep: {
    id: 'smoothstep',
    call: (p) => `smoothstep(${lit(p.e0)}, ${lit(p.e1)}, x)`,
    params: [
      { key: 'e0', label: 'edge0 (начало)', min: -0.5, max: 1.5, step: 0.05, value: 0.2 },
      { key: 'e1', label: 'edge1 (конец)', min: -0.5, max: 1.5, step: 0.05, value: 0.8 },
    ],
    domain: [-0.5, 1.5],
    range: [-0.5, 1.5],
    f: (x, p) => glslSmoothstep(p.e0, p.e1, x),
    steps: (x, p) => {
      const raw = (x - p.e0) / (p.e1 - p.e0);
      const t = glslClamp(raw, 0, 1);
      return [
        `t = clamp((x − edge0) / (edge1 − edge0), 0, 1) = clamp((${fmt(x)} − ${fmt(p.e0)}) / ${fmt(p.e1 - p.e0)}) = clamp(${fmt(raw)}) = ${fmt(t)}`,
        `3t² − 2t³ = ${fmt(3 * t * t)} − ${fmt(2 * t * t * t)} = ${fmt(t * t * (3 - 2 * t))}`,
      ];
    },
    ghost: { label: 'линейный переход clamp((x − e0)/(e1 − e0), 0, 1)', f: (x, p) => glslClamp((x - p.e0) / (p.e1 - p.e0), 0, 1) },
    undefinedWhen: (p) =>
      p.e0 >= p.e1
        ? 'edge0 ≥ edge1: по спецификации GLSL результат не определён. Многие видеокарты считают ту же формулу и дают перевёрнутую ступеньку (а при edge0 = edge1 — деление на ноль), но полагаться на это нельзя: пишите 1.0 − smoothstep(e1, e0, x).'
        : null,
    note: 'Включи «производную»: у smoothstep она равна 0 на обоих концах (6t − 6t² при t = 0 и t = 1), поэтому переход без излома. У линейного перехода (пунктир) на концах излом.',
  },
  fract: {
    id: 'fract',
    call: (p) => (p.s === 1 ? 'fract(x)' : `fract(x * ${lit(p.s)})`),
    params: [{ key: 's', label: 'масштаб s (повторов на единицу)', min: 0.5, max: 4, step: 0.5, value: 1 }],
    domain: [-2, 2],
    range: [-1.25, 1.5],
    f: (x, p) => glslFract(x * p.s),
    steps: (x, p) => {
      const v = x * p.s;
      return [
        ...(p.s === 1 ? [] : [`x · s = ${fmt(v)}`]),
        `floor(${fmt(v)}) = ${fmt(Math.floor(v))}`,
        `fract = ${fmt(v)} − (${fmt(Math.floor(v))}) = ${fmt(glslFract(v))}`,
      ];
    },
    ghost: { label: 'x % 1 в JavaScript (знак как у x)', f: (x, p) => jsRem(x * p.s, 1) },
    note: 'fract(x) = x − floor(x) всегда в [0, 1): пила идёт вверх и слева, и справа от нуля. JS-остаток (пунктир) слева от нуля уходит в минус — узор по разные стороны нуля получается разным.',
  },
  mod: {
    id: 'mod',
    call: (p) => `mod(x, ${lit(p.y)})`,
    params: [{ key: 'y', label: 'y (период)', min: 0.25, max: 2, step: 0.25, value: 1 }],
    domain: [-2, 2],
    range: [-2.25, 2.25],
    f: (x, p) => glslMod(x, p.y),
    steps: (x, p) => {
      const q = x / p.y;
      return [
        `x / y = ${fmt(x)} / ${fmt(p.y)} = ${fmt(q)}, floor → ${fmt(Math.floor(q))}`,
        `mod = x − y · floor(x / y) = ${fmt(x)} − ${fmt(p.y)} · (${fmt(Math.floor(q))}) = ${fmt(glslMod(x, p.y))}`,
        `для сравнения JS: ${fmt(x)} % ${fmt(p.y)} = ${fmt(jsRem(x, p.y))}`,
      ];
    },
    ghost: { label: 'x % y в JavaScript', f: (x, p) => jsRem(x, p.y) },
    note: 'mod в GLSL округляет частное вниз (floor), поэтому результат всегда в [0, y) при y > 0. JS-оператор % отбрасывает дробь (к нулю) — слева от нуля он отрицательный: mod(−0.5, 1.0) = 0.5, а −0.5 % 1 = −0.5.',
  },
  floor: {
    id: 'floor',
    call: () => 'floor(x)',
    params: [],
    domain: [-2.5, 2.5],
    range: [-3, 3],
    f: (x) => Math.floor(x),
    steps: (x) => [`floor(${fmt(x)}) = ${fmt(Math.floor(x))} — ближайшее целое не больше x`, `float(int(${fmt(x)})) = ${fmt(Math.trunc(x))} — отбрасывание дроби`],
    ghost: { label: 'float(int(x)) — отбросить дробь', f: (x) => Math.trunc(x) },
    note: 'floor всегда идёт вниз: floor(−1.5) = −2. Приведение int(x) отбрасывает дробь к нулю: int(−1.5) = −1. Для положительных они совпадают, для отрицательных — нет (пунктир).',
  },
  ceil: {
    id: 'ceil',
    call: () => 'ceil(x)',
    params: [],
    domain: [-2.5, 2.5],
    range: [-3, 3],
    f: (x) => Math.ceil(x),
    steps: (x) => [`ceil(${fmt(x)}) = ${fmt(Math.ceil(x))} — ближайшее целое не меньше x`],
    ghost: { label: 'floor(x)', f: (x) => Math.floor(x) },
    note: 'ceil — вверх, floor — вниз (пунктир). Для целого x они равны, иначе ceil = floor + 1. round(x) — к ближайшему; что делать с ровно .5, спецификация оставляет реализации (есть roundEven).',
  },
  clamp: {
    id: 'clamp',
    call: (p) => `clamp(x, ${lit(p.lo)}, ${lit(p.hi)})`,
    params: [
      { key: 'lo', label: 'minVal', min: -1, max: 1.5, step: 0.05, value: 0 },
      { key: 'hi', label: 'maxVal', min: -0.5, max: 2, step: 0.05, value: 1 },
    ],
    domain: [-1, 2],
    range: [-1, 2],
    f: (x, p) => glslClamp(x, p.lo, p.hi),
    steps: (x, p) => {
      const m = Math.max(x, p.lo);
      return [`max(x, minVal) = max(${fmt(x)}, ${fmt(p.lo)}) = ${fmt(m)}`, `min(…, maxVal) = min(${fmt(m)}, ${fmt(p.hi)}) = ${fmt(Math.min(m, p.hi))}`];
    },
    undefinedWhen: (p) => (p.lo > p.hi ? 'minVal > maxVal: по спецификации результат не определён (формула min(max(…)) дала бы везде maxVal).' : null),
    note: 'clamp(x, 0.0, 1.0) — «saturate» из HLSL: в GLSL отдельной функции нет. Внутри clamp — просто max, потом min.',
  },
  mix: {
    id: 'mix',
    call: (p) => `mix(${lit(p.a)}, ${lit(p.b)}, x)`,
    params: [
      { key: 'a', label: 'a (значение при x = 0)', min: -0.5, max: 1.5, step: 0.05, value: 0.2 },
      { key: 'b', label: 'b (значение при x = 1)', min: -0.5, max: 1.5, step: 0.05, value: 0.9 },
    ],
    domain: [-0.5, 1.5],
    range: [-0.5, 1.5],
    f: (x, p) => glslMix(p.a, p.b, x),
    steps: (x, p) => [`a·(1 − x) + b·x = ${fmt(p.a)}·${fmt(1 - x)} + ${fmt(p.b)}·${fmt(x)} = ${fmt(glslMix(p.a, p.b, x))}`],
    note: 'mix не ограничивает x: при x < 0 и x > 1 прямая продолжается дальше a и b (экстраполяция). Нужно остаться между a и b — mix(a, b, clamp(x, 0.0, 1.0)).',
  },
  min: {
    id: 'min',
    call: (p) => `min(x, ${lit(p.a)})`,
    params: [{ key: 'a', label: 'a', min: -1, max: 1.5, step: 0.05, value: 0.5 }],
    domain: [-1, 2],
    range: [-1, 2],
    f: (x, p) => Math.min(x, p.a),
    steps: (x, p) => [`min(${fmt(x)}, ${fmt(p.a)}) = ${fmt(Math.min(x, p.a))}`],
    ghost: { label: 'max(x, a)', f: (x, p) => Math.max(x, p.a) },
    note: 'min «срезает потолок» на высоте a, max (пунктир) — «пол». В SDF min двух расстояний — объединение фигур (урок 08).',
  },
  max: {
    id: 'max',
    call: (p) => `max(x, ${lit(p.a)})`,
    params: [{ key: 'a', label: 'a', min: -1, max: 1.5, step: 0.05, value: 0 }],
    domain: [-1, 2],
    range: [-1, 2],
    f: (x, p) => Math.max(x, p.a),
    steps: (x, p) => [`max(${fmt(x)}, ${fmt(p.a)}) = ${fmt(Math.max(x, p.a))}`],
    ghost: { label: 'min(x, a)', f: (x, p) => Math.min(x, p.a) },
    note: 'max(x, 0.0) отбрасывает отрицательное — так в освещении обрезают свет «из-за спины» (max(dot(n, l), 0.0)).',
  },
  abs: {
    id: 'abs',
    call: (p) => (p.c === 0 ? 'abs(x)' : `abs(x - ${lit(p.c)})`),
    params: [{ key: 'c', label: 'c (центр)', min: -1, max: 1, step: 0.05, value: 0 }],
    domain: [-2, 2],
    range: [-1, 2.5],
    f: (x, p) => Math.abs(x - p.c),
    steps: (x, p) => [`x − c = ${fmt(x - p.c)}`, `abs → ${fmt(Math.abs(x - p.c))} — расстояние от x до c`],
    note: 'abs(x − c) — расстояние до точки c на прямой: «галочка» с вершиной в c. Это одномерный SDF; отсюда же треугольная волна abs(2·fract(x) − 1).',
  },
  sign: {
    id: 'sign',
    call: () => 'sign(x)',
    params: [],
    domain: [-2, 2],
    range: [-1.5, 1.5],
    f: (x) => glslSign(x),
    steps: (x) => [`sign(${fmt(x)}) = ${fmt(glslSign(x))}`],
    note: 'sign(0.0) = 0, а не 1: «знак нуля» — ноль. Если нужно ±1 без нуля — 2.0 * step(0.0, x) - 1.0.',
  },
  pow: {
    id: 'pow',
    call: (p) => `pow(x, ${lit(p.k)})`,
    params: [{ key: 'k', label: 'y (степень)', min: 0.2, max: 5, step: 0.1, value: 2 }],
    domain: [-1, 2],
    range: [-0.5, 2.5],
    f: (x, p) => glslPow(x, p.k),
    steps: (x, p) =>
      x < 0
        ? [`x = ${fmt(x)} < 0: pow(x, y) не определён (спецификация), на GPU обычно NaN — считается как exp2(y · log2(x)), а log2 отрицательного числа нет`]
        : [`pow(${fmt(x)}, ${fmt(p.k)}) = exp2(${fmt(p.k)} · log2(${fmt(x)})) = ${fmt(glslPow(x, p.k))}`],
    note: 'Слева от нуля — «не определено» (штриховка), даже для целой степени: pow(−2.0, 2.0) — не 4. Квадрат отрицательного считайте как x * x, а «степень со знаком» — sign(x) * pow(abs(x), y).',
  },
  exp: {
    id: 'exp',
    call: (p) => (p.k === 1 ? 'exp(x)' : `exp(${lit(p.k)} * x)`),
    params: [{ key: 'k', label: 'k (скорость)', min: -4, max: 2, step: 0.25, value: -1 }],
    domain: [-2, 3],
    range: [-0.5, 3],
    f: (x, p) => Math.exp(p.k * x),
    steps: (x, p) => [`k · x = ${fmt(p.k * x)}`, `e^${fmt(p.k * x)} = ${fmt(Math.exp(p.k * x))}`],
    note: 'exp всегда > 0 и в нуле равна 1. При k < 0 — затухание: каждый шаг x на 1/|k| уменьшает значение в e ≈ 2.718 раза.',
  },
  log: {
    id: 'log',
    call: () => 'log(x)',
    params: [],
    domain: [-1, 4],
    range: [-3, 2],
    f: (x) => glslLog(x),
    steps: (x) => (x <= 0 ? [`x = ${fmt(x)} ≤ 0: log не определён`] : [`log(${fmt(x)}) = ${fmt(Math.log(x))} — такое t, что e^t = x`]),
    note: 'log — обратная к exp: log(1) = 0, к нулю уходит в −∞, при x ≤ 0 не определён. log2 и exp2 — то же по основанию 2 (на GPU они «родные», exp и log выражаются через них).',
  },
  sqrt: {
    id: 'sqrt',
    call: () => 'sqrt(x)',
    params: [],
    domain: [-1, 4],
    range: [-0.5, 2.5],
    f: (x) => glslSqrt(x),
    steps: (x) =>
      x < 0
        ? [`x = ${fmt(x)} < 0: sqrt не определён`]
        : [`sqrt(${fmt(x)}) = ${fmt(Math.sqrt(x))}`, `inversesqrt(${fmt(x)}) = 1 / sqrt = ${x === 0 ? '+∞' : fmt(1 / Math.sqrt(x))}`],
    ghost: { label: 'inversesqrt(x) = 1 / sqrt(x)', f: (x) => (x <= 0 ? NaN : 1 / Math.sqrt(x)) },
    note: 'sqrt(x) = pow(x, 0.5), при x < 0 не определён. inversesqrt (пунктир) — 1/√x одной инструкцией: так normalize делит вектор на длину.',
  },
  sin: {
    id: 'sin',
    call: (p) => `sin(TAU * ${lit(p.f)} * x + ${lit(p.ph)})`,
    params: [
      { key: 'f', label: 'частота (периодов на единицу x)', min: 0.5, max: 4, step: 0.5, value: 1 },
      { key: 'ph', label: 'фаза (радианы)', min: 0, max: 6.28, step: 0.01, value: 0 },
    ],
    domain: [-1, 1],
    range: [-1.5, 1.5],
    f: (x, p) => Math.sin(TAU * p.f * x + p.ph),
    steps: (x, p) => {
      const a = TAU * p.f * x + p.ph;
      return [`аргумент = 2π · ${fmt(p.f)} · ${fmt(x)} + ${fmt(p.ph)} = ${fmt(a)} рад`, `sin = ${fmt(Math.sin(a))}, cos = ${fmt(Math.cos(a))}`];
    },
    ghost: { label: 'cos (тот же аргумент)', f: (x, p) => Math.cos(TAU * p.f * x + p.ph) },
    note: 'Аргумент — в радианах, полный период — 2π ≈ 6.283. Синус от −1 до 1, на экране отрицательная половина — чёрная; для яркости берут 0.5 + 0.5 · sin(…). cos — тот же синус, сдвинутый на четверть периода.',
  },
};

export const GROUPS: { label: string; fns: FnId[] }[] = [
  { label: 'Пороги', fns: ['step', 'smoothstep'] },
  { label: 'Повторение и округление', fns: ['fract', 'mod', 'floor', 'ceil'] },
  { label: 'Ограничение и смешивание', fns: ['clamp', 'mix', 'min', 'max', 'abs', 'sign'] },
  { label: 'Степени, логарифм, волна', fns: ['pow', 'exp', 'log', 'sqrt', 'sin'] },
];

export const defaults = (def: FnDef): P => Object.fromEntries(def.params.map((p) => [p.key, p.value]));

/**
 * Точки кривой y = f(x) кусками: кусок рвётся там, где значение не определено (NaN, ∞) или прыгает больше чем на
 * `jump` (разрыв step, fract, floor). Каждый кусок — массив [x, y].
 */
export function sample(f: (x: number) => number, [x0, x1]: [number, number], n: number, jump: number): [number, number][][] {
  const out: [number, number][][] = [];
  let cur: [number, number][] = [];
  let prev = NaN;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const y = f(x);
    if (!Number.isFinite(y)) {
      if (cur.length) out.push(cur);
      cur = [];
      prev = NaN;
      continue;
    }
    if (cur.length && Math.abs(y - prev) > jump) {
      out.push(cur);
      cur = [];
    }
    cur.push([x, y]);
    prev = y;
  }
  if (cur.length) out.push(cur);
  return out;
}

/** Производная численно (центральная разность); в точке разрыва — NaN. */
export function derivative(f: (x: number) => number, h: number) {
  return (x: number) => {
    const a = f(x - h);
    const b = f(x + h);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
    const d = (b - a) / (2 * h);
    return Math.abs(d) > 1 / h / 4 ? NaN : d; // скачок даёт ~ (прыжок)/(2h) — это не производная, а разрыв
  };
}

/** Отрезки x, где функция не определена (NaN), — для штриховки. */
export function undefinedSpans(f: (x: number) => number, [x0, x1]: [number, number], n: number): [number, number][] {
  const spans: [number, number][] = [];
  let start: number | null = null;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    const bad = Number.isNaN(f(x));
    if (bad && start === null) start = x;
    if (!bad && start !== null) {
      spans.push([start, x]);
      start = null;
    }
  }
  if (start !== null) spans.push([start, x1]);
  return spans;
}
