import { useState } from 'react';

interface Bar {
  label: string;
  start: number;
  end: number;
  kind: 'js' | 'net' | 'render';
}

interface Mode {
  title: string;
  bars: Bar[];
  note: string;
}

const MODES: Mode[] = [
  {
    title: 'Fetch-on-render (водопад)',
    bars: [
      { label: 'JS бандл', start: 0, end: 300, kind: 'js' },
      { label: '<Profile> рендер → useEffect fetch /user', start: 300, end: 700, kind: 'net' },
      { label: '<Posts> появился → fetch /posts', start: 700, end: 1100, kind: 'net' },
      { label: '<Comments> появился → fetch /comments', start: 1100, end: 1500, kind: 'net' },
      { label: 'всё на экране', start: 1500, end: 1550, kind: 'render' },
    ],
    note: 'Каждый компонент начинает грузить данные, только когда отрендерился, а отрендерился он, только когда родитель дождался своих. Три запроса по 400 мс идут друг за другом: 1.5 с вместо 0.7.',
  },
  {
    title: 'Fetch-then-render (Promise.all)',
    bars: [
      { label: 'JS бандл', start: 0, end: 300, kind: 'js' },
      { label: 'fetch /user', start: 300, end: 700, kind: 'net' },
      { label: 'fetch /posts', start: 300, end: 700, kind: 'net' },
      { label: 'fetch /comments', start: 300, end: 700, kind: 'net' },
      { label: 'всё на экране', start: 700, end: 750, kind: 'render' },
    ],
    note: 'Запросы параллельно — но страница ждёт самый медленный. Быстрые данные не показываются раньше.',
  },
  {
    title: 'Render-as-you-fetch (loader + Suspense)',
    bars: [
      { label: 'loader маршрута: все fetch сразу', start: 0, end: 20, kind: 'js' },
      { label: 'fetch /user', start: 20, end: 420, kind: 'net' },
      { label: 'fetch /posts', start: 20, end: 420, kind: 'net' },
      { label: 'JS бандл (параллельно с данными)', start: 0, end: 300, kind: 'js' },
      { label: '<Profile> из Suspense', start: 420, end: 450, kind: 'render' },
      { label: 'fetch /comments (медленный)', start: 20, end: 900, kind: 'net' },
      { label: '<Comments> — своя граница Suspense', start: 900, end: 930, kind: 'render' },
    ],
    note: 'Запросы стартуют при навигации — до рендера и даже параллельно с загрузкой JS. Каждая граница Suspense показывает свой кусок, как только он готов: медленные комментарии не задерживают профиль.',
  },
];

const SPAN = 1600;

/** Водопад загрузки: когда стартуют запросы при разных архитектурах. */
export function LoadWaterfall() {
  const [mode, setMode] = useState(0);
  const m = MODES[mode];
  const pct = (ms: number) => `${(ms / SPAN) * 100}%`;
  const total = Math.max(...m.bars.map((b) => b.end));
  return (
    <figure className="viz load-waterfall">
      <figcaption className="viz-title">Когда стартуют запросы</figcaption>
      <div className="viz-controls lw-tabs">
        {MODES.map((x, i) => (
          <button key={x.title} className={`chip ${i === mode ? 'active' : ''}`} onClick={() => setMode(i)}>
            {x.title}
          </button>
        ))}
      </div>
      <div className="lw-rows">
        {m.bars.map((b) => (
          <div key={b.label} className="lw-row">
            <span className="lw-label">{b.label}</span>
            <span className="lw-track">
              <span className={`lw-bar lw-${b.kind}`} style={{ left: pct(b.start), width: pct(Math.max(b.end - b.start, 15)) }} />
            </span>
          </div>
        ))}
        <div className="lw-row">
          <span className="lw-label muted">мс</span>
          <span className="lw-track lw-axis">
            {[0, 400, 800, 1200, 1600].map((t) => (
              <span key={t} style={{ left: pct(t) }}>
                {t}
              </span>
            ))}
          </span>
        </div>
      </div>
      <div className="viz-note">
        <strong>Готово через {total} мс.</strong> {m.note}
      </div>
    </figure>
  );
}
