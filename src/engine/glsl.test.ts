import { afterAll, describe, expect, it } from 'vitest';
import {
  parseInfoLog, parseUniformControls, fragmentTestGlobals, vertexTestGlobals, imageDiff, isVertexShader, vertexOutputs, meshFragment, lookAt, perspective,
} from './glsl';
import { runTests } from './harness';
import { chromeGpu, closeChrome } from './gpu-chrome.test-util';

afterAll(closeChrome);

const HEAD = '#version 300 es\nprecision highp float;\nuniform vec2 uResolution;\nout vec4 fragColor;\n';
const UV = `${HEAD}void main() {\n  vec2 uv = gl_FragCoord.xy / uResolution;\n  fragColor = vec4(uv, 0.0, 1.0);\n}`;

describe('parseInfoLog', () => {
  it('строки и пояснения из лога ANGLE', () => {
    const log = "ERROR: 0:5: 'foo' : undeclared identifier\nERROR: 0:6: '=' : cannot convert from 'const int' to 'highp float'\n";
    const errors = parseInfoLog(log);
    expect(errors.map((e) => e.line)).toEqual([5, 6]);
    expect(errors[0].message).toBe("'foo' : undeclared identifier");
    expect(errors[1].hint).toMatch(/1\.0/);
  });
  it('строка без номера', () => {
    expect(parseInfoLog('Программа не слинковалась')).toEqual([{ line: null, message: 'Программа не слинковалась' }]);
  });
});

describe('parseUniformControls', () => {
  it('подсказки в комментариях и значения по умолчанию', () => {
    const src = [
      'uniform float uTime;',
      'uniform float uRadius; // @range 0 2 0.5',
      'uniform int uCount; // @range 1 12 5',
      'uniform vec3 uColor; // @color #ff8000',
      'uniform bool uGrid; // @toggle true',
      'uniform float uPlain;',
      'uniform float uFreq; // @range 0.1 4 1 — сколько раз в секунду',
    ].join('\n');
    const c = parseUniformControls(src);
    expect(c.map((x) => x.name)).toEqual(['uRadius', 'uCount', 'uColor', 'uGrid', 'uPlain', 'uFreq']);
    expect(c[0]).toMatchObject({ kind: 'range', min: 0, max: 2, value: 0.5, int: false });
    expect(c[1]).toMatchObject({ kind: 'range', int: true, step: 1, value: 5 });
    expect(c[2]).toMatchObject({ kind: 'color', value: [1, 128 / 255, 0] });
    expect(c[3]).toMatchObject({ kind: 'toggle', value: true });
    expect(c[4]).toMatchObject({ kind: 'range', min: 0, max: 1, value: 0 });
    expect(c[5]).toMatchObject({ kind: 'range', min: 0.1, max: 4, value: 1, step: (4 - 0.1) / 200 });
  });
});

