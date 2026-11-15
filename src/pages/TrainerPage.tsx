import { useState } from 'react';
import { Link } from 'react-router';
import questions from 'virtual:interview';
import { ALL_MODULES } from '../data/curriculum';
import { LESSONS } from '../data/lessons';
import type { PredictDef } from '../data/types';
import { WAVE_TITLE, waveOf } from '../data/waves';
import { LessonContext } from '../components/LessonContext';
import { Predict } from '../components/Predict';
import { GRADE_DAYS, GRADE_LABEL, dueQueue, reviewStatus, sample, trainer, useReviews, type Grade } from '../state/trainer';

type Question = (typeof questions)[number];
type Mode = 'queue' | 'random' | 'predict';

interface PredictItem {
  id: string;
  lessonId: string;
  task: PredictDef;
}

const lessonById = new Map(LESSONS.map((l) => [l.id, l]));
const moduleBySlug = new Map(ALL_MODULES.map((m) => [m.slug, m]));

const PREDICTS: PredictItem[] = LESSONS.flatMap((l) =>
  l.tasks
    .filter((t): t is PredictDef => t.type === 'predict')
    .map((task) => ({ id: `${l.id}#${task.id}`, lessonId: l.id, task })),
);

const lessonTitle = (lessonId: string) => lessonById.get(lessonId)?.meta.title ?? lessonId;
const moduleSlug = (lessonId: string) => lessonId.split('/')[0];

/** Модули, в которых есть вопросы или задачи 🔮, в порядке курса. */
const MODULE_OPTIONS = ALL_MODULES.filter((m) =>
  [...questions, ...PREDICTS].some((q) => moduleSlug(q.lessonId) === m.slug),
);

const html = (s: string) => ({ __html: s });

