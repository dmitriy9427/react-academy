import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Arrow, Plane, planeGeom, type Handle, type PlaneGeom } from './Plane';
import { add, fmt, length, scale, type V2 } from './math2d';
import { ALPHA, arcTable, bezierAt, bezierTangent, casteljauLevels, polylineD, sample, splineFn, splitBezier, uAtLength, type SplineKind } from './curves';

type Mode = 'casteljau' | 'spline' | 'arclength';

const MODES: { id: Mode; label: string }[] = [
  { id: 'casteljau', label: 'де Кастельжо и разбиение' },
  { id: 'spline', label: 'сплайн через точки' },
  { id: 'arclength', label: 'равномерное движение' },
];

const KINDS: { id: SplineKind; label: string; note: string }[] = [
  {
    id: 'uniform',
    label: 'Catmull-Rom, α = 0',
    note: 'Равномерная параметризация: каждому сегменту — одинаковый кусок параметра, как бы ни были далеки точки. У близкой пары точек кривая проскакивает дальше и делает петлю или острый «клюв». Сдвиньте две соседние точки вплотную.',
  },
  {
    id: 'centripetal',
    label: 'α = 0.5 (centripetal)',
    note: 'Центростремительная: шаг параметра — корень из расстояния. Доказано, что так не бывает петель и острых углов внутри сегмента. Это значение по умолчанию у CatmullRomCurve3 в Three.js и d3.curveCatmullRom.',
  },
  {
    id: 'chordal',
    label: 'α = 1 (chordal)',
    note: 'Хордовая: шаг параметра — само расстояние. Кривая плавно огибает длинные отрезки, но на резких поворотах заметно «раздувается» в сторону.',
  },
  {
    id: 'bspline',
    label: 'B-сплайн',
    note: 'B-сплайн не проходит через точки (кроме концов, где точки повторены), а тянется к ним, как на резинках. Зато гладкость выше: непрерывна и вторая производная (C²), нет «клювов» вообще. d3.curveBasis, NURBS в CAD.',
  },
];

const pt = (p: V2) => `(${fmt(p[0])}, ${fmt(p[1])})`;

/** Ручки для массива точек: каждая меняет свой элемент через функцию-обновление (без устаревшего state). */
function pointHandles(pts: V2[], set: Dispatch<SetStateAction<V2[]>>, names: (i: number) => string, tone = 'mp-tone-a'): Handle[] {
  return pts.map((p, i) => ({
    id: `p${i}`,
    at: p,
    label: names(i),
    className: tone,
    onChange: (upd) => set((ps) => ps.map((q, j) => (j === i ? upd(q) : q))),
  }));
}

/** Параметр 0…1, который можно гонять по кругу кнопкой «▶» — с текущего значения, без прыжка в 0. */
function usePlay(value: number, setU: (u: number) => void, ms = 3000) {
  const [playing, setPlaying] = useState(false);
  const valueRef = useRef(value);
  valueRef.current = value;
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    const start = performance.now() - valueRef.current * ms;
    const tick = (now: number) => {
      setU(((now - start) / ms) % 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, setU, ms]);
  return [playing, setPlaying] as const;
}

function Slider({ label, value, onChange, show }: { label: string; value: number; onChange: (v: number) => void; show: string }) {
  return (
    <label className="sp-slider">
      <span>{label}</span>
      <input type="range" min={0} max={1} step={0.01} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
      <span className="mx-val">{show}</span>
    </label>
  );
}

const curveD = (geom: PlaneGeom, f: (u: number) => V2, n = 120) => polylineD(sample(f, n).map((p) => [geom.x(p[0]), geom.y(p[1])]));
const polyD = (geom: PlaneGeom, pts: V2[]) => polylineD(pts.map((p) => [geom.x(p[0]), geom.y(p[1])]));

