import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { Chips, Legend } from '../modgraph/ModuleGraphViz';
import { DEFAULTS, evLine, simulate, stateAt, summarize, type Ev, type Params } from './backpressure';

const W = 640;
const H = 220;
const PAD = { l: 44, r: 12, t: 22, b: 28 };
const PW = W - PAD.l - PAD.r;
const PH = H - PAD.t - PAD.b;
const ru = (x: number) => String(Math.round(x * 100) / 100).replace('.', ',');

/** «Круглый» шаг делений оси */
function niceStep(max: number, count = 5) {
  const raw = max / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
}

const CODE_RESPECT = [
  "src.on('data', (chunk) => {",
  '  const ok = out.write(chunk);',
  '  if (!ok) {',
  '    src.pause();',
  "    out.once('drain', () => src.resume());",
  '  }',
  '});',
];
const CODE_IGNORE = ["src.on('data', (chunk) => {", '  out.write(chunk); // результат не смотрим', '});'];

/** Какие строки кода подсветить по последнему событию (не считая работы диска) */
function activeLines(trace: Ev[], last: number, respect: boolean): number[] {
  for (let i = last; i >= 0; i--) {
    const e = trace[i];
    if (e.kind === 'disk-start' || e.kind === 'disk-done') continue;
    if (!respect) return e.kind === 'write' ? [1] : [];
    if (e.kind === 'write') return e.ok ? [1] : [1, 2];
    if (e.kind === 'pause') return [3];
    if (e.kind === 'drain' || e.kind === 'resume') return [4];
    return [];
  }
  return [];
}

