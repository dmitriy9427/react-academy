// Сверка модели AttribLayoutViz с WebGL2 в Chrome: те же байты и те же vertexAttribPointer, значения атрибутов
// каждой вершины ловит transform feedback (вершинный шейдер копирует in vec4 в out), ошибки — getError.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import {
  PRESETS,
  TYPE_ENUM,
  drawError,
  packVertices,
  pointerError,
  presetBuffer,
  readAttrib,
  type Field,
  type Pointer,
} from './attriblayout';

afterAll(closeWebglChrome);

interface Case {
  id: string;
  bytes: Uint8Array;
  pointers: Pointer[];
  count: number;
}

/** Код страницы: настроить атрибуты как в модели, нарисовать count вершин с transform feedback, вернуть всё в тест. */
function caseCode(c: Case) {
  const ptrs = c.pointers.map((p) => ({ ...p, typeEnum: TYPE_ENUM[p.type] }));
  return `
const gl = canvas.getContext('webgl2');
const VS = '#version 300 es\\nlayout(location = 0) in vec4 a0;\\nlayout(location = 1) in vec4 a1;\\nout vec4 v0;\\nout vec4 v1;\\nvoid main() { v0 = a0; v1 = a1; gl_Position = vec4(0.0); gl_PointSize = 1.0; }';
const FS = '#version 300 es\\nprecision highp float;\\nout vec4 c;\\nvoid main() { c = vec4(1.0); }';
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const program = gl.createProgram();
gl.attachShader(program, sh(gl.VERTEX_SHADER, VS));
gl.attachShader(program, sh(gl.FRAGMENT_SHADER, FS));
gl.transformFeedbackVaryings(program, ['v0', 'v1'], gl.INTERLEAVED_ATTRIBS);
gl.linkProgram(program);
gl.useProgram(program);
const vbo = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(${JSON.stringify(Array.from(c.bytes))}), gl.STATIC_DRAW);
const result = { pointerErrors: [], drawError: 0, values: null };
for (const p of ${JSON.stringify(ptrs)}) {
  gl.vertexAttribPointer(p.location, p.size, p.typeEnum, p.normalized, p.stride, p.offset);
  result.pointerErrors.push(gl.getError());
  if (p.enabled) gl.enableVertexAttribArray(p.location);
  else gl.vertexAttrib4f(p.location, ...p.constant);
}
const tf = gl.createBuffer();
gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, tf);
gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, ${c.count} * 32, gl.STATIC_READ);
gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, tf);
gl.enable(gl.RASTERIZER_DISCARD);
gl.beginTransformFeedback(gl.POINTS);
gl.drawArrays(gl.POINTS, 0, ${c.count});
result.drawError = gl.getError();
gl.endTransformFeedback();
gl.disable(gl.RASTERIZER_DISCARD);
gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, tf);
const out = new Float32Array(${c.count} * 8);
gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, out);
result.values = Array.from(out);
`;
}

const CODE: Record<string, number> = { INVALID_VALUE: 0x501, INVALID_OPERATION: 0x502 };

function expected(c: Case) {
  const pointerErrors = c.pointers.map((p) => (pointerError(p) ? CODE[pointerError(p)!.error] : 0));
  const dErr = drawError(c.pointers, c.bytes.length, c.count);
  const values: number[] = [];
  for (let v = 0; v < c.count; v++)
    for (const loc of [0, 1]) values.push(...readAttrib(c.bytes, c.pointers.find((p) => p.location === loc)!, v).value);
  return { pointerErrors, drawError: dErr ? CODE[dErr.error] : 0, values: dErr ? null : values };
}

const field = (type: Field['type'], count: number, name = 'f'): Field => ({ name, type, count });
const base = (o: Partial<Pointer>): Pointer => ({
  name: 'a',
  location: 0,
  enabled: true,
  size: 2,
  type: 'FLOAT',
  normalized: false,
  stride: 0,
  offset: 0,
  constant: [0, 0, 0, 1],
  ...o,
});

const CASES: Case[] = [
  ...PRESETS.map((p) => ({ id: p.id, bytes: presetBuffer(p).bytes, pointers: p.pointers, count: p.vertices.length })),
  (() => {
    const p = PRESETS.find((x) => x.id === 'bytes')!;
    return {
      id: 'bytes без normalized',
      bytes: presetBuffer(p).bytes,
      pointers: [p.pointers[0], { ...p.pointers[1], normalized: false }],
      count: 3,
    };
  })(),
  (() => {
    const { bytes } = packVertices([field('BYTE', 4), field('SHORT', 2)], [
      [-128, -127, 127, 0, -32768, 16384],
      [64, -64, 1, -1, 32767, -1],
    ]);
    return {
      id: 'знаковые normalized: −128 и −127 → −1',
      bytes,
      pointers: [
        base({ size: 4, type: 'BYTE', normalized: true, stride: 8 }),
        base({ location: 1, size: 2, type: 'SHORT', normalized: true, stride: 8, offset: 4 }),
      ],
      count: 2,
    };
  })(),
  (() => {
    const { bytes } = packVertices([field('UNSIGNED_SHORT', 3)], [
      [0, 65535, 300],
      [1, 2, 3],
    ]);
    return {
      id: 'UNSIGNED_SHORT size 3: без normalized и с ним, w = 1',
      bytes,
      pointers: [base({ size: 3, type: 'UNSIGNED_SHORT' }), base({ location: 1, size: 1, type: 'UNSIGNED_SHORT', normalized: true, stride: 6, offset: 2 })],
      count: 2,
    };
  })(),
  {
    id: 'читает за концом буфера',
    bytes: presetBuffer(PRESETS[0]).bytes,
    pointers: PRESETS[0].pointers,
    count: 4,
  },
  {
    id: 'size 5 и stride 256 — INVALID_VALUE',
    bytes: presetBuffer(PRESETS[0]).bytes,
    pointers: [base({ size: 5 }), base({ location: 1, stride: 256 })],
    count: 3,
  },
  {
    id: 'offset не кратен размеру SHORT',
    bytes: presetBuffer(PRESETS[0]).bytes,
    pointers: [base({}), base({ location: 1, type: 'SHORT', offset: 3 })],
    count: 3,
  },
];

describe('attriblayout: модель совпадает с WebGL2', () => {
  for (const c of CASES) {
    it(c.id, async () => {
      const want = expected(c);
      const tests = `it('сверка', () => {
        const want = ${JSON.stringify(want)};
        expect(result.pointerErrors).toEqual(want.pointerErrors);
        expect(result.drawError).toBe(want.drawError);
        if (want.values) expect(result.values).toEqual(want.values);
      });`;
      const res = await chromeWebglTests(caseCode(c), tests, [8, 8]);
      const failed = (res.tests ?? []).filter((t) => !t.passed).map((t) => `${t.name}: ${t.error}`);
      expect(res.error ?? null).toBeNull();
      expect(failed).toEqual([]);
    });
  }
});
