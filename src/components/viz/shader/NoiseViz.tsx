import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  brightness,
  FADE_FORMULA,
  noise1,
  noise1In,
  noise2,
  nodeContribution,
  type Fade,
  type Kind,
  type Noise1,
  type V,
} from './noise';

// Урок 42/10: как из случайных чисел в узлах решётки получается плавный шум.
// 1D — график шума и под ним графики первой и второй производной: видно, где кривая сглаживания оставляет
// излом (скачок n′) и где — скачок кривизны (скачок n″). 2D — картинка шума, решётка, числа или стрелки в узлах,
// под курсором — клетка с весами четырёх углов и вклад каждого; режим «вклад узла» показывает один узел отдельно.

type Dim = 1 | 2;
type View = 'sum' | 0 | 1 | 2 | 3;

const KIND_LABEL: Record<Kind, string> = { value: 'Value noise', gradient: 'Gradient noise (Перлин)' };
const FADE_LABEL: Record<Fade, string> = { step: 'ступеньки', linear: 'линейная', smooth: '3t² − 2t³', quintic: '6t⁵ − 15t⁴ + 10t³' };
const FADES: Fade[] = ['step', 'linear', 'smooth', 'quintic'];
const CORNER_NAME = ['левый нижний', 'правый нижний', 'левый верхний', 'правый верхний'];
const CORNER_SHORT = ['↙ (0,0)', '↘ (1,0)', '↖ (0,1)', '↗ (1,1)'];

const f3 = (x: number) => (Math.abs(x) < 0.0005 ? '0.000' : x.toFixed(3).replace('-', '−'));

// ───────────── 1D ─────────────

const N1 = 8; // узлов на графике: 0..8
const L1 = 40; // отступ слева
const U1 = 72; // пикселей на единицу x
const W1 = L1 + N1 * U1 + 16;
const MAIN_H = 210;
const STRIP_H = 72;
const GAP = 14;
const H1 = MAIN_H + 2 * (STRIP_H + GAP) + 8;

function useCurves(kind: Kind, k: Fade) {
  return useMemo(() => {
    const cells: Noise1[][] = [];
    for (let i = 0; i < N1; i++) {
      const row: Noise1[] = [];
      for (let s = 0; s <= 60; s++) row.push(noise1In(kind, k, i, s / 60));
      cells.push(row);
    }
    // скачки в узлах 1..N1−1: предел слева (f = 1 в клетке i−1) против предела справа (f = 0 в клетке i)
    const jumps = Array.from({ length: N1 - 1 }, (_, j) => {
      const i = j + 1;
      const Lf = noise1In(kind, k, i - 1, 1);
      const Rt = noise1In(kind, k, i, 0);
      return { i, L: Lf, R: Rt };
    });
    const max1 = Math.max(1e-9, ...cells.flat().map((q) => Math.abs(q.d1)));
    const max2 = Math.max(1e-9, ...cells.flat().map((q) => Math.abs(q.d2)));
    return { cells, jumps, max1, max2 };
  }, [kind, k]);
}

