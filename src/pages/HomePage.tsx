import { Link } from 'react-router';
import { PARTS } from '../data/curriculum';
import { LESSONS, MODULES_WITH_LESSONS } from '../data/lessons';
import { lessonsStats } from '../data/stats';
import { useProgress } from '../state/progress';
import { ProgressBar } from '../components/ProgressBar';

const TASK_TYPES = [
  { icon: '✍️', title: 'Напиши код', text: 'Решение проверяют скрытые тесты — как на реальном проекте' },
  { icon: '🔮', title: 'Предскажи вывод', text: 'Тренирует ментальную модель: порядок логов, рендеров, эффектов' },
  { icon: '🐞', title: 'Найди баг', text: 'Сломанный код из жизни — найди и почини' },
  { icon: '❓', title: 'Квизы', text: 'С объяснением каждого варианта, а не просто «неверно»' },
  { icon: '🔧', title: 'Напиши с нуля', text: 'Promise, mini-React, бандлер, рендерер — чтобы не было магии' },
  { icon: '⚙', title: 'Под капотом', text: 'Как это устроено в движке, спеке, исходниках' },
];

export function HomePage() {
  const p = useProgress();
  const overall = lessonsStats(LESSONS, p);
  const last = LESSONS.find((l) => l.id === p.lastLesson);
  const next = last ?? LESSONS[0];
  const openModules = MODULES_WITH_LESSONS.filter((m) => m.lessons.length > 0);
  const totalModules = MODULES_WITH_LESSONS.length;

  return (
    <div className="page home">
      <section className="hero">
        <h1>
          От JavaScript до шейдеров. <span className="accent">С песочницей в каждом уроке.</span>
        </h1>
        <p className="lead">
          Учебник-тренажёр: React до уровня исходников, тесты и моки, Docker, анимации на GSAP, Three.js и React Three Fiber,
          шейдеры и разработка игр. Теория, затем задачи, которые проверяются автоматически.
        </p>
        <div className="hero-actions">
          {next && (
            <Link to={`/learn/${next.id}`} className="btn btn-primary btn-lg">
              {last ? `Продолжить: ${last.meta.title}` : 'Начать с первого урока'}
            </Link>
          )}
          <Link to="/roadmap" className="btn btn-lg">
            С чего начать
          </Link>
          <Link to="/map" className="btn btn-lg">
            Карта курса
          </Link>
        </div>
        {overall.tasksDone > 0 && (
          <div className="hero-progress">
            <ProgressBar value={overall.ratio} label="Общий прогресс" />
            <span className="muted small">
              Решено задач: {overall.tasksDone} из {overall.tasksTotal} · уроков пройдено: {overall.complete} из {overall.total}
            </span>
          </div>
        )}
      </section>

      <section>
        <h2 className="section-title">Открытые модули</h2>
        <div className="card-grid">
          {openModules.map((mod) => {
            const s = lessonsStats(mod.lessons, p);
            return (
              <Link key={mod.slug} to={`/learn/${mod.slug}`} className="card">
                <div className="card-num">Модуль {mod.id}</div>
                <div className="card-title">{mod.title}</div>
                <div className="card-text">{mod.blurb}</div>
                <ProgressBar value={s.ratio} />
                <div className="muted small">
                  {mod.lessons.length} уроков · {s.tasksTotal} задач
                </div>
              </Link>
            );
          })}
        </div>
        <p className="muted">
          Открыто {openModules.length} из {totalModules} модулей. Остальные появятся по этапам — их план уже на{' '}
          <Link to="/map">карте курса</Link>.
        </p>
      </section>

      <section>
        <h2 className="section-title">Как устроено обучение</h2>
        <div className="feature-grid">
          {TASK_TYPES.map((t) => (
            <div key={t.title} className="feature">
              <div className="feature-icon" aria-hidden>
                {t.icon}
              </div>
              <div className="feature-title">{t.title}</div>
              <div className="feature-text">{t.text}</div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="section-title">10 частей программы</h2>
        <ol className="parts-list">
          {PARTS.map((part) => (
            <li key={part.id}>
              <span className="part-id">{part.id}</span>
              <span className="part-title">{part.title}</span>
              <span className="muted small">{part.modules.length} мод.</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
