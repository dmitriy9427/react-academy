// Сверка модели BlendOrderViz с настоящим WebGL2 (Chrome без окна) на библиотеке урока MINI_THREE_13:
// холст 240×240, стена и три стекла (ORDER_SCENE), все 6 порядков добавления × sortObjects × запись глубины,
// случайные цвета и α. readPixels всего кадра, сравниваются пиксели сетки с шагом 6, кроме тех, что у края стекла.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import { MINI_THREE_13 } from './minithree';
import { ORDER_SCENE, PRESETS, SIZE, pixelSteps, type GlassId, type OrderConfig } from './blendorder';

afterAll(closeWebglChrome);

const STEP = 6;

const CODE = (configs: OrderConfig[]) => `const gl = canvas.getContext('webgl2', { antialias: false });
${MINI_THREE_13}
${ORDER_SCENE}
const { renderer, scene, camera, apply } = buildOrderScene(gl);
const got = [], buf = new Uint8Array(${SIZE * SIZE * 4});
for (const c of ${JSON.stringify(configs)}) {
  apply(c);
  renderer.render(scene, camera);
  renderer.render(scene, camera);                 // второй кадр: состояние после прозрачного прохода возвращено
  gl.readPixels(0, 0, ${SIZE}, ${SIZE}, gl.RGBA, gl.UNSIGNED_BYTE, buf);
  const row = [];
  for (let y = 1; y < ${SIZE}; y += ${STEP}) for (let x = 1; x < ${SIZE}; x += ${STEP}) {
    const i = (y * ${SIZE} + x) * 4;
    row.push(buf[i], buf[i + 1], buf[i + 2], buf[i + 3]);
  }
  got.push(row);
}
if (gl.getError() !== gl.NO_ERROR) throw new Error('ошибка gl');`;

/** expected[конфиг][точка] = 4 байта или null (у края — не сверяем). Допуск 1: видеокарта смешивает в фиксированной точке. */
const TESTS = (expected: (number[] | null)[][]) => `const exp = ${JSON.stringify(expected)};
it('пиксели', () => {
  expect(got.length).toBe(exp.length);
  const bad = [];
  exp.forEach((pts, ci) => pts.forEach((e, k) => {
    if (!e) return;
    const g = got[ci].slice(k * 4, k * 4 + 4);
    if (g.some((v, j) => Math.abs(v - e[j]) > 1)) bad.push('конфиг ' + ci + ', точка ' + k + ': ' + g + ' вместо ' + e);
  }));
  expect(bad.length + ' расхождений: ' + bad.slice(0, 4).join('; ')).toBe('0 расхождений: ');
});`;

function expectedFor(c: OrderConfig): (number[] | null)[] {
  const out: (number[] | null)[] = [];
  for (let y = 1; y < SIZE; y += STEP)
    for (let x = 1; x < SIZE; x += STEP) {
      const r = pixelSteps(c, x, y);
      out.push(r.edge ? null : r.bytes);
    }
  return out;
}

async function check(configs: OrderConfig[]) {
  const res = await chromeWebglTests(CODE(configs), TESTS(configs.map(expectedFor)), [SIZE, SIZE]);
  if (!res.tests?.length) return [`код не выполнился: ${JSON.stringify(res).slice(0, 300)}`];
  return res.tests.filter((t) => !t.passed).map((t) => t.error);
}

const perms = (a: GlassId[]): GlassId[][] => (a.length <= 1 ? [a] : a.flatMap((x) => perms(a.filter((y) => y !== x)).map((p) => [x, ...p])));

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const rq = (k: number) => Math.round(rnd() * k) / k;      // «ровные» числа, как у ползунков

describe('blendorder: модель совпадает с mini-three на WebGL2', () => {
  it('6 порядков × sortObjects × запись глубины, случайные цвета и α', async () => {
    const configs: OrderConfig[] = [];
    for (const order of perms(['g', 'b', 'r']))
      for (const sort of [true, false])
        for (const depthWrite of [false, true])
          configs.push({
            sort,
            depthWrite,
            glasses: order.map((id) => ({ id, rgb: [rq(255), rq(255), rq(255)], alpha: rq(20) })),
          });
    expect(await check(configs)).toEqual([]);
  }, 30000);

  it('примеры визуализации', async () => {
    expect(await check(PRESETS.map((p) => p.config))).toEqual([]);
  }, 30000);
});

describe('blendorder: числа из урока', () => {
  // Урок — байты Chrome; модель на границе .5 округляет вверх: 0.5 + 0.5 · 128/255 = 0.75098 → 191.5 → 192, у GPU 191
  for (const p of PRESETS)
    it(p.label, () => {
      const r = pixelSteps(p.config, ...p.pixel);
      expect(r.edge).toBe(false);
      expect(r.over.sort()).toEqual(['g', 'r']);
      r.bytes.forEach((b, k) => expect(Math.abs(b - p.expect[k])).toBeLessThanOrEqual(1));
    });
});
