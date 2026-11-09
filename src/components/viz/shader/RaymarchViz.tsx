import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_SCENE, march, sdScene, type MarchMode, type V } from './raymarch';

// Мир — в условных единицах, как координаты в шейдере; y вверх.
const W = 13;
const H = 7.5;
const S = 50; // пикселей SVG на единицу
const MAX_DIST = 14;
const FIXED_STEP = 0.45;
const OVER = 1.6;
const NAMES = ['пол', 'большой круг', 'коробку', 'малый круг', 'тонкую стенку'];

const PRESETS: { id: string; label: string; ro: V; aim: V }[] = [
  { id: 'hit', label: 'Прямо в круг', ro: [0.8, 4.4], aim: [7.6, 3.6] },
  { id: 'graze', label: 'Вскользь', ro: [0.6, 2.34], aim: [10, 2.34] },
  { id: 'wall', label: 'В тонкую стенку', ro: [0.7, 5.2], aim: [10, 5.2] },
  { id: 'miss', label: 'Мимо всего', ro: [0.8, 6.0], aim: [10, 7.4] },
];

const MODES: [MarchMode, string][] = [
  ['sphere', 'Sphere tracing'],
  ['fixed', 'Постоянный шаг'],
  ['over', `Завышенное расстояние ×${OVER}`],
];

const f2 = (n: number) => (Math.abs(n) < 0.005 && n !== 0 ? n.toExponential(1) : n.toFixed(2));
const sx = (x: number) => x * S;
const sy = (y: number) => (H - y) * S;
const dirOf = (ro: V, aim: V): V => {
  const dx = aim[0] - ro[0];
  const dy = aim[1] - ro[1];
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
};

/** Поле расстояний сцены как картинка: оранжевое — внутри, синие полосы — снаружи, линии каждые 0.5. */
function useFieldImage(): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    const k = 2; // одна точка картинки на 2×2 пикселя SVG — поле плавное, считается один раз
    const w = Math.round((W * S) / k);
    const h = Math.round((H * S) / k);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(w, h);
    const px = W / w; // ширина пикселя картинки в единицах мира
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const p: V = [(i + 0.5) * px, H - (j + 0.5) * px];
        const d = sdScene(DEFAULT_SCENE, p).d;
        const o = (j * w + i) * 4;
        // расстояние до ближайшей линии уровня (кратной 0.5) в единицах мира
        const band = Math.abs(((d / 0.5 + 0.5) % 1 + 1) % 1 - 0.5) * 0.5;
        const line = band < px * 0.9 ? 1 : 0;
        if (d < 0) {
          img.data.set([240, 150, 60, 150], o);
        } else {
          const fade = Math.max(0, 1 - d / 5);
          img.data.set([70, 120, 230, line ? 60 : 15 + 40 * fade], o);
        }
      }
    ctx.putImageData(img, 0, 0);
    setUrl(canvas.toDataURL());
  }, []);
  return url;
}

/**
 * Sphere tracing в 2D-срезе: камера и направление тянутся мышью; круги — «безопасный шаг» в каждой точке луча:
 * внутри круга радиусом d нет ни одной поверхности, поэтому на d можно шагнуть, ничего не пропустив.
 */
