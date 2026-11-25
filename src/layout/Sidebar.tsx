import { NavLink, useParams } from 'react-router';
import { MODULES_WITH_LESSONS, taskKey } from '../data/lessons';
import { useProgress } from '../state/progress';

export function Sidebar({ open }: { open: boolean }) {
  const { module: activeModule } = useParams();
  const { solved, read } = useProgress();
  const available = MODULES_WITH_LESSONS.filter((m) => m.lessons.length > 0);
  const upcoming = MODULES_WITH_LESSONS.filter((m) => m.lessons.length === 0);

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`} aria-label="Уроки">
      {available.map((mod) => (
        <div key={mod.slug} className="side-module">
          <NavLink to={`/learn/${mod.slug}`} end className="side-module-title">
            <span className="side-num">{mod.id}</span> {mod.title}
          </NavLink>
          {(activeModule === mod.slug || available.length <= 3) && (
            <ol className="side-lessons">
              {mod.lessons.map((lesson) => {
                const done = lesson.tasks.filter((t) => solved[taskKey(lesson.id, t.id)]).length;
                const complete = read[lesson.id] && done === lesson.tasks.length;
                return (
                  <li key={lesson.id}>
                    <NavLink to={`/learn/${lesson.id}`} className="side-lesson">
                      <span className={`side-dot ${complete ? 'done' : done > 0 || read[lesson.id] ? 'partial' : ''}`} aria-hidden />
                      <span className="side-lesson-title">{lesson.meta.title}</span>
                      {lesson.tasks.length > 0 && (
                        <span className="side-count">
                          {done}/{lesson.tasks.length}
                        </span>
                      )}
                    </NavLink>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      ))}
      <div className="side-upcoming">
        <div className="side-heading">Скоро · {upcoming.length} модулей</div>
        <NavLink to="/roadmap" className="side-map-link">
          С чего начать →
        </NavLink>
        <br />
        <NavLink to="/map" className="side-map-link">
          Открыть карту курса →
        </NavLink>
        <br />
        <NavLink to="/practice" className="side-map-link">
          Проекты для практики →
        </NavLink>
        <br />
        <NavLink to="/backend" className="side-map-link">
          Бэкенд: Go и Python →
        </NavLink>
      </div>
    </aside>
  );
}
