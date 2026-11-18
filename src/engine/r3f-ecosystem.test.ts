// @vitest-environment happy-dom
// Пакеты экосистемы R3F (модуль 41) в задачах env: 'react': грузятся из LAZY_MODULES и работают в renderR3F.
import { it, expect } from 'vitest';
import { runReactTests } from './react-env';

async function check(code: string, tests: string) {
  const res = await runReactTests(code, tests);
  const failed = res.tests?.filter((t) => !t.passed) ?? [];
  if (process.env.R3F_LOGS || res.error || failed.length) console.log(res.error, JSON.stringify(failed), res.logs?.map((l) => l.text).join('\n'));
  expect(res.error).toBeFalsy();
  expect(failed).toEqual([]);
  return res;
}

it('zustand: хранилище, селектор и getState в useFrame', async () => {
  await check(
    `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';
import { createStore } from 'zustand/vanilla';
import { subscribeWithSelector } from 'zustand/middleware';
export const useGame = create(subscribeWithSelector((set) => ({ speed: 1, color: 'red', faster: () => set((s) => ({ speed: s.speed * 2 })) })));
export const renders = { n: 0 };
export const vanilla = createStore(() => ({ a: 1 }));
export default function Scene() {
  renders.n++;
  const ref = useRef(null);
  const { color } = useGame(useShallow((s) => ({ color: s.color })));
  useFrame((_, dt) => { ref.current.rotation.y += useGame.getState().speed * dt; });
  return <mesh name="box" ref={ref}><boxGeometry /><meshBasicMaterial color={color} /></mesh>;
}`,
    `
it('ok', async () => {
  const r = await renderR3F(<Scene />);
  const before = renders.n;
  await r.advance(0.5);
  await act(async () => useGame.getState().faster());
  await r.advance(0.5);
  expect(r.get('box').rotation.y).toBeCloseTo(1.5);
  expect(renders.n).toBe(before); // speed не в селекторе — перерисовок нет
  await act(async () => useGame.setState({ color: 'blue' }));
  expect(r.get('box').material.color.getHexString()).toBe('0000ff');
  expect(vanilla.getState().a).toBe(1);
});`,
  );
});

it('maath: easing.damp3 в useFrame', async () => {
  await check(
    `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { easing } from 'maath';
import * as e2 from 'maath/easing';
import * as random from 'maath/random';
export const same = e2.damp === easing.damp;
export const sphere = random.inSphere(new Float32Array(30), { radius: 1 });
export default function Scene() {
  const ref = useRef(null);
  useFrame((_, dt) => easing.damp3(ref.current.position, [4, 0, 0], 0.25, dt));
  return <mesh name="box" ref={ref}><boxGeometry /></mesh>;
}`,
    `
it('ok', async () => {
  const r = await renderR3F(<Scene />);
  await r.advance(1 / 60, 60);
  const x = r.get('box').position.x;
  expect(x).toBeGreaterThan(3.9);
  expect(x).toBeLessThan(4);
  expect(same).toBe(true);
  expect(Math.max(...sphere.map(Math.abs))).toBeLessThanOrEqual(1);
});`,
  );
});

it('@react-spring/three: animated.mesh и пружина по кадрам R3F', async () => {
  await check(
    `
import { useSpring, animated, Globals } from '@react-spring/three';
export default function Scene({ on }) {
  const { x } = useSpring({ x: on ? 2 : 0, config: { tension: 170, friction: 26 } });
  return <animated.mesh name="box" position-x={x}><boxGeometry /></animated.mesh>;
}`,
    `
it('ok', async () => {
  const r = await renderR3F(<Scene on={false} />);
  await r.rerender(<Scene on />);
  const xs = [];
  for (let i = 0; i < 90; i++) { await r.advance(1 / 60); xs.push(r.get('box').position.x); }
  // время пружины — часы R3F (renderR3F подставляет Globals.now): числа не зависят от скорости машины
  console.log('spring', xs[0], xs[9], xs[29], xs[89]);
  expect(xs[0]).toBeGreaterThan(0);
  expect(xs[0]).toBeLessThan(0.1);
  expect(xs[89]).toBeCloseTo(2, 2);
});`,
  );
});

it('leva: useControls возвращает значения и перерисовывает при set', async () => {
  await check(
    `
import { useControls, levaStore } from 'leva';
export let api;
export default function Scene() {
  const [{ size, color }, set] = useControls(() => ({ size: { value: 1, min: 0, max: 3 }, color: '#ff0000' }));
  api = set;
  return <mesh name="box" scale={size}><boxGeometry /><meshBasicMaterial color={color} /></mesh>;
}`,
    `
it('ok', async () => {
  const r = await renderR3F(<Scene />);
  expect(r.get('box').scale.x).toBe(1);
  await act(async () => api({ size: 5 }));
  expect(r.get('box').scale.x).toBe(3); // зажато max
  expect(r.get('box').material.color.getHexString()).toBe('ff0000');
});`,
  );
});

it('@react-three/rapier: Physics и RigidBody падают под гравитацией', async () => {
  await check(
    `
import { Suspense } from 'react';
import { Physics, RigidBody } from '@react-three/rapier';
import * as THREE from 'three';
export const V = THREE.Vector3;
export default function Scene() {
  return (
    <Suspense fallback={null}>
      <Physics timeStep={1 / 60}>
        <RigidBody name="ball" colliders="ball" position={[0, 5, 0]}><mesh name="ballMesh"><sphereGeometry /></mesh></RigidBody>
      </Physics>
    </Suspense>
  );
}`,
    `
it('ok', async () => {
  const r = await renderR3F(<Scene />);
  for (let i = 0; i < 50 && !r.get('ballMesh'); i++) await act(async () => { await new Promise((res) => setTimeout(res, 20)); });
  expect(r.get('ballMesh')).toBeTruthy();
  await r.advance(1 / 60, 60);
  const y = r.get('ballMesh').getWorldPosition(new V()).y;
  console.log('y', y);
  expect(y).toBeLessThan(1);
});`,
  );
});

it('postprocessing: модули грузятся (сам EffectComposer требует WebGL)', async () => {
  await check(
    `
import { EffectComposer, Bloom } from '@react-three/postprocessing';
import { BlendFunction, BloomEffect } from 'postprocessing';
export const ok = [EffectComposer, Bloom].every(Boolean) && BlendFunction.ADD !== undefined;
export const kinds = [typeof EffectComposer, typeof Bloom];
export const effect = new BloomEffect({ intensity: 2 });
export default function Scene() { return null; }`,
    `
it('ok', () => {
  console.log(kinds);
  expect(ok).toBe(true);
  expect(effect.intensity).toBe(2);
});`,
  );
});
