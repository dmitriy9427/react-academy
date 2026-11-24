// Сборщик примитивов (урок 39/04): одни и те же вершины (их можно таскать мышью) и поток индексов (строка чисел)
// в семи режимах. Слева — что собрано: треугольники со стрелками обхода и знаком s, отсечённые — пунктиром; посередине
// под рисунком — поток: какие позиции вошли в какую фигуру, где разрыв 65535, что отброшено; справа — тот же поток в
// настоящем WebGL2 (лицевые — синие, задние — оранжевые по gl_FrontFacing). Модель (primassembly.ts) сверена с Chrome.

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CULL_FACE_ENUM,
  FRONT_FACE_ENUM,
  MODES,
  MODE_ENUM,
  RESTART,
  ZIGZAG,
  assemble,
  drawnCount,
  parseIndices,
  type Cull,
  type CullFace,
  type Mode,
  type Prim,
  type Vec2,
} from './primassembly';

const S = 300;
const PAD = 14;
const toSvg = (v: Vec2) => ({ x: PAD + ((v.x + 1) / 2) * S, y: PAD + ((1 - v.y) / 2) * S });
const ERR_NAMES: Record<number, string> = { 0: 'NO_ERROR', 0x500: 'INVALID_ENUM', 0x501: 'INVALID_VALUE', 0x502: 'INVALID_OPERATION' };
const fmtS = (s: number) => (s > 0 ? '+' : s < 0 ? '−' : '') + Math.abs(Math.round(s * 100) / 100);

const VS = `#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); gl_PointSize = 7.0; }`;
const FS = `#version 300 es
precision highp float;
uniform bool uTri;
out vec4 c;
void main() {
  if (!uTri) { c = vec4(0.92, 0.93, 0.97, 1.0); return; }
  c = gl_FrontFacing ? vec4(0.24, 0.49, 1.0, 0.75) : vec4(0.91, 0.57, 0.23, 0.75);
}`;

/** Те же вершины, индексы, режим и отсечение — в настоящем WebGL2 страницы. */
function useRealGl(canvas: React.RefObject<HTMLCanvasElement | null>, vertices: Vec2[], indices: number[] | null, mode: Mode, cull: Cull) {
  const ctx = useRef<{ gl: WebGL2RenderingContext; uTri: WebGLUniformLocation | null } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    if (!ctx.current) {
      const gl = el.getContext('webgl2', { antialias: false });
      if (!gl) return;
      const sh = (t: number, s: string) => {
        const x = gl.createShader(t)!;
        gl.shaderSource(x, s);
        gl.compileShader(x);
        return x;
      };
      const p = gl.createProgram()!;
      gl.attachShader(p, sh(gl.VERTEX_SHADER, VS));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(p);
      gl.useProgram(p);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      ctx.current = { gl, uTri: gl.getUniformLocation(p, 'uTri') };
    }
    const { gl, uTri } = ctx.current;
    while (gl.getError()) {
      /* сбросить старые ошибки */
    }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices.flatMap((v) => [v.x, v.y])), gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    const ibo = indices ? gl.createBuffer() : null;
    if (indices) {
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
    }
    if (cull.enabled) gl.enable(gl.CULL_FACE);
    else gl.disable(gl.CULL_FACE);
    gl.cullFace(CULL_FACE_ENUM[cull.face]);
    gl.frontFace(FRONT_FACE_ENUM[cull.front]);
    gl.uniform1i(uTri, mode.startsWith('TRIANGLE') ? 1 : 0);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0.06, 0.07, 0.1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (indices) gl.drawElements(MODE_ENUM[mode], indices.length, gl.UNSIGNED_SHORT, 0);
    else gl.drawArrays(MODE_ENUM[mode], 0, vertices.length);
    const e = gl.getError();
    gl.bindVertexArray(null);
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(vbo);
    if (ibo) gl.deleteBuffer(ibo);
    setErr(ERR_NAMES[e] ?? `0x${e.toString(16)}`);
  }, [canvas, vertices, indices, mode, cull]);
  return err;
}

/** Точки ребра p→q, укороченного к центру: начало, середина (там стрелка), конец. */
function edgePath(p: { x: number; y: number }, q: { x: number; y: number }) {
  return `${p.x},${p.y} ${(p.x + q.x) / 2},${(p.y + q.y) / 2} ${q.x},${q.y}`;
}

function primText(p: Prim) {
  if (p.kind === 'tri' && p.swapped) {
    const [a, b, c] = p.verts;
    return `${b} ${a} ${c} → ${a} ${b} ${c}`;
  }
  return p.verts.join(' ');
}

