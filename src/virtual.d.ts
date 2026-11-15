declare module 'virtual:lesson-meta' {
  import type { LessonFrontmatter } from './data/types';

  /** Ключ — «папка-модуля/файл-урока», например «01-js/02-closures». */
  const meta: Record<string, LessonFrontmatter>;
  export default meta;
}

declare module 'virtual:interview' {
  import type { RawInterviewQuestion } from './data/interview';

  /** Вопросы из разделов «На собеседовании»; текстовые поля — уже HTML. */
  const questions: RawInterviewQuestion[];
  export default questions;
}
