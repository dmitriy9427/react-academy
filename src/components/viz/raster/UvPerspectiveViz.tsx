// 38/04: аффинная и перспективно-корректная интерполяция uv. Сцена «квадрат» — шахматка на наклонной
// поверхности, ползунок w дальнего края и разрезание на куски; сцена «треугольник из таблицы» — крупные пиксели
// с числами урока. Пиксель под мышью (или касанием) — полный расчёт обоими способами.
// Модель — uvperspective.ts (тест uvperspective.test.ts).

import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import {
  FLOOR_SIZE, SQUARES, TRI_SIZE, isDark, lessonTriangle, maxError, sampleAt, tiltedSquare, type Sample, type Tri, type Uv,
} from './uvperspective';

type Scene = 'floor' | 'tri';
type Mode = 'affine' | 'correct' | 'both';

const MODES: { id: Mode; title: string }[] = [
  { id: 'both', title: 'обе' },
  { id: 'affine', title: 'аффинная' },
  { id: 'correct', title: 'с поправкой на w' },
];
const NAMES = ['A', 'B', 'C'];
const FLOOR_PIXEL: [number, number] = [40, 62];
const TRI_PIXEL: [number, number] = [2, 2];

const num = (v: number, d = 3) => {
  const r = +v.toFixed(d);
  return (r < 0 ? '−' : '') + String(Math.abs(r)).replace('.', ',');
};

function Frame({ kind, tris, size, pixel, onPick }: {
  kind: 'affine' | 'correct';
  tris: Tri[];
  size: { width: number; height: number };
  pixel: [number, number];
  onPick: (p: [number, number]) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { width: W, height: H } = size;

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const s = sampleAt(tris, x + 0.5, y + 0.5);
        const color = !s ? [16, 19, 26] : isDark(s[kind]) ? [60, 66, 84] : [226, 200, 120];
        img.data.set([...color, 255], (y * W + x) * 4);
      }
    ctx.putImageData(img, 0, 0);
  }, [kind, tris, W, H]);

  const pick = (e: ReactPointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * W);
    const y = Math.floor(((e.clientY - r.top) / r.height) * H);
    onPick([Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y))]);
  };

  // толщина линий и рамки — в долях кадра: у сцен разное разрешение
  const unit = W / 400;
  const big = W <= 16;
  const box = big ? 1 : 2.4;

  return (
    <div className="uvp-frame">
      <div className="pl-small">{kind === 'affine' ? 'аффинная (экранные веса)' : 'с поправкой на w'}</div>
      <div className="uvp-stack">
        <canvas ref={canvas} width={W} height={H} />
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={`${kind === 'affine' ? 'Аффинная' : 'Перспективно-корректная'} интерполяция, выбран пиксель (${pixel[0]}, ${pixel[1]})`}
          onPointerMove={pick}
          onPointerDown={pick}
        >
          {tris.map((t, i) => (
            <polygon key={i} className="uvp-edge" strokeWidth={unit} points={t.map((v) => `${v.x},${v.y}`).join(' ')} />
          ))}
          <rect
            className="uvp-pick"
            strokeWidth={unit * 2.5}
            x={pixel[0] + 0.5 - box / 2}
            y={pixel[1] + 0.5 - box / 2}
            width={box}
            height={box}
          />
          {big &&
            tris[0].map((v, i) => (
              <text key={i} className="uvp-vertex" x={v.x + (i === 1 ? 0.15 : -0.15)} y={v.y + (i === 2 ? 0.45 : -0.15)} textAnchor={i === 1 ? 'start' : 'end'}>
                {NAMES[i]}
              </text>
            ))}
        </svg>
      </div>
    </div>
  );
}

