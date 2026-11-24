// Проверка контента: каждое эталонное решение проходит тесты, заготовка — нет,
// ожидаемый вывод в задачах «предскажи вывод» совпадает с реальным, а правила лаб принимают эталонный вывод.

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createProcessor } from '@mdx-js/mdx';
import remarkFrontmatter from 'remark-frontmatter';
import remarkGfm from 'remark-gfm';
import { parse as parseYaml } from 'yaml';
import { runCode, runTests } from '../src/engine/harness';
import { checkLabOutput } from '../src/engine/lab';
import { transpile } from '../src/engine/transpile';
import { gameTestGlobals, runGameHeadless } from '../src/engine/game';
import { typecheck } from '../src/engine/typecheck';
import { ALL_MODULES } from '../src/data/curriculum';
import type { ContentDef, ExerciseDef, LessonFrontmatter } from '../src/data/types';

const loadLib = async (name: string) => readFileSync(new URL(`../node_modules/typescript-api/lib/${name}`, import.meta.url), 'utf8');

/** Выполнить задачу так же, как в приложении (кроме env 'react' — react.test.ts, 'glsl' — shader.test.ts, 'webgl' — webgl.test.ts). */
function check(def: ExerciseDef, code: string) {
  if (def.env === 'types') return typecheck(code, def.tests, loadLib);
  const prepare = (src: string) => (def.lang === 'ts' ? transpile(src, { modules: false }) : src);
  return runTests(prepare(code), prepare(def.tests), def.env === 'game' ? { extraGlobals: gameTestGlobals() } : {});
}

/** Модули, где у каждой задачи обязателен разбор. Список растёт по мере того, как разборы пишутся для старых модулей. */
const WALKTHROUGH_REQUIRED = /^\.\/(00|09|1[0-6]|2[2-9]|3[0-479]|4[0-9]|5[0-3])-/;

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

      if (def.type === 'exercise' && def.env !== 'react' && def.env !== 'glsl' && def.env !== 'webgl') {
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

      if (def.type === 'lab') {
        it(`${name}: лаба — шаги заполнены, есть проверка`, () => {
          expect(def.steps.length).toBeGreaterThanOrEqual(2);
          for (const step of def.steps) expect(step.title && step.text).toBeTruthy();
          expect(def.steps.some((s) => s.check)).toBe(true);
        });
        def.steps.forEach((step, i) => {
          const check = step.check;
          if (check?.type === 'output') {
            it(`${name}: шаг ${i + 1} — эталонный вывод проходит правила`, () => {
              expect(check.rules.length).toBeGreaterThan(0);
              expect(checkLabOutput(check, check.sample)).toEqual([]);
            });
          }
          if (check?.type === 'question') {
            it(`${name}: шаг ${i + 1} — один правильный ответ`, () => {
              expect(check.options.filter((o) => o.correct)).toHaveLength(1);
            });
          }
        });
      }

      if ((def.type === 'playground' || def.type === 'exercise') && def.env === 'game') {
        const scenes = def.type === 'playground' ? [def.code] : def.demo ? [`${def.solution}\n;\n${def.demo}`] : [];
        for (const scene of scenes)
          it(`${name}: игра работает 3 секунды без ошибок`, () => {
            const res = runGameHeadless(scene, { size: def.size });
            expect(res.error).toBeUndefined();
            expect(res.drawCalls).toBeGreaterThan(0);
          });
      }

      if (def.type === 'playground' && def.env !== 'react' && def.env !== 'glsl' && def.env !== 'game' && def.env !== 'webgl') {
        it(`${name}: песочница выполняется без ошибок`, async () => {
          const res = await runCode(def.lang === 'ts' ? transpile(def.code, { modules: false }) : def.code);
          expect(res.error).toBeUndefined();
        });
      }
    }
  });
}

const mdxParser = createProcessor({ remarkPlugins: [remarkFrontmatter, remarkGfm] });

/** Выражения {…} в тексте статьи, кроме комментариев: MDX выполняет их при показе, и неизвестное имя роняет страницу. */
function textExpressions(source: string): string[] {
  const found: string[] = [];
  const walk = (node: { type: string; value?: string; position?: { start: { line: number } }; children?: never[] }) => {
    if ((node.type === 'mdxFlowExpression' || node.type === 'mdxTextExpression') && !/^\s*\/\*[\s\S]*\*\/\s*$/.test(node.value ?? '')) {
      found.push(`строка ${node.position?.start.line}: {${node.value}}`);
    }
    node.children?.forEach(walk);
  };
  walk(mdxParser.parse(source) as never);
  return found;
}

/** Ошибка разбора YAML или null. `@@` — замена `$` в String.raw-коде лаб. */
function yamlError(text: string): string | null {
  try {
    parseYaml(text.replaceAll('@@', '$'), { uniqueKeys: false });
    return null;
  } catch (error) {
    return String((error as Error).message).split('\n')[0];
  }
}

describe('YAML в уроках разбирается', () => {
  for (const [path, source] of Object.entries(lessons)) {
    const blocks = [...source.matchAll(/```ya?ml\n([\s\S]*?)```/g)].map((m) => m[1]);
    if (blocks.length === 0) continue;
    it(path, () => {
      const errors = blocks.map((block) => [block.split('\n')[0], yamlError(block)]).filter(([, error]) => error);
      expect(errors).toEqual([]);
    });
  }
  for (const [path, defs] of Object.entries(files)) {
    for (const [name, def] of Object.entries(defs)) {
      if (def.type !== 'lab') continue;
      const yamlFiles = def.steps.flatMap((step) => (step.file && /\.ya?ml$/.test(step.file.path) ? [step.file] : []));
      if (yamlFiles.length === 0) continue;
      it(`${path} ${name}`, () => {
        const errors = yamlFiles.map((f) => [f.path, yamlError(f.code)]).filter(([, error]) => error);
        expect(errors).toEqual([]);
      });
    }
  }
});

describe('уроки', () => {
  it('каждая папка контента — модуль из curriculum (иначе уроки не видны в приложении)', () => {
    const slugs = new Set(ALL_MODULES.map((m) => m.slug));
    const folders = [...new Set(Object.keys(lessons).map((p) => p.split('/')[1]))];
    expect(folders.filter((f) => !slugs.has(f))).toEqual([]);
  });

  for (const [path, source] of Object.entries(lessons)) {
    it(`${path}: фигурные скобки в тексте только внутри обратных кавычек`, () => {
      expect(textExpressions(source)).toEqual([]);
    });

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
