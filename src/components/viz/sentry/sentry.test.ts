import { SourceMapConsumer } from 'source-map-js';
import { describe, expect, it } from 'vitest';
import {
  createSourceMapExercise,
  decodeVlqExercise,
  fingerprintExercise,
  parseStackExercise,
} from '../../../../content/28-observability/01-sentry-sourcemaps.ex';
import { BUNDLE_CODE, EVENTS, PROD_STACK, SHOP_MAP, SHOP_SOURCES, decodeVlq, fingerprint, groupEvents, parseMappings, parseStack, symbolicate } from './sentry';

const solution = <T,>(code: string, name: string) => new Function(`${code}\nreturn ${name};`)() as T;

describe('бандл и карта магазина', () => {
  it('позиции стека урока: 232, 307, 324', () => {
    expect(BUNDLE_CODE.length).toBe(362);
    expect(BUNDLE_CODE.slice(231, 236)).toBe('price');
    expect(BUNDLE_CODE.slice(306, 310)).toBe('c(t)');
    expect(BUNDLE_CODE.slice(323, 325)).toBe('l(');
  });

  it('карта совпадает с source-map-js во всех колонках строки', () => {
    const cons = new SourceMapConsumer({ ...SHOP_MAP, version: String(SHOP_MAP.version) });
    const lines = parseMappings(SHOP_MAP.mappings);
    const ref = solution<(m: unknown) => { originalPositionFor: (l: number, c: number) => unknown }>(createSourceMapExercise.solution, 'createSourceMap')(SHOP_MAP);
    for (let col = 0; col < BUNDLE_CODE.length; col++) {
      const lib = cons.originalPositionFor({ line: 1, column: col });
      const segs = lines[0].filter((s) => s.gCol <= col);
      const seg = segs[segs.length - 1];
      const mine = seg?.mapped ? { source: SHOP_MAP.sources[seg.src], line: seg.oLine + 1, column: seg.oCol, name: seg.name >= 0 ? SHOP_MAP.names[seg.name] : null } : null;
      expect(mine).toEqual(lib.source === null ? null : { source: lib.source, line: lib.line, column: lib.column, name: lib.name });
      expect(mine).toEqual(ref.originalPositionFor(1, col));
    }
  });

  it('записи указывают в исходники на нужные слова', () => {
    const lines = parseMappings(SHOP_MAP.mappings);
    const at = (col: number) => lines[0].filter((s) => s.gCol <= col).pop()!;
    const word = (col: number, len: number) => {
      const s = at(col);
      return SHOP_SOURCES[SHOP_MAP.sources[s.src]].split('\n')[s.oLine].slice(s.oCol, s.oCol + len);
    };
    expect(word(231, 5)).toBe('price');
    expect(word(306, 9)).toBe('cartTotal');
    expect(word(323, 8)).toBe('checkout');
    expect(lines[0][0]).toMatchObject({ text: 'A', mapped: false });
  });
});

describe('расшифровка стека', () => {
  it('parseStack и decodeVlq совпадают с эталонами задач', () => {
    const refParse = solution<(t: string) => unknown>(parseStackExercise.solution, 'parseStack');
    expect(parseStack(PROD_STACK)).toEqual(refParse(PROD_STACK));
    const refVlq = solution<(s: string) => number[]>(decodeVlqExercise.solution, 'decodeVlq');
    for (const seg of SHOP_MAP.mappings.split(/[;,]/).filter(Boolean)) expect(decodeVlq(seg)).toEqual(refVlq(seg));
  });

  it('стек урока → cartTotal cart.js:4:19, checkout main.js:6:10, анонимная main.js:9:13', () => {
    const s = symbolicate(PROD_STACK);
    expect(s.map((f) => [f.fnName, f.original?.source, f.original?.line, (f.original?.column ?? -2) + 1])).toEqual([
      ['cartTotal', 'src/cart.js', 4, 19],
      ['checkout', 'src/main.js', 6, 10],
      [null, 'src/main.js', 9, 13],
    ]);
    expect(s[0].mapCol).toBe(231);
  });
});

describe('группировка', () => {
  it('fingerprint совпадает с эталоном задачи на всех событиях', () => {
    const ref = solution<(e: unknown) => string>(fingerprintExercise.solution, 'fingerprint');
    for (const e of EVENTS) expect(fingerprint(e).key).toBe(ref(e));
  });

  it('по отпечатку — 5 проблем, по тексту — 4, и обе ошибки наивного способа видны', () => {
    const fp = groupEvents(EVENTS, 'fingerprint');
    expect(fp.map((i) => [i.ids.join(','), i.users.size])).toEqual([
      ['e1,e2,e3,e4,e5', 4],
      ['e6,e7', 2],
      ['e8', 1],
      ['e9', 1],
      ['e10', 1],
    ]);
    const text = groupEvents(EVENTS, 'text');
    expect(text.map((i) => i.ids.join(','))).toEqual(['e1,e2,e3,e4,e5,e8,e10', 'e6', 'e7', 'e9']);
  });
});
