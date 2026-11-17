import { describe, expect, it } from 'vitest';
import * as ex from '../../../../content/43-gamedev/17-multiplayer.ex';
import { bInterp, clientAt, countsAt, idealAt, renderTimeAt, serverNow, simulate, type Sim } from './netcode';

// Решения задач урока — тот же код, что видит ученик. Достаём функции и сверяем с моделью визуализации.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const load = (code: string, names: string[]): any => new Function(`${code}\nreturn { ${names.join(', ')} };`)();
const sol = {
  lat: load(ex.latencyTask.solution, ['confirmDelay', 'serverUpload']),
  server: load(ex.serverTask.solution, ['createServer']),
  pred: load(ex.predictorTask.solution, ['createPredictor']),
  interp: load(ex.interpTask.solution, ['createInterpolator']),
  lag: load(ex.lagCompTask.solution, ['createHistory', 'checkHit']),
};

const CONFIGS = [
  {},
  { rtt: 150 },
  { rtt: 200, jitter: 40, seed: 3 },
  { loss: 0.2 },
  { loss: 0.2, redundancy: 3 },
  { loss: 0.3, jitter: 30, snapEvery: 2, seed: 7 },
  { rtt: 0 },
  { rtt: 280, loss: 0.1, snapEvery: 4, interpDelay: 50, seed: 2 },
];

describe('числа из текста урока', () => {
  it('ждать сервер: первое движение через RTT (+ ожидание тика)', () => {
    const s = simulate();
    expect(s.client.wait.find((p) => p.x !== 100)!.t).toBe(200);
    expect(simulate({ rtt: 150 }).client.wait.find((p) => p.x !== 100)!.t).toBe(275);
    expect(sol.lat.confirmDelay(100, 100, 50)).toBe(100);
    expect(sol.lat.confirmDelay(100, 150, 50)).toBe(175);
  });
  it('таблица t → x при RTT 100', () => {
    const s = simulate();
    const row = (t: number) => [idealAt(s, t), serverNow(s, t), clientAt(s, 'wait', t)!.x, clientAt(s, 'predict', t)!.x, clientAt(s, 'reconcile', t)!.x];
    expect(row(150)).toEqual([115, 105, 100, 105, 115]);
    expect(row(200)).toEqual([125, 115, 105, 110, 125]);
    expect(row(300)).toEqual([145, 135, 125, 130, 145]);
    expect(row(800)).toEqual([240, 235, 225, 225, 240]);
    expect(clientAt(s, 'reconcile', 300)!.pending).toBe(4);
  });
  it('предсказание без сверки: рывок назад на 10 px в 150 мс; со сверкой рывков нет', () => {
    const s = simulate();
    const j = s.client.predict.find((p) => p.kind === 'snap' && p.jump !== 0)!;
    expect([j.t, j.jump, j.x]).toEqual([150, -10, 100]);
    expect(countsAt(s, 2400, 'predict')).toMatchObject({ jumps: 8, maxJump: 10 });
    for (const c of [{}, { rtt: 200 }, { snapEvery: 4 }, { jitter: 30, seed: 4 }]) expect(countsAt(simulate(c), 2400, 'reconcile').jumps).toBe(0);
  });
  it('потери 20 %: сервер потерял шаги навсегда; повтор 3 вводов — всё дошло', () => {
    const a = simulate({ loss: 0.2 });
    expect(countsAt(a, 2400, 'reconcile')).toMatchObject({ lost: 34, jumps: 12, maxJump: 10 });
    expect([serverNow(a, 2400), idealAt(a, 2400)]).toEqual([105, 120]);
    const b = simulate({ loss: 0.2, redundancy: 3 });
    expect(countsAt(b, 2400, 'reconcile').jumps).toBe(0);
    expect(serverNow(b, 2400)).toBe(120);
  });
  it('интерполяция: B видит момент t − 50 − 100; буфер 50 против 100 при потерях 25 %', () => {
    const s = simulate();
    expect(renderTimeAt(s.cfg, 1400)).toBe(1250);
    expect(bInterp(s, 1400).x).toBe(215);
    const holds = (sim: Sim) => {
      let h = 0;
      for (let t = 0; t <= 2400; t += 5) if (bInterp(sim, t).state === 'hold') h += 5;
      return h;
    };
    expect(holds(simulate({ loss: 0.25, interpDelay: 100 }))).toBe(235);
    expect(holds(simulate({ loss: 0.25, interpDelay: 50 }))).toBe(565);
    expect(holds(s)).toBe(0);
  });
  it('перемотка: без неё промах на 40 px, с ней попадание', () => {
    expect(simulate().lag).toMatchObject({ aim: 215, renderTime: 1250, evalT: 1450, xNow: 175, distNow: 40, hitNow: false, xRewind: 215, hitRewind: true });
  });
  it('трафик: 64 000 байт/с на 16 игроков, 993 280 на 64', () => {
    expect(sol.lat.serverUpload(16, 12, 8, 20)).toBe(64000);
    expect(sol.lat.serverUpload(64, 12, 8, 20)).toBe(993280);
  });
});