function Noise1D({ kind, k }: { kind: Kind; k: Fade }) {
  const [x, setX] = useState(3.42);
  const svgRef = useRef<SVGSVGElement>(null);
  const { cells, jumps, max1, max2 } = useCurves(kind, k);
  const lo = kind === 'value' ? -0.05 : -0.62;
  const hi = kind === 'value' ? 1.05 : 0.62;
  const X = (v: number) => L1 + v * U1;
  const Ym = (v: number) => 8 + ((hi - v) / (hi - lo)) * (MAIN_H - 16);
  const strip = (row: number, max: number) => {
    const top = MAIN_H + GAP + row * (STRIP_H + GAP);
    return (v: number) => top + STRIP_H / 2 - (v / max) * (STRIP_H / 2 - 4);
  };
  const Y1 = strip(0, max1);
  const Y2 = strip(1, max2);
  const r = noise1(kind, k, x);
  const eps = 1e-9;

  const path = (get: (q: Noise1) => number, Y: (v: number) => number) =>
    cells
      .map((row, i) => row.map((q, s) => `${s ? 'L' : 'M'}${X(i + s / 60).toFixed(1)},${Y(get(q)).toFixed(1)}`).join(' '))
      .join(' ');

  const onMove = (e: PointerEvent) => {
    const rc = svgRef.current!.getBoundingClientRect();
    const v = (((e.clientX - rc.left) / rc.width) * W1 - L1) / U1;
    setX(Math.min(N1 - 0.001, Math.max(0, v)));
  };
  const onKey = (e: KeyboardEvent) => {
    const st = e.shiftKey ? 0.25 : 0.02;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      setX((v) => Math.min(N1 - 0.001, Math.max(0, v + (e.key === 'ArrowLeft' ? -st : st))));
    }
  };

  const jumpMarks = (key: 'n' | 'd1' | 'd2', Y: (v: number) => number) =>
    jumps
      .filter((j) => Math.abs(j.L[key] - j.R[key]) > eps)
      .map((j) => (
        <g key={`${key}${j.i}`}>
          <line x1={X(j.i)} x2={X(j.i)} y1={Y(j.L[key])} y2={Y(j.R[key])} className="sh-noise-jump" />
          <circle cx={X(j.i)} cy={Y(j.L[key])} r={3.5} className="sh-noise-jump-dot" />
          <circle cx={X(j.i)} cy={Y(j.R[key])} r={3.5} className="sh-noise-jump-dot" />
        </g>
      ));
  const nJ = (key: 'n' | 'd1' | 'd2') => jumps.filter((j) => Math.abs(j.L[key] - j.R[key]) > eps).length;

  const ci = r.i;
  const lines: { code: string; note?: string }[] = [
    { code: `i = floor(x) = ${ci}, t = fract(x) = ${f3(r.f)}`, note: 'номер клетки и положение в ней' },
    { code: `${FADE_FORMULA[k]} = ${f3(r.u)}`, note: k === 'step' ? 'без смешивания' : 'сглаженная доля' },
  ];
  if (kind === 'value') {
    lines.push({ code: `a = hash(${ci}) = ${f3(r.a)}, b = hash(${ci + 1}) = ${f3(r.b)}`, note: 'случайные числа в узлах' });
    lines.push({ code: `n = mix(a, b, u) = ${f3(r.a)} + (${f3(r.b)} − ${f3(r.a)})·${f3(r.u)} = ${f3(r.n)}` });
  } else {
    lines.push({ code: `g0 = 2·hash(${ci}) − 1 = ${f3(r.a)}, g1 = 2·hash(${ci + 1}) − 1 = ${f3(r.b)}`, note: 'случайные наклоны в узлах' });
    lines.push({ code: `левая прямая g0·t = ${f3(r.left)}, правая g1·(t − 1) = ${f3(r.right)}`, note: 'каждый узел «тянет» свою прямую' });
    lines.push({ code: `n = mix(${f3(r.left)}, ${f3(r.right)}, ${f3(r.u)}) = ${f3(r.n)}` });
  }
  lines.push({ code: `n′ = ${f3(r.d1)}, n″ = ${f3(r.d2)}`, note: 'скорость и кривизна графика в этой точке' });

  return (
    <>
      <div className="viz-scroll">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W1} ${H1}`}
          className="sh-fplot-svg sh-noise-svg1"
          onPointerMove={onMove}
          onPointerDown={onMove}
          role="img"
          aria-label={`1D ${KIND_LABEL[kind]}, ${FADE_LABEL[k]}: в x = ${f3(x)} значение ${f3(r.n)}`}
        >
          {/* клетки и узлы */}
          {Array.from({ length: N1 + 1 }, (_, i) => (
            <g key={i}>
              <line x1={X(i)} x2={X(i)} y1={4} y2={H1 - 4} className="sh-fplot-grid" />
              <text x={X(i)} y={MAIN_H - 1} textAnchor="middle" className="sh-fplot-tick">
                {i}
              </text>
            </g>
          ))}
          <rect x={X(ci)} y={4} width={U1} height={H1 - 8} className="sh-noise-cell1" />
          <line x1={X(0)} x2={X(N1)} y1={Ym(0)} y2={Ym(0)} className="sh-fplot-axis" />
          {kind === 'value' && <line x1={X(0)} x2={X(N1)} y1={Ym(1)} y2={Ym(1)} className="sh-fplot-one" />}
          <text x={L1 - 6} y={Ym(0) + 4} textAnchor="end" className="sh-fplot-tick">
            0
          </text>
          {kind === 'value' && (
            <text x={L1 - 6} y={Ym(1) + 4} textAnchor="end" className="sh-fplot-tick">
              1
            </text>
          )}

          {/* что смешиваем в клетке курсора */}
          {kind === 'value' ? (
            <>
              <line x1={X(ci)} x2={X(ci + 1)} y1={Ym(r.a)} y2={Ym(r.a)} className="sh-noise-guide" />
              <line x1={X(ci)} x2={X(ci + 1)} y1={Ym(r.b)} y2={Ym(r.b)} className="sh-noise-guide sh-noise-guide-b" />
            </>
          ) : (
            <>
              <line x1={X(ci)} x2={X(ci + 1)} y1={Ym(0)} y2={Ym(r.a)} className="sh-noise-guide" />
              <line x1={X(ci)} x2={X(ci + 1)} y1={Ym(-r.b)} y2={Ym(0)} className="sh-noise-guide sh-noise-guide-b" />
            </>
          )}

          <path d={path((q) => q.n, Ym)} className="sh-fplot-curve" />
          {jumpMarks('n', Ym)}

          {/* узлы: значения или наклоны */}
          {Array.from({ length: N1 + 1 }, (_, i) => {
            const q = noise1(kind, k, i);
            if (kind === 'value') return <circle key={i} cx={X(i)} cy={Ym(q.a)} r={5} className="sh-noise-node" />;
            const g = q.a;
            const d = 0.32;
            return (
              <g key={i}>
                <line x1={X(i - d)} x2={X(i + d)} y1={Ym(-g * d)} y2={Ym(g * d)} className="sh-noise-slope" />
                <circle cx={X(i)} cy={Ym(0)} r={4} className="sh-noise-node" />
              </g>
            );
          })}

          {/* производные */}
          {(['d1', 'd2'] as const).map((key, row) => {
            const Y = row ? Y2 : Y1;
            const top = MAIN_H + GAP + row * (STRIP_H + GAP);
            const max = row ? max2 : max1;
            return (
              <g key={key}>
                <rect x={X(0)} y={top} width={N1 * U1} height={STRIP_H} className="sh-fplot-band-frame" />
                <line x1={X(0)} x2={X(N1)} y1={Y(0)} y2={Y(0)} className="sh-fplot-grid" />
                <text x={L1 - 6} y={top + STRIP_H / 2 + 4} textAnchor="end" className="sh-noise-strip-label">
                  {row ? 'n″' : 'n′'}
                </text>
                <text x={X(0) + 4} y={top + 11} className="sh-fplot-tick">
                  ±{max < 1e-6 ? '0' : max.toFixed(2)}
                </text>
                {max > 1e-6 && <path d={path((q) => q[key], Y)} className={`sh-fplot-curve sh-noise-d${row + 1}`} />}
                {jumpMarks(key, Y)}
              </g>
            );
          })}

          <line x1={X(x)} x2={X(x)} y1={4} y2={H1 - 4} className="sh-fplot-probe" />
          <circle
            cx={X(x)}
            cy={Ym(r.n)}
            r={6}
            className="sh-fplot-dot sh-noise-probe1"
            tabIndex={0}
            role="slider"
            aria-label={`x = ${f3(x)}. Стрелки влево и вправо двигают`}
            aria-valuemin={0}
            aria-valuemax={N1}
            aria-valuenow={x}
            onKeyDown={onKey}
          />
        </svg>
      </div>
      <div className="sh-raster-info">
        <ol className="sh-sdf-steps">
          {lines.map((l, i) => (
            <li key={i}>
              <code>{l.code}</code>
              {l.note && <span className="sh-sdf-note"> — {l.note}</span>}
            </li>
          ))}
        </ol>
        <div>
          В узлах:{' '}
          {nJ('n') ? (
            <b className="sh-fplot-warn">скачет само значение — ступеньки</b>
          ) : nJ('d1') ? (
            <b className="sh-fplot-warn">излом: n′ скачет ({nJ('d1')} из {N1 - 1} узлов)</b>
          ) : nJ('d2') ? (
            <span>
              n′ непрерывна (изломов нет), но <b className="sh-fplot-warn">n″ скачет</b> — кривизна меняется рывком
            </span>
          ) : (
            <b>непрерывны и n′, и n″</b>
          )}
          .
        </div>
        <div className="viz-note">Води курсором по графику (или Tab до точки и стрелки ← →). Красные точки — скачок в узле: слева и справа от узла разные значения.</div>
      </div>
      <div className="sh-pp-legend">
        <span>
          <i className="sh-key sh-key-noise-node" /> {kind === 'value' ? 'случайное число в узле' : 'узел (значение 0) и наклон g'}
        </span>
        <span>
          <i className="sh-key sh-key-noise-guide" /> {kind === 'value' ? 'a и b — что смешиваем' : 'прямые g0·t и g1·(t − 1)'}
        </span>
        <span>
          <i className="sh-key sh-key-noise-jump" /> скачок в узле
        </span>
      </div>
    </>
  );
}

// ───────────── 2D ─────────────

const XW = 6;
const YH = 4;
const S = 100;
const W2 = XW * S;
const H2 = YH * S;
const IMG_K = 3;
const sx = (x: number) => x * S;
const sy = (y: number) => (YH - y) * S;

function useImage(kind: Kind, k: Fade, node: V | null) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const iw = Math.round(W2 / IMG_K);
    const ih = Math.round(H2 / IMG_K);
    const canvas = document.createElement('canvas');
    canvas.width = iw;
    canvas.height = ih;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(iw, ih);
    for (let j = 0; j < ih; j++)
      for (let i = 0; i < iw; i++) {
        const p: V = [((i + 0.5) / iw) * XW, YH - ((j + 0.5) / ih) * YH];
        const n = node ? nodeContribution(kind, k, node, p) : noise2(kind, k, p).n;
        const v = Math.round(255 * brightness(kind, n));
        const o = (j * iw + i) * 4;
        img.data[o] = v;
        img.data[o + 1] = v;
        img.data[o + 2] = v;
        img.data[o + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
    setUrl(canvas.toDataURL());
  }, [kind, k, node?.[0], node?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
  return url;
}

function Noise2D({ kind, k }: { kind: Kind; k: Fade }) {
  const [p, setP] = useState<V>([2.3, 1.6]);
  const [view, setView] = useState<View>('sum');
  const svgRef = useRef<SVGSVGElement>(null);
  const r = noise2(kind, k, p);
  const sel = view === 'sum' ? null : r.corners[view].node;
  const url = useImage(kind, k, sel);

  const onMove = (e: PointerEvent) => {
    const rc = svgRef.current!.getBoundingClientRect();
    const x = ((e.clientX - rc.left) / rc.width) * XW;
    const y = YH - ((e.clientY - rc.top) / rc.height) * YH;
    setP([Math.min(XW - 0.001, Math.max(0, x)), Math.min(YH - 0.001, Math.max(0, y))]);
  };
  const onKey = (e: KeyboardEvent) => {
    const st = e.shiftKey ? 0.25 : 0.02;
    const m: Record<string, V> = { ArrowLeft: [-st, 0], ArrowRight: [st, 0], ArrowUp: [0, st], ArrowDown: [0, -st] };
    if (m[e.key]) {
      e.preventDefault();
      setP((q) => [Math.min(XW - 0.001, Math.max(0, q[0] + m[e.key][0])), Math.min(YH - 0.001, Math.max(0, q[1] + m[e.key][1]))]);
    }
  };

  const nodes: V[] = [];
  for (let y = 0; y <= YH; y++) for (let x = 0; x <= XW; x++) nodes.push([x, y]);
  const showGradients = kind === 'gradient';
  const arrow = 0.38;

  return (
    <>
      <div className="mp-tabs" role="tablist" aria-label="Что показать на картинке">
        <button role="tab" aria-selected={view === 'sum'} className={`btn btn-ghost btn-sm ${view === 'sum' ? 'active' : ''}`} onClick={() => setView('sum')}>
          Шум целиком
        </button>
        {[0, 1, 2, 3].map((c) => (
          <button
            key={c}
            role="tab"
            aria-selected={view === c}
            className={`btn btn-ghost btn-sm ${view === c ? 'active' : ''}`}
            onClick={() => setView(c as View)}
          >
            Вклад узла {CORNER_SHORT[c]}
          </button>
        ))}
      </div>
      <div className="viz-scroll">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W2} ${H2}`}
          className="sh-sdf-svg sh-noise-svg2"
          onPointerMove={onMove}
          onPointerDown={onMove}
          role="img"
          aria-label={`2D ${KIND_LABEL[kind]}, ${FADE_LABEL[k]}: в точке (${f3(p[0])}, ${f3(p[1])}) значение ${f3(r.n)}`}
        >
          {url && <image href={url} x={0} y={0} width={W2} height={H2} preserveAspectRatio="none" />}
          {Array.from({ length: XW + 1 }, (_, i) => (
            <line key={`x${i}`} x1={sx(i)} x2={sx(i)} y1={0} y2={H2} className="sh-noise-grid" />
          ))}
          {Array.from({ length: YH + 1 }, (_, i) => (
            <line key={`y${i}`} x1={0} x2={W2} y1={sy(i)} y2={sy(i)} className="sh-noise-grid" />
          ))}
          {sel && <rect x={sx(sel[0] - 1)} y={sy(sel[1] + 1)} width={2 * S} height={2 * S} className="sh-noise-support" />}
          <rect x={sx(r.i[0])} y={sy(r.i[1] + 1)} width={S} height={S} className="sh-noise-cell2" />

          {nodes.map((q) => {
            const key = `${q[0]},${q[1]}`;
            if (!showGradients) {
              const v = noise2('value', k, q).corners[0].value;
              return <circle key={key} cx={sx(q[0])} cy={sy(q[1])} r={6} className="sh-noise-vnode" style={{ fill: `rgb(${255 * v} ${255 * v} ${255 * v})` }} />;
            }
            const g = noise2('gradient', k, q).corners[0].g!;
            const ex = sx(q[0] + g[0] * arrow);
            const ey = sy(q[1] + g[1] * arrow);
            const ang = Math.atan2(-g[1], g[0]);
            const h = 7;
            return (
              <g key={key}>
                <line x1={sx(q[0])} y1={sy(q[1])} x2={ex} y2={ey} className="sh-noise-arrow" />
                <path
                  d={`M${ex},${ey} L${ex - h * Math.cos(ang - 0.45)},${ey - h * Math.sin(ang - 0.45)} L${ex - h * Math.cos(ang + 0.45)},${ey - h * Math.sin(ang + 0.45)} Z`}
                  className="sh-noise-arrow-head"
                />
                <circle cx={sx(q[0])} cy={sy(q[1])} r={3} className="sh-noise-gnode" />
              </g>
            );
          })}

          {/* вес каждого угла — радиус кольца; линия от угла к точке — вектор f − c */}
          {r.corners.map((c, idx) => (
            <g key={idx} className={view === idx ? 'sh-noise-corner-sel' : ''}>
              <line x1={sx(c.node[0])} y1={sy(c.node[1])} x2={sx(p[0])} y2={sy(p[1])} className="sh-noise-rel" />
              <circle cx={sx(c.node[0])} cy={sy(c.node[1])} r={5 + 22 * c.w} className="sh-noise-weight" />
            </g>
          ))}
          <circle
            cx={sx(p[0])}
            cy={sy(p[1])}
            r={6}
            className="sh-sdf-p"
            tabIndex={0}
            role="slider"
            aria-label={`Точка p: (${f3(p[0])}, ${f3(p[1])}). Стрелки двигают`}
            aria-valuenow={p[0]}
            onKeyDown={onKey}
          />
        </svg>
      </div>
      <div className="sh-raster-info">
        <div>
          <code>
            p = ({f3(p[0])}, {f3(p[1])})
          </code>
          : клетка <code>i = floor(p) = ({r.i[0]}, {r.i[1]})</code>, внутри <code>f = fract(p) = ({f3(r.f[0])}, {f3(r.f[1])})</code>, сглаженные доли{' '}
          <code>
            u = ({f3(r.u[0])}, {f3(r.u[1])})
          </code>
          .
        </div>
        <div className="viz-scroll">
          <table className="sh-noise-table">
            <thead>
              <tr>
                <th>угол</th>
                {kind === 'value' ? (
                  <th>число в узле</th>
                ) : (
                  <>
                    <th>направление g</th>
                    <th>f − угол</th>
                    <th>dot(g, f − угол)</th>
                  </>
                )}
                <th>вес</th>
                <th>вклад</th>
              </tr>
            </thead>
            <tbody>
              {r.corners.map((c, idx) => (
                <tr key={idx} className={view === idx ? 'sh-noise-row-sel' : ''}>
                  <td>
                    {CORNER_NAME[idx]} ({c.node[0]}, {c.node[1]})
                  </td>
                  {kind === 'value' ? (
                    <td>
                      <code>{f3(c.value)}</code>
                    </td>
                  ) : (
                    <>
                      <td>
                        <code>
                          ({f3(c.g![0])}, {f3(c.g![1])})
                        </code>
                      </td>
                      <td>
                        <code>
                          ({f3(c.rel[0])}, {f3(c.rel[1])})
                        </code>
                      </td>
                      <td>
                        <code>{f3(c.value)}</code>
                      </td>
                    </>
                  )}
                  <td>
                    <code>
                      {c.c[0] ? 'u.x' : '(1 − u.x)'}·{c.c[1] ? 'u.y' : '(1 − u.y)'} = {f3(c.w)}
                    </code>
                  </td>
                  <td>
                    <code>{f3(c.contrib)}</code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div>
          Сумма вкладов = <code>{f3(r.n)}</code> — то же, что{' '}
          <code>
            mix(mix(a, b, u.x), mix(c, d, u.x), u.y) = mix({f3(r.bottom)}, {f3(r.top)}, {f3(r.u[1])})
          </code>
          . На экране — яркость <code>{kind === 'value' ? 'n' : '0.5 + n'}</code> = <code>{f3(brightness(kind, r.n))}</code>.
        </div>
        <div className="viz-note">
          Наводи курсор на картинку (или Tab до точки и стрелки). Кольца в углах клетки — веса: чем ближе точка к углу, тем больше кольцо.
          {view !== 'sum' && ' Сейчас на картинке только вклад одного узла: он влияет лишь на четыре клетки вокруг себя (рамка).'}
        </div>
      </div>
      <div className="sh-pp-legend">
        <span>
          <i className="sh-key sh-key-noise-cell" /> клетка под курсором
        </span>
        <span>
          <i className="sh-key sh-key-noise-weight" /> вес угла
        </span>
        {kind === 'gradient' && (
          <span>
            <i className="sh-key sh-key-noise-arrow" /> случайное направление в узле
          </span>
        )}
      </div>
    </>
  );
}

export function NoiseViz({
  dim: dim0 = 1,
  kind: kind0 = 'value',
  fade: fade0 = 'smooth',
  dims = [1, 2],
  kinds = ['value', 'gradient'],
  fades = FADES,
  title,
}: {
  dim?: Dim;
  kind?: Kind;
  fade?: Fade;
  dims?: Dim[];
  kinds?: Kind[];
  fades?: Fade[];
  title?: string;
}) {
  const [dim, setDim] = useState<Dim>(dim0);
  const [kind, setKind] = useState<Kind>(kind0);
  const [k, setK] = useState<Fade>(fade0);

  return (
    <figure className="viz sh-noise">
      <figcaption className="viz-title">{title ?? 'Шум из случайных узлов: наведи курсор — видно, из чего складывается значение'}</figcaption>
      <div className="sh-fplot-groups">
        {dims.length > 1 && (
          <div className="sh-fplot-group">
            <span className="sh-fplot-group-label">Размерность</span>
            <div className="mp-tabs" role="tablist" aria-label="Размерность">
              {dims.map((d) => (
                <button key={d} role="tab" aria-selected={dim === d} className={`btn btn-ghost btn-sm ${dim === d ? 'active' : ''}`} onClick={() => setDim(d)}>
                  {d}D
                </button>
              ))}
            </div>
          </div>
        )}
        {kinds.length > 1 && (
          <div className="sh-fplot-group">
            <span className="sh-fplot-group-label">Что лежит в узлах</span>
            <div className="mp-tabs" role="tablist" aria-label="Вид шума">
              {kinds.map((q) => (
                <button key={q} role="tab" aria-selected={kind === q} className={`btn btn-ghost btn-sm ${kind === q ? 'active' : ''}`} onClick={() => setKind(q)}>
                  {KIND_LABEL[q]}
                </button>
              ))}
            </div>
          </div>
        )}
        {fades.length > 1 && (
          <div className="sh-fplot-group">
            <span className="sh-fplot-group-label">Кривая сглаживания u(t)</span>
            <div className="mp-tabs" role="tablist" aria-label="Кривая сглаживания">
              {fades.map((q) => (
                <button key={q} role="tab" aria-selected={k === q} className={`btn btn-ghost btn-sm ${k === q ? 'active' : ''}`} onClick={() => setK(q)}>
                  {FADE_LABEL[q]}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      {dim === 1 ? <Noise1D kind={kind} k={k} /> : <Noise2D kind={kind} k={k} />}
    </figure>
  );
}
