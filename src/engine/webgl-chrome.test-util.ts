// Только для тестов (Node): задачи «голого» WebGL выполняет настоящий Chrome без окна (playwright-core).
// harness + webgl.ts собираются rolldown в один скрипт (webgl-page.ts) и подключаются к пустой странице:
// код ученика и тесты работают там ровно так же, как в воркере приложения. Нужен Google Chrome (channel 'chrome').

import { chromium, type Browser, type Page } from 'playwright-core';
import { rolldown } from 'rolldown';
import { fileURLToPath } from 'node:url';
import type { RunResult } from './harness';

let browser: Promise<Browser> | null = null;
let page: Promise<Page> | null = null;

async function bundle(): Promise<string> {
  const build = await rolldown({ input: fileURLToPath(new URL('./webgl-page.ts', import.meta.url)), logLevel: 'silent' });
  const { output } = await build.generate({ format: 'iife' });
  await build.close();
  return output[0].code;
}

async function getPage(): Promise<Page> {
  browser ??= chromium.launch({ channel: 'chrome' }).catch((error: Error) => {
    throw new Error(`Для проверки WebGL нужен Google Chrome (playwright-core, channel 'chrome'): ${error.message.split('\n')[0]}`);
  });
  page ??= Promise.all([browser, bundle()]).then(async ([b, script]) => {
    const p = await b.newPage();
    await p.addScriptTag({ content: script });
    return p;
  });
  return page;
}

export async function chromeWebglTests(code: string, tests: string, size?: [number, number]): Promise<RunResult> {
  const p = await getPage();
  return p.evaluate(
    ([c, t, s]) => (globalThis as unknown as { __runWebglTests: (...a: unknown[]) => Promise<RunResult> }).__runWebglTests(c, t, s),
    [code, tests, size] as const,
  );
}

export async function closeWebglChrome() {
  const b = browser;
  browser = null;
  page = null;
  await (await b?.catch(() => null))?.close();
}
