import { describe, expect, it } from 'vitest';
import { createGameRuntime, createRecorder, gameTestGlobals, runGameHeadless } from './game';
import { runTests } from './harness';

describe('игровая среда', () => {
  it('requestAnimationFrame получает виртуальное время, колбэк — один раз', () => {
    const rt = createGameRuntime({ ctx: createRecorder(), width: 10, height: 10 });
    const raf = rt.globals.requestAnimationFrame as (cb: (t: number) => void) => number;
    const seen: number[] = [];
    const loop = (t: number) => {
      seen.push(t);
      if (seen.length < 3) raf(loop);
    };
    raf(loop);
    rt.frame(16);
    rt.frame(20);
    rt.frame(10);
    rt.frame(10);
    expect(seen).toEqual([16, 36, 46]);
    expect(rt.pending()).toBe(0);
    expect((rt.globals.performance as { now(): number }).now()).toBe(56);
  });

  it('runGame: фиксированный шаг, ровно 60 update за 60 кадров по 1000/60 мс, альфа в 0..1', () => {
    const rt = createGameRuntime({ ctx: createRecorder(), width: 10, height: 10 });
    const alphas: number[] = [];
    let updates = 0;
    (rt.globals.runGame as (o: object) => void)({ update: () => updates++, draw: (a: number) => alphas.push(a) });
    for (let i = 0; i < 61; i++) rt.frame(1000 / 60);
    // Первый кадр задаёт отсчёт (0 с), дальше 60 кадров по шагу
    expect(updates).toBe(60);
    expect(rt.stats().updates).toBe(60);
    expect(alphas.every((a) => a >= 0 && a < 1)).toBe(true);
  });

  it('runGame: 30 к/с — по два update на кадр, 144 к/с — иногда ноль; рывок обрезан maxFrame', () => {
    const counts = (frameMs: number[], opts = {}) => {
      const rt = createGameRuntime({ ctx: createRecorder(), width: 10, height: 10 });
      let n = 0;
      const per: number[] = [];
      (rt.globals.runGame as (o: object) => void)({ ...opts, update: () => n++, draw: () => per.push(n) });
      for (const ms of frameMs) rt.frame(ms);
      return per.map((v, i) => v - (per[i - 1] ?? 0));
    };
    expect(counts([0, 1000 / 30, 1000 / 30, 1000 / 30])).toEqual([0, 2, 2, 2]);
    expect(counts([0, 1000 / 144, 1000 / 144, 1000 / 144])).toEqual([0, 0, 0, 1]);
    expect(counts([0, 2000])).toEqual([0, 15]);
    expect(counts([0, 2000], { maxFrame: 0.1 })).toEqual([0, 6]);
  });

  it('ввод: keys, mouse, события, blur отпускает клавиши', () => {
    const rt = createGameRuntime({ ctx: createRecorder(), width: 10, height: 10 });
    const keys = rt.globals.keys as Set<string>;
    const events: string[] = [];
    (rt.globals.addEventListener as (t: string, f: (e: { code: string }) => void) => void)('keyup', (e) => events.push(e.code));
    rt.dispatch({ type: 'keydown', code: 'ArrowLeft', key: 'ArrowLeft' });
    rt.dispatch({ type: 'mousedown', x: 3, y: 4 });
    expect([...keys]).toEqual(['ArrowLeft']);
    expect(rt.globals.mouse).toEqual({ x: 3, y: 4, down: true });
    rt.dispatch({ type: 'blur' });
    expect(keys.size).toBe(0);
    expect(events).toEqual(['ArrowLeft']);
    expect((rt.globals.mouse as { down: boolean }).down).toBe(false);
  });

  it('холст-самописец: вызовы с состоянием кисти, save/restore', () => {
    const ctx = createRecorder(100, 50) as unknown as CanvasRenderingContext2D & { calls: { name: string; fillStyle: string }[] };
    ctx.fillStyle = 'red';
    ctx.save();
    ctx.fillStyle = 'blue';
    ctx.fillRect(1, 2, 3, 4);
    ctx.restore();
    ctx.arc(0, 0, 5, 0, Math.PI);
    expect(ctx.fillStyle).toBe('red');
    expect(ctx.canvas.width).toBe(100);
    expect(ctx.calls.map((c) => `${c.name}:${c.fillStyle}`)).toEqual(['save:red', 'fillRect:blue', 'restore:red', 'arc:red']);
  });

  it('runGameHeadless ловит ошибку в кадре и считает рисование', () => {
    const ok = runGameHeadless(`runGame({ update() {}, draw() { ctx.fillRect(0, 0, 1, 1); } });`);
    expect(ok.error).toBeUndefined();
    expect(ok.drawCalls).toBeGreaterThan(100);
    const bad = runGameHeadless(`addEventListener('keydown', (e) => { if (e.code === 'Space') nope(); }); requestAnimationFrame(() => ctx.fillRect(0,0,1,1));`);
    expect(bad.error).toMatch(/ReferenceError/);
  });

  it('тесты env game: advance и press доступны коду ученика', async () => {
    const res = await runTests(
      `let x = 0; runGame({ update(dt) { if (keys.has('ArrowRight')) x += 60 * dt; } });`,
      `it('едет', () => { advance(0); press('ArrowRight'); advance(1000 / 60, 60); expect(Math.round(x)).toBe(60); expect(stats().updates).toBe(60); });`,
      { extraGlobals: gameTestGlobals() },
    );
    expect(res.tests?.[0]).toMatchObject({ passed: true });
  });
});
