import { memo, useEffect, useRef, useState, type PointerEvent } from 'react';
import { fmt } from '../math/math2d';
import {
  anisoPlan,
  anisoPoints,
  CELL,
  grayCss,
  idealAverage,
  lambdaOf,
  levelSize,
  LEVELS,
  linearToSrgb,
  mipLevels,
  sample,
  SIZE,
  srgbToLinear,
  texel,
  type Filter,
} from './texsampling';

type Mode = 'filter' | 'color';

const TEX_PX = 256; // сторона картинки текстуры в CSS-пикселях
const K = SIZE / TEX_PX; // текселей на пиксель картинки
const STRIP = 32; // пикселей в «строке экрана»
const ANISO = [1, 2, 4, 8, 16] as const;

/** Линейное число → CSS: на экран three выводит sRGB-коды (outputColorSpace). */
const shade = (lin: number) => grayCss(linearToSrgb(lin));

const ROWS: { id: Filter | 'ideal'; label: string }[] = [
  { id: 'ideal', label: 'честно (среднее под следом)' },
  { id: 'nearest', label: 'NearestFilter' },
  { id: 'linear', label: 'LinearFilter' },
  { id: 'trilinear', label: 'LinearMipmapLinearFilter' },
  { id: 'aniso', label: '+ anisotropy' },
];

const PRESETS: { label: string; k: number; tilt: number; aniso: number }[] = [
  { label: 'вблизи: 0.25 текселя на пиксель', k: 0.25, tilt: 0, aniso: 1 },
  { label: '10 текселей на пиксель', k: 10, tilt: 0, aniso: 1 },
  { label: 'далеко: 150 текселей', k: 150, tilt: 0, aniso: 1 },
  { label: 'пол под углом 80°', k: 4, tilt: 80, aniso: 1 },
];

/** Картинка уровня мипмапа L: до 16 × 16 текселей рисуем как есть, больше — по клеткам (внутри клетки всё одинаково). */
const LevelThumb = memo(function LevelThumb({ L, px, hot }: { L: number; px: number; hot: string }) {
  const n = Math.min(levelSize(L), 16);
  const step = levelSize(L) / n;
  const c = px / n;
  const rects = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      rects.push(<rect key={`${i}-${j}`} x={i * c} y={j * c} width={c + 0.3} height={c + 0.3} fill={shade(texel(L, i * step, j * step))} />);
  return (
    <svg width={px} height={px} viewBox={`0 0 ${px} ${px}`} className={`ts-thumb ${hot}`} aria-hidden>
      {rects}
    </svg>
  );
});

/** Шахматка 16 × 16 клеток (уровень 6) — статична, рисуется один раз. */
const Checker = memo(function Checker() {
  return (
    <>
      {Array.from({ length: 16 }, (_, i) =>
        Array.from({ length: 16 }, (_, j) => <rect key={`${i}-${j}`} x={i * 16} y={j * 16} width={16.3} height={16.3} fill={shade(texel(6, i, j))} />),
      )}
    </>
  );
});

/** Опорная заливка: в доле t пикселей устройства белый, в остальных чёрный (порядок Байера 8 × 8) — физически это t света. */
function DitherSwatch({ t }: { t: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(96 * dpr);
    const h = Math.round(48 * dpr);
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(w, h);
    // матрица Байера 8 × 8: младший бит координаты — старшая «цифра»; каждое число 0…63 встречается один раз
    const B2 = [
      [0, 2],
      [3, 1],
    ];
    const bayer = (x: number, y: number) => {
      let v = 0;
      for (let bit = 0; bit < 3; bit++) v += B2[(y >> bit) & 1][(x >> bit) & 1] * 4 ** (2 - bit);
      return (v + 0.5) / 64;
    };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const on = bayer(x & 7, y & 7) < t ? 255 : 0;
        const o = (y * w + x) * 4;
        img.data[o] = img.data[o + 1] = img.data[o + 2] = on;
        img.data[o + 3] = 255;
      }
    ctx.putImageData(img, 0, 0);
  }, [t]);
  return <canvas ref={ref} className="ts-swatch ts-dither" style={{ width: 96, height: 48 }} aria-label="Чёрные и белые точки вперемешку" />;
}

