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

/**
 * Картинка превью через 1,5 секунды (90 кадров), сжатая до сетки 8×8 средних цветов (каналы 0..1, умножены на альфу).
 * Сетка не зависит от размера буфера: превью растягивает холст на ту же рамку, даже если код его изменил.
 * Между кадрами — настоящие паузы: события холста (потеря и возврат контекста) приходят отдельными задачами.
 */
const GRID = 8;
async function previewGrid(code: string, size?: [number, number]): Promise<{ grid: number[]; logs: string[] }> {
  const res = await chromeWebglTests(
    code,
    `it('сетка', async () => {
  for (let i = 0; i < 90; i++) {
    await frames(1);
    await new Promise((r) => setTimeout(r, 3));
  }
  let im;
  try { im = image(); } catch { console.log('GRID:' + JSON.stringify(new Array(${GRID * GRID * 3}).fill(0))); return; }
  const n = ${GRID}, sum = new Array(n * n * 3).fill(0), cnt = new Array(n * n).fill(0);
  for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
    const c = Math.floor(x * n / im.width) + n * Math.floor(y * n / im.height), i = (y * im.width + x) * 4, a = im.data[i + 3];
    cnt[c]++;
    for (let k = 0; k < 3; k++) sum[c * 3 + k] += im.data[i + k] * a;
  }
  console.log('GRID:' + JSON.stringify(sum.map((v, i) => v / Math.max(1, cnt[Math.floor(i / 3)]))));
});`,
    size,
  );
  const line = res.logs.map((l) => l.text).find((t) => t.startsWith('GRID:'));
  if (!line) throw new Error(`превью не отрисовалось: ${res.error ?? res.tests?.[0]?.error ?? 'нет сетки'}`);
  return { grid: JSON.parse(line.slice(5)), logs: res.logs.map((l) => l.text).filter((t) => !t.startsWith('GRID:')) };
}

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
        it(`${name}: превью «Твой код» на заготовке отличается от «Цели»`, async () => {
          const withDemo = (c: string) => (def.demo ? `${c}\n${def.demo}` : c);
          const [mine, target] = await Promise.all([previewGrid(withDemo(def.starter), def.size), previewGrid(withDemo(def.solution), def.size)]);
          let diff = 0;
          for (let i = 0; i < target.grid.length; i++) diff = Math.max(diff, Math.abs(mine.grid[i] - target.grid[i]));
          expect(diff, 'картинки одинаковые: ученик не увидит разницы — demo должно показать результат (showResult) или баг').toBeGreaterThan(0.08);
          // demo с вердиктом (✓ / ✗ в консоли): у решения — только ✓
          expect(target.logs.filter((t) => t.startsWith('✗')), 'demo ругает эталонное решение').toEqual([]);
        });
        it(`${name}: demo не зовёт глобалы тестов (в превью их нет)`, () => {
          expect(def.demo ?? '').not.toMatch(/\b(glCalls|drawCalls|glErrors|glLogs|frames|pixel|image)\(/);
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
