// 38/02: какие пиксели закрашивает отрезок. Концы тянутся мышью (прилипают к центрам пикселей), режимы —
// наивная y = kx + b, DDA, Брезенхэм, Ву. Поверх клеток — идеальная линия. Для DDA, Брезенхэма и Ву шаги
// «◀ ▶» идут по длинной оси: подсвечен пиксель шага и его расчёт (d, 2m, 2M — для Брезенхэма; t, q, f и доли
// 1 − f, f — для Ву). Модель — lineraster.ts (тест lineraster.test.ts).

import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { hasGaps, rasterLine, shortAxisError, type LineMode, type Pt } from './lineraster';

const W = 14;
const H = 10;
const S = 24;

const MODES: { id: LineMode; title: string; text: string }[] = [
  { id: 'naive', title: 'наивная y = kx + b', text: 'Цикл по x от x0 до x1, y = round(k·x + b). Пологие отрезки — хорошо; крутые — дырки; вертикаль даёт NaN; справа налево цикл не выполняется.' },
  { id: 'dda', title: 'DDA', text: 'Шаги по длинной оси: steps = max(|Δx|, |Δy|), каждая точка считается от начала и округляется до ближайшего пикселя.' },
  { id: 'bresenham', title: 'Брезенхэм', text: 'Те же пиксели на целых числах: одна решающая переменная d. Шаг по длинной оси — d += 2m; если d ≥ 0, ещё и шаг по короткой — d −= 2M.' },
  { id: 'wu', title: 'Ву (сглаживание)', text: 'На каждом шаге по длинной оси — два пикселя по обе стороны идеальной линии: доли 1 − f и f, в сумме 1.' },
];

const PRESETS: { label: string; a: Pt; b: Pt }[] = [
  { label: '(1, 1) → (9, 4)', a: [1, 1], b: [9, 4] },
  { label: 'крутой (1, 1) → (4, 9)', a: [1, 1], b: [4, 9] },
  { label: 'вертикаль (5, 1) → (5, 9)', a: [5, 1], b: [5, 9] },
  { label: 'справа налево (9, 4) → (1, 1)', a: [9, 4], b: [1, 1] },
  { label: 'посередине (0, 0) → (2, 1)', a: [0, 0], b: [2, 1] },
];

const num = (v: number, d = 3) => {
  const r = +v.toFixed(d);
  return (r < 0 ? '−' : '') + String(Math.abs(r)).replace('.', ',');
};
const pt = (p: Pt | { x: number; y: number }) => (Array.isArray(p) ? `(${p[0]}, ${p[1]})` : `(${p.x}, ${p.y})`);