export function RaymarchViz({ title }: { title?: string }) {
  const [ro, setRo] = useState<V>(PRESETS[0].ro);
  const [rd, setRd] = useState<V>(dirOf(PRESETS[0].ro, PRESETS[0].aim));
  const [mode, setMode] = useState<MarchMode>('sphere');
  const [epsLog, setEpsLog] = useState(-2); // eps = 10^epsLog
  const [maxSteps, setMaxSteps] = useState(32);
  const [shown, setShown] = useState<number | null>(null);
  const [hover, setHover] = useState<V | null>(null);
  const drag = useRef<'ro' | 'aim' | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const field = useFieldImage();

  const eps = 10 ** epsLog;
  const result = useMemo(
    () => march(DEFAULT_SCENE, ro, rd, { eps, maxSteps, maxDist: MAX_DIST, mode, fixedStep: FIXED_STEP, over: OVER }),
    [ro, rd, eps, maxSteps, mode],
  );
  const total = result.steps.length;
  const k = Math.min(shown ?? total, total);
  const visible = result.steps.slice(0, k);
  const cur = visible[k - 1];
  const finished = k === total;
  const aim: V = [ro[0] + rd[0] * 1.4, ro[1] + rd[1] * 1.4];

  const toWorld = (e: React.PointerEvent): V => {
    const r = svgRef.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, H - ((e.clientY - r.top) / r.height) * H];
  };
  const clampV = (p: V): V => [Math.min(W - 0.2, Math.max(0.2, p[0])), Math.min(H - 0.2, Math.max(0.2, p[1]))];

  const onMove = (e: React.PointerEvent) => {
    const p = toWorld(e);
    setHover(p);
    if (drag.current === 'ro') {
      const np = clampV(p);
      setRo(np);
      setShown(null);
    } else if (drag.current === 'aim') {
      if (Math.hypot(p[0] - ro[0], p[1] - ro[1]) > 0.1) setRd(dirOf(ro, p));
      setShown(null);
    }
  };
  const startDrag = (which: 'ro' | 'aim') => (e: React.PointerEvent) => {
    drag.current = which;
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const rotate = (deg: number) => {
    const a = Math.atan2(rd[1], rd[0]) + (deg * Math.PI) / 180;
    setRd([Math.cos(a), Math.sin(a)]);
    setShown(null);
  };

  const hoverD = hover ? sdScene(DEFAULT_SCENE, hover) : null;
  const endP = result.steps[total - 1]?.p ?? ro;
  const farP: V = [ro[0] + rd[0] * MAX_DIST, ro[1] + rd[1] * MAX_DIST];

  let verdict: React.ReactNode;
  const last = result.steps[total - 1];
  if (result.end === 'hit')
    verdict = (
      <>
        <b>Попал</b> в {NAMES[last.id]} за {total - 1} {plural(total - 1)}: <code>t = {f2(result.t)}</code>,{' '}
        {mode === 'fixed' ? (
          <>
            точка уже <b>внутри</b> на <code>{f2(-last.d)}</code> — шаг перескочил границу, ошибка до длины шага
          </>
        ) : (
          <>
            до поверхности осталось <code>d = {f2(last.d)}</code> &lt; ε
          </>
        )}
      </>
    );
  else if (result.end === 'inside')
    verdict = (
      <>
        <b>Ошибка:</b> шаг завёл луч внутрь ({NAMES[last.id]}): <code>d = {f2(last.d)}</code>. Завышенное расстояние обещало пустоту, которой
        нет — на картинке будут дыры и «рябь».
      </>
    );
  else if (result.end === 'far')
    verdict = (
      <>
        <b>Мимо:</b> луч ушёл дальше <code>maxDist = {MAX_DIST}</code> за {total - 1} {plural(total - 1)} — пиксель получит цвет фона
        {mode !== 'sphere' && ' (а здесь мог быть объект — проверь режим sphere tracing)'}.
      </>
    );
  else
    verdict = (
      <>
        <b>Кончились шаги</b> ({maxSteps}): луч остановился на <code>t = {f2(result.t)}</code>, а до поверхности ещё{' '}
        <code>d = {f2(last.d)}</code>. Так бывает, когда луч идёт вскользь: d маленькое, шаги крошечные.
      </>
    );

  return (
    <figure className="viz sh-raymarch">
      <figcaption className="viz-title">{title ?? 'Sphere tracing в срезе сцены: шагать на расстояние до ближайшей поверхности'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {MODES.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={mode === id}
            className={`btn btn-ghost ${mode === id ? 'active' : ''}`}
            onClick={() => {
              setMode(id);
              setShown(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="sh-rm-presets">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setRo(p.ro);
              setRd(dirOf(p.ro, p.aim));
              setShown(null);
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="viz-scroll">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W * S} ${H * S}`}
          className="sh-raymarch-svg"
          onPointerMove={onMove}
          onPointerUp={() => (drag.current = null)}
          onPointerLeave={() => {
            drag.current = null;
            setHover(null);
          }}
          role="img"
          aria-label={`Луч из камеры: ${total - 1} шагов, итог — ${result.end}`}
        >
          {field && <image href={field} x={0} y={0} width={W * S} height={H * S} preserveAspectRatio="none" />}
          {DEFAULT_SCENE.map((s, i) =>
            s.kind === 'circle' ? (
              <circle key={i} cx={sx(s.c[0])} cy={sy(s.c[1])} r={s.r * S} className="sh-rm-shape" />
            ) : s.kind === 'box' ? (
              <rect key={i} x={sx(s.c[0] - s.b[0])} y={sy(s.c[1] + s.b[1])} width={2 * s.b[0] * S} height={2 * s.b[1] * S} className="sh-rm-shape" />
            ) : (
              <line key={i} x1={0} x2={W * S} y1={sy(s.y)} y2={sy(s.y)} className="sh-rm-shape" />
            ),
          )}
          <line x1={sx(ro[0])} y1={sy(ro[1])} x2={sx(farP[0])} y2={sy(farP[1])} className="sh-rm-ray" />
          {visible.map((st, i) =>
            st.step > 0 && mode !== 'fixed' ? (
              <circle key={`c${i}`} cx={sx(st.p[0])} cy={sy(st.p[1])} r={Math.max(0, st.d) * S} className={`sh-rm-safe ${i === k - 1 ? 'sh-rm-safe-cur' : ''}`} />
            ) : null,
          )}
          {visible.map((st, i) => {
            const next = result.steps[i + 1];
            return next && i < k - 1 ? (
              <line key={`s${i}`} x1={sx(st.p[0])} y1={sy(st.p[1])} x2={sx(next.p[0])} y2={sy(next.p[1])} className="sh-rm-step" />
            ) : null;
          })}
          {visible.map((st, i) => (
            <circle key={`p${i}`} cx={sx(st.p[0])} cy={sy(st.p[1])} r={i === k - 1 ? 4.5 : 3} className="sh-rm-point" />
          ))}
          {finished && (
            <circle
              cx={sx(endP[0])}
              cy={sy(endP[1])}
              r={8}
              className={result.end === 'hit' ? 'sh-rm-hit' : result.end === 'inside' ? 'sh-rm-bad' : 'sh-rm-miss'}
            />
          )}
          {hover && hoverD && !drag.current && (
            <g className="sh-rm-hover">
              <circle cx={sx(hover[0])} cy={sy(hover[1])} r={Math.abs(hoverD.d) * S} />
              <circle cx={sx(hover[0])} cy={sy(hover[1])} r={2.5} className="sh-rm-hover-dot" />
            </g>
          )}
          <line x1={sx(ro[0])} y1={sy(ro[1])} x2={sx(aim[0])} y2={sy(aim[1])} className="sh-rm-dir" />
          <circle
            cx={sx(aim[0])}
            cy={sy(aim[1])}
            r={8}
            className="sh-rm-aim"
            tabIndex={0}
            role="slider"
            aria-label={`Направление луча: ${Math.round((Math.atan2(rd[1], rd[0]) * 180) / Math.PI)}°. Стрелки поворачивают`}
            aria-valuenow={Math.round((Math.atan2(rd[1], rd[0]) * 180) / Math.PI)}
            onPointerDown={startDrag('aim')}
            onKeyDown={(e) => {
              const d = e.shiftKey ? 5 : 1;
              if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
                e.preventDefault();
                rotate(d);
              } else if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
                e.preventDefault();
                rotate(-d);
              }
            }}
          />
          <circle
            cx={sx(ro[0])}
            cy={sy(ro[1])}
            r={10}
            className="sh-rm-cam"
            tabIndex={0}
            role="slider"
            aria-label={`Камера: (${f2(ro[0])}, ${f2(ro[1])}). Стрелки двигают`}
            aria-valuenow={ro[0]}
            onPointerDown={startDrag('ro')}
            onKeyDown={(e) => {
              const d = e.shiftKey ? 0.5 : 0.1;
              const m: Record<string, V> = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] };
              if (m[e.key]) {
                e.preventDefault();
                setRo((r) => clampV([r[0] + m[e.key][0], r[1] + m[e.key][1]]));
                setShown(null);
              }
            }}
          />
          <text x={sx(ro[0])} y={sy(ro[1]) + 4} textAnchor="middle" className="sh-rm-cam-label">
            ro
          </text>
        </svg>
      </div>
      <div className="sh-rm-controls">
        <label className="shader-control">
          <span>Шаги на рисунке</span>
          <input type="range" min={1} max={total} value={k} onChange={(e) => setShown(Number(e.target.value))} />
          <code className="shader-control-value">
            {k} / {total}
          </code>
        </label>
        {mode !== 'fixed' && (
          <label className="shader-control">
            <span>ε (попадание)</span>
            <input type="range" min={-3} max={-0.3} step={0.1} value={epsLog} onChange={(e) => (setEpsLog(Number(e.target.value)), setShown(null))} />
            <code className="shader-control-value">{eps.toPrecision(2)}</code>
          </label>
        )}
        <label className="shader-control">
          <span>Лимит шагов</span>
          <input type="range" min={1} max={80} value={maxSteps} onChange={(e) => (setMaxSteps(Number(e.target.value)), setShown(null))} />
          <code className="shader-control-value">{maxSteps}</code>
        </label>
      </div>
      <div className="sh-raster-info">
        {cur && (
          <div>
            Точка {k - 1}: <code>t = {f2(cur.t)}</code>, <code>p = ro + rd·t = ({f2(cur.p[0])}, {f2(cur.p[1])})</code>, до сцены{' '}
            <code>d = {f2(cur.d)}</code>
            {cur.d >= 0 ? <> (ближе всего {NAMES[cur.id]})</> : null}
            {cur.step > 0 && (
              <>
                {' '}
                → шаг <code>{f2(cur.step)}</code>
                {mode === 'sphere' ? ' = d' : mode === 'over' ? ` = ${OVER}·d` : ' — постоянный, d не используется'}
              </>
            )}
          </div>
        )}
        {finished ? <div>{verdict}</div> : <div className="viz-note">Двигай ползунок «Шаги на рисунке» до конца — увидишь, чем закончится луч.</div>}
        {hover && hoverD && !drag.current ? (
          <div>
            Курсор ({f2(hover[0])}, {f2(hover[1])}): <code>d = {f2(hoverD.d)}</code> — {hoverD.d >= 0 ? 'в пунктирном круге пусто' : 'точка внутри фигуры'}
          </div>
        ) : (
          <div className="viz-note">Тяни камеру ro и кружок направления (или Tab и стрелки); наводи курсор на поле — увидишь d в любой точке.</div>
        )}
      </div>
      <div className="sh-pp-legend">
        <span>
          <i className="sh-key sh-key-inside" /> внутри фигур (d &lt; 0)
        </span>
        <span>
          <i className="sh-key sh-key-field" /> снаружи; линии — d = 0.5, 1, 1.5…
        </span>
        <span>
          <i className="sh-key sh-key-safe" /> круг безопасного шага
        </span>
      </div>
      <div className="viz-note">Схема: срез 3D-сцены плоскостью, в которой лежит луч. В шейдере то же самое делает каждый пиксель, только в 3D — шары вместо кругов.</div>
    </figure>
  );
}

function plural(n: number) {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return 'шаг';
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return 'шага';
  return 'шагов';
}
