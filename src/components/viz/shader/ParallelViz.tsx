import { useEffect, useState } from 'react';

// Модель, а не точный тайминг: сколько «шагов» нужно, чтобы посчитать все пиксели, если за шаг
// выполняется 1 пиксель (одно ядро CPU), 8 (восемь ядер) или целые группы по 32 (GPU: варп).
// Режим «ветвление»: варп — плитка 8×4 пикселя, все 32 потока идут одной командой; если внутри плитки
// условие разное, выполняются ОБЕ ветки, и плитка платит дешёвую + дорогую.

const W = 48;
const H = 24;
const N = W * H;
const TILE_W = 8;
const TILE_H = 4;

type Mode = 'cpu1' | 'cpu8' | 'gpu' | 'branch';

const MODES: { id: Mode; label: string; per: number }[] = [
  { id: 'cpu1', label: 'CPU, 1 ядро', per: 1 },
  { id: 'cpu8', label: 'CPU, 8 ядер', per: 8 },
  { id: 'gpu', label: 'GPU: варпы по 32', per: 32 * 8 },
  { id: 'branch', label: 'Ветвление в варпе', per: 0 },
];

/** Цвет пикселя — простой «шейдер»: круг в центре на градиенте. */
const shade = (x: number, y: number) => {
  const u = (x + 0.5) / W;
  const v = (y + 0.5) / H;
  const d = Math.hypot((u - 0.5) * 2, v - 0.5);
  return d < R ? `hsl(28 95% ${55 + v * 10}%)` : `hsl(${220 + u * 60} 60% ${30 + v * 35}%)`;
};
const R = 0.42;
const inCircle = (x: number, y: number) => Math.hypot(((x + 0.5) / W - 0.5) * 2, (y + 0.5) / H - 0.5) < R;
const CHEAP = 4;
const COSTLY = 10;
const plural = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'шаг' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'шага' : 'шагов');

