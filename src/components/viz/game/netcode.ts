// Модель урока 43/17 (сетевая игра): авторитетный сервер с тиками, клиент A с предсказанием и сверкой,
// клиент B видит A через буфер интерполяции, сервер перематывает время для попаданий.
// Всё детерминировано: потери и разброс задержки берутся из mulberry32 по зерну, ввод A — по сценарию.
// Мир одномерный: x — позиция A в коридоре [min, max]; так на графике «время → x» видна каждая задержка.

export interface NetConfig {
  rtt: number; // круговая задержка, мс; в одну сторону — rtt / 2 (плюс разброс)
  jitter: number; // разброс задержки каждого пакета: ± мс
  loss: number; // доля потерянных пакетов (вводов и снапшотов), 0…1
  clientTick: number; // клиент шлёт ввод каждые clientTick мс
  serverTick: number; // сервер обрабатывает ввод раз в serverTick мс
  snapEvery: number; // снапшот — каждый snapEvery-й тик сервера
  redundancy: number; // сколько прошлых вводов повторять в каждом пакете
  interpDelay: number; // на сколько мс в прошлом B показывает чужих
  seed: number;
  speed: number; // пикселей в секунду
  duration: number;
  start: number;
  min: number;
  max: number;
  shotAt: number; // когда B стреляет в A
  hitR: number; // полуширина хитбокса
  maxRewind: number; // сервер не перематывает дальше, мс
}

export const NET_DEFAULTS: NetConfig = {
  rtt: 100,
  jitter: 0,
  loss: 0,
  clientTick: 25,
  serverTick: 50,
  snapEvery: 1,
  redundancy: 0,
  interpDelay: 100,
  seed: 1,
  speed: 200,
  duration: 2400,
  start: 100,
  min: 0,
  max: 400,
  shotAt: 1400,
  hitR: 8,
  maxRewind: 300,
};

