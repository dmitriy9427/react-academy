import { useMemo, useRef, useState } from 'react';

const VIEWPORT = 240;
const FIXED_H = 32;

const heightOf = (i: number) => 24 + ((i * 37) % 5) * 12;

/** Префиксные суммы: offsets[i] — верх строки i, offsets[n] — полная высота. */
function buildOffsets(count: number, variable: boolean) {
  const offsets = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) offsets[i + 1] = offsets[i] + (variable ? heightOf(i) : FIXED_H);
  return offsets;
}

/** Последний индекс i, у которого offsets[i] <= y. Возвращает индекс и число шагов поиска. */
function findIndex(offsets: Float64Array, count: number, y: number) {
  let lo = 0;
  let hi = count - 1;
  let steps = 0;
  while (lo < hi) {
    steps++;
    const mid = (lo + hi + 1) >> 1;
    if (offsets[mid] <= y) lo = mid;
    else hi = mid - 1;
  }
  return { index: lo, steps };
}

const COUNTS = [1000, 10_000, 100_000];

/** Живое окно виртуального списка: что реально лежит в DOM при прокрутке. */
export function VirtualListViz() {
  const [count, setCount] = useState(10_000);
  const [overscan, setOverscan] = useState(3);
  const [variable, setVariable] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  const viewport = useRef<HTMLDivElement>(null);
  const resetScroll = () => {
    if (viewport.current) viewport.current.scrollTop = 0;
    setScrollTop(0);
  };

  const offsets = useMemo(() => buildOffsets(count, variable), [count, variable]);
  const total = offsets[count];

  let first: number;
  let last: number;
  let steps = 0;
  if (variable) {
    const a = findIndex(offsets, count, scrollTop);
    const b = findIndex(offsets, count, scrollTop + VIEWPORT - 1);
    first = a.index;
    last = b.index;
    steps = a.steps + b.steps;
  } else {
    first = Math.min(count - 1, Math.floor(scrollTop / FIXED_H));
    last = Math.min(count - 1, Math.floor((scrollTop + VIEWPORT - 1) / FIXED_H));
  }
  const start = Math.max(0, first - overscan);
  const end = Math.min(count, last + 1 + overscan);
  const rendered = end - start;

  const rows = [];
  for (let i = start; i < end; i++) {
    const top = offsets[i];
    const h = offsets[i + 1] - top;
    const zone = i < first || i > last ? 'over' : 'vis';
    rows.push(
      <div key={i} className={`vl-row ${zone}`} style={{ top, height: h }}>
        <span className="vl-idx">#{i}</span>
        <span className="vl-meta">
          top={Math.round(top)} h={h}
          {zone === 'over' ? ' · overscan' : ''}
        </span>
      </div>,
    );
  }

  // мини-карта: окно и overscan на фоне всего списка
  const pct = (y: number) => `${(y / total) * 100}%`;
  const mapMin = 1.5;

  return (
    <figure className="viz vl">
      <figcaption className="viz-title">Виртуальный список: в DOM только окно</figcaption>
      <div className="viz-controls vl-controls">
        {COUNTS.map((c) => (
          <button
            key={c}
            className={`chip ${count === c ? 'active' : ''}`}
            onClick={() => {
              setCount(c);
              resetScroll();
            }}
          >
            {c.toLocaleString('ru-RU')} строк
          </button>
        ))}
        <label className="cm-check">
          <input type="checkbox" checked={variable} onChange={(e) => {
              setVariable(e.target.checked);
              resetScroll();
            }} /> разная высота
        </label>
        <label className="vl-range">
          overscan: <b>{overscan}</b>
          <input type="range" min={0} max={10} value={overscan} onChange={(e) => setOverscan(Number(e.target.value))} />
        </label>
      </div>

      <div className="vl-grid">
        <div
          ref={viewport}
          className="vl-viewport"
          style={{ height: VIEWPORT }}
          onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          tabIndex={0}
          aria-label="Прокручиваемый список"
        >
          <div className="vl-spacer" style={{ height: total }}>
            {rows}
          </div>
        </div>

        <div className="vl-side">
          <div className="vl-map" aria-hidden>
            <div className="vl-map-over" style={{ top: pct(offsets[start]), height: `max(${mapMin}%, ${pct(offsets[end] - offsets[start])})` }} />
            <div className="vl-map-vis" style={{ top: pct(scrollTop), height: `max(${mapMin}%, ${pct(VIEWPORT)})` }} />
          </div>
          <dl className="vl-stats">
            <dt>scrollTop</dt>
            <dd>{Math.round(scrollTop)}</dd>
            <dt>видимые</dt>
            <dd>
              {first}…{last}
            </dd>
            <dt>start / end</dt>
            <dd>
              {start} / {end}
            </dd>
            <dt>translate</dt>
            <dd>{Math.round(offsets[start])}px</dd>
            <dt>высота спейсера</dt>
            <dd>{Math.round(total).toLocaleString('ru-RU')}px</dd>
            <dt>узлов в DOM</dt>
            <dd className="vl-dom">
              {rendered} из {count.toLocaleString('ru-RU')}
            </dd>
          </dl>
        </div>
      </div>

      <pre className="vl-formula">
        {variable
          ? `first = последний i, где offsets[i] <= scrollTop       (бинарный поиск)
last  = последний i, где offsets[i] <= scrollTop + ${VIEWPORT} - 1
шагов поиска: ${steps} (линейный проход сделал бы до ${first + last})`
          : `first = floor(${Math.round(scrollTop)} / ${FIXED_H}) = ${first}
last  = floor((${Math.round(scrollTop)} + ${VIEWPORT} - 1) / ${FIXED_H}) = ${last}`}
        {`
start = max(0, first - ${overscan}) = ${start}
end   = min(${count}, last + 1 + ${overscan}) = ${end}`}
      </pre>
      <div className="viz-note">
        Прокрути список. Строки рождаются и умирают на границах окна, а число узлов в DOM не зависит от длины списка.
        Синие — видимые, жёлтые — overscan: запас, чтобы при быстрой прокрутке не мелькала пустота. Спейсер нужной высоты
        держит настоящий скроллбар.
      </div>
    </figure>
  );
}
