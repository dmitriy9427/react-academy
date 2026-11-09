import { useEffect, useState } from 'react';
import { frameTimeline, shownAt, type AnimProp } from './frames';

const ANIM = 300;
const MAX_T = 320;
const SLOW = 8;

const PROP_LABEL: Record<AnimProp, string> = {
  left: 'анимация left',
  transform: 'анимация transform',
};

/** Кадр по потокам: длинная задача в главном потоке останавливает `left`, но не `transform`. */
export function FrameThreadsViz() {
  const [prop, setProp] = useState<AnimProp>('left');
  const [hz, setHz] = useState(60);
  const [taskStart, setTaskStart] = useState(100);
  const [taskLen, setTaskLen] = useState(80);
  const [head, setHead] = useState<number | null>(null);

  const opts = { hz, taskStart, taskLen, anim: ANIM };
  const r = frameTimeline({ ...opts, prop });
  const left = frameTimeline({ ...opts, prop: 'left' });
  const tr = frameTimeline({ ...opts, prop: 'transform' });
  const x = (ms: number) => `${(ms / MAX_T) * 100}%`;

  const [playing, setPlaying] = useState(0);
  useEffect(() => {
    if (!playing) return;
    // время модели считаем от реальных часов, а не по числу rAF: на 120 Гц и в фоне скорость та же
    const start = performance.now();
    let id = 0;
    const step = () => {
      const ms = (performance.now() - start) / SLOW;
      if (ms >= MAX_T) {
        setHead(null);
        return;
      }
      setHead(ms);
      id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  }, [playing]);

  const t = head ?? MAX_T;
  const ticks = [0, 50, 100, 150, 200, 250, 300];
  const box = (px: number) => `calc(${(px / 240) * 100}% - ${(px / 240) * 28}px)`;

  return (
    <figure className="viz lt ft">
      <figcaption className="viz-title">Кадр по потокам: left ждёт главный поток, transform — нет</figcaption>
      <div className="viz-controls lt-tabs">
        {(Object.keys(PROP_LABEL) as AnimProp[]).map((p) => (
          <button key={p} className={`chip ${prop === p ? 'active' : ''}`} onClick={() => setProp(p)}>
            {PROP_LABEL[p]}
          </button>
        ))}
        {[60, 120].map((h) => (
          <button key={h} className={`chip ${hz === h ? 'active' : ''}`} onClick={() => setHz(h)}>
            {h} Гц
          </button>
        ))}
      </div>
      <div className="lt-sliders">
        <label>
          задача JS <b>{taskLen} мс</b>
          <input type="range" min={0} max={200} step={10} value={taskLen} onChange={(e) => setTaskLen(Number(e.target.value))} />
        </label>
        <label>
          начинается на <b>{taskStart} мс</b>
          <input type="range" min={0} max={250} step={10} value={taskStart} onChange={(e) => setTaskStart(Number(e.target.value))} />
        </label>
        <button className="btn" onClick={() => setPlaying((n) => n + 1)}>
          ▶ Проиграть в {SLOW} раз медленнее
        </button>
      </div>

      <div className="lt-chart">
        <div className="lt-lane-label">главный поток</div>
        <div className="lt-lane">
          {r.mainWork.map((w, i) => (
            <div key={i} className="lt-seg ft-work" style={{ left: x(w.start), width: x(w.end - w.start) }} title={`style → layout → paint кадра к ${w.end.toFixed(1)} мс`} />
          ))}
          {taskLen > 0 && (
            <div className={`lt-seg work ${taskLen > 50 ? 'long' : ''}`} style={{ left: x(taskStart), width: x(Math.min(taskLen, MAX_T - taskStart)) }}>
              <span>JS {taskLen} мс</span>
            </div>
          )}
          {head !== null && <div className="lt-head" style={{ left: x(head) }} />}
        </div>
        <div className="lt-lane-label">кадры на экране</div>
        <div className="lt-lane ft-frames">
          {r.frames.map((f, i) => (
            <div
              key={i}
              className={`ft-tick ${f.fresh ? 'fresh' : 'stale'}`}
              style={{ left: x(f.vsync) }}
              title={`${f.vsync.toFixed(1)} мс: ${f.fresh ? 'новый кадр' : 'кадр пропущен, на экране прежний'}`}
            />
          ))}
          {head !== null && <div className="lt-head" style={{ left: x(head) }} />}
        </div>
        <div />
        <div className="lt-ticks">
          {ticks.map((ms) => (
            <span key={ms} style={{ left: x(ms) }}>
              {ms}
            </span>
          ))}
        </div>
        <div className="lt-lane-label">left</div>
        <div className="ft-track">
          <div className="ft-box left" style={{ left: box(shownAt(left.frames, t)) }} />
        </div>
        <div className="lt-lane-label">transform</div>
        <div className="ft-track">
          <div className="ft-box tr" style={{ left: box(shownAt(tr.frames, t)) }} />
        </div>
      </div>

      <div className="lt-stats ft-stats">
        <div className="lt-stat">
          <b>{r.budget.toFixed(2)} мс</b>бюджет кадра
        </div>
        <div className="lt-stat">
          <b>{r.frames.length}</b>кадров за {ANIM} мс
        </div>
        <div className={`lt-stat ${r.dropped ? 'bad' : 'ok'}`}>
          <b>{r.dropped}</b>пропущено
        </div>
        <div className={`lt-stat ${r.maxJump > 20 ? 'bad' : 'ok'}`}>
          <b>{Math.round(r.maxJump)} px</b>самый большой скачок
        </div>
      </div>
      <div className="viz-note">
        {prop === 'left'
          ? r.dropped
            ? `Каждый кадр left главный поток считает сам (фиолетовые полоски: style → layout → paint). Пока идёт задача JS, считать некому: ${r.dropped} кадров подряд экран показывает прежнюю картинку, а потом элемент прыгает сразу на ${Math.round(r.maxJump)} px — это и есть рывок.`
            : 'Задача не попала на кадры анимации — пропусков нет. Сдвинь её внутрь анимации или сделай длиннее.'
          : `Анимацию transform ведёт поток композитора: главный поток подготовил слой один раз до начала и больше не участвует. Задача JS идёт параллельно, все ${r.frames.length} кадров на месте. Нажми «Проиграть» и сравни два квадрата внизу.`}
      </div>
      <div className="viz-note">
        Схема, а не запись настоящего браузера: работа над кадром left условно 3 мс, анимация линейная, 240 px за {ANIM} мс.
      </div>
    </figure>
  );
}
