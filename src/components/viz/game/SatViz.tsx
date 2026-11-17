import { useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { centroid, dot, EPS, f1, normals, sat, SCENES, worldPoints, type Body, type P } from './sat';

// Урок 43/05: две выпуклые фигуры, которые можно тянуть мышью и поворачивать. Для каждой оси (нормали ребра)
// видно проекции обеих фигур, перекрытие или зазор; разделяющая ось подсвечена, при пересечении — MTV стрелкой.

const W = 480;
const H = 300;

type Which = 'A' | 'B';
const f2 = (v: number) => (Math.abs(v) < 0.005 ? '0' : v.toFixed(2).replace('.', ',').replace('-', '−'));

export function SatViz({ title, scene: scene0 = 'text' }: { title?: string; scene?: string }) {
  const start = SCENES.find((s) => s.id === scene0) ?? SCENES[0];
  const [sceneId, setSceneId] = useState(start.id);
  const [A, setA] = useState<Body>(start.a);
  const [B, setB] = useState<Body>(start.b);
  const [pick, setPick] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<{ who: Which; dx: number; dy: number } | null>(null);

  const pa = useMemo(() => worldPoints(A), [A]);
  const pb = useMemo(() => worldPoints(B), [B]);
  const r = useMemo(() => sat(pa, pb), [pa, pb]);
  const auto = r.separating ?? r.best ?? 0;
  const sel = pick !== null && pick < r.axes.length ? pick : auto;
  const ax = r.axes[sel];

  const loadScene = (id: string) => {
    const s = SCENES.find((x) => x.id === id)!;
    setSceneId(id);
    setA(s.a);
    setB(s.b);
    setPick(null);
  };

  const toSvg = (e: RPointerEvent): P | null => {
    const ctm = svgRef.current?.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    return [p.x, p.y];
  };
  const down = (who: Which) => (e: RPointerEvent) => {
    const p = toSvg(e);
    if (!p) return;
    const body = who === 'A' ? A : B;
    drag.current = { who, dx: body.at[0] - p[0], dy: body.at[1] - p[1] };
    svgRef.current?.setPointerCapture(e.pointerId);
  };
  const move = (e: RPointerEvent) => {
    const d = drag.current;
    const p = toSvg(e);
    if (!d || !p) return;
    const at: P = [Math.round(Math.min(W - 10, Math.max(10, p[0] + d.dx))), Math.round(Math.min(H - 10, Math.max(10, p[1] + d.dy)))];
    (d.who === 'A' ? setA : setB)((b) => ({ ...b, at }));
  };
  const nudge = (who: Which) => (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 10 : 2;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    (who === 'A' ? setA : setB)((b) => ({ ...b, at: [b.at[0] + d[0], b.at[1] + d[1]] }));
  };
  const pushOut = () => {
    if (!r.mtv) return;
    const m = r.mtv;
    setB((b) => ({ ...b, at: [b.at[0] + m[0], b.at[1] + m[1]] }));
  };

  // Ось рисуем прямой через середину между центрами; проекции — отрезки на ней.
  const ca = centroid(pa);
  const cb = centroid(pb);
  const O: P = [(ca[0] + cb[0]) / 2, (ca[1] + cb[1]) / 2];
  const n = ax.n;
  const t = (v: number): P => {
    const k = v - dot(O, n);
    return [O[0] + n[0] * k, O[1] + n[1] * k];
  };
  const side: P = [-n[1], n[0]];
  const off = (p: P, k: number): P => [p[0] + side[0] * k, p[1] + side[1] * k];
  const seg = (lo: number, hi: number, k: number) => {
    const p = off(t(lo), k);
    const q = off(t(hi), k);
    return { x1: p[0], y1: p[1], x2: q[0], y2: q[1] };
  };
  const extremes = (pts: P[], range: [number, number], k: number) =>
    pts
      .filter((p) => Math.abs(dot(p, n) - range[0]) < 1e-6 || Math.abs(dot(p, n) - range[1]) < 1e-6)
      .map((p, i) => {
        const q = off(t(dot(p, n)), k);
        return <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} className="gm-sat-drop" />;
      });

  // Ребро, нормаль которого — выбранная ось.
  const edgeOf = (pts: P[], owner: Which) => {
    if (ax.owner !== owner) return null;
    const i = Number(ax.label.split(' ')[0].slice(1));
    const p = pts[i];
    const q = pts[(i + 1) % pts.length];
    return <line x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} className={`gm-sat-edge ${owner === 'A' ? 'a' : 'b'}`} />;
  };

  const gap = ax.overlap <= EPS;
  const gapLo = Math.min(ax.a[1], ax.b[1]);
  const gapHi = Math.max(ax.a[0], ax.b[0]);
  const ovLo = Math.max(ax.a[0], ax.b[0]);
  const ovHi = Math.min(ax.a[1], ax.b[1]);
  const poly = (pts: P[]) => pts.map((p) => p.join(',')).join(' ');
  const hit = r.separating === null;

  return (
    <figure className="viz gm-sat">
      <figcaption className="viz-title">{title ?? 'Разделяющая ось: тяни фигуры мышью'}</figcaption>

      <div className="gm-fs-controls">
        <div className="mp-tabs" role="group" aria-label="Сцена">
          <span className="gm-fs-label">Фигуры</span>
          {SCENES.map((s) => (
            <button key={s.id} className={`btn btn-ghost ${sceneId === s.id ? 'active' : ''}`} aria-pressed={sceneId === s.id} onClick={() => loadScene(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        <label className="gm-fs-check">
          поворот A
          <input type="range" min={-90} max={90} value={A.angle} onChange={(e) => setA({ ...A, angle: Number(e.target.value) })} aria-label="Поворот фигуры A, градусы" />
          <span className="gm-sat-num">{A.angle}°</span>
        </label>
        <label className="gm-fs-check">
          поворот B
          <input type="range" min={-90} max={90} value={B.angle} onChange={(e) => setB({ ...B, angle: Number(e.target.value) })} aria-label="Поворот фигуры B, градусы" />
          <span className="gm-sat-num">{B.angle}°</span>
        </label>
      </div>

      <div className="gm-sat-body">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="gm-sat-svg"
          role="group"
          aria-label="Две фигуры и проекции на выбранную ось"
          onPointerMove={move}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
        >
          <defs>
            <marker id="gm-sat-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className="gm-sat-head" />
            </marker>
          </defs>
          <rect x={0} y={0} width={W} height={H} className="gm-sat-bg" />

          {/* Ось и проекции */}
          <line {...seg(dot(O, n) - 700, dot(O, n) + 700, 0)} className={`gm-sat-axis ${gap ? 'sep' : ''}`} />
          {extremes(pa, ax.a, 7)}
          {extremes(pb, ax.b, -7)}
          <line {...seg(ax.a[0], ax.a[1], 7)} className="gm-sat-proj a" />
          <line {...seg(ax.b[0], ax.b[1], -7)} className="gm-sat-proj b" />
          {gap ? <line {...seg(gapLo, gapHi, 0)} className="gm-sat-gap" /> : <line {...seg(ovLo, ovHi, 0)} className="gm-sat-over" />}

          {/* Фигуры */}
          <polygon points={poly(pa)} className={`gm-sat-shape a ${hit ? 'hit' : ''}`} onPointerDown={down('A')} tabIndex={0} onKeyDown={nudge('A')} aria-label={`Фигура A, центр ${A.at.join(', ')}. Стрелки двигают`} />
          <polygon points={poly(pb)} className={`gm-sat-shape b ${hit ? 'hit' : ''}`} onPointerDown={down('B')} tabIndex={0} onKeyDown={nudge('B')} aria-label={`Фигура B, центр ${B.at.join(', ')}. Стрелки двигают`} />
          {edgeOf(pa, 'A')}
          {edgeOf(pb, 'B')}
          {normals(pa).map((m, i) => {
            const p = pa[i];
            const q = pa[(i + 1) % pa.length];
            const mx = (p[0] + q[0]) / 2;
            const my = (p[1] + q[1]) / 2;
            return (
              <text key={`a${i}`} x={mx + m[0] * 11} y={my + m[1] * 11 + 4} textAnchor="middle" className="gm-sat-elabel a">
                A{i}
              </text>
            );
          })}
          {normals(pb).map((m, i) => {
            const p = pb[i];
            const q = pb[(i + 1) % pb.length];
            const mx = (p[0] + q[0]) / 2;
            const my = (p[1] + q[1]) / 2;
            return (
              <text key={`b${i}`} x={mx + m[0] * 11} y={my + m[1] * 11 + 4} textAnchor="middle" className="gm-sat-elabel b">
                B{i}
              </text>
            );
          })}
          <text x={ca[0]} y={ca[1] + 5} textAnchor="middle" className="gm-sat-name">A</text>
          <text x={cb[0]} y={cb[1] + 5} textAnchor="middle" className="gm-sat-name">B</text>
          {r.mtv && <line x1={cb[0]} y1={cb[1]} x2={cb[0] + r.mtv[0]} y2={cb[1] + r.mtv[1]} className="gm-sat-mtv" markerEnd="url(#gm-sat-arrow)" />}
        </svg>

        <div className="gm-sat-side">
          <table className="gm-sat-table">
            <thead>
              <tr>
                <th>ось</th>
                <th>A</th>
                <th>B</th>
                <th>перекрытие</th>
              </tr>
            </thead>
            <tbody>
              {r.axes.map((a, i) => (
                <tr key={a.label} className={`${i === sel ? 'sel' : ''} ${a.overlap <= EPS ? 'sep' : ''} ${i === r.best ? 'best' : ''}`} onClick={() => setPick(i)}>
                  <th>
                    <button className="gm-ecs-ent" onClick={() => setPick(i)} aria-pressed={i === sel}>
                      {a.label}
                    </button>
                  </th>
                  <td>
                    {f1(a.a[0])}…{f1(a.a[1])}
                  </td>
                  <td>
                    {f1(a.b[0])}…{f1(a.b[1])}
                  </td>
                  <td>{a.overlap <= EPS ? (a.overlap < -EPS ? `зазор ${f1(-a.overlap)}` : 'касание') : f1(a.overlap)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className={`viz-note gm-sat-verdict ${hit ? 'hit' : ''}`}>
            {hit
              ? `Пересекаются: ни одна из ${r.axes.length} осей не разделяет. Меньше всего перекрытие по оси ${r.axes[r.best!].label} — ${f1(r.axes[r.best!].overlap)} px, это и есть MTV: (${f1(r.mtv![0])}; ${f1(r.mtv![1])}).`
              : `Не пересекаются: ось ${r.axes[r.separating!].label} разделяющая — ${r.axes[r.separating!].overlap < -EPS ? `между тенями зазор ${f1(-r.axes[r.separating!].overlap)} px` : 'тени касаются, но не перекрываются'}. Остальные оси можно не проверять.`}
          </p>
          <p className="viz-note">
            Ось {ax.label}: n = ({f2(ax.n[0])}; {f2(ax.n[1])}). Тень A — {f1(ax.a[0])}…{f1(ax.a[1])}, тень B — {f1(ax.b[0])}…{f1(ax.b[1])}:{' '}
            {gap ? `зазор ${f1(-ax.overlap)}.` : `перекрытие min(${f1(ax.a[1])} − ${f1(ax.b[0])}, ${f1(ax.b[1])} − ${f1(ax.a[0])}) = ${f1(ax.overlap)}.`}
          </p>
          {hit && (
            <button className="btn btn-ghost" onClick={pushOut}>
              вытолкнуть B на MTV
            </button>
          )}
        </div>
      </div>
      <p className="viz-note">Щёлкни строку таблицы — ось нарисуется на картинке. Фигуры тянутся мышью; после щелчка по фигуре её двигают стрелки (Shift — на 10 px).</p>
    </figure>
  );
}
