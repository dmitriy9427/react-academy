// Модель для HostConfigViz (урок 41/06): настоящий react-reconciler + host config — зеркало R3F 9 над игрушечными
// объектами вместо three. Порядок вызовов в журнале — подлинный порядок React (сам reconciler настоящий), а что делает
// каждый вызов с объектами — повторяет функции R3F из node_modules/@react-three/fiber/dist/events-*.esm.js:
// createInstance/prepare, appendChild/insertBefore → handleContainerEffects, commitUpdate (diffProps или очередь
// пересоздания), resetAfterCommit → swapReconstructedInstances, removeChild + dispose, hideInstance/unhideInstance.
// Сверка дерева объектов с настоящим R3F — hostconfig.test.ts.

import * as React from 'react';

// ─── Игрушечные объекты three ────────────────────────────────────────────────

export type Cls = 'Scene' | 'Group' | 'Mesh' | 'BoxGeometry' | 'MeshStandardMaterial';
export type Color = 'tomato' | 'royalblue';

export interface Obj {
  id: number;
  cls: Cls;
  name: string;
  /** args конструктора (у BoxGeometry — [ширина, 1, 1]). */
  args: number[];
  color?: Color;
  visible: boolean;
  parent: Obj | null;
  children: Obj[];
  /** Mesh: подключённые geometry и material (null — те, что Mesh создал сам в конструкторе). */
  geometry: Obj | null;
  material: Obj | null;
  disposed: boolean;
  __r3f?: Inst;
}

/** Экземпляр host config — то, что R3F хранит в `object.__r3f` (LocalState). */
export interface Inst {
  /** Номер описания — чтобы в панели отличать описание от объекта. */
  uid: number;
  type: string;
  props: Record<string, unknown>;
  parent: Inst | null;
  children: Inst[];
  object: Obj | null;
  isHidden: boolean;
  previousVisible?: boolean;
  previousAttach?: Obj | null;
}

export type Phase = 'render' | 'mutation' | 'reset' | 'layout';

export interface Entry {
  batch: number;
  phase: Phase;
  /** Вызов host config или заметка компонента. */
  call: string;
  /** Что R3F сделал с объектами внутри вызова. */
  effects: string[];
  /** Заметка компонента (рендер, эффект), а не вызов host config. */
  note?: boolean;
}

const CLS: Record<string, Cls> = {
  group: 'Group',
  mesh: 'Mesh',
  boxGeometry: 'BoxGeometry',
  meshStandardMaterial: 'MeshStandardMaterial',
};
const RESERVED = ['children', 'key', 'ref', 'args', 'dispose', 'attach', 'object', 'onUpdate'];
const hasDispose = (o: Obj) => o.cls === 'BoxGeometry' || o.cls === 'MeshStandardMaterial';
const isObject3D = (o: Obj | null) => !!o && (o.cls === 'Scene' || o.cls === 'Group' || o.cls === 'Mesh');
const attachKey = (o: Obj): 'geometry' | 'material' | null =>
  o.cls === 'BoxGeometry' ? 'geometry' : o.cls === 'MeshStandardMaterial' ? 'material' : null;

export const label = (o: Obj | null | undefined) => (o ? `${o.cls} #${o.id}` : '—');
const short = (o: Obj) => `#${o.id}`;
const equ = (a: unknown, b: unknown) =>
  Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((v, i) => v === b[i]) : a === b;
const fmt = (v: unknown) => (typeof v === 'string' ? `'${v}'` : JSON.stringify(v));

// ─── Движок: reconciler + зеркало host config R3F ────────────────────────────

export interface Engine {
  render(element: React.ReactNode, title: string): void;
  /** Заметка компонента в журнал (рендер, эффект). */
  note(text: string, phase?: Phase): void;
  log: Entry[];
  scene: Obj;
  sceneInst: Inst;
  /** Все созданные объекты по порядку. */
  objects: Obj[];
  /** Вызывается после каждой записи в журнал (повторы Suspense приходят сами, без render()). */
  onChange: (() => void) | null;
  /** Номер текущей пачки. */
  batch: () => number;
}