export function BackpressureViz({ title }: { title?: string }) {
  const [p, setP] = useState<Params>(DEFAULTS);
  const [t, setT] = useState(3);
  const [playing, setPlaying] = useState(false);
  const trace = useMemo(() => simulate(p), [p]);
  const other = useMemo(() => summarize(simulate({ ...p, respect: !p.respect })), [p]);
  const sum = summarize(trace);
  const end = sum.finish;
  const cur = Math.min(t, end);
  const s = stateAt(trace, p, cur);
  const set = (patch: Partial<Params>) => {
    setPlaying(false);
    setP((v) => ({ ...v, ...patch }));
  };

  // Проигрывание: вся запись — примерно за 8 секунд; с конца начинает заново
  const raf = useRef(0);
  const curRef = useRef(cur);
  curRef.current = cur;
  useEffect(() => {
    if (!playing) return;
    let prev = performance.now();
    let v = curRef.current >= end ? 0 : curRef.current;
    const frame = (now: number) => {
      v = Math.min(end, v + ((now - prev) / 8000) * end);
      prev = now;
      setT(v);
      if (v >= end) setPlaying(false);
      else raf.current = requestAnimationFrame(frame);
    };
    raf.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, end]);

  /* ---- график ---- */
  const ymax = Math.max(sum.peak, p.hwm + p.chunk) * 1.12;
  const x = (v: number) => PAD.l + (v / end) * PW;
  const y = (v: number) => PAD.t + PH - (v / ymax) * PH;
  let d = `M${x(0)},${y(0)}`;
  for (const e of trace) d += `H${x(e.t).toFixed(1)}V${y(e.len).toFixed(1)}`;
  d += `H${x(end)}`;
  const area = `${d}V${y(0)}H${x(0)}Z`;
  const paused: [number, number][] = [];
  for (const e of trace) {
    if (e.kind === 'pause') paused.push([e.t, end]);
    if (e.kind === 'resume') paused[paused.length - 1][1] = e.t;
  }
  const yStep = niceStep(ymax, 4);
  const yticks = Array.from({ length: Math.floor(ymax / yStep) + 1 }, (_, i) => i * yStep);
  const xStep = niceStep(end, 6);
  const xticks = Array.from({ length: Math.floor(end / xStep) + 1 }, (_, i) => i * xStep);
  const pointer = (e: PointerEvent<SVGSVGElement>) => {
    setPlaying(false);
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    setT(Math.round(Math.max(0, Math.min(end, ((px - PAD.l) / PW) * end)) * 10) / 10);
  };

  /* ---- конвейер ---- */
  const scale = Math.max(sum.peak, p.hwm + p.chunk);
  const cells = Math.round(s.len / p.chunk);
  const pct = (v: number) => `${(v / scale) * 100}%`;
  const srcState = s.sourceDone ? 'закончился' : s.paused ? '⏸ на паузе' : '▶ течёт';

  const lines = trace
    .slice(0, s.last + 1)
    .filter((e) => e.kind !== 'disk-start')
    .map((e) => ({ e, text: evLine(e, p)! }))
    .slice(-8);
  const code = p.respect ? CODE_RESPECT : CODE_IGNORE;
  const active = activeLines(trace, s.last, p.respect);
  const noPressure = sum.writesFalse === 0;

  let now: string;
  if (s.finished) now = 'Всё записано, поток испустил finish.';
  else if (s.paused) now = `Источник стоит и ждёт drain; диск разбирает буфер${s.disk !== null ? ` (текущий чанк готов на ${Math.round(s.disk * 100)} %)` : ''}.`;
  else if (s.sourceDone) now = `Источник всё отдал и вызвал end(), но в буфере ещё ${s.len} КиБ — диск дописывает их.`;
  else if (s.len >= p.hwm) now = `Буфер выше порога: write() отвечает false, но ${p.respect ? 'источник сейчас остановится' : 'источник этого не слышит и продолжает'}.`;
  else now = 'Буфер ниже порога: write() отвечает true, источник продолжает.';

  let summary: string;
  if (noPressure)
    summary = `Диск успевает за источником (${p.consume} КиБ/мс против ${p.produce}): буфер не доходит до порога, write() всегда отвечает true — backpressure не нужен. Пик буфера — ${sum.peak} КиБ.`;
  else if (p.respect)
    summary = `Пик буфера — ${sum.peak} КиБ — чуть выше порога ${p.hwm}: чанк, на котором write() ответил false, всё равно принят целиком, поэтому буфер не превышает «порог + один чанк». Источник вставал на паузу ${sum.pauses} раз и простоял ${ru(sum.pausedFor)} мс из ${ru(end)}. Без backpressure пик был бы ${other.peak} КиБ, а файл записался бы за те же ${ru(other.finish)} мс: скорость задаёт диск, а не источник.`;
  else
    summary = `Источник отдал всё за ${ru(sum.sourceDone)} мс, а диск закончил на ${ru(end)}-й: всё это время непринятые данные лежали в памяти — пик ${sum.peak} КиБ, в ${String(Math.round((sum.peak / p.hwm) * 10) / 10).replace('.', ',')} раза больше порога. write() ответил false ${sum.writesFalse} раз, но этого никто не услышал. С backpressure пик — ${other.peak} КиБ при том же времени.`;

  return (
    <figure className="viz mg-viz bp-viz">
      <figcaption className="viz-title">{title ?? 'Backpressure: быстрый источник, медленный диск и буфер между ними'}</figcaption>
      <Chips
        label="Источник"
        value={p.respect ? 'y' : 'n'}
        onChange={(v) => set({ respect: v === 'y' })}
        options={[
          ['y', 'слушает write()'],
          ['n', 'пишет не глядя'],
        ]}
      />
      <Chips
        label="highWaterMark"
        value={String(p.hwm)}
        onChange={(v) => set({ hwm: Number(v) })}
        options={[
          ['16', '16 КиБ'],
          ['64', '64 КиБ (Node ≥ 22)'],
        ]}
      />
      <Chips
        label="Чанк"
        value={String(p.chunk)}
        onChange={(v) => set({ chunk: Number(v) })}
        options={[
          ['2', '2 КиБ'],
          ['6', '6 КиБ'],
          ['16', '16 КиБ'],
        ]}
      />
      <div className="lt-sliders">
        <label>
          источник <b>{p.produce} КиБ/мс</b>
          <input type="range" min={1} max={24} value={p.produce} onChange={(e) => set({ produce: Number(e.target.value) })} aria-label="Скорость источника, КиБ в мс" />
        </label>
        <label>
          диск <b>{p.consume} КиБ/мс</b>
          <input type="range" min={1} max={24} value={p.consume} onChange={(e) => set({ consume: Number(e.target.value) })} aria-label="Скорость диска, КиБ в мс" />
        </label>
      </div>

      <div className="bp-pipe">
        <div className={`bp-node ${s.paused ? 'bp-paused' : ''}`}>
          <b>Источник</b>
          <span className="bp-sub">createReadStream</span>
          <span className="bp-state">{srcState}</span>
          <span className="bp-meter">
            <i style={{ width: `${(s.produced / p.total) * 100}%` }} />
          </span>
          <span className="bp-sub">
            отдал {s.produced} из {p.total} КиБ
          </span>
        </div>
        <div className="bp-buf">
          <span className="bp-buf-title">
            буфер Writable: <b className={s.len >= p.hwm ? 'bp-hot' : ''}>{s.len} КиБ</b>
          </span>
          <div className="bp-bar" role="img" aria-label={`В буфере ${s.len} КиБ, порог ${p.hwm} КиБ`}>
            {cells <= 80 ? (
              Array.from({ length: cells }, (_, i) => (
                <i
                  key={i}
                  className={`bp-cell ${(i + 1) * p.chunk > p.hwm ? 'bp-over' : ''} ${i === 0 && s.disk !== null ? 'bp-writing' : ''}`}
                  style={{ right: pct(i * p.chunk), width: pct(p.chunk) }}
                >
                  {i === 0 && s.disk !== null && <u style={{ width: `${s.disk * 100}%` }} />}
                </i>
              ))
            ) : (
              <i className="bp-cell bp-over" style={{ right: 0, width: pct(s.len) }} />
            )}
            <span className="bp-hwm" style={{ right: pct(p.hwm) }} />
          </div>
          <span className="bp-sub bp-hwm-label">
            ← растёт к источнику · пунктир — highWaterMark {p.hwm} КиБ · крайний справа чанк пишется на диск
          </span>
        </div>
        <div className={`bp-node ${s.disk !== null ? 'bp-busy' : ''}`}>
          <b>Диск</b>
          <span className="bp-sub">приёмник write(chunk, cb)</span>
          <span className="bp-state">{s.finished ? 'готово' : s.disk !== null ? `пишет: ${Math.round(s.disk * 100)} %` : 'простаивает'}</span>
          <span className="bp-meter">
            <i style={{ width: `${(s.written / p.total) * 100}%` }} />
          </span>
          <span className="bp-sub">
            записал {s.written} из {p.total} КиБ
          </span>
        </div>
      </div>

      <svg
        className="br-chart bp-chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`График writableLength во времени: пик ${sum.peak} КиБ, порог ${p.hwm} КиБ, конец записи на ${ru(end)} мс`}
        onPointerMove={pointer}
        onPointerDown={pointer}
      >
        {paused.map(([a, b]) => (
          <rect key={a} className="bp-pause-band" x={x(a)} y={PAD.t} width={Math.max(1, x(b) - x(a))} height={PH} />
        ))}
        {yticks.map((v) => (
          <g key={v}>
            <line className="br-grid" x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} />
            <text className="br-tick" x={PAD.l - 6} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {xticks.map((v) => (
          <text key={v} className="br-tick" x={x(v)} y={H - 12} textAnchor={v === 0 ? 'start' : 'middle'}>
            {v}
          </text>
        ))}
        <text className="br-tick" x={W - PAD.r} y={H - 1} textAnchor="end">
          мс
        </text>
        <text className="br-tick" x={PAD.l - 6} y={PAD.t - 8} textAnchor="end">
          КиБ
        </text>
        <path className="bp-area" d={area} />
        <path className="bp-line" d={d} />
        <line className="br-thr" x1={PAD.l} x2={W - PAD.r} y1={y(p.hwm)} y2={y(p.hwm)} />
        <text className="br-thr-label bp-thr-label" x={PAD.l + 4} y={y(p.hwm) - 4}>
          highWaterMark {p.hwm}
        </text>
        {trace.map((e, i) =>
          e.kind === 'drain' ? (
            <line key={i} className="bp-drain" x1={x(e.t)} x2={x(e.t)} y1={y(0)} y2={y(0) + 6} />
          ) : e.kind === 'write' && !e.ok ? (
            <circle key={i} className="bp-false" cx={x(e.t)} cy={y(e.len)} r={2.6} />
          ) : null,
        )}
        {sum.sourceDone < end * 0.8 && (
          <g className="bp-srcdone">
            <line x1={x(sum.sourceDone)} x2={x(sum.sourceDone)} y1={PAD.t} y2={PAD.t + PH} />
            <text x={x(sum.sourceDone) + 4} y={PAD.t + 10}>
              источник всё отдал
            </text>
          </g>
        )}
        <line className="br-cursor" x1={x(cur)} x2={x(cur)} y1={PAD.t} y2={PAD.t + PH} />
        <circle className="bp-dot" cx={x(cur)} cy={y(s.len)} r={4} />
      </svg>
      <Legend
        items={[
          ['bp-key bp-key-line', 'writableLength'],
          ['br-key br-key-thr', 'highWaterMark'],
          ['bp-key bp-key-false', 'write() → false'],
          ['bp-key bp-key-pause', 'источник на паузе'],
          ['bp-key bp-key-drain', "'drain'"],
        ]}
      />
      <div className="br-cursor-ctl">
        <button type="button" className="chip" onClick={() => setPlaying((v) => !v)} aria-label={playing ? 'Пауза' : 'Проиграть'}>
          {playing ? '⏸' : '▶'}
        </button>
        <label className="bp-time">
          время <b>{ru(cur)} мс</b>
          <input
            type="range"
            min={0}
            max={end}
            step={0.1}
            value={cur}
            onChange={(e) => {
              setPlaying(false);
              setT(Number(e.target.value));
            }}
            aria-label="Момент времени, мс"
          />
        </label>
      </div>
      <p className="viz-note br-readout" aria-live="polite">
        {ru(cur)} мс: {now}
      </p>
      <div className="bp-code-log">
        <pre className="bp-code" aria-label="Код источника">
          {code.map((line, i) => (
            <span key={i} className={active.includes(i) ? 'bp-on' : ''}>
              {line}
              {'\n'}
            </span>
          ))}
        </pre>
        <pre className="br-log bp-log" aria-label="Журнал событий до выбранного момента">
          {lines.length
            ? lines.map(({ e, text }, i) => (
                <span key={i} className={e.kind === 'write' && !e.ok ? 'bp-l-false' : e.kind === 'drain' || e.kind === 'finish' ? 'bp-l-ok' : e.kind.startsWith('disk') ? 'bp-l-disk' : ''}>
                  {text}
                  {'\n'}
                </span>
              ))
            : '(ещё ничего не произошло)'}
        </pre>
      </div>
      <p className="viz-note">{summary}</p>
      <p className="mg-small">
        Схема, а не снимок экрана: время виртуальное, «диск» — функция с задержкой. Та же модель в тестах прогоняется
        через настоящий <code>stream.Writable</code> из Node и через решения задач урока — события и числа совпадают.
      </p>
    </figure>
  );
}
