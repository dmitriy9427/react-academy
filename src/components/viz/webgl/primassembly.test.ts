// Модель сборщика примитивов: правила на числах (Node) и сверка с WebGL2 в Chrome. В Chrome рисуем в свой
// framebuffer 64×64 RGBA8 со смешиванием ONE + ONE: каждый фрагмент треугольника прибавляет 1 к R (лицевой,
// gl_FrontFacing) или к G (задний), фрагмент точки или отрезка — к B. В точках-пробах модель предсказывает счётчики:
// сколько лицевых / задних неотсечённых треугольников накрывает пробу, сколько отрезков и точек через неё проходит.
// Пробы у самых рёбер (где решает правило заполнения) пропускаются.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import {
  CULL_FACE_ENUM,
  FRONT_FACE_ENUM,
  MODES,
  MODE_ENUM,
  RESTART,
  ZIGZAG,
  assemble,
  drawnCount,
  parseIndices,
  type Assembly,
  type Cull,
  type Mode,
  type Vec2,
} from './primassembly';

afterAll(closeWebglChrome);

const OFF: Cull = { enabled: false, face: 'BACK', front: 'CCW' };
const ON: Cull = { enabled: true, face: 'BACK', front: 'CCW' };

describe('primassembly: правила', () => {
  it('из 6 вершин — столько фигур, сколько в таблице урока', () => {
    const counts = MODES.map((m) => assemble(ZIGZAG, null, m, OFF).prims.length);
    expect(counts).toEqual([6, 3, 5, 6, 2, 4, 4]);
  });

  it('полоса: нечётные треугольники переставлены — все с одним обходом', () => {
    const a = assemble(ZIGZAG, null, 'TRIANGLE_STRIP', OFF);
    expect(a.prims.map((p) => p.verts.join(''))).toEqual(['012', '213', '234', '435']);
    expect(a.prims.map((p) => p.swapped ?? false)).toEqual([false, true, false, true]);
    expect(new Set(a.prims.map((p) => Math.sign(p.s!))).size).toBe(1);
  });

  it('веер — вокруг первой вершины куска', () => {
    const a = assemble(ZIGZAG, [0, 1, 2, RESTART, 3, 4, 5], 'TRIANGLE_FAN', OFF);
    expect(a.prims.map((p) => p.verts.join(''))).toEqual(['012', '345']);
    expect(a.restarts).toEqual([3]);
  });

  it('разрыв в TRIANGLES обрывает и незаконченную тройку', () => {
    const a = assemble(ZIGZAG, [0, 1, RESTART, 2, 3, 4, 5], 'TRIANGLES', OFF);
    expect(a.prims.map((p) => p.verts.join(''))).toEqual(['234']);
    expect(a.unused).toEqual([0, 1, 6]);
  });

  it('индекс за пределами — INVALID_OPERATION и ничего; 65535 — не за пределами', () => {
    expect(assemble(ZIGZAG, [0, 1, 6], 'TRIANGLES', OFF).error?.error).toBe('INVALID_OPERATION');
    expect(assemble(ZIGZAG, [0, 1, 2, RESTART], 'TRIANGLES', OFF).error).toBeNull();
  });

  it('отсечение: BACK, FRONT, FRONT_AND_BACK, frontFace(CW); вырожденный не отсекается, но и не рисуется', () => {
    const tri = [ZIGZAG[0], ZIGZAG[2], ZIGZAG[1]]; // против часовой
    const cases: [Cull, boolean][] = [
      [ON, false],
      [{ ...ON, face: 'FRONT' }, true],
      [{ ...ON, front: 'CW' }, true],
      [{ ...ON, face: 'FRONT_AND_BACK' }, true],
      [OFF, false],
    ];
    for (const [cull, culled] of cases) expect(assemble(tri, null, 'TRIANGLES', cull).prims[0].culled).toBe(culled);
    const flat = assemble([ZIGZAG[0], ZIGZAG[2], ZIGZAG[4]], null, 'TRIANGLES', ON);
    expect(flat.prims[0].facing).toBe('degenerate');
    expect(drawnCount(flat)).toBe(0);
  });

  it('разбор строки индексов', () => {
    expect(parseIndices('0 1, 2;65535')).toEqual({ indices: [0, 1, 2, 65535], bad: null });
    expect(parseIndices('0 -1').bad).toMatch('-1');
    expect(parseIndices('0 70000').bad).toMatch('Uint16');
  });
});