export function mulberry32(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Сценарий ввода A: 0,1–0,8 с вправо, 1,1–1,7 с влево, остальное — стоит. */
export function scriptInput(t: number): -1 | 0 | 1 {
  if (t >= 100 && t < 800) return 1;
  if (t >= 1100 && t < 1700) return -1;
  return 0;
}

export const move = (x: number, input: number, step: number, min: number, max: number) => Math.min(max, Math.max(min, x + input * step));

export type PacketKind = 'input' | 'snapA' | 'snapB' | 'shot';
export interface Packet {
  id: number;
  kind: PacketKind;
  sent: number;
  arrive: number;
  lost: boolean;
  seq: number; // ввод: номер тика клиента; снапшот: номер тика сервера
  x: number; // снапшот: позиция A; выстрел: куда целился B
  ack: number; // снапшот: последний обработанный ввод
  inputs: [number, number][]; // ввод: пары [seq, -1 | 0 | 1], по возрастанию seq
}

export interface ServerState {
  m: number;
  t: number;
  x: number;
  ack: number;
  applied: number[]; // какие вводы применены на этом тике
}

export interface ClientPoint {
  t: number;
  x: number;
  kind: 'tick' | 'snap' | 'stale';
  pending: number; // неподтверждённых вводов после события
  ack: number;
  jump: number; // снапшот: на сколько сдвинулась позиция (сверка, «рывок»)
}

export type ClientMode = 'wait' | 'predict' | 'reconcile';

export interface LagResult {
  shotAt: number;
  aim: number;
  renderTime: number;
  arrive: number;
  evalT: number;
  xNow: number;
  distNow: number;
  hitNow: boolean;
  rewindT: number;
  xRewind: number;
  distRewind: number;
  hitRewind: boolean;
}

export interface Sim {
  cfg: NetConfig;
  step: number;
  inputs: number[];
  ideal: number[]; // позиция после вводов 0…n — «где игрок хочет быть»
  packets: Packet[];
  server: ServerState[];
  client: Record<ClientMode, ClientPoint[]>;
  bRaw: { t: number; x: number }[]; // B без интерполяции: последний пришедший снапшот
  bRecv: Packet[]; // снапшоты, дошедшие до B, по времени прихода
  lag: LagResult;
}

export function simulate(c: Partial<NetConfig> = {}): Sim {
  const cfg = { ...NET_DEFAULTS, ...c };
  const Tc = cfg.clientTick;
  const Ts = cfg.serverTick;
  const step = (cfg.speed * Tc) / 1000;
  const mv = (x: number, i: number) => move(x, i, step, cfg.min, cfg.max);
  const nC = Math.floor(cfg.duration / Tc) + 1;
  const nS = Math.floor(cfg.duration / Ts) + 1;

  const inputs = Array.from({ length: nC }, (_, n) => scriptInput(n * Tc));
  const ideal: number[] = [];
  inputs.reduce((x, i) => (ideal.push(mv(x, i)), mv(x, i)), cfg.start);

  // три независимых потока случайности: вводы A, снапшоты к A, снапшоты к B; на пакет — ровно два числа
  const rIn = mulberry32(cfg.seed * 7 + 1);
  const rA = mulberry32(cfg.seed * 7 + 2);
  const rB = mulberry32(cfg.seed * 7 + 3);
  const fate = (r: () => number) => {
    const lost = r() < cfg.loss;
    const j = (r() * 2 - 1) * cfg.jitter;
    return { lost, delay: Math.max(1, Math.round(cfg.rtt / 2 + j)) };
  };

  const packets: Packet[] = [];
  const add = (p: Omit<Packet, 'id'>) => {
    const q = { ...p, id: packets.length };
    packets.push(q);
    return q;
  };

  for (let n = 0; n < nC; n++) {
    const f = fate(rIn);
    const carried: [number, number][] = [];
    for (let k = Math.max(0, n - cfg.redundancy); k <= n; k++) carried.push([k, inputs[k]]);
    add({ kind: 'input', sent: n * Tc, arrive: n * Tc + f.delay, lost: f.lost, seq: n, x: 0, ack: -1, inputs: carried });
  }

  // сервер: на тике m берёт все дошедшие вводы, по возрастанию seq, каждый — один раз
  const inbox = packets.filter((p) => p.kind === 'input' && !p.lost).sort((a, b) => a.arrive - b.arrive || a.seq - b.seq);
  let ptr = 0;
  let x = cfg.start;
  let last = -1;
  const server: ServerState[] = [];
  for (let m = 0; m < nS; m++) {
    const t = m * Ts;
    const pairs: [number, number][] = [];
    while (ptr < inbox.length && inbox[ptr].arrive <= t) pairs.push(...inbox[ptr++].inputs);
    pairs.sort((a, b) => a[0] - b[0]);
    const applied: number[] = [];
    for (const [s, i] of pairs)
      if (s > last) {
        x = mv(x, i);
        last = s;
        applied.push(s);
      }
    server.push({ m, t, x, ack: last, applied });
    if (m % cfg.snapEvery === 0) {
      const fa = fate(rA);
      add({ kind: 'snapA', sent: t, arrive: t + fa.delay, lost: fa.lost, seq: m, x, ack: last, inputs: [] });
      const fb = fate(rB);
      add({ kind: 'snapB', sent: t, arrive: t + fb.delay, lost: fb.lost, seq: m, x, ack: last, inputs: [] });
    }
  }

  // клиент A: события по времени; при равном времени снапшот раньше тика
  const snapsA = packets.filter((p) => p.kind === 'snapA' && !p.lost);
  type Ev = { t: number; snap?: Packet; n?: number };
  const evs: Ev[] = [...snapsA.map((s) => ({ t: s.arrive, snap: s })), ...inputs.map((_, n) => ({ t: n * Tc, n }))];
  evs.sort((a, b) => a.t - b.t || (a.snap ? 0 : 1) - (b.snap ? 0 : 1) || (a.snap && b.snap ? a.snap.seq - b.snap.seq : 0));
  const runClient = (mode: ClientMode): ClientPoint[] => {
    let cx = cfg.start;
    let pending: [number, number][] = [];
    let lastSnap = -1;
    let ack = -1;
    const out: ClientPoint[] = [];
    for (const e of evs) {
      if (e.snap) {
        const s = e.snap;
        if (s.seq <= lastSnap) {
          out.push({ t: e.t, x: cx, kind: 'stale', pending: pending.length, ack, jump: 0 });
          continue;
        }
        lastSnap = s.seq;
        ack = s.ack;
        const before = cx;
        pending = pending.filter(([q]) => q > s.ack);
        cx = s.x;
        if (mode === 'reconcile') for (const [, i] of pending) cx = mv(cx, i);
        out.push({ t: e.t, x: cx, kind: 'snap', pending: pending.length, ack, jump: cx - before });
      } else {
        const n = e.n!;
        pending.push([n, inputs[n]]);
        if (mode !== 'wait') cx = mv(cx, inputs[n]);
        out.push({ t: e.t, x: cx, kind: 'tick', pending: pending.length, ack, jump: 0 });
      }
    }
    return out;
  };
  const client = { wait: runClient('wait'), predict: runClient('predict'), reconcile: runClient('reconcile') };

  // клиент B
  const bRecv = packets.filter((p) => p.kind === 'snapB' && !p.lost).sort((a, b) => a.arrive - b.arrive || a.seq - b.seq);
  const bRaw: { t: number; x: number }[] = [];
  let bLast = -1;
  for (const s of bRecv)
    if (s.seq > bLast) {
      bLast = s.seq;
      bRaw.push({ t: s.arrive, x: s.x });
    }

  const sim: Sim = { cfg, step, inputs, ideal, packets, server, client, bRaw, bRecv, lag: null as unknown as LagResult };

  // выстрел B: целится туда, где видит A (с интерполяцией); пакет выстрела не теряется
  const aim = bInterp(sim, cfg.shotAt).x;
  const renderTime = renderTimeAt(cfg, cfg.shotAt);
  const arrive = cfg.shotAt + Math.round(cfg.rtt / 2);
  const evalM = Math.min(server.length - 1, Math.ceil(arrive / Ts));
  const evalT = evalM * Ts;
  const xNow = server[evalM].x;
  const rewindT = Math.max(renderTime, evalT - cfg.maxRewind);
  const xRewind = serverAt(sim, rewindT);
  const distNow = Math.abs(xNow - aim);
  const distRewind = Math.abs(xRewind - aim);
  sim.lag = {
    shotAt: cfg.shotAt,
    aim,
    renderTime,
    arrive,
    evalT,
    xNow,
    distNow,
    hitNow: distNow <= cfg.hitR,
    rewindT,
    xRewind,
    distRewind,
    hitRewind: distRewind <= cfg.hitR,
  };
  add({ kind: 'shot', sent: cfg.shotAt, arrive, lost: false, seq: 0, x: aim, ack: -1, inputs: [] });
  return sim;
}

/** Последнее значение ступенчатого ряда на момент t (точки по возрастанию t). */
export function stepAt<T extends { t: number }>(pts: T[], t: number): T | null {
  let lo = 0;
  let hi = pts.length - 1;
  let ans = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].t <= t) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans < 0 ? null : pts[ans];
}

