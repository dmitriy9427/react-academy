import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { boundary, boxRegion, DEFAULT_PARAMS, explain, HAS_APPROX, nearestOnBoundary, sdf, type SdfParams, type ShapeId, type V } from './sdf';

// Урок 42/07: поле расстояний фигуры. Картинка — то, что нарисовал бы шейдер (поле изолиниями, заливка, мягкий край,
// обводка, полосы sin), поверх — точка p под курсором, круг радиусом |d| вокруг неё и ближайшая точка контура,
// найденная честным перебором. У точной SDF круг касается контура ровно в этой точке, у приближённой — нет.

// Мир — координаты p шейдера: центр в нуле, y вверх.
const XW = 1.6;
const YW = 1.1;
const S = 150; // пикселей SVG на единицу
const W = 2 * XW * S;
const H = 2 * YW * S;
const IMG_K = 2; // одна точка картинки на 2×2 пикселя SVG

type Mode = 'field' | 'fill' | 'smooth' | 'outline' | 'iso';

const SHAPE_LABEL: Record<ShapeId, string> = {
  circle: 'Круг',
  box: 'Прямоугольник',
  roundBox: 'Скруглённый',
  segment: 'Отрезок',
  polygon: 'Многоугольник',
  star: 'Звезда',
};

const MODES: [Mode, string][] = [
  ['field', 'Поле d'],
  ['fill', 'step'],
  ['smooth', 'smoothstep'],
  ['outline', 'abs(d) − t'],
  ['iso', 'sin(d·k)'],
];

const MODE_CODE: Record<Mode, string> = {
  field: 'оранжевое — d > 0 (снаружи), голубое — d < 0 (внутри); тонкие линии через 0.1, толстые через 0.5, белая — d = 0',
  fill: 'color = vec3(1.0 − step(0.0, d)) — белое там, где d < 0',
  smooth: 'color = vec3(1.0 − smoothstep(−w, w, d)) — переход шириной 2w вокруг границы',
  outline: 'color = vec3(1.0 − step(0.0, abs(d) − t)) — кольцо, где |d| < t',
  iso: 'color = vec3(0.5 + 0.5·sin(d·k)) — полосы равного расстояния, период 2π/k',
};

const PROBE: Record<ShapeId, V> = {
  circle: [0.75, 0.55],
  box: [1.05, 0.75],
  roundBox: [0.95, 0.65],
  segment: [0.9, 0.7],
  polygon: [0.55, 0.75],
  star: [0.35, 0.45],
};

const sx = (x: number) => (x + XW) * S;
const sy = (y: number) => (YW - y) * S;
const f3 = (x: number) => (Math.abs(x) < 0.0005 ? '0.000' : x.toFixed(3).replace('-', '−'));

interface Slider {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  get: (s: SdfParams) => number;
  set: (s: SdfParams, v: number) => SdfParams;
}

