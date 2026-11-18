import { useEffect, useRef, useState } from 'react';
import {
  advance,
  DEFAULT_CONFIG,
  hide,
  invalidate,
  manualCount,
  mount,
  mutateOnly,
  startAnimation,
  stats,
  step,
  subscribers,
  type CameraPrio,
  type Config,
  type LoopState,
  type Mode,
  type Third,
  type Tick,
} from './frameloop';

// Урок 41/02: цикл кадра R3F по слотам монитора. Сверху — режим frameloop и подписчики useFrame с приоритетами,
// снизу — лента: каждый слот монитора либо кадр (что вызвано и в каком порядке, delta, был ли gl.render), либо
// простой (rAF не запрошен), либо скрытая вкладка. Модель — frameloop.ts (сверена с настоящим R3F 9 в frameloop.test.ts).

const SHOWN = 14;

const KIND: Record<Tick['kind'], string> = { frame: 'кадр', idle: 'простой', hidden: 'вкладка скрыта', advance: 'advance' };

function fmt(n: number, d = 3) {
  return n.toFixed(d).replace('.', ',');
}

function TickCard({ tick, hz }: { tick: Tick; hz: number }) {
  const big = tick.delta !== undefined && tick.delta > 0.1;
  return (
    <li className={`rf-fl-tick k-${tick.kind} ${tick.kind === 'frame' && !tick.rendered ? 'black' : ''}`}>
      <div className="rf-fl-tick-h">
        <b>#{tick.n}</b> {tick.kind === 'advance' ? 'вручную' : `${fmt(tick.t, 1)} мс`}
      </div>
      <div className="rf-fl-kind">{tick.kind === 'hidden' ? `${KIND.hidden}: ${tick.span} слотов` : KIND[tick.kind]}</div>
      {tick.delta !== undefined && <div className={`rf-fl-delta ${big ? 'big' : ''}`}>delta {fmt(tick.delta)} с</div>}
      {tick.kind === 'idle' && <div className="rf-fl-note">rAF не запрошен: ни useFrame, ни gl.render</div>}
      {tick.kind === 'hidden' && <div className="rf-fl-note">браузер не вызывает rAF ({fmt((tick.span * 1000) / hz / 1000, 2)} с)</div>}
      <ol className="rf-fl-calls">
        {tick.calls.map((c, i) => (
          <li key={i} className={`c-${c.kind} ${c.bad ? 'bad' : ''}`}>
            <code>{c.text}</code>
            {c.note && <div className="rf-fl-note">{c.note}</div>}
          </li>
        ))}
      </ol>
      {(tick.kind === 'frame' || tick.kind === 'advance') && (
        <div className="rf-fl-foot">
          {tick.rendered ? 'на экране новый кадр' : 'экран не обновлён'} · frames → {tick.framesAfter}
        </div>
      )}
    </li>
  );
}

