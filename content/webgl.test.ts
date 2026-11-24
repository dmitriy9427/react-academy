// Задачи и песочницы «голого» WebGL (env 'webgl'): те же проверки, что в content.test.ts, но код выполняет настоящий
// Chrome (src/engine/webgl-chrome.test-util.ts). Решение проходит тесты, заготовка — нет; песочница выполняется без
// исключений и без ошибок WebGL (и без неудачных компиляций) в настройке и первых кадрах.

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../src/engine/webgl-chrome.test-util';
import type { ContentDef } from '../src/data/types';

const files = import.meta.glob<Record<string, ContentDef>>('./*/*.ex.ts', { eager: true });

afterAll(closeWebglChrome);

const playgroundTests = (errors: boolean) => `
it('песочница работает без ошибок', async () => {
  await frames(3);
  ${errors ? 'expect(glErrors().length + glLogs().length).toBeGreaterThan(0);' : 'expect(glErrors()).toEqual([]);\n  expect(glLogs()).toEqual([]);'}
  expect(glCalls().length).toBeGreaterThan(0);
});`;

for (const [path, defs] of Object.entries(files)) {
  const webglDefs = Object.entries(defs).filter(
    ([, def]) => (def.type === 'exercise' || def.type === 'playground') && def.env === 'webgl',
  );
  if (webglDefs.length === 0) continue;

  describe(path, () => {
    for (const [name, def] of webglDefs) {
      if (def.type === 'exercise') {
        it(`${name}: решение проходит все тесты`, async () => {
          const res = await chromeWebglTests(def.solution, def.tests, def.size);
          const failed = res.tests?.filter((t) => !t.passed) ?? [];
          expect(failed, failed.map((t) => `${t.name}\n${t.error}`).join('\n\n')).toEqual([]);
          expect(res.tests?.length).toBeGreaterThan(0);
        });
        it(`${name}: превью «Цели» не пустое (clear или draw call)`, async () => {
          const code = def.demo ? `${def.solution}\n${def.demo}` : def.solution;
          const res = await chromeWebglTests(
            code,
            `it('превью', async () => {\n  await frames(2);\n  expect(glCalls('clear').length + drawCalls()).toBeGreaterThan(0);\n});`,
            def.size,
          );
          const failed = res.tests?.filter((t) => !t.passed) ?? [];
          expect(res.error ?? null, 'demo или решение бросили исключение').toBeNull();
          expect(failed, 'ученик ничего не увидит в превью: допиши demo, который вызывает функцию').toEqual([]);
        });
        it(`${name}: заготовка не проходит тесты`, async () => {
          const res = await chromeWebglTests(def.starter, def.tests, def.size);
          expect(res.tests?.some((t) => !t.passed)).toBe(true);
        });
      } else if (def.type === 'playground') {
        it(`${name}: песочница выполняется без ошибок`, async () => {
          const res = await chromeWebglTests(def.code, playgroundTests(def.errors === true), def.size);
          const failed = res.tests?.filter((t) => !t.passed) ?? [];
          expect(failed, failed.map((t) => `${t.name}\n${t.error}`).join('\n\n')).toEqual([]);
        });
      }
    }
  });
}
