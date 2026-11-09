import { useEffect, useRef, useState } from 'react';
import { dashesFor, pointsToPath, type Pt } from './svgpath';

const W = 320;
const H = 220;
const PRESETS: { name: string; points: Pt[]; closed: boolean; smooth: boolean }[] = [
  { name: 'Волна', points: [[20, 120], [70, 50], [130, 170], [190, 60], [250, 160], [300, 90]], closed: false, smooth: true },
  { name: 'Петля', points: [[60, 110], [110, 40], [200, 50], [250, 120], [190, 190], [100, 180]], closed: true, smooth: true },
  { name: 'Звезда', points: [[160, 20], [190, 85], [260, 90], [208, 135], [225, 205], [160, 168], [95, 205], [112, 135], [60, 90], [130, 85]], closed: true, smooth: false },
  { name: 'Галочка', points: [[50, 120], [120, 185], [270, 40]], closed: false, smooth: false },
];

/**
 * Генератор SVG-пути: ставьте точки кликом, двигайте мышью, удаляйте двойным кликом. Строка `d` и код GSAP обновляются сразу.
 * Плавная кривая строится по формуле Катмулла — Рома (`pointsToPath` в `svgpath.ts`).
 */
export function PathEditor({ title }: { title?: string }) {
  const [points, setPoints] = useState<Pt[]>(PRESETS[0].points);
  const [closed, setClosed] = useState(false);
  const [smooth, setSmooth] = useState(true);
  const [draw, setDraw] = useState(100);
  const [length, setLength] = useState(0);
  const [copied, setCopied] = useState<'' | 'ok' | 'fail'>('');
  const svgRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const dragging = useRef<number | null>(null);

  const d = pointsToPath(points, { closed, smooth });
  useEffect(() => setLength(pathRef.current?.getTotalLength?.() ?? 0), [d]);

  const toLocal = (e: React.PointerEvent | React.MouseEvent): Pt => {
    const svg = svgRef.current!;
    const m = svg.getScreenCTM();
    if (!m) return [0, 0];
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    return [Math.round(Math.min(Math.max(p.x, 0), W)), Math.round(Math.min(Math.max(p.y, 0), H))];
  };

  // Буфер обмена бывает недоступен (нет разрешения, не https): тогда старый способ через выделенный textarea
  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(code);
      ok = true;
    } catch {
      const area = document.createElement('textarea');
      area.value = code;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.append(area);
      area.select();
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      area.remove();
    }
    setCopied(ok ? 'ok' : 'fail');
    setTimeout(() => setCopied(''), 2000);
  };

  const dash = length ? dashesFor(length, 0, draw / 100) : undefined;
  const code = `<svg viewBox="0 0 ${W} ${H}">\n  <path d="${d}" fill="none" stroke="#5b5bf6" stroke-width="4" />\n</svg>`;

  return (
    <figure className="viz pe-viz">
      <figcaption className="viz-title">{title ?? 'Генератор пути: ставьте точки и копируйте d'}</figcaption>
      <div className="sp-tabs" role="group" aria-label="Готовые фигуры">
        {PRESETS.map((p) => (
          <button key={p.name} className="btn btn-ghost" onClick={() => { setPoints(p.points); setClosed(p.closed); setSmooth(p.smooth); }}>
            {p.name}
          </button>
        ))}
        <button className="btn btn-ghost" onClick={() => setPoints([])}>Очистить</button>
        <label className="pe-check"><input type="checkbox" checked={smooth} onChange={(e) => setSmooth(e.target.checked)} /> плавно</label>
        <label className="pe-check"><input type="checkbox" checked={closed} onChange={(e) => setClosed(e.target.checked)} /> замкнуть</label>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="sp-svg pe-canvas"
        role="img"
        aria-label="Поле для рисования пути"
        onPointerDown={(e) => {
          if (e.target !== e.currentTarget && (e.target as Element).tagName !== 'path') return;
          setPoints((pts) => [...pts, toLocal(e)]);
        }}
        onPointerMove={(e) => {
          const i = dragging.current;
          if (i === null) return;
          const p = toLocal(e);
          setPoints((pts) => pts.map((q, j) => (j === i ? p : q)));
        }}
        onPointerUp={() => (dragging.current = null)}
      >
        {Array.from({ length: 7 }, (_, i) => <line key={`v${i}`} x1={i * 50} x2={i * 50} y1={0} y2={H} className="pe-grid" />)}
        {Array.from({ length: 5 }, (_, i) => <line key={`h${i}`} x1={0} x2={W} y1={i * 50} y2={i * 50} className="pe-grid" />)}
        {d && (
          <path
            ref={pathRef}
            d={d}
            className="sp-line"
            style={dash ? { strokeDasharray: `${dash.dasharray[0]} ${dash.dasharray[1]}`, strokeDashoffset: dash.dashoffset } : undefined}
          />
        )}
        {points.map((p, i) => (
          <g key={i} onPointerDown={(e) => { e.stopPropagation(); (e.currentTarget as Element).setPointerCapture(e.pointerId); dragging.current = i; }}
             onDoubleClick={() => setPoints((pts) => pts.filter((_, j) => j !== i))}>
            <circle cx={p[0]} cy={p[1]} r={9} className="pe-hit" />
            <circle cx={p[0]} cy={p[1]} r={4.5} className="pe-point" />
            <text x={p[0] + 8} y={p[1] - 8} className="pe-label">{i}</text>
          </g>
        ))}
      </svg>

      <div className="sp-sliders">
        <label>нарисовано {draw}% (drawSVG: '0% {draw}%')
          <input type="range" min={0} max={100} value={draw} onChange={(e) => setDraw(Number(e.target.value))} aria-label="Доля нарисованного" />
        </label>
      </div>

      <label className="pe-out">
        d (длина пути {length ? length.toFixed(1) : '—'} px)
        <textarea readOnly value={d} rows={3} onFocus={(e) => e.currentTarget.select()} />
      </label>
      <div className="sp-tabs">
        <button className="btn btn-primary" onClick={copy}>
          {copied === 'ok' ? 'Скопировано' : copied === 'fail' ? 'Не вышло: выделите код ниже' : 'Копировать SVG'}
        </button>
      </div>
      <pre className="sp-code"><code>{code}</code></pre>
      <div className="viz-note">
        Клик по полю — новая точка в конце, перетаскивание — сдвиг, двойной клик по точке — удаление. «Плавно» строит кривую Безье через все точки,
        без него получается ломаная из отрезков (<code>L</code>). Это схема, а не снимок экрана: SVG здесь настоящий, путь строит функция <code>pointsToPath</code> из урока.
      </div>
    </figure>
  );
}