/** Нужная часть react-reconciler 0.34 (типы @types/react-reconciler отстают: нет updateContainerSync, flushSyncWork). */
interface ReconcilerInstance {
  createContainer(...args: unknown[]): unknown;
  updateContainerSync(element: unknown, root: unknown, parent: null, cb: null): unknown;
  flushSyncWork(): void;
  flushPassiveEffects(): boolean;
}
export type ReconcilerFactory = (config: never) => unknown;

export interface Constants {
  ConcurrentRoot: number;
  DefaultEventPriority: number;
  NoEventPriority: number;
}

export function createEngine(Reconciler: ReconcilerFactory, C: Constants): Engine {
  let nextObj = 0;
  let nextInst = 0;
  let phase: Phase = 'render';
  let batch = 0;
  const log: Entry[] = [];
  const objects: Obj[] = [];
  const reconstructed: Array<[Inst, Record<string, unknown>, unknown]> = [];

  const newObj = (cls: Cls, args: number[] = []): Obj => {
    const o: Obj = { id: nextObj++, cls, name: '', args, visible: true, parent: null, children: [], geometry: null, material: null, disposed: false };
    objects.push(o);
    return o;
  };
  const scene = newObj('Scene');
  const sceneInst: Inst = { uid: nextInst++, type: 'scene', props: {}, parent: null, children: [], object: scene, isHidden: false };
  scene.__r3f = sceneInst;

  const engine: Engine = {
    render,
    note,
    log,
    scene,
    sceneInst,
    objects,
    onChange: null,
    batch: () => batch,
  };

  function push(call: string, effects: string[] = [], isNote = false) {
    log.push({ batch, phase, call, effects, note: isNote || undefined });
    engine.onChange?.();
  }
  function note(text: string, p?: Phase) {
    if (p) phase = p;
    push(text, [], true);
  }
  const descr = (i: Inst) => `<${i.type}${i.props.name ? ` "${i.props.name}"` : ''}>`;

  // ── функции R3F ──

  function applyProps(inst: Inst, props: Record<string, unknown>, fx: string[]) {
    const o = inst.object!;
    for (const k in props) {
      if (RESERVED.includes(k)) continue;
      const v = props[k];
      if (v === undefined) continue;
      if (k === 'name') {
        o.name = v as string;
        fx.push(`${short(o)}.name = ${fmt(v)}`);
      } else if (k === 'color') {
        o.color = v as Color;
        fx.push(`${short(o)}.color.set(${fmt(v)})`);
      } else fx.push(`${short(o)}.${k} = ${fmt(v)}`);
    }
    // Автоподключение геометрий и материалов
    if (inst.props.attach === undefined) {
      const a = attachKey(o);
      if (a) inst.props.attach = a;
    }
  }

  function attach(parent: Inst, child: Inst, fx: string[]) {
    const p = parent.object!;
    const key = child.props.attach as 'geometry' | 'material';
    child.previousAttach = p[key];
    p[key] = child.object;
    fx.push(`${short(p)}.${key} = ${short(child.object!)}`);
  }
  function detach(parent: Inst, child: Inst, fx: string[]) {
    const p = parent.object!;
    const key = child.props.attach as 'geometry' | 'material';
    p[key] = child.previousAttach ?? null;
    fx.push(`${short(p)}.${key} = ${child.previousAttach ? short(child.previousAttach) : 'прежняя (своя у Mesh)'}`);
    delete child.previousAttach;
  }
  function add(p: Obj, c: Obj, index?: number) {
    if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1);
    c.parent = p;
    if (index === undefined) p.children.push(c);
    else p.children.splice(index, 0, c);
  }
  function remove(p: Obj, c: Obj) {
    const i = p.children.indexOf(c);
    if (i !== -1) p.children.splice(i, 1);
    c.parent = null;
  }
  function dispose(o: Obj, fx: string[]) {
    if (!hasDispose(o)) return;
    o.disposed = true;
    fx.push(`${short(o)}.dispose()`);
  }

  function handleContainerEffects(parent: Inst, child: Inst, before: Inst | undefined, fx: string[]) {
    // Дерево ещё не в сцене: объекты создадутся, когда подключат верхний узел
    if (!parent.parent && parent.object !== scene) {
      fx.push(`родитель ${descr(parent)} ещё не в сцене — объект не создаём`);
      return;
    }
    if (!child.object) {
      const args = (child.props.args as number[] | undefined) ?? [];
      child.object = newObj(CLS[child.type], args);
      child.object.__r3f = child;
      fx.push(`new ${CLS[child.type]}(${args.join(', ')}) → ${short(child.object)}`);
    }
    applyProps(child, child.props, fx);
    const o = child.object;
    if (child.props.attach) attach(parent, child, fx);
    else if (isObject3D(o) && isObject3D(parent.object)) {
      const p = parent.object!;
      const bi = before?.object ? p.children.indexOf(before.object) : -1;
      if (before && bi !== -1) {
        const ei = p.children.indexOf(o);
        if (ei !== -1) {
          p.children.splice(ei, 1);
          p.children.splice(ei < bi ? bi - 1 : bi, 0, o);
          fx.push(`${short(o)} переставлен перед ${short(before.object!)} в ${short(p)}.children`);
        } else {
          add(p, o, bi);
          fx.push(`${short(p)}.children.splice(${bi}, 0, ${short(o)})`);
        }
      } else {
        add(p, o);
        fx.push(`${short(p)}.add(${short(o)})`);
      }
    }
    for (const c of child.children) handleContainerEffects(child, c, undefined, fx);
  }

  function appendChild(parent: Inst, child: Inst, fx: string[]) {
    if (child.parent === parent) {
      const i = parent.children.indexOf(child);
      if (i !== -1) parent.children.splice(i, 1);
    }
    child.parent = parent;
    parent.children.push(child);
    handleContainerEffects(parent, child, undefined, fx);
  }
  function insertBefore(parent: Inst, child: Inst, before: Inst, fx: string[]) {
    if (child.parent === parent) {
      const i = parent.children.indexOf(child);
      if (i !== -1) parent.children.splice(i, 1);
    }
    child.parent = parent;
    const bi = parent.children.indexOf(before);
    if (bi !== -1) parent.children.splice(bi, 0, child);
    else parent.children.push(child);
    handleContainerEffects(parent, child, before, fx);
  }
  function removeChild(parent: Inst, child: Inst, disp: boolean | undefined, fx: string[]) {
    child.parent = null;
    const i = parent.children.indexOf(child);
    if (i !== -1) parent.children.splice(i, 1);
    const o = child.object!;
    if (child.props.attach) detach(parent, child, fx);
    else if (isObject3D(o) && isObject3D(parent.object)) {
      remove(parent.object!, o);
      fx.push(`${short(parent.object!)}.remove(${short(o)})`);
    }
    const shouldDispose = child.props.dispose !== null && disp !== false;
    for (let k = child.children.length - 1; k >= 0; k--) removeChild(child, child.children[k], shouldDispose, fx);
    child.children.length = 0;
    delete o.__r3f;
    if (shouldDispose) dispose(o, fx);
    else if (hasDispose(o)) fx.push(`${short(o)} не освобождаем: dispose={null} выше по дереву`);
  }

  function hideInstance(inst: Inst, fx: string[]) {
    if (inst.isHidden) return;
    if (inst.props.attach && inst.parent?.object) detach(inst.parent, inst, fx);
    else if (isObject3D(inst.object)) {
      inst.previousVisible = inst.object!.visible;
      inst.object!.visible = false;
      fx.push(`${short(inst.object!)}.visible = false`);
    }
    inst.isHidden = true;
  }
  function unhideInstance(inst: Inst, fx: string[]) {
    if (!inst.isHidden) return;
    if (inst.props.attach && inst.parent?.object) attach(inst.parent, inst, fx);
    else if (isObject3D(inst.object)) {
      inst.object!.visible = inst.previousVisible ?? true;
      fx.push(`${short(inst.object!)}.visible = ${inst.object!.visible}`);
    }
    inst.previousVisible = undefined;
    inst.isHidden = false;
  }

  function diffProps(inst: Inst, next: Record<string, unknown>) {
    const changed: Record<string, unknown> = {};
    for (const k in next) {
      if (RESERVED.includes(k)) continue;
      if (equ(next[k], inst.props[k])) continue;
      changed[k] = next[k];
    }
    for (const k in inst.props) {
      if (RESERVED.includes(k) || k in next) continue;
      changed[k] = k === 'color' ? '#ffffff' : k === 'name' ? '' : 0; // значение «чистого» объекта
    }
    return changed;
  }
  const instanceProps = (p: Record<string, unknown>) => {
    const out: Record<string, unknown> = {};
    for (const k in p) if (k !== 'children' && k !== 'key' && k !== 'ref') out[k] = p[k];
    return out;
  };

  function swapReconstructed(fx: string[]) {
    for (const [inst] of reconstructed) {
      const parent = inst.parent;
      if (parent) {
        if (inst.props.attach) detach(parent, inst, fx);
        else if (isObject3D(inst.object) && isObject3D(parent.object)) {
          remove(parent.object!, inst.object!);
          fx.push(`${short(parent.object!)}.remove(${short(inst.object!)})`);
        }
      }
      if (inst.isHidden) unhideInstance(inst, fx);
      delete inst.object!.__r3f;
      dispose(inst.object!, fx);
    }
    for (const [inst, props, fiber] of reconstructed) {
      inst.props = props;
      const parent = inst.parent;
      if (!parent) continue;
      const args = (props.args as number[] | undefined) ?? [];
      inst.object = newObj(CLS[inst.type], args);
      inst.object.__r3f = inst;
      fx.push(`new ${CLS[inst.type]}(${args.join(', ')}) → ${short(inst.object)}, ref → ${short(inst.object)}`);
      setFiberRef(fiber, inst.object);
      applyProps(inst, props, fx);
      if (inst.props.attach) attach(parent, inst, fx);
      else if (isObject3D(inst.object) && isObject3D(parent.object)) {
        add(parent.object!, inst.object);
        fx.push(`${short(parent.object!)}.add(${short(inst.object)})`);
      }
      for (const c of inst.children) {
        if (c.props.attach) attach(inst, c, fx);
        else if (isObject3D(c.object) && isObject3D(inst.object)) {
          add(inst.object, c.object!);
          fx.push(`${short(inst.object)}.add(${short(c.object!)})`);
        }
      }
    }
  }
  type FiberLike = { ref?: unknown; alternate: FiberLike | null } | null;
  function setFiberRef(fiber: unknown, obj: Obj) {
    const f = fiber as FiberLike;
    for (const x of [f, f?.alternate ?? null]) {
      if (!x) continue;
      if (typeof x.ref === 'function') (x.ref as (o: Obj) => void)(obj);
      else if (x.ref && typeof x.ref === 'object') (x.ref as { current: unknown }).current = obj;
    }
  }

  // ── host config ──

  let priority = C.NoEventPriority;
  const hostConfig = {
    isPrimaryRenderer: false,
    supportsMutation: true,
    supportsPersistence: false,
    supportsHydration: false,
    createInstance(type: string, props: Record<string, unknown>) {
      phase = 'render';
      const inst: Inst = { uid: nextInst++, type, props: instanceProps(props), parent: null, children: [], object: null, isHidden: false };
      push(`createInstance(${descr(inst)})`, [`описание e${inst.uid}, объекта three нет`]);
      return inst;
    },
    appendInitialChild(parent: Inst, child: Inst) {
      phase = 'render';
      const fx: string[] = [];
      appendChild(parent, child, fx);
      push(`appendInitialChild(e${parent.uid} ${descr(parent)}, e${child.uid} ${descr(child)})`, fx);
    },
    finalizeInitialChildren: () => false,
    appendChild(parent: Inst, child: Inst) {
      const fx: string[] = [];
      appendChild(parent, child, fx);
      push(`appendChild(${descr(parent)}, ${descr(child)})`, fx);
    },
    insertBefore(parent: Inst, child: Inst, before: Inst) {
      const fx: string[] = [];
      insertBefore(parent, child, before, fx);
      push(`insertBefore(${descr(parent)}, ${descr(child)}, перед ${descr(before)})`, fx);
    },
    removeChild(parent: Inst, child: Inst) {
      const fx: string[] = [];
      removeChild(parent, child, undefined, fx);
      push(`removeChild(${descr(parent)}, ${descr(child)})`, fx);
    },
    appendChildToContainer(_c: unknown, child: Inst) {
      const fx: string[] = [];
      appendChild(sceneInst, child, fx);
      push(`appendChildToContainer(${descr(child)})`, fx);
    },
    insertInContainerBefore(_c: unknown, child: Inst, before: Inst) {
      const fx: string[] = [];
      insertBefore(sceneInst, child, before, fx);
      push(`insertInContainerBefore(${descr(child)}, перед ${descr(before)})`, fx);
    },
    removeChildFromContainer(_c: unknown, child: Inst) {
      const fx: string[] = [];
      removeChild(sceneInst, child, undefined, fx);
      push(`removeChildFromContainer(${descr(child)})`, fx);
    },
    commitUpdate(inst: Inst, _type: string, oldProps: Record<string, unknown>, newProps: Record<string, unknown>, fiber: unknown) {
      const oa = oldProps.args as unknown[] | undefined;
      const na = newProps.args as unknown[] | undefined;
      const reconstruct = na?.length !== oa?.length || !!na?.some((v, i) => v !== oa?.[i]);
      if (reconstruct) {
        reconstructed.push([inst, instanceProps(newProps), fiber]);
        push(`commitUpdate(${descr(inst)})`, [`args [${oa}] → [${na}]: в очередь пересоздания до resetAfterCommit`]);
        return;
      }
      const changed = diffProps(inst, newProps);
      const keepAttach = inst.props.attach;
      inst.props = instanceProps(newProps);
      if (keepAttach !== undefined) inst.props.attach = keepAttach;
      const fx: string[] = [];
      if (Object.keys(changed).length) applyProps(inst, changed, fx);
      else fx.push('diffProps: изменений нет');
      push(`commitUpdate(${descr(inst)})`, fx);
    },
    commitMount() {},
    getPublicInstance: (inst: Inst) => inst?.object,
    prepareForCommit() {
      phase = 'mutation';
      return null;
    },
    resetAfterCommit() {
      phase = 'reset';
      const fx: string[] = [];
      if (reconstructed.length) {
        try {
          swapReconstructed(fx);
        } finally {
          reconstructed.length = 0;
        }
        push('resetAfterCommit', fx);
      }
      phase = 'layout';
    },
    preparePortalMount() {},
    hideInstance(inst: Inst) {
      const fx: string[] = [];
      hideInstance(inst, fx);
      push(`hideInstance(${descr(inst)})`, fx);
    },
    unhideInstance(inst: Inst) {
      const fx: string[] = [];
      unhideInstance(inst, fx);
      push(`unhideInstance(${descr(inst)})`, fx);
    },
    getRootHostContext: () => ({}),
    getChildHostContext: () => ({}),
    shouldSetTextContent: () => false,
    createTextInstance: () => ({}),
    hideTextInstance() {},
    unhideTextInstance() {},
    clearContainer: () => false,
    detachDeletedInstance() {},
    scheduleTimeout: setTimeout,
    cancelTimeout: clearTimeout,
    noTimeout: -1,
    supportsMicrotasks: true,
    scheduleMicrotask: (cb: () => void) => queueMicrotask(cb),
    getInstanceFromNode: () => null,
    beforeActiveInstanceBlur() {},
    afterActiveInstanceBlur() {},
    prepareScopeUpdate() {},
    getInstanceFromScope: () => null,
    setCurrentUpdatePriority(p: number) {
      priority = p;
    },
    getCurrentUpdatePriority: () => priority,
    resolveUpdatePriority: () => (priority !== C.NoEventPriority ? priority : C.DefaultEventPriority),
    shouldAttemptEagerTransition: () => false,
    trackSchedulerEvent() {},
    resolveEventType: () => null,
    resolveEventTimeStamp: () => -1.1,
    requestPostPaintCallback() {},
    maySuspendCommit: () => false,
    preloadInstance: () => true,
    startSuspendingCommit() {},
    suspendInstance() {},
    waitForCommitToBeReady: () => null,
    NotPendingTransition: null,
    HostTransitionContext: React.createContext(null),
    resetFormInstance() {},
  };

  const reconciler = Reconciler(hostConfig as never) as ReconcilerInstance;
  const noop = () => {};
  const root = reconciler.createContainer(scene, C.ConcurrentRoot, null, false, null, '', noop, noop, noop, noop);

  function render(element: React.ReactNode, title: string) {
    batch++;
    phase = 'render';
    note(title);
    reconciler.updateContainerSync(element, root, null, null);
    reconciler.flushSyncWork();
    reconciler.flushPassiveEffects();
  }

  return engine;
}

