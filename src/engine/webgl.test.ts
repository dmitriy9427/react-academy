// Среда «голого» WebGL на настоящем Chrome: журнал вызовов, ошибки с подсказками, пиксели, кадры.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from './webgl-chrome.test-util';

afterAll(closeWebglChrome);

const failed = async (code: string, tests: string, size?: [number, number]) => {
  const res = await chromeWebglTests(code, tests, size);
  return (res.tests ?? []).filter((t) => !t.passed).map((t) => `${t.name}: ${t.error}`);
};

const TRIANGLE = `
const gl = canvas.getContext('webgl2');
const vs = gl.createShader(gl.VERTEX_SHADER);
gl.shaderSource(vs, \`#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }\`);
gl.compileShader(vs);
const fs = gl.createShader(gl.FRAGMENT_SHADER);
gl.shaderSource(fs, \`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(1.0, 0.5, 0.0, 1.0); }\`);
gl.compileShader(fs);
const program = gl.createProgram();
gl.attachShader(program, vs);
gl.attachShader(program, fs);
gl.linkProgram(program);
const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(program, 'aPos');
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
gl.clearColor(0, 0, 1, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`;

describe('webgl: среда', () => {
  it('треугольник рисуется, журнал пишет вызовы с именами констант', async () => {
    expect(
      await failed(
        TRIANGLE,
        `it('пиксели', () => {
          expect(pixel(2, 2)).toEqual([255, 128, 0, 255]);
          expect(pixel(30, 30)).toEqual([0, 0, 255, 255]);
        });
        it('журнал', () => {
          expect(drawCalls()).toBe(1);
          const bind = glCalls('bindBuffer')[0];
          expect(bind.args).toBe('ARRAY_BUFFER, Buffer 1');
          expect(glCalls('bufferData')[0].args).toBe('ARRAY_BUFFER, Float32Array(6) [-1, -1, 1, -1, -1, 1], STATIC_DRAW');
          expect(glCalls('drawArrays')[0].args).toBe('TRIANGLES, 0, 3');
          expect(glCalls('clear')[0].args).toBe('COLOR_BUFFER_BIT');
          expect(glCalls('getAttribLocation')[0].result).toBe('0');
          expect(glErrors()).toEqual([]);
        });`,
        [32, 32],
      ),
    ).toEqual([]);
  });

  it('ошибка приписывается вызову, getError ученика её видит', async () => {
    const code = `
const gl = canvas.getContext('webgl2');
gl.drawArrays(gl.TRIANGLES, 0, 3);
const seen = gl.getError();`;
    expect(
      await failed(
        code,
        `it('ошибка', () => {
          expect(glErrors()).toHaveLength(1);
          expect(glErrors()[0].name).toBe('drawArrays');
          expect(glErrors()[0].error).toBe('INVALID_OPERATION');
          expect(glErrors()[0].hint).toMatch(/useProgram/);
          expect(seen).toBe(gl.INVALID_OPERATION);
          expect(gl.getError()).toBe(gl.NO_ERROR);
        });`,
      ),
    ).toEqual([]);
  });

  it('undefined в аргументах — подсказка про опечатку', async () => {
    expect(
      await failed(
        `const gl = canvas.getContext('webgl2');\ngl.enable(gl.SCISOR_TEST);`,
        `it('опечатка', () => {
          expect(glErrors()[0].error).toBe('INVALID_ENUM');
          expect(glErrors()[0].args).toBe('undefined');
          expect(glErrors()[0].hint).toMatch(/опечатку/);
        });`,
      ),
    ).toEqual([]);
  });

  it('неудачные compileShader и linkProgram — лог драйвера в журнале, флаги ученика не тронуты', async () => {
    const code = `
const gl = canvas.getContext('webgl2');
const fs = gl.createShader(gl.FRAGMENT_SHADER);
gl.shaderSource(fs, '#version 300 es\\nprecision mediump float;\\nout vec4 c;\\nvoid main() { c = vec4(foo); }');
gl.compileShader(fs);
const status = gl.getShaderParameter(fs, gl.COMPILE_STATUS);
const p = gl.createProgram();
gl.attachShader(p, fs);
gl.linkProgram(p);
gl.enable(12345);
const seen = gl.getError();`;
    expect(
      await failed(
        code,
        `it('лог', () => {
          const logs = glLogs();
          expect(logs.map((l) => l.name)).toEqual(['compileShader', 'linkProgram']);
          expect(logs[0].log).toMatch(/0:4: 'foo' : undeclared identifier/);
          expect(logs[1].log).toMatch(/not compiled/);
          expect(glErrors().map((e) => e.error)).toEqual(['INVALID_ENUM']);
          expect(status).toBe(false);
          expect(seen).toBe(gl.INVALID_ENUM);
          expect(glCalls('compileShader')[0].log).toMatch(/foo/);
        });`,
      ),
    ).toEqual([]);
  });

  it('кадры requestAnimationFrame идут по frames(n)', async () => {
    const code = `
const gl = canvas.getContext('webgl2');
let n = 0, last = 0;
function loop(t) {
  n++; last = t;
  gl.clearColor(n / 10, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);`;
    expect(
      await failed(
        code,
        `it('кадры', async () => {
          expect(n).toBe(0);
          await frames(5, 10);
          expect(n).toBe(5);
          expect(last).toBe(50);
          expect(pixel(0, 0)).toEqual([128, 0, 0, 255]);
          expect(glCalls('clear').map((c) => c.frame)).toEqual([1, 2, 3, 4, 5]);
        });`,
      ),
    ).toEqual([]);
  });
});
