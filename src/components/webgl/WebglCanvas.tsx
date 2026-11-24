// Живой холст песочницы «голого» WebGL (модуль 39). Код ученика выполняется в воркере (src/engine/webgl.worker.ts)
// и рисует на OffscreenCanvas; здесь — холст, пауза/кадр/заново, строка статистики, журнал вызовов gl и консоль.
//
// Журнал — главное в этой песочнице: каждый вызов настройки и первых двух кадров с аргументами по именам констант,
// а ошибка WebGL — красной строкой у того вызова, который её вызвал, с подсказкой.

import { useEffect, useRef, useState } from 'react';
import type { GlCall } from '../../engine/webgl';
import { formatCall } from '../../engine/webgl';
import type { WebglWorkerIn, WebglWorkerOut } from '../../engine/webgl.worker';

type Props = {
  code: string;
  /** Меняется — код перезапускается. */
  runId?: number;
  size?: [number, number];
  pixelated?: boolean;
  label?: string;
  /** Журнал открыт сразу (в песочнице урока — да, в превью задачи — нет). */
  journalOpen?: boolean;
};

type Stats = Extract<WebglWorkerOut, { type: 'stats' }>;
type Journal = Extract<WebglWorkerOut, { type: 'journal' }>;
type Log = { level: 'log' | 'warn' | 'error'; text: string };

const HANG_MS = 2000;
const fmt = (n: number, d = 1) => n.toFixed(d).replace('.', ',');

/** compileShader / linkProgram вернули статус false: показать лог драйвера под вызовом. */
function LogNote({ call }: { call: GlCall }) {
  const what = call.name === 'compileShader' ? 'Компиляция не удалась (COMPILE_STATUS = false)' : 'Линковка не удалась (LINK_STATUS = false)';
  return (
    <div className="webgl-journal-log">
      ⚠ {what}. Лог драйвера:
      <pre>{call.log}</pre>
    </div>
  );
}

