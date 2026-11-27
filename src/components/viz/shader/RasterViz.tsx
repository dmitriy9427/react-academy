import { useRef, useState } from 'react';
import { coverage, edge, isTopLeft, rasterize, sharedEdge, type EdgeRule, type Fragment, type P } from './raster';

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
type Mode = 'cover' | 'varying' | 'shared';
const MODE_LABEL: Record<Mode, string> = { cover: 'Покрытие', varying: 'Интерполяция varying', shared: 'Общее ребро' };

/**
 * yDown — ось y вниз, ряд 0 сверху (как кадр в модуле 38); тогда покрытие считается по правилу верхнего левого
 * ребра, а площадь > 0 означает обход по часовой. modes — какие вкладки показать (по умолчанию как в 42/01).
 */
export function RasterViz({ title, yDown = false, modes = ['cover', 'varying'] }: { title?: string; yDown?: boolean; modes?: Mode[] }) {
  const [tri, setTri] = useState<[P, P, P]>([
    [1.4, 1.2],
    [14.6, 3.1],
    [5.2, 9.1],
  ]);
  const [mode, setMode] = useState<Mode>(modes[0]);
  const [hoverXY, setHover] = useState<[number, number] | null>(null);
  const drag = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const { area, fragments: raw } = rasterize(tri, W, H);
  // в модуле 38 (y вниз) центр на ребре решает правило верхнего левого ребра, в 42 — «≥ 0»
  const cov = yDown ? coverage(tri, W, H, 'topleft') : null;
  const fragments = cov ? raw.map((f, i) => ({ ...f, inside: cov[i] === 1 })) : raw;
  const count = fragments.filter((f) => f.inside).length;
  const hover: Fragment | null = hoverXY ? fragments[hoverXY[1] * W + hoverXY[0]] : null;
  const sx = (x: number) => x * CELL;
  const sy = (y: number) => (yDown ? y : H - y) * CELL;
  /** Верх клетки ряда y на экране. */
  const top = (y: number) => (yDown ? sy(y) : sy(y + 1));

  const toGrid = (e: React.PointerEvent): P => {
    const r = svgRef.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const fy = ((e.clientY - r.top) / r.height) * H;
    const y = yDown ? fy : H - fy;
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
    setTri((t) => t.map((v, j) => (j === i ? [Math.min(W, Math.max(0, v[0] + dx)), Math.min(H, Math.max(0, v[1] + (yDown ? -dy : dy)))] : v)) as [P, P, P]);
  const tabs = (
    <div className="mp-tabs" role="tablist">
      {modes.map((id) => (
        <button key={id} role="tab" aria-selected={mode === id} className={`btn btn-ghost ${mode === id ? 'active' : ''}`} onClick={() => setMode(id)}>
          {MODE_LABEL[id]}
        </button>
      ))}
    </div>
  );

  if (mode === 'shared')
    return (
      <figure className="viz sh-raster">
        <figcaption className="viz-title">{title ?? 'Растеризация: какие пиксели станут фрагментами'}</figcaption>
        {modes.length > 1 && tabs}
        <SharedEdgeView />
      </figure>
    );

  return (
    <figure className="viz sh-raster">
      <figcaption className="viz-title">{title ?? 'Растеризация: какие пиксели станут фрагментами'}</figcaption>
      {modes.length > 1 && tabs}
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
              y={top(f.y)}
              width={CELL}
              height={CELL}
              className={`sh-px ${f.inside ? 'sh-px-in' : ''}`}
              style={f.inside && mode === 'varying' ? { fill: rgb(colorOf(f)) } : undefined}
            />
          ))}
          {fragments.map((f) => (
            <circle key={`c${f.x},${f.y}`} cx={sx(f.c[0])} cy={sy(f.c[1])} r={2} className={f.inside ? 'sh-center-in' : 'sh-center'} />
          ))}
          {hover && <rect x={sx(hover.x)} y={top(hover.y)} width={CELL} height={CELL} className="sh-px-hover" />}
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
          Площадь ×2 = <code>{f2(area)}</code> ({area >= 0 !== yDown ? 'против часовой' : 'по часовой'}) · фрагментов: <b>{count}</b> из {W * H} —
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
              <>
                {hover.w.some((v) => v < 0) ? 'есть отрицательное' : 'центр на ребре, а ребро не верхнее и не левое'} — <b>снаружи</b>,
                шейдер для него не запускается
              </>
            )}
          </div>
        ) : (
          <div className="viz-note">Тяни вершины мышью (или Tab и стрелки), наводи курсор на клетки — увидишь расчёт для пикселя.</div>
        )}
      </div>
    </figure>
  );
}

