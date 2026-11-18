// @vitest-environment happy-dom
// Сверка модели FrameLoopViz с настоящим R3F 9 (без WebGL, помощник renderR3F):
// - frameloop="never" + advance: порядок вызовов useFrame, позиции куба и камеры, был ли gl.render — для всех вариантов
//   приоритетов и ограничения delta;
// - frameloop="demand" (настоящий requestAnimationFrame happy-dom): сколько кадров даёт монтирование, invalidate()
//   снаружи, мутация без invalidate, invalidate() изнутри useFrame в течение K кадров.

import { afterEach, describe, expect, it } from 'vitest';
import * as React from 'react';
import { cleanupR3F, renderR3F } from '../../../engine/r3f-test';
import { advance, DEFAULT_CONFIG, invalidate, mount, mutateOnly, slotMs, startAnimation, step, CLAMP, SPEED, type Config, type LoopState } from './frameloop';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(cleanupR3F);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function fiber() {
  return import('@react-three/fiber');
}

type Log = string[];

async function scene(cfg: Config, log: Log, animFrames: { left: number }) {
  const { useFrame } = await fiber();
  const ctx = { cubeX: 0, cameraX: 0 };
  function Cube() {
    useFrame((state, delta) => {
      const d = cfg.clamp ? Math.min(delta, CLAMP) : delta;
      const animating = animFrames.left > 0;
      if (cfg.mode === 'never' || cfg.mode === 'always' || animating) ctx.cubeX += SPEED * d;
      log.push('cube');
      if (cfg.mode === 'demand' && animating) {
        animFrames.left--;
        state.invalidate();
      }
    });
    return React.createElement('mesh', { name: 'cube' });
  }
  function CameraFollow({ p }: { p: number }) {
    useFrame(() => {
      ctx.cameraX = ctx.cubeX;
      log.push('camera');
    }, p);
    return null;
  }
  function Third({ draw }: { draw: boolean }) {
    useFrame((state) => {
      log.push('third');
      if (draw) state.gl.render(state.scene, state.camera);
    }, 1);
    return null;
  }
  const el = React.createElement(
    React.Fragment,
    null,
    React.createElement(Cube),
    cfg.camera !== 'off' ? React.createElement(CameraFollow, { p: cfg.camera }) : null,
    cfg.third !== 'off' ? React.createElement(Third, { draw: cfg.third === 'composer' }) : null,
  );
  return { el, ctx };
}

function modelOrder(s: LoopState): string[] {
  const t = s.ticks[s.ticks.length - 1];
  return t.calls
    .filter((c) => c.kind === 'sub')
    .map((c) => (c.text.includes('куба') ? 'cube' : c.text.includes('камеры') ? 'camera' : 'third'));
}

describe('frameloop="never": порядок, позиции, рендер', () => {
  const variants: Config[] = [];
  for (const camera of ['off', -1, 0] as const)
    for (const third of ['off', 'composer', 'forgot'] as const)
      for (const clamp of [false, true]) variants.push({ ...DEFAULT_CONFIG, mode: 'never', camera, third, clamp });

  for (const cfg of variants) {
    it(`camera ${cfg.camera}, third ${cfg.third}, clamp ${cfg.clamp}`, async () => {
      const log: Log = [];
      const { el, ctx } = await scene(cfg, log, { left: 0 });
      const r = await renderR3F(el);
      let s = mount(cfg);
      let renders = 0;
      for (const dt of [1 / 60, 0.5, 1 / 60, 0.25]) {
        log.length = 0;
        const before = r.renders();
        await r.advance(dt);
        s = advance(s, cfg, dt);
        const tick = s.ticks[s.ticks.length - 1];
        expect(log).toEqual(modelOrder(s));
        expect(ctx.cubeX).toBeCloseTo(tick.cubeX, 9);
        if (cfg.camera !== 'off') expect(ctx.cameraX).toBeCloseTo(tick.cameraX!, 9);
        expect(r.renders() - before).toBe(tick.rendered ? 1 : 0);
        if (tick.rendered) renders++;
      }
      expect(r.renders()).toBe(renders);
    });
  }
});

describe('frameloop="demand": сколько кадров', () => {
  const cfg: Config = { ...DEFAULT_CONFIG, mode: 'demand', camera: 'off' };

  /** Модель: прогнать слоты, пока цикл не уснёт; вернуть число нарисованных кадров. */
  function settle(s: LoopState): { s: LoopState; frames: number } {
    let frames = 0;
    for (let i = 0; i < 1000 && s.running; i++) {
      s = step(s, cfg);
      if (s.ticks[s.ticks.length - 1].rendered) frames++;
    }
    return { s, frames };
  }

  it('монтирование — один кадр, мутация без invalidate — ни одного, invalidate снаружи — один', async () => {
    const log: Log = [];
    const { el } = await scene(cfg, log, { left: 0 });
    const r = await renderR3F(el, { frameloop: 'demand' });
    await fiber().then((f) => f.act(async () => wait(60)));
    let m = settle(mount(cfg));
    expect(r.renders()).toBe(m.frames);
    expect(m.frames).toBe(1);

    await fiber().then((f) =>
      f.act(async () => {
        r.get('cube')!.position.x += 1;
        await wait(60);
      }),
    );
    m = settle(mutateOnly(m.s, cfg));
    expect(m.frames).toBe(0);
    expect(r.renders()).toBe(1);

    await fiber().then((f) =>
      f.act(async () => {
        r.getState().invalidate();
        await wait(60);
      }),
    );
    m = settle(invalidate(m.s, cfg, 'тест'));
    expect(m.frames).toBe(1);
    expect(r.renders()).toBe(2);
  });

  for (const k of [1, 3, 10]) {
    it(`invalidate() изнутри useFrame ${k} кадров подряд — ещё ${k + 1} кадров (последний — «хвост»)`, async () => {
      const log: Log = [];
      const anim = { left: 0 };
      const { el } = await scene(cfg, log, anim);
      const r = await renderR3F(el, { frameloop: 'demand' });
      await fiber().then((f) => f.act(async () => wait(60)));
      const base = r.renders();
      await fiber().then((f) =>
        f.act(async () => {
          anim.left = k;
          r.getState().invalidate();
          await wait(150);
        }),
      );
      // Модель: анимация идёт ровно k слотов.
      let s = settle(mount(cfg)).s;
      s = startAnimation(s, cfg, k * slotMs(cfg) - 1);
      const m = settle(s);
      expect(r.renders() - base).toBe(m.frames);
      expect(m.frames).toBe(k + 1);
    });
  }

  it('после простоя delta первого кадра — весь простой (часы R3F не стоят)', async () => {
    const deltas: number[] = [];
    const { useFrame } = await fiber();
    function Probe() {
      useFrame((_, d) => void deltas.push(d));
      return null;
    }
    const r = await renderR3F(React.createElement(Probe), { frameloop: 'demand' });
    await fiber().then((f) => f.act(async () => wait(40)));
    await fiber().then((f) =>
      f.act(async () => {
        await wait(200);
        r.getState().invalidate();
        await wait(40);
      }),
    );
    expect(deltas.at(-1)!).toBeGreaterThan(0.19);
    // Модель: 12 пустых слотов при 60 Гц = 0.2 с.
    let s = settle(mount(cfg)).s;
    for (let i = 0; i < 12; i++) s = step(s, cfg);
    s = invalidate(s, cfg, 'тест');
    s = step(s, cfg);
    expect(s.ticks.at(-1)!.delta!).toBeCloseTo(13 * slotMs(cfg) / 1000, 6);
  });
});
