import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import {
  brute,
  cellRange,
  eachNode,
  FIELD,
  grid,
  LAYOUTS,
  makeScene,
  pairCount,
  quadtree,
  query,
  sap,
  stepScene,
  type Body,
  type Layout,
  type Method,
  type QuadNode,
  type Straddle,
} from './broadphase';

// Урок 43/06: широкая фаза. Объекты летают по полю; переключатель способа — все пары, sweep and prune, сетка,
// quadtree. Сверху — сколько пар пришлось проверить каждым способом на этой же сцене; на поле — устройство способа
// и кандидаты выбранного объекта (щелчок по объекту).

const W = FIELD.w;
const H = FIELD.h;
const ROOT = { x: 0, y: 0, w: W, h: H };

const METHODS: { id: Method; label: string }[] = [
  { id: 'brute', label: 'все пары' },
  { id: 'sap', label: 'sweep and prune' },
  { id: 'grid', label: 'сетка' },
  { id: 'quad', label: 'quadtree' },
];

const fmt = (v: number) => v.toLocaleString('ru-RU');
const pct = (v: number, all: number) => {
  const p = (v / all) * 100;
  return (p >= 10 ? p.toFixed(0) : p >= 1 ? p.toFixed(1) : p.toFixed(2)).replace('.', ',') + ' %';
};