const RULES: [EdgeRule, string, string][] = [
  ['ge', 'w ≥ 0 — брать', 'Центр на ребре берут оба треугольника: пиксели общего ребра рисуются дважды (красные).'],
  ['gt', 'w > 0 — не брать', 'Центр на ребре не берёт никто: на общем ребре дырки (пунктир), фон просвечивает.'],
  ['topleft', 'Правило верхнего левого', 'Центр на ребре берёт тот, для кого ребро верхнее или левое (сплошная линия). Своё ребро у общего — ровно у одного.'],
];

/** Рёбра треугольника после приведения к площади > 0 и флаг «верхнее или левое» (y вниз). */
function edgesOf(t: [P, P, P]): { u: P; v: P; own: boolean }[] {
  let [a, b, c] = t;
  if (edge(a, b, c) < 0) [b, c] = [c, b];
  return (
    [
      [b, c],
      [c, a],
      [a, b],
    ] as [P, P][]
  ).map(([u, v]) => ({ u, v, own: isTopLeft(u, v) }));
}

/**
 * Два треугольника ABC и ACD с общим ребром AC, ось y вниз. Вершины прилипают к сетке в полпикселя — так рёбра
 * проходят через центры пикселей, и видно, что делает правило, когда w = 0 ровно.
 */
