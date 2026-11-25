import { Link } from 'react-router';
import { MOTIVATION, PRACTICE_PROJECTS, PRACTICE_RULES } from '../data/practice';
import { useProgress } from '../state/progress';
import { Inline } from './BackendPage';
import { ModuleChip } from './RoadmapPage';

export function PracticePage() {
  const p = useProgress();
  return (
    <div className="page wide road-page">
      <h1>Практика: приложения для закрепления</h1>
      <p className="lead">
        Задачи в уроках проверяют по кусочку. Работа — это когда кусочки собираются в приложение, которое кто-то
        открывает по ссылке. Девять проектов от простого к сложному: каждый закрепляет конкретные модули курса, а
        последние годятся в портфолио.
      </p>

      <div className="road-steps">
        {PRACTICE_RULES.map((r) => (
          <section key={r.title} className="road-step">
            <h3>{r.title}</h3>
            <p>{r.text}</p>
          </section>
        ))}
      </div>

      <ol className="road-stages">
        {PRACTICE_PROJECTS.map((pr) => (
          <li key={pr.n} className={`road-stage${pr.optional ? ' optional' : ''}`}>
            <div className="road-marker" aria-hidden="true">
              {pr.n}
            </div>
            <div className="road-body">
              <div className="road-when">
                {pr.weeks}
                {pr.optional && ' · по желанию'}
                {pr.backend && (
                  <>
                    {' · '}
                    <Link to="/backend">бэкенд на {pr.backend === 'go' ? 'Go' : 'Python'}</Link>
                  </>
                )}
              </div>
              <h2 className="road-title">{pr.title}</h2>
              <p className="road-goal">{pr.idea}</p>
              <div className="road-steps">
                <section className="road-step">
                  <h3>Минимальная версия</h3>
                  <ul className="be-list">
                    {pr.mvp.map((t) => (
                      <li key={t}>
                        <Inline text={t} />
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="road-step">
                  <h3>Усложнения</h3>
                  <ul className="be-list">
                    {pr.harder.map((t) => (
                      <li key={t}>
                        <Inline text={t} />
                      </li>
                    ))}
                  </ul>
                  <h3 className="be-sub">Закрепляет</h3>
                  <div className="road-chips">
                    {pr.modules.map((slug) => (
                      <ModuleChip key={slug} slug={slug} p={p} />
                    ))}
                  </div>
                </section>
              </div>
              <p className="road-done">
                <strong>Готово, когда:</strong> <Inline text={pr.done} />
              </p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="section-title">Когда лень и не хочется</h2>
      <div className="road-steps">
        {MOTIVATION.map((m) => (
          <section key={m.title} className="road-step">
            <h3>{m.title}</h3>
            <p>{m.text}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