function fate(p: Prim, cull: Cull) {
  if (p.kind !== 'tri') return cull.enabled && p.kind === 'line' ? 'рисуется (отсечение — только для треугольников)' : 'рисуется';
  if (p.facing === 'degenerate') return 's = 0: выродился в линию — пикселей нет';
  const face = p.facing === 'front' ? 'лицевой' : 'задний';
  const turn = p.s! > 0 ? 'против часовой' : 'по часовой';
  return `${turn} → ${face}${p.culled ? ' → отсечён' : cull.enabled ? ' → рисуется' : ''}`;
}

const INDEX_PRESETS: { label: string; make: (n: number) => number[] }[] = [
  { label: 'по порядку', make: (n) => Array.from({ length: n }, (_, i) => i) },
  {
    label: 'с разрывом 65535',
    make: (n) => {
      const h = Math.ceil(n / 2);
      return [...Array.from({ length: h }, (_, i) => i), RESTART, ...Array.from({ length: n - h }, (_, i) => h + i)];
    },
  },
  { label: 'задом наперёд', make: (n) => Array.from({ length: n }, (_, i) => n - 1 - i) },
];

export function PrimitiveAssemblyViz({ title }: { title?: string }) {
  const [vertices, setVertices] = useState<Vec2[]>(ZIGZAG);
  const [mode, setMode] = useState<Mode>('TRIANGLE_STRIP');
  const [useIdx, setUseIdx] = useState(false);
  const [idxText, setIdxText] = useState('0 1 2 3 4 5');
  const [cull, setCull] = useState<Cull>({ enabled: false, face: 'BACK', front: 'CCW' });
  const [hover, setHover] = useState<number | null>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const parsed = useMemo(() => parseIndices(idxText), [idxText]);
  const indices = useMemo(() => (useIdx && !parsed.bad ? parsed.indices : null), [useIdx, parsed]);
  const stream = indices ?? vertices.map((_, i) => i);
  const asm = useMemo(() => assemble(vertices, indices, mode, cull), [vertices, indices, mode, cull]);
  const realErr = useRealGl(canvas, vertices, indices, mode, cull);
  const pts = vertices.map(toSvg);

  const hot = hover !== null ? asm.prims[hover] : null;
  const posOwner = new Map<number, number[]>();
  asm.prims.forEach((p, i) => p.pos.forEach((pos) => posOwner.set(pos, [...(posOwner.get(pos) ?? []), i])));

  const onMove = (e: React.PointerEvent) => {
    if (drag === null || !svg.current) return;
    const m = svg.current.getScreenCTM();
    if (!m) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const clamp = (n: number) => Math.round(Math.max(-1, Math.min(1, n)) * 100) / 100;
    const v = { x: clamp(((pt.x - PAD) / S) * 2 - 1), y: clamp(1 - ((pt.y - PAD) / S) * 2) };
    setVertices((vs) => vs.map((old, i) => (i === drag ? v : old)));
  };

  const setCount = (n: number) => {
    setVertices((vs) => (n > vs.length ? [...vs, { x: 0.85, y: n % 2 ? 0.5 : -0.5 }] : vs.slice(0, n)));
  };

  const triCount = asm.prims.filter((p) => p.kind === 'tri').length;
  const culled = asm.prims.filter((p) => p.culled).length;
  const drawCode = indices
    ? `gl.drawElements(gl.${mode}, ${indices.length}, gl.UNSIGNED_SHORT, 0);`
    : `gl.drawArrays(gl.${mode}, 0, ${vertices.length});`;

  return (
    <figure className="viz pa-viz">
      <figcaption className="viz-title">{title ?? 'Сборщик примитивов: один поток вершин — семь способов собрать фигуры'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {MODES.map((m) => (
          <button key={m} role="tab" aria-selected={m === mode} className={`btn btn-ghost ${m === mode ? 'active' : ''}`} onClick={() => setMode(m)}>
            {m}
          </button>
        ))}
      </div>

      <div className="pa-controls">
        <div className="pa-row">
          <label className="pa-check">
            <input type="checkbox" checked={useIdx} onChange={(e) => setUseIdx(e.target.checked)} /> индексы (drawElements, Uint16Array)
          </label>
          {useIdx && (
            <>
              <input className="pa-idx" value={idxText} onChange={(e) => setIdxText(e.target.value)} aria-label="Буфер индексов" spellCheck={false} />
              {INDEX_PRESETS.map((p) => (
                <button key={p.label} className="btn btn-ghost btn-sm" onClick={() => setIdxText(p.make(vertices.length).join(' '))}>
                  {p.label}
                </button>
              ))}
            </>
          )}
        </div>
        {useIdx && parsed.bad && <div className="pa-err">Строка индексов: {parsed.bad}. Рисую без индексов.</div>}
        <div className="pa-row">
          <label className="pa-check">
            <input type="checkbox" checked={cull.enabled} onChange={(e) => setCull({ ...cull, enabled: e.target.checked })} /> enable(CULL_FACE)
          </label>
          <label className="pa-check">
            cullFace
            <select value={cull.face} onChange={(e) => setCull({ ...cull, face: e.target.value as CullFace })}>
              <option>BACK</option>
              <option>FRONT</option>
              <option>FRONT_AND_BACK</option>
            </select>
          </label>
          <label className="pa-check">
            frontFace
            <select value={cull.front} onChange={(e) => setCull({ ...cull, front: e.target.value as 'CCW' | 'CW' })}>
              <option>CCW</option>
              <option>CW</option>
            </select>
          </label>
          <span className="pa-muted">вершин: {vertices.length}</span>
          <button className="btn btn-ghost btn-sm" disabled={vertices.length <= 3} onClick={() => setCount(vertices.length - 1)}>
            −
          </button>
          <button className="btn btn-ghost btn-sm" disabled={vertices.length >= 8} onClick={() => setCount(vertices.length + 1)}>
            +
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setVertices(ZIGZAG)}>
            ↺ зигзаг
          </button>
        </div>
        <code className="pa-code">{drawCode}</code>
      </div>

      <div className="pa-body">
        <div className="pa-left">
          <svg
            ref={svg}
            viewBox={`0 0 ${S + 2 * PAD} ${S + 2 * PAD}`}
            className="pa-svg"
            onPointerMove={onMove}
            onPointerUp={() => setDrag(null)}
            onPointerLeave={() => setDrag(null)}
            role="img"
            aria-label="Собранные примитивы"
          >
            <defs>
              <marker id="pa-arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M0,1 L9,5 L0,9 z" fill="context-stroke" />
              </marker>
            </defs>
            <rect x={PAD} y={PAD} width={S} height={S} className="pa-clip" />
            <line x1={PAD} y1={PAD + S / 2} x2={PAD + S} y2={PAD + S / 2} className="pa-axis" />
            <line x1={PAD + S / 2} y1={PAD} x2={PAD + S / 2} y2={PAD + S} className="pa-axis" />
            {!asm.error &&
              asm.prims.map((p, i) => {
                const v = p.verts.map((k) => pts[k]);
                const isHot = hover === i;
                const dim = hover !== null && !isHot;
                if (p.kind === 'point')
                  return <circle key={i} cx={v[0].x} cy={v[0].y} r={isHot ? 13 : 10} className={`pa-pt ${dim ? 'pa-dim' : ''}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} />;
                if (p.kind === 'line')
                  return (
                    <polyline
                      key={i}
                      points={edgePath(v[0], v[1])}
                      className={`pa-line ${p.closing ? 'pa-closing' : ''} ${isHot ? 'pa-hot' : ''} ${dim ? 'pa-dim' : ''}`}
                      markerMid="url(#pa-arrow)"
                      onMouseEnter={() => setHover(i)}
                      onMouseLeave={() => setHover(null)}
                    />
                  );
                const c = { x: (v[0].x + v[1].x + v[2].x) / 3, y: (v[0].y + v[1].y + v[2].y) / 3 };
                const k = 0.72;
                const inner = v.map((q) => ({ x: c.x + (q.x - c.x) * k, y: c.y + (q.y - c.y) * k }));
                const cls = p.facing === 'degenerate' ? 'pa-degen' : p.culled ? 'pa-culled' : p.facing === 'front' ? 'pa-front' : 'pa-back';
                return (
                  <g key={i} className={`${cls} ${isHot ? 'pa-hot' : ''} ${dim ? 'pa-dim' : ''}`} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                    <polygon points={v.map((q) => `${q.x},${q.y}`).join(' ')} className="pa-tri" />
                    {[0, 1, 2].map((e) => (
                      <polyline key={e} points={edgePath(inner[e], inner[(e + 1) % 3])} className="pa-turn" markerMid="url(#pa-arrow)" />
                    ))}
                    <text x={c.x} y={c.y + 4} className="pa-tlabel">
                      △{i} {p.s !== undefined && (p.s > 0 ? '+' : p.s < 0 ? '−' : '0')}
                    </text>
                  </g>
                );
              })}
            {pts.map((q, i) => (
              <g
                key={i}
                className={`pa-vert ${hot?.verts.includes(i) ? 'pa-vhot' : ''} ${drag === i ? 'pa-drag' : ''}`}
                onPointerDown={(e) => {
                  (e.target as Element).setPointerCapture?.(e.pointerId);
                  setDrag(i);
                }}
              >
                <circle cx={q.x} cy={q.y} r={11} />
                <text x={q.x} y={q.y + 4}>
                  {i}
                </text>
              </g>
            ))}
          </svg>
          <div className="pa-muted pa-small">Вершины можно таскать мышью. Ось y смотрит вверх, как в clip space.</div>
        </div>

        <div className="pa-right">
          <div className="pa-sub">Настоящий WebGL2: тот же поток</div>
          <canvas ref={canvas} width={180} height={180} className="pa-canvas" aria-label="Результат в WebGL2" />
          {realErr && (
            <div className="pa-real">
              Chrome: <code>{indices ? 'drawElements' : 'drawArrays'}</code> → <b className={realErr === 'NO_ERROR' ? 'pa-ok' : 'pa-bad'}>{realErr}</b>
            </div>
          )}
          <div className="pa-legend">
            <span>
              <i className="pa-sw pa-sw-front" /> лицевой
            </span>
            <span>
              <i className="pa-sw pa-sw-back" /> задний
            </span>
            <span>
              <i className="pa-sw pa-sw-culled" /> отсечён
            </span>
          </div>
        </div>
      </div>

      <div className="pa-sub">Поток вершин — в таком порядке его читает сборщик</div>
      <div className="pa-stream">
        {stream.map((v, pos) => {
          const restart = indices !== null && v === RESTART;
          const owners = posOwner.get(pos) ?? [];
          const isHot = hot?.pos.includes(pos);
          const unused = asm.unused.includes(pos);
          return (
            <span
              key={pos}
              className={`pa-chip ${restart ? 'pa-chip-restart' : ''} ${unused ? 'pa-chip-unused' : ''} ${isHot ? 'pa-chip-hot' : ''}`}
              title={restart ? 'разрыв: сборка начинается заново' : unused ? 'не вошла ни в одну фигуру — отброшена без ошибки' : `входит в: ${owners.map((o) => `#${o}`).join(', ')}`}
            >
              <small>{pos}</small>
              {restart ? '65535 ✂' : v}
            </span>
          );
        })}
      </div>
      <div className="pa-muted pa-small">
        Сверху — позиция в потоке, крупно — номер вершины. ✂ — разрыв (в WebGL 2 всегда, даже в TRIANGLES), зачёркнуто — лишние вершины, которым не
        хватило пары или тройки.
      </div>

      {asm.error ? (
        <div className="pa-err">
          {indices ? 'drawElements' : 'drawArrays'} → {asm.error.error}: {asm.error.why} Не нарисовано ничего.
        </div>
      ) : (
        <>
          <div className="pa-sub">
            Собрано фигур: {asm.prims.length}{mode.startsWith('TRIANGLE') ? `, отсечено: ${culled}, до растеризатора дойдёт: ${drawnCount(asm)}` : ''}
          </div>
          <table className="pa-table">
            <thead>
              <tr>
                <th>#</th>
                <th>вершины</th>
                {triCount > 0 && <th>s = a.x·b.y − a.y·b.x</th>}
                <th>судьба</th>
              </tr>
            </thead>
            <tbody>
              {asm.prims.map((p, i) => (
                <tr key={i} className={hover === i ? 'pa-hot-row' : ''} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                  <td>{p.kind === 'tri' ? '△' : p.kind === 'line' ? '—' : '·'}{i}</td>
                  <td>
                    <code>{primText(p)}</code>
                    {p.swapped && <span className="pa-muted"> нечётный в полосе: первые две переставлены</span>}
                    {p.closing && <span className="pa-muted"> замыкает петлю</span>}
                    {asm.restarts.length > 0 && <span className="pa-muted"> (кусок {p.run + 1})</span>}
                  </td>
                  {triCount > 0 && <td>{p.s !== undefined ? fmtS(p.s) : ''}</td>}
                  <td className={p.culled ? 'pa-muted' : ''}>{fate(p, cull)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </figure>
  );
}
