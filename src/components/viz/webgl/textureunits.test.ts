// Сверка модели TextureUnitsViz с настоящим WebGL2 (Chrome без окна): те же вызовы, после каждого — флаг ошибки,
// текущий юнит, привязки юнитов 0…7, значения сэмплеров и восемь пикселей результата base × mask.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import {
  ERROR_BUTTONS,
  GRID_COLS,
  GRID_ROWS,
  PRESETS,
  SETUP_CODE,
  SHOWN_UNITS,
  TEX_IDS,
  callToCode,
  resultGrid,
  runCalls,
  type TexCall,
} from './textureunits';

afterAll(closeWebglChrome);

const W = 160;
const H = 80;

/** Всё вперемешку: noise в двух юнитах, сэмплер читает чужую текстуру, освобождение юнита, ошибки, юнит 31 и 32. */
const MIXED: TexCall[] = [
  { op: 'uniform1i', sampler: 'uMask', value: 3 }, // пустой юнит
  { op: 'activeTexture', unit: 3 },
  { op: 'bindTexture', tex: 'noise' },
  { op: 'activeTexture', unit: 5 },
  { op: 'bindTexture', tex: 'noise' },
  { op: 'uniform1i', sampler: 'uBase', value: 5 }, // noise × noise.r — не ровные числа
  { op: 'bindTexture', tex: 'base' },
  { op: 'uniform1i', sampler: 'uMask', value: 5 }, // base × base.r
  ...ERROR_BUTTONS,
  { op: 'activeTexture', unit: 31 },
  { op: 'bindTexture', tex: 'mask' },
  { op: 'uniform1i', sampler: 'uMask', value: 31 },
  { op: 'activeTexture', unit: 32 },
  { op: 'uniform1i', sampler: 'uBase', value: 32 },
  { op: 'uniform1i', sampler: 'uBase', value: -1 },
  { op: 'activeTexture', unit: 5 },
  { op: 'bindTexture', tex: null },
  { op: 'uniform1i', sampler: 'uMask', value: 3 }, // noise.r как маска
  { op: 'uniform1i', sampler: 'uBase', value: 3 },
];

async function compare(calls: TexCall[]) {
  const steps = runCalls(calls);
  const expected = steps.map((s) => ({
    error: s.result.error ?? 'NO_ERROR',
    active: s.state.active,
    units: [...s.state.units.slice(0, SHOWN_UNITS), s.state.units[31]],
    samplers: [s.state.samplers.uBase, s.state.samplers.uMask],
    pixels: resultGrid(s.state).flat(),
  }));
  const units = [...Array.from({ length: SHOWN_UNITS }, (_, i) => i), 31];
  const code = `const gl = canvas.getContext('webgl2', { antialias: false });
${SETUP_CODE}
const names = { [gl.NO_ERROR]: 'NO_ERROR', [gl.INVALID_ENUM]: 'INVALID_ENUM', [gl.INVALID_VALUE]: 'INVALID_VALUE', [gl.INVALID_OPERATION]: 'INVALID_OPERATION' };
const texName = (t) => ${JSON.stringify(TEX_IDS)}.find((n) => ({ base, mask, noise })[n] === t) ?? null;
const got = [];
const after = () => {
  const error = names[gl.getError()];
  const active = gl.getParameter(gl.ACTIVE_TEXTURE) - gl.TEXTURE0;
  const units = ${JSON.stringify(units)}.map((i) => { gl.activeTexture(gl.TEXTURE0 + i); return texName(gl.getParameter(gl.TEXTURE_BINDING_2D)); });
  gl.activeTexture(gl.TEXTURE0 + active);
  const samplers = [gl.getUniform(program, uBase), gl.getUniform(program, uMask)];
  gl.viewport(0, 0, ${W}, ${H});
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  const px = new Uint8Array(4), pixels = [];
  for (let row = 0; row < ${GRID_ROWS}; row++) for (let col = 0; col < ${GRID_COLS}; col++) {
    gl.readPixels(Math.floor((col + 0.5) * ${W / GRID_COLS}), Math.floor((row + 0.5) * ${H / GRID_ROWS}), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    pixels.push([...px]);
  }
  got.push({ error, active, units, samplers, pixels });
};
${calls.map((c) => `${callToCode(c)} after();`).join('\n')}`;
  // Пиксели — с допуском в 1 (округление float → байт у видеокарты), остальное — точно
  const tests = `const exp = ${JSON.stringify(expected)};
it('шаги', () => {
  expect(got.map(({ pixels, ...r }) => r)).toEqual(exp.map(({ pixels, ...r }) => r));
  got.forEach((g, i) => g.pixels.forEach((p, j) => p.forEach((c, k) => {
    if (Math.abs(c - exp[i].pixels[j][k]) > 1) throw new Error('шаг ' + i + ', клетка ' + j + ': ' + p + ' вместо ' + exp[i].pixels[j]);
  })));
});`;
  const res = await chromeWebglTests(code, tests, [W, H]);
  if (!res.tests?.length) return [`код не выполнился: ${JSON.stringify(res).slice(0, 300)}`];
  return res.tests.filter((t) => !t.passed).map((t) => t.error);
}

describe('textureunits: модель совпадает с WebGL2', () => {
  for (const p of PRESETS) it(p.label, async () => expect(await compare(p.calls)).toEqual([]));
  it('всё вперемешку', async () => expect(await compare(MIXED)).toEqual([]));
});
