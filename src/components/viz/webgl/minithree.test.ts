// mini-three и MiniThreeViz в настоящем WebGL2 (Chrome без окна): тот же код (MINI_THREE + DEMO_SCENE), что выполняет
// визуализация. Проверяем числа вызовов gl, на которые опирается текст урока 39/12, порядок объектов, разбор журнала
// по объектам и то, что кэши и сортировка не меняют картинку. Плюс сверка матриц с настоящим Three.js (Node).

import { afterAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import { DEMO_SCENE, MINI_THREE, MT_CLASSES, MT_MAT4, MT_OBJECT3D, groupCalls, frameStats } from './minithree';

afterAll(closeWebglChrome);

const CODE = `const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });\n${MINI_THREE}\n${DEMO_SCENE}`;

const MODES = {
  all: { sort: true, programCache: true, stateCache: true },
  noSort: { sort: false, programCache: true, stateCache: true },
  noProgramCache: { sort: true, programCache: false, stateCache: true },
  noStateCache: { sort: true, programCache: true, stateCache: false },
  none: { sort: false, programCache: false, stateCache: false },
};

type Stats = { total: number; useProgram: number; bindVertexArray: number; uniform: number; draw: number; createProgram: number };

/** Числа из текста урока: кадр 1 и кадр 2 для каждого режима. */
const WANT: Record<keyof typeof MODES, { f1: Stats; f2: Stats; order: string }> = {
  all: {
    f1: { total: 106, useProgram: 2, bindVertexArray: 3, uniform: 12, draw: 5, createProgram: 2 },
    f2: { total: 23, useProgram: 2, bindVertexArray: 2, uniform: 12, draw: 5, createProgram: 0 },
    order: 'sun planet rock moon comet',
  },
  noSort: {
    f1: { total: 108, useProgram: 4, bindVertexArray: 3, uniform: 12, draw: 5, createProgram: 2 },
    f2: { total: 25, useProgram: 4, bindVertexArray: 2, uniform: 12, draw: 5, createProgram: 0 },
    order: 'sun planet moon rock comet',
  },
  noProgramCache: {
    f1: { total: 197, useProgram: 5, bindVertexArray: 3, uniform: 18, draw: 5, createProgram: 5 },
    f2: { total: 32, useProgram: 5, bindVertexArray: 2, uniform: 18, draw: 5, createProgram: 0 },
    order: 'sun planet moon rock comet',
  },
  noStateCache: {
    f1: { total: 113, useProgram: 5, bindVertexArray: 7, uniform: 12, draw: 5, createProgram: 2 },
    f2: { total: 29, useProgram: 5, bindVertexArray: 5, uniform: 12, draw: 5, createProgram: 0 },
    order: 'sun planet rock moon comet',
  },
  none: {
    f1: { total: 201, useProgram: 5, bindVertexArray: 7, uniform: 18, draw: 5, createProgram: 5 },
    f2: { total: 35, useProgram: 5, bindVertexArray: 5, uniform: 18, draw: 5, createProgram: 0 },
    order: 'sun planet moon rock comet',
  },
};

describe('mini-three: визуализация в WebGL2', () => {
  it('числа вызовов по режимам, порядок, одинаковая картинка, без ошибок', async () => {
    const tests = `
it('сверка', () => {
  const OUT = {};
  const st = (cs) => ({ total: cs.length, useProgram: cs.filter((c) => c.name === 'useProgram').length,
    bindVertexArray: cs.filter((c) => c.name === 'bindVertexArray').length, uniform: cs.filter((c) => /^uniform/.test(c.name)).length,
    draw: cs.filter((c) => /^draw/.test(c.name)).length, createProgram: cs.filter((c) => c.name === 'createProgram').length });
  const shot = () => { const d = new Uint8Array(96 * 96 * 4); gl.readPixels(0, 0, 96, 96, gl.RGBA, gl.UNSIGNED_BYTE, d); return d; };
  let ref = null;
  for (const [mode, opts] of Object.entries(${JSON.stringify(MODES)})) {
    const { scene, camera, renderer } = buildDemo(gl, { ...opts, hidden: [], angle: 0.6 });
    const order = [];
    scene.traverse((o) => { if (o.isMesh) o.onBeforeRender = () => order.push(o.name); });
    const a = glCalls().length; renderer.render(scene, camera);
    const b = glCalls().length; order.length = 0; renderer.render(scene, camera);
    const c = glCalls().length;
    const img = shot();
    if (!ref) ref = img;
    let diff = 0;
    for (let i = 0; i < img.length; i++) diff = Math.max(diff, Math.abs(img[i] - ref[i]));
    OUT[mode] = { f1: st(glCalls().slice(a, b)), f2: st(glCalls().slice(b, c)), order: order.join(' '), diff };
  }
  OUT.errors = glErrors().length;
  // невидимая орбита прячет планету и луну
  const hid = buildDemo(gl, { sort: true, programCache: true, stateCache: true, hidden: ['orbit'], angle: 0.6 });
  const h0 = glCalls().length;
  hid.renderer.render(hid.scene, hid.camera);
  OUT.hiddenDraws = glCalls().slice(h0).filter((x) => /^draw/.test(x.name)).length;
  expect(OUT).toEqual(${JSON.stringify({
    ...Object.fromEntries(Object.entries(WANT).map(([k, v]) => [k, { ...v, diff: 0 }])),
    errors: 0,
    hiddenDraws: 3,
  })});
});`;
    const res = await chromeWebglTests(CODE, tests, [96, 96]);
    if (res.error) throw new Error(res.error);
    const failed = (res.tests ?? []).filter((t) => !t.passed).map((t) => `${t.name}: ${t.error}`);
    expect(failed).toEqual([]);
  });

  it('groupCalls: список, начало кадра и группы по объектам', () => {
    const calls = ['createShader', 'linkProgram', 'clearColor', 'clear', 'useProgram', 'drawElements', 'uniformMatrix4fv', 'drawElements'].map(
      (name) => ({ name, args: '' }),
    );
    const groups = groupCalls(calls, [
      { at: 4, name: 'sun' },
      { at: 6, name: 'rock' },
    ]);
    expect(groups.map((g) => [g.id, g.calls.length])).toEqual([
      ['list', 2],
      ['frame', 2],
      ['sun', 2],
      ['rock', 2],
    ]);
    expect(groupCalls(calls.slice(2), [{ at: 2, name: 'sun' }]).map((g) => g.id)).toEqual(['frame', 'sun']);
    expect(frameStats(calls)).toEqual({ total: 8, prepare: 2, useProgram: 1, bindVertexArray: 0, uniform: 1, draw: 2 });
  });
});

describe('mini-three: матрицы как в Three.js r187', () => {
  const lib = new Function(`${MT_MAT4}${MT_OBJECT3D}${MT_CLASSES}return { Object3D, PerspectiveCamera, mat4 };`)() as {
    Object3D: new () => { position: number[]; rotation: number[]; scale: number[]; matrix: Float32Array; matrixWorld: Float32Array; add(o: unknown): void; updateMatrixWorld(): void };
    PerspectiveCamera: new (fov: number, aspect: number, near: number, far: number) => { projectionMatrix: Float32Array };
    mat4: { invert(m: Float32Array): Float32Array };
  };
  const diff = (a: ArrayLike<number>, b: ArrayLike<number>) => Math.max(...Array.from(a, (v, i) => Math.abs(v - b[i])));

  it('локальная и мировая матрицы, проекция, обратная', () => {
    const p = new lib.Object3D();
    p.position = [1, 2, 3];
    p.rotation = [0.3, 0.5, 0.7];
    p.scale = [2, 2, 2];
    const c = new lib.Object3D();
    c.position = [0.5, -1, 0];
    c.rotation = [0, 1.1, 0];
    p.add(c);
    p.updateMatrixWorld();
    const tp = new THREE.Object3D();
    tp.position.set(1, 2, 3);
    tp.rotation.set(0.3, 0.5, 0.7);
    tp.scale.set(2, 2, 2);
    const tc = new THREE.Object3D();
    tc.position.set(0.5, -1, 0);
    tc.rotation.set(0, 1.1, 0);
    tp.add(tc);
    tp.updateMatrixWorld();
    expect(diff(p.matrix, tp.matrix.elements)).toBeLessThan(1e-6);
    expect(diff(c.matrixWorld, tc.matrixWorld.elements)).toBeLessThan(1e-6);
    expect(diff(lib.mat4.invert(c.matrixWorld), tc.matrixWorld.clone().invert().elements)).toBeLessThan(1e-6);
    const cam = new lib.PerspectiveCamera(50, 1.5, 0.1, 100);
    expect(diff(cam.projectionMatrix, new THREE.PerspectiveCamera(50, 1.5, 0.1, 100).projectionMatrix.elements)).toBeLessThan(1e-6);
  });
});
