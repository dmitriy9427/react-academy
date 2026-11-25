import { useState } from 'react';
import { Link } from 'react-router';
import { BACKEND_ADVICE, BACKEND_BASE, BACKEND_TRACKS, LANGUAGE_CHOICE } from '../data/backend';
import { useProgress } from '../state/progress';
import { ModuleChip } from './RoadmapPage';

export function BackendPage() {
  const p = useProgress();
  const [trackId, setTrackId] = useState<'go' | 'python'>('go');
  const track = BACKEND_TRACKS.find((t) => t.id === trackId)!;

  return (
    <div className="page wide road-page">
      <h1>Бэкенд: Go и Python</h1>
      <p className="lead">
        Маршрут для фронтендера, который хочет писать и серверную часть. Уроков с задачами здесь нет — песочница курса
        исполняет только JavaScript, — зато по каждому этапу есть темы, официальные источники и проект.
      </p>
      <p className="road-note">
        <strong>Когда:</strong> после оффера или параллельно работе, не вместо этапа 1 на{' '}
        <Link to="/roadmap">«С чего начать»</Link>. Бэкенд-вопросы на собеседовании фронтендера закрывают модули курса
        на Node — их стоит пройти первыми: HTTP, REST, SQL, транзакции и безопасность одинаковы в любом языке.
      </p>
      <div className="road-chips be-base">
        {BACKEND_BASE.map((slug) => (
          <ModuleChip key={slug} slug={slug} p={p} />
        ))}
      </div>

      <h2 className="section-title">Какой язык первым</h2>
      <div className="be-table-wrap">
        <table className="be-table">
          <thead>
            <tr>
              <th />
              <th>Go</th>
              <th>Python</th>
            </tr>
          </thead>
          <tbody>
            {LANGUAGE_CHOICE.map((row) => (
              <tr key={row.question}>
                <th scope="row">{row.question}</th>
                <td>{row.go}</td>
                <td>{row.python}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="road-done">
        <strong>Совет:</strong> {BACKEND_ADVICE}
      </p>

      <div className="be-tabs" role="tablist" aria-label="Язык">
        {BACKEND_TRACKS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={t.id === trackId}
            className={`be-tab${t.id === trackId ? ' active' : ''}`}
            onClick={() => setTrackId(t.id)}
          >
            {t.title}
          </button>
        ))}
      </div>
      <p className="road-goal">{track.pitch}</p>

      <ol className="road-stages">
        {track.stages.map((stage, i) => (
          <li key={stage.title} className="road-stage">
            <div className="road-marker" aria-hidden="true">
              {i + 1}
            </div>
            <div className="road-body">
              <div className="road-when">{stage.weeks}</div>
              <h2 className="road-title">{stage.title}</h2>
              <p className="road-goal">{stage.goal}</p>
              <div className="road-steps">
                <section className="road-step">
                  <h3>Темы</h3>
                  <ul className="be-list">
                    {stage.topics.map((t) => (
                      <li key={t}>
                        <Inline text={t} />
                      </li>
                    ))}
                  </ul>
                </section>
                <section className="road-step">
                  <h3>Источники</h3>
                  <ul className="be-list">
                    {stage.resources.map((r) => (
                      <li key={r.url}>
                        <a href={r.url} target="_blank" rel="noreferrer">
                          {r.title}
                        </a>
                        {r.note && <span className="be-note"> — {r.note}</span>}
                      </li>
                    ))}
                  </ul>
                  {stage.fromJs && (
                    <>
                      <h3 className="be-sub">Отличия от JS</h3>
                      <p>
                        <Inline text={stage.fromJs} />
                      </p>
                    </>
                  )}
                </section>
                <section className="road-step full">
                  <h3>Проект этапа</h3>
                  <p>
                    <Inline text={stage.project} />
                  </p>
                  {stage.modules && (
                    <div className="road-chips">
                      {stage.modules.map((slug) => (
                        <ModuleChip key={slug} slug={slug} p={p} />
                      ))}
                    </div>
                  )}
                </section>
              </div>
              <p className="road-done">
                <strong>Готов идти дальше, когда:</strong> <Inline text={stage.done} />
              </p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="section-title">Что спрашивают на собеседовании по {track.title}</h2>
      <ul className="be-list be-interview">
        {track.interview.map((q) => (
          <li key={q}>
            <Inline text={q} />
          </li>
        ))}
      </ul>
      <p className="road-note">
        Проекты, на которых удобно учить язык, — на странице <Link to="/practice">«Практика»</Link> (проекты 7 и 8).
      </p>
    </div>
  );
}

/** Текст с `кодом` в обратных кавычках. */
export function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`)/).map((part, i) =>
        part.startsWith('`') && part.endsWith('`') && part.length > 1 ? <code key={i}>{part.slice(1, -1)}</code> : part,
      )}
    </>
  );
}
