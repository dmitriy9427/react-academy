import { useMemo, useState } from 'react';
import {
  dampingRatio,
  DEFAULT_PARAMS,
  overshoot,
  settleTime,
  simulate,
  SPRING_PRESETS,
  springClockRatio,
  valueAt,
  type Method,
  type Params,
  type Point,
  type SpringConfig,
} from './damp';

// Урок 41/09: как значение догоняет цель — lerp с долей на кадр, экспонента от delta, damp из maath (SmoothDamp
// со скоростью) и пружина @react-spring/three. Три вкладки: частота кадров, смена цели посреди движения, пружина.
// Модель — damp.ts (сверена с maath, THREE.MathUtils.damp и настоящим react-spring в damp.test.ts).

type Tab = 'hz' | 'retarget' | 'spring';

const HZ_COLORS: Record<number, string> = { 30: 'var(--fail)', 60: 'var(--accent)', 120: 'var(--violet)', 144: 'var(--ok)' };
const METHOD_COLORS: Record<Method, string> = { lerp: 'var(--fail)', exp: 'var(--accent)', smooth: 'var(--ok)', spring: 'var(--warn)' };
const METHOD_LABEL: Record<Method, string> = {
  lerp: 'lerp(x, цель, 0.1)',
  exp: 'lerp(…, 1 − e^(−λ·delta))',
  smooth: 'maath damp',
  spring: 'react-spring',
};

interface Series {
  key: string;
  color: string;
  pts: Point[];
  label: string;
  dots?: boolean;
  dashed?: boolean;
}

const W = 520;
const H = 210;
const PAD = { l: 34, r: 8, t: 8, b: 22 };

function Chart({
  series,
  tMax,
  yMin,
  yMax,
  field = 'x',
  targets = [],
  marks = [],
  yLabel,
}: {
  series: Series[];
  tMax: number;
  yMin: number;
  yMax: number;
  field?: 'x' | 'v';
  targets?: { from: number; to: number; y: number }[];
  marks?: number[];
  yLabel: string;
}) {
  const sx = (t: number) => PAD.l + (t / tMax) * (W - PAD.l - PAD.r);
  const sy = (y: number) => PAD.t + (1 - (y - yMin) / (yMax - yMin)) * (H - PAD.t - PAD.b);
  const yTicks = [yMin, (yMin + yMax) / 2, yMax].map((v) => Math.round(v * 100) / 100);
  if (yMin < 0 && yMax > 0 && !yTicks.includes(0)) yTicks.push(0);
  const tTicks: number[] = [];
  for (let t = 0; t <= tMax + 1e-9; t += tMax > 1.5 ? 0.5 : 0.25) tTicks.push(Math.round(t * 100) / 100);
  return (
    <svg className="rf-dp-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={yLabel}>
      {yTicks.map((v) => (
        <g key={`y${v}`}>
          <line x1={PAD.l} x2={W - PAD.r} y1={sy(v)} y2={sy(v)} className="rf-dp-grid" />
          <text x={PAD.l - 4} y={sy(v) + 3} className="rf-dp-tick" textAnchor="end">
            {v}
          </text>
        </g>
      ))}
      {tTicks.map((t) => (
        <text key={`t${t}`} x={sx(t)} y={H - 6} className="rf-dp-tick" textAnchor="middle">
          {t} с
        </text>
      ))}
      {targets.map((g, i) => (
        <line key={i} x1={sx(g.from)} x2={sx(Math.min(g.to, tMax))} y1={sy(g.y)} y2={sy(g.y)} className="rf-dp-target" />
      ))}
      {marks.map((t) => (
        <line key={t} x1={sx(t)} x2={sx(t)} y1={PAD.t} y2={H - PAD.b} className="rf-dp-mark" />
      ))}
      {series.map((s) => {
        const pts = s.pts.filter((p) => p.t <= tMax + 1e-9);
        // Значение держится до следующего кадра — ступеньки показывают, что между кадрами ничего не меняется.
        let d = '';
        pts.forEach((p, i) => {
          const y = sy(Math.max(yMin, Math.min(yMax, p[field])));
          if (i === 0) d += `M${sx(p.t)},${y}`;
          else d += `H${sx(p.t)}V${y}`;
        });
        return (
          <g key={s.key}>
            <path d={d} fill="none" stroke={s.color} strokeWidth={1.6} strokeDasharray={s.dashed ? '4 3' : undefined} />
            {s.dots &&
              pts.length < 80 &&
              pts.map((p, i) => (
                <circle key={i} cx={sx(p.t)} cy={sy(Math.max(yMin, Math.min(yMax, p[field])))} r={1.8} fill={s.color} />
              ))}
          </g>
        );
      })}
      <text x={W - PAD.r - 4} y={PAD.t + 10} className="rf-dp-tick" textAnchor="end">
        {yLabel}
      </text>
    </svg>
  );
}

