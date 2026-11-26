// Сверка модели TexelSamplingViz с настоящим WebGL2 (Chrome без окна).
// Часть 1: картинка 2×2, все сочетания фильтра и wrap по S и T, сотня точек в области −1…2 (с шагом 1/256, как у
// перетаскивания) — texture() в точке через «зонд» шейдера FS_VIEW, цвет читается readPixels.
// Часть 2: шахматка 16×16 с generateMipmap на холсте 4×4 — каждый уровень вручную (BASE_LEVEL = MAX_LEVEL),
// оба фильтра, сдвиги; и уровни, выбранные видеокартой.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import {
  CHECKER,
  CHECKER_BYTES,
  FILTERS,
  FS_MIP,
  FS_VIEW,
  MIP_LEVELS,
  MIP_PIXELS,
  PRESETS,
  SHIFTS,
  TEX_BYTES,
  VS,
  WRAPS,
  mipResult,
  sample2x2,
  snap,
  type MipMode,
} from './texelsampling';

afterAll(closeWebglChrome);

const SH = `const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const makeProgram = (fs) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, ${JSON.stringify(VS)}));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };`;

/** Пиксели с допуском в 1 (у видеокарты веса LINEAR и округление — с фиксированной точкой). */
const TESTS = (expected: number[][]) => `const exp = ${JSON.stringify(expected)};
it('пиксели', () => {
  expect(got.length).toBe(exp.length);
  const bad = [];
  got.forEach((p, i) => p.forEach((c, k) => { if (Math.abs(c - exp[i][k]) > 1) bad.push(i + ': ' + p + ' вместо ' + exp[i]); }));
  expect(bad.slice(0, 5)).toEqual([]);
});`;

async function run(code: string, expected: number[][], size: [number, number]) {
  const res = await chromeWebglTests(code, TESTS(expected), size);
  if (!res.tests?.length) return [`код не выполнился: ${JSON.stringify(res).slice(0, 300)}`];
  return res.tests.filter((t) => !t.passed).map((t) => t.error);
}

// Точки: «неровная» сетка по всей области + точки из пресетов
const POINTS: [number, number][] = [];
for (let a = 0; a < 11; a++) for (let b = 0; b < 9; b++) POINTS.push([snap(-1 + (a * 3) / 10.7 + 0.013), snap(-1 + (b * 3) / 8.3 + 0.021)]);
for (const p of PRESETS) POINTS.push([p.setup.u, p.setup.v]);

describe('texelsampling: картинка 2×2 совпадает с WebGL2', () => {
  for (const filter of FILTERS)
    for (const wrapS of WRAPS)
      for (const wrapT of WRAPS)
        it(`${filter}, S ${wrapS}, T ${wrapT}`, async () => {
          const expected = POINTS.map(([u, v]) => sample2x2(u, v, filter, wrapS, wrapT).color);
          const code = `const gl = canvas.getContext('webgl2', { antialias: false });
${SH}
const program = makeProgram(${JSON.stringify(FS_VIEW)});
gl.useProgram(program);
gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
const tex = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, tex);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(${JSON.stringify(TEX_BYTES)}));
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.${filter});
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.${filter});
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.${wrapS});
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.${wrapT});
gl.uniform1i(gl.getUniformLocation(program, 'uProbe'), 1);
const uPoint = gl.getUniformLocation(program, 'uPoint');
gl.viewport(0, 0, 1, 1);
const got = [], px = new Uint8Array(4);
for (const [u, v] of ${JSON.stringify(POINTS)}) {
  gl.uniform2f(uPoint, u, v);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  got.push([...px]);
}`;
          expect(await run(code, expected, [1, 1])).toEqual([]);
        });
});

const MODES: MipMode[] = [
  ...Array.from({ length: MIP_LEVELS }, (_, level) => FILTERS.map((filter): MipMode => ({ kind: 'level', level, filter }))).flat(),
  { kind: 'auto', min: 'NEAREST_MIPMAP_NEAREST' },
  { kind: 'auto', min: 'LINEAR_MIPMAP_LINEAR' },
];

describe('texelsampling: шахматка 16×16 в 4×4 и mip-уровни совпадают с WebGL2', () => {
  for (const mode of MODES)
    it(mode.kind === 'level' ? `уровень ${mode.level}, ${mode.filter}` : mode.min, async () => {
      const expected = SHIFTS.flatMap((s) => mipResult(mode, s).flat());
      const params =
        mode.kind === 'level'
          ? `gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_BASE_LEVEL, ${mode.level});
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, ${mode.level});
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.${mode.filter});
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.${mode.filter});`
          : `gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.${mode.min});
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);`;
      const code = `const gl = canvas.getContext('webgl2', { antialias: false });
${SH}
const program = makeProgram(${JSON.stringify(FS_MIP)});
gl.useProgram(program);
const tex = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, tex);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, ${CHECKER}, ${CHECKER}, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(${JSON.stringify(CHECKER_BYTES)}));
gl.generateMipmap(gl.TEXTURE_2D);
${params}
const uShift = gl.getUniformLocation(program, 'uShift');
gl.viewport(0, 0, ${MIP_PIXELS}, ${MIP_PIXELS});
const got = [], px = new Uint8Array(4 * ${MIP_PIXELS * MIP_PIXELS});
for (const s of ${JSON.stringify(SHIFTS)}) {
  gl.uniform1f(uShift, s / ${CHECKER});
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.readPixels(0, 0, ${MIP_PIXELS}, ${MIP_PIXELS}, gl.RGBA, gl.UNSIGNED_BYTE, px);
  for (let i = 0; i < ${MIP_PIXELS * MIP_PIXELS}; i++) got.push([...px.slice(4 * i, 4 * i + 4)]);
}`;
      expect(await run(code, expected, [MIP_PIXELS, MIP_PIXELS])).toEqual([]);
    });
});

describe('texelsampling: числа из урока', () => {
  it('центр 2×2, LINEAR', () => expect(sample2x2(0.5, 0.5, 'LINEAR', 'REPEAT', 'REPEAT').color).toEqual([128, 128, 64, 255]));
  it('край x = 0: CLAMP и REPEAT', () => {
    expect(sample2x2(1 / 128, 33 / 128, 'LINEAR', 'CLAMP_TO_EDGE', 'CLAMP_TO_EDGE').color).toEqual([251, 0, 4, 255]);
    expect(sample2x2(1 / 128, 33 / 128, 'LINEAR', 'REPEAT', 'REPEAT').color).toEqual([131, 124, 2, 255]);
  });
  it('шахматка: NEAREST на уровне 0 — чёрный, уровень 2 — серый', () => {
    expect(mipResult({ kind: 'level', level: 0, filter: 'NEAREST' }, 0).flat().every((c) => c[0] === 0)).toBe(true);
    expect(mipResult({ kind: 'auto', min: 'NEAREST_MIPMAP_NEAREST' }, 0).flat().every((c) => c[0] === 128)).toBe(true);
  });
});
