// Живой холст игровой песочницы (модуль 43). Код ученика выполняется в воркере (src/engine/game.worker.ts) и рисует
// на OffscreenCanvas; здесь — холст, ввод (клавиатура после щелчка по холсту, мышь), управление временем и консоль.
//
// Воркер стартует, только когда холст впервые виден, и ставится на паузу, когда холст уходит с экрана.
// Если воркер замолчал дольше 2 секунд — бесконечный цикл: воркер завершается, показывается ошибка.

import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { GameInputEvent } from '../../engine/game';
import type { GameWorkerIn, GameWorkerOut } from '../../engine/game.worker';

type Props = {
  code: string;
  /** Меняется — игра перезапускается с текущим кодом. */
  runId?: number;
  size?: [number, number];
  pixelated?: boolean;
  label?: string;
  /** Частота «экрана» при запуске (0 — как у монитора): урок про игровой цикл показывает 10 к/с. */
  fps?: number;
};

type Stats = Extract<GameWorkerOut, { type: 'stats' }>;
type Log = { level: 'log' | 'warn' | 'error'; text: string };

const SPEEDS = [1, 0.5, 0.25, 0.1];
const SCREEN_FPS = [0, 30, 15, 5];
const STEP_MS = 1000 / 60;
const HANG_MS = 2000;
// Клавиши, которые без preventDefault прокрутят страницу
const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown', 'Home', 'End']);

const fmt = (n: number, d = 1) => n.toFixed(d).replace('.', ',');

