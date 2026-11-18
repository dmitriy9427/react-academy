// Модель событий R3F 9 (`createEvents` в node_modules/@react-three/fiber/dist/events-*.esm.js) для R3fEventsViz (урок 41/03).
// Сцена — вид сбоку (ось y вверх, ось z к камере), все объекты — коробки шириной 4 по x, указатель всегда в центре
// холста по x, поэтому трёхмерный raycasting сводится к пересечению луча с прямоугольниками в плоскости y–z.
// Сверено с настоящим R3F в r3fevents.test.ts (случайные сценарии: наведение, щелчки, уход с холста).

export const CANVAS = { width: 300, height: 150 } as const;
export const CAMERA_Z = 5;
export const TAN_HALF_FOV = Math.tan((37.5 * Math.PI) / 180); // fov 75 по умолчанию

export type Id = 'glass' | 'panel' | 'button' | 'frame' | 'wall';

export interface Box {
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

export interface SceneObject {
  id: Id;
  label: string;
  parent: Id | null;
  box?: Box; // у группы геометрии нет
}

// Порядок — порядок в JSX: так R3F кладёт объекты в internal.interaction.
export const OBJECTS: SceneObject[] = [
  { id: 'glass', label: 'стекло', parent: null, box: { y0: -1.2, y1: 1.2, z0: 2.0, z1: 2.1 } },
  { id: 'panel', label: 'панель (group)', parent: null },
  { id: 'button', label: 'кнопка', parent: 'panel', box: { y0: 0.2, y1: 1.0, z0: 0, z1: 0.4 } },
  { id: 'frame', label: 'рамка', parent: 'panel', box: { y0: -1.5, y1: 1.5, z0: -0.3, z1: 0 } },
  { id: 'wall', label: 'стена', parent: null, box: { y0: -3.5, y1: 3.5, z0: -2.2, z1: -2.0 } },
];

const byId = Object.fromEntries(OBJECTS.map((o) => [o.id, o])) as Record<Id, SceneObject>;

export type ClickMode = 'off' | 'pass' | 'stop';

export interface Config {
  /** Стекло перед панелью: без обработчиков, onClick, onClick + stopPropagation. */
  glass: ClickMode;
  /** onClick кнопки: без остановки или с e.stopPropagation(). У кнопки всегда есть onPointerOver/Out и onPointerMissed. */
  button: 'pass' | 'stop';
  /** onClick на группе-панели. */
  panelClick: boolean;
  /** onPointerOver/Out на группе-панели. */
  panelHover: boolean;
  /** onClick на стене. */
  wallClick: boolean;
  /** onPointerMissed на <Canvas>. */
  canvasMissed: boolean;
}

export const DEFAULT_CONFIG: Config = {
  glass: 'off',
  button: 'pass',
  panelClick: true,
  panelHover: true,
  wallClick: true,
  canvasMissed: true,
};

interface Handlers {
  onClick?: 'pass' | 'stop';
  onPointerOver?: true;
  onPointerOut?: true;
  onPointerMissed?: true;
}

export function handlersOf(cfg: Config, id: Id): Handlers {
  switch (id) {
    case 'glass':
      return cfg.glass === 'off' ? {} : { onClick: cfg.glass };
    case 'button':
      return { onClick: cfg.button, onPointerOver: true, onPointerOut: true, onPointerMissed: true };
    case 'panel':
      return { ...(cfg.panelClick ? { onClick: 'pass' as const } : {}), ...(cfg.panelHover ? { onPointerOver: true as const, onPointerOut: true as const } : {}) };
    case 'frame':
      return {};
    case 'wall':
      return cfg.wallClick ? { onClick: 'pass' } : {};
  }
}

const eventCount = (cfg: Config, id: Id) => Object.keys(handlersOf(cfg, id)).length;
const hasHover = (cfg: Config, id: Id) => {
  const h = handlersOf(cfg, id);
  return !!(h.onPointerOver || h.onPointerOut);
};

/** internal.interaction: объекты с обработчиками, в порядке регистрации. */
export function interaction(cfg: Config): Id[] {
  return OBJECTS.filter((o) => eventCount(cfg, o.id) > 0).map((o) => o.id);
}

// ─── Луч ─────────────────────────────────────────────────────────────────────

/** Пиксель холста по y → pointer.y в NDC (как compute в createPointerEvents). */
export function ndcY(py: number) {
  return -(py / CANVAS.height) * 2 + 1;
}

/** Направление луча в плоскости y–z (нормированное): камера в (0, 5) смотрит вдоль −z. */
export function rayDir(py: number) {
  const k = ndcY(py) * TAN_HALF_FOV;
  const n = Math.hypot(k, 1);
  return { y: k / n, z: -1 / n };
}

/** Обратно: угол луча → пиксель холста (для мыши в SVG). */
export function pyFromSlope(k: number) {
  return ((1 - k / TAN_HALF_FOV) / 2) * CANVAS.height;
}

/** Расстояние от камеры до точки входа луча в коробку (передняя грань), или null. */
export function hitBox(py: number, b: Box): number | null {
  const d = rayDir(py);
  let tmin = 0;
  let tmax = Infinity;
  // плита по z: начало луча z = 5
  {
    const t0 = (b.z1 - CAMERA_Z) / d.z;
    const t1 = (b.z0 - CAMERA_Z) / d.z;
    tmin = Math.max(tmin, Math.min(t0, t1));
    tmax = Math.min(tmax, Math.max(t0, t1));
  }
  // плита по y: начало луча y = 0
  if (Math.abs(d.y) < 1e-12) {
    if (b.y0 > 0 || b.y1 < 0) return null;
  } else {
    const t0 = b.y0 / d.y;
    const t1 = b.y1 / d.y;
    tmin = Math.max(tmin, Math.min(t0, t1));
    tmax = Math.min(tmax, Math.max(t0, t1));
  }
  return tmin <= tmax ? tmin : null;
}

export function pointAt(py: number, t: number) {
  const d = rayDir(py);
  return { y: d.y * t, z: CAMERA_Z + d.z * t };
}

// ─── Пересечения (intersect) ─────────────────────────────────────────────────

export interface Hit {
  object: Id;
  distance: number;
}

export interface Intersection extends Hit {
  eventObject: Id;
}

function descendants(id: Id): Id[] {
  const out: Id[] = [id];
  for (const o of OBJECTS) if (o.parent === id) out.push(...descendants(o.id));
  return out;
}

/**
 * Шаг 1–3 intersect: raycaster по каждому объекту из interaction (рекурсивно, с детьми), сортировка по расстоянию,
 * дубликаты по объекту (eventObject ещё нет — ключ uuid объекта) выкидываются.
 * moveOnly — фильтр pointermove: только объекты с onPointerOver/Out/Enter/Leave/Move.
 */
export function rawHits(cfg: Config, py: number, moveOnly = false): { all: Hit[]; hits: Hit[] } {
  const objs = interaction(cfg).filter((id) => !moveOnly || hasHover(cfg, id));
  const all: Hit[] = [];
  for (const id of objs) {
    for (const d of descendants(id)) {
      const b = byId[d].box;
      if (!b) continue;
      const t = hitBox(py, b);
      if (t !== null) all.push({ object: d, distance: t });
    }
  }
  const sorted = all.map((h, i) => ({ h, i })).sort((a, b) => a.h.distance - b.h.distance || a.i - b.i);
  const seen = new Set<Id>();
  const hits: Hit[] = [];
  for (const { h } of sorted) {
    if (seen.has(h.object)) continue;
    seen.add(h.object);
    hits.push(h);
  }
  return { all: sorted.map((x) => x.h), hits };
}

/** Шаг 4: всплытие — каждое попадание поднимается по родителям, в список идёт каждый предок с обработчиками. */
export function intersections(cfg: Config, py: number, moveOnly = false): Intersection[] {
  const out: Intersection[] = [];
  for (const h of rawHits(cfg, py, moveOnly).hits) {
    let cur: Id | null = h.object;
    while (cur) {
      if (eventCount(cfg, cur) > 0) out.push({ ...h, eventObject: cur });
      cur = byId[cur].parent;
    }
  }
  return out;
}

// ─── Диспетчер ───────────────────────────────────────────────────────────────

export type CallKind = 'click' | 'over' | 'out' | 'missed' | 'canvasMissed';

export interface Call {
  kind: CallKind;
  /** чей обработчик (eventObject); для canvasMissed — null */
  who: Id | null;
  /** e.object — во что попал луч */
  object?: Id;
  distance?: number;
  stopped?: boolean;
}

/** Строка для сверки с R3F и для подписи: «panel.click(button)». */
export function callText(c: Call) {
  if (c.kind === 'canvasMissed') return 'Canvas.onPointerMissed';
  const name = { click: 'onClick', over: 'onPointerOver', out: 'onPointerOut', missed: 'onPointerMissed' }[c.kind];
  return `${c.who}.${name}${c.object ? `(${c.object})` : ''}${c.stopped ? ' stop' : ''}`;
}

export interface HoverRecord {
  eventObject: Id;
  object: Id;
  distance: number;
}

export interface EventsState {
  hovered: HoverRecord[]; // internal.hovered (Map в порядке вставки, ключ — eventObject)
  initialHits: Id[]; // internal.initialHits: eventObject всех пересечений при pointerdown
  initialY: number;
}

export const EMPTY: EventsState = { hovered: [], initialHits: [], initialY: 0 };

function cancelPointer(cfg: Config, s: EventsState, list: Intersection[], calls: Call[]): EventsState {
  const keep: HoverRecord[] = [];
  for (const h of s.hovered) {
    if (!list.length || !list.some((i) => i.object === h.object)) {
      if (eventCount(cfg, h.eventObject) > 0 && handlersOf(cfg, h.eventObject).onPointerOut) {
        calls.push({ kind: 'out', who: h.eventObject, object: h.object, distance: h.distance });
      }
    } else keep.push(h);
  }
  return { ...s, hovered: keep };
}

/** pointermove: снять наведение с ушедших, затем onPointerOver новым — по порядку пересечений. */
export function move(cfg: Config, s0: EventsState, py: number): { state: EventsState; calls: Call[]; list: Intersection[] } {
  const calls: Call[] = [];
  const list = intersections(cfg, py, true);
  let s = cancelPointer(cfg, s0, list, calls);
  for (const it of list) {
    if (!hasHover(cfg, it.eventObject)) continue;
    if (!s.hovered.some((h) => h.eventObject === it.eventObject)) {
      s = { ...s, hovered: [...s.hovered, { eventObject: it.eventObject, object: it.object, distance: it.distance }] };
      if (handlersOf(cfg, it.eventObject).onPointerOver) calls.push({ kind: 'over', who: it.eventObject, object: it.object, distance: it.distance });
    }
  }
  return { state: s, calls, list };
}

/** pointerleave с холста: cancelPointer([]) — всем наведённым onPointerOut. */
export function leave(cfg: Config, s: EventsState): { state: EventsState; calls: Call[] } {
  const calls: Call[] = [];
  return { state: cancelPointer(cfg, s, [], calls), calls };
}

/** pointerdown: запомнить, кого задел луч (только им потом придёт onClick), и где нажали. */
export function down(cfg: Config, s: EventsState, py: number): EventsState {
  return { ...s, initialHits: intersections(cfg, py).map((i) => i.eventObject), initialY: py };
}

export interface ClickResult {
  state: EventsState;
  calls: Call[];
  list: Intersection[];
  /** до какого пересечения дошли (индекс в list), остальные пропущены из-за stopPropagation */
  reached: number;
  delta: number;
}

/** click (после down в том же или другом месте): onClick по порядку пересечений до stopPropagation, onPointerMissed. */
export function click(cfg: Config, s0: EventsState, py: number): ClickResult {
  const calls: Call[] = [];
  const list = intersections(cfg, py);
  const delta = Math.round(Math.abs(py - s0.initialY));
  let s = s0;
  const missed = (filter: (id: Id) => boolean) => {
    for (const id of interaction(cfg)) if (filter(id) && handlersOf(cfg, id).onPointerMissed) calls.push({ kind: 'missed', who: id });
  };
  if (!list.length && delta <= 2) {
    missed(() => true);
    if (cfg.canvasMissed) calls.push({ kind: 'canvasMissed', who: null });
  }
  let reached = list.length;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    const h = handlersOf(cfg, it.eventObject);
    const initial = s.initialHits.includes(it.eventObject);
    let stopped = false;
    if (h.onClick) {
      if (initial) {
        missed((id) => !s.initialHits.includes(id));
        stopped = h.onClick === 'stop';
        calls.push({ kind: 'click', who: it.eventObject, object: it.object, distance: it.distance, stopped });
      }
    } else if (initial) {
      missed((id) => !s.initialHits.includes(id));
    }
    if (stopped) {
      // stopPropagation снимает наведение с тех, кто не «выше» по списку, — если сам обработчик наведён
      if (s.hovered.length && s.hovered.some((r) => r.eventObject === it.eventObject)) {
        s = cancelPointer(cfg, s, list.slice(0, i + 1), calls);
      }
      reached = i + 1;
      break;
    }
  }
  return { state: s, calls, list, reached, delta };
}
