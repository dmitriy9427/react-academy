// Сверка модели UniformStateViz с настоящим WebGL2 (Chrome без окна): те же вызовы, после каждого — флаг ошибки
// и значения uniform обеих программ (getUniform по свежим адресам).

import { afterAll, describe, expect, it } from 'vitest';
import { chromeWebglTests, closeWebglChrome } from '../../../engine/webgl-chrome.test-util';
import { BUTTONS, PRESETS, SETUP_CODE, callToCode, runCalls, type UniformCall } from './uniformstate';

afterAll(closeWebglChrome);

/** Последовательность, где каждая кнопка нажата в разных состояниях: без программы, с A, с B, после линковки. */
const ALL = BUTTONS.flatMap((g) => g.calls);
const MIXED: UniformCall[] = [
  { op: 'uniform1f', loc: null, x: 1 }, // null без текущей программы
  ...ALL.filter((c) => c.op !== 'useProgram'), // всё без текущей программы
  { op: 'useProgram', prog: 'A' },
  ...ALL.filter((c) => c.op !== 'useProgram'),
  { op: 'useProgram', prog: 'B' },
  ...ALL.filter((c) => c.op !== 'useProgram' && c.op !== 'linkProgram'),
  { op: 'linkProgram', prog: 'A' }, // линковка не текущей программы
  { op: 'useProgram', prog: 'A' },
  { op: 'uniform1f', loc: 'aTime', x: 0.1 }, // устаревший адрес
  { op: 'getLocations', prog: 'A' },
  { op: 'uniform1f', loc: 'aTime', x: 0.1 },
  { op: 'useProgram', prog: null },
  { op: 'uniform3f', loc: 'bColor', v: [0.3, 0.3, 0.3] },
];

async function compare(calls: UniformCall[]) {
  const steps = runCalls(calls);
  const expected = steps.map((s) => ({
    error: s.result.error ?? 'NO_ERROR',
    A: [s.state.programs.A.uTime, ...s.state.programs.A.uColor],
    B: [s.state.programs.B.uTime, ...s.state.programs.B.uColor],
    current: s.state.current,
  }));
  const code = `const gl = canvas.getContext('webgl2');
${SETUP_CODE}
const names = { [gl.NO_ERROR]: 'NO_ERROR', [gl.INVALID_OPERATION]: 'INVALID_OPERATION', [gl.INVALID_VALUE]: 'INVALID_VALUE' };
const read = (p) => [gl.getUniform(p, gl.getUniformLocation(p, 'uTime')), ...gl.getUniform(p, gl.getUniformLocation(p, 'uColor'))];
const got = [];
const after = () => {
  const error = names[gl.getError()];
  const cur = gl.getParameter(gl.CURRENT_PROGRAM);
  got.push({ error, A: read(progA), B: read(progB), current: cur === progA ? 'A' : cur === progB ? 'B' : null });
};
${calls.map((c) => `${callToCode(c)} after();`).join('\n')}`;
  const tests = `it('шаги', () => { expect(got).toEqual(${JSON.stringify(expected)}); });`;
  const res = await chromeWebglTests(code, tests);
  return (res.tests ?? []).filter((t) => !t.passed).map((t) => t.error);
}

describe('uniformstate: модель совпадает с WebGL2', () => {
  for (const p of PRESETS) it(p.label, async () => expect(await compare(p.calls)).toEqual([]));
  it('все кнопки в разных состояниях', async () => expect(await compare(MIXED)).toEqual([]));
});
