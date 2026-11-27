// 38/07: что значит байт в пикселе. Вкладки: «градиент» — смешать два цвета в байтах и в свете, кривая sRGB;
// «размытие» — та же ошибка при усреднении соседей; «HDR» — экспозиция и три кривые тональной компрессии.
// Модель — colorspace.ts (тест colorspace.test.ts).

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  CURVES, HDR_SCENE, PAIRS, blurImage, blurPixel, blurSource, byteToLight, gammaToLinear, lightToByte,
  mixBoth, toneCurve, toneMap, type Curve, type Image, type Rgb,
} from './colorspace';

type Tab = 'mix' | 'blur' | 'hdr';

const TABS: { id: Tab; title: string }[] = [
  { id: 'mix', title: 'градиент' },
  { id: 'blur', title: 'размытие' },
  { id: 'hdr', title: 'HDR и экспозиция' },
];

const num = (v: number, d = 3) => {
  const r = +v.toFixed(d);
  return (r < 0 ? '−' : '') + String(Math.abs(r)).replace('.', ',');
};
const css = (c: Rgb) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const bytes = (c: Rgb) => `(${c.join(', ')})`;
const lights = (c: Rgb, d = 3) => `(${c.map((x) => num(x, d)).join('; ')})`;
const pct = (l: number) => `${num(l * 100, 1)} %`;

function Swatch({ c }: { c: Rgb }) {
  return <span className="csp-swatch" style={{ background: css(c) }} />;
}

/** Доля 0…1 по горизонтали элемента под указателем. */
const fracX = (e: ReactPointerEvent) => {
  const r = e.currentTarget.getBoundingClientRect();
  return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
};

/* ---------- градиент ---------- */

function Strip({ a, b, t, space, onPick }: { a: Rgb; b: Rgb; t: number; space: 'srgb' | 'linear'; onPick: (t: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const W = 256;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(W, 1);
    for (let x = 0; x < W; x++) img.data.set([...mixBoth(a, b, x / (W - 1))[space], 255], x * 4);
    ctx.putImageData(img, 0, 0);
  }, [a, b, space]);
  const pick = (e: ReactPointerEvent) => onPick(Math.round(fracX(e) * 100) / 100);
  return (
    <div className="csp-strip" onPointerDown={pick} onPointerMove={(e) => (e.buttons || e.pointerType === 'mouse') && pick(e)}>
      <canvas ref={ref} width={W} height={1} />
      <span className="csp-marker" style={{ left: `${t * 100}%` }} />
    </div>
  );
}

function CurvePlot({ points }: { points: { light: number; byte: number; cls: string; label: string }[] }) {
  const W = 220, H = 150, P = 26;
  const X = (l: number) => P + l * (W - P - 8);
  const Y = (b: number) => H - P - (b / 255) * (H - P - 8);
  const path = (f: (b: number) => number) =>
    Array.from({ length: 52 }, (_, i) => i * 5).concat(255).map((b, i) => `${i ? 'L' : 'M'}${X(f(b)).toFixed(1)},${Y(b).toFixed(1)}`).join('');
  return (
    <svg className="csp-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Кривая sRGB: по горизонтали свет, по вертикали байт">
      <rect className="csp-plot-bg" x={P} y={8} width={W - P - 8} height={H - P - 8} />
      {[0.25, 0.5, 0.75].map((l) => <line key={l} className="csp-grid" x1={X(l)} x2={X(l)} y1={8} y2={H - P} />)}
      {[64, 128, 192].map((b) => <line key={b} className="csp-grid" x1={P} x2={W - 8} y1={Y(b)} y2={Y(b)} />)}
      <path className="csp-line-naive" d={`M${X(0)},${Y(0)}L${X(1)},${Y(255)}`} />
      <path className="csp-line-gamma" d={path((b) => gammaToLinear(b / 255))} />
      <path className="csp-line-srgb" d={path(byteToLight)} />
      {points.map((p) => (
        <g key={p.cls}>
          <line className={`csp-guide ${p.cls}`} x1={X(p.light)} x2={X(p.light)} y1={Y(p.byte)} y2={H - P} />
          <line className={`csp-guide ${p.cls}`} x1={P} x2={X(p.light)} y1={Y(p.byte)} y2={Y(p.byte)} />
          <circle className={`csp-dot ${p.cls}`} cx={X(p.light)} cy={Y(p.byte)} r={3.5} />
          <text className="csp-axis" x={P - 3} y={Y(p.byte) + 3} textAnchor="end">{p.byte}</text>
        </g>
      ))}
      <text className="csp-axis" x={P} y={H - P + 11} textAnchor="middle">0</text>
      <text className="csp-axis" x={X(0.5)} y={H - P + 11} textAnchor="middle">0,5</text>
      <text className="csp-axis" x={X(1)} y={H - P + 11} textAnchor="middle">1</text>
      <text className="csp-axis" x={X(0.5)} y={H - 2} textAnchor="middle">свет</text>
      <text className="csp-axis" x={P - 3} y={14} textAnchor="end">255</text>
    </svg>
  );
}

