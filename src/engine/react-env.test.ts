// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { evaluateModule, runReactTests } from './react-env';

describe('runReactTests', () => {
  it('рендерит компонент и кликает', async () => {
    const res = await runReactTests(
      `import { useState } from 'react';
       export default function Counter({ start = 0 }: { start?: number }) {
         const [n, setN] = useState(start);
         return <button onClick={() => setN(n + 1)}>Счёт: {n}</button>;
       }`,
      `it('считает', async () => {
         const user = userEvent.setup();
         render(<Counter start={2} />);
         await user.click(screen.getByRole('button'));
         expect(screen.getByRole('button').textContent).toBe('Счёт: 3');
       });
       it('cleanup между тестами', () => {
         expect(document.body.innerHTML).toBe('');
       });`,
    );
    expect(res.tests?.map((t) => [t.name, t.passed, t.error])).toEqual([
      ['считает', true, undefined],
      ['cleanup между тестами', true, undefined],
    ]);
  });

  it('renderHook', async () => {
    const res = await runReactTests(
      `import { useState, useCallback } from 'react';
       function useToggle(initial = false) {
         const [on, setOn] = useState(initial);
         return [on, useCallback(() => setOn((v) => !v), [])] as const;
       }`,
      `it('переключает', () => {
         const { result } = renderHook(() => useToggle());
         act(() => result.current[1]());
         expect(result.current[0]).toBe(true);
       });`,
    );
    expect(res.tests?.[0]).toMatchObject({ passed: true });
  });

  it('синтаксическая ошибка', async () => {
    const res = await runReactTests('const x = <div>', 'it("x", () => {})');
    expect(res.tests?.[0].passed).toBe(false);
  });

  it('evaluateModule отдаёт экспорты', async () => {
    const { exports, result } = await evaluateModule('export default function App() { return <p>hi</p> }');
    expect(result.error).toBeUndefined();
    expect(typeof exports.default).toBe('function');
  });

  it('three подгружается лениво: математика работает без WebGL', async () => {
    const res = await runReactTests(
      `import * as THREE from 'three';
       export const len = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).length();`,
      `it('длина', () => { expect(len(2, 3, 6)).toBe(7); });`,
    );
    expect(res.tests?.map((t) => [t.passed, t.error])).toEqual([[true, undefined]]);
  });

  it('@react-three/fiber и drei импортируются', async () => {
    const { exports, result } = await evaluateModule(
      `import { Canvas, useFrame } from '@react-three/fiber';
       import { OrbitControls } from '@react-three/drei';
       export const kinds = [typeof Canvas, typeof useFrame, typeof OrbitControls];
       export default function App() { return null; }`,
    );
    expect(result.error).toBeUndefined();
    expect(exports.kinds).toEqual(['function', 'function', 'object']);
  });
});
