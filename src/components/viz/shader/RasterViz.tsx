import { useRef, useState } from 'react';
import { rasterize, type Fragment, type P } from './raster';

const W = 16;
const H = 10;
const CELL = 26;
const COLORS: [number, number, number][] = [
  [1, 0.25, 0.2],
  [0.2, 0.85, 0.35],
  [0.25, 0.45, 1],
];
const NAMES = ['A', 'B', 'C'];
const rgb = (c: number[]) => `rgb(${c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255)).join(' ')})`;
const f2 = (n: number) => n.toFixed(2);

/**
 * Растеризация: три вершины тянутся мышью, сетка — пиксели экрана (y вверх, как gl_FragCoord).
 * Пиксель становится фрагментом, только если его центр внутри треугольника; цвет вершин смешивается по
 * барицентрическим весам — так «размазывается» любой varying (out вершинного → in фрагментного).
 */
export function RasterViz({ title }: { title?: string }) {
  const [tri, setTri] = useState<[P, P, P]>([
    [1.4, 1.2],
    [14.6, 3.1],
    [5.2, 9.1],
  ]);
  const [mode, setMode] = useState<'cover' | 'varying'>('cover');
  const [hoverXY, setHover] = useState<[number, number] | null>(null);
  const drag = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const { area, fragments } = rasterize(tri, W, H);
  const count = fragments.filter((f) => f.inside).length;
  const hover: Fragment | null = hoverXY ? fragments[hoverXY[1] * W + hoverXY[0]] : null;
  const sx = (x: number) => x * CELL;
  const sy = (y: number) => (H - y) * CELL;

  const toGrid = (e: React.PointerEvent): P => {
    const r = svgRef.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = H - ((e.clientY - r.top) / r.height) * H;
    return [Math.min(W, Math.max(0, x)), Math.min(H, Math.max(0, y))];
  };

  const onMove = (e: React.PointerEvent) => {
    const p = toGrid(e);
    if (drag.current !== null) {
      const i = drag.current;
      setTri((t) => t.map((v, j) => (j === i ? p : v)) as [P, P, P]);
    }
    const x = Math.min(W - 1, Math.floor(p[0]));
    const y = Math.min(H - 1, Math.floor(p[1]));
    setHover([x, y]);
  };

  const colorOf = (f: Fragment) => COLORS[0].map((_, k) => f.l[0] * COLORS[0][k] + f.l[1] * COLORS[1][k] + f.l[2] * COLORS[2][k]);
  const nudge = (i: number, dx: number, dy: number) =>
    setTri((t) => t.map((v, j) => (j === i ? [Math.min(W, Math.max(0, v[0] + dx)), Math.min(H, Math.max(0, v[1] + dy))] : v)) as [P, P, P]);

  return (
    <figure className="viz sh-raster">
      <figcaption className="viz-title">{title ?? 'Растеризация: какие пиксели станут фрагментами'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {(
          [
            ['cover', 'Покрытие'],
            ['varying', 'Интерполяция varying'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={mode === id} className={`btn btn-ghost ${mode === id ? 'active' : ''}`} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>
      <div className="viz-scroll">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W * CELL} ${H * CELL}`}
          className="sh-raster-svg"
          onPointerMove={onMove}
          onPointerUp={() => (drag.current = null)}
          onPointerLeave={() => {
            drag.current = null;
            setHover(null);
          }}
          role="img"
          aria-label={`Треугольник покрывает ${count} пикселей из ${W * H}`}
        >
          {fragments.map((f) => (
            <rect
              key={`${f.x},${f.y}`}
              x={sx(f.x)}
              y={sy(f.y + 1)}
              width={CELL}
              height={CELL}
              className={`sh-px ${f.inside ? 'sh-px-in' : ''}`}
              style={f.inside && mode === 'varying' ? { fill: rgb(colorOf(f)) } : undefined}
            />
          ))}
          {fragments.map((f) => (
            <circle key={`c${f.x},${f.y}`} cx={sx(f.c[0])} cy={sy(f.c[1])} r={2} className={f.inside ? 'sh-center-in' : 'sh-center'} />
          ))}
          {hover && <rect x={sx(hover.x)} y={sy(hover.y + 1)} width={CELL} height={CELL} className="sh-px-hover" />}
          <polygon points={tri.map((p) => `${sx(p[0])},${sy(p[1])}`).join(' ')} className="sh-tri" />
          {tri.map((p, i) => (
            <g key={i}>
              <circle
                cx={sx(p[0])}
                cy={sy(p[1])}
                r={9}
                className="sh-vertex"
                style={{ fill: rgb(COLORS[i]) }}
                tabIndex={0}
                role="slider"
                aria-label={`Вершина ${NAMES[i]}: (${f2(p[0])}, ${f2(p[1])}). Стрелки двигают`}
                aria-valuenow={p[0]}
                onPointerDown={(e) => {
                  drag.current = i;
                  (e.target as Element).setPointerCapture?.(e.pointerId);
                }}
                onKeyDown={(e) => {
                  const d = e.shiftKey ? 1 : 0.25;
                  const k: Record<string, [number, number]> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] };
                  if (k[e.key]) {
                    e.preventDefault();
                    nudge(i, ...k[e.key]);
                  }
                }}
              />
              <text x={sx(p[0])} y={sy(p[1]) + 4} textAnchor="middle" className="sh-vertex-label">
                {NAMES[i]}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="sh-raster-info">
        <div>
          Площадь ×2 = <code>{f2(area)}</code> ({area >= 0 ? 'против часовой' : 'по часовой'}) · фрагментов: <b>{count}</b> из {W * H} —
          столько раз выполнится фрагментный шейдер
        </div>
        {hover ? (
          <div>
            Пиксель ({hover.x}, {hover.y}), центр <code>({f2(hover.c[0])}, {f2(hover.c[1])})</code>: рёбра{' '}
            <code>w = ({hover.w.map(f2).join(', ')})</code> →{' '}
            {hover.inside ? (
              <>
                все ≥ 0, <b>внутри</b>; веса <code>λ = w / площадь = ({hover.l.map(f2).join(', ')})</code>
                {mode === 'varying' && (
                  <>
                    {' '}
                    → цвет <span className="sh-chip" style={{ background: rgb(colorOf(hover)) }} />{' '}
                    <code>({colorOf(hover).map(f2).join(', ')})</code>
                  </>
                )}
              </>
            ) : (
              <>есть отрицательное — <b>снаружи</b>, шейдер для него не запускается</>
            )}
          </div>
        ) : (
          <div className="viz-note">Тяни вершины мышью (или Tab и стрелки), наводи курсор на клетки — увидишь расчёт для пикселя.</div>
        )}
      </div>
    </figure>
  );
}