function MixTab() {
  const [pair, setPair] = useState(PAIRS[0]);
  const [t, setT] = useState(0.5);
  const m = mixBoth(pair.a, pair.b, t);
  // точка канала, который меняется сильнее всего: у пар урока это R
  const ch = [0, 1, 2].reduce((best, i) => (Math.abs(pair.b[i] - pair.a[i]) > Math.abs(pair.b[best] - pair.a[best]) ? i : best), 0);
  const chName = 'RGB'[ch];

  return (
    <>
      <div className="mp-tabs csp-row" role="group" aria-label="Пара цветов">
        {PAIRS.map((p) => (
          <button key={p.id} className={`btn btn-ghost ${pair.id === p.id ? 'active' : ''}`} aria-pressed={pair.id === p.id} onClick={() => setPair(p)}>
            {p.title}
          </button>
        ))}
      </div>
      <div className="csp-body">
        <div className="csp-main">
          <div className="pl-small">смешали байты: a + (b − a) · t</div>
          <Strip a={pair.a} b={pair.b} t={t} space="srgb" onPick={setT} />
          <div className="pl-small">смешали свет: в линейное → смешать → обратно в sRGB</div>
          <Strip a={pair.a} b={pair.b} t={t} space="linear" onPick={setT} />
          <label className="pl-slider csp-slider">
            <span>t = {num(t, 2)} (тяни по полоскам или здесь)</span>
            <input type="range" min={0} max={1} step={0.01} value={t} onChange={(e) => setT(Number(e.target.value))} />
          </label>
        </div>
        <figure className="csp-side">
          <CurvePlot
            points={[
              { light: byteToLight(m.srgb[ch]), byte: m.srgb[ch], cls: 'csp-p-srgb', label: 'байты' },
              { light: m.light[ch], byte: m.linear[ch], cls: 'csp-p-lin', label: 'свет' },
            ]}
          />
          <figcaption className="pl-small">
            <span className="csp-key csp-k-srgb" /> sRGB точно <span className="csp-key csp-k-gamma" /> степень 2,2{' '}
            <span className="csp-key csp-k-naive" /> «байт = свет»; точки — канал {chName}
          </figcaption>
        </figure>
      </div>
      <div className="uvp-scroll">
        <table className="uvp-table csp-table">
          <tbody>
            <tr><th>концы, байты</th><td><Swatch c={pair.a} /> {bytes(pair.a)} → <Swatch c={pair.b} /> {bytes(pair.b)}</td></tr>
            <tr className="csp-r-srgb"><th>смешали байты</th><td><Swatch c={m.srgb} /> <b>{bytes(m.srgb)}</b> — света в {chName}: {pct(byteToLight(m.srgb[ch]))}</td></tr>
            <tr><th>концы, свет</th><td>{lights(m.lightA)} → {lights(m.lightB)}</td></tr>
            <tr><th>смешали свет</th><td>{lights(m.light)}</td></tr>
            <tr className="csp-r-lin"><th>обратно в байты</th><td><Swatch c={m.linear} /> <b>{bytes(m.linear)}</b> — света в {chName}: {pct(m.light[ch])}</td></tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------- размытие ---------- */

function PixelCanvas({ img, label, pick, onPick }: { img: Image; label: string; pick: [number, number]; onPick: (p: [number, number]) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const out = ctx.createImageData(img.width, img.height);
    out.data.set(img.data);
    ctx.putImageData(out, 0, 0);
  }, [img]);
  const choose = (e: ReactPointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * img.width);
    const y = Math.floor(((e.clientY - r.top) / r.height) * img.height);
    onPick([Math.max(0, Math.min(img.width - 1, x)), Math.max(0, Math.min(img.height - 1, y))]);
  };
  return (
    <div className="csp-pic">
      <div className="pl-small">{label}</div>
      <div className="uvp-stack">
        <canvas ref={ref} width={img.width} height={img.height} />
        <svg viewBox={`0 0 ${img.width} ${img.height}`} role="img" aria-label={`${label}, выбран пиксель (${pick[0]}, ${pick[1]})`} onPointerMove={choose} onPointerDown={choose}>
          <rect className="uvp-pick" strokeWidth={0.35} x={pick[0]} y={pick[1]} width={1} height={1} />
        </svg>
      </div>
    </div>
  );
}

