import { useEffect, useMemo, useState } from 'react';
import { GLIDER, fromCells, lifeStep, neighbours, rule, wrapIndex, type Grid } from './pingpong';

// Ping-pong на «Жизни»: две текстуры A и B. Шаг читает одну и пишет в другую, потом они меняются ролями.
// «Шаг по клеткам» проигрывает шаг медленно: «шейдер» обходит клетки той текстуры, куда пишет, и для каждой
// показывает окно 3×3, которое он прочитал в другой текстуре. Режим «Одна текстура» делает то же в одной сетке:
// видно, что часть соседей к моменту чтения уже перезаписана — отсюда ошибка.

const W = 12;
const H = 9;
const N = W * H;
const CELL = 20;
const GAP = 40;
const PANEL_W = W * CELL;
const PANEL_H = H * CELL;
const TOP = 26;
const TICK_MS = 45;

type Mode = 'pingpong' | 'inplace';
type Pattern = 'glider' | 'blinker' | 'random';

const PATTERNS: { id: Pattern; label: string }[] = [
  { id: 'glider', label: 'Глайдер' },
  { id: 'blinker', label: 'Мигалка' },
  { id: 'random', label: 'Случайно' },
];

function seed(p: Pattern): Grid {
  if (p === 'glider') return fromCells(W, H, GLIDER.map(([x, y]) => [x + 1, y + 2]));
  if (p === 'blinker') return fromCells(W, H, [[4, 4], [5, 4], [6, 4], [8, 1], [9, 1], [10, 1]]);
  // детерминированный «случайный» узор, чтобы он был одинаковым при каждом открытии
  let s = 7;
  return Array.from({ length: N }, () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648 < 0.3 ? 1 : 0;
  });
}

const empty = (): Grid => new Array(N).fill(0);
const NAMES = ['A', 'B'];
const plural = (n: number) => (n === 1 ? 'сосед' : n >= 2 && n <= 4 ? 'соседа' : 'соседей');
const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function explain(alive: number, n: number) {
  if (alive && (n === 2 || n === 3)) return `была живой, ${n} ${plural(n)} → выживает → пишем 1`;
  if (alive) return `была живой, ${n} ${plural(n)} → умирает (${n < 2 ? 'меньше 2' : 'больше 3'}) → пишем 0`;
  if (n === 3) return 'была мёртвой, ровно 3 соседа → рождается → пишем 1';
  return `была мёртвой, ${n} ${plural(n)} → остаётся мёртвой → пишем 0`;
}

function cellsWord(n: number) {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return 'клетка отличается';
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return 'клетки отличаются';
  return 'клеток отличаются';
}

const xy = (i: number): [number, number] => [i % W, Math.floor(i / W)];

/** Одна текстура: клетки 0..k−1 (по порядку обхода) уже пересчитаны прямо в той же сетке. */
function inplacePartial(before: Grid, k: number): Grid {
  const g = before.slice();
  for (let i = 0; i < k; i++) {
    const [x, y] = xy(i);
    g[i] = rule(g[i], neighbours(g, W, H, x, y));
  }
  return g;
}

