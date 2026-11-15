import { useState } from 'react';
import { Arrow, Plane, planeGeom } from './Plane';
import { add, angleBetween, cross, dot, fmt, length, normalize, project, sub, type V2 } from './math2d';

type Mode = 'add' | 'dot' | 'cross' | 'normalize' | 'reflect';

const MODES: { id: Mode; label: string }[] = [
  { id: 'add', label: 'a + b, a − b' },
  { id: 'normalize', label: 'длина и нормализация' },
  { id: 'dot', label: 'скалярное a · b' },
  { id: 'cross', label: 'векторное a × b' },
  { id: 'reflect', label: 'отражение reflect' },
];

const vec = (v: V2) => `(${fmt(v[0], 1)}, ${fmt(v[1], 1)})`;
const deg = (rad: number) => `${fmt((rad * 180) / Math.PI, 1)}°`;

/** Дуга угла между a и b у начала координат. */
function AngleArc({ a, b, geom }: { a: V2; b: V2; geom: ReturnType<typeof planeGeom> }) {
  if (length(a) === 0 || length(b) === 0) return null;
  const r = 0.8;
  const ua = normalize(a);
  const ub = normalize(b);
  // sweep по знаку векторного произведения: дуга всегда внутри меньшего угла
  const sweep = cross(a, b) > 0 ? 0 : 1;
  const k = geom.size / (2 * geom.range);
  return (
    <path
      d={`M${geom.x(ua[0] * r)} ${geom.y(ua[1] * r)} A${r * k} ${r * k} 0 0 ${sweep} ${geom.x(ub[0] * r)} ${geom.y(ub[1] * r)}`}
      className="mp-arc"
    />
  );
}

/**
 * Два вектора, которые можно тянуть мышью или стрелками, и операции над ними:
 * сумма и разность, длина и нормализация, скалярное (угол, проекция, освещение), векторное (площадь и ориентация).
 */
