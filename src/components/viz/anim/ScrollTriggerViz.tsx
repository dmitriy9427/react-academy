import { useEffect, useMemo, useRef, useState } from 'react';
import { pinAt, progressAt, resolveRange, sides, snapProgress, step, type Layout } from './scrolltrigger';

// Страница 2400 px, экран 400 px, триггер — блок высотой 200 px на расстоянии 1000 px от начала страницы
const PAGE = 2400;
const LAYOUT: Layout = { triggerTop: 1000, triggerHeight: 200, viewport: 400 };
const MAP = 0.15; // масштаб карты страницы
const SCREEN = 0.6; // масштаб экрана

const STARTS = ['top bottom', 'top 80%', 'top center', 'center center', 'top top', 'bottom top', 'top+=50 80%', 'top 100px', 'bottom 50%'];
const ENDS = ['+=300', '+=100%', 'bottom top', 'center center', 'bottom center', 'top top', '+=0'];
const ACTIONS = ['play none none none', 'play none none reverse', 'play pause resume reverse', 'restart none none reset', 'play complete reverse reset'];
const SNAPS = ['нет', '0.25', '0.5', '[0, 0.3, 1]'];
const SNAP_VALUE: Record<string, number | number[] | undefined> = { нет: undefined, '0.25': 0.25, '0.5': 0.5, '[0, 0.3, 1]': [0, 0.3, 1] };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

interface LogLine {
  id: number;
  text: string;
}

/**
 * ScrollTrigger на модели: start и end как значения прокрутки, прогресс, колбэки, действия toggleActions, scrub, snap и pin.
 * Числа считает `scrolltrigger.ts`, сверенный с настоящим ScrollTrigger; здесь схема, а не снимок экрана.
 */
