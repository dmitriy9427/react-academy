// Сверка модели FramebufferViz с настоящим WebGL2 (Chrome без окна): тот же код подготовки и вызовов,
// после каждого вызова — ошибка и статус; в конце — каждый пиксель экрана и каждой текстуры.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import { GREEN, NAVY, SCENARIOS, SCREEN_H, SCREEN_W, SETUP_CODE, scenarioCode, simulate } from './framebuffer';

afterAll(closeWebglChrome);

const STATUS: Record<number, string> = {
  0x8cd5: 'FRAMEBUFFER_COMPLETE',
  0x8cd6: 'FRAMEBUFFER_INCOMPLETE_ATTACHMENT',
  0x8cd7: 'FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT',
};
const ERR: Record<number, string> = { 0x502: 'INVALID_OPERATION', 0x506: 'INVALID_FRAMEBUFFER_OPERATION' };

describe('framebuffer: модель совпадает с WebGL2', () => {
  for (const s of SCENARIOS) {
    it(s.id, async () => {
      const states = simulate(s.calls);
      const last = states.at(-1)!;
      const code = `const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
${SETUP_CODE}
const LOG = [];
${scenarioCode(s)}`;
      const texReads = (['A', 'B', 'C'] as const)
        .filter((n) => last.tex[n])
        .map(
          (n) => `{
  const f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.${n}, 0);
  const d = new Uint8Array(${last.tex[n]!.w * last.tex[n]!.h * 4});
  gl.readPixels(0, 0, ${last.tex[n]!.w}, ${last.tex[n]!.h}, gl.RGBA, gl.UNSIGNED_BYTE, d);
  out.tex${n} = Array.from(d);
}`,
        )
        .join('\n');
      const expected = {
        log: states.slice(1).map((st, i) => [st.error ?? 0, s.calls[i].op === 'checkStatus' ? st.status : 0]),
        screen: Array.from(last.screen.px),
        ...Object.fromEntries(
          (['A', 'B', 'C'] as const).filter((n) => last.tex[n]).map((n) => [`tex${n}`, Array.from(last.tex[n]!.px)]),
        ),
      };
      const tests = `
it('сверка', () => {
  const out = {};
  out.log = LOG.map(([e, r]) => [${JSON.stringify(ERR)}[e] ?? e, r ? ${JSON.stringify(STATUS)}[r] ?? r : 0]);
  const scr = [];
  for (let y = 0; y < ${SCREEN_H}; y++) for (let x = 0; x < ${SCREEN_W}; x++) scr.push(...pixel(x, y));
  out.screen = scr;
  ${texReads}
  expect(out).toEqual(${JSON.stringify(expected)});
});`;
      const res = await chromeWebglTests(code, tests, [SCREEN_W, SCREEN_H]);
      if (res.error) throw new Error(res.error);
      const failed = (res.tests ?? []).filter((t) => !t.passed).map((t) => `${t.name}: ${t.error}`);
      expect(failed).toEqual([]);
    });
  }

  it('числа, на которые опирается текст урока', () => {
    const rtt = simulate(SCENARIOS[0].calls).at(-1)!;
    // экран 8×8 из текстуры 4×4: каждый тексель — квадрат 2×2; нижний ряд — зелёная полоса, фон — синий
    const at = (x: number, y: number) => Array.from(rtt.screen.px.slice((y * 8 + x) * 4, (y * 8 + x) * 4 + 4));
    expect(at(0, 0)).toEqual(GREEN);
    expect(at(7, 7)).toEqual(NAVY);
    expect(at(2, 4)).toEqual(at(3, 5)); // один тексель
    const loop = simulate(SCENARIOS[2].calls);
    expect(loop[7].error).toBe('INVALID_OPERATION');
    expect(loop[7].painted).toBe(0);
    const pp = simulate(SCENARIOS[3].calls).at(-1)!;
    const yellowInRow = (y: number) =>
      Array.from({ length: 8 }, (_, x) => pp.screen.px[(y * 8 + x) * 4 + 1] === 204).filter(Boolean).length;
    const before = simulate(SCENARIOS[3].calls)[6].tex.A!;
    const yellowBefore = Array.from({ length: 8 }, (_, x) => before.px[(4 * 8 + x) * 4 + 1] === 204).filter(Boolean).length;
    expect(yellowInRow(4) - yellowBefore).toBe(3);
  });
});
