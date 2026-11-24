// Модель MvpViz: числа примера урока (Node) и сверка с WebGL2 в Chrome. В Chrome рисуем ОДНУ точку — выбранный
// угол куба — через те же три матрицы (uniformMatrix4fv, transpose = false) и пишем gl_FragCoord.z в красный канал.
// Модель должна предсказать центр точки в пикселях (y снизу) и глубину; отсечённая точка — ни одного пикселя.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import { LESSON_PARAMS, apply, fmt, lookAt, mul, perspective, rotateY, rowTerms, stages, translate, transpose, type MvpParams } from './mvp';

afterAll(closeWebglChrome);

describe('mvp: числа', () => {
  it('пример урока: (1,1,1) → world (2,1,−1) → view (2,1,−5) → clip (1,1,4,5) → NDC (0.2,0.2,0.8) → (120, 60, 0.9)', () => {
    const s = stages(LESSON_PARAMS);
    expect(s.world).toEqual([2, 1, -1, 1]);
    expect(s.view).toEqual([2, 1, -5, 1]);
    expect(s.clip.map((v) => +v.toFixed(9))).toEqual([1, 1, 4, 5]);
    expect(s.ndc!.map((v) => +v.toFixed(9))).toEqual([0.2, 0.2, 0.8]);
    expect(s.win!.map((v) => +v.toFixed(9))).toEqual([120, 60, 0.9]);
    expect(s.visible).toBe(true);
  });

  it('матрицы примера по столбцам — те же 16 чисел, что в уроке', () => {
    const s = stages(LESSON_PARAMS);
    expect(s.M).toEqual([0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1]);
    expect(s.V).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -4, 1]);
    expect(s.P.map((v) => +v.toFixed(9))).toEqual([0.5, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1.25, -1, 0, 0, -2.25, 0]);
  });

  it('порядок важен: T·R ≠ R·T; транспонирование дважды — исходная', () => {
    const tr = mul(translate(1, 0, 0), rotateY(90));
    const rt = mul(rotateY(90), translate(1, 0, 0));
    expect(apply(tr, [1, 1, 1, 1])).toEqual([2, 1, -1, 1]);
    expect(apply(rt, [1, 1, 1, 1])).toEqual([1, 1, -2, 1]);
    expect(transpose(transpose(tr))).toEqual(tr);
  });

  it('lookAt и perspective совпадают с формулами 37/05', () => {
    expect(lookAt([0, 0, 4], [0, 0, 0])).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -4, 1]);
    const p = perspective(60, 1, 0.1, 100);
    expect(p[0]).toBeCloseTo(1.7320508, 6);
    expect(p[11]).toBe(-1);
  });

  it('rowTerms расписывает строку без нулевых слагаемых', () => {
    const s = stages(LESSON_PARAMS);
    expect(rowTerms(s.P, s.view, 2)).toBe('−1.25·−5 − 2.25·1 = 4');
    expect(rowTerms(s.P, s.view, 3)).toBe('−1·−5 = 5');
    expect(fmt(-0)).toBe('0');
  });

  it('за камерой w ≤ 0: деления нет, точка не видна', () => {
    const s = stages({ ...LESSON_PARAMS, eyeZ: 0.5, tx: 0, rotY: 0, corner: 7 });
    expect(s.clip[3]).toBeLessThan(0);
    expect(s.ndc).toBeNull();
    expect(s.visible).toBe(false);
  });
});

const CASES: [string, MvpParams][] = [
  ['пример урока', LESSON_PARAMS],
  ['поворот 30°, камера выше, fov 60, квадратный холст', { ...LESSON_PARAMS, corner: 3, rotY: 30, tx: -0.5, eyeY: 2, eyeZ: 6, fov: 60, near: 0.5, far: 20, width: 100, height: 100 }],
  ['угол 0 с поворотом −120°', { ...LESSON_PARAMS, corner: 0, rotY: -120, tx: 0.4, eyeY: -1.5, eyeZ: 5, fov: 75, near: 2, far: 10 }],
  ['дальше far — отсечена по z', { ...LESSON_PARAMS, corner: 0, rotY: 0, tx: 0, eyeZ: 9.5, near: 1, far: 9 }],
  ['за камерой', { ...LESSON_PARAMS, corner: 7, rotY: 0, tx: 0, eyeZ: 0.5 }],
  ['🐞 по строкам', { ...LESSON_PARAMS, rowMajorBug: true }],
  ['🐞 по строкам, поворот 30°', { ...LESSON_PARAMS, rotY: 30, tx: 0, eyeZ: 6, corner: 1, rowMajorBug: true }],
];

describe('mvp: модель совпадает с WebGL2', () => {
  for (const [name, p] of CASES) {
    it(name, async () => {
      const s = stages(p);
      const code = `const gl = canvas.getContext('webgl2', { antialias: false });`;
      const tests = `
const vs = \`#version 300 es
uniform mat4 uM, uV, uP;
void main() { gl_Position = uP * uV * uM * vec4(${s.local.slice(0, 3).join(', ')}, 1.0); gl_PointSize = 3.0; }\`;
const fs = \`#version 300 es
precision highp float; out vec4 c; void main() { c = vec4(gl_FragCoord.z, 0.0, 0.0, 1.0); }\`;
it('точка', () => {
  const prog = gl.createProgram();
  for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh); gl.attachShader(prog, sh);
  }
  gl.linkProgram(prog); gl.useProgram(prog);
  const used = ${JSON.stringify(s.used)};
  ['uM', 'uV', 'uP'].forEach((n, i) => gl.uniformMatrix4fv(gl.getUniformLocation(prog, n), false, new Float32Array(used[i])));
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.POINTS, 0, 1);
  let n = 0, sx = 0, sy = 0, sz = 0;
  for (let y = 0; y < ${p.height}; y++) for (let x = 0; x < ${p.width}; x++) {
    const px = pixel(x, y);
    if (px[3]) { n++; sx += x + 0.5; sy += y + 0.5; sz += px[0]; }
  }
  const win = ${JSON.stringify(s.visible ? s.win : null)};
  if (!win) { expect(n).toBe(0); return; }
  const inside = win[0] > 2 && win[0] < ${p.width} - 2 && win[1] > 2 && win[1] < ${p.height} - 2;
  expect(n).toBeGreaterThan(0);
  if (inside) {
    expect(Math.abs(sx / n - win[0])).toBeLessThan(0.75);
    expect(Math.abs(sy / n - win[1])).toBeLessThan(0.75);
  }
  expect(Math.abs(sz / n - win[2] * 255)).toBeLessThan(1.01);
  expect(gl.getError()).toBe(0);
});`;
      const res = await chromeWebglTests(code, tests, [p.width, p.height]);
      expect((res.tests ?? []).filter((t) => !t.passed).map((t) => t.error)).toEqual([]);
    });
  }
});