export function PingPongViz({ title }: { title?: string }) {
  const [mode, setMode] = useState<Mode>('pingpong');
  const [pattern, setPattern] = useState<Pattern>('glider');
  // ping-pong: bufs[0] — текстура A, bufs[1] — B; cur — в какой лежит текущее поколение
  const [bufs, setBufs] = useState<[Grid, Grid]>(() => [seed('glider'), empty()]);
  const [cur, setCur] = useState(0);
  // одна текстура: поколение до шага и сетка, которую шаг переписывает на месте
  const [before, setBefore] = useState<Grid>(() => seed('glider'));
  const [single, setSingle] = useState<Grid>(() => seed('glider'));
  const [frame, setFrame] = useState(0);
  // идущий шаг: сколько клеток уже обработано (null — шаг не идёт)
  const [k, setK] = useState<number | null>(null);
  const [hover, setHover] = useState<[number, number] | null>(null);

  const src = cur;
  const dst = 1 - cur;
  const next = useMemo(() => lifeStep(bufs[src], W, H), [bufs, src]);
  const right = useMemo(() => lifeStep(before, W, H), [before]);

  const reset = (p: Pattern = pattern, m: Mode = mode) => {
    setPattern(p);
    setMode(m);
    setBufs([seed(p), empty()]);
    setCur(0);
    setBefore(seed(p));
    setSingle(seed(p));
    setFrame(0);
    setK(null);
    setHover(null);
  };

  const finish = () => {
    if (mode === 'pingpong') {
      setBufs((b) => (dst === 0 ? [next, b[1]] : [b[0], next]));
      setCur(dst);
    } else {
      setSingle(inplacePartial(before, N));
    }
    setFrame((f) => f + 1);
    setK(null);
  };

  const start = (animated: boolean) => {
    if (k !== null) return;
    setHover(null);
    if (mode === 'inplace' && frame > 0) {
      // следующий шаг начинается с того, что получилось (даже если это уже испорченное поколение)
      setBefore(single);
    }
    if (!animated || reducedMotion()) {
      if (mode === 'inplace' && frame > 0) {
        setSingle(inplacePartial(single, N));
        setFrame((f) => f + 1);
      } else finish();
      return;
    }
    setK(0);
  };

  useEffect(() => {
    if (k === null) return;
    if (k >= N) {
      finish();
      return;
    }
    const t = setTimeout(() => setK(k + 1), TICK_MS);
    return () => clearTimeout(t);
    // finish читает свежие значения на каждом рендере
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);

  const running = k !== null;

  // Что показывать. role: что делает панель сейчас.
  type Panel = { label: string; grid: Grid; stale?: (i: number) => boolean };
  let panels: Panel[];
  let windowPanel = -1; // где рисовать окно 3×3 (что читаем)
  let targetPanel = -1; // где рамка «пишем сюда»
  let cursor: [number, number] | null = null;

  if (mode === 'pingpong') {
    const shownDst = running ? bufs[dst].map((v, i) => (i < k! ? next[i] : v)) : bufs[dst];
    const grids: Grid[] = [];
    grids[src] = bufs[src];
    grids[dst] = shownDst;
    panels = [0, 1].map((i) => ({
      label:
        `Текстура ${NAMES[i]} — ` +
        (running ? (i === src ? 'читаем' : 'пишем') : i === src ? `поколение ${frame}` : frame === 0 ? 'пустая' : `старое (поколение ${frame - 1})`),
      grid: grids[i],
      stale: running && i === dst ? (j: number) => j >= k! : undefined,
    }));
    if (running && k! < N) {
      cursor = xy(k!);
      windowPanel = src;
      targetPanel = dst;
    } else if (hover && frame > 0) {
      cursor = hover;
      windowPanel = dst; // после шага старое поколение лежит в другой текстуре
      targetPanel = src;
    }
  } else {
    const shown = running ? inplacePartial(before, k!) : single;
    panels = [
      { label: `Поколение ${running ? frame : Math.max(0, frame - 1)} (до шага)`, grid: frame === 0 && !running ? single : before },
      { label: running ? 'Одна текстура — читаем и пишем' : `Одна текстура — после шага ${frame}`, grid: shown },
    ];
    if (running && k! < N) {
      cursor = xy(k!);
      windowPanel = 1;
      targetPanel = 1;
    } else if (hover && frame > 0) {
      cursor = hover;
      windowPanel = 0;
      targetPanel = 1;
    }
  }

  // пояснение для клетки под курсором обхода (или под мышью)
  const detail = (() => {
    if (!cursor) return null;
    const [x, y] = cursor;
    const idx = y * W + x;
    if (mode === 'pingpong') {
      const from = running ? bufs[src] : bufs[dst];
      const n = neighbours(from, W, H, x, y);
      return { x, y, text: explain(from[idx], n), fresh: 0 };
    }
    const from = running ? inplacePartial(before, k!) : before;
    const n = neighbours(from, W, H, x, y);
    // сколько соседей уже перезаписано в этом шаге (идут раньше по порядку обхода)
    let fresh = 0;
    if (running)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && wrapIndex(x + dx, y + dy, W, H) < k!) fresh++;
    const ok = rule(from[idx], n) === right[idx];
    return { x, y, text: explain(from[idx], n), fresh, ok };
  })();

  const mismatches = mode === 'inplace' && !running && frame > 0 ? single.reduce((a, v, i) => a + (v !== right[i] ? 1 : 0), 0) : 0;

  const px = (panel: number, x: number) => panel * (PANEL_W + GAP) + x * CELL;
  const py = (y: number) => TOP + (H - 1 - y) * CELL; // строка 0 — внизу, как у gl_FragCoord

  const onCell = (panel: number, x: number, y: number) => {
    if (running || frame === 0) return;
    const target = mode === 'pingpong' ? src : 1;
    if (panel === target && (hover?.[0] !== x || hover?.[1] !== y)) setHover([x, y]);
  };

  return (
    <figure className="viz sh-pingpong">
      <figcaption className="viz-title">{title ?? 'Ping-pong: читаем одну текстуру, пишем в другую'}</figcaption>
      <div className="mp-tabs" role="tablist">
        <button role="tab" aria-selected={mode === 'pingpong'} className={`btn btn-ghost ${mode === 'pingpong' ? 'active' : ''}`} onClick={() => reset(pattern, 'pingpong')}>
          Две текстуры (ping-pong)
        </button>
        <button role="tab" aria-selected={mode === 'inplace'} className={`btn btn-ghost ${mode === 'inplace' ? 'active' : ''}`} onClick={() => reset(pattern, 'inplace')}>
          Одна текстура (ошибка)
        </button>
      </div>
      <svg
        className="sh-pingpong-svg"
        viewBox={`-2 0 ${PANEL_W * 2 + GAP + 4} ${PANEL_H + TOP + 4}`}
        role="img"
        aria-label="Две сетки клеток игры «Жизнь»"
        onPointerLeave={() => setHover(null)}
      >
        {panels.map((p, i) => (
          <g key={i}>
            <text className="sh-pp-label" x={px(i, 0)} y={16}>
              {p.label}
            </text>
            {p.grid.map((v, idx) => {
              const [x, y] = xy(idx);
              const wrong = mode === 'inplace' && i === 1 && frame > 0 && !running && v !== right[idx];
              const wrongNow = mode === 'inplace' && i === 1 && running && idx < k! && v !== right[idx];
              return (
                <rect
                  key={idx}
                  x={px(i, x)}
                  y={py(y)}
                  width={CELL}
                  height={CELL}
                  className={`sh-pp-cell ${v ? 'sh-pp-alive' : ''} ${p.stale?.(idx) ? 'sh-pp-stale' : ''} ${wrong || wrongNow ? 'sh-pp-wrong' : ''}`}
                  onPointerEnter={() => onCell(i, x, y)}
                  onPointerMove={() => onCell(i, x, y)}
                  onPointerDown={() => onCell(i, x, y)}
                />
              );
            })}
          </g>
        ))}
        {mode === 'pingpong' && running && (
          <text className="sh-pp-arrow" x={PANEL_W + GAP / 2} y={TOP + PANEL_H / 2 + 6} textAnchor="middle">
            {src === 0 ? '→' : '←'}
          </text>
        )}
        {cursor && windowPanel >= 0 && (
          <>
            {[-1, 0, 1].flatMap((dy) =>
              [-1, 0, 1].map((dx) => {
                const i = wrapIndex(cursor![0] + dx, cursor![1] + dy, W, H);
                const [cx, cy] = xy(i);
                const already = mode === 'inplace' && running && (dx || dy) && i < k!;
                return (
                  <rect
                    key={`${dx},${dy}`}
                    x={px(windowPanel, cx)}
                    y={py(cy)}
                    width={CELL}
                    height={CELL}
                    className={already ? 'sh-pp-fresh' : dx || dy ? 'sh-pp-near' : 'sh-pp-self'}
                  />
                );
              }),
            )}
            <rect x={px(targetPanel, cursor[0])} y={py(cursor[1])} width={CELL} height={CELL} className="sh-pp-target" />
          </>
        )}
      </svg>

      <div className="sh-pp-legend">
        <span><span className="sh-key sh-key-near" /> окно 3×3: что шейдер читает</span>
        <span><span className="sh-key sh-key-target" /> клетка, которую он сейчас пишет</span>
        {mode === 'pingpong' && <span><span className="sh-key sh-key-stale" /> старые данные, ещё не перезаписаны</span>}
        {mode === 'inplace' && <span><span className="sh-key sh-key-fresh" /> сосед уже перезаписан в этом шаге</span>}
        {mode === 'inplace' && <span><span className="sh-key sh-key-wrong" /> результат не совпал с правильным</span>}
      </div>

      <div className="sh-raster-info">
        {mode === 'pingpong' && !running && frame === 0 && (
          <div>
            Поколение 0 лежит в текстуре <b>A</b>, текстура <b>B</b> пустая. Нажми «Шаг по клеткам»: шейдер пройдёт по всем
            клеткам B и для каждой прочитает окно 3×3 вокруг той же клетки в A. В A он ничего не пишет.
          </div>
        )}
        {mode === 'pingpong' && running && detail && (
          <div>
            Пишем клетку <code>({detail.x}, {detail.y})</code> текстуры <b>{NAMES[dst]}</b>, читаем окно вокруг{' '}
            <code>({detail.x}, {detail.y})</code> в <b>{NAMES[src]}</b>: {detail.text}. Текстура {NAMES[src]} не меняется,
            поэтому все клетки видят одно и то же поколение {frame}, в каком бы порядке их ни считали.
          </div>
        )}
        {mode === 'pingpong' && !running && frame > 0 && (
          <div>
            Шаг {frame} готов: новое поколение лежит в <b>{NAMES[src]}</b>, а в <b>{NAMES[dst]}</b> осталось старое — оно
            больше не нужно. Следующий шаг поменяет роли: прочитает {NAMES[src]}, запишет в {NAMES[dst]}. Ничего не
            копируется — меняются только ссылки на текстуры. Наведи на клетку в {NAMES[src]}, чтобы увидеть, из чего она
            посчитана.
            {detail && (
              <div>
                Клетка <code>({detail.x}, {detail.y})</code>: {detail.text}.
              </div>
            )}
          </div>
        )}
        {mode === 'inplace' && !running && frame === 0 && (
          <div>
            Теперь текстура одна: клетка пишет результат туда же, откуда соседи читают. Нажми «Шаг по клеткам» и следи
            за красными пунктирными рамками в окне — это соседи, которые к моменту чтения уже стали новыми.
          </div>
        )}
        {mode === 'inplace' && running && detail && (
          <div>
            Клетка <code>({detail.x}, {detail.y})</code>: из 8 соседей <b>{detail.fresh}</b> уже перезаписаны в этом шаге —
            она видит смесь старого и нового поколения. По ним: {detail.text}
            {detail.ok === false && <b> — и это неверно: по старому поколению вышло бы другое.</b>}
          </div>
        )}
        {mode === 'inplace' && !running && frame > 0 && (
          <div>
            Шаг {frame}: <b>{mismatches}</b> {cellsWord(mismatches)} от правильного поколения (красная рамка). На GPU всё
            ещё хуже: порядок обхода не определён и меняется от кадра к кадру, поэтому WebGL просто запрещает читать
            текстуру, в которую сейчас рисуешь.
            {detail && (
              <div>
                Клетка <code>({detail.x}, {detail.y})</code> по правильному поколению: {detail.text}.
              </div>
            )}
          </div>
        )}
      </div>
      <div className="toolbar">
        <button className="btn" onClick={() => start(true)} disabled={running}>
          Шаг по клеткам
        </button>
        <button className="btn btn-ghost" onClick={() => (running ? finish() : start(false))}>
          {running ? 'Досчитать сразу' : 'Шаг сразу'}
        </button>
        <button className="btn btn-ghost" onClick={() => reset()}>
          Сначала
        </button>
        {PATTERNS.map((p) => (
          <button key={p.id} className={`btn btn-ghost ${pattern === p.id ? 'active' : ''}`} onClick={() => reset(p.id)}>
            {p.label}
          </button>
        ))}
      </div>
    </figure>
  );
}
