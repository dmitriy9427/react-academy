import { useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { arcCenter, fitViewBox, toUser, type Align, type ViewBox } from './svggeom';

const fmt = (n: number, d = 2) => String(Math.round(n * 10 ** d) / 10 ** d).replace('.', ',');
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));


function Scene() {
  return (
    <g>
      <rect x={0} y={0} width={200} height={120} className="sv-sky" />
      <circle cx={160} cy={30} r={16} className="sv-sun" />
      <rect x={0} y={90} width={200} height={30} className="sv-ground" />
      <rect x={40} y={55} width={50} height={35} className="sv-house" />
      <path d="M35 55 L65 30 L95 55 Z" className="sv-roof" />
      <rect x={58} y={70} width={14} height={20} className="sv-door" />
      <path d="M120 90 V70 M112 72 Q120 50 128 72 Z" className="sv-tree" />
      {[0, 50, 100, 150, 200].map((x) => (
        <text key={x} x={x} y={118} className="sv-tick" textAnchor={x === 200 ? 'end' : x === 0 ? 'start' : 'middle'}>
          {x}
        </text>
      ))}
    </g>
  );
}

function svgPoint(svg: SVGSVGElement, e: { clientX: number; clientY: number }): [number, number] {
  const m = svg.getScreenCTM();
  if (!m) return [0, 0];
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  return [p.x, p.y];
}

const ALIGNS: Align[] = ['xMinYMin', 'xMidYMin', 'xMaxYMin', 'xMinYMid', 'xMidYMid', 'xMaxYMid', 'xMinYMax', 'xMidYMax', 'xMaxYMax'];
const SIZES: [number, number][] = [
  [300, 150],
  [150, 200],
  [240, 240],
];

