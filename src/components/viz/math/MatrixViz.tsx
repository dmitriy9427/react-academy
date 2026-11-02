import { useState } from 'react';
import { Arrow, Plane, planeGeom, type PlaneGeom } from './Plane';
import { IDENTITY, apply, det2, fmt, multiply, rotation, scaling, shear, translation, type M3, type V2 } from './math2d';

type Mode = 'basis' | 'compose';

/** Буква F: несимметрична, поэтому видно и поворот, и зеркало. */
const SHAPE: V2[] = [
  [0, 0], [0, 2], [1.4, 2], [1.4, 1.6], [0.4, 1.6], [0.4, 1.2], [1.1, 1.2], [1.1, 0.8], [0.4, 0.8], [0.4, 0],
];

function Shape({ geom, m, className }: { geom: PlaneGeom; m: M3; className: string }) {
  return <polygon points={SHAPE.map((p) => geom.pt(apply(m, p))).join(' ')} className={className} />;
}

/** Сетка исходного пространства после преобразования: видно, куда «уехали» клетки. */
function Grid({ geom, m }: { geom: PlaneGeom; m: M3 }) {
  const n = 3;
  const lines = [];
  for (let i = -n; i <= n; i++) {
    const [x1, y1] = apply(m, [i, -n]);
    const [x2, y2] = apply(m, [i, n]);
    const [x3, y3] = apply(m, [-n, i]);
    const [x4, y4] = apply(m, [n, i]);
    lines.push(
      <g key={i}>
        <line x1={geom.x(x1)} y1={geom.y(y1)} x2={geom.x(x2)} y2={geom.y(y2)} className="mp-tgrid" />
        <line x1={geom.x(x3)} y1={geom.y(y3)} x2={geom.x(x4)} y2={geom.y(y4)} className="mp-tgrid" />
      </g>,
    );
  }
  return <g>{lines}</g>;
}