function Calc({ s, t, pixel }: { s: Sample | null; t: Tri | null; pixel: [number, number] }) {
  const center = `(${num(pixel[0] + 0.5)}; ${num(pixel[1] + 0.5)})`;
  if (!s || !t)
    return (
      <p className="pl-hint">
        Пиксель ({pixel[0]}; {pixel[1]}), центр {center}, — вне треугольников: смешивать нечего. Наведи на клетки.
      </p>
    );
  const cell = (uv: Uv) => (isDark(uv) ? 'тёмная' : 'светлая');
  return (
    <>
      <p className="pl-text">
        Пиксель <b>({pixel[0]}; {pixel[1]})</b>, центр {center}
      </p>
      <div className="uvp-scroll">
        <table className="uvp-table">
          <thead>
            <tr><th>вершина</th><th>u; v</th><th>w</th><th>λ</th><th>λ / w</th><th>вес с поправкой</th></tr>
          </thead>
          <tbody>
            {t.map((v, i) => (
              <tr key={i}>
                <th>{NAMES[i]}</th>
                <td>{num(v.u)}; {num(v.v)}</td>
                <td>{num(v.w, 2)}</td>
                <td>{num(s.l[i])}</td>
                <td>{num(s.q[i], 4)}</td>
                <td>{num(s.q[i] / s.invW)}</td>
              </tr>
            ))}
            <tr>
              <th>сумма</th>
              <td />
              <td />
              <td>1</td>
              <td><b>{num(s.invW, 4)}</b></td>
              <td>1</td>
            </tr>
          </tbody>
        </table>
      </div>
      <table className="pl-table uvp-result">
        <tbody>
          <tr>
            <th>аффинно: Σ λ · uv</th>
            <td>u = <b>{num(s.affine.u)}</b>, v = <b>{num(s.affine.v)}</b> — клетка {cell(s.affine)}</td>
          </tr>
          <tr>
            <th>с поправкой: Σ (λ/w) · uv / Σ λ/w</th>
            <td>u = <b>{num(s.correct.u)}</b>, v = <b>{num(s.correct.v)}</b> — клетка {cell(s.correct)}</td>
          </tr>
          <tr>
            <th>расхождение</th>
            <td>Δu = {num(s.affine.u - s.correct.u)}, Δv = {num(s.affine.v - s.correct.v)}</td>
          </tr>
          <tr>
            <th>расстояние до точки: 1 / сумма</th>
            <td>w = {num(1 / s.invW)}</td>
          </tr>
        </tbody>
      </table>
    </>
  );
}

export function UvPerspectiveViz({ title }: { title?: string }) {
  const [scene, setScene] = useState<Scene>('floor');
  const [mode, setMode] = useState<Mode>('both');
  const [farW, setFarW] = useState(3);
  const [wb, setWb] = useState(3);
  const [split, setSplit] = useState(1);
  const [floorPixel, setFloorPixel] = useState(FLOOR_PIXEL);
  const [triPixel, setTriPixel] = useState(TRI_PIXEL);

  const tris = useMemo(() => (scene === 'floor' ? tiltedSquare(farW, split) : lessonTriangle(wb)), [scene, farW, split, wb]);
  const size = scene === 'floor' ? FLOOR_SIZE : TRI_SIZE;
  const pixel = scene === 'floor' ? floorPixel : triPixel;
  const setPixel = scene === 'floor' ? setFloorPixel : setTriPixel;
  const s = sampleAt(tris, pixel[0] + 0.5, pixel[1] + 0.5);
  const far = scene === 'floor' ? farW : wb;
  const shown: ('affine' | 'correct')[] = mode === 'both' ? ['affine', 'correct'] : [mode];

  return (
    <figure className="viz uvp-viz">
      <figcaption className="viz-title">{title ?? 'Шахматка под перспективой: два способа смешать uv'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {([['floor', 'наклонный квадрат'], ['tri', 'треугольник из таблицы']] as const).map(([id, text]) => (
          <button key={id} role="tab" aria-selected={scene === id} className={`btn btn-ghost ${scene === id ? 'active' : ''}`} onClick={() => setScene(id)}>
            {text}
          </button>
        ))}
      </div>

      <div className="pl-controls uvp-controls">
        <div className="mp-tabs uvp-seg" role="group" aria-label="Способ интерполяции">
          {MODES.map((m) => (
            <button key={m.id} className={`btn btn-ghost ${mode === m.id ? 'active' : ''}`} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
              {m.title}
            </button>
          ))}
        </div>
        <label className="pl-slider">
          <span>{scene === 'floor' ? 'дальний край' : 'вершина B'}: w = {num(far, 1)}</span>
          <input type="range" min={1} max={6} step={0.1} value={far} onChange={(e) => (scene === 'floor' ? setFarW : setWb)(Number(e.target.value))} />
        </label>
        {scene === 'floor' && (
          <div className="mp-tabs uvp-seg" role="group" aria-label="Кусков по каждой стороне">
            <span className="pl-small">кусков по стороне:</span>
            {[1, 2, 4, 8].map((n) => (
              <button key={n} className={`btn btn-ghost ${split === n ? 'active' : ''}`} aria-pressed={split === n} onClick={() => setSplit(n)}>
                {n}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={`uvp-frames ${shown.length === 1 ? 'uvp-one' : ''}`}>
        {shown.map((kind) => (
          <Frame key={`${scene}-${kind}`} kind={kind} tris={tris} size={size} pixel={pixel} onPick={setPixel} />
        ))}
      </div>

      <p className="pl-hint uvp-summary">
        {far === 1
          ? 'Все w равны — деление ничего не меняет, обе картинки одинаковые.'
          : scene === 'floor'
            ? `Треугольников: ${tris.length}. Наибольшая ошибка аффинной интерполяции: ${num(maxError(farW, split))} стороны текстуры — это ${num(maxError(farW, split) * SQUARES, 2)} клетки.`
            : 'Крупные пиксели: каждый берёт цвет по uv в своём центре. Клетки текстуры — по 1/8.'}
      </p>

      <Calc s={s} t={s ? tris[s.tri] : null} pixel={pixel} />
    </figure>
  );
}
