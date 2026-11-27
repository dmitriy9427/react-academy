import { useEffect, useMemo, useRef, useState } from 'react';
import { presenceAt, stateAt, type PresenceEvent, type PresenceMode, type PresencePhase } from './presence';

// AnimatePresence: слева — состояние React, справа — DOM, внизу — шкала времени по ключам.
// Модель presence.ts сверена с настоящим Motion 14.10.1 (presence.test.ts).
const D = 0.8; // длительность входа и выхода, с
const WINDOW = 6; // ширина шкалы времени, с
const ROW = 34;
const SLIDES = 4;

type Scene = 'list' | 'slider';

const PHASE_NAME: Record<PresencePhase, string> = {
  queued: 'в состоянии, ещё не в DOM',
  enter: 'входит',
  present: 'на месте',
  exit: 'exit: удалён из состояния, ещё в DOM',
  held: 'exit доиграл, ждёт остальных',
};

const BADGE: Record<PresencePhase, string> = {
  queued: 'ждёт',
  enter: 'вход',
  present: 'opacity',
  exit: 'exit',
  held: 'ждёт остальных',
};

const MODE_NOTE: Record<PresenceMode, string> = {
  sync:
    'sync (по умолчанию): новые входят сразу, уходящий остаётся на своём месте, пока не доиграет exit. Уходящие удаляются из DOM все вместе — когда закончит последний (красные полосы на шкале).',
  wait:
    'wait: пока кто-то уходит, AnimatePresence рисует только уходящих. Новый ребёнок уже в состоянии, но в DOM его нет (серая полоса) — он войдёт после удаления. Промежуточные значения при быстрых нажатиях пропускаются.',
  popLayout:
    'popLayout: по времени как sync, но уходящий вынут из потока (position: absolute на старом месте) — соседи сразу занимают его место. Родителю нужен position: relative, а ребёнку — ref (forwardRef) или motion-элемент снаружи.',
};

const initialKeys = (scene: Scene) => (scene === 'list' ? ['1', '2', '3'] : ['1']);
const label = (scene: Scene, key: string) => (scene === 'list' ? `Уведомление ${key}` : `Слайд ${key}`);

