// Сверка модели BlendViz с настоящим WebGL2 (Chrome без окна), холст 1×1:
// clearColor(dst) → настройки смешивания → треугольник на весь холст с цветом src → readPixels и getError.
// Все пары множителей S × D на нескольких цветах, blendFuncSeparate, все уравнения, предумноженный режим, примеры урока.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import { EQUATIONS, FACTORS, FS, GL_ENUM, PRESETS, VS, blendPixel, composite, DEFAULT_SETUP, PAGES, type Rgba, type Setup } from './blend';

afterAll(closeWebglChrome);

const CODE = (setups: Setup[]) => `const gl = canvas.getContext('webgl2', { antialias: false });
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const p = gl.createProgram();
gl.attachShader(p, sh(gl.VERTEX_SHADER, ${JSON.stringify(VS)}));
gl.attachShader(p, sh(gl.FRAGMENT_SHADER, ${JSON.stringify(FS)}));
gl.linkProgram(p);
if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
gl.useProgram(p);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const uColor = gl.getUniformLocation(p, 'uColor'), uPre = gl.getUniformLocation(p, 'uPremultiply');
const E = ${JSON.stringify(GL_ENUM)};
const got = [], px = new Uint8Array(4);
for (const s of ${JSON.stringify(setups)}) {
  gl.disable(gl.BLEND);
  gl.clearColor(...s.dst);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.blendFunc(gl.ONE, gl.ZERO);
  gl.blendEquation(gl.FUNC_ADD);
  gl.getError();
  if (s.blend) gl.enable(gl.BLEND);
  gl.blendColor(...s.constant);
  gl.blendEquation(E[s.equation]);
  if (s.separate) gl.blendFuncSeparate(E[s.srcRGB], E[s.dstRGB], E[s.srcA], E[s.dstA]);
  else gl.blendFunc(E[s.srcRGB], E[s.dstRGB]);
  const err = gl.getError();
  gl.uniform4f(uColor, ...s.src);
  gl.uniform1i(uPre, s.premultiply ? 1 : 0);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  got.push([...px, err]);
}`;

/** Байты с допуском 1 (видеокарта считает смешивание с фиксированной точкой), код ошибки — точно. */
const TESTS = (expected: number[][]) => `const TOL = 1; const exp = ${JSON.stringify(expected)};
it('пиксели', () => {
  expect(got.length).toBe(exp.length);
  const bad = [];
  got.forEach((p, i) => p.forEach((c, k) => { if (k < 4 ? Math.abs(c - exp[i][k]) > TOL : c !== exp[i][k]) bad.push(i + ': ' + p + ' вместо ' + exp[i]); }));
  expect(bad.slice(0, 5)).toEqual([]);
});`;

async function check(setups: Setup[]) {
  const expected = setups.map((s) => {
    const r = blendPixel(s);
    return [...r.bytes, r.error ? 0x0502 : 0];
  });
  const res = await chromeWebglTests(CODE(setups), TESTS(expected), [1, 1]);
  if (!res.tests?.length) return [`код не выполнился: ${JSON.stringify(res).slice(0, 300)}`];
  return res.tests.filter((t) => !t.passed).map((t) => t.error);
}

// Несколько пар цветов «фон, источник»: непрозрачный фон, полупрозрачный, прозрачный холст, «неровные» числа
const COLORS: { dst: Rgba; src: Rgba; constant: Rgba }[] = [
  { dst: [0, 0, 1, 1], src: [1, 0, 0, 0.5], constant: [0.2, 0.4, 0.6, 0.25] },
  { dst: [0.8, 0.4, 1, 0.6], src: [0.5, 0.25, 0.75, 0.3], constant: [0.9, 0.1, 0.5, 0.7] },
  { dst: [0, 0, 0, 0], src: [1, 0.4, 0.4, 0.5], constant: [0.35, 0.65, 0.05, 0.85] },
  { dst: [0.15, 0.95, 0.45, 0.35], src: [0.65, 0.05, 0.9, 0.8], constant: [0.5, 0.5, 0.5, 0.5] },
];

describe('blend: модель совпадает с WebGL2', () => {
  for (const [ci, col] of COLORS.entries())
    it(`все пары blendFunc, цвета ${ci + 1}`, async () => {
      const setups = FACTORS.flatMap((srcRGB) => FACTORS.map((dstRGB): Setup => ({ ...DEFAULT_SETUP, ...col, srcRGB, dstRGB })));
      expect(await check(setups)).toEqual([]);
    });

  it('blendFuncSeparate: множители альфы отдельно, запрет констант — только в паре цвета', async () => {
    const setups: Setup[] = [];
    for (const col of COLORS)
      for (const srcA of FACTORS)
        for (const dstA of ['ZERO', 'ONE_MINUS_SRC_ALPHA', 'CONSTANT_COLOR', 'DST_ALPHA'] as const)
          setups.push({ ...DEFAULT_SETUP, ...col, separate: true, srcRGB: 'CONSTANT_ALPHA', dstRGB: 'ONE_MINUS_SRC_COLOR', srcA, dstA });
    for (const col of COLORS)
      setups.push(
        { ...DEFAULT_SETUP, ...col, separate: true, srcRGB: 'CONSTANT_COLOR', dstRGB: 'ONE_MINUS_CONSTANT_ALPHA', srcA: 'ONE', dstA: 'ONE' },
        { ...DEFAULT_SETUP, ...col, separate: true, srcRGB: 'SRC_ALPHA', dstRGB: 'ONE', srcA: 'CONSTANT_COLOR', dstA: 'CONSTANT_ALPHA' },
      );
    expect(await check(setups)).toEqual([]);
  });

  it('уравнения, предумноженный цвет, выключенный BLEND', async () => {
    const setups: Setup[] = [];
    for (const col of COLORS)
      for (const equation of EQUATIONS)
        for (const [srcRGB, dstRGB] of [['ONE', 'ONE'], ['SRC_ALPHA', 'ONE_MINUS_SRC_ALPHA'], ['DST_COLOR', 'SRC_COLOR']] as const)
          for (const premultiply of [false, true])
            for (const blend of [true, false]) setups.push({ ...DEFAULT_SETUP, ...col, equation, srcRGB, dstRGB, premultiply, blend });
    expect(await check(setups)).toEqual([]);
  });

  it('примеры визуализации', async () => {
    expect(await check(PRESETS.map((p) => p.setup))).toEqual([]);
  });
});

describe('blend: числа из урока', () => {
  // Урок — байты Chrome; модель на границе .5 может отличаться на 1 («экран»: 230, 179 против 229, 178)
  for (const p of PRESETS)
    it(p.label, () => blendPixel(p.setup).bytes.forEach((b, k) => expect(Math.abs(b - p.expect[k])).toBeLessThanOrEqual(1)));
  it('страница: (128, 0, 0, 128) на белой', () => {
    expect(composite([128, 0, 0, 128], PAGES.white, true)).toEqual([255, 127, 127]);
    expect(composite([128, 0, 0, 128], PAGES.white, false)).toEqual([191, 127, 127]);
  });
  it('страница: прозрачный холст, blendFunc и separate', () => {
    const page = (id: string) => composite(blendPixel(PRESETS.find((p) => p.id === id)!.setup).bytes, PAGES.white, true);
    expect(page('canvasBad')).toEqual([255, 242, 242]);
    expect(page('canvasSep')).toEqual([255, 178, 178]);
    expect(page('premult')).toEqual([255, 178, 178]);
  });
});
