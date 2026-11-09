import { useEffect, useRef, useState } from 'react';
import { TL_LABELS, TL_NONE, TL_OPTIONS, TL_SCALE, advanceTime, layoutFromOptions } from './timeline';

const PRESETS: { name: string; positions: string[] }[] = [
  { name: 'Друг за другом', positions: [TL_NONE, TL_NONE, TL_NONE, TL_NONE] },
  { name: 'Нахлёст', positions: [TL_NONE, '"-=0.3"', '"-=0.3"', '"-=0.3"'] },
  { name: 'Вместе', positions: [TL_NONE, '"<"', '"<"', '"<"'] },
  { name: 'Лесенка', positions: [TL_NONE, '"<0.2"', '"<0.2"', '"<0.2"'] },
];
const SPEEDS = [0.25, 1, 2];
const SECONDS = Array.from({ length: TL_SCALE + 1 }, (_, i) => i);

const easeOut = (p: number) => 1 - (1 - p) ** 3;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
// Ближе к краю считаем, что уже на краю: иначе play доиграет сотую долю секунды и движения не будет видно
const EDGE = 0.05;

// Шкала постоянная: иначе смена одной позиции двигала бы и те полосы, чей старт не изменился.
// Отступ 8 px по краям равен половине указателя ползунка: центр указателя точно над этим временем.
const atTime = (seconds: number) => `calc(8px + (100% - 16px) * ${seconds / TL_SCALE})`;
const widthOf = (seconds: number) => `calc((100% - 16px) * ${seconds / TL_SCALE})`;

/**
 * Таймлайн GSAP: у каждой анимации можно поменять позиционный параметр и увидеть, куда она встанет.
 * Шкала времени, reverse и timeScale работают на одной модели: положение зависит только от времени.
 */
