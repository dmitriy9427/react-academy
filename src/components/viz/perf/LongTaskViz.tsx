import { useEffect, useState } from 'react';

type Mode = 'block' | 'timeout' | 'yield';
type Kind = 'work' | 'third' | 'click' | 'paint';

interface Seg {
  kind: Kind;
  start: number;
  end: number;
  label: string;
}

interface Task {
  kind: Kind;
  arrive: number;
  dur: number;
  seq: number;
  label: string;
}

const WORK = 300;
const CLICK_DUR = 30;
const PAINT = 12;
const THIRD = [
  { arrive: 40, dur: 35 },
  { arrive: 115, dur: 35 },
  { arrive: 190, dur: 35 },
];

interface Result {
  segs: Seg[];
  clickStart: number;
  inputDelay: number;
  inp: number;
  workDone: number;
  longTasks: number;
  tbt: number;
}

/** Мини-модель цикла событий главного потока. */
function simulate(mode: Mode, chunk: number, clickAt: number, third: boolean): Result {
  let seq = 0;
  const queue: Task[] = [{ kind: 'click', arrive: clickAt, dur: CLICK_DUR, seq: seq++, label: 'onClick' }];
  if (third) THIRD.forEach((x, i) => queue.push({ kind: 'third', arrive: x.arrive, dur: x.dur, seq: seq++, label: `аналитика ${i + 1}` }));
  let remaining = WORK;
  let part = 1;
  const first = mode === 'block' ? WORK : Math.min(chunk, WORK);
  queue.push({ kind: 'work', arrive: 0, dur: first, seq: seq++, label: mode === 'block' ? 'обработка 300 мс' : `чанк ${part}` });

  const segs: Seg[] = [];
  let t = 0;
  let clickStart = 0;
  let inp = 0;
  let workDone = 0;
  let nesting = 0;

  while (queue.length) {
    const ready = queue.filter((q) => q.arrive <= t);
    if (ready.length === 0) {
      t = Math.min(...queue.map((q) => q.arrive));
      continue;
    }
    // ввод — самый высокий приоритет; продолжение scheduler.yield идёт раньше обычных задач
    const pick =
      ready.find((q) => q.kind === 'click') ??
      (mode === 'yield' ? ready.find((q) => q.kind === 'work') : undefined) ??
      ready.sort((a, b) => a.arrive - b.arrive || a.seq - b.seq)[0];
    queue.splice(queue.indexOf(pick), 1);

    segs.push({ kind: pick.kind, start: t, end: t + pick.dur, label: pick.label });
    t += pick.dur;

    if (pick.kind === 'click') {
      clickStart = t - pick.dur;
      segs.push({ kind: 'paint', start: t, end: t + PAINT, label: 'кадр' });
      t += PAINT;
      inp = t - clickAt;
    }
    if (pick.kind === 'work') {
      remaining -= pick.dur;
      workDone = t;
      if (remaining > 0) {
        part++;
        nesting++;
        // вложенные setTimeout после 5 уровней зажимаются до 4 мс
        const delay = mode === 'timeout' && nesting >= 5 ? 4 : 0;
        queue.push({ kind: 'work', arrive: t + delay, dur: Math.min(chunk, remaining), seq: seq++, label: `чанк ${part}` });
      }
    }
  }
  const tasks = segs.filter((s) => s.kind !== 'paint');
  return {
    segs,
    clickStart,
    inputDelay: clickStart - clickAt,
    inp,
    workDone,
    longTasks: tasks.filter((s) => s.end - s.start > 50).length,
    tbt: tasks.reduce((sum, s) => sum + Math.max(0, s.end - s.start - 50), 0),
  };
}

const MODE_LABEL: Record<Mode, string> = {
  block: 'один блок',
  timeout: 'чанки + setTimeout',
  yield: 'чанки + scheduler.yield()',
};