// ─── Сцена визуализации ──────────────────────────────────────────────────────

export interface SceneState {
  keys: string[];
  color: Record<string, Color>;
  width: Record<string, 1 | 2>;
  /** Есть ли группа. */
  group: boolean;
  /** dispose={null} у группы. */
  keep: boolean;
  /** Внутри Suspense лежит компонент, который ждёт данные. */
  pending: boolean;
  /** Сколько букв уже выдано (новые ключи — дальше по алфавиту). */
  made: number;
}

export const INITIAL: SceneState = {
  keys: ['a', 'b', 'c'],
  color: { a: 'tomato', b: 'tomato', c: 'tomato' },
  width: { a: 1, b: 1, c: 1 },
  group: true,
  keep: false,
  pending: false,
  made: 3,
};

export type Action =
  | 'addFirst'
  | 'addLast'
  | 'insertMiddle'
  | 'lastToFirst'
  | 'firstToLast'
  | 'removeFirst'
  | 'removeMiddle'
  | 'color'
  | 'width'
  | 'rerender'
  | 'suspend'
  | 'resolve'
  | 'group'
  | 'keep';

export const ACTIONS: Record<Action, string> = {
  addFirst: '+ в начало',
  addLast: '+ в конец',
  insertMiddle: '+ вторым',
  lastToFirst: 'последний → в начало',
  firstToLast: 'первый → в конец',
  removeFirst: 'удалить первый',
  removeMiddle: 'удалить второй',
  color: 'цвет первого',
  width: 'args первого',
  rerender: 'ререндер без изменений',
  suspend: 'Suspense: ждать данные',
  resolve: 'данные пришли',
  group: 'убрать / вернуть группу',
  keep: 'dispose={null} у группы',
};

