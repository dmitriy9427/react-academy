import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { GRID_H, GRID_W, SHAPES, lineCoverage, partialCount, rayCrossings, toD, type Pt } from './pixels';

const PRESETS: { title: string; a: Pt; b: Pt; lw: number }[] = [
  { title: 'x = 8, толщина 1', a: [8, 1], b: [8, 9], lw: 1 },
  { title: 'x = 8,5, толщина 1', a: [8.5, 1], b: [8.5, 9], lw: 1 },
  { title: 'x = 8, толщина 2', a: [8, 1], b: [8, 9], lw: 2 },
  { title: 'наклонная', a: [2, 2], b: [14, 7], lw: 1 },
];

const fmt = (n: number) => String(Math.round(n * 100) / 100).replace('.', ',');

/** Координаты указателя в единицах сетки (пиксели холста). */
function toGrid(svg: SVGSVGElement, e: { clientX: number; clientY: number }): Pt {
  const r = svg.getBoundingClientRect();
  return [((e.clientX - r.left) / r.width) * GRID_W, ((e.clientY - r.top) / r.height) * GRID_H];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function Grid() {
  return (
    <g aria-hidden="true">
      {Array.from({ length: GRID_W + 1 }, (_, x) => (
        <line key={`v${x}`} className="cv-grid" x1={x} y1={0} x2={x} y2={GRID_H} />
      ))}
      {Array.from({ length: GRID_H + 1 }, (_, y) => (
        <line key={`h${y}`} className="cv-grid" x1={0} y1={y} x2={GRID_W} y2={y} />
      ))}
      {Array.from({ length: GRID_W + 1 }, (_, x) =>
        x % 2 === 0 ? (
          <text key={`tx${x}`} className="cv-axis" x={x} y={-0.25} textAnchor="middle">
            {x}
          </text>
        ) : null,
      )}
      {Array.from({ length: GRID_H + 1 }, (_, y) =>
        y % 2 === 0 ? (
          <text key={`ty${y}`} className="cv-axis" x={-0.3} y={y + 0.12} textAnchor="end">
            {y}
          </text>
        ) : null,
      )}
    </g>
  );
}

function LineMode() {
  const [a, setA] = useState<Pt>([8, 1]);
  const [b, setB] = useState<Pt>([8, 9]);
  const [lw, setLw] = useState(1);
  const [snap, setSnap] = useState(true);
  const drag = useRef<'a' | 'b' | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const cov = useMemo(() => lineCoverage(a[0], a[1], b[0], b[1], lw), [a, b, lw]);
  const partial = partialCount(cov);
  const full = Array.from(cov).filter((c) => c >= 0.999).length;

  const move = (e: ReactPointerEvent) => {
    if (!drag.current || !svg.current) return;
    let [x, y] = toGrid(svg.current, e);
    if (snap) [x, y] = [Math.round(x * 2) / 2, Math.round(y * 2) / 2];
    const p: Pt = [clamp(x, 0, GRID_W), clamp(y, 0, GRID_H)];
    (drag.current === 'a' ? setA : setB)(p);
  };
  const start = (which: 'a' | 'b') => (e: ReactPointerEvent) => {
    drag.current = which;
    svg.current?.setPointerCapture(e.pointerId);
    e.preventDefault();
  };

  // Прямоугольник идеальной линии: отрезок, раздвинутый на lw / 2 в обе стороны
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const nx = (-(b[1] - a[1]) / len) * (lw / 2);
  const ny = ((b[0] - a[0]) / len) * (lw / 2);
  const outline = [
    [a[0] + nx, a[1] + ny],
    [b[0] + nx, b[1] + ny],
    [b[0] - nx, b[1] - ny],
    [a[0] - nx, a[1] - ny],
  ]
    .map((p) => p.join(' '))
    .join(' ');

  const vertical = a[0] === b[0];
  const half = vertical && (a[0] - lw / 2) % 1 !== 0;

  return (
    <>
      <div className="cv-controls">
        <span className="cv-label">Готовые:</span>
        {PRESETS.map((p) => {
          const on = p.a[0] === a[0] && p.a[1] === a[1] && p.b[0] === b[0] && p.b[1] === b[1] && p.lw === lw;
          return (
            <button
              key={p.title}
              className={`btn btn-ghost ${on ? 'active' : ''}`}
              aria-pressed={on}
              onClick={() => {
                setA(p.a);
                setB(p.b);
                setLw(p.lw);
              }}
            >
              {p.title}
            </button>
          );
        })}
      </div>
      <div className="cv-controls">
        <span className="cv-label">lineWidth:</span>
        {[1, 2, 3].map((v) => (
          <button key={v} className={`btn btn-ghost ${v === lw ? 'active' : ''}`} aria-pressed={v === lw} onClick={() => setLw(v)}>
            {v}
          </button>
        ))}
        <label className="cv-check">
          <input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> шаг 0,5
        </label>
      </div>

      <svg
        ref={svg}
        className="cv-svg"
        viewBox={`-0.9 -0.7 ${GRID_W + 1.3} ${GRID_H + 1.2}`}
        onPointerMove={move}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        role="img"
        aria-label={`Сетка ${GRID_W}×${GRID_H} пикселей, линия от (${fmt(a[0])}, ${fmt(a[1])}) до (${fmt(b[0])}, ${fmt(b[1])}), толщина ${lw}`}
      >
        <g>
          {Array.from(cov, (c, i) => {
            if (c <= 0.001) return null;
            const x = i % GRID_W;
            const y = Math.floor(i / GRID_W);
            return (
              <g key={i}>
                <rect className="cv-px" x={x} y={y} width={1} height={1} style={{ opacity: c }} />
                <text className={`cv-pct ${c > 0.55 ? 'on-dark' : ''}`} x={x + 0.5} y={y + 0.62} textAnchor="middle">
                  {Math.round(c * 100)}
                </text>
              </g>
            );
          })}
        </g>
        <Grid />
        <polygon className="cv-outline" points={outline} />
        <line className="cv-center" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
        {(['a', 'b'] as const).map((k) => {
          const p = k === 'a' ? a : b;
          return <circle key={k} className="cv-handle" cx={p[0]} cy={p[1]} r={0.32} onPointerDown={start(k)} />;
        })}
      </svg>

      <pre className="cv-code">
        <code>{`ctx.lineWidth = ${lw};\nctx.beginPath();\nctx.moveTo(${fmt(a[0]).replace(',', '.')}, ${fmt(a[1]).replace(',', '.')});\nctx.lineTo(${fmt(b[0]).replace(',', '.')}, ${fmt(b[1]).replace(',', '.')});\nctx.stroke();`}</code>
      </pre>
      <div className={`viz-note ${partial ? 'cv-blurry' : 'cv-crisp'}`} aria-live="polite">
        {partial === 0 ? (
          <>
            <b>Чётко:</b> {full} пикселей закрашены целиком, частично — ни одного.
          </>
        ) : (
          <>
            <b>Частично закрашено пикселей: {partial}</b> (целиком — {full}). Пиксель не может быть закрашен «наполовину
            по площади» — он целиком становится полупрозрачным, отсюда серая размытая полоса
            {vertical && half ? `: край линии на x = ${fmt(a[0] - lw / 2)} попадает в середину пикселя` : ''}.
          </>
        )}
      </div>
    </>
  );
}

function FillMode() {
  const [shapeIdx, setShapeIdx] = useState(0);
  const [p, setP] = useState<Pt>([8, 5.3]);
  const drag = useRef(false);
  const shape = SHAPES[shapeIdx];
  const contours = shape.contours as unknown as Pt[][];
  const hits = rayCrossings(contours, p[0], p[1]);
  const w = hits.reduce((s, h) => s + h.sign, 0);
  const d = toD(contours);

  const move = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    // у каждой из двух картинок свои координаты на странице — считаем от той, над которой указатель
    const [x, y] = toGrid(e.currentTarget, e);
    // небольшой сдвиг от целых, чтобы луч не шёл точно по вершине
    setP([clamp(Math.round(x * 4) / 4 + 0.01, 0, GRID_W), clamp(Math.round(y * 4) / 4 + 0.03, 0, GRID_H)]);
  };

  // Стрелки направления обхода — в середине каждого ребра
  const arrows = contours.flatMap((c, ci) =>
    c.map((q, i) => {
      const r = c[(i + 1) % c.length];
      const mx = (q[0] + r[0]) / 2;
      const my = (q[1] + r[1]) / 2;
      const ang = (Math.atan2(r[1] - q[1], r[0] - q[0]) * 180) / Math.PI;
      return <path key={`${ci}-${i}`} className="cv-arrow" d="M-0.28 -0.2 L0.2 0 L-0.28 0.2 Z" transform={`translate(${mx} ${my}) rotate(${ang})`} />;
    }),
  );

  return (
    <>
      <div className="cv-controls">
        {SHAPES.map((s, i) => (
          <button key={s.id} className={`btn btn-ghost ${i === shapeIdx ? 'active' : ''}`} aria-pressed={i === shapeIdx} onClick={() => setShapeIdx(i)}>
            {s.title}
          </button>
        ))}
      </div>
      <div className="cv-rules">
        {(['nonzero', 'evenodd'] as const).map((rule) => {
          const inside = rule === 'nonzero' ? w !== 0 : w % 2 !== 0;
          return (
            <div key={rule} className="cv-rule">
              <div className="cv-rule-head">
                <code>fill('{rule}')</code>
                <span className={inside ? 'cv-in' : 'cv-out'}>
                  {rule === 'nonzero' ? `${w} ${w !== 0 ? '≠ 0' : '= 0'}` : `${w} — ${w % 2 ? 'нечётное' : 'чётное'}`} → {inside ? 'внутри' : 'снаружи'}
                </span>
              </div>
              <svg
                className="cv-svg cv-svg-fill"
                viewBox={`-0.9 -0.7 ${GRID_W + 1.3} ${GRID_H + 1.2}`}
                onPointerMove={move}
                onPointerUp={() => (drag.current = false)}
                onPointerCancel={() => (drag.current = false)}
                role="img"
                aria-label={`${shape.title}, правило ${rule}: точка (${fmt(p[0])}, ${fmt(p[1])}) ${inside ? 'внутри' : 'снаружи'}`}
              >
                <Grid />
                <path className="cv-shape" d={d} fillRule={rule} />
                {arrows}
                <line className="cv-ray" x1={p[0]} y1={p[1]} x2={GRID_W + 0.4} y2={p[1]} />
                {hits.map((h, i) => (
                  <g key={i}>
                    <circle className={h.sign > 0 ? 'cv-hit-plus' : 'cv-hit-minus'} cx={h.x} cy={h.y} r={0.2} />
                    {/* близкие пересечения — подписи через одну снизу, чтобы не наезжали */}
                    <text className="cv-hit-label" x={h.x} y={i > 0 && h.x - hits[i - 1].x < 0.9 && i % 2 ? h.y + 0.75 : h.y - 0.35} textAnchor="middle">
                      {h.sign > 0 ? '+1' : '−1'}
                    </text>
                  </g>
                ))}
                <circle
                  className={`cv-probe ${inside ? 'in' : ''}`}
                  cx={p[0]}
                  cy={p[1]}
                  r={0.34}
                  onPointerDown={(e) => {
                    drag.current = true;
                    e.currentTarget.ownerSVGElement?.setPointerCapture(e.pointerId);
                    e.preventDefault();
                  }}
                />
              </svg>
            </div>
          );
        })}
      </div>
      <pre className="cv-code">
        <code>{`ctx.beginPath();\n${shape.code}\nctx.fill(правило);`}</code>
      </pre>
      <div className="viz-note" aria-live="polite">
        Луч из точки вправо пересёк контур {hits.length} {hits.length === 1 ? 'раз' : hits.length >= 2 && hits.length <= 4 ? 'раза' : 'раз'}
        {hits.length ? `: ${hits.map((h) => (h.sign > 0 ? '+1' : '−1')).join(' ')} = ${w}` : ''}. Ребро, идущее по экрану
        вниз, даёт +1, вверх — −1 (стрелки показывают направление обхода). <b>nonzero</b>: внутри, если сумма не 0.{' '}
        <b>evenodd</b>: внутри, если сумма нечётная.
      </div>
    </>
  );
}

