import { reportUnhandled, runCode, runTests, type RunResult } from './harness';
import type { WorkerRequest } from './runner';
import { formatTranspileError, transpile } from './transpile';
import { FULLSCREEN_VERTEX, gpuRender, shaderTestGlobals } from './glsl';
import { gameTestGlobals } from './game';
import { webglTestGlobals } from './webgl';

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<WorkerRequest>) => void) | null;
  postMessage(message: unknown): void;
  addEventListener(type: 'unhandledrejection', cb: (e: PromiseRejectionEvent) => void): void;
};

scope.addEventListener('unhandledrejection', (e) => {
  e.preventDefault();
  reportUnhandled(e.reason);
});

function compileFailure(error: unknown): RunResult {
  const message = formatTranspileError(error);
  return {
    logs: [{ level: 'error', text: message }],
    error: message,
    tests: [{ name: 'Код компилируется', passed: false, error: message }],
    durationMs: 0,
  };
}

scope.onmessage = async ({ data }) => {
  // TypeScript-задачи: типы вырезаем sucrase (без import/export — код и тесты в одной области видимости)
  const prepare = (source: string) => (data.lang === 'ts' ? transpile(source, { modules: false }) : source);
  let result: RunResult;
  try {
    if (data.kind === 'test' && data.env === 'glsl') {
      const globals = shaderTestGlobals(data.code, async (req) => gpuRender(req, FULLSCREEN_VERTEX));
      scope.postMessage(await runTests('', data.tests, { extraGlobals: globals, testTimeoutMs: 5000 }));
      return;
    }
    if (data.kind === 'test' && data.env === 'webgl') {
      const globals = webglTestGlobals({ size: data.size });
      scope.postMessage(await runTests(data.code, data.tests, { extraGlobals: globals, testTimeoutMs: 5000 }));
      return;
    }
    result =
      data.kind === 'run'
        ? await runCode(prepare(data.code))
        : await runTests(prepare(data.code), prepare(data.tests), data.env === 'game' ? { extraGlobals: gameTestGlobals() } : {});
  } catch (error) {
    result = compileFailure(error);
  }
  scope.postMessage(result);
};
