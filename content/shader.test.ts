// Шейдерные задачи и песочницы (env 'glsl'): те же проверки, что в content.test.ts, но рисует настоящий Chrome.
// Решение проходит тесты, заготовка — нет, песочница компилируется. Код обрезается (trim), как в приложении:
// `#version` должна быть первой строкой. Нужен Google Chrome (src/engine/gpu-chrome.test-util.ts).

import { afterAll, describe, expect, it } from 'vitest';
import { runTests } from '../src/engine/harness';
import { compileRequest, parseInfoLog, formatGlslErrors, shaderTestGlobals } from '../src/engine/glsl';
import { chromeGpu, closeChrome } from '../src/engine/gpu-chrome.test-util';
import type { ContentDef } from '../src/data/types';

const files = import.meta.glob<Record<string, ContentDef>>('./*/*.ex.ts', { eager: true });
const check = (code: string, tests: string) =>
  runTests('', tests, { extraGlobals: shaderTestGlobals(code.trim(), chromeGpu), testTimeoutMs: 10000 });

afterAll(closeChrome);

for (const [path, defs] of Object.entries(files)) {
  const glslDefs = Object.entries(defs).filter(
    ([, def]) => (def.type === 'exercise' || def.type === 'playground') && def.env === 'glsl',
  );
  if (glslDefs.length === 0) continue;

  describe(path, () => {
    for (const [name, def] of glslDefs) {
      if (def.type === 'exercise') {
        it(`${name}: решение проходит все тесты`, async () => {
          const res = await check(def.solution, def.tests);
          const failed = res.tests?.filter((t) => !t.passed) ?? [];
          expect(failed, failed.map((t) => `${t.name}\n${t.error}`).join('\n\n')).toEqual([]);
          expect(res.tests?.length).toBeGreaterThan(0);
        });
        it(`${name}: заготовка не проходит тесты`, async () => {
          const res = await check(def.starter, def.tests);
          expect(res.tests?.some((t) => !t.passed)).toBe(true);
        });
        if (def.kind !== 'bug') {
          it(`${name}: заготовка компилируется (ученик видит картинку, а не ошибку)`, async () => {
            const res = await chromeGpu(compileRequest(def.starter.trim()));
            expect(res.ok, formatGlslErrors(parseInfoLog(res.log ?? ''), res.stage)).toBe(true);
          });
        }
      }
      const display = def.type === 'exercise' || def.type === 'playground' ? def.display : undefined;
      if (display && display !== 'points') {
        it(`${name}: шейдер показа (display) компилируется`, async () => {
          const res = await chromeGpu({ fragment: display.trim(), width: 1, height: 1 });
          expect(res.ok, formatGlslErrors(parseInfoLog(res.log ?? ''), res.stage)).toBe(true);
        });
      }
      const scene = def.type === 'exercise' || def.type === 'playground' ? def.scene : undefined;
      if (scene) {
        it(`${name}: шейдер сцены (scene) компилируется`, async () => {
          const res = await chromeGpu({ fragment: scene.trim(), width: 1, height: 1 });
          expect(res.ok, formatGlslErrors(parseInfoLog(res.log ?? ''), res.stage)).toBe(true);
        });
      }
      const fragment = def.type === 'exercise' || def.type === 'playground' ? def.fragment : undefined;
      if (fragment && def.type !== 'quiz') {
        const vertex = def.type === 'exercise' ? def.solution : def.type === 'playground' ? def.code : '';
        it(`${name}: свой фрагментный шейдер (fragment) линкуется с вершинным`, async () => {
          const res = await chromeGpu({ vertex: vertex.trim(), fragment: fragment.trim(), width: 1, height: 1 });
          expect(res.ok, formatGlslErrors(parseInfoLog(res.log ?? ''), res.stage)).toBe(true);
        });
      }
      if (def.type === 'playground') {
        it(`${name}: песочница компилируется`, async () => {
          const res = await chromeGpu(compileRequest(def.code.trim()));
          expect(res.ok, formatGlslErrors(parseInfoLog(res.log ?? ''), res.stage)).toBe(true);
        });
      }
    }
  });
}