function ViewBoxMode() {
  const [vb, setVb] = useState<ViewBox>({ x: 0, y: 0, w: 100, h: 100 });
  const [size, setSize] = useState<[number, number]>([300, 150]);
  const [align, setAlign] = useState<Align>('xMidYMid');
  const [slice, setSlice] = useState(false);
  const [probe, setProbe] = useState<{ sx: number; sy: number; model: [number, number]; real: [number, number] } | null>(null);
  const world = useRef<SVGSVGElement>(null);
  const drag = useRef<{ kind: 'move' | 'size'; from: [number, number]; vb: ViewBox } | null>(null);

  const [w, h] = size;
  const fit = fitViewBox(vb, w, h, align, slice);
  const par = align === 'none' ? 'none' : `${align} ${slice ? 'slice' : 'meet'}`;

  const start = (kind: 'move' | 'size') => (e: ReactPointerEvent) => {
    if (!world.current) return;
    drag.current = { kind, from: svgPoint(world.current, e), vb };
    world.current.setPointerCapture(e.pointerId);
    e.preventDefault();
    e.stopPropagation();
  };
  const move = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || !world.current) return;
    const [x, y] = svgPoint(world.current, e);
    const dx = Math.round(x - d.from[0]);
    const dy = Math.round(y - d.from[1]);
    if (d.kind === 'move') setVb({ ...d.vb, x: clamp(d.vb.x + dx, -40, 200), y: clamp(d.vb.y + dy, -40, 120) });
    else setVb({ ...d.vb, w: clamp(d.vb.w + dx, 20, 240), h: clamp(d.vb.h + dy, 20, 160) });
  };

  const hover = (e: ReactPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - r.left) / r.width) * w;
    const sy = ((e.clientY - r.top) / r.height) * h;
    setProbe({ sx, sy, model: toUser(fit, sx, sy), real: svgPoint(e.currentTarget, e) });
  };
  const same = probe && Math.abs(probe.model[0] - probe.real[0]) < 0.05 && Math.abs(probe.model[1] - probe.real[1]) < 0.05;
  const sxRaw = w / vb.w;
  const syRaw = h / vb.h;

  return (
    <>
      <div className="cv-controls" role="group" aria-label="Размер области просмотра">
        <span className="cv-label">width × height:</span>
        {SIZES.map((s) => (
          <button
            key={s.join()}
            className={`btn btn-ghost ${s === size ? 'active' : ''}`}
            aria-pressed={s === size}
            onClick={() => setSize(s)}
          >
            {s[0]}×{s[1]}
          </button>
        ))}
        <button className="btn btn-ghost" onClick={() => setVb({ x: 0, y: 0, w: 100, h: 100 })}>
          viewBox 0 0 100 100
        </button>
        <button className="btn btn-ghost" onClick={() => setVb({ x: 0, y: 0, w: 200, h: 120 })}>
          весь рисунок
        </button>
      </div>
      <div className="cv-controls" role="group" aria-label="preserveAspectRatio">
        <span className="cv-label">выравнивание:</span>
        <div className="sv-align-grid">
          {ALIGNS.map((a) => (
            <button
              key={a}
              className={`btn btn-ghost sv-align ${a === align ? 'active' : ''}`}
              aria-pressed={a === align}
              title={a}
              aria-label={a}
              onClick={() => setAlign(a)}
            >
              <span className="sv-dot" style={{ left: `${a.includes('xMin') ? 15 : a.includes('xMid') ? 50 : 85}%`, top: `${a.includes('YMin') ? 15 : a.includes('YMid') ? 50 : 85}%` }} />
            </button>
          ))}
        </div>
        <button className={`btn btn-ghost ${align === 'none' ? 'active' : ''}`} aria-pressed={align === 'none'} onClick={() => setAlign('none')}>
          none
        </button>
        <label className="cv-check">
          <input type="checkbox" checked={slice} disabled={align === 'none'} onChange={(e) => setSlice(e.target.checked)} /> slice (вместо meet)
        </label>
      </div>

      <div className="sv-panes">
        <div>
          <div className="cv-small">Пользовательские координаты. Пунктир — <code>viewBox</code>: тащи за середину, угол — размер.</div>
          <svg
            ref={world}
            className="sv-world"
            viewBox="-45 -45 290 210"
            onPointerMove={move}
            onPointerUp={() => (drag.current = null)}
            role="img"
            aria-label={`Рисунок 200 на 120 и рамка viewBox ${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
          >
            <Scene />
            <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} className="sv-vb" onPointerDown={start('move')} />
            <rect x={vb.x + vb.w - 5} y={vb.y + vb.h - 5} width={10} height={10} className="sv-vb-handle" onPointerDown={start('size')} />
            <text x={vb.x + 2} y={vb.y - 4} className="sv-label">
              viewBox {vb.x} {vb.y} {vb.w} {vb.h}
            </text>
            {probe && <circle cx={probe.real[0]} cy={probe.real[1]} r={3} className="sv-probe" />}
          </svg>
        </div>
        <div>
          <div className="cv-small">
            Настоящий <code>&lt;svg&gt;</code> {w}×{h} — так его рисует браузер. Наведи мышь.
          </div>
          <div className="sv-viewport-wrap">
            <svg
              className="sv-viewport"
              width={w}
              height={h}
              viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
              preserveAspectRatio={par}
              style={{ maxWidth: '100%', height: 'auto', aspectRatio: `${w} / ${h}` }}
              onPointerMove={hover}
              onPointerLeave={() => setProbe(null)}
            >
              <rect x={-1000} y={-1000} width={3000} height={3000} className="sv-outside" />
              <Scene />
              <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} className="sv-vb-inner" vectorEffect="non-scaling-stroke" />
              {probe && <circle cx={probe.real[0]} cy={probe.real[1]} r={3 / fit.sx} className="sv-probe" />}
            </svg>
          </div>
        </div>
      </div>

      <pre className="cv-code">
        <code>{`<svg width="${w}" height="${h}" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}" preserveAspectRatio="${par}">

масштаб по x = ${w} / ${vb.w} = ${fmt(sxRaw, 3)},  по y = ${h} / ${vb.h} = ${fmt(syRaw, 3)}
${align === 'none' ? 'none: каждый свой — картинка растягивается' : `${slice ? 'slice → больший' : 'meet → меньший'}: s = ${fmt(fit.sx, 3)}`}
свободно: ${fmt(w - vb.w * fit.sx)} по x, ${fmt(h - vb.h * fit.sy)} по y${align !== 'none' ? ` → сдвиг ${align.slice(0, 4)}/${align.slice(4)}` : ''}
экран = (x · ${fmt(fit.sx, 3)} + ${fmt(fit.tx)},  y · ${fmt(fit.sy, 3)} + ${fmt(fit.ty)})`}</code>
      </pre>
      <div className="viz-note" aria-live="polite">
        {probe ? (
          <>
            Экран ({fmt(probe.sx, 1)}, {fmt(probe.sy, 1)}) → пользовательские ({fmt(probe.model[0], 1)}, {fmt(probe.model[1], 1)}) по
            формуле; браузер (<code>getScreenCTM().inverse()</code>): ({fmt(probe.real[0], 1)}, {fmt(probe.real[1], 1)}){' '}
            <b className={same ? 'cv-in' : 'cv-out'}>{same ? '✓ совпадает' : '✗ расходится'}</b>
          </>
        ) : (
          'Наведи мышь на правую картинку: увидишь пересчёт координат по формуле и ответ самого браузера.'
        )}
      </div>
    </>
  );
}

function ArcMode() {
  const [p1, setP1] = useState<[number, number]>([60, 70]);
  const [p2, setP2] = useState<[number, number]>([140, 70]);
  const [rx, setRx] = useState(50);
  const [ry, setRy] = useState(35);
  const [rot, setRot] = useState(0);
  const [large, setLarge] = useState(0);
  const [sweep, setSweep] = useState(1);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<1 | 2 | null>(null);

  const variants = useMemo(
    () =>
      [0, 1].flatMap((L) =>
        [0, 1].map((S) => ({ L, S, c: arcCenter(p1[0], p1[1], rx, ry, rot, L, S, p2[0], p2[1]) })),
      ),
    [p1, p2, rx, ry, rot],
  );
  const cur = variants.find((v) => v.L === large && v.S === sweep)!.c;
  const scaled = cur && (cur.rx > rx + 1e-6 || cur.ry > ry + 1e-6);

  const move = (e: ReactPointerEvent) => {
    if (!drag.current || !svg.current) return;
    const [x, y] = svgPoint(svg.current, e);
    const p: [number, number] = [clamp(Math.round(x), 0, 200), clamp(Math.round(y), 0, 140)];
    (drag.current === 1 ? setP1 : setP2)(p);
  };
  const start = (k: 1 | 2) => (e: ReactPointerEvent) => {
    drag.current = k;
    svg.current?.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const d = (L: number, S: number) => `M${p1[0]} ${p1[1]} A${rx} ${ry} ${rot} ${L} ${S} ${p2[0]} ${p2[1]}`;

  return (
    <>
      <div className="cv-controls">
        <label className="cv-label">
          rx {rx} <input type="range" min={5} max={120} value={rx} onChange={(e) => setRx(+e.target.value)} />
        </label>
        <label className="cv-label">
          ry {ry} <input type="range" min={5} max={120} value={ry} onChange={(e) => setRy(+e.target.value)} />
        </label>
        <label className="cv-label">
          поворот {rot}° <input type="range" min={-90} max={90} value={rot} onChange={(e) => setRot(+e.target.value)} />
        </label>
      </div>
      <div className="cv-controls" role="group" aria-label="Флаги дуги">
        <label className="cv-check">
          <input type="checkbox" checked={large === 1} onChange={(e) => setLarge(e.target.checked ? 1 : 0)} /> large-arc = {large}
        </label>
        <label className="cv-check">
          <input type="checkbox" checked={sweep === 1} onChange={(e) => setSweep(e.target.checked ? 1 : 0)} /> sweep = {sweep}
        </label>
      </div>
      <svg
        ref={svg}
        className="sv-arc"
        viewBox="-10 -10 220 160"
        onPointerMove={move}
        onPointerUp={() => (drag.current = null)}
        role="img"
        aria-label={`Дуга из (${p1}) в (${p2}), четыре кандидата, выбран large-arc ${large}, sweep ${sweep}`}
      >
        {[...new Map(variants.filter((v) => v.c).map((v) => [`${fmt(v.c!.cx)}:${fmt(v.c!.cy)}`, v.c!])).values()].map((c, i) => (
          <g key={i}>
            <ellipse cx={c.cx} cy={c.cy} rx={c.rx} ry={c.ry} transform={`rotate(${rot} ${c.cx} ${c.cy})`} className="sv-ellipse" />
            <circle cx={c.cx} cy={c.cy} r={1.8} className="sv-center" />
          </g>
        ))}
        {variants.map((v) => (
          <path
            key={`${v.L}${v.S}`}
            d={d(v.L, v.S)}
            className={`sv-cand ${v.L === large && v.S === sweep ? 'on' : ''}`}
            onClick={() => {
              setLarge(v.L);
              setSweep(v.S);
            }}
          >
            <title>{`large-arc ${v.L}, sweep ${v.S}`}</title>
          </path>
        ))}
        {cur && <circle cx={cur.cx} cy={cur.cy} r={3} className="sv-center on" />}
        {([1, 2] as const).map((k) => {
          const p = k === 1 ? p1 : p2;
          return (
            <g key={k}>
              <circle cx={p[0]} cy={p[1]} r={5} className="cv-handle sv-end" onPointerDown={start(k)} />
              <text x={p[0]} y={p[1] - 8} className="sv-label" textAnchor="middle">
                {k === 1 ? 'начало' : 'конец'}
              </text>
            </g>
          );
        })}
      </svg>
      <pre className="cv-code">
        <code>{`<path d="${d(large, sweep)}" />`}</code>
      </pre>
      <div className="viz-note" aria-live="polite">
        {cur ? (
          <>
            Центр выбранной дуги ({fmt(cur.cx, 1)}, {fmt(cur.cy, 1)}), размах {fmt((cur.dtheta * 180) / Math.PI, 1)}°
            {cur.dtheta > 0 ? ' (по часовой на экране)' : ' (против часовой)'}.{' '}
            {scaled ? (
              <b className="cv-out">
                Радиусы малы: эллипс не достаёт до обеих точек — браузер увеличил их до {fmt(cur.rx, 1)} × {fmt(cur.ry, 1)}, и
                кандидатов осталось два (центр один).
              </b>
            ) : (
              'Два эллипса проходят через обе точки, на каждом две дуги — всего четыре. large-arc выбирает большую или малую, sweep — направление.'
            )}
          </>
        ) : (
          'Концы совпадают — дуги нет.'
        )}
      </div>
    </>
  );
}

/**
 * SvgViewBoxViz (36/07): режим «viewBox» — рамка viewBox тянется по рисунку, справа настоящий <svg> с выбранным
 * preserveAspectRatio, мышь показывает пересчёт экран → пользовательские по формуле и по getScreenCTM; режим «дуга» —
 * концы тянутся, четыре кандидата A с флагами large-arc и sweep, центры по формулам спецификации.
 */
export function SvgViewBoxViz({ title, mode: initial = 'viewbox' }: { title?: string; mode?: 'viewbox' | 'arc' }) {
  const [mode, setMode] = useState(initial);
  return (
    <figure className="viz cv-viz">
      <figcaption className="viz-title">{title ?? 'SVG: viewBox, preserveAspectRatio и дуга A'}</figcaption>
      <div className="cv-controls" role="group" aria-label="Режим">
        <button className={`btn btn-ghost ${mode === 'viewbox' ? 'active' : ''}`} aria-pressed={mode === 'viewbox'} onClick={() => setMode('viewbox')}>
          viewBox
        </button>
        <button className={`btn btn-ghost ${mode === 'arc' ? 'active' : ''}`} aria-pressed={mode === 'arc'} onClick={() => setMode('arc')}>
          Дуга A
        </button>
      </div>
      {mode === 'viewbox' ? <ViewBoxMode /> : <ArcMode />}
      <div className="viz-note cv-small">
        {mode === 'viewbox'
          ? 'Справа — настоящий SVG в браузере, формула под ним посчитана отдельно (модель сверена с Chrome на 60 сочетаниях). Серое вокруг — то, что видно за пределами viewBox: SVG не обрезает рисунок по viewBox, только по своей области.'
          : 'Тяни концы. Тонкие линии — все четыре кандидата (щёлкни любой, чтобы выбрать), пунктир — два эллипса через обе точки, точки — их центры.'}
      </div>
    </figure>
  );
}
