import { describe, expect, it } from 'vitest';
import { decode, exactValue, fromBits, neighbor, sumRounding, toBits, toHex } from './float64';
import { show, traceLooseEqual, traceStrictEqual } from './coercion';
import { SCENARIOS, runScenario } from './scopes';
import { loopCode, loopOutput, loopSteps, type LoopMode } from './loopenv';
import { SCENE, THIS_CASES, resolveThis, type ThisKey, type ThisMode } from './thisres';

describe('float64', () => {
  it('биты и обратно', () => {
    for (const x of [0.1, -2.5, 1, 2 ** 53, Number.MIN_VALUE, Number.MAX_VALUE, Infinity, -0]) {
      expect(Object.is(fromBits(toBits(x)), x)).toBe(true);
    }
    expect(Number.isNaN(fromBits(toBits(NaN)))).toBe(true);
    expect(toHex(toBits(0.3))).toBe('0x3FD3333333333333');
    expect(toHex(toBits(0.1 + 0.2))).toBe('0x3FD3333333333334');
  });
  it('поля: 5 = 1,01₂ × 2²', () => {
    const d = decode(toBits(5));
    expect(d).toMatchObject({ sign: 0, stored: 1025, power: 2, kind: 'normal' });
    expect(d.frac).toBe(1n << 50n); // 0100…0
    expect(decode(toBits(-0)).kind).toBe('zero');
    expect(decode(toBits(Number.MIN_VALUE)).kind).toBe('subnormal');
    expect(decode(toBits(-Infinity))).toMatchObject({ sign: 1, kind: 'inf' });
  });
  it('точное значение', () => {
    expect(exactValue(0.1)).toBe('0.1000000000000000055511151231257827021181583404541015625');
    expect(exactValue(0.5)).toBe('0.5');
    expect(exactValue(2 ** 60)).toBe(String(2n ** 60n));
    expect(exactValue(-0.75)).toBe('-0.75');
  });
  it('соседи', () => {
    expect(neighbor(1, 1)).toBe(1 + Number.EPSILON);
    expect(neighbor(0.3, 1)).toBe(0.1 + 0.2);
    expect(neighbor(-1, -1)).toBe(-1 - Number.EPSILON);
    expect(neighbor(0, -1)).toBe(-Number.MIN_VALUE);
    expect(neighbor(2 ** 53, 1)).toBe(2 ** 53 + 2);
  });
  it('0.1 + 0.2: числа из урока', () => {
    const r = sumRounding(0.1, 0.2);
    expect(r.unitExp).toBe(-55);
    expect(r.a).toBe(3602879701896397n);
    expect(r.b).toBe(7205759403792794n);
    expect(r.exact).toBe(10808639105689191n);
    expect(r.loUnits).toBe(10808639105689190n);
    expect(r.hiUnits).toBe(10808639105689192n);
    expect(r.lo).toBe(0.3);
    expect(r.tie).toBe(true);
    expect(r.chosen).toBe('hi');
    expect(r.loSignificand).toBe(5404319552844595n);
    expect(r.hiSignificand).toBe(5404319552844596n);
  });
  it('MAX_SAFE_INTEGER + 2 — ничья, выбирается 2^53', () => {
    const r = sumRounding(Number.MAX_SAFE_INTEGER, 2);
    expect(r.tie).toBe(true);
    expect(r.chosen).toBe('lo');
    expect(r.result).toBe(2 ** 53);
    expect(r.loSignificand % 2n).toBe(0n);
  });
  it('точная сумма и не-ничья', () => {
    expect(sumRounding(0.5, 0.25).chosen).toBe('exact');
    const r = sumRounding(0.1, 0.7);
    expect(r.tie).toBe(false);
    expect(r.result).toBe(0.1 + 0.7);
    // выбран ближайший
    const dLo = r.exact - r.loUnits;
    const dHi = r.hiUnits - r.exact;
    expect(r.chosen === 'lo' ? dLo < dHi : dHi < dLo).toBe(true);
  });
  it('на случайных парах результат совпадает с JS', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 300; i++) {
      const a = (rnd() - 0.5) * 10 ** Math.floor(rnd() * 8 - 4);
      const b = (rnd() - 0.5) * 10 ** Math.floor(rnd() * 8 - 4);
      const r = sumRounding(a, b);
      const pick = r.chosen === 'hi' ? r.hi : r.lo;
      expect(pick).toBe(a + b);
      expect(r.loUnits <= r.exact && r.exact <= r.hiUnits).toBe(true);
    }
  });
});

