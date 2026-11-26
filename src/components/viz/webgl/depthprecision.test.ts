// Сверка модели DepthPrecisionViz с настоящим WebGL2 (Chrome без окна), холст 8×8 с буфером глубины по умолчанию:
// дальний слой (синий) на всю площадь, потом ближний (оранжевый) в середине, depthFunc LESS, по желанию polygonOffset(−1, −1)
// для ближнего; readPixels в центре — по цвету видно, кто выиграл (глубину readPixels не читает).
// Видеокарта считает вершину во float32: у границы (меньше двух шагов) результат может отличаться — такие случаи не сверяются.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import { FOVY, FS, PRESETS, VS, depth, layers, perspective, stepApprox, stepExact, type Layers } from './depthprecision';

afterAll(closeWebglChrome);

const CODE = (cases: Layers[]) => `const gl = canvas.getContext('webgl2', { antialias: false });
const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const p = gl.createProgram();
gl.attachShader(p, sh(gl.VERTEX_SHADER, ${JSON.stringify(VS)}));
gl.attachShader(p, sh(gl.FRAGMENT_SHADER, ${JSON.stringify(FS)}));
gl.linkProgram(p);
if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
gl.useProgram(p);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
const u = (n) => gl.getUniformLocation(p, n);
const perspective = ${perspective.toString()};
const half = Math.tan(${FOVY} / 2);
gl.uniform2f(u('uHalf'), half, half);
gl.enable(gl.DEPTH_TEST);
gl.depthFunc(gl.LESS);
const got = [], px = new Uint8Array(4);
for (const c of ${JSON.stringify(cases)}) {
  gl.clearColor(0, 0, 0, 1);
  gl.clearDepth(1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(u('uProj'), false, perspective(${FOVY}, 1, c.near, c.far));
  gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.uniform1f(u('uDist'), c.d); gl.uniform1f(u('uScale'), 1.2); gl.uniform3f(u('uColor'), 0, 0, 1);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  if (c.offset) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-1, -1); }
  gl.uniform1f(u('uDist'), c.d - c.gap); gl.uniform1f(u('uScale'), 0.5); gl.uniform3f(u('uColor'), 1, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.readPixels(4, 4, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  got.push(px[0] > 128 ? 1 : px[2] > 128 ? 0 : -1);
}`;

/** exp: [ближний выигрывает 1/0, на границе 1/0, подпись]. Случаи у границы (меньше 2.5 шага) не сверяются, остальные — точно. */
const TESTS = (exp: [number, number, string][]) => `const exp = ${JSON.stringify(exp)};
it('победитель по цвету', () => {
  expect(got.length).toBe(exp.length);
  expect(got.filter((g) => g < 0).length).toBe(0);
  const bad = [];
  got.forEach((g, i) => { if (!exp[i][1] && g !== exp[i][0]) bad.push(exp[i][2] + ': ' + (g ? 'ближний' : 'дальний')); });
  expect(bad.slice(0, 8)).toEqual([]);
});`;

async function check(cases: Layers[]) {
  const exp = cases.map((c): [number, number, string] => {
    const r = layers(c);
    return [r.frontWins ? 1 : 0, r.borderline ? 1 : 0, `n ${c.near} f ${c.far} d ${c.d} gap ${c.gap}${c.offset ? ' +offset' : ''} (запас ${r.margin.toFixed(2)})`];
  });
  const res = await chromeWebglTests(CODE(cases), TESTS(exp), [8, 8]);
  if (!res.tests?.length) return [`код не выполнился: ${JSON.stringify(res).slice(0, 300)}`];
  return res.tests.filter((t) => !t.passed).map((t) => t.error);
}

describe('depth precision: модель совпадает с WebGL2', () => {
  it('сетка near × far × d × зазор, с polygonOffset и без', async () => {
    const cases: Layers[] = [];
    for (const near of [0.01, 0.1, 1])
      for (const far of [100, 1000])
        for (const d of [2, 10, 50, 90])
          for (let k = 0; k <= 24; k++) {
            const gap = 1e-5 * 10 ** (k / 6); // от 0.01 мм до 10 см
            for (const offset of [false, true]) if (d - gap > near) cases.push({ near, far, d, gap, offset });
          }
    expect(await check(cases)).toEqual([]);
  });

  it('одна плоскость: без смещения дальний остаётся, со смещением ближний выигрывает', async () => {
    const cases: Layers[] = [];
    for (const near of [0.01, 0.1, 1]) for (const d of [3, 20, 90]) for (const offset of [false, true]) cases.push({ near, far: 100, d, gap: 0, offset });
    expect(await check(cases)).toEqual([]);
  });

  it('примеры визуализации', async () => {
    expect(await check(PRESETS.map((p) => p.layers))).toEqual([]);
  });
});

describe('depth precision: числа из урока', () => {
  it('глубина при n 0.1, f 100', () => {
    const lesson = [0, 0.5005, 0.8008, 0.9009, 0.99099, 0.998999, 0.999889, 1];
    [0.1, 0.2, 0.5, 1, 10, 50, 90, 100].forEach((d, i) => expect(depth(d, 0.1, 100)).toBeCloseTo(lesson[i], 4));
  });
  it('90% диапазона — до 10·near', () => expect(depth(1, 0.1, 100)).toBeCloseTo(0.9009, 4));
  it('шаг: таблица урока (far 100)', () => {
    const mm = (d: number, n: number) => stepApprox(d, n, 100) * 1000;
    expect(mm(10, 1)).toBeCloseTo(0.0059, 4);
    expect(mm(90, 1)).toBeCloseTo(0.48, 2);
    expect(mm(90, 0.1)).toBeCloseTo(4.82, 2);
    expect(mm(90, 0.01)).toBeCloseTo(48.3, 1);
    // far почти не влияет: 1.489 мм при far 100 и 1.490 мм при far 1000 (n 0.1, d 50)
    expect(mm(50, 0.1)).toBeCloseTo(1.489, 3);
    expect(stepApprox(50, 0.1, 1000) * 1000).toBeCloseTo(1.490, 3);
  });
  it('точный шаг почти равен приближённому', () => {
    for (const [d, n] of [[10, 1], [90, 0.1], [90, 0.01]]) expect(stepExact(d, n, 100) / stepApprox(d, n, 100)).toBeCloseTo(1, 2);
  });
  it('пример «одна плоскость»: без смещения ближний проигрывает', () => {
    expect(layers({ near: 0.1, far: 100, d: 90, gap: 0, offset: false }).frontWins).toBe(false);
    expect(layers({ near: 0.1, far: 100, d: 90, gap: 0, offset: true }).frontWins).toBe(true);
  });
});