function SharedEdgeView() {
  const [q, setQ] = useState<[P, P, P, P]>([
    [1.5, 1.5],
    [13.5, 1.5],
    [13.5, 7.5],
    [1.5, 7.5],
  ]);
  const [rule, setRule] = useState<EdgeRule>('ge');
  const [hoverXY, setHover] = useState<[number, number] | null>(null);
  const drag = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const s = (v: number) => v * CELL;
  const snap = (v: number, max: number) => Math.min(max, Math.max(0, Math.round(v * 2) / 2));

  const res = sharedEdge(q, W, H, rule);
  const tris: [P, P, P][] = [
    [q[0], q[1], q[2]],
    [q[0], q[2], q[3]],
  ];
  const n1 = res.cells.filter((c) => c.by & 1).length;
  const n2 = res.cells.filter((c) => c.by & 2).length;

  const onMove = (e: React.PointerEvent) => {
    const r = svgRef.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    if (drag.current !== null) {
      const i = drag.current;
      setQ((t) => t.map((v, j) => (j === i ? [snap(x, W), snap(y, H)] : v)) as [P, P, P, P]);
    }
    setHover([Math.min(W - 1, Math.max(0, Math.floor(x))), Math.min(H - 1, Math.max(0, Math.floor(y)))]);
  };
  const nudge = (i: number, dx: number, dy: number) =>
    setQ((t) => t.map((v, j) => (j === i ? [snap(v[0] + dx, W), snap(v[1] + dy, H)] : v)) as [P, P, P, P]);

  const hover = hoverXY ? res.cells[hoverXY[1] * W + hoverXY[0]] : null;
  const hp: P | null = hover ? [hover.x + 0.5, hover.y + 0.5] : null;
  const verdict = (k: number) => {
    const es = edgesOf(tris[k]);
    if (edge(...tris[k]) === 0) return <>вырожден — не рисует ничего</>;
    const ws = es.map((e) => edge(e.u, e.v, hp!));
    return (
      <>
        <code>w = ({ws.map((v) => (Number.isInteger(v) ? v : f2(v))).join(', ')})</code>
        {ws.some((v) => v === 0) && (
          <>
            {' '}
            · на ребре с w = 0 — {es.filter((_, j) => ws[j] === 0).map((e) => (e.own ? 'своё' : 'чужое')).join(' и ')}
          </>
        )}{' '}
        → {hover!.by & (k + 1) ? <b>берёт</b> : 'не берёт'}
      </>
    );
  };

  return (
    <>
      <div className="mp-tabs sh-rule-tabs" role="tablist" aria-label="Что делать с центром ровно на ребре">
        {RULES.map(([id, label]) => (
          <button key={id} role="tab" aria-selected={rule === id} className={`btn btn-ghost ${rule === id ? 'active' : ''}`} onClick={() => setRule(id)}>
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
          aria-label={`Два треугольника с общим ребром: двойных пикселей ${res.doubles}, дырок ${res.holes}`}
        >
          {res.cells.map((c) => (
            <rect
              key={`${c.x},${c.y}`}
              x={s(c.x)}
              y={s(c.y)}
              width={CELL}
              height={CELL}
              className={`sh-px ${['', 'sh-px-t1', 'sh-px-t2', 'sh-px-double'][c.by]} ${c.hole ? 'sh-px-hole' : ''}`}
            />
          ))}
          {res.cells.map((c) => (
            <circle key={`c${c.x},${c.y}`} cx={s(c.x + 0.5)} cy={s(c.y + 0.5)} r={2} className={c.by ? 'sh-center-in' : 'sh-center'} />
          ))}
          {hover && <rect x={s(hover.x)} y={s(hover.y)} width={CELL} height={CELL} className="sh-px-hover" />}
          {/* сначала чужие рёбра пунктиром, потом свои сплошными — на общем ребре видно, чьё оно */}
          {[false, true].map((own) =>
            tris.map((t, k) =>
              edgesOf(t)
                .filter((e) => e.own === own)
                .map((e, j) => (
                  <line
                    key={`${own}${k}${j}`}
                    x1={s(e.u[0])}
                    y1={s(e.u[1])}
                    x2={s(e.v[0])}
                    y2={s(e.v[1])}
                    className={`sh-edge sh-edge-t${k + 1} ${rule === 'topleft' ? (own ? 'sh-edge-own' : 'sh-edge-other') : ''}`}
                  />
                )),
            ),
          )}
          {q.map((p, i) => (
            <g key={i}>
              <circle
                cx={s(p[0])}
                cy={s(p[1])}
                r={9}
                className="sh-vertex sh-vertex-q"
                tabIndex={0}
                role="slider"
                aria-label={`Вершина ${'ABCD'[i]}: (${p[0]}, ${p[1]}). Стрелки двигают на полпикселя`}
                aria-valuenow={p[0]}
                onPointerDown={(e) => {
                  drag.current = i;
                  (e.target as Element).setPointerCapture?.(e.pointerId);
                }}
                onKeyDown={(e) => {
                  const k: Record<string, [number, number]> = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] };
                  if (k[e.key]) {
                    e.preventDefault();
                    nudge(i, ...k[e.key]);
                  }
                }}
              />
              <text x={s(p[0])} y={s(p[1]) + 4} textAnchor="middle" className="sh-vertex-label">
                {'ABCD'[i]}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <div className="sh-raster-info">
        <div>
          <span className="sh-chip sh-chip-t1" /> ABC: <b>{n1}</b> · <span className="sh-chip sh-chip-t2" /> ACD: <b>{n2}</b> ·{' '}
          <span className="sh-chip sh-chip-double" /> двойных: <b className={res.doubles ? 'sh-bad' : ''}>{res.doubles}</b> · дырок:{' '}
          <b className={res.holes ? 'sh-bad' : ''}>{res.holes}</b>
        </div>
        <div className="viz-note">{RULES.find((r) => r[0] === rule)![2]}</div>
        {hover && hp ? (
          <div>
            Пиксель ({hover.x}, {hover.y}), центр <code>({hp[0]}, {hp[1]})</code>:
            <br />
            ABC: {verdict(0)}
            <br />
            ACD: {verdict(1)}
          </div>
        ) : (
          <div className="viz-note">
            Тяни вершины (они прилипают к сетке в полпикселя, Tab и стрелки — тоже) и наводи курсор на клетки на диагонали AC.
          </div>
        )}
      </div>
    </>
  );
}
