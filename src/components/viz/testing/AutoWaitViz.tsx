import { useState } from 'react';

interface Strategy {
  name: string;
  code: string;
  /** Время окончания проверки и результат при появлении элемента в момент t. */
  outcome: (t: number) => { end: number; pass: boolean };
}

const POLL = [0, 20, 100, 100, 500, 500, 1000];
const TIMEOUT = 5000;

/** Как Playwright перепроверяет: 0, 20, 100, 100, 500, 500, 1000, 1000… мс до таймаута. */
function pollTimes(): number[] {
  const out: number[] = [];
  let t = 0;
  for (let i = 0; t <= TIMEOUT; i++) {
    t += POLL[Math.min(i, POLL.length - 1)];
    out.push(t);
  }
  return out;
}

const STRATEGIES: Strategy[] = [
  {
    name: 'Проверить сразу',
    code: "expect(await page.locator('.toast').isVisible()).toBe(true)",
    outcome: (t) => ({ end: 0, pass: t <= 0 }),
  },
  {
    name: 'Подождать 1 с',
    code: "await page.waitForTimeout(1000);\nexpect(await page.locator('.toast').isVisible()).toBe(true)",
    outcome: (t) => ({ end: 1000, pass: t <= 1000 }),
  },
  {
    name: 'Web-first assertion',
    code: "await expect(page.getByRole('status')).toBeVisible()",
    outcome: (t) => {
      const hit = pollTimes().find((p) => p >= t);
      return hit === undefined ? { end: TIMEOUT, pass: false } : { end: hit, pass: true };
    },
  },
];

const SPAN = 6000;

/** Почему sleep в e2e — источник flaky-тестов, а авто-ожидание — нет. */
export function AutoWaitViz() {
  const [appear, setAppear] = useState(700);
  const [ci, setCi] = useState(false);
  const [runs, setRuns] = useState<number[][] | null>(null);
  const t = appear * (ci ? 2.5 : 1);
  const x = (ms: number) => `${Math.min(100, (ms / SPAN) * 100)}%`;

  const simulate = () => {
    const results = STRATEGIES.map(() => 0);
    for (let i = 0; i < 100; i++) {
      // реальная машина CI: время появления плавает
      const jitter = appear * (ci ? 2.5 : 1) * (0.5 + Math.random());
      STRATEGIES.forEach((s, n) => (results[n] += s.outcome(jitter).pass ? 1 : 0));
    }
    setRuns([results]);
  };

  return (
    <figure className="viz auto-wait">
      <figcaption className="viz-title">Авто-ожидание: проверка повторяется, пока не станет правдой</figcaption>
      <div className="aw-controls">
        <label className="small">
          Тост появляется через <strong>{appear} мс</strong>
          <input type="range" min={0} max={2000} step={50} value={appear} onChange={(e) => (setAppear(Number(e.target.value)), setRuns(null))} />
        </label>
        <label className="small">
          <input type="checkbox" checked={ci} onChange={(e) => (setCi(e.target.checked), setRuns(null))} /> медленный CI (×2.5)
        </label>
        <button className="btn aw-run" onClick={simulate}>
          прогнать 100 раз со случайной задержкой
        </button>
      </div>
      <div className="aw-lanes">
        <div className="aw-lane aw-axis">
          <span className="aw-name" />
          <div className="aw-track">
            {[0, 1000, 2000, 3000, 4000, 5000, 6000].map((m) => (
              <span key={m} className="fc-tick" style={{ left: x(m) }}>
                {m / 1000}с
              </span>
            ))}
            <span className="aw-appear" style={{ left: x(t) }} title="элемент появился" />
          </div>
        </div>
        {STRATEGIES.map((s, n) => {
          const o = s.outcome(t);
          const polls = n === 2 ? pollTimes().filter((p) => p <= o.end) : [o.end];
          return (
            <div key={s.name} className="aw-lane">
              <span className="aw-name">
                {s.name}
                {runs && <span className={`aw-rate ${runs[0][n] === 100 ? 'ok' : 'fail'}`}>{runs[0][n]}/100</span>}
              </span>
              <div className="aw-track">
                <span className={`aw-bar ${o.pass ? 'ok' : 'fail'}`} style={{ width: x(Math.max(o.end, 40)) }} />
                {polls.map((p) => (
                  <span key={p} className="aw-poll" style={{ left: x(p) }} />
                ))}
                <span
                  className={`aw-result ${o.end > SPAN * 0.6 ? 'flip' : ''}`}
                  style={{ left: x(Math.max(o.end, 40)) }}
                >
                  {o.pass ? '✓' : '✗'} {o.end} мс
                </span>
              </div>
            </div>
          );
        })}
      </div>
      <div className="viz-note">
        Сон на фиксированное время либо слишком короткий (тест мигает на медленной машине), либо слишком длинный (весь набор
        тратит минуты впустую). <code>await expect(locator).toBeVisible()</code> перепроверяет через 0, 20, 100, 100, 500 мс… до
        таймаута и заканчивается в момент появления.
      </div>
    </figure>
  );
}
