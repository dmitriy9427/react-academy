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
});
