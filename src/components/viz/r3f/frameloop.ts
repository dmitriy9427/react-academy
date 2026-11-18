// Модель цикла кадра R3F 9 для FrameLoopViz (урок 41/02). Повторяет `loop`, `update`, `invalidate`, `advance` и
// `internal.subscribe` из node_modules/@react-three/fiber/dist/events-*.esm.js, но время — не настенные часы, а слоты
// монитора (vsync): каждый слот либо кадр R3F, либо простой (rAF не запрошен), либо вкладка скрыта (rAF не приходит).
// Сверка с настоящим R3F — frameloop.test.ts.

export type Mode = 'always' | 'demand' | 'never';
/** Третий подписчик: нет / композер с priority 1 рисует сам / priority 1, но gl.render забыли. */
export type Third = 'off' | 'composer' | 'forgot';
/** Камера: выключена / priority −1 (до куба) / priority 0 (после куба: смонтирована позже). */
export type CameraPrio = 'off' | -1 | 0;

export interface Config {
  mode: Mode;
  camera: CameraPrio;
  third: Third;
  /** addEffect / addAfterEffect / addTail — глобальные эффекты (так шагают пружины react-spring). */
  globals: boolean;
  /** Ограничивать delta в коде куба: Math.min(delta, 0.1). */
  clamp: boolean;
  hz: number;
}

export const DEFAULT_CONFIG: Config = { mode: 'demand', camera: 0, third: 'off', globals: false, clamp: false, hz: 60 };

export interface Sub {
  id: 'cube' | 'camera' | 'third';
  priority: number;
  /** Порядок подписки (монтирования) — при равном priority раньше вызывается тот, кто подписался раньше. */
  order: number;
}

export interface Call {
  kind: 'before' | 'sub' | 'render' | 'after' | 'tail' | 'invalidate' | 'skip';
  text: string;
  note?: string;
  bad?: boolean;
}

export interface Tick {
  n: number;
  /** Время слота в мс от начала. */
  t: number;
  kind: 'frame' | 'idle' | 'hidden' | 'advance';
  /** Сколько слотов монитора свёрнуто в эту колонку (скрытая вкладка). */
  span: number;
  calls: Call[];
  /** delta, которую получили подписчики useFrame (секунды). */
  delta?: number;
  rendered: boolean;
  /** internal.frames после кадра. */
  framesAfter: number;
  /** Позиция куба и камеры после кадра. */
  cubeX: number;
  cameraX: number | null;
}

export interface LoopState {
  /** Текущее время в мс (начало следующего слота). */
  now: number;
  slot: number;
  /** rAF запрошен (переменная running в R3F). */
  running: boolean;
  /** internal.frames. */
  frames: number;
  /** Часы R3F: null — ещё не запущены (первый getDelta вернёт 0). */
  clockOld: number | null;
  elapsed: number;
  /** До какого времени (мс) идёт анимация: куб вызывает invalidate() в useFrame. */
  animUntil: number;
  cubeX: number;
  cameraX: number;
  ticks: Tick[];
  /** Сообщение о последнем действии вне кадра. */
  message: string;
}

/** Скорость куба: 1 единица в секунду. */
export const SPEED = 1;
export const CLAMP = 0.1;

export function subscribers(cfg: Config): Sub[] {
  // Порядок монтирования: <Cube/>, затем <CameraFollow/>, затем третий. В R3F подписка — в useLayoutEffect,
  // сортировка — stable sort по priority (internal.subscribe).
  const list: Sub[] = [{ id: 'cube', priority: 0, order: 0 }];
  if (cfg.camera !== 'off') list.push({ id: 'camera', priority: cfg.camera, order: 1 });
  if (cfg.third !== 'off') list.push({ id: 'third', priority: 1, order: 2 });
  return list.sort((a, b) => a.priority - b.priority);
}

/** internal.priority: сколько подписчиков с priority > 0. Пока > 0, R3F сам не рисует. */
export function manualCount(cfg: Config): number {
  return subscribers(cfg).filter((s) => s.priority > 0).length;
}

export function slotMs(cfg: Config): number {
  return 1000 / cfg.hz;
}

/** Монтирование <Canvas>: стор меняется → invalidate (в always/demand). Кадр будет в следующем слоте. */
export function mount(cfg: Config): LoopState {
  const s: LoopState = {
    now: 0,
    slot: 0,
    running: false,
    frames: 0,
    clockOld: null,
    elapsed: 0,
    animUntil: -1,
    cubeX: 0,
    cameraX: 0,
    ticks: [],
    message: '',
  };
  if (cfg.mode === 'never') {
    s.message = 'frameloop="never": invalidate() ничего не делает, rAF не запрошен — кадры только через advance(t).';
  } else {
    invalidateInPlace(s, cfg, false);
    s.message = 'Монтирование: стор R3F изменился → invalidate() → запрошен requestAnimationFrame.';
  }
  return s;
}

