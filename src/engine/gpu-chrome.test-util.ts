// Только для тестов (Node): шейдеры рисует настоящий Chrome без окна через playwright-core.
// В Node нет WebGL, а эмулировать GLSL на JS — значит проверять не тот компилятор, что у ученика.
// Нужен установленный Google Chrome (channel 'chrome'); без него тесты шейдеров падают с понятной ошибкой.

import { chromium, type Browser, type Page } from 'playwright-core';
import { FULLSCREEN_VERTEX, gpuKit, gpuRender, type GpuRequest, type GpuResult } from './glsl';

let browser: Promise<Browser> | null = null;
let page: Promise<Page> | null = null;

async function getPage(): Promise<Page> {
  browser ??= chromium.launch({ channel: 'chrome' }).catch((error: Error) => {
    throw new Error(`Для проверки шейдеров нужен Google Chrome (playwright-core, channel 'chrome'): ${error.message.split('\n')[0]}`);
  });
  page ??= browser.then((b) => b.newPage());
  return page;
}

/** Исходник gpuRender и gpuKit передаётся в страницу строкой: функции не должны ссылаться ни на что снаружи. */
const SCRIPT = `(req) => { const gpuKit = ${gpuKit.toString()}; return (${gpuRender.toString()})(req, ${JSON.stringify(FULLSCREEN_VERTEX)}); }`;

export async function chromeGpu(req: GpuRequest): Promise<GpuResult> {
  const p = await getPage();
  return p.evaluate(`(${SCRIPT})(${JSON.stringify(req)})`) as Promise<GpuResult>;
}

export async function closeChrome() {
  const b = browser;
  browser = null;
  page = null;
  await (await b?.catch(() => null))?.close();
}