describe('GPU (настоящий Chrome)', () => {
  it('uv-градиент: пиксели в центрах, начало внизу слева, float без округления', async () => {
    const res = await chromeGpu({ fragment: UV, width: 4, height: 2 });
    expect(res.ok).toBe(true);
    expect(res.float).toBe(true);
    // пиксель (0,0): центр (0.5, 0.5) → uv (0.125, 0.25)
    expect(res.pixels!.slice(0, 4)).toEqual([0.125, 0.25, 0, 1]);
    // последний пиксель (3,1): центр (3.5, 1.5) → (0.875, 0.75)
    expect(res.pixels!.slice(-4)).toEqual([0.875, 0.75, 0, 1]);
  });

  it('ошибка компиляции — лог с номером строки', async () => {
    const res = await chromeGpu({ fragment: `${HEAD}void main() {\n  fragColor = vec4(foo);\n}`, width: 1, height: 1 });
    expect(res).toMatchObject({ ok: false, stage: 'fragment' });
    expect(parseInfoLog(res.log!)[0]).toMatchObject({ line: 6 });
  });

  it('uniforms: float, vec3, bool, int; значения вне 0..1 не обрезаются', async () => {
    const src = `${HEAD}uniform float uA;\nuniform vec3 uC;\nuniform bool uB;\nuniform int uN;\nvoid main() { fragColor = vec4(uC * uA, uB ? float(uN) : -1.0); }`;
    const res = await chromeGpu({ fragment: src, width: 1, height: 1, uniforms: { uA: 2, uC: [0.25, 0.5, 1], uB: true, uN: 7 } });
    expect(res.pixels).toEqual([0.5, 1, 2, 7]);
  });

  it('вершинный шейдер даёт vUv', async () => {
    const src = '#version 300 es\nprecision highp float;\nin vec2 vUv;\nout vec4 fragColor;\nvoid main() { fragColor = vec4(vUv, 0.0, 1.0); }';
    const res = await chromeGpu({ fragment: src, width: 2, height: 2 });
    expect(res.pixels!.slice(0, 2)).toEqual([0.25, 0.25]);
  });

  it('тесты задачи через harness: render, compile, diff', async () => {
    const tests = `
      it('цвет в углах', async () => {
        const img = await render({ size: [8, 8] });
        expect(img.at(0, 0)[0]).toBeCloseTo(1 / 16);
        expect(img.at(0.99, 0.99)[1]).toBeCloseTo(15 / 16);
      });
      it('сломанный шейдер не компилируется', async () => {
        const res = await compile(SHADER.replace('uv,', 'uvv,'));
        expect(res.ok).toBe(false);
        expect(res.errors[0].line).toBe(7);
      });
      it('совпадает сам с собой', async () => {
        expect(diff(await render(), await renderSource(SHADER))).toBe(0);
      });`;
    const res = await runTests('', tests, { extraGlobals: fragmentTestGlobals(UV, chromeGpu), testTimeoutMs: 10000 });
    expect(res.tests?.filter((t) => !t.passed)).toEqual([]);
    expect(res.tests).toHaveLength(3);
  });

  it('render бросает понятную ошибку компиляции', async () => {
    const g = fragmentTestGlobals(`${HEAD}void main() { fragColor = vec4(1); float x = 1; }`, chromeGpu);
    await expect(g.render()).rejects.toThrow(/строка 5: .*cannot convert[\s\S]*1\.0/);
    expect(imageDiff).toBeTypeOf('function');
  });

  it('ping-pong: состояние переживает шаги, соседи через край — с другой стороны (REPEAT)', async () => {
    // каждый шаг: значение = значение соседа слева + 1 (сдвиг вправо со счётчиком)
    const SHIFT = `${HEAD}uniform sampler2D uState;
uniform int uFrame;
void main() {
  if (uFrame == 0) { fragColor = vec4(gl_FragCoord.x < 1.0 ? 10.0 : 0.0, 0.0, 0.0, 1.0); return; }
  vec2 left = (gl_FragCoord.xy - vec2(1.0, 0.0)) / uResolution;
  fragColor = texture(uState, left) + vec4(0.0, 1.0, 0.0, 0.0);
}`;
    const g = fragmentTestGlobals(SHIFT, chromeGpu);
    const first = await g.simulate({ size: [4, 1], steps: 1 });
    expect([0, 1, 2, 3].map((x) => first.px(x, 0)[0])).toEqual([10, 0, 0, 0]);
    const three = await g.simulate({ size: [4, 1], steps: 3 });
    // шаг 0 — инициализация, шаги 1 и 2 сдвигают 10 на две клетки вправо и прибавляют g дважды
    expect([0, 1, 2, 3].map((x) => three.px(x, 0)[0])).toEqual([0, 0, 10, 0]);
    expect(three.px(2, 0)[1]).toBe(2);
    // init вместо uFrame == 0; первый шаг с uFrame = 1; правый край переходит в левый
    const wrap = await g.simulate({ size: [4, 1], steps: 1, init: (x) => [x === 3 ? 7 : 0, 0, 0, 1] });
    expect([0, 1, 2, 3].map((x) => wrap.px(x, 0)[0])).toEqual([7, 0, 0, 0]);
    // продолжение с картинки прошлого шага
    const next = await g.simulate({ steps: 1, init: wrap });
    expect(next.px(1, 0)[0]).toBe(7);
    expect(next.px(1, 0)[1]).toBe(2);
    await expect(fragmentTestGlobals(UV, chromeGpu).simulate()).rejects.toThrow(/uState/);
  });
});