function clone(s: LoopState): LoopState {
  return { ...s, ticks: [...s.ticks] };
}

/** invalidate(state, 1) из R3F. inFrame — вызов изнутри useFrame (useFrameInProgress). */
function invalidateInPlace(s: LoopState, cfg: Config, inFrame: boolean): string {
  if (cfg.mode === 'never') return 'игнорирован: frameloop="never"';
  s.frames = inFrame ? 2 : 1;
  if (!s.running) {
    s.running = true;
    return `frames = ${s.frames}, запрошен rAF`;
  }
  return `frames = ${s.frames}`;
}

/** Вызов invalidate() снаружи кадра: OrbitControls, обработчик клика, изменение пропса (applyProps). */
export function invalidate(prev: LoopState, cfg: Config, why: string): LoopState {
  const s = clone(prev);
  const res = invalidateInPlace(s, cfg, false);
  s.message = `${why}: invalidate() → ${res}.`;
  return s;
}

/** Мутация из обработчика без invalidate(): объект изменился, но кадр никто не попросил. */
export function mutateOnly(prev: LoopState, cfg: Config): LoopState {
  const s = clone(prev);
  s.cubeX += 1;
  s.message =
    cfg.mode === 'always'
      ? 'Мутация cube.position.x += 1: в always следующий кадр и так будет — изменение видно.'
      : s.running
        ? 'Мутация cube.position.x += 1: кадр уже запрошен кем-то другим — повезло, изменение попадёт в него.'
        : 'Мутация cube.position.x += 1 без invalidate(): R3F об этом не знает, кадра не будет — на экране старая картинка.';
  return s;
}

/** Запустить анимацию на ms миллисекунд: в demand куб сам вызывает invalidate() в useFrame, пока она идёт. */
export function startAnimation(prev: LoopState, cfg: Config, ms: number): LoopState {
  const s = clone(prev);
  s.animUntil = s.now + ms;
  const res = invalidateInPlace(s, cfg, false);
  s.message = `Анимация ${ms} мс: setTarget в обработчике и invalidate() → ${res}. Дальше куб просит кадры сам из useFrame.`;
  return s;
}

function cubeDelta(delta: number, cfg: Config): number {
  return cfg.clamp ? Math.min(delta, CLAMP) : delta;
}

/** Тело update(timestamp, state) из R3F: подписчики по приоритету, затем gl.render, если никто не взял рендер на себя. */
function runUpdate(s: LoopState, cfg: Config, delta: number, calls: Call[]): boolean {
  const animating = s.animUntil > s.now;
  for (const sub of subscribers(cfg)) {
    if (sub.id === 'cube') {
      const d = cubeDelta(delta, cfg);
      // Куб движется, только пока идёт анимация (в always — всегда: это «вращение» сцены).
      const moving = cfg.mode === 'always' || animating || cfg.mode === 'never';
      if (moving) s.cubeX += SPEED * d;
      const parts = [`useFrame куба (${sub.priority}): x = ${s.cubeX.toFixed(3)}`];
      const notes: string[] = [];
      if (cfg.clamp && d !== delta) notes.push(`delta ${delta.toFixed(3)} → ${d.toFixed(3)} (Math.min)`);
      if (!moving) notes.push('анимация не идёт — куб стоит');
      calls.push({ kind: 'sub', text: parts[0], note: notes.join('; ') || undefined, bad: !cfg.clamp && delta > CLAMP });
      if (cfg.mode === 'demand' && animating) {
        const res = invalidateInPlace(s, cfg, true);
        calls.push({ kind: 'invalidate', text: 'invalidate() изнутри useFrame', note: res });
      }
    } else if (sub.id === 'camera') {
      s.cameraX = s.cubeX;
      const late = sub.priority < 0;
      calls.push({
        kind: 'sub',
        text: `useFrame камеры (${sub.priority}): camera.x ← ${s.cameraX.toFixed(3)}`,
        note: late ? 'вызвана до куба — читает позицию прошлого кадра' : 'после куба — видит новую позицию',
        bad: late,
      });
    } else {
      if (cfg.third === 'composer') {
        calls.push({ kind: 'sub', text: 'useFrame композера (1): composer.render()', note: 'рисует сам — R3F не рисует' });
      } else {
        calls.push({ kind: 'sub', text: 'useFrame (1): что-то посчитал', note: 'priority 1 отключил рендер R3F, а gl.render никто не вызвал', bad: true });
      }
    }
  }
  if (manualCount(cfg) === 0) {
    calls.push({ kind: 'render', text: 'gl.render(scene, camera)' });
    return true;
  }
  if (cfg.third === 'composer') return true;
  calls.push({ kind: 'skip', text: 'gl.render пропущен: internal.priority > 0', bad: true });
  return false;
}

