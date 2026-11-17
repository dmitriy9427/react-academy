import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { BIOMES, biomeOf, bsp, carve, cave, createRng, DIRS, fbm, popcount, TILESETS, valueNoise, wallsAround, wfc, type Rect } from './procgen';

// Урок 43/12: процедурная генерация по шагам. Одно зерно — одна карта: BSP-подземелье, пещера клеточным автоматом,
// рельеф из шума с октавами, Wave Function Collapse. Шаги ⏮ ◀ ▶ ⏭, наведение — числа клетки.

export type ProcgenMode = 'bsp' | 'cave' | 'noise' | 'wfc';
const MODES: { id: ProcgenMode; label: string }[] = [
  { id: 'bsp', label: 'BSP-подземелье' },
  { id: 'cave', label: 'Пещера' },
  { id: 'noise', label: 'Шум' },
  { id: 'wfc', label: 'WFC' },
];

const GRID = { bsp: [48, 30, 12], cave: [48, 30, 12], noise: [96, 60, 6], wfc: [14, 9, 40] } as const;
const SPEED = { bsp: 220, cave: 700, noise: 700, wfc: 70 };
const NOISE_SCALE = 16; // клеток на один узел решётки первой октавы

const f3 = (v: number) => v.toFixed(3).replace('.', ',');
const pct = (a: number, b: number) => `${Math.round((a / b) * 100)} %`;