/** Позиция A на сервере в момент t по истории тиков — с интерполяцией между тиками (для перемотки). */
export function serverAt(sim: Sim, t: number): number {
  const s = sim.server;
  if (t <= s[0].t) return s[0].x;
  if (t >= s[s.length - 1].t) return s[s.length - 1].x;
  const i = Math.floor(t / sim.cfg.serverTick);
  const a = s[i];
  const b = s[i + 1];
  return a.x + ((b.x - a.x) * (t - a.t)) / (b.t - a.t);
}

/** Сервер «сейчас» (ступенькой: состояние последнего тика). */
export const serverNow = (sim: Sim, t: number) => stepAt(sim.server, t)?.x ?? sim.cfg.start;

/** Что видит A в момент t в выбранном режиме. */
export const clientAt = (sim: Sim, mode: ClientMode, t: number) => stepAt(sim.client[mode], t);

/** Где игрок хочет быть: его вводы применены мгновенно. */
export const idealAt = (sim: Sim, t: number) => {
  const n = Math.floor(t / sim.cfg.clientTick);
  return n < 0 ? sim.cfg.start : sim.ideal[Math.min(n, sim.ideal.length - 1)];
};

export type InterpState = 'interp' | 'hold' | 'early' | 'empty';

/** Время отрисовки чужих у B: оценка времени сервера (t − rtt/2) минус задержка интерполяции. */
export const renderTimeAt = (cfg: NetConfig, t: number) => t - cfg.rtt / 2 - cfg.interpDelay;

/** B: показываем A в момент renderTime по снапшотам, дошедшим к моменту t. */
export function bInterp(sim: Sim, t: number): { x: number; state: InterpState; a: Packet | null; b: Packet | null; renderTime: number; buffered: number } {
  const rt = renderTimeAt(sim.cfg, t);
  const Ts = sim.cfg.serverTick;
  let a: Packet | null = null;
  let b: Packet | null = null;
  let buffered = 0;
  for (const s of sim.bRecv) {
    if (s.arrive > t) break;
    const st = s.seq * Ts;
    if (st <= rt && (!a || s.seq > a.seq)) a = s;
    if (st >= rt && (!b || s.seq < b.seq)) b = s;
    if (st > rt) buffered++;
  }
  if (a && b) {
    const ta = a.seq * Ts;
    const tb = b.seq * Ts;
    const x = tb === ta ? a.x : a.x + ((b.x - a.x) * (rt - ta)) / (tb - ta);
    return { x, state: 'interp', a, b, renderTime: rt, buffered };
  }
  if (a) return { x: a.x, state: 'hold', a, b, renderTime: rt, buffered };
  if (b) return { x: b.x, state: 'early', a, b, renderTime: rt, buffered };
  return { x: sim.cfg.start, state: 'empty', a, b, renderTime: rt, buffered };
}

/** B без интерполяции: последний пришедший (самый новый) снапшот. */
export const bRawAt = (sim: Sim, t: number) => stepAt(sim.bRaw, t)?.x ?? sim.cfg.start;

/** Сводка до момента t: сколько пакетов отправлено и потеряно, сколько было сверок с рывком. */
export function countsAt(sim: Sim, t: number, mode: ClientMode) {
  let sent = 0;
  let lost = 0;
  for (const p of sim.packets)
    if (p.kind !== 'shot' && p.sent <= t) {
      sent++;
      if (p.lost) lost++;
    }
  let jumps = 0;
  let maxJump = 0;
  for (const p of sim.client[mode]) {
    if (p.t > t) break;
    if (p.kind === 'snap' && Math.abs(p.jump) > 1e-9) {
      jumps++;
      maxJump = Math.max(maxJump, Math.abs(p.jump));
    }
  }
  return { sent, lost, jumps, maxJump };
}
