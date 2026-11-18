// @vitest-environment happy-dom
import { it, expect } from 'vitest';
import { runReactTests } from './react-env';

const code = `
import { useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
export const log = [];
export default function Scene() {
  const ref = useRef(null);
  const [hot, setHot] = useState(false);
  useFrame((state, delta) => { ref.current.rotation.y += delta; log.push(['frame', +delta.toFixed(3)]); });
  return (
    <group name="root" onClick={(e) => log.push(['group', e.object.name, e.eventObject.name])}>
      <mesh name="box" ref={ref} onClick={(e) => log.push(['box', e.distance.toFixed(2)])}
        onPointerOver={() => setHot(true)} onPointerOut={() => setHot(false)}>
        <boxGeometry args={[2, 2, 2]} />
        <meshBasicMaterial color={hot ? 'red' : 'blue'} />
      </mesh>
    </group>
  );
}`;
const tests = `
it('works', async () => {
  const r = await renderR3F(<Scene />);
  expect(r.tree()).toContain('Mesh "box"');
  await r.advance(0.5, 2);
  expect(r.get('box').rotation.y).toBeCloseTo(1);
  expect(r.renders()).toBe(2);
  await r.pointer('pointermove', 150, 75);
  expect(r.get('box').material.color.getHexString()).toBe('ff0000');
  await r.pointer('pointerdown', 150, 75);
  await r.pointer('pointerup', 150, 75);
  await r.pointer('click', 150, 75);
  console.log(JSON.stringify(log));
  expect(log.some((l) => l[0] === 'group')).toBe(true);
  await r.pointer('pointermove', 5, 5);
  expect(r.get('box').material.color.getHexString()).toBe('0000ff');
});
`;
it('probe', async () => {
  const res = await runReactTests(code, tests);
  console.log(JSON.stringify(res.tests), res.logs?.map((l) => l.text).join('\n'));
  expect(res.tests?.every((t) => t.passed)).toBe(true);
});
