// Сверка модели GlStateViz с настоящим WebGL2 (Chrome без окна): тот же код, каждый пиксель.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import { SCENARIOS, VIZ_H, VIZ_W, scenarioCode, simulate } from './glstate';

afterAll(closeWebglChrome);

describe('glstate: модель совпадает с WebGL2', () => {
  for (const s of SCENARIOS) {
    it(s.id, async () => {
      const last = simulate(s.calls, VIZ_W, VIZ_H).at(-1)!;
      const code = `const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true });\n${scenarioCode(s)}`;
      const tests = `
const expected = ${JSON.stringify(Array.from(last.pixels))};
it('пиксели', () => {
  const got = [];
  for (let y = 0; y < ${VIZ_H}; y++) for (let x = 0; x < ${VIZ_W}; x++) got.push(...pixel(x, y));
  expect(got).toEqual(expected);
  expect(glErrors()).toEqual([]);
  expect(Array.from(gl.getParameter(gl.SCISSOR_BOX))).toEqual(${JSON.stringify(last.scissor)});
  expect(Array.from(gl.getParameter(gl.VIEWPORT))).toEqual(${JSON.stringify(last.viewport)});
  expect(gl.isEnabled(gl.SCISSOR_TEST)).toBe(${last.scissorTest});
});`;
      const res = await chromeWebglTests(code, tests, [VIZ_W, VIZ_H]);
      const failed = (res.tests ?? []).filter((t) => !t.passed).map((t) => `${t.name}: ${t.error}`);
      expect(failed).toEqual([]);
    });
  }
  it('начальное состояние контекста: clearColor (0,0,0,0), ножницы выключены, scissor/viewport — весь холст', async () => {
    const res = await chromeWebglTests(
      `const gl = canvas.getContext('webgl2');`,
      `it('начало', () => {
        expect(Array.from(gl.getParameter(gl.COLOR_CLEAR_VALUE))).toEqual([0, 0, 0, 0]);
        expect(gl.isEnabled(gl.SCISSOR_TEST)).toBe(false);
        expect(Array.from(gl.getParameter(gl.SCISSOR_BOX))).toEqual([0, 0, 16, 10]);
        expect(Array.from(gl.getParameter(gl.VIEWPORT))).toEqual([0, 0, 16, 10]);
        expect(pixel(3, 3)).toEqual([0, 0, 0, 0]);
      });`,
      [16, 10],
    );
    expect((res.tests ?? []).filter((t) => !t.passed).map((t) => t.error)).toEqual([]);
  });
});