function MatrixTable({ m, label }: { m: M3; label: string }) {
  return (
    <div className="mx-matrix" aria-label={label}>
      <span className="mx-name">{label}</span>
      <table>
        <tbody>
          {[0, 1, 2].map((r) => (
            <tr key={r}>
              {[0, 1, 2].map((c) => (
                <td key={c} className={c === 0 && r < 2 ? 'mp-tone-a' : c === 1 && r < 2 ? 'mp-tone-b' : c === 2 && r < 2 ? 'mp-tone-c' : 'mx-dim'}>
                  {fmt(m[r * 3 + c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const PRESETS: { name: string; m: M3 }[] = [
  { name: 'единичная', m: IDENTITY },
  { name: 'поворот 30°', m: rotation(Math.PI / 6) },
  { name: 'масштаб 2 × 0.5', m: scaling(2, 0.5) },
  { name: 'сдвиг (shear)', m: shear(0.8, 0) },
  { name: 'зеркало по x', m: scaling(-1, 1) },
  { name: 'вырожденная', m: [1, 2, 0, 0.5, 1, 0, 0, 0, 1] },
];

type StepKind = 'S' | 'R' | 'T';
interface Step {
  kind: StepKind;
  on: boolean;
}
// масштаб только по x: равномерный масштаб перестановочен с поворотом, и разница порядка не видна
const STEP_NAME: Record<StepKind, string> = { S: 'масштаб S', R: 'поворот R', T: 'перенос T' };

/**
 * Матрица как «куда уходят базисные векторы» (тяни концы i′ и j′ и начало координат) и
 * композиция преобразований: порядок шагов меняет результат.
 */
export function MatrixViz({ initial = 'basis', title }: { initial?: Mode; title?: string }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [m, setM] = useState<M3>(rotation(Math.PI / 6));
  const [steps, setSteps] = useState<Step[]>([
    { kind: 'S', on: true },
    { kind: 'R', on: true },
    { kind: 'T', on: true },
  ]);
  const [sx, setSx] = useState(1.5);
  const [angle, setAngle] = useState(45);
  const [t, setT] = useState<V2>([2, 1]);
  const geom = planeGeom(5);

  const o: V2 = [m[2], m[5]];
  const iTip: V2 = [m[2] + m[0], m[5] + m[3]];
  const jTip: V2 = [m[2] + m[1], m[5] + m[4]];
  const det = det2(m);

  const stepMatrix = (k: StepKind): M3 => (k === 'S' ? scaling(sx, 1) : k === 'R' ? rotation((angle * Math.PI) / 180) : translation(t[0], t[1]));
  // шаги применяются к объекту сверху вниз: каждая следующая матрица умножается слева
  const active = steps.filter((s) => s.on);
  const partial = active.reduce<M3[]>((acc, s) => [...acc, multiply(stepMatrix(s.kind), acc[acc.length - 1] ?? IDENTITY)], []);
  const total = partial[partial.length - 1] ?? IDENTITY;
  const formula = active.length ? `M = ${[...active].reverse().map((s) => s.kind).join(' · ')}` : 'M = I';

  const move = (i: number, d: -1 | 1) =>
    setSteps((old) => {
      const j = i + d;
      if (j < 0 || j >= old.length) return old;
      const next = [...old];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  return (
    <figure className="viz matrix-viz">
      <figcaption className="viz-title">{title ?? 'Матрицы преобразований на плоскости'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {(
          [
            ['basis', 'матрица = новый базис'],
            ['compose', 'порядок умножения'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={mode === id} className={`btn btn-ghost ${mode === id ? 'active' : ''}`} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>
      {mode === 'basis' ? (
        <div className="mp-body">
          <Plane
            geom={geom}
            label="Преобразование базиса"
            handles={[
              { id: 'i', at: iTip, label: 'i′', className: 'mp-tone-a', onChange: (update) =>
                  setM((v) => {
                    const [x, y] = update([v[2] + v[0], v[5] + v[3]]);
                    return [x - v[2], v[1], v[2], y - v[5], v[4], v[5], 0, 0, 1];
                  }),
              },
              { id: 'j', at: jTip, label: 'j′', className: 'mp-tone-b', onChange: (update) =>
                  setM((v) => {
                    const [x, y] = update([v[2] + v[1], v[5] + v[4]]);
                    return [v[0], x - v[2], v[2], v[3], y - v[5], v[5], 0, 0, 1];
                  }),
              },
              { id: 'o', at: o, label: 'начало', className: 'mp-tone-c', onChange: (update) =>
                  setM((v) => {
                    const [x, y] = update([v[2], v[5]]);
                    return [v[0], v[1], x, v[3], v[4], y, 0, 0, 1];
                  }),
              },
            ]}
          >
            <Grid geom={geom} m={m} />
            <Shape geom={geom} m={IDENTITY} className="mp-ghost" />
            <Shape geom={geom} m={m} className={`mp-shape ${det < 0 ? 'mp-area-neg' : ''}`} />
            <Arrow geom={geom} from={o} to={iTip} tone="a" />
            <Arrow geom={geom} from={o} to={jTip} tone="b" />
          </Plane>
          <div className="mp-side">
            <MatrixTable m={m} label="M" />
            <dl className="mp-readout">
              <div>
                <dt className="mp-tone-a">1-й столбец — куда ушёл i = (1, 0)</dt>
                <dd>
                  ({fmt(m[0])}, {fmt(m[3])})
                </dd>
              </div>
              <div>
                <dt className="mp-tone-b">2-й столбец — куда ушёл j = (0, 1)</dt>
                <dd>
                  ({fmt(m[1])}, {fmt(m[4])})
                </dd>
              </div>
              <div>
                <dt className="mp-tone-c">3-й столбец — перенос</dt>
                <dd>
                  ({fmt(m[2])}, {fmt(m[5])})
                </dd>
              </div>
              <div>
                <dt>det — множитель площади</dt>
                <dd>{fmt(det)}</dd>
              </div>
            </dl>
            <div className="mp-presets">
              {PRESETS.map((p) => (
                <button key={p.name} className="btn btn-ghost" onClick={() => setM(p.m)}>
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="mp-body">
          <Plane geom={geom} label="Композиция преобразований" handles={[]}>
            <Shape geom={geom} m={IDENTITY} className="mp-ghost" />
            {partial.slice(0, -1).map((pm, i) => (
              <Shape key={i} geom={geom} m={pm} className="mp-ghost mp-ghost-step" />
            ))}
            <Shape geom={geom} m={total} className="mp-shape" />
          </Plane>
          <div className="mp-side">
            <ol className="mx-steps">
              {steps.map((s, i) => (
                <li key={s.kind} className={s.on ? '' : 'mx-off'}>
                  <label>
                    <input type="checkbox" checked={s.on} onChange={() => setSteps((old) => old.map((x, k) => (k === i ? { ...x, on: !x.on } : x)))} />
                    {STEP_NAME[s.kind]}
                  </label>
                  {s.kind === 'S' && <input type="range" min={0.3} max={2} step={0.1} value={sx} onChange={(e) => setSx(Number(e.target.value))} aria-label="Масштаб по x" />}
                  {s.kind === 'R' && <input type="range" min={-180} max={180} step={5} value={angle} onChange={(e) => setAngle(Number(e.target.value))} aria-label="Угол" />}
                  {s.kind === 'T' && (
                    <input type="range" min={-3} max={3} step={0.5} value={t[0]} onChange={(e) => setT([Number(e.target.value), t[1]])} aria-label="Перенос по x" />
                  )}
                  <span className="mx-val">{s.kind === 'S' ? `x×${fmt(sx, 1)}` : s.kind === 'R' ? `${angle}°` : `(${fmt(t[0], 1)}, ${fmt(t[1], 1)})`}</span>
                  <span className="mx-move">
                    <button className="btn btn-ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Поднять ${STEP_NAME[s.kind]}`}>
                      ↑
                    </button>
                    <button className="btn btn-ghost" onClick={() => move(i, 1)} disabled={i === steps.length - 1} aria-label={`Опустить ${STEP_NAME[s.kind]}`}>
                      ↓
                    </button>
                  </span>
                </li>
              ))}
            </ol>
            <code className="mx-formula">{formula}</code>
            <MatrixTable m={total} label="M" />
          </div>
        </div>
      )}
      <div className="viz-note">
        {mode === 'basis'
          ? det < -0.001
            ? 'det < 0 — фигура отразилась: порядок обхода вершин сменился (по нему GPU отличает лицевую грань от изнанки).'
            : Math.abs(det) < 0.001
              ? 'det = 0 — плоскость схлопнулась в линию: обратной матрицы нет, вернуть фигуру нельзя.'
              : 'Столбцы матрицы — это просто координаты, куда переехали базисные векторы i и j. Любая точка (x, y) = x·i + y·j уезжает в x·i′ + y·j′ — потому клетки остаются параллелограммами.'
          : 'Шаги применяются к фигуре сверху вниз (бледные — промежуточные). В записи матриц порядок обратный: M = T · R · S значит «сначала S, потом R, потом T». Поставьте перенос раньше поворота — фигура будет вращаться вокруг начала координат, а не вокруг себя.'}
      </div>
    </figure>
  );
}