function FilterTab() {
  const [k, setK] = useState(10);
  const [tilt, setTilt] = useState(0);
  const [aniso, setAniso] = useState(1);
  const [pos, setPos] = useState<[number, number]>([300, 288]);
  const [playing, setPlaying] = useState(false);
  const drag = useRef(false);

  const du = k;
  const dv = k / Math.cos((tilt * Math.PI) / 180);
  const lambda = lambdaOf(du, dv);
  const mip = mipLevels(lambda);
  const plan = anisoPlan(du, dv, aniso);
  const amip = mipLevels(plan.lambda);
  const [x, y] = pos;

  // ▶: камера едет — след сдвигается на 1.5 пикселя экрана в секунду
  const kRef = useRef(k);
  kRef.current = k;
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last: number | null = null;
    const tick = (now: number) => {
      if (last !== null) {
        const dt = Math.min(0.05, (now - last) / 1000);
        setPos(([px, py]) => [(px + kRef.current * 1.5 * dt) % SIZE, py]);
      }
      last = now;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  const toTex = (e: PointerEvent<SVGSVGElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    const cx = Math.min(Math.max(e.clientX - r.left, 0), r.width - 0.01);
    const cy = Math.min(Math.max(e.clientY - r.top, 0), r.height - 0.01);
    return [(cx / r.width) * SIZE, (cy / r.height) * SIZE];
  };

  const value = (id: Filter | 'ideal', px: number) => (id === 'ideal' ? idealAverage(px, y, du, dv) : sample(id, px, y, du, dv, aniso));
  const ideal = idealAverage(x, y, du, dv);

  const used = (id: Filter | 'ideal'): string => {
    if (id === 'ideal') return `прямоугольник ${fmt(du, 1)} × ${fmt(dv, 1)} текселей`;
    if (id === 'nearest') return 'уровень 0, 1 тексель';
    if (id === 'linear') return 'уровень 0, 4 текселя';
    const lv = (m: ReturnType<typeof mipLevels>) =>
      m.magnify
        ? 'увеличение: уровень 0, 4 текселя'
        : m.w === 0
          ? `уровень ${m.lo}, 4 текселя`
          : `уровни ${m.lo} и ${m.hi} (${Math.round((1 - m.w) * 100)} / ${Math.round(m.w * 100)} %), 8 текселей`;
    if (id === 'trilinear') return lv(mip);
    return plan.n === 1 ? `1 проба: как без анизотропии` : `${plan.n} проб, λ = ${fmt(plan.lambda, 2)}: ${lv(amip)} в каждой`;
  };

  // след и пробы на картинке текстуры
  const fw = Math.max(du / K, 1.5);
  const fh = Math.max(dv / K, 1.5);
  const small = fw < 8 && fh < 8;
  const pts = aniso > 1 ? anisoPoints(x, y, du, dv, aniso) : [];

  const hotOf = (L: number) => {
    if (mip.magnify) return L === 0 ? 'ts-hot' : '';
    if (L === mip.lo) return 'ts-hot';
    if (L === mip.hi && mip.w > 0) return 'ts-hot2';
    return '';
  };

  const note = mip.magnify
    ? 'Увеличение: один тексель накрывает несколько пикселей (λ ≤ 0), мипмапы не нужны — работает magFilter. Nearest даёт квадратики, Linear — плавный переход на стыке клеток.'
    : du > CELL
      ? `В пиксель попадает ${fmt(du, 0)} текселей — больше клетки (${CELL}). Честный ответ — серый, а Nearest и Linear берут 1–4 текселя из уровня 0 и попадают то в чёрное, то в белое: запустите ▶ — их строка мерцает. Мипмап уже усреднён заранее.`
      : tilt >= 45 && aniso === 1
        ? `След вытянут: ${fmt(du, 1)} × ${fmt(dv, 1)}. Мипмап выбирается по длинной стороне (λ = log₂ ${fmt(dv, 1)}) и размывает и поперёк: тексель уровня ${mip.lo} — ${1 << mip.lo} текселей исходника, и переходы между клетками в строке трилинейной растянуты на несколько пикселей. Поставьте anisotropy = 16: ${anisoPlan(du, dv, 16).n} проб на уровне мельче — переходы снова резкие.`
        : 'Тащите рамку по текстуре или запустите ▶. Справа — какой уровень мипмапа выбрала видеокарта, внизу — что получится в 32 пикселях экрана подряд.';

  return (
    <>
      <div className="mp-body ts-body">
        <div className="ts-left">
          <svg
            className="ts-tex"
            viewBox={`0 0 ${TEX_PX} ${TEX_PX}`}
            onPointerDown={(e) => {
              drag.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              setPos(toTex(e));
            }}
            onPointerMove={(e) => drag.current && setPos(toTex(e))}
            onPointerUp={() => (drag.current = false)}
            role="img"
            aria-label="Текстура-шахматка 1024 × 1024 и след пикселя на ней"
          >
            <Checker />
            <rect x={x / K - fw / 2} y={y / K - fh / 2} width={fw} height={fh} className="ts-foot" />
            {small && <circle cx={x / K} cy={y / K} r={9} className="ts-ring" />}
            {pts.map(([px, py], i) => (
              <circle key={i} cx={px / K} cy={py / K} r={1.6} className="ts-probe" />
            ))}
          </svg>
          <div className="ts-cap">текстура 1024 × 1024, клетка {CELL} текселей; рамка — след одного пикселя экрана</div>
        </div>
        <div className="mp-side">
          <div className="sg-controls">
            <label className="sg-slider">
              <span>текселей на пиксель</span>
              <input
                type="range"
                min={-2}
                max={7.6}
                step={0.01}
                value={Math.log2(k)}
                onChange={(e) => setK(2 ** Number(e.target.value))}
                aria-label="Текселей на пиксель"
              />
              <span className="sg-val">{fmt(k, k < 10 ? 2 : 0)}</span>
            </label>
            <label className="sg-slider">
              <span>наклон плоскости</span>
              <input type="range" min={0} max={85} step={1} value={tilt} onChange={(e) => setTilt(Number(e.target.value))} aria-label="Наклон плоскости" />
              <span className="sg-val">{tilt}°</span>
            </label>
            <label className="sg-slider">
              <span>anisotropy</span>
              <select value={aniso} onChange={(e) => setAniso(Number(e.target.value))} aria-label="anisotropy">
                {ANISO.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
              <button className="btn btn-ghost" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Остановить камеру' : 'Камера едет'}>
                {playing ? '⏸' : '▶'}
              </button>
            </label>
            <div className="mp-presets">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  className="btn btn-ghost"
                  onClick={() => {
                    setK(p.k);
                    setTilt(p.tilt);
                    setAniso(p.aniso);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
          <div className="ts-formula">
            след: {fmt(du, 2)} × {fmt(dv, 2)} текселей · ρ = max = {fmt(Math.max(du, dv), 2)} · λ = log₂ ρ = <b>{fmt(lambda, 2)}</b>
          </div>
          <div className="ts-chain" aria-label="Цепочка мипмапов">
            {Array.from({ length: LEVELS }, (_, L) => (
              <div key={L} className="ts-level">
                <LevelThumb L={L} px={26} hot={hotOf(L)} />
                <span>{levelSize(L)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="ts-table-wrap">
        <table className="sg-table ts-table">
          <thead>
            <tr>
              <th>minFilter</th>
              <th>что читает</th>
              <th>цвет</th>
              <th>ошибка</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map(({ id, label }) => {
              const v = value(id, x);
              return (
                <tr key={id} className={id === 'ideal' ? 'sg-hot' : ''}>
                  <td>
                    <code>{id === 'aniso' ? `anisotropy = ${aniso}` : label}</code>
                  </td>
                  <td className="ts-used">{used(id)}</td>
                  <td>
                    <span className="ts-chip" style={{ background: shade(v) }} /> {fmt(v, 2)}
                  </td>
                  <td className={Math.abs(v - ideal) > 0.15 ? 'sg-bad' : ''}>{id === 'ideal' ? '—' : fmt(Math.abs(v - ideal), 2)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="ts-strips" aria-label="Строка экрана: 32 пикселя подряд">
        {ROWS.map(({ id, label }) => (
          <div key={id} className="ts-strip">
            <span>{id === 'aniso' ? `anisotropy = ${aniso}` : label}</span>
            <svg viewBox={`0 0 ${STRIP} 1`} preserveAspectRatio="none">
              {Array.from({ length: STRIP }, (_, i) => (
                <rect key={i} x={i} y={0} width={1.04} height={1} fill={shade(value(id, x + (i - STRIP / 2) * du))} />
              ))}
            </svg>
          </div>
        ))}
      </div>
      <div className="viz-note">{note}</div>
    </>
  );
}

function Ramp({ label, toCode, t }: { label: string; toCode: (s: number) => number; t: number }) {
  const n = 32;
  return (
    <div className="ts-ramp">
      <span>{label}</span>
      <svg viewBox={`0 0 ${n} 4`} preserveAspectRatio="none">
        {Array.from({ length: n }, (_, i) => (
          <rect key={i} x={i} y={0} width={1.04} height={4} fill={grayCss(toCode((i + 0.5) / n))} />
        ))}
        <line x1={t * n} x2={t * n} y1={0} y2={4} className="ts-mark" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

function ColorTab() {
  const [t, setT] = useState(0.5);
  const W = 180;
  const P = 22;
  const gx = (c: number) => P + c * W;
  const gy = (l: number) => P + (1 - l) * W;
  const curve = Array.from({ length: 101 }, (_, i) => i / 100)
    .map((c, i) => `${i ? 'L' : 'M'}${fmt(gx(c), 2)},${fmt(gy(srgbToLinear(c)), 2)}`)
    .join(' ');
  const codeMix = t; // смешали коды
  const lightMix = t; // смешали свет

  return (
    <>
      <div className="mp-body ts-body">
        <svg className="ts-curve" viewBox={`0 0 ${W + 2 * P} ${W + 2 * P}`} role="img" aria-label="Кривая sRGB → linear">
          <rect x={P} y={P} width={W} height={W} className="ts-frame" />
          <line x1={gx(0)} y1={gy(0)} x2={gx(1)} y2={gy(1)} className="ts-diag" />
          <path d={curve} className="ts-curve-line" />
          <line x1={gx(codeMix)} y1={gy(0)} x2={gx(codeMix)} y2={gy(srgbToLinear(codeMix))} className="ts-guide ts-a" />
          <line x1={gx(0)} y1={gy(srgbToLinear(codeMix))} x2={gx(codeMix)} y2={gy(srgbToLinear(codeMix))} className="ts-guide ts-a" />
          <circle cx={gx(codeMix)} cy={gy(srgbToLinear(codeMix))} r={4} className="ts-dot ts-a" />
          <line x1={gx(0)} y1={gy(lightMix)} x2={gx(linearToSrgb(lightMix))} y2={gy(lightMix)} className="ts-guide ts-b" />
          <line x1={gx(linearToSrgb(lightMix))} y1={gy(lightMix)} x2={gx(linearToSrgb(lightMix))} y2={gy(0)} className="ts-guide ts-b" />
          <circle cx={gx(linearToSrgb(lightMix))} cy={gy(lightMix)} r={4} className="ts-dot ts-b" />
          <text x={P + W / 2} y={W + 2 * P - 4} className="ts-axis" textAnchor="middle">
            код в файле (sRGB) →
          </text>
          <text x={8} y={P + W / 2} className="ts-axis" textAnchor="middle" transform={`rotate(-90 8 ${P + W / 2})`}>
            свет (linear) →
          </text>
          <text x={P - 4} y={gy(0) + 4} className="ts-axis" textAnchor="end">
            0
          </text>
          <text x={P - 4} y={gy(1) + 4} className="ts-axis" textAnchor="end">
            1
          </text>
        </svg>
        <div className="mp-side">
          <label className="sg-slider">
            <span>доля белого t</span>
            <input type="range" min={0} max={1} step={0.005} value={t} onChange={(e) => setT(Number(e.target.value))} aria-label="Доля белого" />
            <span className="sg-val">{fmt(t, 3)}</span>
          </label>
          <div className="mp-presets">
            {[0.25, 0.5, 0.75].map((v) => (
              <button key={v} className="btn btn-ghost" onClick={() => setT(v)}>
                t = {v}
              </button>
            ))}
          </div>
          <div className="ts-swatches">
            <div>
              <span className="ts-swatch" style={{ background: grayCss(codeMix) }} />
              <b className="ts-a-text">смешали коды</b>
              <code>
                код {fmt(codeMix, 3)} → свет {fmt(srgbToLinear(codeMix), 3)}
              </code>
            </div>
            <div>
              <span className="ts-swatch" style={{ background: grayCss(linearToSrgb(lightMix)) }} />
              <b className="ts-b-text">смешали свет</b>
              <code>
                свет {fmt(lightMix, 3)} → код {fmt(linearToSrgb(lightMix), 3)}
              </code>
            </div>
            <div>
              <DitherSwatch t={t} />
              <b>точки: {Math.round(t * 100)} % белых</b>
              <code>свет ≈ {fmt(t, 2)} — проверка глазом</code>
            </div>
          </div>
          <Ramp label="равномерно по кодам (так хранит файл)" toCode={(s) => s} t={t} />
          <Ramp label="равномерно по свету (так считает шейдер)" toCode={linearToSrgb} t={t} />
        </div>
      </div>
      <div className="viz-note">
        Справа внизу — точки устройства: доля t горит белым, остальные чёрные; издалека (или прищурившись) глаз усредняет их в настоящие t света. Сравните с
        двумя плашками: при t = 0.5 точки совпадают со «смешали свет» (код 0.735), а «смешали коды» (код 0.5, свет 0.214) заметно темнее. На кривой: оранжевая
        точка — код t, читаем вверх свет; фиолетовая — свет t, читаем вниз код. Нижние полосы: равномерная по кодам кажется ровной глазу, равномерная по свету —
        почти вся светлая; метка на обеих — t. Опыт с точками честен только при масштабе страницы 100 %: уменьшенная копия (зум браузера, скриншот) усредняет коды, и точки станут похожи на «смешали коды» — та же ошибка.
      </div>
    </>
  );
}

/** Что берёт видеокарта при выборке текстуры (фильтры, мипмапы, анизотропия) и шкала sRGB ↔ linear. Модель — texsampling.ts. */
export function TextureSamplingViz({ initial = 'filter', title }: { initial?: Mode; title?: string }) {
  const [mode, setMode] = useState<Mode>(initial);
  return (
    <figure className="viz texture-sampling-viz">
      <figcaption className="viz-title">{title ?? 'Что видеокарта читает из текстуры (схема, не снимок экрана)'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {(
          [
            ['filter', 'фильтры и мипмапы'],
            ['color', 'sRGB и линейный свет'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={mode === id} className={`btn btn-ghost ${mode === id ? 'active' : ''}`} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>
      {mode === 'filter' ? <FilterTab /> : <ColorTab />}
    </figure>
  );
}
