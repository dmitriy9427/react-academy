import { useMemo, useState } from 'react';

export interface MemVar {
  name: string;
  /** Примитив — хранится прямо в переменной. */
  value?: string;
  /** Ссылка на объект в куче. */
  ref?: string;
}

export interface MemObject {
  id: string;
  label: string;
  fields?: { name: string; value?: string; ref?: string }[];
}

export interface MemStep {
  note: string;
  vars: MemVar[];
  objects: MemObject[];
}

const VAR_W = 150;
const OBJ_X = 300;
const OBJ_W = 220;
const ROW_H = 26;
const GAP = 18;

function layout(step: MemStep) {
  const varY = new Map<string, number>();
  step.vars.forEach((v, i) => varY.set(v.name, 40 + i * (ROW_H + 10)));

  const objPos = new Map<string, { y: number; h: number }>();
  let y = 40;
  for (const o of step.objects) {
    const h = ROW_H + (o.fields?.length ?? 0) * ROW_H;
    objPos.set(o.id, { y, h });
    y += h + GAP;
  }
  const height = Math.max(40 + step.vars.length * (ROW_H + 10), y) + 10;
  return { varY, objPos, height };
}

function reachable(step: MemStep): Set<string> {
  const byId = new Map(step.objects.map((o) => [o.id, o]));
  const seen = new Set<string>();
  const stack = step.vars.map((v) => v.ref).filter((r): r is string => !!r);
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const f of byId.get(id)?.fields ?? []) if (f.ref) stack.push(f.ref);
  }
  return seen;
}

/**
 * Стек и куча: переменные слева, объекты справа, стрелки — ссылки.
 * Пошаговый режим для копирования/мутаций, режим gc — подсветка недостижимых объектов.
 */
export function MemoryGraph({ title, steps, gc = false }: { title?: string; steps: MemStep[]; gc?: boolean }) {
  const [index, setIndex] = useState(0);
  const [marked, setMarked] = useState(false);
  const step = steps[index];
  const { varY, objPos, height } = useMemo(() => layout(step), [step]);
  const alive = useMemo(() => reachable(step), [step]);
  // справа запас под стрелки «поле объекта → другой объект»
  const width = OBJ_X + OBJ_W + 56;

  const arrow = (x1: number, y1: number, id: string, key: string) => {
    const target = objPos.get(id);
    if (!target) return null;
    const y2 = target.y + ROW_H / 2;
    const cx = (x1 + OBJ_X) / 2;
    return <path key={key} d={`M${x1} ${y1} C${cx} ${y1}, ${cx} ${y2}, ${OBJ_X - 4} ${y2}`} className="mem-arrow" markerEnd="url(#mem-head)" />;
  };

  return (
    <figure className="viz memory">
      <figcaption className="viz-title">{title ?? 'Стек и куча'}</figcaption>
      <div className="viz-scroll">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title ?? 'Схема памяти'} style={{ minWidth: 420 }}>
          <defs>
            <marker id="mem-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0 0L10 5L0 10z" className="mem-head" />
            </marker>
          </defs>
          <text x={0} y={22} className="mem-caption">
            Переменные (стек)
          </text>
          <text x={OBJ_X} y={22} className="mem-caption">
            Объекты (куча)
          </text>
          {step.vars.map((v) => {
            const y = varY.get(v.name)!;
            return (
              <g key={v.name}>
                <rect x={0} y={y} width={VAR_W} height={ROW_H} rx={6} className="mem-var" />
                <text x={10} y={y + 17} className="mem-text mem-name">
                  {v.name}
                </text>
                <text x={VAR_W - 10} y={y + 17} textAnchor="end" className="mem-text">
                  {v.ref ? '•' : v.value}
                </text>
              </g>
            );
          })}
          {step.objects.map((o) => {
            const pos = objPos.get(o.id)!;
            const dead = gc && marked && !alive.has(o.id);
            return (
              <g key={o.id} className={dead ? 'mem-dead' : gc && marked ? 'mem-alive' : ''}>
                <rect x={OBJ_X} y={pos.y} width={OBJ_W} height={pos.h} rx={8} className="mem-obj" />
                <text x={OBJ_X + 10} y={pos.y + 17} className="mem-text mem-label">
                  {o.label}
                  {dead ? '  ✕ мусор' : ''}
                </text>
                {o.fields?.map((f, i) => (
                  <g key={f.name}>
                    <text x={OBJ_X + 16} y={pos.y + ROW_H * (i + 1) + 17} className="mem-text">
                      {f.name}
                    </text>
                    <text x={OBJ_X + OBJ_W - 12} y={pos.y + ROW_H * (i + 1) + 17} textAnchor="end" className="mem-text">
                      {f.ref ? '•' : f.value}
                    </text>
                  </g>
                ))}
              </g>
            );
          })}
          {step.vars.map((v) => v.ref && arrow(VAR_W - 6, varY.get(v.name)! + ROW_H / 2, v.ref, `v-${v.name}`))}
          {step.objects.flatMap((o) =>
            (o.fields ?? []).map((f, i) => {
              if (!f.ref) return null;
              const from = objPos.get(o.id)!;
              const target = objPos.get(f.ref);
              if (!target) return null;
              const y1 = from.y + ROW_H * (i + 1) + ROW_H / 2;
              const y2 = target.y + ROW_H / 2;
              const x = OBJ_X + OBJ_W;
              return (
                <path
                  key={`f-${o.id}-${f.name}`}
                  d={`M${x - 6} ${y1} C${x + 40} ${y1}, ${x + 40} ${y2}, ${x} ${y2}`}
                  className="mem-arrow"
                  markerEnd="url(#mem-head)"
                />
              );
            }),
          )}
        </svg>
      </div>
      <div className="viz-foot">
        <div className="viz-note" aria-live="polite">
          {step.note}
        </div>
        <div className="viz-controls">
          {steps.length > 1 && (
            <>
              <button className="btn" onClick={() => (setIndex((i) => Math.max(0, i - 1)), setMarked(false))} disabled={index === 0}>
                ←
              </button>
              <span className="muted small">
                {index + 1}/{steps.length}
              </span>
              <button
                className="btn btn-primary"
                onClick={() => (setIndex((i) => Math.min(steps.length - 1, i + 1)), setMarked(false))}
                disabled={index === steps.length - 1}
              >
                Дальше →
              </button>
            </>
          )}
          {gc && (
            <button className="btn" onClick={() => setMarked((m) => !m)}>
              {marked ? 'Снять разметку' : 'Mark: найти живые'}
            </button>
          )}
        </div>
      </div>
    </figure>
  );
}
