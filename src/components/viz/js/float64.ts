/** Модель числа double (IEEE 754, 64 бита) для IEEE754Viz: биты, разбор полей, точное значение, округление суммы. */

export type FloatKind = 'zero' | 'subnormal' | 'normal' | 'inf' | 'nan';

const dv = new DataView(new ArrayBuffer(8));

/** 64 символа '0'/'1': знак, 11 бит порядка, 52 бита дробной части. */
export function toBits(x: number): string {
  dv.setFloat64(0, x);
  let s = '';
  for (let i = 0; i < 8; i++) s += dv.getUint8(i).toString(2).padStart(8, '0');
  return s;
}

export function fromBits(bits: string): number {
  for (let i = 0; i < 8; i++) dv.setUint8(i, parseInt(bits.slice(i * 8, i * 8 + 8), 2));
  return dv.getFloat64(0);
}

export function toHex(bits: string): string {
  return '0x' + BigInt('0b' + bits).toString(16).toUpperCase().padStart(16, '0');
}

export interface Decoded {
  sign: 0 | 1;
  /** Хранимый порядок E (0…2047). */
  stored: number;
  /** Настоящая степень двойки: E − 1023 (у субнормальных −1022). */
  power: number;
  /** 52 бита дробной части как целое. */
  frac: bigint;
  /** Мантисса целиком — 53-битное целое со скрытой единицей (у субнормальных без неё). */
  significand: bigint;
  kind: FloatKind;
}

export function decode(bits: string): Decoded {
  const sign = bits[0] === '1' ? 1 : 0;
  const stored = parseInt(bits.slice(1, 12), 2);
  const frac = BigInt('0b' + bits.slice(12));
  let kind: FloatKind;
  if (stored === 2047) kind = frac === 0n ? 'inf' : 'nan';
  else if (stored === 0) kind = frac === 0n ? 'zero' : 'subnormal';
  else kind = 'normal';
  const power = stored === 0 ? -1022 : stored - 1023;
  const significand = kind === 'normal' ? (1n << 52n) | frac : frac;
  return { sign, stored, power, frac, significand, kind };
}

/** Точное значение конечного числа: num × 2^exp (num со знаком, целое). */
export function exactParts(x: number): { num: bigint; exp: number } {
  if (!Number.isFinite(x)) throw new RangeError('только конечные числа');
  const d = decode(toBits(x));
  return { num: d.sign ? -d.significand : d.significand, exp: d.power - 52 };
}

/** Десятичная запись num × 2^exp — точная, без округления. */
export function exactDecimal(num: bigint, exp: number): string {
  const neg = num < 0n;
  const abs = neg ? -num : num;
  let out: string;
  if (exp >= 0) out = (abs << BigInt(exp)).toString();
  else {
    const n = -exp;
    // num / 2^n = num × 5^n / 10^n
    const digits = (abs * 5n ** BigInt(n)).toString().padStart(n + 1, '0');
    const int = digits.slice(0, digits.length - n);
    const fr = digits.slice(digits.length - n).replace(/0+$/, '');
    out = fr ? `${int}.${fr}` : int;
  }
  return (neg && abs !== 0n ? '-' : '') + out;
}

/** Точное десятичное значение числа (для NaN и бесконечностей — их имя). */
export function exactValue(x: number): string {
  if (Number.isNaN(x)) return 'NaN';
  if (!Number.isFinite(x)) return x > 0 ? 'Infinity' : '-Infinity';
  if (Object.is(x, -0)) return '-0';
  const p = exactParts(x);
  return exactDecimal(p.num, p.exp);
}

/** Соседнее представимое число: dir = 1 — больше, −1 — меньше. */
export function neighbor(x: number, dir: 1 | -1): number {
  if (Number.isNaN(x)) return NaN;
  if (x === 0) return dir * Number.MIN_VALUE;
  if (!Number.isFinite(x)) return (x > 0) === dir > 0 ? x : dir > 0 ? -Number.MAX_VALUE : Number.MAX_VALUE;
  const b = BigInt('0b' + toBits(x));
  const away = x > 0 === dir > 0; // удаляемся от нуля — модуль растёт
  const nb = away ? b + 1n : b - 1n;
  return fromBits(nb.toString(2).padStart(64, '0'));
}

export interface SumRounding {
  /** Единица счёта u = 2^unitExp: в ней все числа ниже — целые. */
  unitExp: number;
  a: bigint;
  b: bigint;
  /** Точная (математическая) сумма в единицах u. */
  exact: bigint;
  /** Ближайшие представимые снизу и сверху (совпадают, если сумма представима точно). */
  lo: number;
  hi: number;
  loUnits: bigint;
  hiUnits: bigint;
  /** Мантиссы соседей (53-битные целые) — по их чётности решается ничья. */
  loSignificand: bigint;
  hiSignificand: bigint;
  /** Что получилось в JS: a + b. */
  result: number;
  chosen: 'exact' | 'lo' | 'hi';
  tie: boolean;
}

/** Разбор округления суммы a + b: точная сумма, два соседа, ничья и правило «к чётной». */
export function sumRounding(a: number, b: number): SumRounding {
  const result = a + b;
  if (!Number.isFinite(a) || !Number.isFinite(b) || !Number.isFinite(result)) {
    throw new RangeError('нужны конечные числа и конечная сумма');
  }
  const pa = exactParts(a);
  const pb = exactParts(b);
  const pr = exactParts(result);
  let e0 = Math.min(pa.exp, pb.exp, pr.exp);
  const at = (p: { num: bigint; exp: number }, e: number) => p.num << BigInt(p.exp - e);
  const exactAt = (e: number) => at(pa, e) + at(pb, e);
  const exact0 = exactAt(e0);
  const r0 = at(pr, e0);
  let lo = result;
  let hi = result;
  let chosen: SumRounding['chosen'] = 'exact';
  if (exact0 > r0) {
    hi = neighbor(result, 1);
    chosen = 'lo';
  } else if (exact0 < r0) {
    lo = neighbor(result, -1);
    chosen = 'hi';
  }
  const pl = exactParts(lo);
  const ph = exactParts(hi);
  e0 = Math.min(e0, pl.exp, ph.exp);
  let vals = [at(pa, e0), at(pb, e0), exactAt(e0), at(pl, e0), at(ph, e0)];
  // укрупняем единицу, пока все числа чётные: так числа короче
  while (vals.some((v) => v !== 0n) && vals.every((v) => v % 2n === 0n)) {
    vals = vals.map((v) => v / 2n);
    e0++;
  }
  const [ua, ub, ue, ul, uh] = vals;
  return {
    unitExp: e0,
    a: ua,
    b: ub,
    exact: ue,
    lo,
    hi,
    loUnits: ul,
    hiUnits: uh,
    loSignificand: decode(toBits(lo)).significand,
    hiSignificand: decode(toBits(hi)).significand,
    result,
    chosen,
    tie: chosen !== 'exact' && ue * 2n === ul + uh,
  };
}

/** Группировка цифр по три: 3602879701896397 → «3 602 879 701 896 397». */
export function groupDigits(n: bigint | string): string {
  const s = String(n);
  const neg = s.startsWith('-');
  const d = neg ? s.slice(1) : s;
  return (neg ? '−' : '') + d.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