function BlurTab() {
  const [r, setR] = useState(1);
  const [pick, setPick] = useState<[number, number]>([10, 12]);
  const src = useMemo(blurSource, []);
  const inBytes = useMemo(() => blurImage(src, r, 'srgb'), [src, r]);
  const inLight = useMemo(() => blurImage(src, r, 'linear'), [src, r]);
  const p = blurPixel(src, pick[0], pick[1], r);

  // одинаковые соседи — одной строкой со счётом
  const groups = new Map<string, { c: Rgb; n: number }>();
  for (const c of p.samples) {
    const k = c.join(',');
    groups.set(k, { c, n: (groups.get(k)?.n ?? 0) + 1 });
  }
  const n = p.samples.length;

  return (
    <>
      <div className="mp-tabs csp-row" role="group" aria-label="Радиус размытия">
        <span className="pl-small">окно:</span>
        {[0, 1, 2, 3].map((k) => (
          <button key={k} className={`btn btn-ghost ${r === k ? 'active' : ''}`} aria-pressed={r === k} onClick={() => setR(k)}>
            {2 * k + 1} × {2 * k + 1}
          </button>
        ))}
      </div>
      <div className="csp-pics">
        <PixelCanvas img={src} label="картинка" pick={pick} onPick={setPick} />
        <PixelCanvas img={inBytes} label="среднее байтов" pick={pick} onPick={setPick} />
        <PixelCanvas img={inLight} label="среднее света" pick={pick} onPick={setPick} />
      </div>
      <p className="pl-hint csp-note">
        Слева полосы и шахматка через пиксель: издалека (прищурься) они сливаются в цвет с половиной света — как нижняя
        картинка, а не средняя. Тонкая белая полоса справа при среднем байтов тускнеет и сужается.
      </p>
      <p className="pl-text">
        Пиксель <b>({pick[0]}; {pick[1]})</b>, окно {2 * r + 1} × {2 * r + 1} = {n} соседей
      </p>
      <div className="uvp-scroll">
        <table className="uvp-table csp-table">
          <tbody>
            <tr>
              <th>соседи</th>
              <td>
                {[...groups.values()].map(({ c, n: k }) => (
                  <span key={c.join()} className="csp-group"><Swatch c={c} /> {bytes(c)} × {k}</span>
                ))}
              </td>
            </tr>
            <tr className="csp-r-srgb">
              <th>среднее байтов</th>
              <td><Swatch c={p.srgb} /> <b>{bytes(p.srgb)}</b> — это {lights(p.srgb.map(byteToLight) as Rgb, 2)} света</td>
            </tr>
            <tr>
              <th>среднее света</th>
              <td>{lights(p.light)}</td>
            </tr>
            <tr className="csp-r-lin">
              <th>обратно в байты</th>
              <td><Swatch c={p.linear} /> <b>{bytes(p.linear)}</b></td>
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}

/* ---------- HDR ---------- */

const MAX_X = 8;

function HdrPlot({ curve, ev, probe, onProbe }: { curve: Curve; ev: number; probe: number; onProbe: (x: number) => void }) {
  const W = 420, H = 190, L = 30, R = 10, T = 10, B = 30;
  const X = (x: number) => L + (Math.min(x, MAX_X) / MAX_X) * (W - L - R);
  const Y = (y: number) => H - B - y * (H - T - B);
  const path = (c: Curve) =>
    Array.from({ length: 161 }, (_, i) => (i / 160) * MAX_X).map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(toneCurve(c, x)).toFixed(1)}`).join('');
  const k = 2 ** ev;
  const move = (e: ReactPointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    onProbe(Math.round(Math.min(MAX_X, Math.max(0, ((px - L) / (W - L - R)) * MAX_X)) * 20) / 20);
  };
  return (
    <svg className="csp-hdr-plot" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Кривые тональной компрессии: по горизонтали свет сцены, по вертикали свет на экране" onPointerDown={move} onPointerMove={(e) => (e.buttons || e.pointerType === 'mouse') && move(e)}>
      <rect className="csp-plot-bg" x={L} y={T} width={W - L - R} height={H - T - B} />
      {[1, 2, 4, 6].map((x) => <line key={x} className="csp-grid" x1={X(x)} x2={X(x)} y1={T} y2={H - B} />)}
      {[0.5].map((y) => <line key={y} className="csp-grid" x1={L} x2={W - R} y1={Y(y)} y2={Y(y)} />)}
      {CURVES.filter((c) => c.id !== curve).map((c) => <path key={c.id} className={`csp-tone csp-tone-${c.id}`} d={path(c.id)} />)}
      <path className={`csp-tone csp-tone-${curve} csp-tone-on`} d={path(curve)} />
      {HDR_SCENE.map((it, i) => {
        const x = Math.max(...it.color) * k;
        return (
          <g key={it.name}>
            <line className="csp-item" x1={X(x)} x2={X(x)} y1={H - B} y2={Y(toneCurve(curve, x))} />
            <text className="csp-axis csp-item-label" x={X(x)} y={T + 9 + i * 11} textAnchor={X(x) > W - 70 ? 'end' : 'start'} dx={X(x) > W - 70 ? -3 : 3}>
              {it.name}{x > MAX_X ? ` → ${num(x, 1)}` : ''}
            </text>
          </g>
        );
      })}
      <line className="csp-probe" x1={X(probe)} x2={X(probe)} y1={T} y2={H - B} />
      <circle className="csp-probe-dot" cx={X(probe)} cy={Y(toneCurve(curve, probe))} r={3.5} />
      {[0, 1, 2, 4, 6, 8].map((x) => <text key={x} className="csp-axis" x={X(x)} y={H - B + 12} textAnchor="middle">{x}</text>)}
      <text className="csp-axis" x={L - 4} y={Y(1) + 3} textAnchor="end">1</text>
      <text className="csp-axis" x={L - 4} y={Y(0.5) + 3} textAnchor="end">0,5</text>
      <text className="csp-axis" x={L - 4} y={Y(0) + 3} textAnchor="end">0</text>
      <text className="csp-axis" x={(L + W - R) / 2} y={H - 3} textAnchor="middle">свет сцены после экспозиции</text>
    </svg>
  );
}

function HdrStrip({ curve, ev }: { curve: Curve; ev: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const W = 256;
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(W, 1);
    for (let x = 0; x < W; x++) {
      const v = toneMap([(x / (W - 1)) * MAX_X, (x / (W - 1)) * MAX_X, (x / (W - 1)) * MAX_X], curve, ev).bytes;
      img.data.set([...v, 255], x * 4);
    }
    ctx.putImageData(img, 0, 0);
  }, [curve, ev]);
  return (
    <div className="csp-strip csp-strip-thin">
      <canvas ref={ref} width={W} height={1} />
    </div>
  );
}

function HdrTab() {
  const [curve, setCurve] = useState<Curve>('reinhard');
  const [ev, setEv] = useState(0);
  const [probe, setProbe] = useState(1);
  const info = CURVES.find((c) => c.id === curve)!;

  return (
    <>
      <div className="pl-controls csp-row">
        <div className="mp-tabs csp-tight" role="group" aria-label="Кривая тональной компрессии">
          {CURVES.map((c) => (
            <button key={c.id} className={`btn btn-ghost ${curve === c.id ? 'active' : ''}`} aria-pressed={curve === c.id} onClick={() => setCurve(c.id)}>
              <span className={`csp-key csp-k-${c.id}`} /> {c.title}
            </button>
          ))}
        </div>
        <label className="pl-slider">
          <span>экспозиция: {ev > 0 ? '+' : ''}{num(ev, 1)} EV, свет × {num(2 ** ev, 3)}</span>
          <input type="range" min={-3} max={3} step={0.5} value={ev} onChange={(e) => setEv(Number(e.target.value))} />
        </label>
      </div>
      <p className="pl-hint">
        Кривая: <code>{info.formula}</code>. Под мышью: свет {num(probe, 2)} →{' '}
        {CURVES.map((c, i) => (
          <span key={c.id} className={c.id === curve ? 'csp-now' : ''}>
            {i ? ', ' : ''}{c.title} {num(toneCurve(c.id, probe))}
          </span>
        ))}
      </p>
      <HdrPlot curve={curve} ev={ev} probe={probe} onProbe={setProbe} />
      <div className="pl-small">серый от 0 до {MAX_X} в свете сцены — на экране после кривой и sRGB</div>
      <HdrStrip curve={curve} ev={ev} />
      <div className="uvp-scroll">
        <table className="uvp-table csp-table csp-hdr-table">
          <thead>
            <tr>
              <th>что</th>
              <th>свет × 2^EV</th>
              {CURVES.map((c) => <th key={c.id} className={c.id === curve ? 'csp-now' : ''}>{c.title}</th>)}
            </tr>
          </thead>
          <tbody>
            {HDR_SCENE.map((it) => (
              <tr key={it.name}>
                <th>{it.name}</th>
                <td>{lights(toneMap(it.color, 'clamp', ev).exposed, 2)}</td>
                {CURVES.map((c) => {
                  const s = toneMap(it.color, c.id, ev);
                  return (
                    <td key={c.id} className={c.id === curve ? 'csp-now' : ''} title={`после кривой ${lights(s.mapped)}`}>
                      <Swatch c={s.bytes} /> {bytes(s.bytes)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="pl-hint csp-note">
        Кривая работает со светом, байты на экран — после неё через sRGB: Рейнхард даёт фонарю 0,857 света, это байт{' '}
        {lightToByte(toneCurve('reinhard', 6))}. Обрезка выжигает всё ярче 1 в одинаковый белый.
      </p>
    </>
  );
}

export function ColorSpaceViz({ title }: { title?: string }) {
  const [tab, setTab] = useState<Tab>('mix');
  return (
    <figure className="viz csp-viz">
      <figcaption className="viz-title">{title ?? 'Байт в пикселе — не количество света'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={`btn btn-ghost ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.title}
          </button>
        ))}
      </div>
      {tab === 'mix' && <MixTab />}
      {tab === 'blur' && <BlurTab />}
      {tab === 'hdr' && <HdrTab />}
    </figure>
  );
}