export function PresenceViz() {
  const [scene, setScene] = useState<Scene>('list');
  const [mode, setMode] = useState<PresenceMode>('sync');
  const [slow, setSlow] = useState(false);
  const [events, setEvents] = useState<PresenceEvent[]>([{ t: 0, keys: initialKeys('list') }]);
  const [now, setNow] = useState(0);
  const clock = useRef(0);
  const nextId = useRef(4);
  const raf = useRef(0);
  const last = useRef(0);
  const until = useRef(0);
  const speed = useRef(1);
  speed.current = slow ? 0.25 : 1;

  useEffect(() => {
    wake(); // часы идут с первого кадра — шкала сразу заполняется
    return () => {
      cancelAnimationFrame(raf.current);
      raf.current = 0; // строгий режим монтирует дважды: второй wake должен запустить цикл заново
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Часы идут, пока на шкале что-то меняется; потом замирают (картинка та же).
  const wake = () => {
    until.current = clock.current + WINDOW + D;
    if (raf.current) return;
    last.current = performance.now();
    const loop = (ts: number) => {
      clock.current += (Math.max(0, ts - last.current) / 1000) * speed.current;
      last.current = ts;
      setNow(clock.current);
      raf.current = clock.current < until.current ? requestAnimationFrame(loop) : 0;
    };
    raf.current = requestAnimationFrame(loop);
  };

  const push = (keys: string[]) => {
    setEvents((ev) => [...ev, { t: clock.current, keys }]);
    wake();
  };
  const reset = (nextScene: Scene) => {
    nextId.current = 4;
    setEvents([{ t: clock.current, keys: initialKeys(nextScene) }]);
    setNow(clock.current);
  };

  const opts = { mode, duration: D, initial: false };
  const state = stateAt(events, now);
  const dom = presenceAt(events, opts, now);
  const inDom = dom.filter((i) => i.phase !== 'queued');
  const rows = Math.max(1, ...inDom.map((i) => i.slot + 1));
  const ghosts = inDom.filter((i) => i.phase === 'exit' || i.phase === 'held').length;

  // Шкала: выборка модели по окну времени, слитая в отрезки по фазам.
  const lanes = useMemo(() => {
    const from = now - WINDOW;
    const step = WINDOW / 150;
    const keys: string[] = [];
    const runs = new Map<string, { a: number; b: number; phase: PresencePhase }[]>();
    for (let i = 0; i <= 150; i++) {
      const t = from + i * step;
      for (const item of presenceAt(events, opts, t)) {
        if (!runs.has(item.key)) {
          runs.set(item.key, []);
          keys.push(item.key);
        }
        const list = runs.get(item.key)!;
        const tail = list[list.length - 1];
        if (tail && tail.phase === item.phase && Math.abs(tail.b - t) < step * 1.5) tail.b = t + step;
        else list.push({ a: t, b: t + step, phase: item.phase });
      }
    }
    return keys.slice(-6).map((k) => ({ key: k, runs: runs.get(k)! }));
  }, [events, now, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const slide = Number(state[0] ?? 1);
  const go = (d: number) => push([String(((slide - 1 + d + SLIDES) % SLIDES) + 1)]);

  const W = 620;
  const LX = 44;
  const LH = 14;
  const H = 18 + Math.max(1, lanes.length) * (LH + 4);
  const sx = (t: number) => LX + ((t - (now - WINDOW)) / WINDOW) * (W - LX - 4);

  return (
    <figure className="viz pv">
      <figcaption className="viz-title">
        <code>AnimatePresence</code>: что в состоянии и что в DOM
      </figcaption>
      <div className="fv-top">
        <div className="fv-tabs" role="group" aria-label="Пример">
          {(['list', 'slider'] as const).map((s) => (
            <button
              key={s}
              className={`btn btn-ghost ${scene === s ? 'active' : ''}`}
              onClick={() => {
                setScene(s);
                reset(s);
              }}
            >
              {s === 'list' ? 'Список уведомлений' : 'Слайдер'}
            </button>
          ))}
        </div>
        <div className="fv-tabs" role="group" aria-label="Режим mode">
          {(['sync', 'wait', 'popLayout'] as const).map((m) => (
            <button
              key={m}
              className={`btn btn-ghost ${mode === m ? 'active' : ''}`}
              onClick={() => {
                setMode(m);
                reset(scene);
              }}
            >
              {m}
            </button>
          ))}
        </div>
        <label className="fv-check">
          <input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> замедлить в 4 раза
        </label>
      </div>

      <code className="pv-code">
        {'<AnimatePresence'}
        {mode !== 'sync' ? ` mode="${mode}"` : ''}
        {' initial={false}>'} … exit {`{{ opacity: 0 }}`}, {D} с
      </code>

      <div className="pv-cols">
        <div className="pv-col">
          <div className="pv-head">В состоянии React</div>
          <div className="pv-state">
            {state.map((k) => {
              const queued = dom.some((i) => i.key === k && i.phase === 'queued');
              return (
                <div key={k} className={`pv-skey ${queued ? 'pv-queued' : ''}`}>
                  <span>{label(scene, k)}</span>
                  {queued && <small>ещё не в DOM</small>}
                  {scene === 'list' && (
                    <button
                      className="pv-x"
                      aria-label={`Удалить ${label(scene, k)}`}
                      onClick={() => push(state.filter((x) => x !== k))}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
            {state.length === 0 && <div className="pv-empty">пусто</div>}
          </div>
          <div className="pv-actions">
            {scene === 'list' ? (
              <button className="btn btn-primary" onClick={() => push([...state, String(nextId.current++)])}>
                + уведомление
              </button>
            ) : (
              <>
                <button className="btn btn-primary" onClick={() => go(-1)}>
                  ‹ назад
                </button>
                <button className="btn btn-primary" onClick={() => go(1)}>
                  вперёд ›
                </button>
              </>
            )}
          </div>
        </div>
        <div className="pv-col">
          <div className="pv-head">
            В DOM {ghosts > 0 && <span className="pv-ghosts">лишних: {ghosts}</span>}
          </div>
          <div className="pv-stage" style={{ height: rows * ROW + 6 }}>
            {inDom.map((i) => (
              <div
                key={i.key}
                className={`pv-node pv-${i.phase} ${i.popped ? 'pv-popped' : ''}`}
                style={{ top: 3 + i.slot * ROW }}
                title={PHASE_NAME[i.phase]}
              >
                <div className="pv-fill" style={{ opacity: i.opacity }} />
                <span className="pv-label">{label(scene, i.key)}</span>
                <span className="pv-badge">
                  {i.popped ? 'absolute · ' : ''}
                  {i.phase === 'present' ? `opacity ${i.opacity.toFixed(2)}` : `${BADGE[i.phase]} · ${i.opacity.toFixed(2)}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="pv-svg" role="img" aria-label="Шкала времени: фазы каждого ключа">
        {lanes.map((lane, li) => {
          const y = 4 + li * (LH + 4);
          return (
            <g key={lane.key}>
              <text x={LX - 6} y={y + LH - 4} textAnchor="end" className="sv-tick">
                {scene === 'list' ? `#${lane.key}` : `сл. ${lane.key}`}
              </text>
              {lane.runs.map((r, ri) => (
                <rect
                  key={ri}
                  x={Math.max(LX, sx(r.a))}
                  width={Math.max(0.5, sx(Math.min(r.b, now)) - Math.max(LX, sx(r.a)))}
                  y={y}
                  height={LH}
                  rx={3}
                  className={`pv-run pv-r-${r.phase}`}
                />
              ))}
            </g>
          );
        })}
        {events
          .filter((e) => e.t > now - WINDOW && e.t > events[0].t)
          .map((e, i) => (
            <line key={i} x1={sx(e.t)} x2={sx(e.t)} y1={0} y2={H - 14} className="pv-event" />
          ))}
        <line x1={sx(now)} x2={sx(now)} y1={0} y2={H - 14} className="sv-now" />
        <text x={W - 4} y={H - 2} textAnchor="end" className="sv-tick">
          сейчас
        </text>
        <text x={LX} y={H - 2} className="sv-tick">
          −{WINDOW} с
        </text>
      </svg>
      <div className="pv-legend">
        {(['enter', 'present', 'exit', 'held', 'queued'] as const).map((p) => (
          <span key={p}>
            <i className={`pv-sw pv-r-${p}`} /> {PHASE_NAME[p]}
          </span>
        ))}
        <span>
          <i className="pv-sw pv-sw-event" /> setState
        </span>
      </div>
      <div className="viz-note">
        {MODE_NOTE[mode]}
        {mode === 'wait' && scene === 'list' && (
          <>
            {' '}
            <b>Со списком wait ломается:</b> пока уходит один, остальные дети тоже пропадают из DOM и входят заново —
            Motion пишет об этом предупреждение в консоль.
          </>
        )}
      </div>
    </figure>
  );
}
