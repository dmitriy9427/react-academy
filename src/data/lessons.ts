import type { ComponentType } from 'react';
import type { MDXComponents } from 'mdx/types';
import { ALL_MODULES } from './curriculum';
import lessonMeta from 'virtual:lesson-meta';
import { isTask, type ContentDef, type LessonFrontmatter, type TaskDef } from './types';

type LessonComponent = ComponentType<{ components?: MDXComponents }>;

const loaders = import.meta.glob<{ default: LessonComponent }>('../../content/*/*.mdx');
const exerciseFiles = import.meta.glob<Record<string, ContentDef>>('../../content/*/*.ex.ts', { eager: true });
const rawSources = import.meta.glob<string>('../../content/*/*.mdx', { query: '?raw', import: 'default' });

export interface Lesson {
  /** «01-js/03-closures» */
  id: string;
  moduleSlug: string;
  slug: string;
  meta: LessonFrontmatter;
  tasks: TaskDef[];
  load: () => Promise<{ default: LessonComponent }>;
  loadRaw: () => Promise<string>;
}

export const LESSONS: Lesson[] = Object.entries(lessonMeta)
  .map(([id, meta]) => {
    const [moduleSlug, slug] = id.split('/');
    const path = `../../content/${id}.mdx`;
    const defs = exerciseFiles[`../../content/${id}.ex.ts`] ?? {};
    return {
      id,
      moduleSlug,
      slug,
      meta,
      tasks: Object.values(defs).filter(isTask),
      load: loaders[path],
      loadRaw: rawSources[path],
    };
  })
  .sort((a, b) => a.id.localeCompare(b.id));

export const lessonsOf = (moduleSlug: string) => LESSONS.filter((l) => l.moduleSlug === moduleSlug);

export const findLesson = (moduleSlug: string, slug: string) =>
  LESSONS.find((l) => l.moduleSlug === moduleSlug && l.slug === slug);

export const MODULES_WITH_LESSONS = ALL_MODULES.map((mod) => ({ ...mod, lessons: lessonsOf(mod.slug) }));

export const taskKey = (lessonId: string, taskId: string) => `${lessonId}#${taskId}`;
