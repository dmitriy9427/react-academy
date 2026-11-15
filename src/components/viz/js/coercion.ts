/** Пошаговый IsLooselyEqual (==) по ECMA-262 для CoercionGrid: какие правила 1–8 применились и с какими значениями. */

export const RULES: { n: number; when: string; what: string }[] = [
  { n: 1, when: 'одинаковый тип', what: 'как ===' },
  { n: 2, when: 'null и undefined', what: 'true' },
  { n: 3, when: 'число и строка', what: 'строку в число, заново' },
  { n: 4, when: 'BigInt и строка', what: 'строку в BigInt, заново' },
  { n: 5, when: 'один — boolean', what: 'boolean в число, заново' },
  { n: 6, when: 'объект и примитив', what: 'ToPrimitive, заново' },
  { n: 7, when: 'BigInt и число', what: 'по математическому значению' },
  { n: 8, when: 'всё остальное', what: 'false' },
];

export interface EqStep {
  rule: number;
  /** Пара на входе шага. */
  x: unknown;
  y: unknown;
  text: string;
}

export interface EqTrace {
  steps: EqStep[];
  result: boolean;
}

const isObject = (v: unknown): v is object => (typeof v === 'object' && v !== null) || typeof v === 'function';
const kind = (v: unknown) => (v === null ? 'null' : isObject(v) ? 'object' : typeof v);

/** Короткая запись значения так, как её пишут в коде. */
export function show(v: unknown): string {
  if (typeof v === 'string') return `'${v}'`;
  if (typeof v === 'bigint') return `${v}n`;
  if (typeof v === 'symbol') return v.toString();
  if (Object.is(v, -0)) return '-0';
  if (Array.isArray(v)) return `[${v.map(show).join(', ')}]`;
  if (typeof v === 'function') return 'function';
  if (isObject(v)) return Object.keys(v).length ? '{…}' : '{}';
  return String(v);
}

/** ToPrimitive с подсказкой default и объяснением, какой метод дал ответ. */
export function toPrimitiveTraced(obj: object): { value: unknown; how: string } {
  const o = obj as Record<PropertyKey, unknown>;
  const exotic = o[Symbol.toPrimitive];
  if (typeof exotic === 'function') {
    const value = exotic.call(obj, 'default');
    return { value, how: `Symbol.toPrimitive('default') вернул ${show(value)}` };
  }
  const parts: string[] = [];
  for (const name of ['valueOf', 'toString']) {
    const m = o[name];
    if (typeof m !== 'function') continue;
    const r = m.call(obj);
    if (isObject(r)) {
      parts.push(`${name}() вернул сам объект — не примитив`);
      continue;
    }
    parts.push(`${name}() вернул ${show(r)}`);
    return { value: r, how: parts.join('; ') };
  }
  throw new TypeError('Нельзя превратить объект в примитив');
}

function stringToBigInt(s: string): bigint | undefined {
  try {
    return BigInt(s);
  } catch {
    return undefined;
  }
}

/** x == y по шагам. */
export function traceLooseEqual(x0: unknown, y0: unknown): EqTrace {
  const steps: EqStep[] = [];
  let x = x0;
  let y = y0;
  for (let guard = 0; guard < 10; guard++) {
    const kx = kind(x);
    const ky = kind(y);
    const push = (rule: number, text: string) => steps.push({ rule, x, y, text });
    if (kx === ky) {
      const r = x === y;
      let why = r ? 'значения совпали' : 'значения разные';
      if (kx === 'object') why = r ? 'это один и тот же объект' : 'два разных объекта — разные ссылки';
      else if (Number.isNaN(x)) why = 'NaN не равен ничему, даже себе';
      push(1, `тип одинаковый (${kx}) — сравниваем как ===: ${why}`);
      return { steps, result: r };
    }
    if ((kx === 'null' && ky === 'undefined') || (kx === 'undefined' && ky === 'null')) {
      push(2, 'null и undefined равны только друг другу');
      return { steps, result: true };
    }
    if (kx === 'number' && ky === 'string') {
      const n = Number(y);
      push(3, `строку в число: ${show(y)} → ${show(n)}`);
      y = n;
      continue;
    }
    if (kx === 'string' && ky === 'number') {
      const n = Number(x);
      push(3, `строку в число: ${show(x)} → ${show(n)}`);
      x = n;
      continue;
    }
    if ((kx === 'bigint' && ky === 'string') || (kx === 'string' && ky === 'bigint')) {
      const s = (kx === 'string' ? x : y) as string;
      const n = stringToBigInt(s);
      if (n === undefined) {
        push(4, `строка ${show(s)} не превращается в BigInt — равенства нет`);
        return { steps, result: false };
      }
      push(4, `строку в BigInt: ${show(s)} → ${show(n)}`);
      if (kx === 'string') x = n;
      else y = n;
      continue;
    }
    if (kx === 'boolean' || ky === 'boolean') {
      const b = (kx === 'boolean' ? x : y) as boolean;
      push(5, `boolean в число: ${show(b)} → ${Number(b)}`);
      if (kx === 'boolean') x = Number(b);
      else y = Number(b);
      continue;
    }
    const prim = (k: string) => k === 'string' || k === 'number' || k === 'bigint' || k === 'symbol';
    if ((kx === 'object' && prim(ky)) || (prim(kx) && ky === 'object')) {
      const objIsX = kx === 'object';
      const { value, how } = toPrimitiveTraced((objIsX ? x : y) as object);
      push(6, `объект в примитив: ${show(objIsX ? x : y)} → ${show(value)} (${how})`);
      if (objIsX) x = value;
      else y = value;
      continue;
    }
    if ((kx === 'bigint' && ky === 'number') || (kx === 'number' && ky === 'bigint')) {
      const big = (kx === 'bigint' ? x : y) as bigint;
      const num = (kx === 'number' ? x : y) as number;
      const r = Number.isInteger(num) && BigInt(num) === big;
      push(7, `BigInt и число сравниваются как математические значения: ${r ? 'равны' : 'не равны'}`);
      return { steps, result: r };
    }
    let why = 'ни одно правило не подошло';
    if (kx === 'null' || kx === 'undefined' || ky === 'null' || ky === 'undefined') {
      why = 'null и undefined ни во что не превращаются, кроме пары друг с другом';
    }
    push(8, `${why} — false`);
    return { steps, result: false };
  }
  throw new Error('слишком длинная цепочка');
}

/** x === y с объяснением одной строкой. */
export function traceStrictEqual(x: unknown, y: unknown): EqTrace {
  const kx = kind(x);
  const ky = kind(y);
  const r = x === y;
  let text: string;
  if (kx !== ky) text = `типы разные (${kx} и ${ky}) — сразу false, ничего не приводится`;
  else if (kx === 'object') text = r ? 'один и тот же объект' : 'два разных объекта — разные ссылки';
  else if (Number.isNaN(x)) text = 'NaN не равен ничему, даже себе';
  else text = r ? `тип один (${kx}), значения совпали` : `тип один (${kx}), значения разные`;
  return { steps: [{ rule: 0, x, y, text }], result: r };
}