function Legend({ series }: { series: Series[] }) {
  return (
    <div className="rf-dp-legend">
      {series.map((s) => (
        <span key={s.key}>
          <i style={{ background: s.color }} /> {s.label}
        </span>
      ))}
    </div>
  );
}

const fmt = (x: number, d = 3) => (Number.isFinite(x) ? x.toFixed(d) : '—');

function Slider({
  label,
  value,
  min,
  max,
  step,
  onChange,
  unit = '',
}: {
  label: React.ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  unit?: string;
}) {
  return (
    <label className="rf-dp-slider">
      <span>
        {label} = <b>{value}</b>
        {unit}
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function HzTab() {
  const [method, setMethod] = useState<Method>('lerp');
  const [f, setF] = useState(0.1);
  const [lambda, setLambda] = useState(6);
  const [smoothTime, setSmoothTime] = useState(0.25);
  const [preset, setPreset] = useState('default');
  const [hzs, setHzs] = useState<number[]>([30, 60, 144]);
  const params: Params = { f, lambda, smoothTime, spring: SPRING_PRESETS[preset] };
  const T = 1.2;
  const runs = useMemo(
    () => [30, 60, 120, 144].filter((hz) => hzs.includes(hz)).map((hz) => ({ hz, pts: simulate(method, hz, 3, params) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [method, f, lambda, smoothTime, preset, hzs],
  );
  const series: Series[] = runs.map((r) => ({ key: String(r.hz), color: HZ_COLORS[r.hz], pts: r.pts, label: `${r.hz} Гц`, dots: true }));
  const toggleHz = (hz: number) => setHzs((cur) => (cur.includes(hz) ? cur.filter((h) => h !== hz) : [...cur, hz]));
  const code: Record<Method, string> = {
    lerp: `ref.current.position.x += (goal - ref.current.position.x) * ${f};  // доля на КАДР`,
    exp: `ref.current.position.x = THREE.MathUtils.damp(ref.current.position.x, goal, ${lambda}, delta);  // 1 − e^(−${lambda}·delta)`,
    smooth: `easing.damp(ref.current.position, 'x', goal, ${smoothTime}, delta);  // maath: скорость в __damp`,
    spring: `const { x } = useSpring({ x: goal, config: config.${preset} });  // <animated.mesh position-x={x} />`,
  };
  return (
    <>
      <div className="rf-dp-row" role="radiogroup" aria-label="Способ">
        {(['lerp', 'exp', 'smooth', 'spring'] as Method[]).map((m) => (
          <button key={m} role="radio" aria-checked={method === m} className={`btn ${method === m ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setMethod(m)}>
            {METHOD_LABEL[m]}
          </button>
        ))}
      </div>
      <div className="rf-dp-row">
        {method === 'lerp' && <Slider label="доля на кадр" value={f} min={0.02} max={0.5} step={0.01} onChange={setF} />}
        {method === 'exp' && <Slider label="λ" value={lambda} min={1} max={20} step={0.5} onChange={setLambda} unit=" 1/с" />}
        {method === 'smooth' && <Slider label="smoothTime" value={smoothTime} min={0.05} max={1} step={0.05} onChange={setSmoothTime} unit=" с" />}
        {method === 'spring' && (
          <label>
            config.{' '}
            <select value={preset} onChange={(e) => setPreset(e.target.value)}>
              {Object.keys(SPRING_PRESETS).map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        )}
        {[30, 60, 120, 144].map((hz) => (
          <label key={hz} className="rf-dp-check">
            <input type="checkbox" checked={hzs.includes(hz)} onChange={() => toggleHz(hz)} /> <span style={{ color: HZ_COLORS[hz] }}>{hz} Гц</span>
          </label>
        ))}
      </div>
      <pre className="rf-dp-code">{code[method]}</pre>
      <Chart series={series} tMax={T} yMin={0} yMax={method === 'spring' ? 1.25 : 1.05} targets={[{ from: 0, to: T, y: 1 }]} marks={[0.5]} yLabel="x — цель 1" />
      <Legend series={series} />
      <table className="rf-dp-table">
        <thead>
          <tr>
            <th>частота</th>
            <th>кадров за 0,5 с</th>
            <th>x в 0,5 с</th>
            <th>x в 1 с</th>
            <th>до 1 % от цели</th>
          </tr>
        </thead>
        <tbody>
          {runs.map((r) => (
            <tr key={r.hz}>
              <td style={{ color: HZ_COLORS[r.hz] }}>{r.hz} Гц</td>
              <td>{r.hz / 2}</td>
              <td>{fmt(valueAt(r.pts, 0.5))}</td>
              <td>{fmt(valueAt(r.pts, 1))}</td>
              <td>{fmt(settleTime(r.pts, 1), 3)} с</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="viz-note">
        {method === 'lerp' && 'Доля на кадр: чем чаще кадры, тем быстрее. Тот же код на 144 Гц приходит в 4,8 раза быстрее, чем на 30.'}
        {method === 'exp' && 'Доля на секунду: кривые разных частот лежат друг на друге — в 0,5 с везде 1 − e^(−λ·0.5). Различаются только ступеньки.'}
        {method === 'smooth' &&
          'Пружина без колебаний со скоростью: стартует плавно (скорость с нуля), почти не зависит от частоты (e^(−x) заменён приближением — расхождение в третьем знаке).'}
        {method === 'spring' &&
          `Шаги по 1 мс, но кадр округляется вверх: часы пружины идут быстрее настоящих — ×${springClockRatio(60).toFixed(2)} на 60 Гц, ×${springClockRatio(120).toFixed(2)} на 120 Гц, ×${springClockRatio(144).toFixed(3)} на 144.`}
      </p>
    </>
  );
}

function RetargetTab() {
  const [at, setAt] = useState(0.4);
  const [to2, setTo2] = useState(0.3);
  const [show, setShow] = useState<Method[]>(['exp', 'smooth', 'spring']);
  const [lambda, setLambda] = useState(6);
  const [smoothTime, setSmoothTime] = useState(0.25);
  const params: Params = { ...DEFAULT_PARAMS, lambda, smoothTime };
  const T = 1.4;
  const tg = { to: 1, jump: { at, to: to2 } };
  const series: Series[] = (['lerp', 'exp', 'smooth', 'spring'] as Method[])
    .filter((m) => show.includes(m))
    .map((m) => ({ key: m, color: METHOD_COLORS[m], pts: simulate(m, 60, T, params, tg), label: METHOD_LABEL[m] }));
  const vMax = Math.max(1, ...series.flatMap((s) => s.pts.map((p) => Math.abs(p.v))));
  const vLim = Math.ceil(vMax);
  const toggle = (m: Method) => setShow((cur) => (cur.includes(m) ? cur.filter((x) => x !== m) : [...cur, m]));
  const jumpIdx = Math.round(at * 60);
  return (
    <>
      <div className="rf-dp-row">
        {(['lerp', 'exp', 'smooth', 'spring'] as Method[]).map((m) => (
          <label key={m} className="rf-dp-check">
            <input type="checkbox" checked={show.includes(m)} onChange={() => toggle(m)} /> <span style={{ color: METHOD_COLORS[m] }}>{METHOD_LABEL[m]}</span>
          </label>
        ))}
      </div>
      <div className="rf-dp-row">
        <Slider label="цель меняется в" value={at} min={0.1} max={1} step={0.05} onChange={setAt} unit=" с" />
        <Slider label="новая цель" value={to2} min={-0.5} max={1.5} step={0.1} onChange={setTo2} />
        <Slider label="λ" value={lambda} min={2} max={15} step={1} onChange={setLambda} />
        <Slider label="smoothTime" value={smoothTime} min={0.1} max={0.6} step={0.05} onChange={setSmoothTime} unit=" с" />
      </div>
      <Chart
        series={series}
        tMax={T}
        yMin={Math.min(0, to2) - 0.1}
        yMax={Math.max(1, to2) + 0.15}
        targets={[
          { from: 0, to: at, y: 1 },
          { from: at, to: T, y: to2 },
        ]}
        marks={[at]}
        yLabel="x — положение (пунктир — цель)"
      />
      <Chart series={series} tMax={T} yMin={-vLim} yMax={vLim} field="v" marks={[at]} yLabel="скорость, ед./с" />
      <Legend series={series} />
      <table className="rf-dp-table">
        <thead>
          <tr>
            <th>способ</th>
            <th>скорость в 1-м кадре</th>
            <th>до смены цели</th>
            <th>кадр после</th>
            <th>скачок скорости</th>
          </tr>
        </thead>
        <tbody>
          {series.map((s) => {
            const before = s.pts[jumpIdx]?.v ?? 0;
            const after = s.pts[jumpIdx + 1]?.v ?? 0;
            return (
              <tr key={s.key}>
                <td style={{ color: s.color }}>{s.label}</td>
                <td>{fmt(s.pts[1].v, 2)}</td>
                <td>{fmt(before, 2)}</td>
                <td>{fmt(after, 2)}</td>
                <td className={Math.abs(after - before) > 1.5 ? 'hot' : ''}>{fmt(after - before, 2)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="viz-note">
        60 Гц. У экспоненты (и lerp) скорость — это просто «остаток × λ»: в первом кадре она сразу максимальна, а при смене цели
        меняет знак за один кадр — глаз видит рывок. У damp из maath и у пружины есть своя скорость: она меняется постепенно.
      </p>
    </>
  );
}

function SpringTab() {
  const [cfg, setCfg] = useState<SpringConfig>(SPRING_PRESETS.wobbly);
  const [cmp, setCmp] = useState(true);
  const T = 2;
  const params: Params = { ...DEFAULT_PARAMS, spring: cfg };
  const p60 = useMemo(() => simulate('spring', 60, 4, params), [cfg]); // eslint-disable-line react-hooks/exhaustive-deps
  const p120 = useMemo(() => simulate('spring', 120, 4, params), [cfg]); // eslint-disable-line react-hooks/exhaustive-deps
  const series: Series[] = [{ key: '60', color: HZ_COLORS[60], pts: p60, label: '60 Гц' }];
  if (cmp) series.push({ key: '120', color: HZ_COLORS[120], pts: p120, label: '120 Гц', dashed: true });
  const z = dampingRatio(cfg);
  const os = overshoot(p60, 0, 1);
  const yMax = Math.max(1.1, 1 + os + 0.05);
  const set = (k: keyof SpringConfig) => (v: number) => setCfg((c) => ({ ...c, [k]: v }));
  return (
    <>
      <div className="rf-dp-row">
        {Object.entries(SPRING_PRESETS).map(([k, c]) => (
          <button
            key={k}
            className={`btn ${c.tension === cfg.tension && c.friction === cfg.friction && c.mass === cfg.mass ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => setCfg(c)}
          >
            {k}
          </button>
        ))}
      </div>
      <div className="rf-dp-row">
        <Slider label="tension" value={cfg.tension} min={20} max={500} step={10} onChange={set('tension')} />
        <Slider label="friction" value={cfg.friction} min={2} max={120} step={1} onChange={set('friction')} />
        <Slider label="mass" value={cfg.mass} min={0.5} max={5} step={0.5} onChange={set('mass')} />
        <label className="rf-dp-check">
          <input type="checkbox" checked={cmp} onChange={(e) => setCmp(e.target.checked)} /> сравнить со 120 Гц
        </label>
      </div>
      <Chart series={series} tMax={T} yMin={0} yMax={yMax} targets={[{ from: 0, to: T, y: 1 }]} yLabel="x — цель 1" />
      <Legend series={series} />
      <div className="rf-dp-stats">
        <span>
          ζ = friction / (2·√(tension·mass)) = {cfg.friction} / (2·√{cfg.tension * cfg.mass}) = <b>{z.toFixed(3)}</b>
          {z >= 1 ? ' — без колебаний' : ' — колеблется'}
        </span>
        <span>
          перелёт: <b>{(os * 100).toFixed(1)} %</b>
        </span>
        <span>
          до 1 % от цели: <b>{fmt(settleTime(p60, 1), 2)} с</b> (60 Гц), <b>{fmt(settleTime(p120, 1), 2)} с</b> (120 Гц)
        </span>
        <span>
          частота без трения: √(k/m) = {Math.sqrt(cfg.tension / cfg.mass).toFixed(2)} рад/с →{' '}
          {(Math.sqrt(cfg.tension / cfg.mass) / (2 * Math.PI)).toFixed(2)} колебаний в секунду
        </span>
      </div>
      <p className="viz-note">
        react-spring считает в миллисекундах шагами по 1 мс: кадр 16,67 мс — 17 шагов, 8,33 мс — 9 шагов. Поэтому на 120 Гц та же
        пружина проходит путь на 8 % быстрее (пунктир), на 60 Гц — на 2 %.
      </p>
    </>
  );
}

export function DampViz({ title }: { title?: string }) {
  const [tab, setTab] = useState<Tab>('hz');
  return (
    <figure className="viz rf-dp">
      <figcaption className="viz-title">{title ?? 'Догнать цель: lerp, экспонента, damp и пружина'}</figcaption>
      <div className="rf-dp-row" role="tablist">
        {(
          [
            ['hz', 'Частота кадров'],
            ['retarget', 'Цель сдвинулась'],
            ['spring', 'Пружина'],
          ] as [Tab, string][]
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`btn ${tab === id ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === 'hz' && <HzTab />}
      {tab === 'retarget' && <RetargetTab />}
      {tab === 'spring' && <SpringTab />}
    </figure>
  );
}
