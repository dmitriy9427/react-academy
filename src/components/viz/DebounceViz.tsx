import { useEffect, useRef, useState } from 'react';

const WINDOW_MS = 6000;
const WAIT = 500;

interface Track {
  raw: number[];
  debounced: number[];
  throttled: number[];
}

/**
 * Живая лента событий: двигай мышью или жми клавиши в зоне — видно, когда сработают
 * обычный обработчик, debounce и throttle с одинаковой задержкой.
 */
export function DebounceViz() {
  const [track, setTrack] = useState<Track>({ raw: [], debounced: [], throttled: [] });
  const [now, setNow] = useState(() => performance.now());
  const debounceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastThrottle = useRef(-Infinity);
  const lastRaw = useRef(0);

  useEffect(() => {
    let frame = 0;
    const loop = () => {
      setNow(performance.now());
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(debounceTimer.current);
    };
  }, []);

  const fire = () => {
    const t = performance.now();
    if (t - lastRaw.current < 40) return; // не более ~25 отметок в секунду, чтобы лента читалась
    lastRaw.current = t;
    const keep = (arr: number[]) => arr.filter((x) => t - x < WINDOW_MS);
    setTrack((s) => ({ ...s, raw: [...keep(s.raw), t] }));

    clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      const at = performance.now();
      setTrack((s) => ({ ...s, debounced: [...s.debounced.filter((x) => at - x < WINDOW_MS), at] }));
    }, WAIT);

    if (t - lastThrottle.current >= WAIT) {
      lastThrottle.current = t;
      setTrack((s) => ({ ...s, throttled: [...keep(s.throttled), t] }));
    }
  };

  const pos = (t: number) => `${100 - ((now - t) / WINDOW_MS) * 100}%`;
  const lane = (name: string, hint: string, times: number[], kind: string) => (
    <div className="db-lane">
      <div className="db-lane-name">
        {name}
        <span className="muted small">{hint}</span>
      </div>
      <div className="db-lane-track">
        {times
          .filter((t) => now - t < WINDOW_MS)
          .map((t) => (
            <span key={t} className={`db-tick db-${kind}`} style={{ left: pos(t) }} />
          ))}
      </div>
    </div>
  );

  return (
    <figure className="viz debounce-viz">
      <figcaption className="viz-title">Debounce и throttle вживую (задержка {WAIT} мс)</figcaption>
      <div className="db-pad" tabIndex={0} onMouseMove={fire} onKeyDown={fire} onTouchMove={fire} role="application" aria-label="Зона для генерации событий">
        Води мышью здесь или печатай
      </div>
      {lane('Каждое событие', `${track.raw.filter((t) => now - t < WINDOW_MS).length} шт.`, track.raw, 'raw')}
      {lane('throttle', 'не чаще раза в 500 мс', track.throttled, 'throttle')}
      {lane('debounce', 'через 500 мс тишины', track.debounced, 'debounce')}
      <div className="viz-note">
        <strong>Throttle</strong> ставит метки равномерно, пока ты двигаешь мышью. <strong>Debounce</strong> молчит, пока события
        идут, и срабатывает один раз, когда ты остановился.
      </div>
    </figure>
  );
}