function pushTick(s: LoopState, tick: Omit<Tick, 'n' | 'cubeX' | 'cameraX'>, cfg: Config) {
  s.ticks.push({ ...tick, n: s.ticks.length + 1, cubeX: s.cubeX, cameraX: cfg.camera === 'off' ? null : s.cameraX });
}

/** Один слот монитора: если rAF запрошен — loop(timestamp), иначе простой. */
export function step(prev: LoopState, cfg: Config): LoopState {
  const s = clone(prev);
  const t = s.now;
  const calls: Call[] = [];
  if (!s.running) {
    pushTick(s, { t, kind: 'idle', span: 1, calls, rendered: false, framesAfter: s.frames }, cfg);
  } else {
    // loop(timestamp): requestAnimationFrame(loop) уже запрошен на следующий слот, repeat = 0.
    if (cfg.globals) calls.push({ kind: 'before', text: 'addEffect: глобальные эффекты (пружины)' });
    let rendered = false;
    let delta: number | undefined;
    let repeat = 0;
    if (cfg.mode === 'always' || s.frames > 0) {
      // update: delta = clock.getDelta() — настенные часы; первый вызов запускает часы и даёт 0.
      if (s.clockOld === null) {
        delta = 0;
        s.clockOld = t;
      } else {
        delta = (t - s.clockOld) / 1000;
        s.clockOld = t;
      }
      s.elapsed += delta;
      rendered = runUpdate(s, cfg, delta, calls);
      s.frames = Math.max(0, s.frames - 1);
      repeat = cfg.mode === 'always' ? 1 : s.frames;
    }
    if (cfg.globals) calls.push({ kind: 'after', text: 'addAfterEffect: после рендера' });
    if (repeat === 0) {
      if (cfg.globals) calls.push({ kind: 'tail', text: 'addTail: цикл остановлен' });
      calls.push({ kind: 'skip', text: 'repeat = 0 → cancelAnimationFrame, цикл спит' });
      s.running = false;
    }
    pushTick(s, { t, kind: 'frame', span: 1, calls, delta, rendered, framesAfter: s.frames }, cfg);
  }
  s.slot += 1;
  s.now = s.slot * slotMs(cfg);
  s.message = '';
  return s;
}

/** Вкладка скрыта на ms: rAF не приходит совсем, часы R3F (performance.now) идут. */
export function hide(prev: LoopState, cfg: Config, ms: number): LoopState {
  const s = clone(prev);
  const slots = Math.round(ms / slotMs(cfg));
  pushTick(s, { t: s.now, kind: 'hidden', span: slots, calls: [], rendered: false, framesAfter: s.frames }, cfg);
  s.slot += slots;
  s.now = s.slot * slotMs(cfg);
  s.message = `Вкладка была скрыта ${ms} мс: браузер не вызывал requestAnimationFrame, а часы R3F шли.`;
  return s;
}

/** frameloop="never": advance(timestamp) — кадр вручную; delta = timestamp − elapsedTime. */
export function advance(prev: LoopState, cfg: Config, dt: number): LoopState {
  const s = clone(prev);
  const calls: Call[] = [];
  if (cfg.globals) calls.push({ kind: 'before', text: 'addEffect: глобальные эффекты' });
  s.elapsed += dt;
  const rendered = runUpdate(s, cfg, dt, calls);
  s.frames = Math.max(0, s.frames - 1);
  if (cfg.globals) calls.push({ kind: 'after', text: 'addAfterEffect' });
  pushTick(s, { t: s.now, kind: 'advance', span: 0, calls, delta: dt, rendered, framesAfter: s.frames }, cfg);
  s.message = `advance(${s.elapsed.toFixed(4)}): кадр вручную, delta = ${dt.toFixed(4)} с.`;
  return s;
}

export interface Stats {
  slots: number;
  frames: number;
  rendered: number;
  idle: number;
}

export function stats(s: LoopState): Stats {
  let slots = 0;
  let frames = 0;
  let rendered = 0;
  let idle = 0;
  for (const t of s.ticks) {
    slots += t.span;
    if (t.kind === 'frame' || t.kind === 'advance') frames++;
    if (t.rendered) rendered++;
    if (t.kind === 'idle') idle++;
  }
  return { slots, frames, rendered, idle };
}
