// 38/01: путь треугольника по конвейеру на кадре 32×18. Шаги «◀ ▶» идут по стадиям; на каждой — картинка
// промежуточного результата и числа выбранной вершины (до окна просмотра) или пикселя под мышью (после).
// Ползунки двигают камеру и поворачивают треугольник; второй, серый треугольник уже нарисован — на нём виден тест
// глубины. Модель — pipeline.ts (тест pipeline.test.ts).

import { useMemo, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { CAMERA, DEFAULTS, FH, FW, num, runPipeline, type PipelineResult, type RGB, type VertexTrace } from './pipeline';

type StageId = 'input' | 'vertex' | 'clip' | 'divide' | 'viewport' | 'raster' | 'fragment' | 'depth' | 'blend' | 'frame';

const STAGES: { id: StageId; title: string; who: 'prog' | 'fixed' | 'mem'; text: string }[] = [
  { id: 'input', title: 'Вершины', who: 'mem', text: 'В буфере лежат три вершины: позиция в координатах самого треугольника и цвет. Вид сверху: треугольники, камера и её угол обзора.' },
  { id: 'vertex', title: 'Вершинный шейдер', who: 'prog', text: 'Твоя программа: для каждой вершины clip = P · V · M · позиция. M поворачивает треугольник, V ставит его перед камерой, P готовит перспективу — в w попадает расстояние до камеры.' },
  { id: 'clip', title: 'Отсечение', who: 'fixed', text: 'Железо проверяет −w ≤ x, y, z ≤ w. Вершина снаружи — треугольник обрезается по краю объёма видимости (урок 05). Здесь картинка — уже после деления, в квадрате NDC.' },
  { id: 'divide', title: 'Деление на w', who: 'fixed', text: 'x, y, z делятся на w — так дальнее становится меньше. Получаются нормализованные координаты (NDC): видимое — от −1 до 1 по каждой оси.' },
  { id: 'viewport', title: 'Окно просмотра', who: 'fixed', text: 'NDC → пиксели: x = (x + 1) / 2 · ширина, y = (1 − y) / 2 · высота (ряды кадра идут сверху вниз), глубина = (z + 1) / 2.' },
  { id: 'raster', title: 'Растеризация', who: 'fixed', text: 'Для каждого пикселя рядом с треугольником: лежит ли его ЦЕНТР внутри всех трёх рёбер? Покрытый пиксель становится фрагментом.' },
  { id: 'fragment', title: 'Фрагментный шейдер', who: 'prog', text: 'Твоя программа: для каждого фрагмента — цвет. Здесь он смешан из цветов вершин по весам — по тому, насколько пиксель близок к каждой вершине.' },
  { id: 'depth', title: 'Тест глубины', who: 'fixed', text: 'Серый треугольник уже нарисован, его глубины лежат в буфере глубины. Фрагмент проходит, если он ближе (меньше), — иначе выброшен (×).' },
  { id: 'blend', title: 'Смешивание', who: 'fixed', text: 'Прошедший фрагмент записывается в кадр: непрозрачный — заменяет пиксель, полупрозрачный — смешивается: цвет · α + старый · (1 − α).' },
  { id: 'frame', title: 'Буфер кадра', who: 'mem', text: 'Готовый кадр — массив байтов RGBA, ряд за рядом, как ImageData. Под картинкой — он же в настоящем размере (×2): 32 × 18 пикселей.' },
];

const WHO = { prog: 'программирует разработчик', fixed: 'делает видеокарта сама', mem: 'данные в памяти' } as const;
const VNAMES = ['v0', 'v1', 'v2'];
const VCLASS = ['pl-v0', 'pl-v1', 'pl-v2'];
const S = 10; // пикселей SVG на пиксель кадра

const rgb = (c: RGB | number[]) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
const vec = (v: number[], d = 2) => `(${v.map((n) => num(n, d)).join('; ')})`;

function Pixels({ data, dim }: { data: Uint8ClampedArray; dim?: boolean }) {
  const cells = [];
  for (let y = 0; y < FH; y++)
    for (let x = 0; x < FW; x++) {
      const i = (y * FW + x) * 4;
      cells.push(<rect key={`${x},${y}`} x={x * S} y={y * S} width={S} height={S} fill={rgb([data[i], data[i + 1], data[i + 2]])} opacity={dim ? 0.55 : 1} />);
    }
  return <g>{cells}</g>;
}

function GridLines() {
  return (
    <g className="pl-grid" aria-hidden="true">
      {Array.from({ length: FW + 1 }, (_, x) => <line key={`v${x}`} x1={x * S} y1={0} x2={x * S} y2={FH * S} />)}
      {Array.from({ length: FH + 1 }, (_, y) => <line key={`h${y}`} x1={0} y1={y * S} x2={FW * S} y2={y * S} />)}
    </g>
  );
}

const tri = (v: VertexTrace[], f: (t: VertexTrace) => [number, number]) => v.map((t) => f(t).join(',')).join(' ');

/** Вид сверху (плоскость x–z): треугольники, камера и её горизонтальный угол обзора. */
function TopView({ r }: { r: PipelineResult }) {
  const k = 26;
  const cx = (FW * S) / 2;
  const cy = (FH * S) / 2;
  const m = (x: number, z: number): [number, number] => [cx + x * k, cy + z * k * 0.62];
  const [ex, , ez] = r.eye;
  const look = Math.atan2(-ez, -ex);
  const half = Math.atan(Math.tan((CAMERA.fov * Math.PI) / 360) * (FW / FH));
  const ray = (a: number): [number, number] => m(ex + Math.cos(a) * 5, ez + Math.sin(a) * 5);
  const E = m(ex, ez);
  const L = ray(look - half);
  const R = ray(look + half);
  return (
    <g>
      <rect className="pl-bg" x={0} y={0} width={FW * S} height={FH * S} />
      <polygon className="pl-frustum" points={`${E.join(',')} ${L.join(',')} ${R.join(',')}`} />
      <polygon className="pl-tri-b-top" points={tri(r.b, (t) => m(t.world[0], t.world[2]))} />
      <polygon className="pl-tri-a-top" points={tri(r.a, (t) => m(t.world[0], t.world[2]))} />
      {r.a.map((t, i) => {
        const [x, y] = m(t.world[0], t.world[2]);
        return <circle key={i} className={VCLASS[i]} cx={x} cy={y} r={3.2} />;
      })}
      <circle className="pl-eye" cx={E[0]} cy={E[1]} r={5} />
      <text className="pl-label" x={E[0] + 8} y={E[1] + 4}>камера</text>
      <text className="pl-label" x={6} y={14}>вид сверху: ось x вправо, ось z вниз</text>
    </g>
  );
}

/** Квадрат NDC растянут на кадр — так его и растягивает окно просмотра. */
function NdcView({ r, stage }: { r: PipelineResult; stage: StageId }) {
  const m = (t: VertexTrace): [number, number] => (t.ndc ? [((t.ndc[0] + 1) / 2) * FW * S, ((1 - t.ndc[1]) / 2) * FH * S] : [0, 0]);
  return (
    <g>
      <rect className="pl-bg" x={0} y={0} width={FW * S} height={FH * S} />
      <line className="pl-axis" x1={0} y1={(FH * S) / 2} x2={FW * S} y2={(FH * S) / 2} />
      <line className="pl-axis" x1={(FW * S) / 2} y1={0} x2={(FW * S) / 2} y2={FH * S} />
      <text className="pl-label" x={4} y={12}>(−1; 1)</text>
      <text className="pl-label" x={FW * S - 4} y={FH * S - 4} textAnchor="end">(1; −1)</text>
      {r.b.every((t) => t.ndc) && <polygon className="pl-tri-b" points={tri(r.b, m)} />}
      {r.a.every((t) => t.ndc) && <polygon className="pl-tri-a" points={tri(r.a, m)} />}
      {r.a.map((t, i) => {
        if (!t.ndc) return null;
        const [x, y] = m(t);
        return (
          <g key={i}>
            <circle className={`${VCLASS[i]} ${stage === 'clip' && !t.inside ? 'pl-out' : ''}`} cx={x} cy={y} r={4} />
            {stage === 'divide' && (
              <text className="pl-label" x={x + 6} y={y - 5}>
                {VNAMES[i]} ({num(t.ndc[0])}; {num(t.ndc[1])})
              </text>
            )}
          </g>
        );
      })}
    </g>
  );
}

function stagePicture(stage: StageId, r: PipelineResult, quads: boolean) {
  if (stage === 'input' || stage === 'vertex') return <TopView r={r} />;
  if (stage === 'clip' || stage === 'divide') return <NdcView r={r} stage={stage} />;
  const pts = (v: VertexTrace[]) => tri(v, (t) => [t.screen![0] * S, t.screen![1] * S]);
  const aOk = r.a.every((t) => t.screen);
  const outline = aOk && <polygon className="pl-outline" points={pts(r.a)} />;
  if (stage === 'viewport' || stage === 'raster' || stage === 'fragment') {
    return (
      <g>
        <rect className="pl-bg" x={0} y={0} width={FW * S} height={FH * S} />
        {stage === 'fragment' && r.fragments.map((f) => <rect key={`${f.x},${f.y}`} x={f.x * S} y={f.y * S} width={S} height={S} fill={rgb(f.color)} />)}
        {stage === 'raster' && quads && r.helpers.map(([x, y]) => <rect key={`h${x},${y}`} className="pl-helper" x={x * S} y={y * S} width={S} height={S} />)}
        {stage === 'raster' && r.fragments.map((f) => <rect key={`${f.x},${f.y}`} className="pl-covered" x={f.x * S} y={f.y * S} width={S} height={S} />)}
        <GridLines />
        {stage === 'raster' && quads && (
          <g className="pl-quads" aria-hidden="true">
            {Array.from({ length: FW / 2 + 1 }, (_, x) => <line key={`qv${x}`} x1={x * 2 * S} y1={0} x2={x * 2 * S} y2={FH * S} />)}
            {Array.from({ length: FH / 2 + 1 }, (_, y) => <line key={`qh${y}`} x1={0} y1={y * 2 * S} x2={FW * S} y2={y * 2 * S} />)}
          </g>
        )}
        {stage !== 'fragment' &&
          Array.from({ length: FW * FH }, (_, k) => {
            const x = k % FW;
            const y = Math.floor(k / FW);
            return <circle key={k} className="pl-center" cx={(x + 0.5) * S} cy={(y + 0.5) * S} r={0.9} />;
          })}
        {outline}
        {stage === 'viewport' &&
          r.a.map((t, i) =>
            t.screen ? (
              <g key={i}>
                <circle className={VCLASS[i]} cx={t.screen[0] * S} cy={t.screen[1] * S} r={3.5} />
                <text className="pl-label pl-halo" x={t.screen[0] * S + 6} y={t.screen[1] * S + (i === 2 ? -4 : 13)}>
                  ({num(t.screen[0], 1)}; {num(t.screen[1], 1)})
                </text>
              </g>
            ) : null,
          )}
      </g>
    );
  }
  if (stage === 'depth') {
    return (
      <g>
        <Pixels data={r.before} />
        {r.depth.map((f) =>
          f.pass ? (
            <rect key={`${f.x},${f.y}`} x={f.x * S} y={f.y * S} width={S} height={S} fill={rgb(f.color)} />
          ) : (
            <g key={`${f.x},${f.y}`} className="pl-fail">
              <line x1={f.x * S + 2} y1={f.y * S + 2} x2={f.x * S + S - 2} y2={f.y * S + S - 2} />
              <line x1={f.x * S + S - 2} y1={f.y * S + 2} x2={f.x * S + 2} y2={f.y * S + S - 2} />
            </g>
          ),
        )}
        <GridLines />
        {outline}
      </g>
    );
  }
  return (
    <g>
      <Pixels data={r.frame} />
      <GridLines />
    </g>
  );
}

function VertexNumbers({ r, stage, vi }: { r: PipelineResult; stage: StageId; vi: number }) {
  const t = r.a[vi];
  const rows: [string, string][] = [];
  if (stage === 'input') {
    rows.push(['позиция', vec(t.local.slice(0, 3))], ['цвет', `(${t.color.join(', ')})`]);
  } else if (stage === 'vertex') {
    rows.push(['M · позиция (мир)', vec(t.world)], ['V · мир (камера)', vec(t.view)], ['P · камера = clip', vec(t.clip)], ['w', `${num(t.clip[3])} — расстояние до камеры по взгляду`]);
  } else if (stage === 'clip') {
    const [x, y, z, w] = t.clip;
    const ok = (v: number) => -w <= v && v <= w;
    rows.push(['clip', vec(t.clip)]);
    for (const [n, v] of [['x', x], ['y', y], ['z', z]] as const) rows.push([`−w ≤ ${n} ≤ w`, `${num(-w)} ≤ ${num(v)} ≤ ${num(w)} ${ok(v) ? '✓' : '✗'}`]);
    rows.push(['итог', t.inside ? 'внутри — отсекать нечего' : 'снаружи — треугольник обрежут (урок 05)']);
  } else if (stage === 'divide' && t.ndc) {
    rows.push(['clip', vec(t.clip)], ['x / w', `${num(t.clip[0])} / ${num(t.clip[3])} = ${num(t.ndc[0], 3)}`], ['y / w', `${num(t.clip[1])} / ${num(t.clip[3])} = ${num(t.ndc[1], 3)}`], ['z / w', `${num(t.clip[2])} / ${num(t.clip[3])} = ${num(t.ndc[2], 3)}`]);
  } else if (stage === 'viewport' && t.ndc && t.screen) {
    rows.push(
      ['x', `(${num(t.ndc[0], 3)} + 1) / 2 · ${FW} = ${num(t.screen[0], 2)}`],
      ['y', `(1 − ${num(t.ndc[1], 3)}) / 2 · ${FH} = ${num(t.screen[1], 2)}`],
      ['глубина', `(${num(t.ndc[2], 3)} + 1) / 2 = ${num(t.screen[2], 3)}`],
      ['пиксель', `(${Math.floor(t.screen[0])}; ${Math.floor(t.screen[1])})`],
    );
  }
  return (
    <table className="pl-table">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <th>{k}</th>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function PixelNumbers({ r, stage, at, alpha }: { r: PipelineResult; stage: StageId; at: [number, number] | null; alpha: number }) {
  const covered = r.fragments.length;
  const passed = r.depth.filter((d) => d.pass).length;
  if (!at) {
    return (
      <p className="pl-hint">
        {stage === 'raster' && `Покрыто пикселей: ${covered}.${r.helpers.length ? ` В квадратах 2×2 к ним добавляются ещё ${r.helpers.length} «помощников».` : ''} `}
        {stage === 'depth' && `Прошли тест: ${passed} из ${covered}, выброшено ${covered - passed}. `}
        {r.area === 0 && 'Треугольник повёрнут ребром к камере — площадь 0, пикселей нет. '}
        Наведи мышь на пиксель — здесь появятся его числа.
      </p>
    );
  }
  const [x, y] = at;
  const f = r.depth.find((d) => d.x === x && d.y === y);
  const helper = r.helpers.some(([hx, hy]) => hx === x && hy === y);
  const rows: [string, string][] = [['пиксель', `(${x}; ${y}), центр (${x},5; ${y},5)`]];
  if (stage === 'frame') {
    const i = (y * FW + x) * 4;
    rows.push(['индекс', `(${y} · ${FW} + ${x}) · 4 = ${i}`], ['data[i … i + 3]', Array.from(r.frame.slice(i, i + 4)).join(', ')]);
  } else if (!f) {
    rows.push(['покрыт?', helper && stage === 'raster' ? 'нет, но шейдер для него всё равно посчитают — «помощник» в квадрате 2×2' : 'нет — центр снаружи треугольника']);
  } else {
    rows.push(['веса (b0, b1, b2)', vec(f.bary, 3)]);
    if (stage === 'fragment') {
      rows.push(['с поправкой на w', vec(f.persp, 3)]);
      rows.push(['цвет', `${num(f.persp[0], 2)}·v0 + ${num(f.persp[1], 2)}·v1 + ${num(f.persp[2], 2)}·v2 = (${f.color.join(', ')})`]);
    }
    if (stage === 'depth' || stage === 'blend') {
      rows.push(['глубина фрагмента', num(f.depth, 4)], ['в буфере глубины', f.stored === 1 ? '1 (пусто)' : num(f.stored, 4)], ['тест LESS', f.pass ? `${num(f.depth, 4)} < ${num(f.stored, 4)} → проходит` : `${num(f.depth, 4)} ≥ ${num(f.stored, 4)} → выброшен`]);
    }
    if (stage === 'blend' && f.pass) {
      rows.push(['было', `(${f.before.join(', ')})`], ['стало', alpha === 1 ? `(${f.after.join(', ')}) — непрозрачный заменяет` : `(${f.color.join(', ')}) · ${num(alpha)} + (${f.before.join(', ')}) · ${num(1 - alpha)} = (${f.after.join(', ')})`]);
    }
  }
  return (
    <table className="pl-table">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <th>{k}</th>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Маленький кадр в настоящем размере (×2), как его увидит экран. */
function RealSize({ data }: { data: Uint8ClampedArray }) {
  const url = useMemo(() => {
    if (typeof document === 'undefined') return '';
    const c = document.createElement('canvas');
    c.width = FW;
    c.height = FH;
    const g = c.getContext('2d');
    if (!g) return '';
    g.putImageData(new ImageData(new Uint8ClampedArray(data), FW, FH), 0, 0);
    return c.toDataURL();
  }, [data]);
  return url ? <img className="pl-real" src={url} width={FW * 2} height={FH * 2} alt="Кадр 32 × 18 в двойном размере" /> : null;
}

export function PipelineViz({ title }: { title?: string }) {
  const [si, setSi] = useState(0);
  const [p, setP] = useState(DEFAULTS);
  const [vi, setVi] = useState(2);
  const [quads, setQuads] = useState(false);
  const [at, setAt] = useState<[number, number] | null>(null);
  const r = useMemo(() => runPipeline(p), [p]);
  const stage = STAGES[si];
  const pixelStage = si >= 5;

  const move = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!pixelStage) return;
    const b = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - b.left) / b.width) * FW);
    const y = Math.floor(((e.clientY - b.top) / b.height) * FH);
    setAt(x >= 0 && y >= 0 && x < FW && y < FH ? [x, y] : null);
  };
  const slider = (key: 'yaw' | 'pitch' | 'spin', label: string, min: number, max: number) => (
    <label className="pl-slider">
      <span>
        {label}: {p[key]}°
      </span>
      <input type="range" min={min} max={max} value={p[key]} onChange={(e) => setP({ ...p, [key]: Number(e.target.value) })} />
    </label>
  );

  return (
    <figure className="viz pl-viz">
      <figcaption className="viz-title">{title ?? 'Конвейер: как треугольник становится пикселями'}</figcaption>
      <ol className="pl-stages" aria-label="Стадии конвейера">
        {STAGES.map((s, i) => (
          <li key={s.id}>
            <button className={`pl-stage pl-${s.who} ${i === si ? 'active' : ''} ${i < si ? 'done' : ''}`} aria-current={i === si ? 'step' : undefined} onClick={() => setSi(i)}>
              {i + 1}. {s.title}
            </button>
          </li>
        ))}
      </ol>
      <div className="pl-nav">
        <button className="btn btn-sm" onClick={() => setSi(Math.max(0, si - 1))} disabled={si === 0} aria-label="Предыдущая стадия">
          ◀
        </button>
        <button className="btn btn-sm" onClick={() => setSi(Math.min(STAGES.length - 1, si + 1))} disabled={si === STAGES.length - 1} aria-label="Следующая стадия">
          ▶
        </button>
        <b>
          {si + 1}. {stage.title}
        </b>
        <span className={`pl-who pl-${stage.who}`}>{WHO[stage.who]}</span>
      </div>
      <p className="pl-text">{stage.text}</p>

      <div className="pl-body">
        <div className="pl-picture">
          <svg
            className="pl-svg"
            viewBox={`0 0 ${FW * S} ${FH * S}`}
            onPointerMove={move}
            onPointerLeave={() => setAt(null)}
            role="img"
            aria-label={`Стадия «${stage.title}»`}
          >
            {stagePicture(stage.id, r, quads)}
            {pixelStage && at && <rect className="pl-hover" x={at[0] * S} y={at[1] * S} width={S} height={S} />}
          </svg>
          {stage.id === 'frame' && (
            <div className="pl-real-wrap">
              <RealSize data={r.frame} /> <span className="pl-hint">настоящий размер ×2</span>
            </div>
          )}
        </div>
        <div className="pl-numbers" aria-live="polite">
          {pixelStage ? (
            <PixelNumbers r={r} stage={stage.id} at={at} alpha={p.alpha} />
          ) : (
            <>
              <div className="pl-vpick" role="group" aria-label="Вершина">
                {VNAMES.map((n, i) => (
                  <button key={n} className={`btn btn-ghost btn-sm ${i === vi ? 'active' : ''}`} aria-pressed={i === vi} onClick={() => setVi(i)}>
                    <span className={`pl-dot ${VCLASS[i]}`} /> {n}
                  </button>
                ))}
              </div>
              <VertexNumbers r={r} stage={stage.id} vi={vi} />
            </>
          )}
        </div>
      </div>

      <div className="pl-controls">
        {slider('yaw', 'камера вокруг', -70, 70)}
        {slider('pitch', 'камера вверх-вниз', -50, 50)}
        {slider('spin', 'поворот треугольника', -90, 90)}
        <label className="pl-check">
          <input type="checkbox" checked={p.alpha < 1} onChange={(e) => setP({ ...p, alpha: e.target.checked ? 0.6 : 1 })} /> полупрозрачный (α = 0,6)
        </label>
        {stage.id === 'raster' && (
          <label className="pl-check">
            <input type="checkbox" checked={quads} onChange={(e) => setQuads(e.target.checked)} /> квадраты 2 × 2
          </label>
        )}
        <button className="btn btn-ghost btn-sm" onClick={() => setP(DEFAULTS)}>
          Сбросить
        </button>
      </div>
      <div className="viz-note pl-small">
        Схема, а не снимок экрана: всё посчитано на процессоре той же моделью, что ты напишешь в модуле. Цветной треугольник — тот, за
        которым мы следим; серый нарисован раньше. Камера: угол обзора {CAMERA.fov}°, ближняя плоскость {num(CAMERA.near)}, дальняя {CAMERA.far}.
      </div>
    </figure>
  );
}
