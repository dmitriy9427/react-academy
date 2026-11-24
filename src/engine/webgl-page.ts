// Точка входа скрипта для страницы Chrome в тестах Node (webgl-chrome.test-util.ts): тот же runTests и те же глобалы,
// что в воркере приложения, — задачи env 'webgl' проверяются настоящим WebGL2, а не заглушкой.

import { runTests } from './harness';
import { webglTestGlobals } from './webgl';

(globalThis as Record<string, unknown>).__runWebglTests = (code: string, tests: string, size?: [number, number]) =>
  runTests(code, tests, { extraGlobals: webglTestGlobals({ size }), testTimeoutMs: 10000 });