export function TimelineViz({ title }: { title?: string }) {
  const [positions, setPositions] = useState(PRESETS[0].positions);
  const [time, setTime] = useState(0);
  const [direction, setDirection] = useState<0 | 1 | -1>(0);
  const [speed, setSpeed] = useState(1);
  const timeRef = useRef(0);

  const { placed, duration } = layoutFromOptions(positions);

  const seek = (value: number) => {
    timeRef.current = value;
    setTime(value);
  };

  useEffect(() => {
    if (direction === 0) return;
    let frame = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      const dt = Math.max(0, now - prev) / 1000;
      prev = now;
      const step = advanceTime(timeRef.current, dt * speed, direction, duration);
      seek(step.time);
      if (step.done) setDirection(0);
      else frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [direction, speed, duration]);

  const play = () => {
    // Уже играет вперёд — начинаем заново: иначе повторное нажатие выглядит как неработающая кнопка
    if (direction === 1 || timeRef.current >= duration - EDGE) seek(0);
    setDirection(1);
  };
  const reverse = () => {
    if (timeRef.current <= EDGE) seek(duration);
    setDirection(-1);
  };

  const setOne = (index: number, option: string) => {
    const next = positions.map((p, i) => (i === index ? option : p));
    setPositions(next);
    seek(Math.min(timeRef.current, layoutFromOptions(next).duration));
  };
  const applyPreset = (next: string[]) => {
    setPositions(next);
    setDirection(0);
    seek(0);
  };

  const code = [
    'gsap.timeline()',
    "  .addLabel('mid', 1)",
    ...placed.map((p, i) => {
      const pos = i === 0 || positions[i] === TL_NONE ? '' : `, ${positions[i]}`;
      return `  .to('.${p.name}', { x: 100, duration: ${p.duration} }${pos})`;
    }),
  ].join('\n');

  return (
    <figure className="viz timeline-viz">
      <figcaption className="viz-title">{title ?? 'Таймлайн: меняй позиции и двигай шкалу времени'}</figcaption>

      <div className="tl-presets" role="group" aria-label="Готовые расстановки">
        {PRESETS.map((preset) => (
          <button
            key={preset.name}
            className={`btn btn-ghost ${preset.positions.join() === positions.join() ? 'active' : ''}`}
            aria-pressed={preset.positions.join() === positions.join()}
            onClick={() => applyPreset(preset.positions)}
          >
            {preset.name}
          </button>
        ))}
      </div>

      <div className="tl-tracks">
        <div className="tl-row tl-header" aria-hidden="true">
          <span>анимация и позиция</span>
          <div className="tl-ruler">
            {SECONDS.map((s) => (
              <span key={s} style={{ left: atTime(s) }}>
                {s}
              </span>
            ))}
            <b style={{ left: atTime(TL_LABELS.mid) }}>mid</b>
          </div>
          <span className="tl-stage-title">движение</span>
        </div>

        {placed.map((p, i) => {
          const progress = clamp((time - p.start) / p.duration, 0, 1);
          return (
            <div className="tl-row" key={p.name}>
              <label className="tl-name">
                <span>{p.name}</span>
                <select value={positions[i]} disabled={i === 0} onChange={(e) => setOne(i, e.target.value)} aria-label={`Позиция ${p.name}`}>
                  {TL_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </label>
              <div className="tl-track">
                {SECONDS.map((s) => (
                  <i key={s} className="tl-grid" style={{ left: atTime(s) }} aria-hidden="true" />
                ))}
                <div
                  className={`tl-bar ${progress > 0 && progress < 1 ? 'tl-bar-active' : ''}`}
                  style={{ left: atTime(p.start), width: widthOf(p.duration) }}
                >
                  <span>{p.start.toFixed(2)}</span>
                </div>
                <div className="tl-mark" style={{ left: atTime(TL_LABELS.mid) }} aria-hidden="true" />
                <div className="tl-head" style={{ left: atTime(time) }} aria-hidden="true" />
              </div>
              <div className="tl-stage" aria-hidden="true">
                <span className="tl-ball" style={{ left: `calc(${easeOut(progress) * 100}% - ${easeOut(progress) * 14}px)` }} />
              </div>
            </div>
          );
        })}

        <div className="tl-row">
          <span className="tl-now">
            {time.toFixed(2)} с из {duration.toFixed(2)} с
          </span>
          <div className="tl-slider">
            {/* Ползунок длиной с сам таймлайн: дальше конца его не утянуть, а указатель стоит точно на линии времени */}
            <input
              type="range"
              aria-label="Время таймлайна"
              min={0}
              max={duration}
              step={0.01}
              value={time}
              style={{ width: `calc(16px + (100% - 16px) * ${duration / TL_SCALE})` }}
              onChange={(e) => {
                setDirection(0);
                seek(Number(e.target.value));
              }}
            />
          </div>
        </div>
      </div>

      <div className="tl-controls">
        <button className="btn btn-primary" onClick={play}>
          ▶ play
        </button>
        <button className="btn btn-ghost" onClick={reverse}>
          ◀ reverse
        </button>
        <button className="btn btn-ghost" onClick={() => setDirection(0)}>
          pause
        </button>
        <span className="tl-speed" role="group" aria-label="Скорость, timeScale">
          timeScale:
          {SPEEDS.map((s) => (
            <button key={s} className={`btn btn-ghost ${speed === s ? 'active' : ''}`} aria-pressed={speed === s} onClick={() => setSpeed(s)}>
              {s}
            </button>
          ))}
        </span>
      </div>

      <pre className="tl-code">
        <code>{code}</code>
      </pre>
      <div className="viz-note">
        Шкала в секундах постоянная: сдвигаются только те полосы, у которых изменился старт. Число на полосе — время старта, пунктир — метка <code>mid</code>.
        «{TL_NONE}» — анимация встаёт в конец таймлайна. Многие позиции считаются от других анимаций, поэтому правка одной может сдвинуть те, что добавлены после неё.
        Кнопка ▶ здесь начинает заново, если таймлайн уже играет или дошёл до конца; настоящий <code>play()</code> в обоих случаях ничего бы не изменил.
      </div>
    </figure>
  );
}