export function FrameLoopViz({ title }: { title?: string }) {
  const [cfg, setCfg] = useState<Config>(DEFAULT_CONFIG);
  const [s, setS] = useState<LoopState>(() => mount(DEFAULT_CONFIG));
  const [playing, setPlaying] = useState(false);
  const strip = useRef<HTMLOListElement>(null);

  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setS((prev) => step(prev, cfgRef.current)), 350);
    return () => clearInterval(id);
  }, [playing]);

  useEffect(() => {
    const el = strip.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [s.ticks.length]);

  const reconfigure = (patch: Partial<Config>) => {
    const next = { ...cfg, ...patch };
    setCfg(next);
    setS(mount(next));
  };

  const act = (fn: (prev: LoopState, c: Config) => LoopState) => setS((prev) => fn(prev, cfg));
  const steps = (n: number) =>
    act((prev, c) => {
      let x = prev;
      for (let i = 0; i < n; i++) x = step(x, c);
      return x;
    });

  const seg = <T extends string | number>(label: string, values: T[], current: T, set: (v: T) => void, show: (v: T) => string = String) => (
    <div className="mp-tabs" role="group" aria-label={label}>
      <span className="rf-fl-label">{label}</span>
      {values.map((v) => (
        <button key={String(v)} className={`btn btn-ghost ${current === v ? 'active' : ''}`} aria-pressed={current === v} onClick={() => current !== v && set(v)}>
          {show(v)}
        </button>
      ))}
    </div>
  );

  const st = stats(s);
  const shown = s.ticks.slice(-SHOWN);
  const subs = subscribers(cfg);
  const never = cfg.mode === 'never';

  return (
    <figure className="viz rf-fl">
      <figcaption className="viz-title">{title ?? 'Цикл кадра R3F: слоты монитора, useFrame по приоритетам, frameloop'}</figcaption>

      <div className="rf-fl-controls">
        {seg<Mode>('frameloop', ['always', 'demand', 'never'], cfg.mode, (mode) => reconfigure({ mode }), (v) => `"${v}"`)}
        {seg<CameraPrio>('камера следит', ['off', -1, 0], cfg.camera, (camera) => reconfigure({ camera }), (v) => (v === 'off' ? 'нет' : `priority ${v}`))}
        {seg<Third>(
          'третий useFrame',
          ['off', 'composer', 'forgot'],
          cfg.third,
          (third) => reconfigure({ third }),
          (v) => (v === 'off' ? 'нет' : v === 'composer' ? 'композер, priority 1' : 'priority 1 без render'),
        )}
        <label className="rf-js-check">
          <input type="checkbox" checked={cfg.globals} onChange={() => reconfigure({ globals: !cfg.globals })} /> addEffect / addAfterEffect / addTail
        </label>
        <label className="rf-js-check">
          <input type="checkbox" checked={cfg.clamp} onChange={() => reconfigure({ clamp: !cfg.clamp })} /> куб: <code>Math.min(delta, 0.1)</code>
        </label>
      </div>

      <div className="rf-fl-subs">
        <span className="rf-fl-label">internal.subscribers (после сортировки):</span>
        {subs.map((sub) => (
          <code key={sub.id} className={sub.priority > 0 ? 'manual' : ''}>
            {sub.id === 'cube' ? 'куб' : sub.id === 'camera' ? 'камера' : cfg.third === 'composer' ? 'композер' : 'забыли render'} ({sub.priority})
          </code>
        ))}
        <span className="rf-fl-label">
          internal.priority = {manualCount(cfg)} → {manualCount(cfg) === 0 ? 'R3F рисует сам' : 'R3F не рисует'}
        </span>
      </div>

      <div className="rf-fl-controls">
        <div className="mp-tabs" role="group" aria-label="Время">
          <button className="btn btn-ghost" onClick={() => steps(1)}>
            ▶ слот монитора
          </button>
          <button className="btn btn-ghost" onClick={() => steps(10)}>
            ▶▶ 10 слотов
          </button>
          <button className={`btn btn-ghost ${playing ? 'active' : ''}`} aria-pressed={playing} onClick={() => setPlaying(!playing)}>
            {playing ? '⏸ пауза' : '⏵ играть (в 20 раз медленнее)'}
          </button>
          {never && (
            <>
              <button className="btn btn-ghost" onClick={() => act((p, c) => advance(p, c, 1 / 60))}>
                advance(+1/60)
              </button>
              <button className="btn btn-ghost" onClick={() => act((p, c) => advance(p, c, 0.5))}>
                advance(+0,5)
              </button>
            </>
          )}
        </div>
        <div className="mp-tabs" role="group" aria-label="События">
          <button className="btn btn-ghost" onClick={() => act((p, c) => invalidate(p, c, 'OrbitControls: событие change'))}>
            invalidate()
          </button>
          <button className="btn btn-ghost" onClick={() => act((p, c) => invalidate(p, c, 'Пропс color изменился: applyProps'))}>
            пропс изменился
          </button>
          <button className="btn btn-ghost" onClick={() => act((p, c) => mutateOnly(p, c))}>
            мутация без invalidate
          </button>
          <button className="btn btn-ghost" onClick={() => act((p, c) => startAnimation(p, c, 100))}>
            анимация 0,1 с
          </button>
          <button className="btn btn-ghost" onClick={() => act((p, c) => hide(p, c, 2000))}>
            скрыть вкладку на 2 с
          </button>
          <button className="btn btn-ghost" onClick={() => setS(mount(cfg))}>
            ⟲ заново
          </button>
        </div>
      </div>

      <div className="rf-fl-stats">
        слотов монитора: <b>{st.slots}</b> · кадров R3F: <b>{st.frames}</b> · нарисовано: <b>{st.rendered}</b> · простоев: <b>{st.idle}</b> · куб x ={' '}
        <b>{fmt(s.cubeX)}</b>
        {cfg.camera !== 'off' && (
          <>
            {' '}
            · камера x = <b>{fmt(s.cameraX)}</b>
          </>
        )}{' '}
        · rAF {s.running ? 'запрошен' : 'не запрошен'} · frames = {s.frames}
      </div>
      {s.message && <div className="rf-fl-msg">{s.message}</div>}

      <ol className="rf-fl-strip" ref={strip} aria-label="Лента слотов монитора">
        {shown.length === 0 && <li className="rf-fl-empty">Нажмите «▶ слот монитора»: каждый слот — одно обновление экрана (1/60 с).</li>}
        {shown.map((t) => (
          <TickCard key={t.n} tick={t} hz={cfg.hz} />
        ))}
      </ol>

      <p className="viz-note">
        Слот — одно обновление экрана монитора 60 Гц. Кадр R3F бывает только в слоте, где запрошен <code>requestAnimationFrame</code>. В{' '}
        <code>"demand"</code> после кадра без нового <code>invalidate()</code> цикл засыпает; часы R3F при этом идут, поэтому первая{' '}
        <code>delta</code> после простоя равна всему простою (красным — больше 0,1 с).
      </p>
    </figure>
  );
}
