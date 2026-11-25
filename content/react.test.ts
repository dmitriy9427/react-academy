// @vitest-environment happy-dom
// React-задачи и React-песочницы: те же проверки, что в content.test.ts, но в DOM-окружении.

import { beforeEach, describe, expect, it } from 'vitest';
import { evaluateModule, runReactTests } from '../src/engine/react-env';
import type { ContentDef } from '../src/data/types';

const files = import.meta.glob<Record<string, ContentDef>>('./*/*.ex.ts', { eager: true });

// Задачи не должны видеть DOM чужих задач: RTL.cleanup убирает только свои контейнеры, а тесты, которые сами кладут
// элементы в body (34/14 — строки <li>), иначе попадают в screen.queryAllByRole следующих задач (52/05).
beforeEach(() => document.body.replaceChildren());

for (const [path, defs] of Object.entries(files)) {
  const reactDefs = Object.entries(defs).filter(
    ([, def]) => (def.type === 'exercise' || def.type === 'playground') && def.env === 'react',
  );
  if (reactDefs.length === 0) continue;

  describe(path, () => {
    for (const [name, def] of reactDefs) {
      if (def.type === 'exercise') {
        it(`${name}: решение проходит все тесты`, async () => {
          const res = await runReactTests(def.solution, def.tests);
          const failed = res.tests?.filter((t) => !t.passed) ?? [];
          expect(failed, failed.map((t) => `${t.name}\n${t.error}`).join('\n\n')).toEqual([]);
          expect(res.tests?.length).toBeGreaterThan(0);
        });
        it(`${name}: заготовка не проходит тесты`, async () => {
          const res = await runReactTests(def.starter, def.tests);
          expect(res.tests?.some((t) => !t.passed)).toBe(true);
        });
      }
      if (def.type === 'playground') {
        it(`${name}: модуль выполняется и экспортирует компонент`, async () => {
          const { result, exports } = await evaluateModule(def.code);
          expect(result.error).toBeUndefined();
          expect(typeof (exports.default ?? exports.App)).toBe('function');
        });
      }
    }
  });
}
