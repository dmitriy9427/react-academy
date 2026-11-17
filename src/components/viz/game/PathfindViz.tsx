import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ALGOS, HEURS, parseMap, PRESETS, search, type Algo, type Cell, type Heur, type Preset } from './pathfind';

// Урок 43/10: поиск пути по сетке. Карта — стены и болото мышью; BFS, Дейкстра, A*, жадный поиск — по шагам
// (раскрыта одна клетка за шаг) с g, h, f в клетках; справа — сколько клеток раскрыл каждый алгоритм на этой же карте.

const CELL = 32;
type Brush = '#' | '~' | '.' | 'S' | 'G';
const BRUSHES: { id: Brush; label: string }[] = [
  { id: '#', label: 'стена' },
  { id: '~', label: 'болото' },
  { id: '.', label: 'стереть' },
  { id: 'S', label: 'старт' },
  { id: 'G', label: 'цель' },
];

const num = (v: number) => (Number.isFinite(v) ? (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(1).replace('.', ',')) : '∞');
const num2 = (v: number) => (Number.isFinite(v) ? (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(2).replace('.', ',')) : '∞');

export function PathfindViz({
  title,
  preset: preset0 = 'wall',
  algo: algo0 = 'astar',
  heur: heur0,
  diagonal: diag0 = false,
  nums: nums0 = true,
}: {
  title?: string;
  preset?: Preset;
  algo?: Algo;
  heur?: Heur;
  diagonal?: boolean;
  nums?: boolean;
}) {
  const init = parseMap(PRESETS.find((p) => p.id === preset0)!.rows);
  const [preset, setPreset] = useState<Preset | null>(preset0);
  const [grid, setGrid] = useState<string[]>(init.grid);
  const [start, setStart] = useState<Cell>(init.start);
  const [goal, setGoal] = useState<Cell>(init.goal);
  const [algo, setAlgo] = useState<Algo>(algo0);
  const [heur, setHeur] = useState<Heur>(heur0 ?? (diag0 ? 'octile' : 'manhattan'));
  const [weight, setWeight] = useState(1);
  const [diagonal, setDiagonal] = useState(diag0);
  const [nums, setNums] = useState(nums0);
  const [brush, setBrush] = useState<Brush>('#');
  const [limit, setLimit] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState<Cell | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const painting = useRef(false);
  const last = useRef<Cell | null>(null);

  const cols = grid[0].length;
  const rows = grid.length;
  const W = cols * CELL;
  const H = rows * CELL;

  const opts = useMemo(() => ({ algo, heur, weight, diagonal }), [algo, heur, weight, diagonal]);
  const full = useMemo(() => search(grid, start, goal, opts), [grid, start, goal, opts]);
  const cur = useMemo(() => (limit === null ? full : search(grid, start, goal, opts, limit)), [grid, start, goal, opts, limit, full]);
  const table = useMemo(
    () => ALGOS.map((a) => ({ ...a, s: search(grid, start, goal, { algo: a.id, heur, weight: a.id === 'astar' ? weight : 1, diagonal }) })),
    [grid, start, goal, heur, weight, diagonal],
  );
  const total = full.order.length;
  const shown = cur.order.length;

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setLimit((l) => {
        const next = (l ?? 0) + 1;
        if (next >= total) {
          setPlaying(false);
          return null;
        }
        return next;
      });
    }, 140);
    return () => clearInterval(id);
  }, [playing, total]);

  // Рисование
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    if (cv.width !== W * dpr || cv.height !== H * dpr) {
      cv.width = W * dpr;
      cv.height = H * dpr;
    }
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const css = getComputedStyle(cv);
    const v = (name: string, fb: string) => css.getPropertyValue(name).trim() || fb;
    const C = {
      bg: v('--bg-sunken', '#f4f4f5'),
      line: v('--border', '#d4d4d8'),
      text: v('--text', '#18181b'),
      text2: v('--text-2', '#52525b'),
      wall: v('--text-2', '#52525b'),
      swamp: v('--ok', '#16a34a'),
      closed: v('--info', '#0891b2'),
      open: v('--warn', '#d97706'),
      cur: v('--accent', '#2563eb'),
      path: v('--fail', '#dc2626'),
      start: v('--ok', '#16a34a'),
      goal: v('--fail', '#dc2626'),
    };
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < cols; x++) {
        const ch = grid[y][x];
        const i = y * cols + x;
        const px = x * CELL;
        const py = y * CELL;
        if (ch === '#') {
          ctx.fillStyle = C.wall;
          ctx.fillRect(px, py, CELL, CELL);
          continue;
        }
        if (ch === '~') {
          ctx.fillStyle = C.swamp;
          ctx.globalAlpha = 0.22;
          ctx.fillRect(px, py, CELL, CELL);
          ctx.globalAlpha = 1;
        }
        const st = cur.state[i];
        if (st) {
          ctx.fillStyle = i === cur.current ? C.cur : st === 2 ? C.closed : C.open;
          ctx.globalAlpha = i === cur.current ? 0.45 : st === 2 ? 0.2 : 0.3;
          ctx.fillRect(px, py, CELL, CELL);
          ctx.globalAlpha = 1;
        }
      }
    ctx.strokeStyle = C.line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 1; x < cols; x++) (ctx.moveTo(x * CELL + 0.5, 0), ctx.lineTo(x * CELL + 0.5, H));
    for (let y = 1; y < rows; y++) (ctx.moveTo(0, y * CELL + 0.5), ctx.lineTo(W, y * CELL + 0.5));
    ctx.stroke();

    // Числа в клетках: A* — f в центре, g слева внизу, h справа внизу; остальные — то, по чему они сортируют.
    if (nums) {
      ctx.textBaseline = 'middle';
      for (let i = 0; i < cur.state.length; i++) {
        if (!cur.state[i]) continue;
        const x = i % cols;
        const y = (i - x) / cols;
        const px = x * CELL;
        const py = y * CELL;
        const g = cur.g[i];
        const h = cur.hv[i];
        ctx.fillStyle = C.text;
        if (algo === 'astar') {
          ctx.font = '600 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(num(g + weight * h), px + CELL / 2, py + 11);
          ctx.font = '8.5px system-ui, sans-serif';
          ctx.fillStyle = C.text2;
          ctx.textAlign = 'left';
          ctx.fillText(num(g), px + 2, py + CELL - 7);
          ctx.textAlign = 'right';
          ctx.fillText(num(h), px + CELL - 2, py + CELL - 7);
        } else {
          ctx.font = '600 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(num(algo === 'greedy' ? h : g), px + CELL / 2, py + CELL / 2 + 1);
        }
      }
    }

    if (cur.found) {
      ctx.strokeStyle = C.path;
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      cur.path.forEach(([x, y], k) => (k ? ctx.lineTo : ctx.moveTo).call(ctx, x * CELL + CELL / 2, y * CELL + CELL / 2));
      ctx.stroke();
    } else if (cur.current >= 0) {
      // путь до текущей клетки по родителям — «откуда пришли»
      ctx.strokeStyle = C.cur;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      let k = 0;
      for (let i = cur.current; i !== -1; i = cur.parent[i], k++) {
        const x = i % cols;
        const y = (i - x) / cols;
        (k ? ctx.lineTo : ctx.moveTo).call(ctx, x * CELL + CELL / 2, y * CELL + CELL / 2);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const mark = (c: Cell, color: string, label: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(c[0] * CELL + CELL / 2, c[1] * CELL + CELL / 2, CELL * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '700 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, c[0] * CELL + CELL / 2, c[1] * CELL + CELL / 2 + 1);
    };
    mark(start, C.start, 'S');
    mark(goal, C.goal, 'G');
    if (hover) {
      ctx.strokeStyle = C.text;
      ctx.lineWidth = 2;
      ctx.strokeRect(hover[0] * CELL + 1, hover[1] * CELL + 1, CELL - 2, CELL - 2);
    }
  }, [cur, grid, start, goal, nums, algo, weight, hover, W, H, cols, rows]);

  const cellAt = (e: RPointerEvent<HTMLCanvasElement>): Cell | null => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * cols);
    const y = Math.floor(((e.clientY - r.top) / r.height) * rows);
    return x >= 0 && y >= 0 && x < cols && y < rows ? [x, y] : null;
  };
  const same = (a: Cell, b: Cell) => a[0] === b[0] && a[1] === b[1];
  const apply = (c: Cell) => {
    setPreset(null);
    if (brush === 'S' || brush === 'G') {
      if (grid[c[1]][c[0]] === '#' || same(c, brush === 'S' ? goal : start)) return;
      (brush === 'S' ? setStart : setGoal)(c);
      return;
    }
    if (same(c, start) || same(c, goal)) return;
    setGrid((g) => (g[c[1]][c[0]] === brush ? g : g.map((row, y) => (y === c[1] ? row.slice(0, c[0]) + brush + row.slice(c[0] + 1) : row))));
  };
  const down = (e: RPointerEvent<HTMLCanvasElement>) => {
    const c = cellAt(e);
    if (!c) return;
    painting.current = brush !== 'S' && brush !== 'G';
    last.current = c;
    if (painting.current) e.currentTarget.setPointerCapture(e.pointerId);
    apply(c);
  };
  const move = (e: RPointerEvent<HTMLCanvasElement>) => {
    const c = cellAt(e);
    setHover((h) => (c && h && same(c, h) ? h : c));
    if (!painting.current || !c) return;
    // Мышь за одно событие может перескочить несколько клеток — закрашиваем все на отрезке от прошлой.
    const from = last.current ?? c;
    const n = Math.max(Math.abs(c[0] - from[0]), Math.abs(c[1] - from[1]));
    for (let k = 1; k <= n; k++) apply([Math.round(from[0] + ((c[0] - from[0]) * k) / n), Math.round(from[1] + ((c[1] - from[1]) * k) / n)]);
    last.current = c;
  };

  const loadPreset = (id: Preset) => {
    const m = parseMap(PRESETS.find((p) => p.id === id)!.rows);
    setPreset(id);
    setGrid(m.grid);
    setStart(m.start);
    setGoal(m.goal);
    setLimit(null);
    setPlaying(false);
  };
  const stepTo = (k: number) => {
    setPlaying(false);
    setLimit(k >= total ? null : Math.max(0, k));
  };

  const ci = cur.current;
  const info = (i: number) => {
    const x = i % cols;
    const y = (i - x) / cols;
    const g = cur.g[i];
    const h = cur.hv[i];
    if (algo === 'bfs') return `(${x}, ${y}): шагов от старта ${num(g)}`;
    if (algo === 'dijkstra') return `(${x}, ${y}): g = ${num2(g)}`;
    if (algo === 'greedy') return `(${x}, ${y}): h = ${num2(h)} (g не учитывается)`;
    return `(${x}, ${y}): g = ${num2(g)}, h = ${num2(h)}, f = g${weight !== 1 ? ' + ' + String(weight).replace('.', ',') + '·h' : ' + h'} = ${num2(g + weight * h)}`;
  };
  let openNow = 0;
  for (let i = 0; i < cur.state.length; i++) if (cur.state[i] === 1) openNow++;
  let status: string;
  if (shown === 0) status = 'Шаг 0: в открытом списке только старт. Жми «шаг ▶».';
  else status = `Шаг ${shown}: раскрыта ${info(ci)}. В открытом списке ${openNow}.`;
  if (cur.done) status += cur.found ? ` Цель раскрыта — путь: ${cur.path.length - 1} шагов, цена ${num2(cur.cost)}.` : ' Открытый список пуст — пути нет.';
  const hi = hover ? hover[1] * cols + hover[0] : -1;
  const hoverText =
    hover && grid[hover[1]][hover[0]] === '#'
      ? `(${hover[0]}, ${hover[1]}): стена`
      : hi >= 0 && cur.state[hi]
        ? `${cur.state[hi] === 2 ? 'раскрыта' : 'в открытом списке'} ${info(hi)}`
        : hover
          ? `(${hover[0]}, ${hover[1]}): ещё не видели${grid[hover[1]][hover[0]] === '~' ? ', болото — цена входа 5' : ''}`
          : 'Наведи на клетку — покажу её числа.';

  const best = Math.min(...table.filter((r) => r.s.found).map((r) => r.s.cost));
  const explain: Record<Algo, string> = {
    bfs: 'BFS берёт клетки по очереди — волна расходится одинаково во все стороны. Число в клетке — шагов от старта. Цены клеток (болото) BFS не видит.',
    dijkstra: 'Дейкстра берёт клетку с наименьшей ценой пути g от старта. Волна та же, но болото её задерживает: цена входа 5.',
    astar: `A* берёт клетку с наименьшим f = g + ${weight !== 1 ? String(weight).replace('.', ',') + '·' : ''}h: цена пройденного плюс оценка остатка. Крупно — f, слева внизу — g, справа — h.`,
    greedy: 'Жадный поиск смотрит только на h — «кто ближе к цели по прямой». Раскрывает мало, но путь бывает дороже.',
  };

  return (
    <figure className="viz gm-pf">
      <figcaption className="viz-title">{title ?? 'Поиск пути по сетке'}</figcaption>

      <div className="gm-fs-controls">
        <div className="mp-tabs" role="group" aria-label="Алгоритм">
          {ALGOS.map((a) => (
            <button key={a.id} className={`btn btn-ghost ${algo === a.id ? 'active' : ''}`} aria-pressed={algo === a.id} onClick={() => setAlgo(a.id)}>
              {a.label}
            </button>
          ))}
        </div>
        <label className="gm-fs-check">
          h:
          <select className="gm-bp-select" value={heur} disabled={algo === 'bfs' || algo === 'dijkstra'} onChange={(e) => setHeur(e.target.value as Heur)} aria-label="Эвристика">
            {HEURS.map((h) => (
              <option key={h.id} value={h.id}>
                {h.label}
              </option>
            ))}
          </select>
        </label>
        {algo === 'astar' && (
          <label className="gm-fs-check">
            вес h
            <input type="range" min={1} max={5} step={0.5} value={weight} onChange={(e) => setWeight(Number(e.target.value))} aria-label="Вес эвристики" />
            <span className="gm-sat-num">{String(weight).replace('.', ',')}</span>
          </label>
        )}
        <label className="gm-fs-check">
          <input type="checkbox" checked={diagonal} onChange={(e) => setDiagonal(e.target.checked)} /> диагонали
        </label>
        <label className="gm-fs-check">
          <input type="checkbox" checked={nums} onChange={(e) => setNums(e.target.checked)} /> числа
        </label>
      </div>

      <div className="gm-fs-controls">
        <div className="mp-tabs" role="group" aria-label="Карта">
          <span className="gm-fs-label">Карта</span>
          {PRESETS.map((p) => (
            <button key={p.id} className={`btn btn-ghost ${preset === p.id ? 'active' : ''}`} aria-pressed={preset === p.id} onClick={() => loadPreset(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <div className="mp-tabs" role="group" aria-label="Кисть">
          <span className="gm-fs-label">Мышью</span>
          {BRUSHES.map((b) => (
            <button key={b.id} className={`btn btn-ghost ${brush === b.id ? 'active' : ''}`} aria-pressed={brush === b.id} onClick={() => setBrush(b.id)}>
              {b.label}
            </button>
          ))}
        </div>
      </div>

      <div className="gm-fs-controls">
        <button className="btn btn-ghost" onClick={() => stepTo(0)} aria-label="В начало">
          ⏮
        </button>
        <button className="btn btn-ghost" onClick={() => stepTo(shown - 1)} disabled={shown === 0}>
          ◀ шаг
        </button>
        <button className="btn btn-ghost" onClick={() => stepTo(shown + 1)} disabled={limit === null}>
          шаг ▶
        </button>
        <button
          className="btn btn-ghost"
          aria-pressed={playing}
          onClick={() => {
            if (playing) return setPlaying(false);
            if (limit === null) setLimit(0);
            setPlaying(true);
          }}
        >
          {playing ? '⏸ пауза' : '▶ по шагам'}
        </button>
        <button className="btn btn-ghost" onClick={() => stepTo(total)} disabled={limit === null} aria-label="До конца">
          ⏭
        </button>
        <span className="gm-sat-num">
          раскрыто {shown} из {total}
        </span>
      </div>

      <div className="gm-bp-body">
        <canvas
          ref={canvasRef}
          className="gm-pf-canvas"
          style={{ aspectRatio: `${W} / ${H}` }}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={() => (painting.current = false)}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={`Сетка ${cols}×${rows}, ${ALGOS.find((a) => a.id === algo)!.label}: раскрыто ${shown} клеток${cur.found ? `, путь ${cur.path.length - 1} шагов, цена ${num2(cur.cost)}` : ''}`}
        />
        <div className="gm-sat-side">
          <table className="gm-sat-table gm-pf-table">
            <thead>
              <tr>
                <th>алгоритм</th>
                <th>раскрыто</th>
                <th>шагов</th>
                <th>цена</th>
              </tr>
            </thead>
            <tbody>
              {table.map((r) => (
                <tr key={r.id} className={r.id === algo ? 'sel' : ''}>
                  <th>
                    <button className="gm-ecs-ent" onClick={() => setAlgo(r.id)} aria-pressed={r.id === algo}>
                      {r.label}
                      {r.id === 'astar' && weight !== 1 ? ` ×${String(weight).replace('.', ',')}` : ''}
                    </button>
                  </th>
                  <td>{r.s.order.length}</td>
                  <td>{r.s.found ? r.s.path.length - 1 : '—'}</td>
                  <td className={r.s.found && r.s.cost > best + 1e-9 ? 'gm-pf-worse' : ''}>{r.s.found ? num2(r.s.cost) : 'нет пути'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="viz-note gm-pf-hover">{hoverText}</p>
        </div>
      </div>
      <p className="viz-note gm-pf-status">{status}</p>
      <p className="viz-note">{explain[algo]}</p>
      <p className="viz-note gm-bp-legend">
        <span className="gm-bp-key gm-pf-k-closed" /> раскрыта (закрытый список) <span className="gm-bp-key gm-pf-k-open" /> в открытом списке{' '}
        <span className="gm-bp-key gm-pf-k-cur" /> раскрыта последней <span className="gm-bp-key gm-pf-k-swamp" /> болото, цена 5{' '}
        <span className="gm-bp-key gm-pf-k-wall" /> стена. Красным в таблице — цена хуже лучшей.
      </p>
    </figure>
  );
}