describe('вершинный режим (урок 12)', () => {
  const WAVE = `#version 300 es
in vec3 position;
in vec2 uv;
uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProjection;
uniform float uTime;
out vec2 vUv;
out float vHeight;
void main() {
  vec3 p = position;
  p.y += 0.5 * sin(3.0 * p.x + uTime);
  vUv = uv;
  vHeight = p.y;
  gl_PointSize = 4.0;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}`;

  it('isVertexShader, vertexOutputs, meshFragment', () => {
    expect(isVertexShader(WAVE)).toBe(true);
    expect(isVertexShader(UV)).toBe(false);
    expect(vertexOutputs(WAVE).map((v) => v.name)).toEqual(['vUv', 'vHeight']);
    const frag = meshFragment(WAVE);
    expect(frag).toMatch(/in vec2 vUv;/);
    expect(frag).not.toMatch(/vNormal/);
  });

  it('lookAt и perspective: точка цели — в центре экрана, ближе near → z = −1', () => {
    const eye: [number, number, number] = [0, 0, 5];
    const v = lookAt(eye, [0, 0, 0]);
    // начало мира — на 5 единиц перед камерой: (0, 0, −5) в пространстве камеры
    expect(v[14]).toBeCloseTo(-5, 6);
    const p = perspective(Math.PI / 2, 1, 1, 10);
    // точка на near (z = −1) → z_ndc = −1; на far (z = −10) → 1
    const zNdc = (z: number) => (p[10] * z + p[14]) / (p[11] * z);
    expect(zNdc(-1)).toBeCloseTo(-1, 6);
    expect(zNdc(-10)).toBeCloseTo(1, 6);
  });

  it('transform: выходы каждой вершины и gl_PointSize', async () => {
    const g = vertexTestGlobals(WAVE, chromeGpu);
    const out = (await g.transform({ points: [[0, 0, 0], [0.5, 0, -0.5]], uniforms: { uTime: 1 } }));
    expect(out[0].position).toEqual([0, expect.closeTo(0.5 * Math.sin(1), 5), 0, 1]);
    expect(out[1].vHeight).toBeCloseTo(0.5 * Math.sin(2.5), 5);
    expect(out[1].vUv).toEqual([0.75, 0.75]);
    expect(out[0].pointSize).toBe(4);
    const grid = (await g.transform());
    expect(grid.length).toBe(81);
  });

  it('render: сетка с камерой рисуется, ошибки вершинного шейдера — со стадией', async () => {
    const g = vertexTestGlobals(WAVE, chromeGpu);
    const img = (await g.render({ size: [24, 24] }));
    expect(img.at(0.5, 0.5)[0]).toBeGreaterThan(0.3); // плоскость в центре кадра
    expect(img.at(0.02, 0.98)).toEqual([expect.closeTo(0.07, 5), expect.closeTo(0.08, 5), expect.closeTo(0.11, 5), 1]); // фон
    const sphere = (await g.render({ size: [24, 24], mesh: { kind: 'sphere', segments: 12 } }));
    expect(imageDiff(img, sphere)).toBeGreaterThan(0.01);
    const bad = await g.compile(WAVE.replace('vHeight = p.y;', 'vHeight = p;'));
    expect(bad.ok).toBe(false);
    expect(bad.stage).toBe('vertex');
    expect(bad.errors[0].line).toBe(14);
  });
});

