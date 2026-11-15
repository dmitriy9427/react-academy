// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import gsap from 'gsap';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
import { K, physicsAt, planThrow, throwAt, type ThrowOpts } from './throw';

gsap.registerPlugin(InertiaPlugin);
gsap.defaults({ lazy: false });

/** Настоящий плагин: длительность, конец и положения на долях времени. */
function real(x: number, v: number, o: ThrowOpts, at: number[] = []) {
  const target = { x };
  const prop: Record<string, unknown> = { velocity: v };
  if (o.max !== undefined) prop.max = o.max;
  if (o.snap) prop.end = o.snap;
  const inertia: Record<string, unknown> = { x: prop, resistance: o.resistance };
  if (o.minDuration !== undefined || o.maxDuration !== undefined || o.overshoot !== undefined) {
    inertia.duration = { min: o.minDuration, max: o.maxDuration, ...(o.overshoot !== undefined ? { overshoot: o.overshoot } : {}) };
  }
  const tween = gsap.to(target, { inertia } as gsap.TweenVars);
  tween.progress(0.001);
  const duration = tween.duration();
  const points = at.map((p) => {
    tween.progress(p);
    return target.x;
  });
  tween.progress(1);
  tween.kill();
  return { duration, end: target.x, points };
}

describe('throw: модель InertiaPlugin', () => {
  it('таблица урока 34/09 (resistance 1000, рамки 0.2–2)', () => {
    const rows: [number, number, number][] = [
      [100, 0.2, 5.39],
      [500, 0.5, 67.39],
      [1000, 1, 269.55],
      [2000, 2, 1078.2],
      [5000, 2, 2695.51],
    ];
    for (const [v, d, path] of rows) {
      const p = planThrow(0, v, { resistance: 1000, maxDuration: 2 });
      expect(p.duration).toBeCloseTo(d, 6);
      expect(p.end).toBeCloseTo(path, 2);
    }
    expect(K).toBeCloseTo(0.26955, 5);
  });

  it('граница и привязка: примеры из урока', () => {
    const bound = planThrow(0, 1000, { resistance: 500, max: 300 });
    expect(bound.natural).toBeCloseTo(539.1, 1);
    expect(bound.end).toBeCloseTo(300, 6);
    expect(bound.duration).toBeCloseTo(2, 6);
    const snap = planThrow(0, 1000, { resistance: 500, snap: [0, 200, 400, 600] });
    expect(snap.target).toBe(600);
    expect(snap.duration).toBeCloseTo(2.226, 3);
  });

  it('крайние случаи: медленный бросок в границу, ничья между точками', () => {
    const slow: ThrowOpts = { resistance: 100, max: 1 };
    const s = planThrow(0, 30, slow);
    expect(s.duration).toBeCloseTo(0.2 + 9.8 * 0.1, 6);
    expect(s.duration).toBeCloseTo(real(0, 30, slow).duration, 6);
    // естественный конец ровно посередине между 400 и 600: v · 1 · K = 500
    const tie: ThrowOpts = { resistance: 500 / K, snap: [400, 600] };
    const t = planThrow(0, 500 / K, tie);
    expect(t.natural).toBeCloseTo(500, 9);
    expect(t.target).toBe(real(0, 500 / K, tie).end);
  });

  it('школьная физика: v²/(2a)', () => {
    expect(physicsAt(0, 1000, 1000, 5)).toBeCloseTo(500, 6);
    expect(physicsAt(0, 1000, 1000, 0.5)).toBeCloseTo(375, 6);
  });

  it('совпадает с настоящим плагином на случайных бросках', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const at = [0.05, 0.3, 0.7];
    for (let i = 0; i < 300; i++) {
      const v = Math.round((rnd() * 2 - 0.3) * 6000);
      const o: ThrowOpts = { resistance: 100 + Math.round(rnd() * 2900) };
      if (rnd() < 0.5) o.maxDuration = rnd() < 0.5 ? 2 : 10;
      if (rnd() < 0.3) o.minDuration = rnd() < 0.5 ? 0 : 0.5;
      if (rnd() < 0.4) o.max = Math.round(rnd() * 1500);
      if (rnd() < 0.4) {
        const step = 100 + Math.round(rnd() * 500);
        o.snap = Array.from({ length: 12 }, (_, k) => k * step);
      }
      if (rnd() < 0.2) o.overshoot = rnd() < 0.5 ? 0 : 0.2;
      const r = real(0, v, o, at);
      const m = planThrow(0, v, o);
      const msg = JSON.stringify({ v, o });
      expect(m.duration, msg).toBeCloseTo(r.duration, 4);
      expect(m.end, msg).toBeCloseTo(r.end, 2);
      at.forEach((p, k) => expect(throwAt(0, m, p * m.duration), msg).toBeCloseTo(r.points[k], 2));
    }
  });
});