/** Доступно ли действие в этом состоянии. */
export function canDo(s: SceneState, a: Action): boolean {
  switch (a) {
    case 'addFirst':
    case 'addLast':
    case 'insertMiddle':
      return s.made < 26 && s.keys.length < 6;
    case 'lastToFirst':
    case 'firstToLast':
      return s.keys.length > 1;
    case 'removeFirst':
    case 'color':
    case 'width':
      return s.keys.length > 0;
    case 'removeMiddle':
      return s.keys.length > 1;
    case 'suspend':
      return !s.pending;
    case 'resolve':
      return s.pending;
    default:
      return true;
  }
}

export function reduce(s: SceneState, a: Action): SceneState {
  const n = { ...s, keys: [...s.keys], color: { ...s.color }, width: { ...s.width } };
  const fresh = () => {
    const k = String.fromCharCode(97 + n.made++);
    n.color[k] = 'tomato';
    n.width[k] = 1;
    return k;
  };
  const first = n.keys[0];
  switch (a) {
    case 'addFirst':
      n.keys.unshift(fresh());
      break;
    case 'addLast':
      n.keys.push(fresh());
      break;
    case 'insertMiddle':
      n.keys.splice(1, 0, fresh());
      break;
    case 'lastToFirst':
      n.keys.unshift(n.keys.pop()!);
      break;
    case 'firstToLast':
      n.keys.push(n.keys.shift()!);
      break;
    case 'removeFirst':
      n.keys.shift();
      break;
    case 'removeMiddle':
      n.keys.splice(1, 1);
      break;
    case 'color':
      n.color[first] = n.color[first] === 'tomato' ? 'royalblue' : 'tomato';
      break;
    case 'width':
      n.width[first] = n.width[first] === 1 ? 2 : 1;
      break;
    case 'suspend':
      n.pending = true;
      break;
    case 'resolve':
      n.pending = false;
      break;
    case 'group':
      n.group = !n.group;
      break;
    case 'keep':
      n.keep = !n.keep;
      break;
    case 'rerender':
      break;
  }
  return n;
}

