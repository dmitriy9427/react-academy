import { Link } from "react-router";
import { ALL_MODULES } from "../data/curriculum";
import { LESSONS, lessonsOf, type Lesson } from "../data/lessons";
import { ROADMAP, type RoadmapStep } from "../data/roadmap";
import { lessonStats, lessonsStats } from "../data/stats";
import { useProgress } from "../state/progress";
import { ProgressBar } from "../components/ProgressBar";

type ProgressState = ReturnType<typeof useProgress>;

const byId = new Map(LESSONS.map((l) => [l.id, l]));
const moduleBySlug = new Map(ALL_MODULES.map((m) => [m.slug, m]));

function stepLessons(step: RoadmapStep): Lesson[] {
  const own = (step.lessons ?? [])
    .map((id) => byId.get(id))
    .filter((l): l is Lesson => !!l);
  const fromModules = (step.modules ?? []).flatMap(lessonsOf);
  return [...own, ...fromModules];
}

function LessonChip({ id, p }: { id: string; p: ProgressState }) {
  const lesson = byId.get(id);
  if (!lesson) return <span className="road-chip">{id}</span>;
  const s = lessonStats(lesson, p);
  return (
    <Link
      to={`/learn/${lesson.moduleSlug}/${lesson.slug}`}
      className={`road-chip open${s.complete ? " done" : ""}`}
      title={s.complete ? "Пройден" : `${Math.round(s.ratio * 100)} %`}
    >
      <span className="road-chip-num">
        {lesson.moduleSlug.slice(0, 2)}/{lesson.slug.slice(0, 2)}
      </span>
      {lesson.meta.title}
    </Link>
  );
}

export function ModuleChip({ slug, p }: { slug: string; p: ProgressState }) {
  const mod = moduleBySlug.get(slug);
  const lessons = lessonsOf(slug);
  const label = (
    <>
      <span className="road-chip-num">{mod?.id ?? slug.slice(0, 2)}</span>
      {mod?.title ?? slug}
      <span className="road-chip-meta">
        {lessons.length > 0 ? `${lessons.length} ур.` : "скоро"}
      </span>
    </>
  );
  if (lessons.length === 0) return <span className="road-chip">{label}</span>;
  const s = lessonsStats(lessons, p);
  return (
    <Link
      to={`/learn/${slug}`}
      className={`road-chip open${s.complete === s.total ? " done" : ""}`}
    >
      {label}
    </Link>
  );
}

export function RoadmapPage() {
  const p = useProgress();
  return (
    <div className="page wide road-page">
      <h1>Что учить и в каком порядке</h1>
      <p className="lead">
        Курс большой, и проходить его подряд по номерам не нужно. Сначала —
        ядро, которое спрашивают на собеседованиях, потом то, что пригодится в
        первые месяцы работы, и дальше по мере роста. Каждый этап опирается на
        предыдущие.
      </p>
      <p className="road-note">
        Внутри шага уроки идут в рекомендуемом порядке. Зелёная отметка — урок
        прочитан и все задачи решены. Полный список модулей — на{" "}
        <Link to="/map">карте курса</Link>.
      </p>

      <ol className="road-stages">
        {ROADMAP.map((stage) => {
          const all = stage.steps.flatMap(stepLessons);
          const s = lessonsStats(all, p);
          return (
            <li
              key={stage.id}
              className={`road-stage${stage.optional ? " optional" : ""}`}
            >
              <div className="road-marker" aria-hidden="true">
                {stage.id}
              </div>
              <div className="road-body">
                <div className="road-when">
                  Этап {stage.id} · {stage.when}
                </div>
                <h2 className="road-title">{stage.title}</h2>
                <p className="road-goal">{stage.goal}</p>
                {all.length > 0 && (
                  <div className="road-progress">
                    <ProgressBar value={s.ratio} />
                    <span>
                      {s.complete} из {s.total} уроков
                    </span>
                  </div>
                )}
                <div className="road-steps">
                  {stage.steps.map((step) => (
                    <section
                      key={step.title}
                      className={`road-step${(step.lessons?.length ?? 0) + (step.modules?.length ?? 0) > 5 ? " full" : ""}`}
                    >
                      <h3>{step.title}</h3>
                      <p>{step.why}</p>
                      <div className="road-chips">
                        {step.lessons?.map((id) => (
                          <LessonChip key={id} id={id} p={p} />
                        ))}
                        {step.modules?.map((slug) => (
                          <ModuleChip key={slug} slug={slug} p={p} />
                        ))}
                      </div>
                    </section>
                  ))}
                </div>
                <p className="road-done">
                  <strong>Готов идти дальше, когда:</strong> {stage.done}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
