// @vitest-environment happy-dom
// Сверка модели DampViz (damp.ts): smoothDamp — с maath/easing.damp бит в бит (случайные цели, dt, smoothTime,
// maxSpeed), expDamp — с THREE.MathUtils.damp, springAdvance — с настоящим @react-spring/three в renderR3F
// (кадры 30/60/120/144 Гц, смена цели посреди движения, пресеты).

import { afterEach, expect, it } from 'vitest';
import * as React from 'react';
import * as THREE from 'three';
import { easing } from 'maath';
import { animated, Globals, useSpring } from '@react-spring/three';
import { cleanupR3F, renderR3F } from '../../../engine/r3f-test';
import {
  DEFAULT_PARAMS,
  expDamp,
  overshoot,
  simulate,
  smoothDamp,
  SPRING_PRESETS,
  springClockRatio,
  valueAt,
  type SpringConfig,
} from './damp';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(cleanupR3F);

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
}

it('smoothDamp = maath easing.damp (500 случайных цепочек по 40 кадров)', () => {
  const r = rng(7);
  for (let k = 0; k < 500; k++) {
    const obj = { x: r() * 10 - 5 } as { x: number; __damp?: Record<string, number> };
    const st = { x: obj.x, v: 0 };
    const smoothTime = 0.02 + r() * 0.8;
    const maxSpeed = r() < 0.3 ? 1 + r() * 20 : Infinity;
    let target = r() * 10 - 5;
    for (let i = 0; i < 40; i++) {
      if (r() < 0.1) target = r() * 10 - 5;
      const dt = r() < 0.2 ? r() * 0.2 : 1 / 60;
      const a = easing.damp(obj, 'x', target, smoothTime, dt, maxSpeed);
      const b = smoothDamp(st, target, smoothTime, dt, maxSpeed);
      expect(b).toBe(a);
      expect(st.x).toBe(obj.x);
      expect(st.v).toBe(obj.__damp!.velocity_x);
    }
  }
});

it('maath damp3 0 → 4 за 60 кадров по 1/60 — 3.9878 (не доходит ровно)', () => {
  const v = new THREE.Vector3();
  for (let i = 0; i < 60; i++) easing.damp3(v, [4, 0, 0], 0.25, 1 / 60);
  expect(v.x).toBeCloseTo(simulate('smooth', 60, 1, DEFAULT_PARAMS, { to: 4 })[60].x, 12);
  expect(v.x).toBeCloseTo(3.9878, 4);
});

it('expDamp = THREE.MathUtils.damp', () => {
  const r = rng(3);
  for (let k = 0; k < 200; k++) {
    const x = r() * 10, t = r() * 10, l = r() * 20, dt = r() * 0.1;
    expect(expDamp(x, t, l, dt)).toBe(THREE.MathUtils.damp(x, t, l, dt));
  }
});

const h = React.createElement;

async function realSpring(hz: number, frames: number, cfg: SpringConfig, from: number, to: number, jump?: { frame: number; to: number }) {
  function Box({ goal }: { goal: number }) {
    const { x } = useSpring({ from: { x: from }, x: goal, config: cfg });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return h(animated.mesh as any, { name: 'box', 'position-x': x });
  }
  const r = await renderR3F(h(Box, { goal: from }));
  Globals.assign({ now: () => r.time() * 1000 });
  await r.rerender(h(Box, { goal: to }));
  const xs: number[] = [r.get('box')!.position.x];
  for (let i = 0; i < frames; i++) {
    if (jump && i === jump.frame) await r.rerender(h(Box, { goal: jump.to }));
    await r.advance(1 / hz);
    xs.push(r.get('box')!.position.x);
  }
  return xs;
}

for (const hz of [30, 60, 120, 144]) {
  it(`пружина default ${hz} Гц: модель = @react-spring/three`, async () => {
    const real = await realSpring(hz, hz, SPRING_PRESETS.default, 0, 1);
    const model = simulate('spring', hz, 1, DEFAULT_PARAMS, { to: 1 }).map((p) => p.x);
    real.forEach((x, i) => expect(model[i]).toBeCloseTo(x, 9));
  });
}

for (const name of ['wobbly', 'gentle', 'slow']) {
  it(`пружина ${name} 60 Гц: модель = @react-spring/three`, async () => {
    const cfg = SPRING_PRESETS[name];
    const real = await realSpring(60, 120, cfg, 0, 1);
    const model = simulate('spring', 60, 2, { ...DEFAULT_PARAMS, spring: cfg }, { to: 1 }).map((p) => p.x);
    real.forEach((x, i) => expect(model[i]).toBeCloseTo(x, 9));
  });
}

it('смена цели посреди движения: скорость сохраняется (модель = react-spring)', async () => {
  const real = await realSpring(60, 60, SPRING_PRESETS.default, 0, 1, { frame: 24, to: 0.3 });
  const model = simulate('spring', 60, 1, DEFAULT_PARAMS, { to: 1, jump: { at: 0.4, to: 0.3 } }).map((p) => p.x);
  real.forEach((x, i) => expect(model[i]).toBeCloseTo(x, 9));
});

it('числа урока', () => {
  const p = DEFAULT_PARAMS;
  // lerp 0.1 на кадр за 0.5 с
  expect(valueAt(simulate('lerp', 60, 0.5, p), 0.5)).toBeCloseTo(0.9576, 4);
  expect(valueAt(simulate('lerp', 30, 0.5, p), 0.5)).toBeCloseTo(0.7941, 4);
  expect(valueAt(simulate('lerp', 144, 0.5, p), 0.5)).toBeCloseTo(0.9995, 4);
  // exp λ = 6 — одинаково
  for (const hz of [30, 60, 144]) expect(valueAt(simulate('exp', hz, 0.5, p), 0.5)).toBeCloseTo(0.9502, 4);
  // smoothDamp 0.25: 0.908 за 0.5 с при любой частоте
  for (const hz of [30, 60, 120, 144]) expect(valueAt(simulate('smooth', hz, 0.5, p), 0.5)).toBeCloseTo(0.908, 3);
  // пружины: перелёт
  expect(overshoot(simulate('spring', 60, 3, p), 0, 1)).toBe(0);
  expect(overshoot(simulate('spring', 60, 3, { ...p, spring: SPRING_PRESETS.wobbly }), 0, 1)).toBeCloseTo(0.206, 3);
  // часы пружины: ceil(мс кадра)
  expect(springClockRatio(60)).toBeCloseTo(1.02, 4);
  expect(springClockRatio(120)).toBeCloseTo(1.08, 4);
});