export function GameCanvas({ code, runId = 0, size = [480, 270], pixelated, label, fps: initialFps = 0 }: Props) {
  const [w, h] = size;
  const wrapRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const workerRef = useRef<Worker | null>(null);
  const lastBeat = useRef(0);
  const [visible, setVisible] = useState(false);
  const [started, setStarted] = useState(false);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [fps, setFps] = useState(initialFps);
  const [focused, setFocused] = useState(false);
  const [stats, setStats] = useState<Stats | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [restarts, setRestarts] = useState(0);

  const post = (message: GameWorkerIn, transfer: Transferable[] = []) => workerRef.current?.postMessage(message, transfer);

  // Виден ли холст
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

  // Запуск: новый холст и новый воркер на каждый код / перезапуск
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
    if (typeof canvas.transferControlToOffscreen !== 'function') {
      setError('Этот браузер не умеет OffscreenCanvas — игровая песочница работает в Chrome, Edge, Firefox и Safari 17+.');
      return () => canvas.remove();
    }
    const offscreen = canvas.transferControlToOffscreen();
    const worker = new Worker(new URL('../../engine/game.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    lastBeat.current = performance.now();
    worker.onmessage = ({ data }: MessageEvent<GameWorkerOut>) => {
      lastBeat.current = performance.now();
      if (data.type === 'stats') setStats(data);
      else if (data.type === 'log') setLogs((l) => (l.length >= 200 ? l : [...l, { level: data.level, text: data.text }]));
      else if (data.type === 'error') setError(data.text);
    };
    worker.onerror = (e) => {
      e.preventDefault();
      setError(`Ошибка песочницы: ${e.message}`);
    };
    worker.postMessage({ type: 'start', code, canvas: offscreen, width: w, height: h } satisfies GameWorkerIn, [offscreen]);
    return () => {
      worker.terminate();
      workerRef.current = null;
      canvas.remove();
    };
    // code читается в момент запуска: перезапуск — через runId / restarts
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, runId, restarts, w, h, pixelated]);

  // Пауза, скорость и частота экрана — в воркер (и после перезапуска тоже)
  useEffect(() => {
    post({ type: 'control', paused: paused || !visible, speed, fps });
  }, [paused, visible, speed, fps, runId, restarts, started]);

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
        setError(`Игра не отвечает дольше ${HANG_MS / 1000} с и остановлена. Похоже на бесконечный цикл (while без выхода в update?).`);
      }
    }, 500);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [started, visible, runId, restarts]);

  const input = (event: GameInputEvent) => post({ type: 'input', event });

  const onKey = (e: KeyboardEvent<HTMLDivElement>, type: 'keydown' | 'keyup') => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab' || e.key === 'Escape') return;
    if (SCROLL_KEYS.has(e.code)) e.preventDefault();
    input({ type, code: e.code, key: e.key, repeat: e.repeat });
  };

  const onPointer = (e: PointerEvent<HTMLDivElement>, type: 'mousedown' | 'mouseup' | 'mousemove') => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * w;
    const y = ((e.clientY - rect.top) / rect.height) * h;
    if (type === 'mousedown') e.currentTarget.focus();
    input({ type, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, button: e.button });
  };

  const restart = () => {
    setPaused(false);
    setRestarts((n) => n + 1);
  };

  return (
    <div className="shader-canvas game-canvas" ref={wrapRef}>
      {label && <div className="shader-label">{label}</div>}
      <div
        className={`shader-frame game-frame ${focused ? 'is-focused' : ''}`}
        style={{ aspectRatio: `${w} / ${h}` }}
        ref={frameRef}
        tabIndex={0}
        role="application"
        aria-label={`Игровой холст ${w}×${h}: щёлкни и управляй с клавиатуры`}
        onKeyDown={(e) => onKey(e, 'keydown')}
        onKeyUp={(e) => onKey(e, 'keyup')}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          input({ type: 'blur' });
        }}
        onPointerDown={(e) => onPointer(e, 'mousedown')}
        onPointerUp={(e) => onPointer(e, 'mouseup')}
        onPointerMove={(e) => onPointer(e, 'mousemove')}
      >
        {error && <div className="shader-lost game-error">{error}</div>}
      </div>
      <div className="shader-time game-time">
        <button className="btn btn-ghost btn-sm" onClick={() => setPaused((p) => !p)} aria-label={paused ? 'Продолжить' : 'Пауза'}>
          {paused ? '▶' : '⏸'}
        </button>
        <button className="btn btn-ghost btn-sm" onClick={() => post({ type: 'step', ms: STEP_MS })} disabled={!paused} title="Один кадр 16,7 мс">
          +кадр
        </button>
        <button className="btn btn-ghost btn-sm" onClick={restart} aria-label="Заново">
          ⟲
        </button>
        <label className="game-select">
          время
          <select value={speed} onChange={(e) => setSpeed(Number(e.target.value))}>
            {SPEEDS.map((s) => (
              <option key={s} value={s}>
                ×{fmt(s, s < 1 ? 2 : 0).replace(/,?0+$/, '')}
              </option>
            ))}
          </select>
        </label>
        <label className="game-select">
          экран
          <select value={fps} onChange={(e) => setFps(Number(e.target.value))}>
            {SCREEN_FPS.map((f) => (
              <option key={f} value={f}>
                {f === 0 ? 'как монитор' : `${f} к/с`}
              </option>
            ))}
          </select>
        </label>
        <button className="btn btn-ghost btn-sm" onClick={() => post({ type: 'spike', ms: 500 })} disabled={paused} title="Следующий кадр придёт на 0,5 с позже — как после зависания вкладки">
          рывок 0,5 с
        </button>
      </div>
      <div className="game-stats" aria-live="off">
        {stats ? (
          <code>
            кадр {stats.frame} · t = {fmt(stats.time / 1000, 2)} с · dt = {fmt(stats.lastDt, 1)} мс · {stats.paused ? 'пауза' : `${stats.fps} к/с`}
            {stats.updates > 0 && ` · update × ${stats.updates}`}
          </code>
        ) : (
          <span className="shader-probe-hint">{started ? 'Запуск…' : 'Игра запустится, когда холст появится на экране'}</span>
        )}
        {stats?.autoplay && !error ? (
          <span className="game-autoplay"> · ▶ автопилот показывает демо — щёлкни по холсту и управляй сам</span>
        ) : (
          !focused && !error && <span className="shader-probe-hint"> · щёлкни по холсту, чтобы управлять с клавиатуры</span>
        )}
      </div>
      {logs.length > 0 && (
        <details className="game-logs">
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
