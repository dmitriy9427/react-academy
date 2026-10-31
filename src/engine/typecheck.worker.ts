import { typecheck } from './typecheck';

// lib.*.d.ts из пакета TypeScript — грузятся по требованию отдельными чанками
const libs = import.meta.glob<string>('/node_modules/typescript-api/lib/lib.*.d.ts', { query: '?raw', import: 'default' });

const load = async (name: string) => {
  const loader = libs[`/node_modules/typescript-api/lib/${name}`];
  if (!loader) throw new Error(`Нет файла ${name}`);
  return loader();
};

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<{ code: string; tests: string }>) => void) | null;
  postMessage(message: unknown): void;
};

scope.onmessage = async ({ data }) => {
  try {
    scope.postMessage(await typecheck(data.code, data.tests, load));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    scope.postMessage({ logs: [], error: message, tests: [{ name: 'Проверка типов', passed: false, error: message }], durationMs: 0 });
  }
};
