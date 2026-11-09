import { useEffect, useRef, useState } from 'react';
import { bezierAt, dashesFor, paintedRanges, pointAtProgress, segmentLength, segmentsOf } from './svgpath';

const RAW = [20, 150, 20, 20, 180, 20, 180, 150, 180, 260, 300, 260, 300, 120];
const D = 'M20 150 C20 20 180 20 180 150 C180 260 300 260 300 120';
const SEGMENTS = segmentsOf(RAW);
const TOTAL = SEGMENTS.reduce((sum, s) => sum + segmentLength(s, 400), 0);
const DOTS = 11;

type Mode = 'draw' | 'motion';

/** Равные шаги параметра t по всему пути (каждая кривая получает свою долю). */
function pointByT(u: number) {
  const index = Math.min(Math.floor(u * SEGMENTS.length), SEGMENTS.length - 1);
  return bezierAt(SEGMENTS[index], u * SEGMENTS.length - index);
}

/**
 * SVG-анимации GSAP на модели: DrawSVG (stroke-dasharray и stroke-dashoffset) и MotionPath (точка на пути по длине).
 * Модель сверена с настоящими плагинами; здесь схема, а не снимок экрана.
 */
export function SvgPathViz({ title }: { title?: string }) {
  const [mode, setMode] = useState<Mode>('draw');
  const [from, setFrom] = useState(20);
  const [to, setTo] = useState(80);
  const [progress, setProgress] = useState(50);
  const [domLength, setDomLength] = useState<number | undefined>();
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    setDomLength(pathRef.current?.getTotalLength?.());
  }, []);

  const a = Math.min(from, to);
  const b = Math.max(from, to);
  const dash = dashesFor(TOTAL, a / 100, b / 100);
  const painted = paintedRanges(TOTAL, dash.dasharray, dash.dashoffset);
  const point = pointAtProgress(RAW, progress / 100);
  const byT = Array.from({ length: DOTS }, (_, i) => pointByT(i / (DOTS - 1)));
  const byLength = Array.from({ length: DOTS }, (_, i) => pointAtProgress(RAW, i / (DOTS - 1)));
  const f = (n: number, d = 1) => n.toFixed(d);

  return (
    <figure className="viz sp-viz">
      <figcaption className="viz-title">{title ?? 'SVG-анимации: рисование линии и движение по пути'}</figcaption>
      <div className="sp-tabs" role="group" aria-label="Режим">
        <button className={`btn btn-ghost ${mode === 'draw' ? 'active' : ''}`} aria-pressed={mode === 'draw'} onClick={() => setMode('draw')}>
          DrawSVG: рисование линии
        </button>
        <button className={`btn btn-ghost ${mode === 'motion' ? 'active' : ''}`} aria-pressed={mode === 'motion'} onClick={() => setMode('motion')}>
          MotionPath: движение по пути
        </button>
      </div>

      <svg viewBox="0 0 320 250" className="sp-svg" role="img" aria-label="Кривая и её анимация">
        <path d={D} className="sp-ghost" />
        {mode === 'draw' ? (
          <path
            ref={pathRef}
            d={D}
            className="sp-line"
            style={{ strokeDasharray: `${dash.dasharray[0]} ${dash.dasharray[1]}`, strokeDashoffset: dash.dashoffset }}
          />
        ) : (
          <>
            <path ref={pathRef} d={D} className="sp-line sp-line-thin" />
            {byT.map((p, i) => <circle key={`t${i}`} cx={p.x} cy={p.y} r={4} className="sp-dot-t" />)}
            {byLength.map((p, i) => <circle key={`l${i}`} cx={p.x} cy={p.y} r={2.6} className="sp-dot-l" />)}
            <g transform={`translate(${point.x} ${point.y}) rotate(${point.angle})`}>
              <path d="M-9 -6 L11 0 L-9 6 Z" className="sp-arrow" />
            </g>
          </>
        )}
      </svg>

      {mode === 'draw' ? (
        <>
          <div className="sp-sliders">
            <label>от {from}%<input type="range" min={0} max={100} value={from} onChange={(e) => setFrom(Number(e.target.value))} aria-label="Начало, %" /></label>
            <label>до {to}%<input type="range" min={0} max={100} value={to} onChange={(e) => setTo(Number(e.target.value))} aria-label="Конец, %" /></label>
          </div>
          <div className="sp-strip" aria-hidden="true">
            {painted.map(([x, y]) => <i key={x} style={{ left: `${(x / TOTAL) * 100}%`, width: `${((y - x) / TOTAL) * 100}%` }} />)}
          </div>
          <dl className="sp-numbers">
            <dt>длина пути</dt><dd>{f(TOTAL)} px{domLength ? ` (браузер: ${f(domLength)})` : ''}</dd>
            <dt>stroke-dasharray</dt><dd>{f(dash.dasharray[0])} {f(dash.dasharray[1])}</dd>
            <dt>stroke-dashoffset</dt><dd>{f(dash.dashoffset)}</dd>
          </dl>
          <pre className="sp-code"><code>{`gsap.to('path', { drawSVG: '${a}% ${b}%' })`}</code></pre>
        </>
      ) : (
        <>
          <div className="sp-sliders">
            <label>progress {progress}%<input type="range" min={0} max={100} value={progress} onChange={(e) => setProgress(Number(e.target.value))} aria-label="Доля пути" /></label>
          </div>
          <dl className="sp-numbers">
            <dt>точка</dt><dd>x {f(point.x)}, y {f(point.y)}</dd>
            <dt>угол касательной</dt><dd>{f(point.angle)}°</dd>
          </dl>
          <pre className="sp-code"><code>{`gsap.to('.dot', { motionPath: { path: '#route', autoRotate: true }, duration: 3 })`}</code></pre>
        </>
      )}

      <div className="viz-note">
        {mode === 'draw'
          ? 'Это схема, а не снимок экрана. Штрих и пробел стоят так, чтобы закрашенным остался только нужный участок: смещение сдвигает начало штриха, пробел делает остальное невидимым. Полоска ниже — тот же путь, вытянутый в линию.'
          : 'Крупные синие точки — равные шаги параметра t кривой: на каждой кривой они сгущаются там, где контрольные точки притягивают линию. Мелкие зелёные — равные шаги по длине пути, так движется MotionPath. Стрелка — точка при выбранной доле пути с поворотом по касательной.'}
      </div>
    </figure>
  );
}
