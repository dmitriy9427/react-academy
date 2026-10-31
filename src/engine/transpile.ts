import { transform } from 'sucrase';

/**
 * TypeScript/JSX → JavaScript для песочницы. Типы просто вырезаются (без проверки),
 * import/export превращаются в require/exports — их предоставляет среда выполнения.
 */
export function transpile(code: string, { modules = true }: { modules?: boolean } = {}): string {
  return transform(code, {
    transforms: modules ? ['typescript', 'jsx', 'imports'] : ['typescript', 'jsx'],
    jsxRuntime: 'automatic',
    production: true,
    disableESTransforms: true,
    filePath: 'sandbox.tsx',
  }).code;
}

/** Ошибка sucrase → понятное сообщение. */
export function formatTranspileError(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return `SyntaxError: ${message.replace(/^Error transforming sandbox\.tsx:\s*/, '')}`;
}