export function LineRasterViz({ title }: { title?: string }) {
  const [mode, setMode] = useState<LineMode>('bresenham');
  const [a, setA] = useState<Pt>([1, 1]);
  const [b, setB] = useState<Pt>([9, 4]);
  const [stepRaw, setStep] = useState<number | null>(null); // null — все шаги
  const drag = useRef<'a' | 'b' | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const r = rasterLine(mode, a, b);
  const M = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
  const stepped = mode !== 'naive';
  const step = stepped && stepRaw !== null ? Math.min(stepRaw, M) : null;

  const cellAt = (e: ReactPointerEvent): Pt => {
    const rect = svg.current!.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * W);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * H);
    return [Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y))];
  };
  const onDown = (e: ReactPointerEvent) => {
    const c = cellAt(e);
    const da = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const db = Math.hypot(c[0] - b[0], c[1] - b[1]);
    drag.current = da <= db ? 'a' : 'b';
    (e.target as Element).setPointerCapture?.(e.pointerId);
    onMove(e);
  };
  const onMove = (e: ReactPointerEvent) => {
    if (!drag.current) return;
    const c = cellAt(e);
    const cur = drag.current === 'a' ? a : b;
    if (c[0] === cur[0] && c[1] === cur[1]) return;
    (drag.current === 'a' ? setA : setB)(c);
    setStep(null);
  };
  const onUp = () => {
    drag.current = null;
  };

  // какие пиксели показывать: при шагах — только до текущего шага по длинной оси
  const visible = (() => {
    if (step === null) return r.pixels;
    if (r.wu) return r.wu.slice(0, step + 1).flatMap((s) => (s.f > 0 ? [s.a, s.b] : [s.a]));
    return r.pixels.slice(0, step + 1);
  })();
  const hot = (() => {
    if (step === null) return [];
    if (r.wu) return r.wu[step].f > 0 ? [r.wu[step].a, r.wu[step].b] : [r.wu[step].a];
    return [r.pixels[step]];
  })();

  const fill = mode === 'naive' ? 'lr-naive' : mode === 'dda' ? 'lr-dda' : mode === 'bresenham' ? 'lr-bres' : 'lr-wu';
  const need = M + 1;
  const gaps = hasGaps(r.pixels);
  const maxErr = mode === 'wu' ? null : r.pixels.reduce((m, p) => Math.max(m, shortAxisError(p, a, b)), 0);

  const goStep = (s: number | null) => setStep(s === null ? null : Math.max(0, Math.min(M, s)));

  return (
    <figure className="viz line-raster-viz">
      <figcaption className="viz-title">{title ?? 'Отрезок на сетке пикселей: тяни концы'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {MODES.map((m) => (
          <button key={m.id} role="tab" aria-selected={mode === m.id} className={`btn btn-ghost ${mode === m.id ? 'active' : ''}`} onClick={() => { setMode(m.id); setStep(null); }}>
            {m.title}
          </button>
        ))}
      </div>
      <p className="pl-text">{MODES.find((m) => m.id === mode)!.text}</p>

      <div className="lr-body">
        <div>
          <svg
            ref={svg}
            className="pl-svg lr-svg"
            viewBox={`0 0 ${W * S} ${H * S}`}
            role="img"
            aria-label={`Отрезок ${pt(a)} → ${pt(b)}, закрашено пикселей: ${r.pixels.length}`}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <rect className="pl-bg" x={0} y={0} width={W * S} height={H * S} />
            {visible.map((p, i) => (
              <rect key={`${p.x},${p.y},${i}`} className={fill} x={p.x * S} y={p.y * S} width={S} height={S} opacity={mode === 'wu' ? Math.max(0.06, p.a) : 1} />
            ))}
            {r.nanCorner && (
              <g>
                <rect className="lr-nan" x={0} y={0} width={S} height={S} />
                <text className="pl-label lr-cell-text" x={S / 2} y={S / 2 + 3} textAnchor="middle">NaN</text>
              </g>
            )}
            <g className="pl-grid" aria-hidden="true">
              {Array.from({ length: W + 1 }, (_, x) => <line key={`v${x}`} x1={x * S} y1={0} x2={x * S} y2={H * S} />)}
              {Array.from({ length: H + 1 }, (_, y) => <line key={`h${y}`} x1={0} y1={y * S} x2={W * S} y2={y * S} />)}
            </g>
            {Array.from({ length: W }, (_, x) => (
              <text key={`cx${x}`} className="lr-axis" x={(x + 0.5) * S} y={8} textAnchor="middle">{x}</text>
            ))}
            {Array.from({ length: H - 1 }, (_, y) => (
              <text key={`cy${y}`} className="lr-axis" x={3} y={(y + 1.5) * S + 3}>{y + 1}</text>
            ))}
            {hot.map((p) => (
              <rect key={`hot${p.x},${p.y}`} className="pl-hover" x={p.x * S + 1} y={p.y * S + 1} width={S - 2} height={S - 2} />
            ))}
            {mode === 'wu' && step !== null &&
              hot.map((p) => (
                <text key={`t${p.x},${p.y}`} className="pl-label pl-halo lr-cell-text" x={(p.x + 0.5) * S} y={(p.y + 0.5) * S + 3} textAnchor="middle">
                  {Math.round(255 * p.a)}
                </text>
              ))}
            {mode === 'dda' && step !== null && r.dda && (
              <circle
                className="lr-exact"
                cx={(a[0] + (r.dda.steps ? ((b[0] - a[0]) * step) / r.dda.steps : 0) + 0.5) * S}
                cy={(a[1] + (r.dda.steps ? ((b[1] - a[1]) * step) / r.dda.steps : 0) + 0.5) * S}
                r={3}
              />
            )}
            <line className="lr-ideal" x1={(a[0] + 0.5) * S} y1={(a[1] + 0.5) * S} x2={(b[0] + 0.5) * S} y2={(b[1] + 0.5) * S} />
            {([['A', a], ['B', b]] as const).map(([n, p]) => (
              <g key={n}>
                <circle className={`lr-end lr-end-${n}`} cx={(p[0] + 0.5) * S} cy={(p[1] + 0.5) * S} r={6} />
                <text className="pl-label pl-halo" x={(p[0] + 0.5) * S + 8} y={(p[1] + 0.5) * S - 7}>
                  {n} {pt(p)}
                </text>
              </g>
            ))}
          </svg>
          <p className="pl-small">Белая линия — идеальный отрезок между центрами пикселей. Ряды идут сверху вниз, как в ImageData.</p>
        </div>

        <div className="pl-numbers">
          <table className="pl-table">
            <tbody>
              <tr><th>отрезок</th><td>{pt(a)} → {pt(b)}</td></tr>
              <tr><th>пикселей</th><td>{mode === 'wu' ? `${r.pixels.length} (по 1–2 на шаг, шагов ${need})` : `${r.pixels.length} из нужных ${need}`}</td></tr>
              {mode !== 'wu' && (
                <tr><th>без дырок</th><td className={gaps || r.pixels.length < need ? 'lr-bad' : 'lr-ok'}>{gaps || r.pixels.length < need ? '✗ нет' : '✓ да'}</td></tr>
              )}
              {maxErr !== null && r.pixels.length > 0 && (
                <tr><th>дальше всего от идеала</th><td className={maxErr > 0.5 + 1e-9 ? 'lr-bad' : ''}>{num(maxErr)} пикс. по короткой оси</td></tr>
              )}
              {mode === 'naive' && (
                <tr><th>k, b</th><td>k = {Number.isFinite((b[1] - a[1]) / (b[0] - a[0])) ? num((b[1] - a[1]) / (b[0] - a[0])) : String((b[1] - a[1]) / (b[0] - a[0]))}</td></tr>
              )}
              {r.dda && (
                <tr><th>steps, dx, dy</th><td>{r.dda.steps}, {num(r.dda.dx)}, {num(r.dda.dy)}</td></tr>
              )}
              {r.bres && (
                <>
                  <tr><th>M, m</th><td>{r.bres.M}, {r.bres.m} — длинная ось {r.bres.steep ? 'y (крутой)' : 'x'}</td></tr>
                  <tr><th>2m, 2M</th><td>+{2 * r.bres.m}, −{2 * r.bres.M}</td></tr>
                  <tr><th>sx, sy</th><td>{r.bres.sx > 0 ? '+1' : '−1'}, {r.bres.sy > 0 ? '+1' : '−1'}</td></tr>
                </>
              )}
              {r.wu && (
                <tr><th>t на шаге i</th><td>i · m / M, m = {Math.min(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))}, M = {M}</td></tr>
              )}
            </tbody>
          </table>
          {mode === 'naive' && r.note && <p className="lr-note">{r.note}</p>}

          {stepped && (
            <>
              <div className="pl-nav lr-nav">
                <button className="btn btn-ghost" onClick={() => goStep(step === null ? 0 : step - 1)} disabled={step === 0} aria-label="Предыдущий шаг">◀</button>
                <span className="pl-small">{step === null ? `все шаги (0…${M})` : `шаг i = ${step} из ${M}`}</span>
                <button className="btn btn-ghost" onClick={() => goStep(step === null ? 0 : step + 1)} disabled={step === M} aria-label="Следующий шаг">▶</button>
                <button className="btn btn-ghost" onClick={() => goStep(null)} disabled={step === null}>все</button>
              </div>
              <StepText mode={mode} r={r} step={step} a={a} b={b} />
            </>
          )}

          <div className="mp-presets lr-presets">
            {PRESETS.map((p) => (
              <button key={p.label} className="btn btn-ghost" onClick={() => { setA(p.a); setB(p.b); setStep(null); }}>
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}

function StepText({ mode, r, step, a, b }: { mode: LineMode; r: ReturnType<typeof rasterLine>; step: number | null; a: Pt; b: Pt }) {
  if (mode === 'bresenham' && r.bres) {
    const { steps, M, m } = r.bres;
    return (
      <>
        <div className="lr-chain" aria-label="Цепочка значений d">
          <span className="pl-small">d:</span>
          {[steps[0]?.d, ...steps.map((s) => s.next)].map((d, i) => (
            <span key={i} className={`lr-d ${step !== null && (i === step || i === step + 1) ? (i === step ? 'lr-d-now' : 'lr-d-next') : ''}`}>
              {num(d)}
            </span>
          ))}
        </div>
        {step === null ? (
          <p className="pl-hint">Старт: d = 2m − M = {2 * m} − {M} = {num(2 * m - M)}. Нажми ▶ — пиксели пойдут по одному.</p>
        ) : (
          (() => {
            const s = steps[step];
            return (
              <p className="pl-hint">
                Пиксель <b>{pt(s)}</b>, d = {num(s.d)}.{' '}
                {s.shift
                  ? `d ≥ 0 — следующий пиксель сдвинется и по короткой оси: d = ${num(s.d)} − ${2 * M} + ${2 * m} = ${num(s.next)}.`
                  : `d < 0 — по короткой оси остаёмся: d = ${num(s.d)} + ${2 * m} = ${num(s.next)}.`}
                {s.d === 0 && ' Ноль — идеальная линия в следующем столбце ровно посередине между пикселями; ≥ выбирает тот, что ближе к концу.'}
                {step === M && ' Это последний пиксель — конец отрезка.'}
              </p>
            );
          })()
        )}
      </>
    );
  }
  if (mode === 'wu' && r.wu) {
    if (step === null) return <p className="pl-hint">Яркость клетки — её доля. Нажми ▶: на каждом шаге видно t, его целую часть q и дробную f.</p>;
    const s = r.wu[step];
    const M = r.wu.length - 1;
    const m = Math.min(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    return (
      <p className="pl-hint">
        t = {step} · {m} / {M || 1} = {num(s.t)}, q = {s.q}, f = {num(s.f)}.<br />
        {pt(s.a)}: 1 − f = {num(s.a.a)} → {Math.round(255 * s.a.a)}
        {s.f > 0 ? <>; {pt(s.b)}: f = {num(s.f)} → {Math.round(255 * s.f)}</> : <> — линия ровно в центре пикселя, второй не нужен.</>}
        <br />
        Сумма долей: {num(s.a.a + s.f)}.
      </p>
    );
  }
  if (mode === 'dda' && r.dda) {
    if (step === null) return <p className="pl-hint">Нажми ▶: на каждом шаге — точная точка (кружок) и пиксель, в который она округлилась.</p>;
    const { steps } = r.dda;
    const ex = steps ? a[0] + ((b[0] - a[0]) * step) / steps : a[0];
    const ey = steps ? a[1] + ((b[1] - a[1]) * step) / steps : a[1];
    const p = r.pixels[step];
    return (
      <p className="pl-hint">
        Точная точка ({num(ex)}; {num(ey)}) → пиксель <b>{pt(p)}</b> (Math.round по каждой оси).
      </p>
    );
  }
  return null;
}