describe('решения задач — как модель', () => {
  it('createServer: те же снапшоты на всех настройках', () => {
    for (const c of CONFIGS) {
      const s = simulate(c);
      const srv = sol.server.createServer({ start: s.cfg.start, step: s.step, min: s.cfg.min, max: s.cfg.max });
      for (const p of s.packets) if (p.kind === 'input' && !p.lost) srv.receive({ arrive: p.arrive, inputs: p.inputs });
      for (const st of s.server) {
        const snap = srv.tick(st.t);
        expect([snap.x, snap.ack]).toEqual([st.x, st.ack]);
      }
    }
  });
  it('createPredictor: та же позиция после каждого события', () => {
    for (const c of CONFIGS) {
      const s = simulate(c);
      const p = sol.pred.createPredictor({ start: s.cfg.start, step: s.step, min: s.cfg.min, max: s.cfg.max, redundancy: s.cfg.redundancy });
      const snaps = new Map(s.packets.filter((q) => q.kind === 'snapA' && !q.lost).map((q) => [`${q.arrive}:${q.ack}:${q.seq}`, q]));
      for (const e of s.client.reconcile) {
        if (e.kind === 'tick') {
          const n = Math.round(e.t / s.cfg.clientTick);
          const pk = p.input(s.inputs[n]);
          const model = s.packets.find((q) => q.kind === 'input' && q.seq === n)!;
          if (s.cfg.redundancy === 0) expect(pk.inputs).toEqual(model.inputs);
        } else {
          const q = [...snaps.values()].find((v) => v.arrive === e.t && (e.kind === 'stale' || v.ack === e.ack))!;
          snaps.delete(`${q.arrive}:${q.ack}:${q.seq}`);
          expect(p.onSnapshot({ tick: q.seq, x: q.x, ack: q.ack })).toBe(e.kind === 'snap');
        }
        expect(p.x).toBeCloseTo(e.x, 9);
        expect(p.pending).toBe(e.pending);
      }
    }
  });
  it('createInterpolator: та же позиция каждые 5 мс', () => {
    for (const c of CONFIGS) {
      const s = simulate(c);
      const it = sol.interp.createInterpolator(s.cfg.interpDelay);
      let k = 0;
      for (let t = 0; t <= s.cfg.duration; t += 5) {
        while (k < s.bRecv.length && s.bRecv[k].arrive <= t) {
          const q = s.bRecv[k++];
          it.push({ t: q.seq * s.cfg.serverTick, x: q.x });
        }
        const a = it.sample(t - s.cfg.rtt / 2);
        const b = bInterp(s, t);
        if (b.state === 'empty') expect(a.state).toBe('empty');
        else expect(a.x).toBeCloseTo(b.x, 9);
      }
    }
  });
  it('createHistory + checkHit: та же перемотка', () => {
    for (const c of CONFIGS) {
      const s = simulate(c);
      const h = sol.lag.createHistory(1000);
      for (const st of s.server) if (st.t <= s.lag.evalT) h.record(st.t, st.x);
      const L = s.lag;
      const r = sol.lag.checkHit(h, { renderTime: L.renderTime, aimX: L.aim }, L.evalT, { radius: s.cfg.hitR, maxRewind: s.cfg.maxRewind });
      expect(r.x).toBeCloseTo(L.xRewind, 9);
      expect(r.hit).toBe(L.hitRewind);
      const n = sol.lag.checkHit(h, { renderTime: L.renderTime, aimX: L.aim }, L.evalT, { radius: s.cfg.hitR, maxRewind: 0 });
      expect(n.x).toBe(L.xNow);
    }
  });
});
