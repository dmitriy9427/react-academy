// Проверка контента: каждое эталонное решение проходит тесты, заготовка — нет,
// а ожидаемый вывод в задачах «предскажи вывод» совпадает с реальным.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { runCode, runTests } from '../src/engine/harness';
import { transpile } from '../src/engine/transpile';
import { typecheck } from '../src/engine/typecheck';
import type { ContentDef, ExerciseDef, LessonFrontmatter } from '../src/data/types';

const loadLib = async (name: string) => readFileSync(new URL(`../node_modules/typescript-api/lib/${name}`, import.meta.url), 'utf8');

/** Выполнить задачу так же, как в приложении (кроме env 'react' — для него react.test.ts). */
function check(def: ExerciseDef, code: string) {
  if (def.env === 'types') return typecheck(code, def.tests, loadLib);
  const prepare = (src: string) => (def.lang === 'ts' ? transpile(src, { modules: false }) : src);
  return runTests(prepare(code), prepare(def.tests));
}

/** Модули, где у каждой задачи обязателен разбор. Список растёт по мере того, как разборы пишутся для старых модулей. */
const WALKTHROUGH_REQUIRED = /^\.\/(09|1[0-6])-/;

const files = import.meta.glob<Record<string, ContentDef>>('./*/*.ex.ts', { eager: true });
const lessons = import.meta.glob<string>('./*/*.mdx', { query: '?raw', import: 'default', eager: true });
const frontmatters = import.meta.glob<LessonFrontmatter>('./*/*.mdx', { import: 'frontmatter', eager: true });

for (const [path, defs] of Object.entries(files)) {
  describe(path, () => {
    const ids = new Set<string>();
    for (const [name, def] of Object.entries(defs)) {
      it(`${name}: уникальный id`, () => {
        expect(ids.has(def.id)).toBe(false);
        ids.add(def.id);
      });
      if (def.type === 'exercise' && (def.walkthrough || WALKTHROUGH_REQUIRED.test(path))) {
        it(`${name}: есть пошаговый разбор`, () => {
          const steps = def.walkthrough?.steps ?? [];
          expect(steps.length).toBeGreaterThanOrEqual(2);
          for (const step of steps) expect(step.title && step.text).toBeTruthy();
        });
      }

      if (def.type === 'exercise' && def.env !== 'react') {
        it(`${name}: решение проходит все тесты`, async () => {
          const res = await check(def, def.solution);
          const failed = res.tests?.filter((t) => !t.passed) ?? [];
          expect(failed, failed.map((t) => `${t.name}\n${t.error}`).join('\n\n')).toEqual([]);
          expect(res.tests?.length).toBeGreaterThan(0);
        });
        it(`${name}: заготовка не проходит тесты`, async () => {
          const res = await check(def, def.starter);
          expect(res.tests?.some((t) => !t.passed)).toBe(true);
        });
      }

      if (def.type === 'predict') {
        it(`${name}: ожидаемый вывод совпадает с реальным`, async () => {
          const res = await runCode(def.code);
          expect(res.logs.map((l) => l.text)).toEqual(def.expected);
        });
      }

      if (def.type === 'quiz') {
        it(`${name}: есть правильный ответ`, () => {
          expect(def.options.some((o) => o.correct)).toBe(true);
        });
      }

      if (def.type === 'playground' && def.env !== 'react') {
        it(`${name}: песочница выполняется без ошибок`, async () => {
          const res = await runCode(def.lang === 'ts' ? transpile(def.code, { modules: false }) : def.code);
          expect(res.error).toBeUndefined();
        });
      }
    }
  });
}

describe('уроки', () => {
  for (const [path, source] of Object.entries(lessons)) {
    it(`${path}: frontmatter заполнен`, () => {
      const fm = frontmatters[path];
      expect(fm?.title).toBeTruthy();
      expect(fm?.summary).toBeTruthy();
      expect(['J', 'M', 'S', 'S+']).toContain(fm?.level);
      expect(fm?.minutes).toBeGreaterThan(0);
    });

    it(`${path}: все задачи из .ex.ts использованы в уроке`, () => {
      const defs = files[path.replace(/\.mdx$/, '.ex.ts')] ?? {};
      const unused = Object.keys(defs).filter((name) => !source.includes(`ex.${name}}`));
      expect(unused).toEqual([]);
    });
  }
});
