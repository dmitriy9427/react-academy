import { describe, expect, it } from 'vitest';
import { createGameRuntime, createRecorder } from '../../../engine/game';
import { explainFrame, simulateFixedStep, type StepParams } from './fixedstep';

const base: StepParams = { displayHz: 60, jitter: false, stepHz: 60, spike: false, clamp: true, updateCost: 0, frames: 20 };

describe('FixedStepViz: модель', () => {
  it('60 Гц экран, шаг 1/60: по одному update на кадр, alpha ≈ 0', () => {
    const { frames } = simulateFixedStep(base);
    expect(frames.slice(1).every((f) => f.updates === 1)).toBe(true);
    expect(frames[0].updates).toBe(0);
  });

  it('144 Гц: update примерно в 2 кадрах из 5, сумма за секунду — 60', () => {
    const { frames } = simulateFixedStep({ ...base, displayHz: 144, frames: 145 });
    expect(frames.slice(1, 6).map((f) => f.updates)).toEqual([0, 0, 1, 0, 1]);
    expect(frames.reduce((s, f) => s + f.updates, 0)).toBe(60);
  });

  it('совпадает с runGame среды на тех же кадрах', () => {
    const p = { ...base, displayHz: 144, jitter: true, stepHz: 30, spike: true, frames: 30 };
    const model = simulateFixedStep(p).frames.map((f) => f.updates);
    const rt = createGameRuntime({ ctx: createRecorder(), width: 1, height: 1 });
    let n = 0;
    const per: number[] = [];
    (rt.globals.runGame as (o: object) => void)({ step: 1 / 30, update: () => n++, draw: () => per.push(n) });
    for (const f of simulateFixedStep(p).frames) rt.frame(f.dt);
    expect(per.map((v, i) => v - (per[i - 1] ?? 0))).toEqual(model);
  });

  it('рывок 300 мс: с ограничением 250 мс — 15 update, без — 19', () => {
    const on = simulateFixedStep({ ...base, spike: true }).frames[6];
    const off = simulateFixedStep({ ...base, spike: true, clamp: false }).frames[6];
    expect(on.dt).toBeCloseTo(316.67, 1);
    expect(on.updates).toBe(15);
    expect(off.updates).toBe(19);
  });

  it('update дороже шага: без ограничения — спираль, с ограничением — отставание растёт, но кадр конечный', () => {
    const spiral = simulateFixedStep({ ...base, clamp: false, updateCost: 20, frames: 40 });
    expect(spiral.spiral).toBe(true);
    const clamped = simulateFixedStep({ ...base, clamp: true, updateCost: 20, frames: 40 });
    expect(clamped.spiral).toBe(false);
    expect(Math.max(...clamped.frames.map((f) => f.updates))).toBeLessThanOrEqual(16);
  });

  it('дешёвый update (5 мс) не мешает: по одному update на кадр', () => {
    const { frames } = simulateFixedStep({ ...base, updateCost: 5 });
    expect(frames.slice(1).every((f) => f.updates === 1 && f.dt < 17)).toBe(true);
  });

  it('пояснение кадра', () => {
    const { frames, step } = simulateFixedStep({ ...base, displayHz: 144 });
    expect(explainFrame(frames[3], step, true)).toBe(
      'Кадр 3: t = 20,8 мс, dt = 6,9 мс. Аккумулятор 13,9 + 6,9 = 20,8 мс → 1 × update по 16,7 мс (−16,7) → осталось 4,2 мс, alpha = 0,25.',
    );
  });
});
