// ShaderCompileViz: разбор лога и примеры сверены с настоящим компилятором Chrome (ANGLE).

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import { EXAMPLES, declared, parseShaderLog, translatedLanguage } from './shaderlog';

afterAll(closeWebglChrome);

describe('parseShaderLog', () => {
  it('строки ERROR с номером строки и словом', () => {
    const log =
      "ERROR: 0:5: 'foo' : undeclared identifier\nERROR: 0:5: 'constructor' : not enough data provided for construction\nERROR: 0:6: '=' : cannot convert from 'const int' to 'mediump float'\n";
    expect(parseShaderLog(log)).toEqual([
      { severity: 'ERROR', source: 0, line: 5, token: 'foo', message: 'undeclared identifier' },
      { severity: 'ERROR', source: 0, line: 5, token: 'constructor', message: 'not enough data provided for construction' },
      { severity: 'ERROR', source: 0, line: 6, token: '=', message: "cannot convert from 'const int' to 'mediump float'" },
    ]);
  });
  it('пустое слово и перенос строки в слове', () => {
    expect(parseShaderLog("ERROR: 0:2: '' : No precision specified for (float)\n")[0]).toMatchObject({ line: 2, token: '' });
  });
  it('слово — перевод строки (ошибка #version) не рвёт запись', () => {
    expect(parseShaderLog("ERROR: 0:2: '\n' : #version directive must occur on the first line of the shader\n")).toEqual([
      { severity: 'ERROR', source: 0, line: 2, token: '\\n', message: '#version directive must occur on the first line of the shader' },
    ]);
  });
  it('лог линковки — без строк', () => {
    const entries = parseShaderLog(
      "Types of varying 'vColor' differ between VERTEX and FRAGMENT shaders.\nFRAGMENT varying vColor does not match any VERTEX varying\n",
    );
    expect(entries).toHaveLength(2);
    expect(entries.every((e) => e.line === null)).toBe(true);
  });
  it('пустой лог и null', () => {
    expect(parseShaderLog('')).toEqual([]);
    expect(parseShaderLog(null)).toEqual([]);
  });
});

describe('declared', () => {
  it('in и uniform с точностью, без комментариев', () => {
    expect(
      declared(
        'in vec2 aPosition;\nin highp vec3 aColor; // in vec2 aFake;\nuniform mat4 uMvp;\nout vec3 vColor;',
        'in vec3 vColor;\nuniform sampler2D uTex;\n/* uniform float uOld; */',
      ),
    ).toEqual({ attributes: ['aPosition', 'aColor'], uniforms: ['uMvp', 'uTex'] });
  });
});

describe('translatedLanguage', () => {
  it('Metal, HLSL, GLSL', () => {
    expect(translatedLanguage('\n#include <metal_stdlib>\n')).toMatch(/Metal/);
    expect(translatedLanguage('float4 main() : SV_Position')).toMatch(/HLSL/);
    expect(translatedLanguage('#version 450\n')).toMatch(/настольного/);
  });
});

describe('примеры совпадают с компилятором Chrome', () => {
  for (const ex of EXAMPLES) {
    it(ex.id, async () => {
      const code = `
const gl = canvas.getContext('webgl2');
const parseShaderLog = ${parseShaderLog.toString()};
function compile(type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}
const vs = compile(gl.VERTEX_SHADER, ${JSON.stringify(ex.vs)});
const fs = compile(gl.FRAGMENT_SHADER, ${JSON.stringify(ex.fs)});
const vsLines = parseShaderLog(gl.getShaderInfoLog(vs)).map((e) => e.line);
const fsLines = parseShaderLog(gl.getShaderInfoLog(fs)).map((e) => e.line);
let link = null, names = [], uniforms = [];
if (gl.getShaderParameter(vs, gl.COMPILE_STATUS) && gl.getShaderParameter(fs, gl.COMPILE_STATUS)) {
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  link = gl.getProgramParameter(p, gl.LINK_STATUS);
  if (link) {
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES); i++) names.push(gl.getActiveAttrib(p, i).name);
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      const u = gl.getActiveUniform(p, i);
      uniforms.push(u.name + ':' + u.size);
    }
  }
}`;
      const tests = `
it('как в примере', () => {
  expect(vsLines).toEqual(${JSON.stringify(ex.expect.vsLines)});
  expect(fsLines).toEqual(${JSON.stringify(ex.expect.fsLines)});
  expect(link).toBe(${JSON.stringify(ex.expect.link)});
  ${ex.id === 'ok' ? "expect(names.sort()).toEqual(['aColor', 'aPosition']); expect(uniforms.sort()).toEqual(['uLights[0]:3', 'uOffset:1', 'uScale:1']);" : ''}
});`;
      const res = await chromeWebglTests(code, tests, [8, 8]);
      const failed = (res.tests ?? []).filter((t) => !t.passed).map((t) => `${t.name}: ${t.error}`);
      expect(res.error ?? null).toBeNull();
      expect(failed).toEqual([]);
    });
  }
});