function Readout({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mp-readout cv-readout">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const LEVEL_TONES = ['b', 'c', 'd'];

function CasteljauMode({ geom }: { geom: PlaneGeom }) {
  const [cubic, setCubic] = useState<V2[]>([[-4, -3], [-2.5, 3.5], [2.5, 3.5], [4, -3]]);
  const [quad, setQuad] = useState<V2[]>([[-4, -3], [0, 4], [4, -3]]);
  const [degree, setDegree] = useState<2 | 3>(3);
  const [t, setT] = useState(0.35);
  const [split, setSplit] = useState(false);
  const [playing, setPlaying] = usePlay(t, setT);

  const pts = degree === 3 ? cubic : quad;
  const setPts = degree === 3 ? setCubic : setQuad;
  const levels = casteljauLevels(pts, t);
  const b = bezierAt(pts, t);
  const d = bezierTangent(pts, t);
  const [left, right] = splitBezier(pts, t);
  const cmd = degree === 3 ? 'C' : 'Q';
  const svgD = `M${pts[0].map((v) => fmt(v, 1)).join(',')} ${cmd}${pts
    .slice(1)
    .map((p) => p.map((v) => fmt(v, 1)).join(','))
    .join(' ')}`;

  return (
    <div className="mp-body">
      <Plane geom={geom} handles={pointHandles(pts, setPts, (i) => `P${i}`)} label="Контрольные точки кривой Безье">
        <path d={polyD(geom, pts)} className="mp-guide" />
        {split ? (
          <>
            <path d={polyD(geom, left)} className="mp-curve cv-hull mp-tone-c" />
            <path d={polyD(geom, right)} className="mp-curve cv-hull mp-tone-b" />
            <path d={curveD(geom, (u) => bezierAt(left, u))} className="mp-curve cv-thick mp-tone-c" />
            <path d={curveD(geom, (u) => bezierAt(right, u))} className="mp-curve cv-thick mp-tone-b" />
            {[...left, ...right].map((p, i) => (
              <circle key={i} cx={geom.x(p[0])} cy={geom.y(p[1])} r={3} className={`mp-dot ${i < left.length ? 'mp-tone-c' : 'mp-tone-b'}`} />
            ))}
          </>
        ) : (
          <>
            <path d={curveD(geom, (u) => bezierAt(pts, u))} className="mp-curve cv-thick mp-tone-a" />
            {levels.slice(1, -1).map((lv, k) => (
              <g key={k} className={`mp-tone-${LEVEL_TONES[k]}`}>
                <path d={polyD(geom, lv)} className="mp-curve" />
                {lv.map((p, i) => (
                  <circle key={i} cx={geom.x(p[0])} cy={geom.y(p[1])} r={3.5} className="mp-dot" />
                ))}
              </g>
            ))}
            <Arrow geom={geom} from={b} to={add(b, scale(d, 1 / degree))} tone="d" />
          </>
        )}
        <circle cx={geom.x(b[0])} cy={geom.y(b[1])} r={5.5} className="mp-dot mp-tone-d" />
        <text x={geom.x(b[0]) + 8} y={geom.y(b[1]) + 16} className="mp-label mp-tone-d">
          B(t)
        </text>
      </Plane>
      <div className="mp-side">
        <div className="mp-tabs" role="radiogroup" aria-label="Степень кривой">
          {([3, 2] as const).map((k) => (
            <button key={k} role="radio" aria-checked={degree === k} className={`btn btn-ghost ${degree === k ? 'active' : ''}`} onClick={() => setDegree(k)}>
              {k === 3 ? 'кубическая (4 точки)' : 'квадратичная (3 точки)'}
            </button>
          ))}
        </div>
        <Slider label="параметр t" value={t} onChange={setT} show={fmt(t)} />
        <div className="mp-presets">
          <button className="btn btn-ghost" onClick={() => setPlaying(!playing)}>
            {playing ? '❚❚ пауза' : '▶ провести t от 0 до 1'}
          </button>
          <label className="cv-check">
            <input type="checkbox" checked={split} onChange={(e) => setSplit(e.target.checked)} /> разбить в t
          </label>
        </div>
        <Readout
          rows={
            split
              ? [
                  ['левая: P0 и первые точки уровней', left.map(pt).join(' ')],
                  ['правая: последние точки уровней', right.map(pt).join(' ')],
                ]
              : [
                  ['B(t)', pt(b)],
                  [`B′(t) = ${degree}·(разность на уровне ${degree - 1})`, pt(d)],
                  ['скорость |B′(t)|', fmt(length(d))],
                  ['SVG d (y вверх)', svgD],
                ]
          }
        />
      </div>
    </div>
  );
}

function SplineMode({ geom }: { geom: PlaneGeom }) {
  const [pts, setPts] = useState<V2[]>([[-4.2, -2], [-2.6, 2], [-1.6, 2.3], [0.4, -2.2], [2.6, 2.6], [4.2, 0]]);
  const [kind, setKind] = useState<SplineKind>('uniform');
  const [ghost, setGhost] = useState(true);
  const s = splineFn(pts, kind);
  const marks = sample(s.at, s.segments * 6);
  const info = KINDS.find((k) => k.id === kind)!;

  return (
    <div className="mp-body">
      <Plane geom={geom} handles={pointHandles(pts, setPts, (i) => `P${i}`)} label="Точки, через которые проходит сплайн">
        <path d={polyD(geom, pts)} className="mp-guide" />
        {ghost && kind !== 'centripetal' && <path d={curveD(geom, splineFn(pts, 'centripetal').at, 300)} className="mp-ghost" />}
        <path d={curveD(geom, s.at, 300)} className="mp-curve cv-thick mp-tone-a" />
        {marks.map((p, i) => (
          <circle key={i} cx={geom.x(p[0])} cy={geom.y(p[1])} r={2.2} className="mp-dot mp-tone-b" />
        ))}
      </Plane>
      <div className="mp-side">
        <div className="mp-tabs" role="radiogroup" aria-label="Вид сплайна">
          {KINDS.map((k) => (
            <button key={k.id} role="radio" aria-checked={kind === k.id} className={`btn btn-ghost ${kind === k.id ? 'active' : ''}`} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
        <label className="cv-check">
          <input type="checkbox" checked={ghost} onChange={(e) => setGhost(e.target.checked)} /> пунктиром — centripetal для сравнения
        </label>
        <Readout
          rows={[
            ['проходит через точки', kind === 'bspline' ? 'только через концы' : 'через все'],
            ['гладкость на стыках', kind === 'bspline' ? 'C² (и кривизна)' : 'C¹ (касательная)'],
            ['параметризация α', kind === 'bspline' ? '—' : String(ALPHA[kind])],
            ['сегментов (кубик Безье в SVG)', String(s.segments)],
          ]}
        />
        <p className="sp-hint">
          {info.note} Фиолетовые точки — равные шаги параметра: где они реже, там при равномерном t объект летит быстрее.
        </p>
      </div>
    </div>
  );
}

function ArcLengthMode({ geom }: { geom: PlaneGeom }) {
  const [pts, setPts] = useState<V2[]>([[-4, -3], [-3.6, -2.2], [4.5, 4.5], [4, -3.5]]);
  const [u, setU] = useState(0.3);
  const [playing, setPlaying] = usePlay(u, setU, 4000);
  const f = (x: number) => bezierAt(pts, x);
  const table = arcTable(f, 300);
  const N = 12;
  const byT = sample(f, N);
  const byS = Array.from({ length: N + 1 }, (_, i) => f(uAtLength(table, (i / N) * table.total)));
  const tS = uAtLength(table, u * table.total);
  const speeds = sample((x) => bezierTangent(pts, x), 60).map(length);
  const ratio = Math.min(...speeds) > 1e-6 ? fmt(Math.max(...speeds) / Math.min(...speeds), 1) : '∞';
  const pT = f(u);
  const pS = f(tS);

  return (
    <div className="mp-body">
      <Plane geom={geom} handles={pointHandles(pts, setPts, (i) => `P${i}`)} label="Кривая Безье: равные шаги параметра и равные шаги длины">
        <path d={polyD(geom, pts)} className="mp-guide" />
        <path d={curveD(geom, f, 200)} className="mp-curve mp-tone-a" />
        {byT.map((p, i) => (
          <circle key={`t${i}`} cx={geom.x(p[0])} cy={geom.y(p[1])} r={3} className="mp-dot mp-tone-b" />
        ))}
        {byS.map((p, i) => (
          <rect key={`s${i}`} x={geom.x(p[0]) - 3} y={geom.y(p[1]) - 3} width={6} height={6} className="mp-dot mp-tone-c" />
        ))}
        <circle cx={geom.x(pT[0])} cy={geom.y(pT[1])} r={7} className="mp-dot mp-tone-b cv-runner" />
        <circle cx={geom.x(pS[0])} cy={geom.y(pS[1])} r={7} className="mp-dot mp-tone-c cv-runner" />
      </Plane>
      <div className="mp-side">
        <Slider label="доля времени" value={u} onChange={setU} show={fmt(u)} />
        <button className="btn btn-ghost cv-play" onClick={() => setPlaying(!playing)}>
          {playing ? '❚❚ пауза' : '▶ запустить оба'}
        </button>
        <Readout
          rows={[
            ['длина кривой L (таблица, 300 шагов)', fmt(table.total)],
            ['● по параметру: t = доля', `t = ${fmt(u)}, пройдено ${fmt((table.lens[Math.round(u * table.n)] / table.total) * 100, 0)}%`],
            ['■ по длине: s = доля · L', `s = ${fmt(u * table.total)} → t = ${fmt(tS)}`],
            ['скорость |B′| макс / мин', ratio],
          ]}
        />
        <p className="sp-hint">
          Фиолетовые круги — равные шаги t, зелёные квадраты — равные шаги длины дуги. Где контрольные точки сжаты, круги
          слипаются: объект по t ползёт, а потом проносится. Зелёный бегун идёт с постоянной скоростью — так работают
          <code>getPointAt</code> в Three.js и <code>offset-distance</code> в CSS.
        </p>
      </div>
    </div>
  );
}

/**
 * Кривые: построение де Кастельжо с касательной и разбиением, сплайны через точки (Catmull-Rom с разной
 * параметризацией, B-сплайн), равномерное движение по таблице длин дуги.
 */
export function CurveViz({ initial = 'casteljau', title }: { initial?: Mode; title?: string }) {
  const [mode, setMode] = useState<Mode>(initial);
  const geom = planeGeom(5);
  return (
    <figure className="viz curve-viz">
      <figcaption className="viz-title">{title ?? 'Кривые: тяните контрольные точки'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {MODES.map((m) => (
          <button key={m.id} role="tab" aria-selected={mode === m.id} className={`btn btn-ghost ${mode === m.id ? 'active' : ''}`} onClick={() => setMode(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      {mode === 'casteljau' && <CasteljauMode geom={geom} />}
      {mode === 'spline' && <SplineMode geom={geom} />}
      {mode === 'arclength' && <ArcLengthMode geom={geom} />}
      {mode === 'casteljau' && (
        <div className="viz-note">
          Каждый уровень — линейная интерполяция (lerp) соседних точек предыдущего с тем же t: 4 точки → 3 → 2 → 1. Последний
          отрезок (красная стрелка) касается кривой — это и есть направление движения. Галочка «разбить» показывает побочный
          результат: крайние точки уровней — контрольные точки двух половинок, которые вместе дают ту же кривую.
        </div>
      )}
    </figure>
  );
}
