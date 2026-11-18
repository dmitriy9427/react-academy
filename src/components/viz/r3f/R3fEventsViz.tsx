import { useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from 'react';
import {
  CAMERA_Z,
  CANVAS,
  callText,
  click,
  DEFAULT_CONFIG,
  down,
  EMPTY,
  handlersOf,
  hitBox,
  intersections,
  leave,
  move,
  OBJECTS,
  pointAt,
  pyFromSlope,
  rawHits,
  TAN_HALF_FOV,
  type Call,
  type ClickMode,
  type Config,
  type EventsState,
  type Id,
} from './r3fevents';

// Урок 41/03: события R3F на виде сбоку. Слева камера, луч через точку холста под мышью, коробки сцены; справа —
// список пересечений после всплытия (e.eventObject / e.object / distance) и журнал вызванных обработчиков.
// Модель — r3fevents.ts (сверена с настоящим R3F 9 в r3fevents.test.ts).

// Вид сбоку: по горизонтали — глубина от камеры (5 − z), по вертикали — y. Масштабы разные: так сцена влезает в ширину.
const SX = 64;
const SY = 34;
const LEFT = 26;
const W = 540;
const H = 290;
const MID = H / 2;
const DEPTH_MAX = (W - LEFT - 6) / SX;
const SCREEN_D = 0.55; // где рисуем «холст» (ближняя плоскость условно)

const sx = (z: number) => LEFT + (CAMERA_Z - z) * SX;
const sy = (y: number) => MID - y * SY;

const COLORS: Record<Id, string> = {
  glass: 'var(--info)',
  panel: 'var(--text-2)',
  button: 'var(--accent)',
  frame: 'var(--warn)',
  wall: 'var(--ok)',
};

interface LogEntry {
  n: number;
  title: string;
  calls: Call[];
}

/** Пиксель холста с точностью 0,1 — один и тот же для луча на рисунке, наведения и щелчка. */
const snap = (y: number) => Math.round(Math.min(CANVAS.height, Math.max(0, y)) * 10) / 10;

function fmt(n: number, d = 2) {
  return n.toFixed(d).replace('.', ',');
}

function jsx(cfg: Config) {
  const h = (id: Id) => handlersOf(cfg, id);
  const click = (m?: 'pass' | 'stop') => (m === 'stop' ? ' onClick={(e) => { …; e.stopPropagation() }}' : m === 'pass' ? ' onClick={…}' : '');
  const lines = [
    `<Canvas${cfg.canvasMissed ? ' onPointerMissed={…}' : ''}>`,
    `  <mesh name="glass"${click(h('glass').onClick)} />`,
    `  <group name="panel"${click(h('panel').onClick)}${cfg.panelHover ? ' onPointerOver={…} onPointerOut={…}' : ''}>`,
    `    <mesh name="button"${click(h('button').onClick)} onPointerOver={…} onPointerOut={…} onPointerMissed={…} />`,
    `    <mesh name="frame" />`,
    `  </group>`,
    `  <mesh name="wall"${click(h('wall').onClick)} />`,
    `</Canvas>`,
  ];
  return lines.join('\n');
}

export function R3fEventsViz({ title }: { title?: string }) {
  const [cfg, setCfg] = useState<Config>(DEFAULT_CONFIG);
  const [py, setPy] = useState(62); // пиксель холста по y (x всегда в центре)
  const [inside, setInside] = useState(true);
  const [s, setS] = useState<EventsState>(EMPTY);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [last, setLast] = useState<{ py: number; reached: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const counter = useRef(0);
  const sRef = useRef(s);
  sRef.current = s;

  const push = (title: string, calls: Call[]) => {
    counter.current++;
    const n = counter.current;
    setLog((l) => [...l.slice(-11), { n, title, calls }]);
  };

  const reconfigure = (patch: Partial<Config>) => {
    setCfg({ ...cfg, ...patch });
    setS(EMPTY);
    setLast(null);
    setLog([]);
  };

  const moveTo = (y: number) => {
    const ny = snap(y);
    const m = move(cfg, sRef.current, ny);
    sRef.current = m.state;
    setS(m.state);
    setPy(ny);
    setInside(true);
    setLast(null);
    if (m.calls.length) push(`pointermove y = ${fmt(ny, 0)}`, m.calls);
  };

  const leaveCanvas = () => {
    const l = leave(cfg, sRef.current);
    sRef.current = l.state;
    setS(l.state);
    setInside(false);
    if (l.calls.length) push('pointerleave (ушли с холста)', l.calls);
  };

  const clickAt = (y0: number, y1: number) => {
    const d = down(cfg, sRef.current, y0);
    const c = click(cfg, d, y1);
    sRef.current = c.state;
    setS(c.state);
    setLast({ py: y1, reached: c.reached });
    push(y0 === y1 ? `click y = ${fmt(y1, 0)}` : `pointerdown y = ${fmt(y0, 0)} → click y = ${fmt(y1, 0)} (e.delta = ${c.delta})`, c.calls.length ? c.calls : []);
  };

  // мышь над SVG → наклон луча из камеры → пиксель холста
  const fromMouse = (e: RPointerEvent<SVGSVGElement>) => {
    const el = svg.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    const y = ((e.clientY - r.top) / r.height) * H;
    const depth = (x - LEFT) / SX;
    if (depth < 0.2) return null;
    const k = (MID - y) / SY / depth;
    const p = pyFromSlope(k);
    return p < 0 || p > CANVAS.height ? null : p;
  };

  const downY = useRef<number | null>(null);
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const p = fromMouse(e);
    if (p === null) {
      if (inside) leaveCanvas();
      return;
    }
    if (Math.abs(p - py) >= 0.5 || !inside) moveTo(p);
  };
  const onDown = (e: RPointerEvent<SVGSVGElement>) => {
    const p = fromMouse(e);
    downY.current = p;
  };
  const onUp = (e: RPointerEvent<SVGSVGElement>) => {
    const p = fromMouse(e);
    if (p !== null && downY.current !== null) {
      const y1 = snap(p);
      if (y1 !== py) moveTo(y1); // отпустили не там, где был луч: сначала pointermove, как в браузере
      clickAt(snap(downY.current), y1);
    }
    downY.current = null;
  };

  // ─── картинка ───
  const list = intersections(cfg, py);
  const raw = rawHits(cfg, py).hits;
  const slope = (-(py / CANVAS.height) * 2 + 1) * TAN_HALF_FOV; // y / глубина вдоль луча
  const rayEnd = { x: LEFT + DEPTH_MAX * SX, y: MID - slope * DEPTH_MAX * SY };
  const interactive = new Set(list.map((i) => i.eventObject));
  const hovered = new Set(s.hovered.map((h) => h.eventObject));
  const clicked = last && Math.abs(last.py - py) < 0.01;
  const buttonBox = OBJECTS.find((o) => o.id === 'button')!.box!;
  const frameBox = OBJECTS.find((o) => o.id === 'frame')!.box!;

  const seg = <T extends string>(label: string, values: [T, string][], current: T, set: (v: T) => void) => (
    <div className="mp-tabs" role="group" aria-label={label}>
      <span className="rf-fl-label">{label}</span>
      {values.map(([v, text]) => (
        <button key={v} className={`btn btn-ghost ${current === v ? 'active' : ''}`} aria-pressed={current === v} onClick={() => current !== v && set(v)}>
          {text}
        </button>
      ))}
    </div>
  );
  const check = (label: ReactNode, key: keyof Config) => (
    <label className="rf-js-check">
      <input type="checkbox" checked={!!cfg[key]} onChange={() => reconfigure({ [key]: !cfg[key] } as Partial<Config>)} /> {label}
    </label>
  );

  return (
    <figure className="viz rf-ev">
      <figcaption className="viz-title">{title ?? 'События R3F: луч, пересечения, всплытие, stopPropagation'}</figcaption>

      <div className="rf-fl-controls">
        {seg<ClickMode>(
          'стекло',
          [
            ['off', 'без обработчиков'],
            ['pass', 'onClick'],
            ['stop', 'onClick + stop'],
          ],
          cfg.glass,
          (glass) => reconfigure({ glass }),
        )}
        {seg<'pass' | 'stop'>(
          'кнопка',
          [
            ['pass', 'onClick'],
            ['stop', 'onClick + stop'],
          ],
          cfg.button,
          (button) => reconfigure({ button }),
        )}
      </div>
      <div className="rf-fl-controls">
        {check(<>панель: <code>onClick</code></>, 'panelClick')}
        {check(<>панель: <code>onPointerOver/Out</code></>, 'panelHover')}
        {check(<>стена: <code>onClick</code></>, 'wallClick')}
        {check(<><code>{'<Canvas onPointerMissed>'}</code></>, 'canvasMissed')}
      </div>

      <div className="rf-ev-cols">
        <div className="rf-ev-pic">
          <svg
            ref={svg}
            viewBox={`0 0 ${W} ${H}`}
            className="rf-ev-svg"
            role="img"
            aria-label="Вид сбоку: камера, луч и объекты сцены. Наведите мышь, чтобы повернуть луч, щёлкните — событие click."
            onPointerMove={onMove}
            onPointerDown={onDown}
            onPointerUp={onUp}
            onPointerLeave={() => inside && leaveCanvas()}
          >
            {/* пирамида видимости */}
            <line x1={LEFT} y1={MID} x2={W} y2={MID - TAN_HALF_FOV * DEPTH_MAX * SY} className="rf-ev-frustum" />
            <line x1={LEFT} y1={MID} x2={W} y2={MID + TAN_HALF_FOV * DEPTH_MAX * SY} className="rf-ev-frustum" />
            {/* холст */}
            <line
              x1={LEFT + SCREEN_D * SX}
              x2={LEFT + SCREEN_D * SX}
              y1={MID - TAN_HALF_FOV * SCREEN_D * SY}
              y2={MID + TAN_HALF_FOV * SCREEN_D * SY}
              className="rf-ev-screen"
            />
            <text x={LEFT + SCREEN_D * SX + 4} y={MID + TAN_HALF_FOV * SCREEN_D * SY + 12} className="rf-ev-small">
              холст
            </text>

            {/* группа-панель пунктиром */}
            <rect
              x={sx(buttonBox.z1) - 5}
              y={sy(frameBox.y1) - 5}
              width={sx(frameBox.z0) - sx(buttonBox.z1) + 10}
              height={sy(frameBox.y0) - sy(frameBox.y1) + 10}
              className={`rf-ev-group ${hovered.has('panel') ? 'hover' : ''} ${interactive.has('panel') ? 'hit' : ''}`}
            />
            <text x={sx(buttonBox.z1) - 5} y={sy(frameBox.y1) - 9} className="rf-ev-small">
              panel (group){handlersOf(cfg, 'panel').onClick || cfg.panelHover ? '' : ' — без обработчиков'}
            </text>

            {OBJECTS.filter((o) => o.box).map((o) => {
              const b = o.box!;
              const handled = Object.keys(handlersOf(cfg, o.id)).length > 0;
              return (
                <g key={o.id}>
                  <rect
                    x={sx(b.z1)}
                    y={sy(b.y1)}
                    width={(b.z1 - b.z0) * SX}
                    height={(b.y1 - b.y0) * SY}
                    style={{ ['--c' as string]: COLORS[o.id] }}
                    className={`rf-ev-box ${handled ? '' : 'nohandlers'} ${hovered.has(o.id) ? 'hover' : ''}`}
                  />
                  <text x={sx(b.z0) + 4} y={sy(b.y1) + 10} className="rf-ev-name">
                    {o.id}
                  </text>
                </g>
              );
            })}

            {/* луч */}
            {inside && (
              <>
                <line x1={LEFT} y1={MID} x2={rayEnd.x} y2={rayEnd.y} className="rf-ev-ray" />
                <circle cx={LEFT + SCREEN_D * SX} cy={MID - slope * SCREEN_D * SY} r={3.5} className="rf-ev-pointer" />
                {/* все попадания: и те, что не участвуют (объекты без обработчиков не проверяются вовсе) */}
                {raw.map((h, i) => {
                  const p = pointAt(py, h.distance);
                  return (
                    <g key={h.object}>
                      <circle cx={sx(p.z)} cy={sy(p.y)} r={6} className="rf-ev-hit" />
                      <text x={sx(p.z)} y={sy(p.y) + 3.5} className="rf-ev-hitn">
                        {i + 1}
                      </text>
                    </g>
                  );
                })}
                {/* где луч прошёл сквозь объект без обработчиков */}
                {OBJECTS.filter((o) => o.box && !raw.some((h) => h.object === o.id)).map((o) => {
                  const t = hitBox(py, o.box!);
                  if (t === null) return null;
                  const p = pointAt(py, t);
                  return <circle key={o.id} cx={sx(p.z)} cy={sy(p.y)} r={4} className="rf-ev-pass" />;
                })}
              </>
            )}

            {/* камера */}
            <polygon points={`${LEFT - 14},${MID - 8} ${LEFT},${MID - 3} ${LEFT},${MID + 3} ${LEFT - 14},${MID + 8}`} className="rf-ev-cam" />
            <text x={4} y={MID + 22} className="rf-ev-small">
              камера z = 5
            </text>
          </svg>
          <div className="rf-fl-controls rf-ev-keys">
            <div className="mp-tabs" role="group" aria-label="Указатель">
              <button className="btn btn-ghost" onClick={() => moveTo(py - 4)}>
                ↑ луч выше
              </button>
              <button className="btn btn-ghost" onClick={() => moveTo(py + 4)}>
                ↓ луч ниже
              </button>
              <button className="btn btn-ghost" onClick={() => clickAt(py, py)}>
                click здесь
              </button>
              <button className="btn btn-ghost" onClick={() => clickAt(py, Math.min(CANVAS.height, py + 10))}>
                нажать здесь, отпустить на 10 px ниже
              </button>
              <button className="btn btn-ghost" onClick={leaveCanvas}>
                уйти с холста
              </button>
            </div>
          </div>
          <div className="rf-fl-stats">
            указатель: <b>y = {fmt(py, 0)}</b> из {CANVAS.height} px → <code>pointer.y = {fmt(-(py / CANVAS.height) * 2 + 1, 3)}</code> · internal.hovered:{' '}
            <b>{s.hovered.length ? s.hovered.map((h) => `${h.eventObject} (object: ${h.object})`).join(', ') : 'пусто'}</b>
          </div>
        </div>

        <div className="rf-ev-side">
          <div className="rf-js-col">
            <div className="rf-js-h">intersections для click (после сортировки и всплытия)</div>
            {list.length === 0 ? (
              <div className="rf-js-note">Луч не задел ни одного объекта с обработчиками → при щелчке onPointerMissed.</div>
            ) : (
              <table className="rf-ev-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>eventObject</th>
                    <th>object</th>
                    <th>distance</th>
                    <th>onClick</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((it, i) => {
                    const hs = handlersOf(cfg, it.eventObject);
                    const skipped = clicked && last && i >= last.reached;
                    const status = !hs.onClick ? '—' : skipped ? 'пропущен' : hs.onClick === 'stop' ? 'stop' : 'вызов';
                    return (
                      <tr key={i} className={skipped ? 'skipped' : ''}>
                        <td>{raw.findIndex((h) => h.object === it.object) + 1}</td>
                        <td>
                          <span className="rf-ev-dot" style={{ background: COLORS[it.eventObject] }} /> {it.eventObject}
                        </td>
                        <td>{it.object}</td>
                        <td>{fmt(it.distance, 3)}</td>
                        <td className={`st-${status === 'stop' ? 'stop' : status === 'пропущен' ? 'skip' : 'ok'}`}>{status}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <div className="rf-js-col">
            <div className="rf-js-h">Вызванные обработчики (последние события)</div>
            {log.length === 0 && <div className="rf-js-note">Поводите мышью по рисунку и щёлкните.</div>}
            <ol className="rf-ev-log">
              {log.map((e) => (
                <li key={e.n}>
                  <div className="rf-ev-ev">{e.title}</div>
                  {e.calls.length === 0 ? (
                    <div className="rf-js-note">ни одного обработчика</div>
                  ) : (
                    e.calls.map((c, i) => (
                      <div key={i} className={`rf-ev-call k-${c.kind}`}>
                        <code>{callText(c)}</code>
                        {c.distance !== undefined && <span className="rf-js-note"> {fmt(c.distance, 3)}</span>}
                      </div>
                    ))
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>

      <details className="rf-ev-jsx">
        <summary>JSX этой сцены</summary>
        <pre className="rf-js-code">{jsx(cfg)}</pre>
      </details>

      <p className="viz-note">
        Числа в кружках — порядок попаданий луча по расстоянию. Серые кружки — луч прошёл сквозь объект, но R3F его не проверял: у объекта и
        его предков нет обработчиков. Каждое попадание всплывает по родителям, поэтому <code>panel</code> получает <code>onClick</code> столько
        раз, сколько её детей под лучом. <code>stopPropagation</code> обрывает и всплытие, и объекты дальше по лучу.
      </p>
    </figure>
  );
}