describe('coercion', () => {
  const pool: unknown[] = [
    [], {}, '', '0', '1', ' 1 ', 'abc', 0, -0, 1, NaN, false, true, null, undefined,
    [0], [1], [1, 2], 0n, 1n, Symbol.iterator, { valueOf: () => 1 }, new Date(0),
  ];
  it('совпадает с настоящим == и === на всех парах', () => {
    for (const x of pool) {
      for (const y of pool) {
        // eslint-disable-next-line eqeqeq
        expect(traceLooseEqual(x, y).result, `${show(x)} == ${show(y)}`).toBe(x == y);
        expect(traceStrictEqual(x, y).result).toBe(x === y);
      }
    }
  });
  it('цепочки правил из урока', () => {
    const rules = (x: unknown, y: unknown) => traceLooseEqual(x, y).steps.map((s) => s.rule);
    expect(rules([], false)).toEqual([5, 6, 3, 1]);
    expect(rules('0', false)).toEqual([5, 3, 1]);
    expect(rules(null, 0)).toEqual([8]);
    expect(rules(null, undefined)).toEqual([2]);
    expect(rules([1], 1)).toEqual([6, 3, 1]);
    expect(rules(1n, '1')).toEqual([4, 1]);
  });
  it('пояснение ToPrimitive называет метод', () => {
    const t = traceLooseEqual([], '');
    expect(t.steps[0].text).toMatch('valueOf() вернул сам объект');
    expect(t.steps[0].text).toMatch("toString() вернул ''");
  });
});

describe('scopes: две фазы', () => {
  for (const sc of SCENARIOS) {
    it(`${sc.id}: вывод модели совпадает с настоящим запуском`, () => {
      const real: string[] = [];
      new Function('console', sc.code)({ log: (v: unknown) => real.push(String(v)) });
      const steps = runScenario(sc);
      expect(steps[steps.length - 1].out).toEqual(real);
    });
  }
  it('после фазы создания: var = undefined, function = ƒ, let = TDZ', () => {
    const st = runScenario(SCENARIOS[0])[1];
    expect(st.phase).toBe('создание');
    const cell = (n: string) => st.env.find((e) => e.name === n)!.cell;
    expect(cell('a')).toEqual({ state: 'undefined' });
    expect(cell('f')).toEqual({ state: 'value', text: 'ƒ' });
    expect(cell('b')).toEqual({ state: 'tdz' });
  });
  it('TDZ: поиск останавливается на локальной x, а не уходит во внешнюю', () => {
    const sh = SCENARIOS.find((s) => s.id === 'shadow')!;
    const st = runScenario(sh).find((x) => x.caught)!;
    expect(st.hit).toEqual({ name: 'x', where: 'inner', status: 'tdz' });
  });
});

describe('loopenv: окружения цикла', () => {
  const modes: LoopMode[] = ['var', 'let', 'outer'];
  for (const mode of modes) {
    for (let n = 1; n <= 6; n++) {
      it(`${mode}, n = ${n}: колбэки печатают то же, что настоящий код`, () => {
        const cbs: (() => void)[] = [];
        const real: string[] = [];
        new Function('setTimeout', 'console', loopCode(mode, n))((f: () => void) => cbs.push(f), { log: (v: unknown) => real.push(String(v)) });
        cbs.forEach((f) => f());
        expect(loopOutput(mode, n)).toEqual(real);
      });
    }
  }
  it('let: окружения E0..En со значениями 0..n, у колбэка k своё окружение', () => {
    const last = loopSteps('let', 3).at(-1)!;
    expect(last.envs.map((e) => [e.id, e.i])).toEqual([['E0', 0], ['E1', 1], ['E2', 2], ['E3', 3]]);
    expect(last.callbacks).toEqual(['E0', 'E1', 'E2']);
  });
  it('var: одно окружение, все колбэки на нём', () => {
    const last = loopSteps('var', 3).at(-1)!;
    expect(last.envs).toEqual([{ id: 'E', i: 3 }]);
    expect(last.callbacks).toEqual(['E', 'E', 'E']);
  });
});

describe('thisres: модель против настоящего запуска', () => {
  function run(pre: string, expr: string, mode: ThisMode): ThisKey {
    const body = (mode === 'strict' ? "'use strict';\n" : '') + SCENE + '\n' + pre + '\nreturn [(' + expr + '), a, b];';
    // Верхний уровень: модуль — this undefined, скрипт — globalThis.
    const [v, a, b] = new Function(body).call(mode === 'strict' ? undefined : globalThis);
    if (v === a) return 'a';
    if (v === b) return 'b';
    if (v === globalThis) return 'globalThis';
    if (v === undefined) return 'undefined';
    if (v === null) return 'null';
    if (v === 5) return '5';
    if (v instanceof Number && v.valueOf() === 5) return 'Number{5}';
    if (Array.isArray(v) && v[0] === a.who) return 'array';
    if (v && typeof v === 'object' && Object.getPrototypeOf(v).constructor?.name === 'who') return 'new';
    throw new Error('неизвестное значение: ' + String(v));
  }
  for (const mode of ['strict', 'sloppy'] as const) {
    for (const c of THIS_CASES) {
      it(`${mode}: ${c.expr}`, () => {
        expect(resolveThis(c, mode).final).toBe(run(c.pre ?? '', c.expr, mode));
      });
    }
  }
});
