declare module 'virtual:lesson-meta' {
  import type { LessonFrontmatter } from './data/types';

  /** Ключ — «папка-модуля/файл-урока», например «01-js/02-closures». */
  const meta: Record<string, LessonFrontmatter>;
  export default meta;
}