const SLIDERS: Record<ShapeId, Slider[]> = {
  circle: [{ key: 'r', label: 'r — радиус', min: 0.1, max: 1, step: 0.01, get: (s) => s.r, set: (s, v) => ({ ...s, r: v }) }],
  box: [
    { key: 'bx', label: 'b.x — полуширина', min: 0.1, max: 1.3, step: 0.01, get: (s) => s.b[0], set: (s, v) => ({ ...s, b: [v, s.b[1]] }) },
    { key: 'by', label: 'b.y — полувысота', min: 0.1, max: 0.95, step: 0.01, get: (s) => s.b[1], set: (s, v) => ({ ...s, b: [s.b[0], v] }) },
  ],
  roundBox: [
    { key: 'bx', label: 'b.x — полуширина', min: 0.1, max: 1.3, step: 0.01, get: (s) => s.b[0], set: (s, v) => ({ ...s, b: [v, s.b[1]], round: Math.min(s.round, v, s.b[1]) }) },
    { key: 'by', label: 'b.y — полувысота', min: 0.1, max: 0.95, step: 0.01, get: (s) => s.b[1], set: (s, v) => ({ ...s, b: [s.b[0], v], round: Math.min(s.round, s.b[0], v) }) },
    { key: 'rr', label: 'r — скругление', min: 0, max: 0.95, step: 0.01, get: (s) => s.round, set: (s, v) => ({ ...s, round: Math.min(v, s.b[0], s.b[1]) }) },
  ],
  segment: [{ key: 'th', label: 'r — толщина капсулы', min: 0, max: 0.4, step: 0.01, get: (s) => s.thick, set: (s, v) => ({ ...s, thick: v }) }],
  polygon: [
    { key: 'r', label: 'r — до вершины', min: 0.2, max: 1, step: 0.01, get: (s) => s.r, set: (s, v) => ({ ...s, r: v }) },
    { key: 'n', label: 'n — сторон', min: 3, max: 12, step: 1, get: (s) => s.n, set: (s, v) => ({ ...s, n: v }) },
  ],
  star: [
    { key: 'r', label: 'r — до кончика', min: 0.3, max: 1.05, step: 0.01, get: (s) => s.r, set: (s, v) => ({ ...s, r: v, inner: Math.min(s.inner, v) }) },
    { key: 'ri', label: 'ri — до впадины', min: 0.05, max: 1, step: 0.01, get: (s) => s.inner, set: (s, v) => ({ ...s, inner: Math.min(v, s.r) }) },
    { key: 'n', label: 'n — лучей', min: 3, max: 12, step: 1, get: (s) => s.n, set: (s, v) => ({ ...s, n: v }) },
  ],
};

function smoothstep(a: number, b: number, x: number) {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
}

/** Цвет пикселя картинки — те же формулы, что в песочницах урока. */
function shade(d: number, mode: Mode, w: number, t: number, k: number, px: number): [number, number, number] {
  if (mode === 'fill') return d < 0 ? [235, 238, 245] : [18, 20, 30];
  if (mode === 'smooth') {
    const v = 1 - smoothstep(-w, w, d);
    return [18 + 217 * v, 20 + 218 * v, 30 + 215 * v];
  }
  if (mode === 'outline') return Math.abs(d) - t < 0 ? [255, 160, 70] : [18, 20, 30];
  if (mode === 'iso') {
    const v = 0.5 + 0.5 * Math.sin(d * k);
    const c = d < 0 ? [165, 215, 255] : [235, 160, 80];
    return [c[0] * v, c[1] * v, c[2] * v];
  }
  // поле: цвет по знаку, темнее у границы, линии уровня
  const base = d > 0 ? [230, 155, 80] : [165, 215, 255];
  const fade = 0.35 + 0.65 * (1 - Math.exp(-4 * Math.abs(d)));
  let c = base.map((x) => x * fade);
  const near = (step: number) => Math.abs((((d / step + 0.5) % 1) + 1) % 1 - 0.5) * step;
  if (near(0.5) < px * 1.3) c = c.map((x) => x * 0.35);
  else if (near(0.1) < px * 0.7) c = c.map((x) => x * 0.7);
  if (Math.abs(d) < px * 1.3) c = [255, 255, 255];
  return c as [number, number, number];
}

function useImage(id: ShapeId, s: SdfParams, approx: boolean, mode: Mode, w: number, t: number, k: number) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const iw = Math.round(W / IMG_K);
    const ih = Math.round(H / IMG_K);
    const canvas = document.createElement('canvas');
    canvas.width = iw;
    canvas.height = ih;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(iw, ih);
    const px = (2 * XW) / iw;
    for (let j = 0; j < ih; j++)
      for (let i = 0; i < iw; i++) {
        const p: V = [-XW + (i + 0.5) * px, YW - (j + 0.5) * px];
        const c = shade(sdf(id, s, p, approx), mode, w, t, k, px);
        const o = (j * iw + i) * 4;
        img.data[o] = c[0];
        img.data[o + 1] = c[1];
        img.data[o + 2] = c[2];
        img.data[o + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    setUrl(canvas.toDataURL());
  }, [id, s, approx, mode, w, t, k]);
  return url;
}