/** Главный поток: длинная задача против разбиения с уступкой, и клик посреди работы. */
export function LongTaskViz() {
  const [mode, setMode] = useState<Mode>('block');
  const [chunk, setChunk] = useState(50);
  const [clickAt, setClickAt] = useState(70);
  const [third, setThird] = useState(false);
  const [head, setHead] = useState<number | null>(null);

  const r = simulate(mode, chunk, clickAt, third);
  const maxT = Math.ceil((Math.max(...r.segs.map((s) => s.end)) + 20) / 50) * 50;
  const x = (ms: number) => `${(ms / maxT) * 100}%`;

  useEffect(() => {
    if (head === null) return;
    if (head >= maxT) {
      setHead(null);
      return;
    }
    const id = setTimeout(() => setHead((h) => (h === null ? null : h + 5)), 16);
    return () => clearTimeout(id);
  }, [head, maxT]);

  const visible = (s: Seg) => head === null || s.start < head;
  const ticks = [];
  for (let ms = 0; ms <= maxT; ms += 50) ticks.push(ms);

  return (
    <figure className="viz lt">
      <figcaption className="viz-title">Главный поток: длинная задача и клик посреди неё</figcaption>
      <div className="viz-controls lt-tabs">
        {(Object.keys(MODE_LABEL) as Mode[]).map((m) => (
          <button key={m} className={`chip ${mode === m ? 'active' : ''}`} onClick={() => setMode(m)}>
            {MODE_LABEL[m]}
          </button>
        ))}
      </div>
      <div className="lt-sliders">
        <label>
          клик на <b>{clickAt} мс</b>
          <input type="range" min={0} max={280} step={5} value={clickAt} onChange={(e) => setClickAt(Number(e.target.value))} />
        </label>
        <label className={mode === 'block' ? 'lt-off' : ''}>
          размер чанка <b>{chunk} мс</b>
          <input type="range" min={10} max={150} step={10} value={chunk} disabled={mode === 'block'} onChange={(e) => setChunk(Number(e.target.value))} />
        </label>
        <label className="cm-check">
          <input type="checkbox" checked={third} onChange={(e) => setThird(e.target.checked)} /> сторонние скрипты в очереди
        </label>
        <button className="btn" onClick={() => setHead(0)}>
          ▶ Проиграть
        </button>
      </div>

      <div className="lt-chart">
        <div className="lt-lane-label">главный поток</div>
        <div className="lt-lane">
          <div className="lt-limit" style={{ left: x(50) }} title="50 мс — граница длинной задачи" />
          {r.segs.filter(visible).map((s, i) => (
            <div
              key={i}
              className={`lt-seg ${s.kind} ${s.kind !== 'paint' && s.end - s.start > 50 ? 'long' : ''}`}
              style={{ left: x(s.start), width: x(s.end - s.start) }}
              title={`${s.label}: ${s.start}–${s.end} мс`}
            >
              <span>{s.end - s.start >= 25 ? s.label : ''}</span>
            </div>
          ))}
          {head !== null && <div className="lt-head" style={{ left: x(head) }} />}
        </div>
        <div className="lt-lane-label">ввод</div>
        <div className="lt-lane lt-input">
          {(head === null || head >= clickAt) && (
            <>
              <div className="lt-click" style={{ left: x(clickAt) }}>
                <span>клик</span>
              </div>
              {r.inputDelay > 0 && (
                <div className="lt-delay" style={{ left: x(clickAt), width: x(r.inputDelay) }}>
                  <span>задержка {r.inputDelay} мс</span>
                </div>
              )}
            </>
          )}
        </div>
        <div />
        <div className="lt-ticks">
          {ticks.map((ms) => (
            <span key={ms} style={{ left: x(ms) }}>
              {ms}
            </span>
          ))}
        </div>
      </div>

      <div className="lt-stats">
        <div className={`lt-stat ${r.inputDelay > 100 ? 'bad' : 'ok'}`}>
          <b>{r.inputDelay} мс</b>задержка ввода
        </div>
        <div className={`lt-stat ${r.inp > 200 ? 'bad' : 'ok'}`}>
          <b>{r.inp} мс</b>INP этого клика
        </div>
        <div className={`lt-stat ${r.longTasks ? 'bad' : 'ok'}`}>
          <b>{r.longTasks}</b>длинных задач
        </div>
        <div className="lt-stat">
          <b>{r.tbt} мс</b>TBT
        </div>
        <div className="lt-stat">
          <b>{r.workDone} мс</b>работа завершена
        </div>
      </div>
      <div className="viz-note">
        {mode === 'block'
          ? `Пока идёт задача на 300 мс, клик ждёт в очереди: браузер не прерывает выполняющийся JS. Задержка ввода — всё, что осталось от задачи (${r.inputDelay} мс).`
          : mode === 'timeout'
            ? third
              ? `Клик проскакивает между чанками, но продолжение после setTimeout встаёт в конец очереди — за скриптами аналитики. Работа закончилась только к ${r.workDone} мс. Заметь и зазоры в 4 мс: после пяти вложенных setTimeout браузер зажимает задержку.`
              : `Чанки по ${chunk} мс: клик ждёт максимум до конца текущего чанка. Чем меньше чанк, тем отзывчивее страница, но тем больше накладных расходов на переключения.`
            : `scheduler.yield() уступает поток, но продолжение получает приоритет над обычными задачами: клик обработан быстро, и аналитика не влезает в середину работы (готово к ${r.workDone} мс).`}
      </div>
    </figure>
  );
}
