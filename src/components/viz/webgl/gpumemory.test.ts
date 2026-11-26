// Сверка модели GpuMemoryViz с настоящим WebGL2 (Chrome без окна) на библиотеке MINI_THREE_13: сцена MEMORY_SCENE,
// последовательность замен геометрии и текстуры с dispose и без; после каждого кадра — живые объекты по журналу
// (create* − delete*) и склады рендерера (записи и байты).

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import { MINI_THREE_13 } from './minithree';
import { CUBE_BYTES, MEMORY_SCENE, START, TEXTURE_BYTES, liveFromCalls, simulate, type Action } from './gpumemory';

afterAll(closeWebglChrome);

const CODE = (actions: Action[]) => `const gl = canvas.getContext('webgl2', { antialias: false });
${MINI_THREE_13}
${MEMORY_SCENE}
const liveFromCalls = ${liveFromCalls.toString()};
const m = buildMemoryScene(gl);
const snap = () => ({ ...liveFromCalls(glCalls().map((c) => c.name)), ...m.stores() });
m.renderer.render(m.scene, m.camera);
const got = [snap()];
for (const a of ${JSON.stringify(actions)}) {
  m.swap(a.kind, a.dispose);
  m.renderer.render(m.scene, m.camera);
  got.push(snap());
}`;

const TESTS = (expected: unknown) => `it('счётчики', () => {
  expect(glErrors()).toEqual([]);
  expect(got).toEqual(${JSON.stringify(expected)});
});`;

async function check(actions: Action[]) {
  const res = await chromeWebglTests(CODE(actions), TESTS(simulate(actions)), [16, 16]);
  if (!res.tests?.length) return [`код не выполнился: ${JSON.stringify(res).slice(0, 400)}`];
  return res.tests.filter((t) => !t.passed).map((t) => t.error);
}

const A = (kind: Action['kind'], dispose: boolean): Action => ({ kind, dispose });

describe('gpumemory: модель совпадает с mini-three на WebGL2', () => {
  it('без dispose всё растёт', async () => {
    expect(await check([A('geometry', false), A('texture', false), A('geometry', false), A('texture', false)])).toEqual([]);
  }, 30000);
  it('с dispose всё ровно', async () => {
    expect(await check([A('geometry', true), A('texture', true), A('geometry', true), A('texture', true)])).toEqual([]);
  }, 30000);
  it('вперемешку', async () => {
    expect(await check([A('texture', false), A('geometry', true), A('geometry', false), A('texture', true), A('texture', false)])).toEqual([]);
  }, 30000);
});

describe('gpumemory: числа из урока', () => {
  it('куб 648 Б, текстура 1024² — 4 МиБ', () => {
    expect(CUBE_BYTES).toBe(648);
    expect(TEXTURE_BYTES).toBe(4 * 1024 * 1024);
  });
  it('десять замен без dispose: +10 текстур и 40 МиБ; с dispose — как в начале', () => {
    const leak = simulate(Array.from({ length: 10 }, () => A('texture', false))).at(-1)!;
    expect(leak.glTextures - START.glTextures).toBe(10);
    expect(leak.bytes - START.bytes).toBe(40 * 1024 * 1024);
    expect(simulate(Array.from({ length: 10 }, () => A('texture', true))).at(-1)).toEqual(START);
  });
});
