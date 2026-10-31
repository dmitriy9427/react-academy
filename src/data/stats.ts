import type { Lesson } from './lessons';
import { taskKey } from './lessons';

interface ProgressLike {
  solved: Record<string, true>;
  read: Record<string, true>;
}

/** Доля урока: задачи + отметка «прочитан» как ещё одна единица. */
export function lessonStats(lesson: Lesson, p: ProgressLike) {
  const done = lesson.tasks.filter((t) => p.solved[taskKey(lesson.id, t.id)]).length;
  const total = lesson.tasks.length;
  const units = total + 1;
  const doneUnits = done + (p.read[lesson.id] ? 1 : 0);
  return { done, total, ratio: doneUnits / units, complete: doneUnits === units };
}

export function lessonsStats(lessons: Lesson[], p: ProgressLike) {
  if (lessons.length === 0) return { ratio: 0, complete: 0, total: 0, tasksDone: 0, tasksTotal: 0 };
  const stats = lessons.map((l) => lessonStats(l, p));
  return {
    ratio: stats.reduce((s, x) => s + x.ratio, 0) / lessons.length,
    complete: stats.filter((s) => s.complete).length,
    total: lessons.length,
    tasksDone: stats.reduce((s, x) => s + x.done, 0),
    tasksTotal: stats.reduce((s, x) => s + x.total, 0),
  };
}