export function TrainerPage() {
  const reviews = useReviews();
  const [wave, setWave] = useState(0);
  const [mod, setMod] = useState('');
  const [mode, setMode] = useState<Mode>('queue');
  /** Зафиксированная сессия: ids по порядку; null — экран выбора. */
  const [session, setSession] = useState<string[] | null>(null);
  const [pos, setPos] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const matches = (lessonId: string) =>
    (!wave || waveOf(lessonId) === wave) && (!mod || moduleSlug(lessonId) === mod);

  const filtered = questions.filter((q) => matches(q.lessonId));
  const filteredPredicts = PREDICTS.filter((p) => matches(p.lessonId));

  const now = Date.now();
  const counts = { new: 0, due: 0, later: 0 } as Record<'new' | 'due' | 'later', number>;
  const grades: Record<Grade, number> = { know: 0, shaky: 0, dont: 0 };
  for (const q of filtered) {
    counts[reviewStatus(reviews[q.id], now)]++;
    if (reviews[q.id]) grades[reviews[q.id].grade]++;
  }
  const queueSize = counts.new + counts.due;

  const start = (m: Mode) => {
    const ids =
      m === 'queue'
        ? dueQueue(filtered, reviews, now).map((q) => q.id)
        : m === 'random'
          ? sample(filtered, 10).map((q) => q.id)
          : sample(filteredPredicts, filteredPredicts.length).map((p) => p.id);
    setMode(m);
    setSession(ids);
    setPos(0);
    setRevealed(false);
  };

  const next = () => {
    setPos((p) => p + 1);
    setRevealed(false);
    window.scrollTo({ top: 0 });
  };

  const grade = (q: Question, g: Grade) => {
    trainer.grade(q.id, g);
    next();
  };

  if (session && pos < session.length) {
    const id = session[pos];
    const item = mode === 'predict' ? PREDICTS.find((p) => p.id === id)! : questions.find((q) => q.id === id)!;
    return (
      <article className="page trainer">
        <div className="trainer-top">
          <button className="btn btn-ghost" onClick={() => setSession(null)}>
            ← Закончить
          </button>
          <span className="trainer-counter">
            {pos + 1} / {session.length}
          </span>
        </div>
        <div className="trainer-progress" aria-hidden>
          <span style={{ width: `${(pos / session.length) * 100}%` }} />
        </div>
        <LessonSource lessonId={item.lessonId} />
        {mode === 'predict' ? (
          <PredictCard key={id} item={item as PredictItem} onNext={next} />
        ) : (
          <QuestionCard
            key={id}
            q={item as Question}
            revealed={revealed}
            onReveal={() => setRevealed(true)}
            onGrade={(g) => grade(item as Question, g)}
          />
        )}
      </article>
    );
  }

  return (
    <article className="page trainer">
      <div className="eyebrow">Подготовка к собеседованию</div>
      <h1>Тренажёр</h1>
      <p className="lead">
        Вопросы из разделов «На собеседовании» готовых уроков. Прочитай вопрос, ответь <b>вслух</b>, как интервьюеру,
        и только потом открой сильный ответ. Оцени себя честно: «не знаю» вернётся завтра, «плохо» — через{' '}
        {GRADE_DAYS.shaky} дня, «знаю» — через {GRADE_DAYS.know} дней.
      </p>

      {session && (
        <div className="notice notice-ok trainer-done" aria-live="polite">
          {session.length ? `Готово: пройдено ${session.length}.` : 'В этой подборке сейчас нечего повторять.'}{' '}
          {mode !== 'predict' && 'Оценки сохранены — слабые вопросы вернутся в очередь раньше.'}
        </div>
      )}

      <div className="trainer-filters">
        <label>
          Волна
          <select value={wave} onChange={(e) => setWave(Number(e.target.value))}>
            <option value={0}>Все волны</option>
            {Object.entries(WAVE_TITLE).map(([n, title]) => (
              <option key={n} value={n}>
                {title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Модуль
          <select value={mod} onChange={(e) => setMod(e.target.value)}>
            <option value="">Все модули</option>
            {MODULE_OPTIONS.map((m) => (
              <option key={m.slug} value={m.slug}>
                {m.id} · {m.title}
              </option>
            ))}
          </select>
        </label>
      </div>

      <dl className="trainer-stats">
        <div>
          <dt>Вопросов</dt>
          <dd>{filtered.length}</dd>
        </div>
        <div>
          <dt>Новых</dt>
          <dd>{counts.new}</dd>
        </div>
        <div>
          <dt>Пора повторить</dt>
          <dd>{counts.due}</dd>
        </div>
        <div className="g-know">
          <dt>Знаю</dt>
          <dd>{grades.know}</dd>
        </div>
        <div className="g-shaky">
          <dt>Плохо</dt>
          <dd>{grades.shaky}</dd>
        </div>
        <div className="g-dont">
          <dt>Не знаю</dt>
          <dd>{grades.dont}</dd>
        </div>
      </dl>

      <div className="trainer-modes">
        <button className="trainer-mode" onClick={() => start('queue')} disabled={!queueSize}>
          <b>По очереди</b>
          <span>
            {queueSize
              ? `${queueSize}: сначала те, что пора повторить (слабые — первыми), потом новые`
              : 'На сегодня всё повторено'}
          </span>
        </button>
        <button className="trainer-mode" onClick={() => start('random')} disabled={!filtered.length}>
          <b>10 случайных</b>
          <span>Как на собеседовании: вопросы вперемешку, без учёта сроков</span>
        </button>
        <button className="trainer-mode" onClick={() => start('predict')} disabled={!filteredPredicts.length}>
          <b>🔮 Предскажи вывод</b>
          <span>{filteredPredicts.length} задач «что выведет код» из уроков вперемешку</span>
        </button>
      </div>
    </article>
  );
}

function LessonSource({ lessonId }: { lessonId: string }) {
  const mod = moduleBySlug.get(moduleSlug(lessonId));
  const wave = waveOf(lessonId);
  return (
    <div className="eyebrow trainer-source">
      {mod ? `${mod.id} · ${mod.title}` : moduleSlug(lessonId)} ·{' '}
      <Link to={`/learn/${lessonId}`} target="_blank">
        {lessonTitle(lessonId)} ↗
      </Link>
      {wave ? ` · волна ${wave}` : ''}
    </div>
  );
}

function QuestionCard({
  q,
  revealed,
  onReveal,
  onGrade,
}: {
  q: Question;
  revealed: boolean;
  onReveal: () => void;
  onGrade: (g: Grade) => void;
}) {
  const last = useReviews()[q.id];
  return (
    <section className="trainer-card">
      <h2 className="trainer-question">
        «<span dangerouslySetInnerHTML={html(q.question)} />»
        {q.hint && <span className="trainer-hint" dangerouslySetInnerHTML={html(` ${q.hint}`)} />}
      </h2>
      {last && <div className="trainer-last">В прошлый раз: {GRADE_LABEL[last.grade].toLowerCase()}</div>}
      {q.prompt && <div className="prose" dangerouslySetInnerHTML={html(q.prompt)} />}

      {!revealed ? (
        <div className="trainer-ask">
          <p>Ответь вслух за минуту: что это, почему так устроено, пример из практики.</p>
          <button className="btn btn-primary" onClick={onReveal} autoFocus>
            Показать сильный ответ
          </button>
        </div>
      ) : (
        <>
          <div className="trainer-answer prose">
            <h3>Сильный ответ</h3>
            <div dangerouslySetInnerHTML={html(q.strong)} />
            {q.weak && (
              <>
                <h3>Слабый ответ, который часто дают</h3>
                <div dangerouslySetInnerHTML={html(q.weak)} />
              </>
            )}
            {q.followups && (
              <>
                <h3>Уточнения интервьюера</h3>
                <div dangerouslySetInnerHTML={html(q.followups)} />
              </>
            )}
          </div>
          <div className="trainer-grade">
            <span>Как ты ответил?</span>
            {(['know', 'shaky', 'dont'] as Grade[]).map((g) => (
              <button key={g} className={`btn trainer-g g-${g}`} onClick={() => onGrade(g)}>
                {GRADE_LABEL[g]}
                <small>через {GRADE_DAYS[g]} дн.</small>
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}

function PredictCard({ item, onNext }: { item: PredictItem; onNext: () => void }) {
  return (
    <section className="trainer-card">
      <LessonContext.Provider value={item.lessonId}>
        <Predict data={item.task} />
      </LessonContext.Provider>
      <div className="trainer-grade">
        <span>Разбор — в уроке по ссылке выше.</span>
        <button className="btn btn-primary" onClick={onNext}>
          Дальше →
        </button>
      </div>
    </section>
  );
}