export interface SceneCtx {
  /** Заметка в журнал; phase — фаза, в которой её сделал компонент. */
  note: (text: string, phase?: Phase) => void;
  /** Промис, которым «ждёт данные» компонент внутри Suspense. */
  promise: () => Promise<void>;
}

const h = React.createElement;

function Item({ id, color, width, ctx }: { id: string; color: Color; width: 1 | 2; ctx: SceneCtx }) {
  const geo = React.useRef<{ id: number } | null>(null);
  React.useLayoutEffect(() => {
    ctx.note(`useLayoutEffect(${id}): ref геометрии → #${geo.current?.id}`, 'layout');
  }, [width, id, ctx]);
  return h(
    'mesh',
    { name: id },
    h('boxGeometry', { ref: geo, args: [width, 1, 1] }),
    h('meshStandardMaterial', { color }),
  );
}

function Data({ ctx, pending }: { ctx: SceneCtx; pending: boolean }) {
  if (pending) {
    ctx.note('рендер <Data>: данных нет — throw promise', 'render');
    throw ctx.promise();
  }
  return null;
}

/** JSX сцены: <Suspense fallback={<mesh name="loading" />}><group name="shelf">…</group><Data /></Suspense>. */
export function sceneElement(s: SceneState, ctx: SceneCtx): React.ReactElement {
  return h(
    React.Suspense,
    { fallback: h('mesh', { name: 'loading' }) },
    s.group
      ? h(
          'group',
          { name: 'shelf', dispose: s.keep ? null : undefined },
          s.keys.map((k) => h(Item, { key: k, id: k, color: s.color[k], width: s.width[k], ctx })),
        )
      : null,
    h(Data, { ctx, pending: s.pending }),
  );
}

