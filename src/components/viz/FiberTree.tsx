import { useMemo, useState } from 'react';

interface Fiber {
  id: string;
  label: string;
  children?: Fiber[];
}

const DEFAULT_TREE: Fiber = {
  id: 'app',
  label: 'App',
  children: [
    { id: 'header', label: 'Header', children: [{ id: 'logo', label: 'Logo' }] },
    {
      id: 'main',
      label: 'Main',
      children: [
        { id: 'list', label: 'List', children: [{ id: 'i1', label: 'Item' }, { id: 'i2', label: 'Item' }] },
      ],
    },
    { id: 'footer', label: 'Footer' },
  ],
};

interface Pos {
  x: number;
  y: number;
  node: Fiber;
  parent?: string;
  sibling?: string;
  child?: string;
}

const W = 96;
const H = 34;
const GX = 22;
const GY = 64;

function layout(root: Fiber) {
  const pos = new Map<string, Pos>();
  let col = 0;
  const walk = (node: Fiber, depth: number, parent?: string): number => {
    let x: number;
    if (!node.children?.length) {
      x = col * (W + GX);
      col++;
    } else {
      const xs = node.children.map((c) => walk(c, depth + 1, node.id));
      x = (xs[0] + xs[xs.length - 1]) / 2;
    }
    pos.set(node.id, { x, y: depth * GY, node, parent });
    node.children?.forEach((c, i) => {
      const p = pos.get(c.id)!;
      p.sibling = node.children![i + 1]?.id;
    });
    if (node.children?.length) pos.get(node.id)!.child = node.children[0].id;
    return x;
  };
  walk(root, 0);
  return { pos, width: col * (W + GX), height: Math.max(...[...pos.values()].map((p) => p.y)) + H };
}

/** Порядок работы work loop: beginWork при спуске, completeWork при подъёме. */
function workOrder(root: Fiber): { id: string; phase: 'begin' | 'complete' }[] {
  const steps: { id: string; phase: 'begin' | 'complete' }[] = [];
  const walk = (n: Fiber) => {
    steps.push({ id: n.id, phase: 'begin' });
    n.children?.forEach(walk);
    steps.push({ id: n.id, phase: 'complete' });
  };
  walk(root);
  return steps;
}

/** Fiber-дерево: ссылки child / sibling / return и обход work loop по шагам. */
export function FiberTree({ tree = DEFAULT_TREE }: { tree?: Fiber }) {
  const { pos, width, height } = useMemo(() => layout(tree), [tree]);
  const steps = useMemo(() => workOrder(tree), [tree]);
  const [step, setStep] = useState(-1);
  const current = steps[step];
  const done = new Set(steps.slice(0, step + 1).filter((s) => s.phase === 'complete').map((s) => s.id));
  const begun = new Set(steps.slice(0, step + 1).map((s) => s.id));

  const center = (p: Pos) => ({ cx: p.x + W / 2, cy: p.y + H / 2 });

  return (
    <figure className="viz fiber-tree">
      <figcaption className="viz-title">Fiber-дерево и work loop</figcaption>
      <div className="viz-scroll">
        <svg viewBox={`-10 -10 ${width + 20} ${height + 20}`} role="img" aria-label="Fiber-дерево" style={{ minWidth: 520 }}>
          <defs>
            {['child', 'sibling', 'return'].map((k) => (
              <marker key={k} id={`fb-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                <path d="M0 0L10 5L0 10z" className={`fb-head fb-${k}`} />
              </marker>
            ))}
          </defs>
          {[...pos.values()].map((p) => {
            const a = center(p);
            const lines = [];
            if (p.child) {
              const c = pos.get(p.child)!;
              lines.push(<line key="c" x1={a.cx - 8} y1={p.y + H} x2={c.x + W / 2 - 8} y2={c.y} className="fb-line fb-child" markerEnd="url(#fb-child)" />);
            }
            if (p.sibling) {
              const s = pos.get(p.sibling)!;
              lines.push(<line key="s" x1={p.x + W} y1={a.cy} x2={s.x} y2={s.y + H / 2} className="fb-line fb-sibling" markerEnd="url(#fb-sibling)" />);
            }
            if (p.parent) {
              const par = pos.get(p.parent)!;
              lines.push(<line key="r" x1={a.cx + 8} y1={p.y} x2={par.x + W / 2 + 8} y2={par.y + H} className="fb-line fb-return" markerEnd="url(#fb-return)" />);
            }
            return <g key={`l-${p.node.id}`}>{lines}</g>;
          })}
          {[...pos.values()].map((p) => {
            const isCurrent = current?.id === p.node.id;
            const cls = isCurrent ? (current.phase === 'begin' ? 'begin' : 'complete') : done.has(p.node.id) ? 'done' : begun.has(p.node.id) ? 'open' : '';
            return (
              <g key={p.node.id} className={`fb-node ${cls}`}>
                <rect x={p.x} y={p.y} width={W} height={H} rx={8} />
                <text x={p.x + W / 2} y={p.y + 22} textAnchor="middle">
                  {p.node.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="fb-legend">
        <span className="fb-l fb-child">child</span>
        <span className="fb-l fb-sibling">sibling</span>
        <span className="fb-l fb-return">return</span>
      </div>
      <div className="viz-foot">
        <div className="viz-note" aria-live="polite">
          {!current
            ? 'Work loop обходит дерево без рекурсии, по указателям. Нажми «Шаг».'
            : current.phase === 'begin'
              ? `beginWork(${pos.get(current.id)!.node.label}): вызвать компонент, сравнить детей (reconcile). Есть child — спускаемся.`
              : `completeWork(${pos.get(current.id)!.node.label}): подготовить DOM-изменения. Есть sibling — идём к нему, иначе по return вверх.`}
        </div>
        <div className="viz-controls">
          <button className="btn" onClick={() => setStep(-1)} disabled={step < 0}>
            ⏮
          </button>
          <button className="btn btn-primary" onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))} disabled={step === steps.length - 1}>
            Шаг →
          </button>
          <span className="muted small">
            {step + 1}/{steps.length}
          </span>
        </div>
      </div>
    </figure>
  );
}
