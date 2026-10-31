import { reportUnhandled, runCode, runTests } from './harness';
import type { RunRequest } from './runner';

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<RunRequest>) => void) | null;
  postMessage(message: unknown): void;
  addEventListener(type: 'unhandledrejection', cb: (e: PromiseRejectionEvent) => void): void;
};

scope.addEventListener('unhandledrejection', (e) => {
  e.preventDefault();
  reportUnhandled(e.reason);
});

scope.onmessage = async ({ data }) => {
  const result = data.kind === 'run' ? await runCode(data.code) : await runTests(data.code, data.tests);
  scope.postMessage(result);
};