export function BroadPhaseViz({ title, method: method0 = 'grid', n: n0 = 200 }: { title?: string; method?: Method; n?: number }) {
  const [method, setMethod] = useState<Method>(method0);
  const [layout, setLayout] = useState<Layout>('uniform');
  const [n, setN] = useState(n0);
  const [cell, setCell] = useState(24);
  const [capacity, setCapacity] = useState(4);
  const [straddle, setStraddle] = useState<Straddle>('parent');
  const [playing, setPlaying] = useState(false);
  const [sel, setSel] = useState<number | null>(0);
  const [tick, setTick] = useState(0);
  const bodies = useRef<Body[]>(makeScene(n0, 'uniform'));
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const reset = (count: number, lay: Layout) => {
    bodies.current = makeScene(count, lay);
    setSel((s) => (s !== null && s < count ? s : 0));
    setTick((t) => t + 1);
  };

  useEffect(() => {
    if (!playing) return;
    let id = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      stepScene(bodies.current, dt);
      setTick((t) => t + 1);
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [playing]);

  const r = useMemo(() => {
    const b = bodies.current;
    const all = brute(b);
    const s = sap(b);
    const g = grid(b, cell);
    const q = quadtree(b, ROOT, capacity, 6, straddle);
    const inserts = [...g.cells.values()].reduce((sum, l) => sum + l.length, 0);
    return { all, s, g, q, inserts };
    // tick — сцена в ref поменялась
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, cell, capacity, straddle]);

  const hitSet = useMemo(() => {
    const s = new Set<number>();
    for (const [i, j] of r.all.pairs) s.add(i).add(j);
    return s;
  }, [r]);

  // Кандидаты выбранного объекта — с кем его сравнит выбранный способ.
  const cand = useMemo(() => {
    const out = new Set<number>();
    if (sel === null) return out;
    const b = bodies.current;
    const me = b[sel];
    if (!me) return out;
    if (method === 'brute') b.forEach((_, j) => j !== sel && out.add(j));
    else if (method === 'sap') b.forEach((o, j) => j !== sel && o.x < me.x + me.w && me.x < o.x + o.w && out.add(j));
    else if (method === 'grid') {
      const c = cellRange(me, cell);
      for (let cy = c.y0; cy <= c.y1; cy++) for (let cx = c.x0; cx <= c.x1; cx++) for (const j of r.g.cells.get(cx + ',' + cy) ?? []) if (j !== sel) out.add(j);
    } else if (straddle === 'parent') query(r.q.root, me, (j) => j !== sel && out.add(j));
    else eachNode(r.q.root, (nd) => nd.items.includes(sel) && nd.items.forEach((j) => j !== sel && out.add(j)));
    return out;
  }, [r, sel, method, cell, straddle]);

  // Рисование
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== W * dpr) {
      cv.width = W * dpr;
      cv.height = H * dpr;
    }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const css = getComputedStyle(cv);
    const v = (name: string, fb: string) => css.getPropertyValue(name).trim() || fb;
    const C = {
      bg: v('--bg-sunken', '#f4f4f5'),
      line: v('--border', '#d4d4d8'),
      dim: v('--text-3', '#a1a1aa'),
      text: v('--text', '#18181b'),
      hit: v('--fail', '#dc2626'),
      sel: v('--accent', '#2563eb'),
      cand: v('--info', '#0891b2'),
      up: v('--violet', '#7c3aed'),
    };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    const b = bodies.current;
    const me = sel !== null ? b[sel] : undefined;

    if (method === 'grid') {
      ctx.fillStyle = C.sel;
      for (const [key, list] of r.g.cells) {
        if (list.length < 2) continue;
        const [cx, cy] = key.split(',').map(Number);
        ctx.globalAlpha = Math.min(0.35, 0.06 * (list.length - 1));
        ctx.fillRect(cx * cell, cy * cell, cell, cell);
      }
      ctx.globalAlpha = 1;
      if (me) {
        const c = cellRange(me, cell);
        ctx.fillStyle = C.cand;
        ctx.globalAlpha = 0.18;
        ctx.fillRect(c.x0 * cell, c.y0 * cell, (c.x1 - c.x0 + 1) * cell, (c.y1 - c.y0 + 1) * cell);
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = cell; x < W; x += cell) (ctx.moveTo(Math.round(x) + 0.5, 0), ctx.lineTo(Math.round(x) + 0.5, H));
      for (let y = cell; y < H; y += cell) (ctx.moveTo(0, Math.round(y) + 0.5), ctx.lineTo(W, Math.round(y) + 0.5));
      ctx.stroke();
    } else if (method === 'quad') {
      const homes: QuadNode[] = [];
      eachNode(r.q.root, (nd) => sel !== null && nd.items.includes(sel) && homes.push(nd));
      const h = homes.sort((a, c) => c.depth - a.depth)[0];
      if (h) {
        ctx.fillStyle = C.cand;
        ctx.globalAlpha = 0.16;
        if (straddle === 'parent') ctx.fillRect(h.x, h.y, h.w, h.h);
        else eachNode(r.q.root, (nd) => nd.items.includes(sel!) && ctx.fillRect(nd.x, nd.y, nd.w, nd.h));
        ctx.globalAlpha = 1;
      }
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      eachNode(r.q.root, (nd) => ctx.strokeRect(nd.x + 0.5, nd.y + 0.5, nd.w - 1, nd.h - 1));
    } else if (method === 'sap' && me) {
      ctx.fillStyle = C.cand;
      ctx.globalAlpha = 0.14;
      ctx.fillRect(me.x, 0, me.w, H);
      ctx.globalAlpha = 1;
    } else if (method === 'brute' && me) {
      ctx.strokeStyle = C.dim;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      for (const o of b) (ctx.moveTo(me.x + me.w / 2, me.y + me.h / 2), ctx.lineTo(o.x + o.w / 2, o.y + o.h / 2));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Объекты, которые quadtree оставил в нелистовых узлах (на границе) — обведены.
    const upper = new Set<number>();
    if (method === 'quad' && straddle === 'parent') eachNode(r.q.root, (nd) => nd.kids && nd.items.forEach((i) => upper.add(i)));

    b.forEach((o, i) => {
      const isHit = hitSet.has(i);
      const isCand = cand.has(i) && method !== 'brute';
      ctx.fillStyle = i === sel ? C.sel : isHit ? C.hit : isCand ? C.cand : C.dim;
      ctx.globalAlpha = i === sel || isHit || isCand ? 0.95 : 0.6;
      ctx.fillRect(o.x, o.y, o.w, o.h);
      if (upper.has(i)) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = C.up;
        ctx.lineWidth = 2;
        ctx.strokeRect(o.x - 1.5, o.y - 1.5, o.w + 3, o.h + 3);
      }
    });
    ctx.globalAlpha = 1;
    if (me) {
      ctx.strokeStyle = C.text;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(me.x - 2.5, me.y - 2.5, me.w + 5, me.h + 5);
    }
  }, [r, method, cell, sel, cand, hitSet, straddle]);

  const pick = (e: RPointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    let best: number | null = null;
    let bd = 16 * 16;
    bodies.current.forEach((o, i) => {
      const dx = Math.max(o.x - x, 0, x - o.x - o.w);
      const dy = Math.max(o.y - y, 0, y - o.y - o.h);
      const d = dx * dx + dy * dy;
      if (d < bd) (bd = d), (best = i);
    });
    setSel(best);
  };

  const all = pairCount(n);
  const rows: { id: Method; label: string; checks: number; note: string }[] = [
    { id: 'brute', label: 'все пары', checks: r.all.checks, note: 'n(n−1)/2' },
    { id: 'sap', label: 'sweep and prune', checks: r.s.checks, note: 'пары с перекрытием по x' },
    { id: 'grid', label: `сетка ${cell} px`, checks: r.g.checks, note: `в ячейках с повторами ${fmt(r.g.raw)}` },
    { id: 'quad', label: `quadtree, ${capacity} в узле`, checks: r.q.checks, note: `${fmt(r.q.nodes)} узлов` },
  ];
  const hits = r.all.pairs.length;
  const cur = rows.find((x) => x.id === method)!;

  let explain = '';
  const me = sel !== null ? bodies.current[sel] : undefined;
  if (method === 'brute') explain = `Каждый объект сравнивается с каждым: ${fmt(n)} · ${fmt(n - 1)} / 2 = ${fmt(all)} проверок, из них пересечений ${fmt(hits)}.`;
  else if (method === 'sap')
    explain = `Объекты отсортированы по левому краю. Проверяются только пары, чьи тени на оси x перекрываются${me ? ' — для выбранного это все в голубой полосе' : ''}. Столбом (все в одной полосе x) способ почти не помогает.`;
  else if (method === 'grid')
    explain = `Ячейка ${cell} px: поле ${Math.ceil(W / cell)} × ${Math.ceil(H / cell)} ячеек, записей в ячейки ${fmt(r.inserts)} (объект на границе — в 2–4 ячейках). Проверяются пары внутри ячейки; одна пара в двух ячейках — один раз.`;
  else
    explain =
      straddle === 'parent'
        ? `Объект на границе детей остаётся в родителе (обведён) и проверяется со всеми объектами под ним — поэтому проверок много, особенно от объектов на центральных линиях.`
        : `Объект на границе кладётся во все листья, которые задевает; пары — внутри листьев, повторы отсекаются, как у сетки.`;

  return (
    <figure className="viz gm-bp">
      <figcaption className="viz-title">{title ?? 'Широкая фаза: сколько пар проверять'}</figcaption>

      <div className="gm-fs-controls">
        <div className="mp-tabs" role="group" aria-label="Способ">
          {METHODS.map((m) => (
            <button key={m.id} className={`btn btn-ghost ${method === m.id ? 'active' : ''}`} aria-pressed={method === m.id} onClick={() => setMethod(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        <div className="mp-tabs" role="group" aria-label="Расстановка объектов">
          <span className="gm-fs-label">Объекты</span>
          {LAYOUTS.map((l) => (
            <button
              key={l.id}
              className={`btn btn-ghost ${layout === l.id ? 'active' : ''}`}
              aria-pressed={layout === l.id}
              onClick={() => {
                setLayout(l.id);
                reset(n, l.id);
              }}
            >
              {l.label}
            </button>
          ))}
        </div>
        <label className="gm-fs-check">
          n
          <input
            type="range"
            min={50}
            max={1000}
            step={50}
            value={n}
            onChange={(e) => {
              const v = Number(e.target.value);
              setN(v);
              reset(v, layout);
            }}
            aria-label="Число объектов"
          />
          <span className="gm-sat-num">{n}</span>
        </label>
        {method === 'grid' && (
          <label className="gm-fs-check">
            ячейка
            <input type="range" min={8} max={128} step={8} value={cell} onChange={(e) => setCell(Number(e.target.value))} aria-label="Размер ячейки, px" />
            <span className="gm-sat-num">{cell} px</span>
          </label>
        )}
        {method === 'quad' && (
          <>
            <label className="gm-fs-check">
              в узле до
              <input type="range" min={1} max={16} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} aria-label="Объектов в узле до деления" />
              <span className="gm-sat-num">{capacity}</span>
            </label>
            <label className="gm-fs-check">
              на границе:
              <select className="gm-bp-select" value={straddle} onChange={(e) => setStraddle(e.target.value as Straddle)} aria-label="Куда класть объект на границе узлов">
                <option value="parent">остаётся в родителе</option>
                <option value="leaves">во все листья</option>
              </select>
            </label>
          </>
        )}
        <button className="btn btn-ghost" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>
          {playing ? '⏸ стоп' : '▶ движение'}
        </button>
      </div>

      <div className="gm-bp-body">
        <canvas
          ref={canvasRef}
          className="gm-bp-canvas"
          style={{ aspectRatio: `${W} / ${H}` }}
          onPointerDown={pick}
          role="img"
          aria-label={`${n} объектов, способ «${METHODS.find((m) => m.id === method)!.label}»: ${fmt(cur.checks)} проверок пар, пересечений ${hits}`}
        />
        <div className="gm-sat-side">
          <table className="gm-sat-table gm-bp-table">
            <thead>
              <tr>
                <th>способ</th>
                <th>проверок пар</th>
                <th>от всех</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className={row.id === method ? 'sel' : ''} onClick={() => setMethod(row.id)}>
                  <th>
                    <button className="gm-ecs-ent" onClick={() => setMethod(row.id)} aria-pressed={row.id === method}>
                      {row.label}
                    </button>
                    <div className="gm-bp-note">{row.note}</div>
                  </th>
                  <td>{fmt(row.checks)}</td>
                  <td>{pct(row.checks, all)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="viz-note gm-bp-hits">
            Пересекаются на самом деле: <b>{fmt(hits)}</b> пар — их находит каждый способ. Остальные проверки — «зря»:{' '}
            {fmt(cur.checks - hits)} у выбранного способа.
          </p>
        </div>
      </div>
      <p className="viz-note">{explain}</p>
      <p className="viz-note gm-bp-legend">
        <span className="gm-bp-key sel" /> выбранный (щёлкни любой объект) <span className="gm-bp-key cand" /> его кандидаты — с ними его сравнят{' '}
        <span className="gm-bp-key hit" /> пересекаются{method === 'quad' && straddle === 'parent' ? <> <span className="gm-bp-key up" /> лежит не в листе</> : null}
        {me && method !== 'brute' ? ` · у выбранного кандидатов ${cand.size} из ${n - 1}` : ''}
      </p>
    </figure>
  );
}
