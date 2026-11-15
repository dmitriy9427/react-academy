import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { fmt, type V2 } from './math2d';

/** Плоскость −R…R по обеим осям в SVG; y математики смотрит вверх, y экрана — вниз. */
export interface PlaneGeom {
  size: number;
  range: number;
  /** Математические координаты → SVG. */
  x: (v: number) => number;
  y: (v: number) => number;
  pt: (p: V2) => string;
}

export function planeGeom(range = 5, size = 300): PlaneGeom {
  const k = size / (2 * range);
  const x = (v: number) => size / 2 + v * k;
  const y = (v: number) => size / 2 - v * k;
  return { size, range, x, y, pt: ([a, b]) => `${x(a)},${y(b)}` };
}

export interface Handle {
  id: string;
  at: V2;
  label: string;
  className?: string;
  /** Получает функцию «старая позиция → новая», как setState: при быстрых нажатиях стрелок позиция из рендера устаревает. */
  onChange: (update: (old: V2) => V2) => void;
}

const snap = (v: number, step: number) => Math.round(v / step) * step;

/**
 * Сетка с осями и перетаскиваемыми ручками. Мышь — тянуть (шаг 0.1), стрелки — шаг 0.5, Shift — 1.
 * Содержимое (`children`) рисуется под ручками, получает геометрию плоскости.
 */
export function Plane({
  geom,
  handles,
  children,
  label,
  axes = ['x', 'y'],
}: {
  geom: PlaneGeom;
  handles: Handle[];
  children: ReactNode;
  label: string;
  /** Подписи осей: по умолчанию x и y. */
  axes?: [string, string];
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Handle | null>(null);
  const { size, range, x, y } = geom;
  const clampR = (v: number) => Math.min(range, Math.max(-range, v));

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const h = drag.current;
    const ctm = svgRef.current?.getScreenCTM();
    if (!h || !ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    const k = (2 * range) / size;
    const next: V2 = [clampR(snap((p.x - size / 2) * k, 0.1)), clampR(snap((size / 2 - p.y) * k, 0.1))];
    h.onChange(() => next);
  };

  const onKey = (h: Handle) => (e: KeyboardEvent) => {
    const step = e.shiftKey ? 1 : 0.5;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (!d) return;
    e.preventDefault();
    h.onChange((old) => [clampR(snap(old[0] + d[0], 0.1)), clampR(snap(old[1] + d[1], 0.1))]);
  };

  const ticks = [];
  for (let i = -range; i <= range; i++) {
    ticks.push(
      <g key={i}>
        <line x1={x(i)} y1={y(-range)} x2={x(i)} y2={y(range)} className={i === 0 ? 'mp-axis' : 'mp-grid'} />
        <line x1={x(-range)} y1={y(i)} x2={x(range)} y2={y(i)} className={i === 0 ? 'mp-axis' : 'mp-grid'} />
      </g>,
    );
  }

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${size} ${size}`}
      className="mp-svg"
      role="group"
      aria-label={label}
      onPointerMove={onMove}
      onPointerUp={() => (drag.current = null)}
      onPointerCancel={() => (drag.current = null)}
    >
      <defs>
        {['a', 'b', 'c', 'd'].map((tone) => (
          <marker key={tone} id={`mp-arrow-${tone}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className={`mp-head mp-tone-${tone}`} />
          </marker>
        ))}
      </defs>
      {ticks}
      <text x={x(range) - 4} y={y(0) - 5} textAnchor="end" className="mp-tick">{axes[0]}</text>
      <text x={x(0) + 6} y={y(range) + 12} className="mp-tick">{axes[1]}</text>
      <text x={x(1)} y={y(0) + 13} textAnchor="middle" className="mp-tick">1</text>
      {children}
      {handles.map((h) => (
        <g key={h.id}>
          <circle
            cx={x(h.at[0])}
            cy={y(h.at[1])}
            r={9}
            className={`mp-handle ${h.className ?? ''}`}
            tabIndex={0}
            role="slider"
            aria-label={`${h.label}: x ${fmt(h.at[0], 1)}, y ${fmt(h.at[1], 1)}. Стрелки двигают на 0.5, Shift — на 1`}
            aria-valuenow={h.at[0]}
            onPointerDown={(e) => {
              drag.current = h;
              svgRef.current?.setPointerCapture(e.pointerId);
            }}
            onKeyDown={onKey(h)}
          />
          <text x={x(h.at[0]) + 11} y={y(h.at[1]) - 9} className="mp-hlabel">
            {h.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Стрелка-вектор из `from` в `to`; tone — цвет (a, b, c, d). */
export function Arrow({ geom, from = [0, 0], to, tone, dashed }: { geom: PlaneGeom; from?: V2; to: V2; tone: 'a' | 'b' | 'c' | 'd'; dashed?: boolean }) {
  if (from[0] === to[0] && from[1] === to[1]) return null;
  return (
    <line
      x1={geom.x(from[0])}
      y1={geom.y(from[1])}
      x2={geom.x(to[0])}
      y2={geom.y(to[1])}
      className={`mp-vec mp-tone-${tone} ${dashed ? 'mp-dashed' : ''}`}
      markerEnd={`url(#mp-arrow-${tone})`}
    />
  );
}