export function VectorViz({ initial = 'add', title }: { initial?: Mode; title?: string }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [a, setA] = useState<V2>([3, 1]);
  const [b, setB] = useState<V2>([1, 2.5]);
  const geom = planeGeom(5);

  const handles = [
    { id: 'a', at: a, label: 'a', className: 'mp-tone-a', onChange: setA },
    ...(mode === 'normalize' ? [] : [{ id: 'b', at: b, label: 'b', className: 'mp-tone-b', onChange: setB }]),
  ];

  const d = dot(a, b);
  const theta = angleBetween(a, b);
  const pr = project(a, b);
  const cz = cross(a, b);
  const na = normalize(a);
  // освещение по Ламберту: b — нормаль поверхности, a — направление на свет
  const lambert = Math.max(0, dot(normalize(a), normalize(b)));

  let body = null;
  let rows: [string, string][] = [];
  let note = '';

  if (mode === 'add') {
    const s = add(a, b);
    const diff = sub(a, b);
    body = (
      <>
        <Arrow geom={geom} from={a} to={s} tone="b" dashed />
        <Arrow geom={geom} from={b} to={s} tone="a" dashed />
        <Arrow geom={geom} to={s} tone="c" />
        <Arrow geom={geom} from={b} to={a} tone="d" />
        <Arrow geom={geom} to={a} tone="a" />
        <Arrow geom={geom} to={b} tone="b" />
        <text x={geom.x(s[0]) + 6} y={geom.y(s[1]) - 6} className="mp-label mp-tone-c">a + b</text>
      </>
    );
    rows = [
      ['a', vec(a)],
      ['b', vec(b)],
      ['a + b', vec(s)],
      ['a − b', vec(diff)],
    ];
    note =
      'Сумма — «пройти a, затем b» (правило треугольника; пунктир — то же в другом порядке, сумма коммутативна). Разность a − b — стрелка от конца b к концу a: так считают направление «от точки к точке».';
  } else if (mode === 'normalize') {
    body = (
      <>
        <circle cx={geom.x(0)} cy={geom.y(0)} r={geom.size / (2 * geom.range)} className="mp-unit" />
        <Arrow geom={geom} to={a} tone="a" />
        <Arrow geom={geom} to={na} tone="c" />
        <line x1={geom.x(a[0])} y1={geom.y(0)} x2={geom.x(a[0])} y2={geom.y(a[1])} className="mp-guide" />
        <text x={geom.x(na[0]) + 6} y={geom.y(na[1]) + 14} className="mp-label mp-tone-c">â</text>
      </>
    );
    rows = [
      ['a', vec(a)],
      ['|a| = √(x² + y²)', fmt(length(a))],
      ['â = a / |a|', `(${fmt(na[0])}, ${fmt(na[1])})`],
      ['|â|', length(a) === 0 ? '— (нулевой вектор)' : '1'],
    ];
    note =
      'Длина — теорема Пифагора по катетам x и y (пунктир). Нормализованный вектор â лежит на единичной окружности: направление то же, длина 1. Нулевой вектор нормализовать нельзя — направления у него нет.';
  } else if (mode === 'dot') {
    body = (
      <>
        <line x1={geom.x(a[0])} y1={geom.y(a[1])} x2={geom.x(pr[0])} y2={geom.y(pr[1])} className="mp-guide" />
        <AngleArc a={a} b={b} geom={geom} />
        <Arrow geom={geom} to={b} tone="b" />
        <Arrow geom={geom} to={pr} tone="c" />
        <Arrow geom={geom} to={a} tone="a" />
      </>
    );
    rows = [
      ['a · b = ax·bx + ay·by', fmt(d)],
      ['угол θ', deg(theta)],
      ['cos θ = a·b / (|a||b|)', fmt(Math.cos(theta))],
      ['проекция a на b', vec(pr)],
    ];
    note =
      d > 0.001
        ? 'a · b > 0 — векторы смотрят «в одну сторону» (угол меньше 90°). Зелёный — проекция a на b: тень a на прямую b.'
        : d < -0.001
          ? 'a · b < 0 — угол больше 90°, векторы смотрят в разные стороны: свет за поверхностью, враг позади.'
          : 'a · b = 0 — векторы перпендикулярны. Проекция вырождается в точку.';
  } else if (mode === 'reflect') {
    // a — точка, откуда летит луч: направление I = −a (из a в начало координат); b — нормаль поверхности (берём N̂)
    const I: V2 = [-a[0], -a[1]];
    const n = normalize(b);
    const k = dot(n, I);
    const r = sub(I, [2 * k * n[0], 2 * k * n[1]]);
    const t: V2 = [-n[1] * 6, n[0] * 6];
    const along: V2 = [k * n[0], k * n[1]];
    body = (
      <>
        <line x1={geom.x(-t[0])} y1={geom.y(-t[1])} x2={geom.x(t[0])} y2={geom.y(t[1])} className="mp-guide" />
        <Arrow geom={geom} from={a} to={[0, 0]} tone="a" />
        <Arrow geom={geom} from={a} to={add(a, along)} tone="d" dashed />
        <Arrow geom={geom} to={n} tone="b" />
        <Arrow geom={geom} to={r} tone="c" />
        <text x={geom.x(a[0] / 2) + 6} y={geom.y(a[1] / 2) - 6} className="mp-label mp-tone-a">I</text>
        <text x={geom.x(r[0]) + 6} y={geom.y(r[1]) - 6} className="mp-label mp-tone-c">R</text>
      </>
    );
    rows = [
      ['I = −a (из a в центр)', vec(I)],
      ['N = normalize(b)', `(${fmt(n[0])}, ${fmt(n[1])})`],
      ['dot(N, I)', fmt(k)],
      ['R = I − 2·dot(N, I)·N', `(${fmt(r[0])}, ${fmt(r[1])})`],
    ];
    note =
      k < 0
        ? 'Луч I летит из точки a к поверхности (серая линия) и отражается в R. dot(N, I) < 0 — луч идёт навстречу нормали. Пунктир — составляющая I вдоль N: reflect переворачивает именно её, а составляющую вдоль поверхности не трогает. Длина R равна длине I.'
        : 'dot(N, I) ≥ 0 — луч летит «из-под» поверхности, по нормали. reflect всё равно перевернёт составляющую вдоль N, но физического смысла в этом нет: нормаль должна смотреть навстречу лучу (для этого есть faceforward).';
  } else {
    // параллелограмм на a и b
    const s = add(a, b);
    body = (
      <>
        <polygon points={[[0, 0] as V2, a, s, b].map(geom.pt).join(' ')} className={`mp-area ${cz >= 0 ? 'mp-area-pos' : 'mp-area-neg'}`} />
        <AngleArc a={a} b={b} geom={geom} />
        <Arrow geom={geom} to={a} tone="a" />
        <Arrow geom={geom} to={b} tone="b" />
      </>
    );
    rows = [
      ['(a × b).z = ax·by − ay·bx', fmt(cz)],
      ['площадь параллелограмма', fmt(Math.abs(cz))],
      ['поворот от a к b', Math.abs(cz) < 0.001 ? 'векторы коллинеарны' : cz > 0 ? 'против часовой' : 'по часовой'],
    ];
    note =
      'В 3D a × b — вектор, перпендикулярный обоим (нормаль), длиной в площадь параллелограмма. На плоскости у него есть только z: модуль — площадь, знак — сторона. Знак отвечает на вопрос «точка слева или справа от отрезка» и задаёт порядок обхода треугольника (back-face culling).';
  }

  return (
    <figure className="viz vector-viz">
      <figcaption className="viz-title">{title ?? 'Векторы: тяни концы a и b'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {MODES.map((m) => (
          <button key={m.id} role="tab" aria-selected={mode === m.id} className={`btn btn-ghost ${mode === m.id ? 'active' : ''}`} onClick={() => setMode(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      <div className="mp-body">
        <Plane geom={geom} handles={handles} label="Плоскость с векторами a и b">
          {body}
        </Plane>
        <div className="mp-side">
          <dl className="mp-readout">
            {rows.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {mode === 'dot' && (
            <div className="mp-light">
              <span className="mp-light-swatch" style={{ opacity: 0.12 + 0.88 * lambert }} />
              <span>
                Освещение по Ламберту: b — нормаль, a — на свет. <code>max(0, â · b̂)</code> = <strong>{fmt(lambert)}</strong>
              </span>
            </div>
          )}
        </div>
      </div>
      <div className="viz-note">{note}</div>
    </figure>
  );
}
