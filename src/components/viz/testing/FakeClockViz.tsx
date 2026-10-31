import { useState } from 'react';

interface Timer {
  id: number;
  name: string;
  at: number;
  interval?: number;
}

interface Clock {
  now: number;
  timers: Timer[];
  fired: string[];
  nextId: number;
  error?: string;
}

const SPAN = 3000;
const LIMIT = 40;

function initial(): Clock {
  return {
    now: 0,
    nextId: 5,
    fired: [],
    timers: [
      { id: 1, name: 'A: setTimeout 300 (внутри планирует C через 400)', at: 300 },
      { id: 2, name: 'B: setInterval 500', at: 500, interval: 500 },
      { id: 3, name: 'D: setTimeout 1500', at: 1500 },
    ],
  };
}

/** Выполнить один таймер: время прыгает к нему, интервал перепланируется, A создаёт C. */
function fire(c: Clock, t: Timer): Clock {
  const timers = c.timers.filter((x) => x.id !== t.id);
  if (t.interval) timers.push({ ...t, at: t.at + t.interval });
  let nextId = c.nextId;
  if (t.name.startsWith('A')) timers.push({ id: nextId++, name: 'C: setTimeout 400 (создан из A)', at: t.at + 400 });
  return { ...c, now: Math.max(c.now, t.at), timers, nextId, fired: [...c.fired, `t=${t.at}: ${t.name.split(':')[0]}`].slice(-12) };
}

const earliest = (c: Clock, limit = Infinity) =>
  [...c.timers].filter((t) => t.at <= limit).sort((a, b) => a.at - b.at || a.id - b.id)[0];

function advance(c: Clock, ms: number): Clock {
  const target = c.now + ms;
  for (let t = earliest(c, target); t; t = earliest(c, target)) c = fire(c, t);
  return { ...c, now: target };
}

function runAll(c: Clock): Clock {
  for (let i = 0; i < LIMIT; i++) {
    const t = earliest(c);
    if (!t) return c;
    c = fire(c, t);
  }
  return { ...c, error: `Прервано после ${LIMIT} таймеров: setInterval перепланирует себя вечно. В Vitest лимит 10 000 (loopLimit).` };
}

function runOnlyPending(c: Clock): Clock {
  const snapshot = [...c.timers].sort((a, b) => a.at - b.at || a.id - b.id);
  for (const t of snapshot) {
    const live = c.timers.find((x) => x.id === t.id);
    if (live && live.at === t.at) c = fire(c, live);
  }
  return c;
}

/** Фейковые таймеры: очередь с виртуальным временем, которое двигает только тест. */
export function FakeClockViz() {
  const [c, setC] = useState(initial);
  const [last, setLast] = useState('vi.useFakeTimers() — время остановлено на 0. Таймеры только встают в очередь.');
  const x = (ms: number) => `${Math.min(100, (ms / SPAN) * 100)}%`;
  const apply = (label: string, f: (c: Clock) => Clock) => {
    setC((prev) => f({ ...prev, error: undefined }));
    setLast(label);
  };

  return (
    <figure className="viz fake-clock">
      <figcaption className="viz-title">vi.useFakeTimers(): время двигает тест</figcaption>
      <div className="fc-buttons">
        <button className="btn" onClick={() => apply('advanceTimersByTime(100): выполнить всё, что наступает в ближайшие 100 мс', (s) => advance(s, 100))}>
          advanceTimersByTime(100)
        </button>
        <button className="btn" onClick={() => apply('advanceTimersByTime(500)', (s) => advance(s, 500))}>
          advanceTimersByTime(500)
        </button>
        <button className="btn" onClick={() => apply('advanceTimersToNextTimer(): прыжок к ближайшему таймеру', (s) => (earliest(s) ? fire(s, earliest(s)) : s))}>
          toNextTimer
        </button>
        <button className="btn" onClick={() => apply('runOnlyPendingTimers(): только то, что было в очереди на момент вызова. Новые таймеры (C) и следующий тик интервала ждут.', runOnlyPending)}>
          runOnlyPendingTimers
        </button>
        <button className="btn" onClick={() => apply('runAllTimers(): крутить, пока очередь не опустеет', runAll)}>
          runAllTimers
        </button>
        <button
          className="btn"
          onClick={() => apply('clearInterval(B)', (s) => ({ ...s, timers: s.timers.filter((t) => !t.name.startsWith('B')) }))}
        >
          clearInterval(B)
        </button>
        <button className="btn btn-ghost" onClick={() => (setC(initial()), setLast('Сброс: vi.useFakeTimers()'))}>
          заново
        </button>
      </div>
      <div className="fc-track" aria-hidden>
        {[0, 500, 1000, 1500, 2000, 2500, 3000].map((t) => (
          <span key={t} className="fc-tick" style={{ left: x(t) }}>
            {t}
          </span>
        ))}
        <span className="fc-now" style={{ left: x(c.now) }}>
          now={c.now}
        </span>
        {c.timers.map((t) => (
          <span key={`${t.id}-${t.at}`} className={`fc-timer ${t.interval ? 'interval' : ''}`} style={{ left: x(t.at) }} title={t.name}>
            {t.name[0]}
          </span>
        ))}
      </div>
      <div className="fc-cols">
        <div>
          <div className="ma-h">очередь таймеров ({c.timers.length}) — vi.getTimerCount()</div>
          <ul className="fc-list">
            {[...c.timers]
              .sort((a, b) => a.at - b.at)
              .map((t) => (
                <li key={`${t.id}-${t.at}`}>
                  <code>t={t.at}</code> {t.name}
                </li>
              ))}
          </ul>
        </div>
        <div>
          <div className="ma-h">выполнено</div>
          <ul className="fc-list">
            {c.fired.map((f, i) => (
              <li key={i}>
                <code>{f}</code>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className={`viz-note ${c.error ? 'notice-fail' : ''}`}>{c.error ?? last}</div>
    </figure>
  );
}
