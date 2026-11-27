import { describe, expect, it } from 'vitest';
import { createGameRuntime, createRecorder, diffImage, gameTestGlobals, runGameHeadless } from './game';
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

  it('runGameHeadless: у сцены есть Path2D, DOMMatrix, градиенты, OffscreenCanvas и drawImage (как в воркере)', () => {
    const res = runGameHeadless(`
      const sheet = new OffscreenCanvas(64, 16);
      const s = sheet.getContext('2d');
      s.fillStyle = s.createLinearGradient(0, 0, 64, 0);
      s.fillStyle.addColorStop(0, 'gold');
      s.fillRect(0, 0, 64, 16);
      const p = new Path2D();
      p.rect(0, 0, 10, 10);
      runGame({ update() {}, draw() {
        ctx.setTransform(new DOMMatrix().translate(5, 5));
        ctx.fillStyle = ctx.createRadialGradient(5, 5, 0, 5, 5, 5);
        ctx.fillStyle.addColorStop(1, 'red');
        ctx.fill(p);
        ctx.fillStyle = ctx.createPattern(sheet, 'repeat-x');
        ctx.drawImage(sheet, 16, 0, 16, 16, 0, 0, 32, 32);
        new ImageData(1, 1);
      } });`);
    expect(res.error).toBeUndefined();
    expect(res.drawCalls).toBe(180 * 5); // пять вызовов в кадре: setTransform, градиент, fill, узор, drawImage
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

describe('autoplay: автопилот демо', () => {
  const make = () => {
    const ctx = createRecorder();
    const rt = createGameRuntime({ ctx, width: 480, height: 270 });
    const g = rt.globals as { autoplay: (s: unknown[], o?: { loop?: number }) => void; keys: Set<string>; mouse: { x: number; y: number; down: boolean }; addEventListener: (t: string, f: (e: { code?: string }) => void) => void };
    return { rt, g };
  };
  it('нажимает и отпускает клавиши по сценарию, события keydown/keyup доходят до слушателей', () => {
    const { rt, g } = make();
    const seen: string[] = [];
    g.addEventListener('keydown', (e) => seen.push('down ' + e.code));
    g.addEventListener('keyup', (e) => seen.push('up ' + e.code));
    g.autoplay([[0, 'down', 'ArrowRight'], [0.5, 'up', 'ArrowRight']], { loop: 0 });
    rt.frame(16);
    expect(g.keys.has('ArrowRight')).toBe(true);
    for (let i = 0; i < 40; i++) rt.frame(16);
    expect(g.keys.has('ArrowRight')).toBe(false);
    expect(seen).toEqual(['down ArrowRight', 'up ArrowRight']);
  });
  it('tap отпускает клавишу через 0,05 с, click — кнопку мыши; круг повторяется', () => {
    const { rt, g } = make();
    g.autoplay([[0.1, 'tap', 'Space'], [0.2, 'click', 100, 50]], { loop: 1 });
    rt.frame(110);
    expect(g.keys.has('Space')).toBe(true);
    rt.frame(60);
    expect(g.keys.has('Space')).toBe(false);
    rt.frame(40);
    expect(g.mouse).toEqual({ x: 100, y: 50, down: true });
    rt.frame(60);
    expect(g.mouse.down).toBe(false);
    rt.frame(840); // t = 1.11 — новый круг
    expect(g.keys.has('Space')).toBe(true);
    expect(rt.stats().autoplay).toBe(true);
  });
  it('настоящая клавиша выключает автопилот и отпускает его клавиши; движение мыши — нет', () => {
    const { rt, g } = make();
    g.autoplay([[0, 'down', 'ArrowLeft']]);
    rt.frame(16);
    rt.dispatch({ type: 'mousemove', x: 5, y: 5 });
    expect(rt.stats().autoplay).toBe(true);
    rt.dispatch({ type: 'keydown', code: 'KeyA', key: 'a' });
    expect(rt.stats().autoplay).toBe(false);
    expect(g.keys.has('ArrowLeft')).toBe(false);
    expect(g.keys.has('KeyA')).toBe(true);
  });
});

describe('diffImage: сравнение кадров по пикселям', () => {
  const frame = (w: number, h: number, fill = 0) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4).fill(fill) });

  it('одинаковые кадры: 0 и null', () => {
    expect(diffImage(frame(3, 2, 7), frame(3, 2, 7))).toEqual({ count: 0, first: null });
  });

  it('первый отличающийся — по рядам сверху вниз, считаются пиксели, а не каналы', () => {
    const a = frame(4, 3);
    const b = frame(4, 3);
    b.data[(2 * 4 + 1) * 4 + 3] = 255; // (1, 2): только альфа
    b.data[(1 * 4 + 3) * 4] = 1; // (3, 1): R
    b.data[(1 * 4 + 3) * 4 + 2] = 1; // (3, 1): и B — всё ещё один пиксель
    expect(diffImage(a, b)).toEqual({ count: 2, first: [3, 1] });
  });

  it('разные размеры и неверная длина data — понятные ошибки', () => {
    expect(() => diffImage(frame(2, 2), frame(2, 3))).toThrow('2×2 и 2×3');
    expect(() => diffImage({ width: 2, height: 2, data: new Uint8ClampedArray(15) }, frame(2, 2))).toThrow('16 байт');
  });

  it('есть в глобалах тестов game', () => {
    expect(gameTestGlobals().diffImage).toBe(diffImage);
  });
});