export function ProcgenViz({
  title,
  mode: mode0 = 'bsp',
  seed: seed0 = 3,
  tileset: tileset0 = 'terrain',
  octaves: oct0 = 4,
  fill: fill0 = 0.45,
}: {
  title?: string;
  mode?: ProcgenMode;
  seed?: number;
  tileset?: 'terrain' | 'pipes';
  octaves?: number;
  fill?: number;
}) {
  const [mode, setMode] = useState<ProcgenMode>(mode0);
  const [seed, setSeed] = useState(seed0);
  const [seedText, setSeedText] = useState(String(seed0));
  const [minLeaf, setMinLeaf] = useState(8);
  const [fill, setFill] = useState(fill0);
  const [caveSteps, setCaveSteps] = useState(4);
  const [octaves, setOctaves] = useState(oct0);
  const [tileset, setTileset] = useState<'terrain' | 'pipes'>(tileset0);
  const [limit, setLimit] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [hover, setHover] = useState<[number, number] | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [cols, rows, CELL] = GRID[mode];
  const W = cols * CELL;
  const H = rows * CELL;

  // ---- генерация (целиком, шаги — срезы) ----
  const bspRes = useMemo(() => (mode === 'bsp' ? bsp(cols, rows, createRng(seed), { minLeaf }) : null), [mode, cols, rows, seed, minLeaf]);
  const caveRes = useMemo(() => (mode === 'cave' ? cave(cols, rows, seed, fill, caveSteps) : null), [mode, cols, rows, seed, fill, caveSteps]);
  const noiseRes = useMemo(() => {
    if (mode !== 'noise') return null;
    // по октавам: values[k][i] — fbm с k + 1 октавами
    const values = Array.from({ length: octaves }, (_, k) => {
      const a = new Float32Array(cols * rows);
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) a[y * cols + x] = fbm(x / NOISE_SCALE, y / NOISE_SCALE, seed, k + 1);
      return a;
    });
    return { values };
  }, [mode, cols, rows, seed, octaves]);
  const set = TILESETS.find((t) => t.id === tileset)!;
  const wfcRes = useMemo(() => (mode === 'wfc' ? wfc(cols, rows, set, seed) : null), [mode, cols, rows, set, seed]);

  const total =
    mode === 'bsp' ? bspRes!.events.length : mode === 'cave' ? caveRes!.frames.length + 1 : mode === 'noise' ? octaves + 1 : wfcRes!.steps.length;
  const k = limit === null ? total : limit;

  useEffect(() => {
    setLimit(null);
    setPlaying(false);
  }, [mode, seed, minLeaf, fill, caveSteps, octaves, tileset]);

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
    }, SPEED[mode]);
    return () => clearInterval(id);
  }, [playing, total, mode]);

  // ---- что показывать на шаге k ----
  const caveFrame = (kk: number) => {
    const c = caveRes!;
    return c.frames[Math.min(kk, c.frames.length - 1)];
  };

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
      accent: v('--accent', '#2563eb'),
      warn: v('--warn', '#d97706'),
      fail: v('--fail', '#dc2626'),
      ok: v('--ok', '#16a34a'),
    };
    const STONE = '#334155';
    const FLOOR = '#e2e8f0';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);

    if (mode === 'bsp') {
      const ev = bspRes!.events.slice(0, k);
      ctx.fillStyle = STONE;
      ctx.fillRect(0, 0, W, H);
      const rooms = ev.flatMap((e) => (e.kind === 'room' ? [e.room] : []));
      const cors = ev.flatMap((e) => (e.kind === 'corridor' ? [e.corridor] : []));
      const g = carve(cols, rows, rooms, cors);
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++)
          if (g[y][x] === '.') {
            ctx.fillStyle = FLOOR;
            ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
          }
      // линии разрезов: толще — ближе к корню
      let depth = 0;
      for (const e of ev) {
        if (e.kind !== 'split') continue;
        const n = e.node;
        ctx.strokeStyle = C.warn;
        ctx.lineWidth = Math.max(1, 3 - depth * 0.4);
        ctx.beginPath();
        if (e.dir === 'x') (ctx.moveTo((n.x + e.at) * CELL, n.y * CELL), ctx.lineTo((n.x + e.at) * CELL, (n.y + n.h) * CELL));
        else (ctx.moveTo(n.x * CELL, (n.y + e.at) * CELL), ctx.lineTo((n.x + n.w) * CELL, (n.y + e.at) * CELL));
        ctx.stroke();
        depth++;
      }
      const cur = k > 0 ? bspRes!.events[k - 1] : null;
      if (cur) {
        ctx.strokeStyle = C.accent;
        ctx.lineWidth = 3;
        if (cur.kind === 'split' || cur.kind === 'leaf') {
          const n = cur.node;
          ctx.strokeRect(n.x * CELL + 1.5, n.y * CELL + 1.5, n.w * CELL - 3, n.h * CELL - 3);
        } else if (cur.kind === 'room') {
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(cur.leaf.x * CELL + 1.5, cur.leaf.y * CELL + 1.5, cur.leaf.w * CELL - 3, cur.leaf.h * CELL - 3);
          ctx.setLineDash([]);
        } else {
          ctx.strokeStyle = C.fail;
          ctx.beginPath();
          cur.corridor.forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, x * CELL + CELL / 2, y * CELL + CELL / 2));
          ctx.stroke();
          for (const r of [cur.from, cur.to]) {
            ctx.strokeStyle = C.accent;
            ctx.strokeRect(r.x * CELL + 1.5, r.y * CELL + 1.5, r.w * CELL - 3, r.h * CELL - 3);
          }
        }
      }
    } else if (mode === 'cave') {
      const c = caveRes!;
      const nf = c.frames.length;
      const g = k >= nf + 1 ? c.cleaned : caveFrame(k);
      const showRegions = k === nf;
      const hues = c.regions.sizes.map((_, i) => (i * 137.5) % 360);
      const big = c.regions.sizes.indexOf(Math.max(...c.regions.sizes));
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const wall = g[y][x] === '#';
          let color = wall ? STONE : FLOOR;
          if (showRegions && !wall) {
            const id = c.regions.label[y * cols + x];
            color = id === big ? FLOOR : `hsl(${hues[id]}, 75%, 55%)`;
          }
          ctx.fillStyle = color;
          ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
      if (hover && k < nf) {
        // квадрат 3×3, по которому считается правило
        ctx.strokeStyle = C.accent;
        ctx.lineWidth = 2;
        ctx.strokeRect((hover[0] - 1) * CELL + 1, (hover[1] - 1) * CELL + 1, 3 * CELL - 2, 3 * CELL - 2);
      }
    } else if (mode === 'noise' && k > 0) {
      const vals = noiseRes!.values;
      const biomes = k > octaves;
      const a = vals[Math.max(0, Math.min(k, octaves) - 1)];
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const val = a[y * cols + x];
          if (biomes) ctx.fillStyle = BIOMES[biomeOf(val)].color;
          else {
            const l = Math.round(val * 255);
            ctx.fillStyle = `rgb(${l},${l},${l})`;
          }
          ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
        }
      if (!biomes) {
        // узлы решётки текущей (последней добавленной) октавы
        const step = NOISE_SCALE / 2 ** (Math.min(k, octaves) - 1);
        if (step * CELL >= 6) {
          ctx.fillStyle = C.warn;
          for (let y = 0; y <= rows; y += step) for (let x = 0; x <= cols; x += step) ctx.fillRect(x * CELL - 1.5, y * CELL - 1.5, 3, 3);
        }
      }
    } else if (mode === 'wfc') {
      const res = wfcRes!;
      const st = k > 0 ? res.steps[k - 1] : null;
      const n = set.tiles.length;
      const dom = st ? st.domains : new Array(cols * rows).fill((1 << n) - 1);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < cols * rows; i++) {
        const x = i % cols;
        const y = (i - x) / cols;
        const px = x * CELL;
        const py = y * CELL;
        const m = dom[i];
        const cnt = popcount(m);
        if (cnt === 1) {
          const t = 31 - Math.clz32(m);
          if (set.id === 'terrain') {
            ctx.fillStyle = set.tiles[t].color;
            ctx.fillRect(px, py, CELL, CELL);
          } else {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(px, py, CELL, CELL);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = CELL * 0.22;
            ctx.lineCap = 'butt';
            const e = set.tiles[t].edges!;
            ctx.beginPath();
            for (let d = 0; d < 4; d++)
              if (e[d]) (ctx.moveTo(px + CELL / 2, py + CELL / 2), ctx.lineTo(px + CELL / 2 + (DIRS[d][0] * CELL) / 2, py + CELL / 2 + (DIRS[d][1] * CELL) / 2));
            ctx.stroke();
            if (e.some(Boolean)) {
              ctx.fillStyle = '#38bdf8';
              ctx.fillRect(px + CELL * 0.39, py + CELL * 0.39, CELL * 0.22, CELL * 0.22);
            }
          }
        } else if (cnt === 0) {
          ctx.fillStyle = C.fail;
          ctx.fillRect(px, py, CELL, CELL);
          ctx.fillStyle = '#fff';
          ctx.font = '700 16px system-ui, sans-serif';
          ctx.fillText('✕', px + CELL / 2, py + CELL / 2);
        } else {
          // не решена: оттенок — сколько вариантов осталось, полоски — какие (для рельефа)
          ctx.globalAlpha = 0.12 + 0.5 * (1 - cnt / n);
          ctx.fillStyle = C.accent;
          ctx.fillRect(px, py, CELL, CELL);
          ctx.globalAlpha = 1;
          if (set.id === 'terrain') {
            const bw = (CELL - 8) / n;
            for (let t = 0; t < n; t++)
              if (m & (1 << t)) {
                ctx.fillStyle = set.tiles[t].color;
                ctx.fillRect(px + 4 + t * bw, py + CELL - 9, bw - 1, 5);
              }
          }
          ctx.fillStyle = C.text;
          ctx.font = '600 13px system-ui, sans-serif';
          ctx.fillText(String(cnt), px + CELL / 2, py + CELL / 2 - (set.id === 'terrain' ? 4 : 0));
        }
      }
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 1; x < cols; x++) (ctx.moveTo(x * CELL + 0.5, 0), ctx.lineTo(x * CELL + 0.5, H));
      for (let y = 1; y < rows; y++) (ctx.moveTo(0, y * CELL + 0.5), ctx.lineTo(W, y * CELL + 0.5));
      ctx.stroke();
      if (st && st.cell >= 0) {
        ctx.strokeStyle = C.warn;
        ctx.lineWidth = 3;
        ctx.strokeRect((st.cell % cols) * CELL + 1.5, Math.floor(st.cell / cols) * CELL + 1.5, CELL - 3, CELL - 3);
      }
    }
    if (hover && mode !== 'cave') {
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(hover[0] * CELL + 1, hover[1] * CELL + 1, CELL - 2, CELL - 2);
    }
  }, [mode, k, bspRes, caveRes, noiseRes, wfcRes, set, octaves, hover, W, H, cols, rows, CELL]);

  // ---- подписи ----
  let status = '';
  const stats: [string, string][] = [];
  let hoverText = 'Наведи на клетку — покажу её числа.';

  if (mode === 'bsp') {
    const b = bspRes!;
    const e = k > 0 ? b.events[k - 1] : null;
    const sz = (r: Rect) => `${r.w}×${r.h} в (${r.x}, ${r.y})`;
    if (!e) status = `Шаг 0: вся карта ${cols}×${rows} — один прямоугольник. Жми «шаг ▶».`;
    else if (e.kind === 'split')
      status = `Шаг ${k}: режем ${sz(e.node)} ${e.dir === 'x' ? 'вертикально' : 'горизонтально'}: ${e.dir === 'x' ? 'ширина' : 'высота'} ${e.dir === 'x' ? e.node.w : e.node.h} → ${e.at} + ${(e.dir === 'x' ? e.node.w : e.node.h) - e.at} (rng.int(${minLeaf}, ${(e.dir === 'x' ? e.node.w : e.node.h) - minLeaf}) = ${e.at}).`;
    else if (e.kind === 'leaf') status = `Шаг ${k}: ${sz(e.node)} — лист: обе стороны меньше ${2 * minLeaf}, дальше не режем.`;
    else if (e.kind === 'room') status = `Шаг ${k}: комната ${sz(e.room)} в листе ${sz(e.leaf)} (отступ 1 от краёв листа).`;
    else {
      const [a, m, z] = e.corridor.map((p) => `(${p.join(', ')})`);
      const straight = a === m || m === z;
      status = `Шаг ${k}: коридор между половинами узла — пара комнат с ближайшими центрами: ${straight ? `прямо из ${a} в ${z}` : `из ${a} через излом ${m} в ${z}`}.`;
    }
    const count = (kind: string) => b.events.slice(0, k).filter((x) => x.kind === kind).length;
    stats.push(['разрезов', `${count('split')} из ${b.events.filter((x) => x.kind === 'split').length}`]);
    stats.push(['листьев', String(count('leaf'))]);
    stats.push(['комнат', String(count('room'))]);
    stats.push(['коридоров', String(count('corridor'))]);
    stats.push(['вызовов rng', String(b.events.slice(0, k).reduce((s, x) => s + (x.kind === 'split' || x.kind === 'corridor' ? 1 : x.kind === 'room' ? 4 : 0), 0))]);
    if (hover) {
      const leaf = b.leaves.find((l) => hover[0] >= l.x && hover[0] < l.x + l.w && hover[1] >= l.y && hover[1] < l.y + l.h);
      hoverText = `(${hover[0]}, ${hover[1]})${leaf ? `: лист ${sz(leaf)}${leaf.room ? `, комната ${sz(leaf.room)}` : ''}` : ''}`;
    }
  } else if (mode === 'cave') {
    const c = caveRes!;
    const nf = c.frames.length;
    const g = k >= nf + 1 ? c.cleaned : caveFrame(k);
    const walls = g.join('').split('#').length - 1;
    if (k === 0) status = `Шаг 0: шум — у края стена, внутри стена с вероятностью ${String(fill).replace('.', ',')}. Пока это «соль с перцем».`;
    else if (k < nf) status = `Шаг ${k}: правило 4–5 применено ${k} раз: клетка — стена, если в квадрате 3×3 вокруг неё стен ≥ 5. Одиночки исчезают, стены сливаются.`;
    else if (k === nf) status = `Шаг ${k}: области пола (заливка по 4 соседям): ${c.regions.sizes.length}. Цветные — изолированные, белая — самая большая.`;
    else status = `Шаг ${k}: все области, кроме самой большой, залиты камнем — по пещере можно пройти из любой точки в любую.`;
    stats.push(['стен', `${walls} (${pct(walls, cols * rows)})`]);
    stats.push(['шагов автомата', String(Math.min(k, nf - 1))]);
    const shownSizes = k > nf && c.regions.sizes.length ? [Math.max(...c.regions.sizes)] : c.regions.sizes;
    stats.push(['областей', k >= nf ? String(shownSizes.length) : '—']);
    stats.push(['размеры', k >= nf ? [...shownSizes].sort((a, b) => b - a).slice(0, 5).join(', ') : '—']);
    if (hover) {
      const [x, y] = hover;
      if (k < nf) {
        const n = wallsAround(g, x, y);
        const edge = x === 0 || y === 0 || x === cols - 1 || y === rows - 1;
        hoverText = `(${x}, ${y}): ${g[y][x] === '#' ? 'стена' : 'пол'}, стен в 3×3: ${n} → ${edge ? 'край — всегда стена' : n >= 5 ? 'станет стеной' : 'станет полом'}`;
      } else hoverText = `(${x}, ${y}): ${g[y][x] === '#' ? 'стена' : `пол, область ${c.regions.label[y * cols + x] + 1} из ${c.regions.sizes.length}`}`;
    }
  } else if (mode === 'noise') {
    const vals = noiseRes!.values;
    const o = Math.min(k, octaves);
    if (k === 0) status = 'Шаг 0: пусто. Первая октава — по узлу каждые 16 клеток.';
    else if (k <= octaves)
      status = `Октав: ${o}. Добавлена октава ${o}: узлы каждые ${NOISE_SCALE / 2 ** (o - 1)} клеток, вклад ${1 / 2 ** (o - 1)} от первой. Сумма делится на ${(2 - 1 / 2 ** (o - 1)).toString().replace('.', ',')}.`;
    else status = `Высота → местность по порогам: ${BIOMES.slice(0, -1).map((b) => `${b.label} < ${String(b.below).replace('.', ',')}`).join(', ')}, выше — ${BIOMES[BIOMES.length - 1].label}.`;
    if (k > 0) {
      const a = vals[o - 1];
      const cnt = new Array(BIOMES.length).fill(0);
      let mn = 1;
      let mx = 0;
      for (const val of a) (cnt[biomeOf(val)]++, (mn = Math.min(mn, val)), (mx = Math.max(mx, val)));
      stats.push(['мин … макс', `${f3(mn)} … ${f3(mx)}`]);
      BIOMES.forEach((b, i) => stats.push([b.label, pct(cnt[i], a.length)]));
    }
    if (hover) {
      const [x, y] = hover;
      const parts = Array.from({ length: Math.max(o, 1) }, (_, j) => f3(valueNoise((x / NOISE_SCALE) * 2 ** j, (y / NOISE_SCALE) * 2 ** j, seed + j)));
      const val = o > 0 ? vals[o - 1][y * cols + x] : 0;
      hoverText = `(${x}, ${y}): октавы ${parts.join(' · ')}${o > 0 ? ` → высота ${f3(val)}, ${BIOMES[biomeOf(val)].label}` : ''}`;
    }
  } else {
    const res = wfcRes!;
    const st = k > 0 ? res.steps[k - 1] : null;
    const n = set.tiles.length;
    const dom = st ? st.domains : null;
    const solved = dom ? dom.filter((m) => popcount(m) === 1).length : 0;
    if (!st) status = `Шаг 0: в каждой клетке все ${n} вариантов — «суперпозиция». Жми «шаг ▶».`;
    else if (st.cell < 0) status = `Попытка ${st.attempt}, шаг ${k}: у края трубы наружу не выходят — варианты клеток у края сужены заранее (клеток: ${st.changed}).`;
    else {
      const x = st.cell % cols;
      const y = Math.floor(st.cell / cols);
      status = `Попытка ${st.attempt}, шаг ${k}: в (${x}, ${y}) — «${set.tiles[st.tile].label}»; сужено клеток распространением: ${st.changed}.`;
      if (st.contradiction >= 0)
        status += ` Противоречие: в (${st.contradiction % cols}, ${Math.floor(st.contradiction / cols)}) не осталось вариантов — начинаем заново.`;
    }
    stats.push(['попытка', `${st ? st.attempt : 1} из ${res.attempts}`]);
    stats.push(['решено клеток', `${solved} из ${cols * rows}`]);
    stats.push(['выборов', String(res.steps.slice(0, k).filter((s) => s.cell >= 0 && s.attempt === (st ? st.attempt : 1)).length)]);
    stats.push(['тайлов', String(n)]);
    if (hover) {
      const i = hover[1] * cols + hover[0];
      const m = dom ? dom[i] : (1 << n) - 1;
      const names = set.tiles.filter((_, t) => m & (1 << t)).map((t) => t.label);
      hoverText = `(${hover[0]}, ${hover[1]}): ${names.length === 0 ? 'вариантов нет' : names.length === 1 ? `решено: ${names[0]}` : `${names.length} варианта(ов): ${names.join(', ')}`}`;
    }
  }

  const cellAt = (e: RPointerEvent<HTMLCanvasElement>): [number, number] | null => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.floor(((e.clientX - r.left) / r.width) * cols);
    const y = Math.floor(((e.clientY - r.top) / r.height) * rows);
    return x >= 0 && y >= 0 && x < cols && y < rows ? [x, y] : null;
  };
  const stepTo = (s: number) => {
    setPlaying(false);
    setLimit(s >= total ? null : Math.max(0, s));
  };
  const applySeed = (s: number) => {
    const v = Math.max(0, Math.min(2 ** 31 - 1, Math.floor(s) || 0));
    setSeed(v);
    setSeedText(String(v));
  };

  const explain: Record<ProcgenMode, string> = {
    bsp: 'BSP: прямоугольник режется пополам, пока куски не станут меньше 2 × «мин. лист». В каждом листе — комната, затем снизу вверх коридоры между половинами: так любая комната соединена с любой.',
    cave: 'Клеточный автомат: каждая клетка смотрит на квадрат 3×3 вокруг себя. Много стен рядом — станет стеной, мало — полом. Все клетки обновляются одновременно, по старой карте.',
    noise: 'Value noise: случайное число в каждом узле решётки, между узлами — плавная смесь. Октавы — та же функция с частотой ×2 и вкладом ×½: крупные формы плюс мелкие детали.',
    wfc: 'WFC: берём клетку с наименьшим числом вариантов, выбираем один (с весами), потом сужаем соседей — и их соседей, — пока что-то меняется. Нет вариантов — противоречие, попытка заново.',
  };

  return (
    <figure className="viz gm-pg">
      <figcaption className="viz-title">{title ?? 'Процедурная генерация по шагам'}</figcaption>

      <div className="gm-fs-controls">
        <div className="mp-tabs" role="group" aria-label="Генератор">
          {MODES.map((m) => (
            <button key={m.id} className={`btn btn-ghost ${mode === m.id ? 'active' : ''}`} aria-pressed={mode === m.id} onClick={() => setMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="gm-fs-controls">
        <label className="gm-fs-check">
          зерно
          <input
            className="gm-pg-seed"
            type="text"
            inputMode="numeric"
            value={seedText}
            onChange={(e) => setSeedText(e.target.value.replace(/\D/g, '').slice(0, 10))}
            onBlur={() => applySeed(Number(seedText))}
            onKeyDown={(e) => e.key === 'Enter' && applySeed(Number(seedText))}
            aria-label="Зерно"
          />
        </label>
        <button className="btn btn-ghost" onClick={() => applySeed(seed - 1)} disabled={seed <= 0} aria-label="Зерно на 1 меньше">
          −1
        </button>
        <button className="btn btn-ghost" onClick={() => applySeed(seed + 1)} aria-label="Зерно на 1 больше">
          +1
        </button>
        <button className="btn btn-ghost" onClick={() => applySeed(Math.floor(Math.random() * 100000))}>
          🎲 случайное
        </button>
        {mode === 'bsp' && (
          <label className="gm-fs-check">
            мин. лист
            <input type="range" min={6} max={12} step={1} value={minLeaf} onChange={(e) => setMinLeaf(Number(e.target.value))} aria-label="Минимальный размер листа" />
            <span className="gm-sat-num">{minLeaf}</span>
          </label>
        )}
        {mode === 'cave' && (
          <>
            <label className="gm-fs-check">
              доля стен
              <input type="range" min={0.35} max={0.6} step={0.01} value={fill} onChange={(e) => setFill(Number(e.target.value))} aria-label="Доля стен в шуме" />
              <span className="gm-sat-num">{fill.toFixed(2).replace('.', ',')}</span>
            </label>
            <label className="gm-fs-check">
              шагов
              <input type="range" min={0} max={8} step={1} value={caveSteps} onChange={(e) => setCaveSteps(Number(e.target.value))} aria-label="Шагов автомата" />
              <span className="gm-sat-num">{caveSteps}</span>
            </label>
          </>
        )}
        {mode === 'noise' && (
          <label className="gm-fs-check">
            октав
            <input type="range" min={1} max={6} step={1} value={octaves} onChange={(e) => setOctaves(Number(e.target.value))} aria-label="Число октав" />
            <span className="gm-sat-num">{octaves}</span>
          </label>
        )}
        {mode === 'wfc' && (
          <div className="mp-tabs" role="group" aria-label="Набор тайлов">
            {TILESETS.map((t) => (
              <button key={t.id} className={`btn btn-ghost ${tileset === t.id ? 'active' : ''}`} aria-pressed={tileset === t.id} onClick={() => setTileset(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="gm-fs-controls">
        <button className="btn btn-ghost" onClick={() => stepTo(0)} aria-label="В начало">
          ⏮
        </button>
        <button className="btn btn-ghost" onClick={() => stepTo(k - 1)} disabled={k === 0}>
          ◀ шаг
        </button>
        <button className="btn btn-ghost" onClick={() => stepTo(k + 1)} disabled={limit === null}>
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
          шаг {k} из {total}
        </span>
      </div>

      <div className="gm-bp-body">
        <canvas
          ref={canvasRef}
          className="gm-pf-canvas gm-pg-canvas"
          style={{ aspectRatio: `${W} / ${H}` }}
          onPointerMove={(e) => {
            const c = cellAt(e);
            setHover((h) => (c && h && c[0] === h[0] && c[1] === h[1] ? h : c));
          }}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={`${MODES.find((m) => m.id === mode)!.label}, зерно ${seed}, шаг ${k} из ${total}`}
        />
        <div className="gm-sat-side">
          <table className="gm-sat-table gm-pf-table">
            <tbody>
              {stats.map(([a, b]) => (
                <tr key={a}>
                  <th>{a}</th>
                  <td>{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="viz-note gm-pf-hover">{hoverText}</p>
        </div>
      </div>
      <p className="viz-note gm-pf-status">{status}</p>
      <p className="viz-note">{explain[mode]}</p>
      <p className="viz-note">Зерно то же — карта та же: верни прежнее число, и получишь клетка в клетку то же самое.</p>
    </figure>
  );
}