export function SdfViz({ initial = 'circle', shapes, title }: { initial?: ShapeId; shapes?: ShapeId[]; title?: string }) {
  const list = shapes ?? (Object.keys(SHAPE_LABEL) as ShapeId[]);
  const [id, setId] = useState<ShapeId>(initial);
  const [prm, setPrm] = useState<SdfParams>(DEFAULT_PARAMS);
  const [mode, setMode] = useState<Mode>('field');
  const [approx, setApprox] = useState(false);
  const [zones, setZones] = useState(true);
  const [w, setW] = useState(0.05);
  const [t, setT] = useState(0.04);
  const [k, setK] = useState(40);
  const [p, setP] = useState<V>(PROBE[initial]);
  const drag = useRef<'a' | 'e' | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const useApprox = approx && HAS_APPROX[id] !== null;
  const url = useImage(id, prm, useApprox, mode, w, t, k);
  const poly = useMemo(() => boundary(id, prm), [id, prm]);
  const d = sdf(id, prm, p, useApprox);
  const truth = nearestOnBoundary(p, poly);
  const lines = explain(id, prm, p, useApprox);
  const exact = Math.abs(Math.abs(d) - truth.dist) < 0.004;

  const toWorld = (e: PointerEvent): V => {
    const r = svgRef.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 * XW - XW;
    const y = YW - ((e.clientY - r.top) / r.height) * 2 * YW;
    return [Math.min(XW, Math.max(-XW, x)), Math.min(YW, Math.max(-YW, y))];
  };
  const onMove = (e: PointerEvent) => {
    const q = toWorld(e);
    if (drag.current === 'a') setPrm((s) => ({ ...s, a: q }));
    else if (drag.current === 'e') setPrm((s) => ({ ...s, e: q }));
    else setP(q);
  };
  const startDrag = (which: 'a' | 'e') => (e: PointerEvent) => {
    e.stopPropagation();
    drag.current = which;
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const keyMove = (move: (dx: number, dy: number) => void) => (e: KeyboardEvent) => {
    const st = e.shiftKey ? 0.1 : 0.02;
    const m: Record<string, [number, number]> = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] };
    if (m[e.key]) {
      e.preventDefault();
      move(...m[e.key]);
    }
  };
  const clampV = (v: V): V => [Math.min(XW, Math.max(-XW, v[0])), Math.min(YW, Math.max(-YW, v[1]))];

  const path = poly.pts.map((q, i) => `${i ? 'L' : 'M'}${sx(q[0]).toFixed(1)},${sy(q[1]).toFixed(1)}`).join(' ') + (poly.closed ? ' Z' : '');
  const inside = d < 0;
  const zoneB: V | null = id === 'box' ? prm.b : id === 'roundBox' ? [prm.b[0] - prm.round, prm.b[1] - prm.round] : null;
  const region = zoneB ? boxRegion(p, zoneB) : null;

  return (
    <figure className="viz sh-sdf">
      <figcaption className="viz-title">{title ?? 'Поле расстояний со знаком: наведи курсор — круг радиусом |d| касается фигуры'}</figcaption>
      {list.length > 1 && (
        <div className="mp-tabs" role="tablist" aria-label="Фигура">
          {list.map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={id === s}
              className={`btn btn-ghost ${id === s ? 'active' : ''}`}
              onClick={() => {
                setId(s);
                setP(PROBE[s]);
              }}
            >
              {SHAPE_LABEL[s]}
            </button>
          ))}
        </div>
      )}
      <div className="mp-tabs" role="tablist" aria-label="Что рисует шейдер">
        {MODES.map(([m, label]) => (
          <button key={m} role="tab" aria-selected={mode === m} className={`btn btn-ghost btn-sm ${mode === m ? 'active' : ''}`} onClick={() => setMode(m)}>
            {label}
          </button>
        ))}
      </div>
      <div className="viz-scroll">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="sh-sdf-svg"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerUp={() => (drag.current = null)}
          onPointerLeave={() => (drag.current = null)}
          role="img"
          aria-label={`${SHAPE_LABEL[id]}: в точке (${f3(p[0])}, ${f3(p[1])}) d = ${f3(d)}, ${inside ? 'внутри' : 'снаружи'}`}
        >
          {url && <image href={url} x={0} y={0} width={W} height={H} preserveAspectRatio="none" style={{ imageRendering: 'pixelated' }} />}
          <line x1={sx(-XW)} x2={sx(XW)} y1={sy(0)} y2={sy(0)} className="sh-sdf-axis" />
          <line x1={sx(0)} x2={sx(0)} y1={sy(-YW)} y2={sy(YW)} className="sh-sdf-axis" />
          {zones && zoneB && (
            <g className="sh-sdf-zone">
              {[zoneB[0], -zoneB[0]].map((x) => (
                <line key={`x${x}`} x1={sx(x)} x2={sx(x)} y1={0} y2={H} />
              ))}
              {[zoneB[1], -zoneB[1]].map((y) => (
                <line key={`y${y}`} x1={0} x2={W} y1={sy(y)} y2={sy(y)} />
              ))}
            </g>
          )}
          {zones && id === 'polygon' &&
            Array.from({ length: prm.n }, (_, i) => {
              const v = (i * 2 * Math.PI) / prm.n; // граница сектора проходит через вершину
              return <line key={i} x1={sx(0)} y1={sy(0)} x2={sx(3 * Math.sin(v))} y2={sy(3 * Math.cos(v))} className="sh-sdf-zone-ray" />;
            })}
          {zones && id === 'star' &&
            Array.from({ length: 2 * prm.n }, (_, i) => {
              const v = (i * Math.PI) / prm.n;
              return <line key={i} x1={sx(0)} y1={sy(0)} x2={sx(3 * Math.sin(v))} y2={sy(3 * Math.cos(v))} className="sh-sdf-zone-ray" />;
            })}
          <path d={path} className="sh-sdf-shape" />
          {id === 'segment' && <line x1={sx(prm.a[0])} y1={sy(prm.a[1])} x2={sx(prm.e[0])} y2={sy(prm.e[1])} className="sh-sdf-core" />}
          <circle cx={sx(p[0])} cy={sy(p[1])} r={Math.min(Math.abs(d), 6) * S} className={`sh-sdf-reach ${exact ? '' : 'sh-sdf-reach-bad'}`} />
          <line x1={sx(p[0])} y1={sy(p[1])} x2={sx(truth.near[0])} y2={sy(truth.near[1])} className="sh-sdf-link" />
          <circle cx={sx(truth.near[0])} cy={sy(truth.near[1])} r={5} className="sh-sdf-near" />
          {id === 'segment' &&
            (['a', 'e'] as const).map((which) => {
              const v = prm[which];
              return (
                <g key={which}>
                  <circle
                    cx={sx(v[0])}
                    cy={sy(v[1])}
                    r={10}
                    className="sh-sdf-handle"
                    tabIndex={0}
                    role="slider"
                    aria-label={`Конец ${which === 'a' ? 'a' : 'b'}: (${f3(v[0])}, ${f3(v[1])}). Стрелки двигают`}
                    aria-valuenow={v[0]}
                    onPointerDown={startDrag(which)}
                    onKeyDown={keyMove((dx, dy) => setPrm((s) => ({ ...s, [which]: clampV([s[which][0] + dx, s[which][1] + dy]) })))}
                  />
                  <text x={sx(v[0])} y={sy(v[1]) + 4} textAnchor="middle" className="sh-sdf-handle-label">
                    {which === 'a' ? 'a' : 'b'}
                  </text>
                </g>
              );
            })}
          <circle
            cx={sx(p[0])}
            cy={sy(p[1])}
            r={6}
            className={`sh-sdf-p ${inside ? 'sh-sdf-p-in' : ''}`}
            tabIndex={0}
            role="slider"
            aria-label={`Точка p: (${f3(p[0])}, ${f3(p[1])}). Стрелки двигают`}
            aria-valuenow={p[0]}
            onKeyDown={keyMove((dx, dy) => setP((q) => clampV([q[0] + dx, q[1] + dy])))}
          />
        </svg>
      </div>
      <div className="sh-rm-controls">
        {SLIDERS[id].map((sl) => (
          <label key={sl.key} className="shader-control">
            <span>{sl.label}</span>
            <input type="range" min={sl.min} max={sl.max} step={sl.step} value={sl.get(prm)} onChange={(e) => setPrm((s) => sl.set(s, Number(e.target.value)))} />
            <code className="shader-control-value">{sl.step === 1 ? sl.get(prm) : sl.get(prm).toFixed(2)}</code>
          </label>
        ))}
        {mode === 'smooth' && (
          <label className="shader-control">
            <span>w — полуширина края</span>
            <input type="range" min={0.002} max={0.3} step={0.002} value={w} onChange={(e) => setW(Number(e.target.value))} />
            <code className="shader-control-value">{w.toFixed(3)}</code>
          </label>
        )}
        {mode === 'outline' && (
          <label className="shader-control">
            <span>t — полутолщина обводки</span>
            <input type="range" min={0.005} max={0.3} step={0.005} value={t} onChange={(e) => setT(Number(e.target.value))} />
            <code className="shader-control-value">{t.toFixed(3)}</code>
          </label>
        )}
        {mode === 'iso' && (
          <label className="shader-control">
            <span>k — частота полос</span>
            <input type="range" min={5} max={120} step={1} value={k} onChange={(e) => setK(Number(e.target.value))} />
            <code className="shader-control-value">{k}</code>
          </label>
        )}
      </div>
      <div className="sh-fplot-toggles">
        {HAS_APPROX[id] && (
          <label>
            <input type="checkbox" checked={approx} onChange={(e) => setApprox(e.target.checked)} /> дешёвая формула: <code>{HAS_APPROX[id]}</code>
          </label>
        )}
        {(zoneB || id === 'polygon' || id === 'star') && (
          <label>
            <input type="checkbox" checked={zones} onChange={(e) => setZones(e.target.checked)} /> {zoneB ? 'зоны: угол, сторона, внутри' : 'секторы'}
          </label>
        )}
      </div>
      <div className="sh-raster-info">
        <div className="viz-note">{MODE_CODE[mode]}</div>
        <div>
          Точка <code>p = ({f3(p[0])}, {f3(p[1])})</code>: формула даёт <code>d = {f3(d)}</code> —{' '}
          <b>{d === 0 ? 'на границе' : inside ? 'внутри (d < 0)' : 'снаружи (d > 0)'}</b>
          {region && !useApprox && (
            <>
              , зона: <b>{region === 'corner' ? 'угол' : region === 'inside' ? 'внутри' : 'сторона'}</b>
            </>
          )}
          .
        </div>
        <div>
          Настоящее расстояние до контура (перебором точек контура): <code>{f3(truth.dist)}</code> —{' '}
          {exact ? (
            <span>совпадает с |d|: пунктирный круг касается фигуры в ближайшей точке</span>
          ) : (
            <span className="sh-fplot-warn">
              не совпадает: |d| = {f3(Math.abs(d))}
              {Math.abs(d) < truth.dist ? ' — формула занижает, круг не дотягивается до фигуры' : ' — формула завышает, круг залезает в фигуру'}
            </span>
          )}
        </div>
        <ol className="sh-sdf-steps">
          {lines.map((l, i) => (
            <li key={i}>
              <code>{l.code}</code>
              {l.note && <span className="sh-sdf-note"> — {l.note}</span>}
            </li>
          ))}
        </ol>
        <div className="viz-note">
          Наводи курсор на картинку (или Tab до точки p и стрелки){id === 'segment' ? '; концы a и b тянутся мышью' : ''}.
        </div>
      </div>
      <div className="sh-pp-legend">
        <span>
          <i className="sh-key sh-key-sdf-reach" /> круг радиусом |d| вокруг p
        </span>
        <span>
          <i className="sh-key sh-key-sdf-near" /> ближайшая точка контура
        </span>
        <span>
          <i className="sh-key sh-key-sdf-shape" /> граница фигуры (d = 0)
        </span>
      </div>
    </figure>
  );
}