function JournalView({ journal }: { journal: Journal }) {
  const groups = new Map<number, GlCall[]>();
  for (const c of journal.calls) {
    if (!groups.has(c.frame)) groups.set(c.frame, []);
    groups.get(c.frame)!.push(c);
  }
  // Ошибки из вызовов, которые не поместились в журнал
  const extra = journal.errors.filter((e) => !journal.calls.includes(e)); // structured clone сохраняет общие ссылки
  return (
    <div className="webgl-journal-body">
      {[...groups.entries()].map(([frame, calls]) => (
        <div key={frame} className="webgl-journal-group">
          <div className="webgl-journal-head">
            {frame === 0 ? 'Настройка — код верхнего уровня' : `Кадр ${frame} — колбэк requestAnimationFrame`}
            <span>
              {' '}
              · вызовов: {calls.length}, draw call: {calls.filter((c) => /^draw/.test(c.name)).length}
            </span>
          </div>
          <ol className="webgl-journal-list">
            {calls.map((c, i) => (
              <li key={i} className={c.error || c.log ? 'is-error' : /^draw/.test(c.name) ? 'is-draw' : undefined}>
                <code>{formatCall(c)}</code>
                {c.error && (
                  <div className="webgl-journal-error">
                    ⚠ {c.error}
                    {c.hint && <> — {c.hint}</>}
                  </div>
                )}
                {c.log && <LogNote call={c} />}
              </li>
            ))}
          </ol>
        </div>
      ))}
      {journal.dropped > 0 && <div className="shader-probe-hint">…и ещё {journal.dropped} вызовов не записаны (журнал ограничен).</div>}
      {extra.length > 0 && (
        <ol className="webgl-journal-list">
          {extra.map((c, i) => (
            <li key={i} className="is-error">
              <code>{formatCall(c)}</code> (кадр {c.frame})
              {c.error && (
                <div className="webgl-journal-error">
                  ⚠ {c.error}
                  {c.hint && <> — {c.hint}</>}
                </div>
              )}
              {c.log && <LogNote call={c} />}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function WebglCanvas({ code, runId = 0, size = [320, 200], pixelated, label, journalOpen = true }: Props) {
  const [w, h] = size;
  const wrapRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const lastBeat = useRef(0);
  const [visible, setVisible] = useState(false);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [journal, setJournal] = useState<Journal | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [restarts, setRestarts] = useState(0);

  const post = (message: WebglWorkerIn, transfer: Transferable[] = []) => workerRef.current?.postMessage(message, transfer);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
      if (entry.isIntersecting) setStarted(true);
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    const host = frameRef.current;
    if (!host) return;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    if (pixelated) canvas.className = 'shader-pixelated';
    host.prepend(canvas);
    setLogs([]);
    setError(null);
    setStats(null);
    setJournal(null);
    if (typeof canvas.transferControlToOffscreen !== 'function') {
      setError('Этот браузер не умеет OffscreenCanvas — песочница WebGL работает в Chrome, Edge, Firefox и Safari 17+.');
      return () => canvas.remove();
    }
    const offscreen = canvas.transferControlToOffscreen();
    const worker = new Worker(new URL('../../engine/webgl.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    lastBeat.current = performance.now();
    worker.onmessage = ({ data }: MessageEvent<WebglWorkerOut>) => {
      lastBeat.current = performance.now();
      if (data.type === 'stats') setStats(data);
      else if (data.type === 'journal') setJournal(data);
      else if (data.type === 'log') setLogs((l) => (l.length >= 200 ? l : [...l, { level: data.level, text: data.text }]));
      else if (data.type === 'error') setError(data.text);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      setError(`Ошибка песочницы: ${e.message}`);
    };
    worker.postMessage({ type: 'start', code, canvas: offscreen, width: w, height: h } satisfies WebglWorkerIn, [offscreen]);
    return () => {
      worker.terminate();
      workerRef.current = null;
      canvas.remove();
    };
    // code читается в момент запуска: перезапуск — через runId / restarts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, runId, restarts, w, h, pixelated]);

  useEffect(() => {
    post({ type: 'control', paused: paused || !visible });
  }, [paused, visible, runId, restarts, started]);

  // Сторож: воркер шлёт «пульс» каждый кадр; тишина при видимом холсте — зависание
  useEffect(() => {
    if (!started) return;
    const onVisibility = () => (lastBeat.current = performance.now());
    document.addEventListener('visibilitychange', onVisibility);
    lastBeat.current = performance.now();
    const timer = setInterval(() => {
      if (!workerRef.current || !visible || document.visibilityState !== 'visible') {
        lastBeat.current = performance.now();
        return;
      }
      if (performance.now() - lastBeat.current > HANG_MS) {
        workerRef.current.terminate();
        workerRef.current = null;
        setError(`Код не отвечает дольше ${HANG_MS / 1000} с и остановлен. Похоже на бесконечный цикл.`);
      }
    }, 500);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [started, visible, runId, restarts]);

  const restart = () => {
    setPaused(false);
    setRestarts((n) => n + 1);
  };
  const errorsCount = journal?.errors.filter((e) => e.error).length ?? 0;
  const logsCount = journal?.errors.filter((e) => e.log).length ?? 0;

  return (
    <div className="shader-canvas webgl-canvas" ref={wrapRef}>
      {label && <div className="shader-label">{label}</div>}
      <div className="shader-frame webgl-frame" style={{ aspectRatio: `${w} / ${h}` }} ref={frameRef} aria-label={`Холст WebGL ${w}×${h}`}>
        {error && <div className="shader-lost game-error">{error}</div>}
      </div>
      <div className="shader-time">
        {stats?.animated !== false && (
          <>
            <button className="btn btn-ghost btn-sm" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Продолжить' : 'Пауза'}>
              {paused ? '▶' : '⏸'}
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => post({ type: 'step' })} disabled={!paused} title="Один кадр 16,7 мс">
              +кадр
            </button>
          </>
        )}
        <button className="btn btn-ghost btn-sm" onClick={restart} aria-label="Заново">
          ⟲
        </button>
        <span className="game-stats">
          {stats ? (
            <code>
              холст {w}×{h}
              {stats.animated || stats.frame > 0
                ? ` · кадр ${stats.frame} · t = ${fmt(stats.time / 1000, 2)} с · за кадр: вызовов gl ${stats.calls}, draw call ${stats.draws}${stats.paused ? ' · пауза' : ` · ${stats.fps} к/с`}`
                : ` · один кадр, без requestAnimationFrame · вызовов gl ${stats.calls}, draw call ${stats.draws}`}
            </code>
          ) : (
            <span className="shader-probe-hint">{started ? 'Запуск…' : 'Код запустится, когда холст появится на экране'}</span>
          )}
        </span>
      </div>
      {journal && !journal.context && !error && (
        <div className="shader-probe-hint">Контекст не создан: код не вызвал canvas.getContext('webgl2').</div>
      )}
      {journal && journal.context && (
        <details className="webgl-journal" open={journalOpen || errorsCount + logsCount > 0}>
          <summary>
            Журнал вызовов gl: {journal.calls.length + journal.dropped > 0 ? `${journal.calls.length} записано${journal.dropped > 0 ? ` (из ${journal.calls.length + journal.dropped}: журнал ограничен)` : ''}` : 'пусто'}
            {errorsCount > 0 ? <span className="webgl-journal-bad"> · ошибок WebGL: {errorsCount}</span> : ' · ошибок WebGL нет'}
            {logsCount > 0 && <span className="webgl-journal-bad"> · не скомпилировано: {logsCount}</span>}
          </summary>
          <JournalView journal={journal} />
        </details>
      )}
      {logs.length > 0 && (
        <details className="game-logs" open>
          <summary>Консоль ({logs.length})</summary>
          <pre>
            {logs.slice(-50).map((l, i) => (
              <div key={i} className={`game-log-${l.level}`}>
                {l.text}
              </div>
            ))}
          </pre>
        </details>
      )}
    </div>
  );
}