// ——— сверка с Chrome ———

const W = 64;
const toPx = (v: Vec2) => ({ x: ((v.x + 1) / 2) * W, y: ((v.y + 1) / 2) * W });

function distToSegment(p: Vec2, a: Vec2, b: Vec2) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  const t = len2 ? ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2 : 0;
  return { d: Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy)), along: t * Math.sqrt(len2), len: Math.sqrt(len2) };
}

/** Пробы [x, y, R, G, B] — только там, где ответ однозначен. */
function probes(vertices: Vec2[], a: Assembly): number[][] {
  const px = vertices.map(toPx);
  const out: number[][] = [];
  for (let y = 1; y < W; y += 3)
    for (let x = 1; x < W; x += 3) {
      const p = { x: x + 0.5, y: y + 0.5 };
      let r = 0;
      let g = 0;
      let b = 0;
      let unsure = false;
      for (const prim of a.prims) {
        const v = prim.verts.map((i) => px[i]);
        if (prim.kind === 'point') {
          const m = Math.max(Math.abs(p.x - v[0].x), Math.abs(p.y - v[0].y)); // gl_PointSize 3 → квадрат 3×3
          if (Math.abs(m - 1.5) < 0.4) unsure = true;
          else if (m < 1.5) b++;
        } else if (prim.kind === 'line') {
          const s = distToSegment(p, v[0], v[1]);
          const nearEnd = s.along < 2 || s.along > s.len - 2;
          if (s.d < 1.2 && (nearEnd || s.d > 0.3)) unsure = true;
          else if (s.d <= 0.3) b++;
        } else {
          const edges = [0, 1, 2].map((k) => distToSegment(p, v[k], v[(k + 1) % 3]).d);
          if (Math.min(...edges) < 1.5) {
            if (prim.facing !== 'degenerate') unsure = true;
            continue;
          }
          const s1 = Math.sign((v[1].x - v[0].x) * (p.y - v[0].y) - (v[1].y - v[0].y) * (p.x - v[0].x));
          const s2 = Math.sign((v[2].x - v[1].x) * (p.y - v[1].y) - (v[2].y - v[1].y) * (p.x - v[1].x));
          const s3 = Math.sign((v[0].x - v[2].x) * (p.y - v[2].y) - (v[0].y - v[2].y) * (p.x - v[2].x));
          const inside = s1 === s2 && s2 === s3;
          if (inside && !prim.culled) {
            if (prim.facing === 'front') r++;
            else g++;
          }
        }
      }
      if (!unsure) out.push([x, y, r, g, b]);
    }
  return out;
}

interface Case {
  id: string;
  vertices: Vec2[];
  indices: number[] | null;
  mode: Mode;
  cull: Cull;
}

function caseCode(c: Case, pr: number[][]) {
  const draw = c.indices
    ? `const ibo = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(${JSON.stringify(c.indices)}), gl.STATIC_DRAW);
gl.drawElements(${MODE_ENUM[c.mode]}, ${c.indices.length}, gl.UNSIGNED_SHORT, 0);`
    : `gl.drawArrays(${MODE_ENUM[c.mode]}, 0, ${c.vertices.length});`;
  return `
const gl = canvas.getContext('webgl2');
const VS = '#version 300 es\\nlayout(location = 0) in vec2 aPos;\\nvoid main() { gl_Position = vec4(aPos, 0.0, 1.0); gl_PointSize = 3.0; }';
const FS = '#version 300 es\\nprecision highp float;\\nuniform bool uTri;\\nout vec4 c;\\nvoid main() { float k = 1.0 / 255.0; c = uTri ? (gl_FrontFacing ? vec4(k, 0.0, 0.0, 0.0) : vec4(0.0, k, 0.0, 0.0)) : vec4(0.0, 0.0, k, 0.0); }';
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const program = gl.createProgram();
gl.attachShader(program, sh(gl.VERTEX_SHADER, VS));
gl.attachShader(program, sh(gl.FRAGMENT_SHADER, FS));
gl.linkProgram(program);
gl.useProgram(program);
gl.uniform1i(gl.getUniformLocation(program, 'uTri'), ${c.mode.startsWith('TRIANGLE') ? 1 : 0});
const fb = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
const rb = gl.createRenderbuffer();
gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, ${W}, ${W});
gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, rb);
gl.viewport(0, 0, ${W}, ${W});
gl.clearColor(0, 0, 0, 0);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE);
${c.cull.enabled ? 'gl.enable(gl.CULL_FACE);' : ''}
gl.cullFace(${CULL_FACE_ENUM[c.cull.face]});
gl.frontFace(${FRONT_FACE_ENUM[c.cull.front]});
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
const vbo = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(${JSON.stringify(c.vertices.flatMap((v) => [v.x, v.y]))}), gl.STATIC_DRAW);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(0);
while (gl.getError()) {}
${draw}
const result = { error: gl.getError(), got: [] };
const px = new Uint8Array(${W * W * 4});
gl.readPixels(0, 0, ${W}, ${W}, gl.RGBA, gl.UNSIGNED_BYTE, px);
for (const [x, y] of ${JSON.stringify(pr.map(([x, y]) => [x, y]))}) {
  const i = (y * ${W} + x) * 4;
  result.got.push([x, y, px[i], px[i + 1], px[i + 2]]);
}
`;
}