describe('постпроцессинг (урок 17)', () => {
  const POST = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uPrevious;
uniform vec2 uResolution;
uniform int uPass;
out vec4 fragColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec4 prev = texture(uPrevious, uv);
  // проход 0: удвоить сцену; проход 1: прибавить к прошлому исходную сцену; в альфу — номер прохода
  if (uPass == 0) fragColor = vec4(prev.rgb * 2.0, 0.0);
  else fragColor = vec4(prev.rgb + texture(uScene, uv).rgb, float(uPass));
}`;
  it('usesPost: uScene или uPrevious, но не uState', async () => {
    const { usesPost } = await import('./glsl');
    expect(usesPost(POST)).toBe(true);
    expect(usesPost(UV)).toBe(false);
    expect(usesPost('uniform sampler2D uState;\nuniform sampler2D uScene;')).toBe(false);
  });
  it('сцена-функция, два прохода: uPrevious — выход прошлого, uScene — исходник, значения > 1 не обрезаются', async () => {
    const g = fragmentTestGlobals(POST, chromeGpu);
    const scene = (x: number, y: number) => [x / 4, y, 0.75, 1];
    const one = await g.render({ size: [4, 2], scene });
    expect(one.px(3, 1)).toEqual([1.5, 2, 1.5, 0]);
    const two = await g.render({ size: [4, 2], scene, passes: 2 });
    expect(two.px(3, 1)).toEqual([2.25, 3, 2.25, 1]);
    expect(two.px(1, 0)).toEqual([0.75, 0, 2.25, 1]);
  });
  it('LINEAR: выборка между центрами texel — среднее соседей; за краем — крайний (CLAMP_TO_EDGE)', async () => {
    const MID = POST.replace('vec4 prev = texture(uPrevious, uv);', 'vec4 prev = texture(uScene, uv + vec2(0.5, 0.0) / uResolution) * 0.5;');
    const img = await fragmentTestGlobals(MID, chromeGpu).render({ size: [4, 1], scene: (x: number) => [x, 0, 0, 1] });
    expect(img.px(0, 0)[0]).toBeCloseTo(0.5, 5); // между 0 и 1
    expect(img.px(3, 0)[0]).toBeCloseTo(3, 5); // правее последнего — он сам
  });
  it('сцена по умолчанию и сцена-шейдер; ошибка шейдера без uScene', async () => {
    const g = fragmentTestGlobals(POST, chromeGpu);
    const img = await g.render({ size: [64, 32] });
    expect(img.mean()[2]).toBeGreaterThan(0.1);
    const red = '#version 300 es\nprecision highp float;\nout vec4 fragColor;\nvoid main() { fragColor = vec4(0.25, 0.0, 0.0, 1.0); }';
    expect((await g.render({ size: [2, 2], scene: red })).px(0, 0)[0]).toBe(0.5);
    await expect(fragmentTestGlobals(UV, chromeGpu).render({ scene: red })).rejects.toThrow(/uScene/);
  });
});

describe('текстуры uTexture / uTexture2 (урок 14)', () => {
  const TEX = `#version 300 es
precision highp float;
uniform sampler2D uTexture;
uniform vec2 uResolution;
uniform vec2 uScale;
uniform vec2 uOffset;
out vec4 fragColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  fragColor = texture(uTexture, uv * uScale + uOffset);
}`;
  const S = { uScale: [1, 1], uOffset: [0, 0] };
  it('usedTextures и resolveTextures', async () => {
    const { usedTextures, resolveTextures } = await import('./glsl');
    expect(usedTextures(TEX)).toEqual(['uTexture']);
    expect(usedTextures('uniform sampler2D uTexture2;\nuniform highp sampler2D uTexture;')).toEqual(['uTexture', 'uTexture2']);
    expect(resolveTextures({ uTexture: 'grid', uTexture2: { wrap: 'clamp' } })).toEqual({
      uTexture: { image: 'grid', filter: 'mipmap', wrap: 'repeat' },
      uTexture2: { image: 'noise', filter: 'mipmap', wrap: 'clamp' },
      uTexture3: { image: 'grid', filter: 'mipmap', wrap: 'repeat' },
    });
    expect(usedTextures('uniform sampler2D uTexture3;')).toEqual(['uTexture3']);
  });
  it('встроенная картинка 1:1 — те же пиксели, что textureImage; строка 0 — низ', async () => {
    const g = fragmentTestGlobals(TEX, chromeGpu);
    for (const name of ['photo', 'grid', 'noise', 'checker'] as const) {
      const img = await g.render({ size: [256, 256], uniforms: S, textures: { uTexture: name } });
      const ref = (g.textureImage as (n: string) => import('./glsl').ShaderImage)(name);
      expect(imageDiff(img, ref), name).toBeLessThan(1e-6);
    }
    const photo = await g.render({ size: [256, 256], uniforms: S });
    expect(photo.at(0.5, 0.9)[2]).toBeGreaterThan(photo.at(0.5, 0.9)[0]); // вверху небо (синее)
  });
  it('свои пиксели: NEAREST, LINEAR, wrap repeat / clamp / mirror', async () => {
    const g = fragmentTestGlobals(TEX, chromeGpu);
    const ramp = (x: number) => [x / 3, 0, 0, 1]; // 4×1: 0, 1/3, 2/3, 1 (в 8 битах: 0, 85, 170, 255)
    const opts = (filter: 'nearest' | 'linear', wrap: 'repeat' | 'clamp' | 'mirror', scale = 1, offset = 0) => ({
      size: [8, 1] as [number, number],
      uniforms: { uScale: [scale, 1], uOffset: [offset, 0] },
      textures: { uTexture: { image: ramp, size: [4, 1] as [number, number], filter, wrap } },
    });
    // 8 пикселей на 4 texel: NEAREST повторяет каждый дважды
    const near = await g.render(opts('nearest', 'repeat'));
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((x) => Math.round(near.px(x, 0)[0] * 255))).toEqual([0, 0, 85, 85, 170, 170, 255, 255]);
    // LINEAR: центр пикселя 1 — u = 3/16, между texel 0 (1/8) и 1 (3/8) на четверти пути
    const lin = await g.render(opts('linear', 'clamp'));
    expect(lin.px(1, 0)[0]).toBeCloseTo((85 / 255) * 0.25, 2);
    expect(lin.px(7, 0)[0]).toBeCloseTo(1, 5); // за последним центром — clamp, сам крайний
    // uv от 1 до 2: repeat — то же, clamp — крайний, mirror — задом наперёд
    const rep = await g.render(opts('nearest', 'repeat', 1, 1));
    const cl = await g.render(opts('nearest', 'clamp', 1, 1));
    const mir = await g.render(opts('nearest', 'mirror', 1, 1));
    expect(rep.px(0, 0)[0]).toBe(0);
    expect(cl.px(0, 0)[0]).toBe(1);
    expect(mir.px(0, 0)[0]).toBe(1);
    expect(mir.px(7, 0)[0]).toBe(0);
    // LINEAR + repeat: левее первого центра смешивается с последним texel (шов не виден)
    const wrapLin = await g.render(opts('linear', 'repeat'));
    expect(wrapLin.px(0, 0)[0]).toBeCloseTo(0.25, 2);
  });
  it('mipmap: при сильном уменьшении шахматка усредняется в серый, без mipmap — рябь', async () => {
    const g = fragmentTestGlobals(TEX, chromeGpu);
    const small = { size: [32, 32] as [number, number], uniforms: { uScale: [7.3, 7.3], uOffset: [0, 0] } };
    const mip = await g.render({ ...small, textures: { uTexture: { image: 'checker', filter: 'mipmap' } } });
    const lin = await g.render({ ...small, textures: { uTexture: { image: 'checker', filter: 'linear' } } });
    const spread = (img: import('./glsl').ShaderImage) => {
      let lo = 1, hi = 0;
      for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const r = img.px(x, y)[0]; lo = Math.min(lo, r); hi = Math.max(hi, r); }
      return hi - lo;
    };
    expect(spread(mip)).toBeLessThan(0.2);
    expect(spread(lin)).toBeGreaterThan(0.6);
  });
  it('uTexture2, текстура в шейдере сцены и ошибки', async () => {
    const TWO = TEX.replace('uniform sampler2D uTexture;', 'uniform sampler2D uTexture;\nuniform sampler2D uTexture2;')
      .replace('fragColor = texture(uTexture, uv * uScale + uOffset);', 'fragColor = texture(uTexture2, uv) - texture(uTexture, uv);');
    const g = fragmentTestGlobals(TWO, chromeGpu);
    const img = await g.render({ size: [2, 2], textures: { uTexture: { image: (x) => [x * 0.2, 0, 0, 1], size: [2, 2] }, uTexture2: { image: () => [1, 1, 1, 1], size: [1, 1] } } });
    expect(img.px(1, 0)[0]).toBeCloseTo(0.8, 2); // 1 − 0.2: размер текстуры = размеру картинки, без уменьшения
    await expect(fragmentTestGlobals(UV, chromeGpu).render({ textures: { uTexture: 'grid' } })).rejects.toThrow(/uTexture/);
    const POSTTEX = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform vec2 uResolution;
out vec4 fragColor;
void main() { fragColor = texture(uScene, gl_FragCoord.xy / uResolution); }`;
    const scene = `#version 300 es
precision highp float;
uniform sampler2D uTexture;
uniform vec2 uResolution;
out vec4 fragColor;
void main() { fragColor = texture(uTexture, gl_FragCoord.xy / uResolution); }`;
    const viaScene = await fragmentTestGlobals(POSTTEX, chromeGpu).render({ size: [4, 4], scene, textures: { uTexture: { image: (x, y) => [x / 4, y / 4, 0, 1], filter: 'nearest' } } });
    expect(viaScene.px(3, 2)[0]).toBeCloseTo(191 / 255, 2);
  });
});