export function ScrollTriggerViz({ title }: { title?: string }) {
  const [start, setStart] = useState('top 80%');
  const [end, setEnd] = useState('+=300');
  const [pin, setPin] = useState(false);
  const [mode, setMode] = useState<'toggle' | 'scrub'>('toggle');
  const [actions, setActions] = useState(ACTIONS[1]);
  const [snapName, setSnapName] = useState('нет');
  const [scroll, setScroll] = useState(0);
  const [log, setLog] = useState<LogLine[]>([]);
  const [anim, setAnim] = useState(0); // состояние анимации в режиме toggleActions, 0..1

  const progressRef = useRef(0);
  const scrollRef = useRef(0);
  const directionRef = useRef(0);
  const idRef = useRef(0);
  const animRef = useRef({ value: 0, target: 0 });
  const snapTimer = useRef<number | undefined>(undefined);
  const snapFrame = useRef(0);

  const range = useMemo(() => resolveRange(start, end, LAYOUT), [start, end]);
  const valid = Number.isFinite(range.start) && Number.isFinite(range.end);
  const length = valid ? range.end - range.start : 0;
  const pinExtra = pin && valid ? length : 0;
  const maxScroll = PAGE + pinExtra - LAYOUT.viewport;
  const progress = valid ? progressAt(scroll, range) : 0;
  const pinState = pin && valid ? pinAt(scroll, range, LAYOUT.triggerHeight) : undefined;
  const lineStart = useMemo(() => sides(start, LAYOUT), [start]);
  const lineEnd = useMemo(() => sides(end, LAYOUT), [end]);

  const addLog = (text: string) => {
    idRef.current += 1;
    const id = idRef.current;
    setLog((old) => [...old, { id, text }].slice(-6));
  };

  // Анимация в режиме toggleActions играет сама, независимо от прокрутки
  useEffect(() => {
    let frame = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      const a = animRef.current;
      const dt = Math.max(0, now - prev) / 1000;
      prev = now;
      if (a.value !== a.target) {
        const next = a.value + Math.sign(a.target - a.value) * (dt / 0.8);
        a.value = Math.abs(a.target - next) < 0.001 || Math.sign(a.target - a.value) !== Math.sign(a.target - next) ? a.target : next;
        setAnim(a.value);
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  const doAction = (action: string) => {
    const a = animRef.current;
    if (action === 'play' || action === 'resume') a.target = 1;
    else if (action === 'reverse') a.target = 0;
    else if (action === 'pause') a.target = a.value;
    else if (action === 'complete') a.value = a.target = 1;
    else if (action === 'reset') a.value = a.target = 0;
    else if (action === 'restart') {
      a.value = 0;
      a.target = 1;
    }
    setAnim(a.value);
  };

  // Прокрутка в y: считаем шаг как настоящий ScrollTrigger и показываем колбэки
  const moveTo = (y: number, quiet = false) => {
    const max = PAGE + (pin && valid ? range.end - range.start : 0) - LAYOUT.viewport;
    const next = clamp(Math.round(y), 0, max);
    const prev = scrollRef.current;
    if (next !== prev) directionRef.current = next > prev ? 1 : -1;
    scrollRef.current = next;
    setScroll(next);
    if (!valid) return;
    const s = step(progressRef.current, next, range, actions);
    if (!s) return;
    progressRef.current = s.progress;
    if (quiet) return;
    const arrow = s.direction === 1 ? '↓' : '↑';
    for (const cb of s.callbacks) addLog(`${cb} ${arrow} при прокрутке ${next}`);
    if (mode === 'toggle' && s.action && s.action !== 'none') {
      addLog(`действие: ${s.action}`);
      doAction(s.action);
    }
  };

  // snap: когда прокрутка остановилась, а мы внутри диапазона, доезжаем до ближайшей точки
  const scheduleSnap = () => {
    window.clearTimeout(snapTimer.current);
    cancelAnimationFrame(snapFrame.current);
    const snap = SNAP_VALUE[snapName];
    if (snap === undefined || !valid || length <= 0) return;
    snapTimer.current = window.setTimeout(() => {
      const p = progressAt(scrollRef.current, range);
      if (p <= 0 || p >= 1) return;
      const target = range.start + snapProgress(p, snap, directionRef.current) * length;
      const from = scrollRef.current;
      const t0 = performance.now();
      const run = (now: number) => {
        const k = clamp((now - t0) / 350, 0, 1);
        moveTo(from + (target - from) * (1 - (1 - k) ** 3));
        if (k < 1) snapFrame.current = requestAnimationFrame(run);
      };
      snapFrame.current = requestAnimationFrame(run);
    }, 100);
  };

  useEffect(() => () => {
    window.clearTimeout(snapTimer.current);
    cancelAnimationFrame(snapFrame.current);
  }, []);

  const onScroll = (y: number) => {
    cancelAnimationFrame(snapFrame.current);
    moveTo(y);
    scheduleSnap();
  };

  // Поменяли настройки: как refresh() — пересчитали диапазон без колбэков
  const changed = (apply: () => void) => {
    apply();
    window.clearTimeout(snapTimer.current);
    cancelAnimationFrame(snapFrame.current);
    setLog([]);
    animRef.current = { value: 0, target: 0 };
    setAnim(0);
  };
  useEffect(() => {
    progressRef.current = valid ? progressAt(scrollRef.current, range) : 0;
    const max = PAGE + (pin && valid ? range.end - range.start : 0) - LAYOUT.viewport;
    if (scrollRef.current > max) {
      scrollRef.current = max;
      setScroll(max);
    }
  }, [range, valid, pin]);

  const mapPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    onScroll(((e.clientY - box.top) / MAP) - LAYOUT.viewport / 2);
  };

  const triggerOnScreen = LAYOUT.triggerTop - scroll + (pinState?.offset ?? 0);
  const fill = mode === 'scrub' ? progress : anim;
  const markerOnMap = (y: number | undefined) => (y === undefined ? undefined : y * MAP);

  const codeLines = [
    `scrollTrigger: {`,
    `  trigger: '.box',`,
    `  start: '${start}',`,
    `  end: '${end}',`,
    ...(pin ? ['  pin: true,'] : []),
    ...(mode === 'scrub' ? ['  scrub: true,'] : [`  toggleActions: '${actions}',`]),
    ...(SNAP_VALUE[snapName] !== undefined ? [`  snap: ${snapName},`] : []),
    `}`,
  ];

  return (
    <figure className="viz st-viz">
      <figcaption className="viz-title">{title ?? 'ScrollTrigger: start, end, прогресс, закрепление'}</figcaption>

      <div className="st-controls">
        <label>
          start
          <input list="st-starts" value={start} onChange={(e) => changed(() => setStart(e.target.value))} aria-label="start" spellCheck={false} />
          <datalist id="st-starts">{STARTS.map((s) => <option key={s} value={s} />)}</datalist>
        </label>
        <label>
          end
          <input list="st-ends" value={end} onChange={(e) => changed(() => setEnd(e.target.value))} aria-label="end" spellCheck={false} />
          <datalist id="st-ends">{ENDS.map((s) => <option key={s} value={s} />)}</datalist>
        </label>
        <label className="st-check">
          <input type="checkbox" checked={pin} onChange={(e) => changed(() => setPin(e.target.checked))} />
          pin
        </label>
        <label>
          что двигает
          <select value={mode} onChange={(e) => changed(() => setMode(e.target.value as 'toggle' | 'scrub'))} aria-label="Режим">
            <option value="toggle">toggleActions</option>
            <option value="scrub">scrub</option>
          </select>
        </label>
        {mode === 'toggle' && (
          <label>
            toggleActions
            <select value={actions} onChange={(e) => changed(() => setActions(e.target.value))} aria-label="toggleActions">
              {ACTIONS.map((a) => <option key={a} value={a}>{a}</option>)}
            </select>
          </label>
        )}
        <label>
          snap
          <select value={snapName} onChange={(e) => changed(() => setSnapName(e.target.value))} aria-label="snap">
            {SNAPS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </label>
      </div>

      <div className="st-body">
        <div className="st-col">
          <div className="st-col-title">Страница</div>
          <div
            className="st-map"
            style={{ height: (PAGE + pinExtra) * MAP }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mapPointer(e); }}
            onPointerMove={(e) => { if (e.buttons) mapPointer(e); }}
          >
            <div className="st-map-trigger" style={{ top: LAYOUT.triggerTop * MAP, height: LAYOUT.triggerHeight * MAP }} />
            {pin && valid && (
              <div className="st-map-spacer" style={{ top: (LAYOUT.triggerTop + LAYOUT.triggerHeight) * MAP, height: length * MAP }} title="pin-spacer: место под закрепление" />
            )}
            <div className="st-map-view" style={{ top: scroll * MAP, height: LAYOUT.viewport * MAP }}>
              {lineStart && <i className="st-line st-line-start" style={{ top: markerOnMap(lineStart.global) }} />}
            </div>
          </div>
        </div>

        <div className="st-col">
          <div className="st-col-title">Экран пользователя</div>
          <div className="st-screen" style={{ height: LAYOUT.viewport * SCREEN }}>
            {lineStart && <i className="st-line st-line-start" style={{ top: lineStart.global * SCREEN }}><b>start</b></i>}
            {lineEnd && <i className="st-line st-line-end" style={{ top: lineEnd.global * SCREEN }}><b>end</b></i>}
            <div className={`st-box ${pinState && pinState.phase === 'active' ? 'st-box-pinned' : ''}`} style={{ top: triggerOnScreen * SCREEN, height: LAYOUT.triggerHeight * SCREEN }}>
              <span className="st-box-bar" style={{ width: `${fill * 100}%` }} />
              <span className="st-box-label">.box · {(fill * 100).toFixed(0)}%</span>
            </div>
          </div>
        </div>

        <div className="st-col st-info">
          <div className="st-col-title">Что насчитал ScrollTrigger</div>
          <dl>
            <dt>start</dt><dd>{valid ? `${range.start} px` : '?'}</dd>
            <dt>end</dt><dd>{valid ? `${range.end} px` : '?'}</dd>
            <dt>scroll</dt><dd>{scroll} px</dd>
            <dt>progress</dt><dd>{progress.toFixed(2)}</dd>
            <dt>isActive</dt><dd>{progress > 0 && progress < 1 ? 'да' : 'нет'}</dd>
            {pin && valid && (<><dt>pin-spacer</dt><dd>{pinAt(scroll, range, LAYOUT.triggerHeight).spacerHeight} px</dd></>)}
          </dl>
          <pre className="st-code"><code>{codeLines.join('\n')}</code></pre>
        </div>
      </div>

      <div className="st-ruler">
        <div className="st-ruler-title">Шкала прокрутки (scrollTop): полоса — от start до end</div>
        <div className="st-track">
          {valid && length > 0 && (
            <div className="st-band" style={{ left: `${(clamp(range.start, 0, maxScroll) / maxScroll) * 100}%`, width: `${((clamp(range.end, 0, maxScroll) - clamp(range.start, 0, maxScroll)) / maxScroll) * 100}%` }} />
          )}
          <input
            type="range"
            min={0}
            max={maxScroll}
            step={1}
            value={scroll}
            aria-label="Прокрутка страницы"
            onChange={(e) => onScroll(Number(e.target.value))}
          />
        </div>
        <div className="st-presets">
          <button className="btn btn-ghost" onClick={() => onScroll(0)}>в начало</button>
          <button className="btn btn-ghost" disabled={!valid} onClick={() => onScroll(range.start - 1)}>перед start</button>
          <button className="btn btn-ghost" disabled={!valid} onClick={() => onScroll(range.start + length / 2)}>середина</button>
          <button className="btn btn-ghost" disabled={!valid} onClick={() => onScroll(range.end + 1)}>за end</button>
          <button className="btn btn-ghost" disabled={!valid} onClick={() => { changed(() => undefined); moveTo(0, true); onScroll(maxScroll); }}>
            прыжок через всё
          </button>
        </div>
      </div>

      <ol className="st-log" aria-label="События" aria-live="polite">
        {log.length === 0 ? <li className="st-log-empty">Прокрутите страницу: здесь по порядку появятся колбэки и действия.</li> : log.map((l) => <li key={l.id}>{l.text}</li>)}
      </ol>

      <div className="viz-note">
        Это схема, а не снимок настоящей страницы: числа считает модель, сверенная с ScrollTrigger 3.15. <code>start</code> и <code>end</code> — значения
        прокрутки: «top 80%» значит «верх блока на 80% высоты экрана», то есть при прокрутке {valid ? range.start : '?'} px. Зелёная линия — где стартует
        анимация, красная — где кончается (у «+=300» её нет: конец отсчитывается от start, а не от края экрана). «Прыжок через всё» показывает, что при
        рывке за один кадр срабатывают и вход, и выход. snap срабатывает через 0.1 с после остановки, только внутри диапазона.
        {start && !valid ? ' Строка не разобрана: проверьте запись.' : ''}
      </div>
    </figure>
  );
}