/** JSX текущего состояния строками — для левой панели. */
export function jsxLines(s: SceneState): string[] {
  const out = ['<Suspense fallback={<mesh name="loading" />}>'];
  if (s.group) {
    out.push(`  <group name="shelf"${s.keep ? ' dispose={null}' : ''}>`);
    for (const k of s.keys)
      out.push(`    <mesh key="${k}"> <boxGeometry args={[${s.width[k]}, 1, 1]} /> <meshStandardMaterial color="${s.color[k]}" />`);
    out.push('  </group>');
  }
  out.push(s.pending ? '  <Data /> {/* ждёт данные: throw promise */}' : '  <Data />');
  out.push('</Suspense>');
  return out;
}

// ─── Снимок дерева объектов (общий формат для модели и настоящего R3F) ───────

export interface SnapNode {
  id: number;
  cls: string;
  name: string;
  visible: boolean;
  geometry: { id: number; width: number } | null;
  material: { id: number; color: string } | null;
  children: SnapNode[];
}

export function snapText(nodes: SnapNode[], disposed: number[]): string {
  const lines: string[] = [];
  const walk = (n: SnapNode, d: number) => {
    let s = `${'  '.repeat(d)}${n.cls} #${n.id} "${n.name}"${n.visible ? '' : ' скрыт'}`;
    if (n.cls === 'Mesh')
      s += ` geometry=${n.geometry ? `#${n.geometry.id}(${n.geometry.width})` : '—'} material=${n.material ? `#${n.material.id}(${n.material.color})` : '—'}`;
    lines.push(s);
    n.children.forEach((c) => walk(c, d + 1));
  };
  nodes.forEach((n) => walk(n, 0));
  lines.push(`dispose: ${[...disposed].sort((a, b) => a - b).join(', ') || '—'}`);
  return lines.join('\n');
}

export function snapModel(e: Engine): string {
  const conv = (o: Obj): SnapNode => ({
    id: o.id,
    cls: o.cls,
    name: o.name,
    visible: o.visible,
    geometry: o.geometry ? { id: o.geometry.id, width: o.geometry.args[0] } : null,
    material: o.material ? { id: o.material.id, color: o.material.color ?? '' } : null,
    children: o.children.map(conv),
  });
  return snapText(e.scene.children.map(conv), e.objects.filter((o) => o.disposed).map((o) => o.id));
}