/** Детерминированные «случайные» числа. */
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}

function cases(): Case[] {
  const list: Case[] = [];
  const cullOptions: Cull[] = [OFF, ON, { ...ON, face: 'FRONT' }, { ...ON, front: 'CW' }];
  MODES.forEach((mode, m) => {
    list.push({ id: `${mode}: зигзаг, drawArrays`, vertices: ZIGZAG, indices: null, mode, cull: cullOptions[m % 4] });
    const r = rng(m + 1);
    const vertices = Array.from({ length: 7 }, () => ({ x: Math.round((r() * 1.8 - 0.9) * 100) / 100, y: Math.round((r() * 1.8 - 0.9) * 100) / 100 }));
    list.push({
      id: `${mode}: 7 случайных вершин, индексы с разрывом`,
      vertices,
      indices: [0, 3, 1, 5, RESTART, 2, 6, 4, 1, 0],
      mode,
      cull: cullOptions[(m + 1) % 4],
    });
  });
  list.push({ id: 'TRIANGLES: разрыв обрывает тройку', vertices: ZIGZAG, indices: [0, 1, RESTART, 2, 3, 4, 5, 1, 0], mode: 'TRIANGLES', cull: OFF });
  list.push({ id: 'LINE_LOOP из двух вершин — два отрезка', vertices: ZIGZAG, indices: [0, 3], mode: 'LINE_LOOP', cull: OFF });
  list.push({ id: 'FRONT_AND_BACK гасит все треугольники', vertices: ZIGZAG, indices: null, mode: 'TRIANGLE_STRIP', cull: { ...ON, face: 'FRONT_AND_BACK' } });
  list.push({ id: 'FRONT_AND_BACK не трогает отрезки', vertices: ZIGZAG, indices: null, mode: 'LINE_STRIP', cull: { ...ON, face: 'FRONT_AND_BACK' } });
  list.push({ id: 'индекс за пределами — INVALID_OPERATION', vertices: ZIGZAG, indices: [0, 1, 2, 3, 4, 6], mode: 'TRIANGLE_STRIP', cull: OFF });
  return list;
}

describe('primassembly: модель совпадает с WebGL2', () => {
  for (const c of cases()) {
    it(c.id, async () => {
      const a = assemble(c.vertices, c.indices, c.mode, c.cull);
      const pr = probes(c.vertices, a).map((p) => (a.error ? [p[0], p[1], 0, 0, 0] : p));
      expect(pr.length).toBeGreaterThan(100);
      const want = { error: a.error ? 0x502 : 0, got: pr };
      const tests = `it('сверка', () => {
        const want = ${JSON.stringify(want)};
        expect(result.error).toBe(want.error);
        const diff = result.got.filter((g, i) => g.join() !== want.got[i].join()).slice(0, 5).map((g) => {
          const w = want.got[result.got.indexOf(g)];
          return g.slice(0, 2).join(',') + ' Chrome ' + g.slice(2).join('/') + ' модель ' + w.slice(2).join('/');
        });
        expect(diff).toEqual([]);
      });`;
      const res = await chromeWebglTests(caseCode(c, pr), tests, [8, 8]);
      const failed = (res.tests ?? []).filter((t) => !t.passed).map((t) => `${t.name}: ${t.error}`);
      expect(res.error ?? null).toBeNull();
      expect(failed).toEqual([]);
    });
  }
});
