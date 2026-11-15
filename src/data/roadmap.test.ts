import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_MODULES } from './curriculum';
import { ROADMAP } from './roadmap';

const root = resolve(__dirname, '../../content');
const lessons = ROADMAP.flatMap((s) => s.steps.flatMap((st) => st.lessons ?? []));
const modules = ROADMAP.flatMap((s) => s.steps.flatMap((st) => st.modules ?? []));

describe('roadmap', () => {
  it('все уроки существуют', () => {
    expect(lessons.filter((id) => !existsSync(`${root}/${id}.mdx`))).toEqual([]);
  });
  it('все модули есть в учебном плане', () => {
    const slugs = new Set(ALL_MODULES.map((m) => m.slug));
    expect(modules.filter((s) => !slugs.has(s))).toEqual([]);
  });
  it('урок и модуль встречаются один раз', () => {
    expect(new Set(lessons).size).toBe(lessons.length);
    expect(new Set(modules).size).toBe(modules.length);
  });
  it('модули целиком не дублируют отдельно перечисленные уроки', () => {
    const mods = new Set(modules);
    expect(lessons.filter((id) => mods.has(id.split('/')[0]))).toEqual([]);
  });
});
