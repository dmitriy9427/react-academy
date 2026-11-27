// Модель AnimatePresence (Motion 14.10.1, framer-motion/dist/es/components/AnimatePresence/index.mjs):
// что лежит в состоянии React и что ещё в DOM, для режимов sync, wait и popLayout.
// Переходы — линейный tween длительностью duration и на вход, и на выход (как в тесте со сверкой).
// Правила из исходника:
// - ушедший ребёнок остаётся на своём старом месте и проигрывает exit от текущей прозрачности за полный duration;
// - уходящие удаляются из DOM все разом — когда доиграл ПОСЛЕДНИЙ из них;
// - вернувшийся до конца выхода ребёнок (тот же key) остаётся и едет обратно к 1 от текущего значения;
// - wait: пока кто-то уходит, рендерятся ТОЛЬКО уходящие, новые ждут и входят после удаления;
// - popLayout: по времени как sync, но уходящий вынут из потока (position: absolute на своём месте).

export type PresenceMode = 'sync' | 'wait' | 'popLayout';

/** Состояние React после события: какие ключи сейчас в списке. */
export interface PresenceEvent {
  t: number;
  keys: string[];
}

export interface PresenceOptions {
  mode: PresenceMode;
  /** Длительность входа и выхода, с. */
  duration: number;
  /** AnimatePresence initial: false — дети первого рендера появляются без анимации. */
  initial?: boolean;
}

/** queued — в состоянии, но не в DOM (wait); enter/present — в DOM и в состоянии;
 *  exit — удалён из состояния, проигрывает exit; held — exit доиграл, ждёт остальных уходящих. */
export type PresencePhase = 'queued' | 'enter' | 'present' | 'exit' | 'held';

export interface PresenceItem {
  key: string;
  phase: PresencePhase;
  opacity: number;
  /** Вынут из потока (popLayout): рисуется поверх, на месте slot. */
  popped: boolean;
  /** Место в потоке: для обычных — по порядку в DOM, для вынутых — где стоял в момент удаления. */
  slot: number;
}

interface Anim {
  from: number;
  to: number;
  t0: number;
}
interface Child {
  key: string;
  present: boolean;
  anim: Anim | null;
  slot: number;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const valueAt = (a: Anim | null, t: number, d: number) =>
  a ? a.from + (a.to - a.from) * clamp01(d === 0 ? 1 : (t - a.t0) / d) : 1;

/** Состояние AnimatePresence в момент t: список того, что в DOM (по порядку), плюс ждущие в очереди. */
export function presenceAt(events: PresenceEvent[], opts: PresenceOptions, t: number): PresenceItem[] {
  const D = opts.duration;
  const list = events.filter((e) => e.t <= t);
  if (list.length === 0) return [];
  let present: string[] = list[0].keys;
  let rendered: Child[] = present.map((key) => ({
    key,
    present: true,
    anim: opts.initial === false ? null : { from: 0, to: 1, t0: list[0].t },
    slot: 0,
  }));

  const mount = (key: string, at: number): Child => ({ key, present: true, anim: { from: 0, to: 1, t0: at }, slot: 0 });
  const exiting = () => rendered.filter((c) => !c.present);
  // Когда доиграет последний уходящий (Motion удаляет их разом).
  const doneAt = () => Math.max(...exiting().map((c) => (c.anim ? c.anim.t0 : 0) + D));
  const complete = (at: number) => {
    rendered = present.map((key) => rendered.find((c) => c.key === key) ?? mount(key, at));
  };
  const advance = (until: number) => {
    if (exiting().length > 0 && doneAt() <= until) complete(doneAt());
  };

  for (let i = 1; i < list.length; i++) {
    const e = list[i];
    advance(e.t);
    const next = e.keys;
    // Место в потоке на момент удаления (нужно только для popLayout).
    let flow = 0;
    for (const c of rendered) {
      const inFlow = c.present || opts.mode !== 'popLayout';
      if (c.present && !next.includes(c.key)) {
        c.present = false;
        c.anim = { from: valueAt(c.anim, e.t, D), to: 0, t0: e.t };
        c.slot = flow;
      } else if (!c.present && next.includes(c.key)) {
        c.present = true;
        c.anim = { from: valueAt(c.anim, e.t, D), to: 1, t0: e.t };
      }
      if (inFlow) flow++;
    }
    present = next;
    const leaving = exiting();
    if (leaving.length === 0) {
      complete(e.t);
      continue;
    }
    if (opts.mode === 'wait') {
      rendered = leaving;
      continue;
    }
    // Слияние как в исходнике: уходящие встают туда, где стояли относительно оставшихся.
    const merged: Child[] = present.map((key) => rendered.find((c) => c.key === key) ?? mount(key, e.t));
    let at = 0;
    let pushed = 0;
    for (const c of rendered) {
      const pi = present.indexOf(c.key);
      if (pi === -1) {
        merged.splice(at++, 0, c);
        pushed++;
      } else at = pi + pushed + 1;
    }
    rendered = merged;
  }
  advance(t);

  const out: PresenceItem[] = [];
  let flow = 0;
  for (const c of rendered) {
    const popped = !c.present && opts.mode === 'popLayout';
    const opacity = valueAt(c.anim, t, D);
    let phase: PresencePhase;
    if (c.present) phase = c.anim && t < c.anim.t0 + D && c.anim.to === 1 && c.anim.from !== 1 ? 'enter' : 'present';
    else phase = c.anim && t < c.anim.t0 + D ? 'exit' : 'held';
    out.push({ key: c.key, phase, opacity, popped, slot: popped ? c.slot : flow });
    if (!popped) flow++;
  }
  for (const key of present) {
    if (!rendered.some((c) => c.key === key)) out.push({ key, phase: 'queued', opacity: 0, popped: false, slot: -1 });
  }
  return out;
}

/** Ключи в состоянии React в момент t. */
export function stateAt(events: PresenceEvent[], t: number): string[] {
  let keys: string[] = [];
  for (const e of events) if (e.t <= t) keys = e.keys;
  return keys;
}
