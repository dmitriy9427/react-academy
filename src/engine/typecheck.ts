// Проверка типов TypeScript для задач на типы. Компилятор (TS 5.9 через псевдоним typescript-api,
// у TS 7 нет JS API) получает файлы из памяти; lib.*.d.ts подгружает внешний загрузчик.

import ts from 'typescript-api';
import type { RunResult, TestResult } from './harness';

export type LibLoader = (fileName: string) => Promise<string>;

const ROOT_LIB = 'lib.es2023.d.ts';
const libCache = new Map<string, string>();

async function collectLibs(load: LibLoader, name: string, out: Map<string, string>): Promise<void> {
  if (out.has(name)) return;
  let text = libCache.get(name);
  if (text === undefined) {
    text = await load(name);
    libCache.set(name, text);
  }
  out.set(name, text);
  const refs = [...text.matchAll(/\/\/\/\s*<reference lib="([^"]+)"/g)].map((m) => `lib.${m[1].toLowerCase()}.d.ts`);
  await Promise.all(refs.map((ref) => collectLibs(load, ref, out)));
}

const OPTIONS: ts.CompilerOptions = {
  strict: true,
  target: ts.ScriptTarget.ES2022,
  noEmit: true,
  skipLibCheck: true,
  types: [],
  lib: [ROOT_LIB],
  exactOptionalPropertyTypes: false,
  noUnusedLocals: false,
};

/**
 * Проверить решение и тесты на типы. Оба файла — скрипты (без import/export), поэтому
 * объявления из решения видны в тестах. Каждая ошибка компилятора — отдельный упавший «тест».
 */
export async function typecheck(solution: string, tests: string, load: LibLoader): Promise<RunResult> {
  const started = Date.now();
  const libs = new Map<string, string>();
  await collectLibs(load, ROOT_LIB, libs);

  const files = new Map<string, string>([
    ['/solution.ts', solution],
    ['/tests.ts', tests],
  ]);
  for (const [name, text] of libs) files.set(`/lib/${name}`, text);

  const host: ts.CompilerHost = {
    getSourceFile: (fileName, version) => {
      const text = files.get(fileName);
      return text === undefined ? undefined : ts.createSourceFile(fileName, text, version);
    },
    getDefaultLibFileName: () => `/lib/${ROOT_LIB}`,
    getDefaultLibLocation: () => '/lib',
    writeFile: () => {},
    getCurrentDirectory: () => '/',
    getCanonicalFileName: (f) => f,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => '\n',
    fileExists: (f) => files.has(f),
    readFile: (f) => files.get(f),
  };

  const program = ts.createProgram(['/solution.ts', '/tests.ts'], OPTIONS, host);
  const diagnostics = ts.getPreEmitDiagnostics(program).filter((d) => !d.file || !d.file.fileName.startsWith('/lib/'));

  const results: TestResult[] = diagnostics.map((d) => {
    const message = ts.flattenDiagnosticMessageText(d.messageText, '\n');
    if (!d.file || d.start === undefined) return { name: 'Ошибка компилятора', passed: false, error: message };
    const { line } = d.file.getLineAndCharacterOfPosition(d.start);
    const where = d.file.fileName === '/tests.ts' ? 'тесты' : 'твой код';
    const source = d.file.text.split('\n')[line]?.trim() ?? '';
    return { name: `${where}, строка ${line + 1}: ${source}`, passed: false, error: `TS${d.code}: ${message}` };
  });
  if (results.length === 0) results.push({ name: 'Все проверки типов сходятся', passed: true });

  return { logs: [], tests: results, durationMs: Date.now() - started };
}
