import { Link, useParams } from 'react-router';
import { findModule } from '../data/curriculum';
import { lessonsOf } from '../data/lessons';
import { lessonStats, lessonsStats } from '../data/stats';
import { LEVEL_LABEL } from '../data/types';
import { useProgress } from '../state/progress';
import { ProgressBar } from '../components/ProgressBar';
import { NotFoundPage } from './NotFoundPage';

export function ModulePage() {
  const { module: slug = '' } = useParams();
  const mod = findModule(slug);
  const p = useProgress();
  if (!mod) return <NotFoundPage />;
  const lessons = lessonsOf(slug);
  const s = lessonsStats(lessons, p);

  return (
    <div className="page">
      <div className="eyebrow">
        Часть {mod.part.id} · {mod.part.title} · Модуль {mod.id}
      </div>
      <h1>{mod.title}</h1>
      <p className="lead">{mod.blurb}</p>
      {lessons.length === 0 ? (
        <div className="notice">
          Модуль в разработке. Подробный план тем — в <Link to="/map">карте курса</Link>.
        </div>
      ) : (
        <>
          <div className="module-progress">
            <ProgressBar value={s.ratio} label="Прогресс модуля" />
            <span className="muted small">
              Уроков пройдено: {s.complete} из {s.total} · задач решено: {s.tasksDone} из {s.tasksTotal}
            </span>
          </div>
          <ol className="lesson-list">
            {lessons.map((lesson, i) => {
              const ls = lessonStats(lesson, p);
              return (
                <li key={lesson.id}>
                  <Link to={`/learn/${lesson.id}`} className={`lesson-row ${ls.complete ? 'complete' : ''}`}>
                    <span className="lesson-index">{ls.complete ? '✓' : i + 1}</span>
                    <span className="lesson-main">
                      <span className="lesson-title">{lesson.meta.title}</span>
                      <span className="lesson-summary">{lesson.meta.summary}</span>
                    </span>
                    <span className="lesson-meta">
                      <span className={`level level-${lesson.meta.level.replace('+', 'p')}`}>{LEVEL_LABEL[lesson.meta.level]}</span>
                      <span className="muted small">
                        {lesson.meta.minutes} мин · {ls.done}/{ls.total} задач
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </div>
  );
}
