import { useState } from 'react';
import { ENTRIES, PRESETS, meet, progressOf, type Layout } from './offset';

// offset у useScroll: каждая запись — встреча точки цели с точкой окна. Окно 400, цель 200 на отметке 1000,
// содержимое 2000. Числа считает offset.ts, сверенный с настоящим scroll() Motion 14.10.1 (offset.test.ts).
const LAYOUT: Layout = { targetTop: 1000, targetHeight: 200, viewport: 400 };
const PAGE = 2000;
const MAX = PAGE - LAYOUT.viewport;
const MAP = 0.12; // масштаб карты страницы
const SCREEN = 0.6; // масштаб экрана
const COLORS = ['var(--ok)', 'var(--violet)', 'var(--fail)'];
const pct = (y: number) => `${(y / MAX) * 100}%`;

export function OffsetViz() {
  const [offsets, setOffsets] = useState<string[]>(PRESETS[0].offsets);
  const [scroll, setScroll] = useState(750);

  const meetings = offsets.map((e) => meet(e, LAYOUT));
  const points = meetings.map((m) => m.scroll);
  const progress = progressOf(points, scroll);
  const reverse = points[0] > points[points.length - 1];
  const n = offsets.length - 1;
  const color = (i: number) => COLORS[i === 0 ? 0 : i === n ? 2 : 1];

  const setEntry = (i: number, value: string) => setOffsets((o) => o.map((e, k) => (k === i ? value : e)));
  const toggleMiddle = () =>
    setOffsets((o) => (o.length === 3 ? [o[0], o[2]] : [o[0], 'center center', o[1]]));
  const clampScroll = (y: number) => setScroll(Math.round(Math.min(MAX, Math.max(0, y))));
  const mapPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    clampScroll((e.clientY - box.top) / MAP - LAYOUT.viewport / 2);
  };

  // График прогресса: ломаная по краям шкалы и по точкам — между ними прогресс линейный.
  const xs = [0, ...points.filter((p) => p > 0 && p < MAX), MAX].sort((a, b) => a - b);
  const graph = xs
    .flatMap((x) => {
      const before = progressOf(points, x - 1e-6);
      const at = progressOf(points, x);
      return before === at ? [[x, at]] : [[x, before], [x, at]];
    })
    .map(([x, p]) => `${(x / MAX) * 100},${(1 - p) * 100}`)
    .join(' ');

  const targetOnScreen = LAYOUT.targetTop - scroll;
  const code = `useScroll({ target: card, offset: [${offsets.map((o) => `'${o}'`).join(', ')}] })`;

  return (
    <figure className="viz ov">
      <figcaption className="viz-title">offset: где встречаются точка цели и точка окна</figcaption>

      <div className="ov-presets" role="group" aria-label="Готовые записи">
        {PRESETS.map((p) => (
          <button
            key={p.name}
            className={`btn btn-ghost ${p.offsets.join() === offsets.join() ? 'active' : ''}`}
            onClick={() => setOffsets(p.offsets)}
          >
            {p.name}
          </button>
        ))}
      </div>
      <div className="st-controls">
        {offsets.map((o, i) => (
          <label key={i}>
            <span style={{ color: color(i) }}>точка {i + 1} · прогресс {+(i / n).toFixed(2)}</span>
            <select value={o} onChange={(e) => setEntry(i, e.target.value)} aria-label={`Запись ${i + 1}`}>
              {ENTRIES.map((x) => (
                <option key={x} value={x}>
                  {x}
                </option>
              ))}
            </select>
          </label>
        ))}
        <button className="btn btn-ghost" onClick={toggleMiddle}>
          {offsets.length === 3 ? 'убрать среднюю точку' : '+ средняя точка'}
        </button>
      </div>
      <pre className="vv-code">{code}</pre>

      <div className="ov-body">
        <div>
          <div className="st-col-title">Страница</div>
          <div
            className="st-map"
            style={{ height: PAGE * MAP }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              mapPointer(e);
            }}
            onPointerMove={(e) => {
              if (e.buttons) mapPointer(e);
            }}
          >
            <div className="st-map-trigger" style={{ top: LAYOUT.targetTop * MAP, height: LAYOUT.targetHeight * MAP }} />
            <div className="st-map-view" style={{ top: scroll * MAP, height: LAYOUT.viewport * MAP }} />
          </div>
        </div>

        <div>
          <div className="st-col-title">Окно (400 px)</div>
          <div className="st-screen ov-screen" style={{ height: LAYOUT.viewport * SCREEN }}>
            <div className="st-box" style={{ top: targetOnScreen * SCREEN, height: LAYOUT.targetHeight * SCREEN }}>
              <span className="st-box-bar" style={{ width: `${progress * 100}%` }} />
              <span className="st-box-label ov-label">card {progress.toFixed(2)}</span>
            </div>
            {meetings.map((m, i) => {
              const met = Math.abs(scroll - m.scroll) < 4;
              const [tp, wp] = offsets[i].split(' ');
              return (
                <div key={i}>
                  <i className={`ov-win ${met ? 'ov-met' : ''} ${m.window * SCREEN < 14 ? 'ov-below' : ''}`} style={{ top: m.window * SCREEN, borderColor: color(i) }}>
                    <b style={{ color: color(i) }}>окно {wp}</b>
                  </i>
                  <i className={`ov-tgt ${met ? 'ov-met' : ''}`} style={{ top: (targetOnScreen + m.target) * SCREEN, background: color(i) }}>
                    <b style={{ color: color(i) }}>{tp}</b>
                  </i>
                </div>
              );
            })}
          </div>
        </div>

        <div className="st-info ov-info">
          <div className="st-col-title">Что насчитал Motion</div>
          <ol className="ov-points">
            {offsets.map((o, i) => {
              const m = meetings[i];
              return (
                <li key={i} style={{ borderColor: color(i) }} className={Math.abs(scroll - m.scroll) < 4 ? 'ov-met' : ''}>
                  <code>'{o}'</code> → 1000 + {m.target} − {m.window} = <b>{m.scroll}</b> → прогресс {+(i / n).toFixed(2)}
                </li>
              );
            })}
          </ol>
          <dl>
            <dt>scrollY</dt>
            <dd>{scroll} px</dd>
            <dt>progress</dt>
            <dd>{progress.toFixed(2)}</dd>
            <dt>ход</dt>
            <dd>{reverse ? 'обратный: шкала перевёрнута' : 'прямой'}</dd>
          </dl>
        </div>
      </div>

      <div className="st-ruler-title">Прогресс от прокрутки: ломаная — что отдаст scrollYProgress</div>
      <div className="ov-graph">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polyline points={graph} />
        </svg>
        {meetings.map((m, i) =>
          m.scroll >= 0 && m.scroll <= MAX ? (
            <span key={i} className="ov-mark" style={{ left: pct(m.scroll), borderColor: color(i) }}>
              <b style={{ color: color(i) }}>{m.scroll}</b>
            </span>
          ) : null,
        )}
        <span className="ov-dot" style={{ left: pct(scroll), top: `${(1 - progress) * 100}%` }} />
        <span className="ov-y ov-y1">1</span>
        <span className="ov-y ov-y0">0</span>
      </div>
      <div className="st-track ov-track">
        <input
          type="range"
          min={0}
          max={MAX}
          step={1}
          value={scroll}
          aria-label="Прокрутка страницы"
          onChange={(e) => clampScroll(Number(e.target.value))}
        />
      </div>
      <div className="st-presets">
        {meetings.map((m, i) => (
          <button key={i} className="btn btn-ghost" onClick={() => clampScroll(m.scroll)}>
            к точке {i + 1} ({m.scroll})
          </button>
        ))}
      </div>

      <div className="viz-note">
        {reverse ? (
          <>
            Первая встреча ({points[0]} px) случается <b>позже</b> последней ({points[n]} px). Motion не ругается, а
            переворачивает шкалу: до {points[n]} px прогресс 1, к {points[0]} px падает до 0. Так ведёт себя запись по
            умолчанию <code>['start start', 'end end']</code> для цели ниже окна и короче него: низ цели доходит до низа окна
            (800) раньше, чем верх цели до верха окна (1000).
          </>
        ) : (
          <>
            Прогресс 0 до первой встречи ({points[0]} px), 1 после последней ({points[n]} px), между ними — линейно.
            {n === 2 &&
              ` Средняя точка всегда получает 0.5, хотя участки ${points[1] - points[0]} и ${points[2] - points[1]} px разные: поэтому ломаная гнётся.`}
          </>
        )}{' '}
        Тяните страницу слева или ползунок: когда линия окна и метка на цели одного цвета совпадают, это и есть встреча.
      </div>
    </figure>
  );
}
