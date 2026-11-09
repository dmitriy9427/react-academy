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

  it('gsap: default-импорт и именованный — один объект', async () => {
    const { exports, result } = await evaluateModule(
      `import gsap, { gsap as named } from 'gsap';
       export const same = gsap === named;
       export const kinds = [typeof gsap.to, typeof gsap.timeline];
       export default function App() { return null; }`,
    );
    expect(result.error).toBeUndefined();
    expect(exports.same).toBe(true);
    expect(exports.kinds).toEqual(['function', 'function']);
  });

  it('gsap: на паузе и seek значения считаются без кадров, и у объекта, и у элемента', async () => {
    const res = await runReactTests(
      `import gsap from 'gsap';
       export const obj = { x: 0 };
       export const el = document.createElement('div');
       document.body.append(el);
       export const tl = gsap.timeline({ paused: true })
         .to(obj, { x: 100, duration: 1, ease: 'none' })
         .to(el, { x: 50, opacity: 0, duration: 1, ease: 'none' });`,
      `it('seek', () => {
         tl.seek(0.5);
         expect(obj.x).toBe(50);
         tl.seek(1.5);
         expect(obj.x).toBe(100);
         expect(gsap.getProperty(el, 'x')).toBe(25);
         expect(el.style.transform).toContain('25px');
         expect(el.style.opacity).toBe('0.5');
       });`,
    );
    expect(res.tests?.map((t) => [t.passed, t.error])).toEqual([[true, undefined]]);
  });

  it.each([
    ['CustomEase', 'CustomEase'],
    ['Draggable', 'Draggable'],
    ['DrawSVGPlugin', 'DrawSVGPlugin'],
    ['Flip', 'Flip'],
    ['InertiaPlugin', 'InertiaPlugin'],
    ['MorphSVGPlugin', 'MorphSVGPlugin'],
    ['MotionPathPlugin', 'MotionPathPlugin'],
    ['Observer', 'Observer'],
    ['ScrambleTextPlugin', 'ScrambleTextPlugin'],
    ['ScrollSmoother', 'ScrollSmoother'],
    ['ScrollTrigger', 'ScrollTrigger'],
    ['SplitText', 'SplitText'],
    ['TextPlugin', 'TextPlugin'],
  ])('gsap/%s импортируется и регистрируется', async (file, name) => {
    const { exports, result } = await evaluateModule(
      `import gsap from 'gsap';
       import { ${name} as plugin } from 'gsap/${file}';
       gsap.registerPlugin(plugin);
       export const kind = typeof plugin;
       export default function App() { return null; }`,
    );
    expect(result.error).toBeUndefined();
    expect(exports.kind).not.toBe('undefined');
  });

  it('CustomEase принимает четыре числа cubic-bezier', async () => {
    const { exports, result } = await evaluateModule(
      `import gsap from 'gsap';
       import { CustomEase } from 'gsap/CustomEase';
       gsap.registerPlugin(CustomEase);
       CustomEase.create('brand', '0.2, 0, 0.1, 1');
       export const values = [0, 1].map(gsap.parseEase('brand'));
       export const mid = gsap.parseEase('brand')(0.5);
       export default function App() { return null; }`,
    );
    expect(result.error).toBeUndefined();
    expect(exports.values).toEqual([0, 1]);
    expect(exports.mid).toBeGreaterThan(0.8);
  });

  it('@gsap/react и motion/react импортируются', async () => {
    const res = await runReactTests(
      `import { useRef } from 'react';
       import gsap from 'gsap';
       import { useGSAP } from '@gsap/react';
       import { motion, AnimatePresence, useMotionValue } from 'motion/react';
       import { animate } from 'motion';
       gsap.registerPlugin(useGSAP);
       export const kinds = [typeof AnimatePresence, typeof useMotionValue, typeof animate];
       export function Box() {
         const ref = useRef(null);
         useGSAP(() => { gsap.set('.b', { x: 10 }); }, { scope: ref });
         return <div ref={ref}><div className="b" data-testid="b" /><motion.p data-testid="m" /></div>;
       }`,
      `it('useGSAP работает, motion рендерится', () => {
         render(<Box />);
         expect(screen.getByTestId('b').style.transform).toContain('10px');
         expect(screen.getByTestId('m').tagName).toBe('P');
         expect(kinds).toEqual(['function', 'function', 'function']);
       });`,
    );
    expect(res.tests?.map((t) => [t.passed, t.error])).toEqual([[true, undefined]]);
  });
});