export function ParallelViz({ title }: { title?: string }) {
  const [mode, setMode] = useState<Mode>('cpu1');
  const [done, setDone] = useState(0);
  const [steps, setSteps] = useState(0);
  const [running, setRunning] = useState(false);
  const per = MODES.find((m) => m.id === mode)!.per;

  useEffect(() => {
    if (!running || mode === 'branch') return;
    const t = setInterval(() => {
      setDone((d) => {
        const next = Math.min(N, d + per);
        if (next >= N) setRunning(false);
        return next;
      });
      setSteps((s) => s + 1);
    }, mode === 'cpu1' ? 4 : 60);
    return () => clearInterval(t);
  }, [running, mode, per]);

  const start = (m: Mode) => {
    setMode(m);
    setDone(0);
    setSteps(0);
    setRunning(m !== 'branch');
  };

  // ветвление: стоимость плитки — CHEAP (дешёвая ветка), COSTLY (дорогая) или обе вместе
  const tiles: { tx: number; ty: number; a: boolean; b: boolean }[] = [];
  for (let ty = 0; ty < H / TILE_H; ty++)
    for (let tx = 0; tx < W / TILE_W; tx++) {
      let a = false;
      let b = false;
      for (let y = 0; y < TILE_H; y++)
        for (let x = 0; x < TILE_W; x++) (inCircle(tx * TILE_W + x, ty * TILE_H + y) ? (b = true) : (a = true));
      tiles.push({ tx, ty, a, b });
    }
  const cost = (t: (typeof tiles)[number]) => (t.a ? CHEAP : 0) + (t.b ? COSTLY : 0);
  const total = tiles.reduce((s, t) => s + cost(t), 0);
  const mixed = tiles.filter((t) => t.a && t.b).length;
  // если бы потоки варпа могли идти разными ветками независимо, варп ждал бы самую долгую — COSTLY
  const independent = tiles.reduce((s, t) => s + (t.b ? COSTLY : CHEAP), 0);

  const order = (x: number, y: number) => {
    if (mode === 'gpu') {
      // порядок плиток, а внутри плитки все 32 пикселя одновременно
      const tile = Math.floor(y / TILE_H) * (W / TILE_W) + Math.floor(x / TILE_W);
      return tile * 32;
    }
    return (H - 1 - y) * W + x;
  };

  return (
    <figure className="viz sh-parallel">
      <figcaption className="viz-title">{title ?? 'Одна функция для каждого пикселя: CPU против GPU'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {MODES.map((m) => (
          <button key={m.id} role="tab" aria-selected={mode === m.id} className={`btn btn-ghost ${mode === m.id ? 'active' : ''}`} onClick={() => start(m.id)}>
            {m.label}
          </button>
        ))}
      </div>
      <div className="sh-parallel-grid" style={{ gridTemplateColumns: `repeat(${W}, 1fr)`, aspectRatio: `${W} / ${H}` }}>
        {Array.from({ length: N }, (_, i) => {
          const x = i % W;
          const y = H - 1 - Math.floor(i / W);
          const tile = tiles[Math.floor(y / TILE_H) * (W / TILE_W) + Math.floor(x / TILE_W)];
          const edgeR = (x + 1) % TILE_W === 0 && x < W - 1;
          const edgeT = (y + 1) % TILE_H === 0 && y < H - 1;
          let background: string;
          if (mode === 'branch') background = tile.a && tile.b ? 'var(--fail)' : tile.b ? 'var(--warn)' : 'var(--ok)';
          else background = order(x, y) < done ? shade(x, y) : 'var(--bg-sunken)';
          return (
            <div
              key={i}
              className="sh-cell"
              style={{
                background,
                opacity: mode === 'branch' ? (inCircle(x, y) ? 1 : 0.55) : 1,
                boxShadow: mode === 'gpu' || mode === 'branch' ? `${edgeR ? 'inset -1px 0 0 var(--text)' : ''}${edgeR && edgeT ? ',' : ''}${edgeT ? 'inset 0 1px 0 var(--text)' : ''}` || undefined : undefined,
              }}
            />
          );
        })}
      </div>
      {mode === 'branch' ? (
        <div className="sh-parallel-info">
          <div>
            Шейдер: <code>if (внутри круга) дорогой расчёт ({COSTLY} ед.) else дешёвый ({CHEAP} ед.)</code>. Плитка 8×4 = один варп из 32 потоков.
          </div>
          <div>
            <span className="sh-key" style={{ background: 'var(--ok)' }} /> только дешёвая ветка: {CHEAP} ·{' '}
            <span className="sh-key" style={{ background: 'var(--warn)' }} /> только дорогая: {COSTLY} ·{' '}
            <span className="sh-key" style={{ background: 'var(--fail)' }} /> обе ветки (расхождение): {CHEAP} + {COSTLY} = {CHEAP + COSTLY}
          </div>
          <div>
            Плиток с расхождением: <b>{mixed}</b> из {tiles.length}. Цена кадра: <b>{total}</b> ед. Если бы потоки варпа могли
            идти разными ветками независимо, было бы {independent}: расхождение добавило <b>{total - independent}</b> ед. ({mixed} × {CHEAP}) —
            дешёвую ветку, которую красные плитки выполнили в дополнение к дорогой.
          </div>
        </div>
      ) : (
        <div className="sh-parallel-info">
          <div>
            За шаг: <b>{per}</b> пикс. · шагов: <b>{steps}</b> · готово {done} из {N}
            {done >= N && <> · всего нужно ⌈{N} / {per}⌉ = {Math.ceil(N / per)} {plural(Math.ceil(N / per))}</>}
          </div>
          <div className="viz-note">
            {mode === 'gpu'
              ? 'Каждая плитка 8×4 — варп: 32 потока выполняют одну и ту же команду над разными пикселями. Здесь 8 варпов за шаг; у настоящей видеокарты в работе одновременно сотни варпов.'
              : 'Модель: пиксели считаются один за другим. Порядок неважен — ни один пиксель не ждёт результата соседа.'}
          </div>
        </div>
      )}
      <div className="toolbar">
        <button className="btn" onClick={() => start(mode)} disabled={mode === 'branch'}>
          Запустить заново
        </button>
      </div>
    </figure>
  );
}