/**
 * 36/01: что холст делает с пикселями. Режим «линия» — сетка 16×10, линию тянешь мышью за концы, в каждом пикселе
 * видно, какую долю его площади она накрывает (= прозрачность пикселя). Режим «правило заливки» — точку тянешь по
 * фигуре, луч вправо считает пересечения с контуром со знаками, и рядом видно nonzero и evenodd.
 */
export function PixelLineViz({ title, mode: initial = 'line' }: { title?: string; mode?: 'line' | 'fill' }) {
  const [mode, setMode] = useState(initial);
  return (
    <figure className="viz cv-viz">
      <figcaption className="viz-title">{title ?? 'Пиксели холста: покрытие линии и правило заливки'}</figcaption>
      <div className="cv-controls" role="group" aria-label="Режим">
        <button className={`btn btn-ghost ${mode === 'line' ? 'active' : ''}`} aria-pressed={mode === 'line'} onClick={() => setMode('line')}>
          Линия и пиксели
        </button>
        <button className={`btn btn-ghost ${mode === 'fill' ? 'active' : ''}`} aria-pressed={mode === 'fill'} onClick={() => setMode('fill')}>
          Правило заливки
        </button>
      </div>
      {mode === 'line' ? <LineMode /> : <FillMode />}
      <div className="viz-note cv-small">
        {mode === 'line'
          ? 'Схема, а не снимок экрана: клетка — один пиксель холста, число — сколько процентов его площади накрыла идеальная линия (пунктир). Столько же процентов непрозрачности получит пиксель. Тяни круглые концы линии. Прямые линии совпадают с Chrome точно, наклонные — с разницей до 12 %: сглаживание в Chrome приближённое.'
          : 'Тяни круглую точку. Слева — заливка по nonzero, справа — по evenodd, точка и луч одни и те же.'}
      </div>
    </figure>
  );
}
