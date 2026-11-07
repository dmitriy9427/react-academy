import { useEffect, useRef, useState } from 'react';
import { CANARY, CANARY_SCENARIOS, CI_PIPELINES, runCanary, simulateRun, type JobStatus } from './ci';

const ICON: Record<JobStatus, string> = { queued: '○', running: '◐', success: '✓', failed: '✕', skipped: '⊘' };
const STATUS_TEXT: Record<JobStatus, string> = { queued: 'ждёт', running: 'идёт', success: 'успех', failed: 'упал', skipped: 'пропущен' };
const MOCK_NOTE = 'Схема по мотивам интерфейса, не снимок экрана: настоящая страница GitHub выглядит иначе и со временем меняется.';

const CARD_W = 136;
const CARD_H = 46;
const COL = 176;
const ROW = 62;

/** Граф jobs: запустить, уронить любой job и посмотреть, кто пропустится и сколько займёт запуск. */
export function CiGraph({ pipeline = 'simple', title }: { pipeline?: 'simple' | 'full'; title?: string }) {
  const jobs = CI_PIPELINES[pipeline];
  const [failing, setFailing] = useState<string | null>(null);
  const [time, setTime] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const run = simulateRun(jobs, failing, time ?? -1);
  const minutesPerSecond = run.total / 6;
  const startTime = useRef(0);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const loop = (now: number) => {
      // Отметка кадра бывает раньше момента клика: первый шаг может быть нулевым, это ещё не конец
      if (!startTime.current) startTime.current = now;
      const next = ((now - startTime.current) / 1000) * minutesPerSecond;
      if (next >= run.total) {
        setTime(run.total);
        setPlaying(false);
        return;
      }
      setTime(next);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing, minutesPerSecond, run.total]);

  const play = () => {
    startTime.current = 0;
    setTime(0);
    setPlaying(true);
  };
  const chooseFailing = (value: string) => {
    setFailing(value === '' ? null : value);
    setPlaying(false);
    setTime(null);
  };

  // Раскладка: столбец — волна, строка — порядок внутри волны
  const rows: number[] = [];
  const place = new Map(
    run.jobs.map((job) => {
      rows[job.wave] = (rows[job.wave] ?? 0) + 1;
      return [job.name, { x: 8 + job.wave * COL, y: 8 + (rows[job.wave] - 1) * ROW }];
    }),
  );
  const width = 16 + CARD_W + (rows.length - 1) * COL;
  const height = 16 + CARD_H + (Math.max(...rows) - 1) * ROW;

  const summary =
    time === null
      ? `Не запущен. Расчётное время: ${run.total} мин`
      : run.done
        ? `${run.result === 'success' ? 'Успех' : 'Провал'}: ${run.total} мин`
        : `Идёт: ${time.toFixed(1).replace('.', ',')} мин из ${run.total}`;

  return (
    <figure className="viz ci-graph">
      <figcaption className="viz-title">{title ?? 'Граф jobs: запусти и попробуй уронить job'}</figcaption>
      <div className="ci-controls">
        <button className="btn btn-primary" onClick={play}>
          ▶ {time === null ? 'Запустить' : 'Запустить заново'}
        </button>
        <label>
          Что упадёт:{' '}
          <select value={failing ?? ''} onChange={(e) => chooseFailing(e.target.value)}>
            <option value="">ничего</option>
            {jobs.map((j) => (
              <option key={j.name} value={j.name}>
                {j.name}
              </option>
            ))}
          </select>
        </label>
        <strong className={`ci-summary ci-result-${time !== null && run.done ? run.result : 'idle'}`} aria-live="polite">
          {summary}
        </strong>
      </div>
      <div className="viz-scroll">
        <svg viewBox={`0 0 ${width} ${height}`} style={{ minWidth: Math.min(width, 520), width: '100%', maxWidth: width }} role="img" aria-label={`Граф jobs: ${run.jobs.map((j) => `${j.name} — ${STATUS_TEXT[j.status]}`).join(', ')}`}>
          {run.jobs.flatMap((job) =>
            job.needs.map((need) => {
              const from = place.get(need)!;
              const to = place.get(job.name)!;
              const x1 = from.x + CARD_W;
              const y1 = from.y + CARD_H / 2;
              const x2 = to.x;
              const y2 = to.y + CARD_H / 2;
              const mid = (x1 + x2) / 2;
              return <path key={`${need}-${job.name}`} d={`M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`} className={`ci-edge ${job.status === 'skipped' ? 'ci-edge-off' : ''}`} />;
            }),
          )}
          {run.jobs.map((job) => {
            const { x, y } = place.get(job.name)!;
            const status = time === null ? 'queued' : job.status;
            const part = status === 'running' && time !== null ? (time - job.start) / job.minutes : status === 'success' || status === 'failed' ? 1 : 0;
            return (
              <g key={job.name} transform={`translate(${x} ${y})`} className={`ci-job ci-${status}`}>
                <rect width={CARD_W} height={CARD_H} rx={7} className="ci-card" />
                <rect x={1} y={CARD_H - 4} width={(CARD_W - 2) * part} height={3} className="ci-progress" />
                <text x={10} y={20} className="ci-icon">
                  {ICON[status]}
                </text>
                <text x={28} y={20} className="ci-name">
                  {job.name}
                </text>
                <text x={28} y={35} className="ci-time">
                  {job.minutes} мин · {STATUS_TEXT[status]}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="viz-note">
        Столбец — волна: jobs одной волны идут одновременно. Job ждёт все свои <code>needs</code>. Если зависимость упала, job получает статус «пропущен», и то же происходит со всеми после него;
        соседние jobs при этом доходят до конца. {MOCK_NOTE}
      </div>
    </figure>
  );
}

const RUNS = [
  { id: 128, title: 'feat: форма входа', branch: 'feature/add-login', event: 'pull_request', pipeline: 'simple', failing: null, when: '2 минуты назад', note: 'Всё зелёное: все четыре jobs прошли, PR можно сливать.' },
  { id: 127, title: 'fix: валидация почты', branch: 'fix/email', event: 'pull_request', pipeline: 'simple', failing: 'test', when: '15 минут назад', note: 'Красный крест на всём запуске: упал test. Поэтому build и deploy пропущены. Искать причину нужно в логе test.' },
  { id: 126, title: 'chore: обновить зависимости', branch: 'main', event: 'push', pipeline: 'full', failing: null, when: 'час назад', note: 'Запуск на push в main: здесь шесть jobs, и последний из них — выкладка.' },
  { id: 125, title: 'feat: форма входа, черновик', branch: 'feature/add-login', event: 'pull_request', pipeline: 'simple', failing: null, cancelled: true, when: '3 часа назад', note: 'Отменён: в ветку пришёл новый коммит, и настройка concurrency (27/02) остановила устаревший запуск.' },
] as const;

/** Список запусков: так выглядит вкладка Actions. Строка раскрывается в список jobs. */
export function CiRuns({ title }: { title?: string }) {
  const [open, setOpen] = useState<number>(127);
  return (
    <figure className="viz ci-runs">
      <figcaption className="viz-title">{title ?? 'Вкладка Actions: список запусков. Нажми на строку'}</figcaption>
      <ul className="ci-run-list">
        {RUNS.map((r) => {
          const cancelled = 'cancelled' in r;
          const run = simulateRun(CI_PIPELINES[r.pipeline], r.failing, Infinity);
          const state = cancelled ? 'skipped' : run.result === 'success' ? 'success' : 'failed';
          return (
            <li key={r.id} className={open === r.id ? 'ci-run-open' : ''}>
              <button className="ci-run" aria-expanded={open === r.id} onClick={() => setOpen(r.id)}>
                <span className={`ci-badge ci-${state}`} aria-hidden="true">
                  {ICON[state]}
                </span>
                <span className="ci-run-main">
                  <b>{r.title}</b>
                  <small>
                    #{r.id} · {r.event} · <code>{r.branch}</code>
                  </small>
                </span>
                <small className="ci-run-side">
                  {cancelled ? 'отменён' : `${run.total} мин`}
                  <br />
                  {r.when}
                </small>
              </button>
              {open === r.id && (
                <div className="ci-run-detail">
                  {!cancelled && (
                    <ul className="ci-mini-jobs">
                      {run.jobs.map((j) => (
                        <li key={j.name} className={`ci-${j.status}`}>
                          <span aria-hidden="true">{ICON[j.status]}</span> {j.name} <small>{STATUS_TEXT[j.status]}</small>
                        </li>
                      ))}
                    </ul>
                  )}
                  <p>{r.note}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="viz-note">{MOCK_NOTE}</div>
    </figure>
  );
}

const SHAS = ['a1f3c9e', '7bd20e4', 'c94e1a7', '2e8ff60', '51ac7d3', '9037be1'];
const PREVIEW_URL = 'https://pr-42-feature-add-login.preview.example.com';

/** Страница PR: комментарий бота со ссылкой на превью при новых коммитах и закрытии. */
export function CiPrPreview({ title }: { title?: string }) {
  const [commits, setCommits] = useState(1);
  const [closed, setClosed] = useState(false);
  const [editLast, setEditLast] = useState(true);
  const sha = SHAS[commits - 1];
  const comments = editLast ? [commits - 1] : Array.from({ length: commits }, (_, i) => i);
  const reset = () => {
    setCommits(1);
    setClosed(false);
  };
  return (
    <figure className="viz ci-pr">
      <figcaption className="viz-title">{title ?? 'Pull request и комментарий бота: запушь несколько коммитов'}</figcaption>
      <div className="ci-controls">
        <button className="btn btn-primary" disabled={closed || commits >= SHAS.length} onClick={() => setCommits(commits + 1)}>
          Запушить коммит
        </button>
        <button className="btn btn-ghost" disabled={closed} onClick={() => setClosed(true)}>
          Закрыть PR
        </button>
        <button className="btn btn-ghost" onClick={reset}>
          Сначала
        </button>
        <label className="ci-check">
          <input type="checkbox" checked={editLast} onChange={(e) => setEditLast(e.target.checked)} /> один комментарий (<code>--edit-last</code>)
        </label>
      </div>
      <div className="ci-pr-page">
        <div className="ci-pr-head">
          <b>feat: форма входа</b> <span>#42</span>
          <span className={`ci-pill ${closed ? 'ci-pill-closed' : 'ci-pill-open'}`}>{closed ? 'закрыт' : 'открыт'}</span>
          <small>
            <code>feature/add-login</code> → <code>main</code> · коммитов: {commits}
          </small>
        </div>
        <ul className="ci-pr-feed" aria-live="polite">
          {comments.map((i) => {
            const latest = i === commits - 1;
            return (
              <li key={i} className="ci-comment">
                <small>
                  <b>preview-bot</b> {editLast && commits > 1 ? `прокомментировал, правок: ${commits - 1}` : 'прокомментировал'}
                </small>
                {closed && latest ? <p>Preview removed</p> : (
                  <p>
                    Preview: <span className="ci-url">{PREVIEW_URL}</span> <br />
                    <small>коммит {SHAS[i]}</small>
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        {!closed && (
          <div className="ci-checks">
            <span className="ci-success">✓</span> Все проверки пройдены: <code>ci</code>, <code>preview</code> · последний коммит {sha}
          </div>
        )}
      </div>
      <div className="viz-note">
        {editLast
          ? 'Адрес не меняется: новый коммит выкладывается в то же окружение, а бот правит свой единственный комментарий. После закрытия PR окружение удаляется.'
          : 'Без --edit-last каждый push добавляет новый комментарий, и настоящее обсуждение тонет.'}{' '}
        {MOCK_NOTE}
      </div>
    </figure>
  );
}

const VERDICT = { wait: 'мало данных, ждём', pass: 'в норме, дальше', fail: 'порог превышен, откат' };

/** Панель canary: доля трафика, замеры и автоматическое решение на каждой ступени. */
export function CiCanary({ title }: { title?: string }) {
  const [scenario, setScenario] = useState<'bug' | 'healthy'>('bug');
  const [count, setCount] = useState(0);
  const samples = CANARY_SCENARIOS[scenario];
  const run = runCanary(samples.slice(0, count));
  const finished = run.status !== 'running' || count >= samples.length;
  const statusText = { running: 'выкладка идёт', done: 'выкладка завершена', rolledBack: 'автоматический откат' }[run.status];
  const choose = (next: 'bug' | 'healthy') => {
    setScenario(next);
    setCount(0);
  };
  return (
    <figure className="viz ci-canary">
      <figcaption className="viz-title">{title ?? 'Панель canary: добавляй замеры по одному'}</figcaption>
      <div className="ci-controls">
        <button className="btn btn-primary" disabled={finished} onClick={() => setCount(count + 1)}>
          Следующий замер
        </button>
        <button className="btn btn-ghost" onClick={() => setCount(0)}>
          Сначала
        </button>
        <label>
          Новая версия:{' '}
          <select value={scenario} onChange={(e) => choose(e.target.value as 'bug' | 'healthy')}>
            <option value="bug">с ошибкой</option>
            <option value="healthy">здоровая</option>
          </select>
        </label>
      </div>
      <div className={`ci-traffic-head ci-status-${run.status}`} aria-live="polite">
        <b>{statusText}</b> <span>новая версия получает {run.percent} % трафика</span>
      </div>
      <div className="ci-traffic" role="img" aria-label={`Новая версия ${run.percent} процентов, старая ${100 - run.percent}`}>
        <div className="ci-traffic-new" style={{ width: `${run.percent}%` }} />
        {CANARY.stages.slice(0, -1).map((s) => (
          <i key={s} style={{ left: `${s}%` }} />
        ))}
      </div>
      <div className="ci-traffic-legend">
        <span>
          <i className="ci-dot-new" /> новая
        </span>
        <span>
          <i className="ci-dot-old" /> старая
        </span>
        <span>ступени: {CANARY.stages.join(' → ')} %</span>
      </div>
      <div className="viz-scroll">
        <table className="ci-canary-table">
          <thead>
            <tr>
              <th>Ступень</th>
              <th>Запросов</th>
              <th>Ошибок</th>
              <th>Доля ошибок (порог 2 %)</th>
              <th>Ответ, мс</th>
              <th>Решение</th>
            </tr>
          </thead>
          <tbody>
            {run.rows.length === 0 && (
              <tr>
                <td colSpan={6}>Замеров пока нет.</td>
              </tr>
            )}
            {run.rows.map((row, i) => (
              <tr key={i} className={`ci-row-${row.verdict}`}>
                <td>{row.percent} %</td>
                <td>{row.requests}</td>
                <td>{row.errors}</td>
                <td>{row.verdict === 'wait' ? '—' : `${(row.rate * 100).toFixed(1).replace('.', ',')} %`}</td>
                <td>{row.latency}</td>
                <td>{VERDICT[row.verdict]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="viz-note">
        Минимум {CANARY.minRequests} запросов на решение: на 40 запросах 3 ошибки — это ещё шум. Числа те же, что в примере выше. Схема по мотивам панелей выкладки, а не снимок конкретного инструмента.
      </div>
    </figure>
  );
}
