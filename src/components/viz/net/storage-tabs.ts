/** Модель «один сайт, несколько вкладок»: общий localStorage, свой sessionStorage, событие storage. */

export type Area = 'local' | 'session';
export type Op = { tab: number; area: Area; kind: 'set' | 'remove' | 'clear'; key?: string; value?: string };
export type StorageEventRec = { key: string | null; oldValue: string | null; newValue: string | null; area: Area };

export type TabsState = {
  local: [string, string][];
  session: [string, string][][];
  logs: StorageEventRec[][];
};

export type OpResult = {
  state: TabsState;
  /** изменилось ли хранилище (иначе событий нет) */
  changed: boolean;
  /** какие вкладки получили событие */
  receivers: number[];
  event: StorageEventRec | null;
  /** почему событий нет, если их нет */
  silentReason: string | null;
};

export function initTabs(n: number): TabsState {
  return { local: [], session: Array.from({ length: n }, () => []), logs: Array.from({ length: n }, () => []) };
}

function apply(map: [string, string][], op: Op): { next: [string, string][]; event: StorageEventRec | null; reason: string | null } {
  const m = new Map(map);
  if (op.kind === 'clear') {
    if (m.size === 0) return { next: map, event: null, reason: 'хранилище и так пустое — clear() ничего не меняет' };
    return { next: [], event: { key: null, oldValue: null, newValue: null, area: op.area }, reason: null };
  }
  const key = String(op.key ?? '');
  const old = m.has(key) ? m.get(key)! : null;
  if (op.kind === 'remove') {
    if (old === null) return { next: map, event: null, reason: `ключа «${key}» нет — removeItem ничего не меняет` };
    m.delete(key);
    return { next: [...m], event: { key, oldValue: old, newValue: null, area: op.area }, reason: null };
  }
  const value = String(op.value ?? '');
  if (old === value) return { next: map, event: null, reason: `в «${key}» уже лежит "${value}" — значение не изменилось` };
  m.set(key, value);
  return { next: [...m], event: { key, oldValue: old, newValue: value, area: op.area }, reason: null };
}

export function runOp(state: TabsState, op: Op): OpResult {
  if (op.area === 'local') {
    const { next, event, reason } = apply(state.local, op);
    if (!event) return { state, changed: false, receivers: [], event: null, silentReason: reason };
    const receivers = state.logs.map((_, i) => i).filter((i) => i !== op.tab);
    const logs = state.logs.map((log, i) => (receivers.includes(i) ? [...log, event] : log));
    return { state: { ...state, local: next, logs }, changed: true, receivers, event, silentReason: null };
  }
  const { next, event, reason } = apply(state.session[op.tab], op);
  if (!event) return { state, changed: false, receivers: [], event: null, silentReason: reason };
  const session = state.session.map((s, i) => (i === op.tab ? next : s));
  return {
    state: { ...state, session },
    changed: true,
    receivers: [],
    event,
    silentReason: 'sessionStorage у каждой вкладки свой — другим вкладкам нечего сообщать',
  };
}
