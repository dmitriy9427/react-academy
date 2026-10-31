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

// t = 0 — клик по ссылке; отрицательное время — до клика (наведение)
const MODES: Mode[] = [
  {
    title: 'useEffect в компоненте',
    bars: [
      { label: 'чанк страницы (lazy)', start: 0, end: 300, kind: 'js' },
      { label: 'рендер → useEffect → fetch /project', start: 300, end: 700, kind: 'net' },
      { label: '<Tasks> появился → fetch /tasks', start: 700, end: 1100, kind: 'net' },
      { label: 'страница готова', start: 1100, end: 1150, kind: 'render' },
    ],
    note: 'Тройной водопад: код страницы → данные проекта → данные задач. Каждый следующий запрос ждёт рендера, который ждёт предыдущий запрос.',
  },
  {
    title: 'loader внутри lazy-чанка',
    bars: [
      { label: 'чанк (компонент + loader)', start: 0, end: 300, kind: 'js' },
      { label: 'loader: /project', start: 300, end: 700, kind: 'net' },
      { label: 'loader: /tasks', start: 300, end: 700, kind: 'net' },
      { label: 'страница готова', start: 700, end: 750, kind: 'render' },
    ],
    note: 'Загрузчики всех совпавших маршрутов идут параллельно — водопад данных исчез. Но loader лежит в чанке, и запросы ждут, пока скачается код.',
  },
  {
    title: 'loader отдельно от компонента',
    bars: [
      { label: 'чанк компонента', start: 0, end: 300, kind: 'js' },
      { label: 'loader: /project', start: 0, end: 400, kind: 'net' },
      { label: 'loader: /tasks', start: 0, end: 400, kind: 'net' },
      { label: 'страница готова', start: 400, end: 450, kind: 'render' },
    ],
    note: 'Лёгкий loader в основном бандле (или в отдельном маленьком чанке), тяжёлый компонент — лениво. Код и данные грузятся одновременно. Так делает TanStack Router с `.lazy.tsx` и React Router с `lazy` по свойствам.',
  },
  {
    title: '+ предзагрузка по наведению',
    bars: [
      { label: 'наведение → чанк компонента', start: -350, end: -50, kind: 'js' },
      { label: 'наведение → loader: /project', start: -350, end: 50, kind: 'net' },
      { label: 'наведение → loader: /tasks', start: -350, end: 50, kind: 'net' },
      { label: 'страница готова', start: 50, end: 100, kind: 'render' },
    ],
    note: 'Между наведением и кликом проходит 200–400 мс. Если начать загрузку при наведении (или при попадании ссылки в зону видимости), к клику почти всё готово. Данные кладутся в кэш с коротким сроком жизни — иначе покажем устаревшее.',
  },
];

const FROM = -400;
const SPAN = 1600;

/** Навигация по времени: где стартуют код и данные новой страницы. */
export function NavTimeline() {
  const [mode, setMode] = useState(0);
  const m = MODES[mode];
  const pct = (ms: number) => `${((ms - FROM) / SPAN) * 100}%`;
  const ready = Math.max(...m.bars.map((b) => b.end));
  return (
    <figure className="viz nav-timeline">
      <figcaption className="viz-title">Клик по ссылке: когда грузятся код и данные</figcaption>
      <div className="viz-controls lw-tabs">
        {MODES.map((x, i) => (
          <button key={x.title} className={`chip ${i === mode ? 'active' : ''}`} onClick={() => setMode(i)}>
            {x.title}
          </button>
        ))}
      </div>
      <div className="lw-rows">
        {m.bars.map((b) => (
          <div key={`${mode}-${b.label}`} className="lw-row">
            <span className="lw-label">{b.label}</span>
            <span className="lw-track">
              <span className="nt-click" style={{ left: pct(0) }} />
              <span className={`lw-bar lw-${b.kind}`} style={{ left: pct(b.start), width: `${(Math.max(b.end - b.start, 20) / SPAN) * 100}%` }} />
            </span>
          </div>
        ))}
        <div className="lw-row">
          <span className="lw-label muted">мс от клика</span>
          <span className="lw-track lw-axis">
            {[-400, 0, 400, 800, 1200].map((t) => (
              <span key={t} style={{ left: pct(t) }}>
                {t === 0 ? 'клик' : t}
              </span>
            ))}
          </span>
        </div>
      </div>
      <div className="viz-note">
        <strong>Готово через {ready} мс после клика.</strong> {m.note}
      </div>
    </figure>
  );
}
