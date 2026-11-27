// Прогон эталонных решений React-задач в настоящем Chrome — в собранной песочнице (preview.html из dist).
// Vitest гоняет задачи в happy-dom; здесь видно, что падает у ученика в браузере (раскладка, время, validity…).
//
//   npx vite build
//   npx tsx scripts/react-tasks-in-chrome.mts dist content/35-motion/*.ex.ts      # отдельные файлы
//   ONLY=cardModal,tabsUnderline npx tsx scripts/react-tasks-in-chrome.mts dist content/35-motion/*.ex.ts
//   npx tsx scripts/react-tasks-in-chrome.mts dist $(grep -l "env: 'react'" content/*/*.ex.ts)   # все (~20 мин)
//
// Нужен установленный Chrome (playwright-core, channel 'chrome'). Файлы отдаются через page.route с адреса
// localhost — это безопасный контекст, как у настоящего сайта (иначе нет crypto.randomUUID).
// Под нагрузкой (параллельные vitest/сборка) задачи со временем в тестах иногда падают — упавшие перепроверить
// отдельным запуском.

import { chromium } from 'playwright-core';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

interface Task {
  name: string;
  code: string;
  tests: string;
}
interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const [dist, ...files] = process.argv.slice(2);
if (!dist || !files.length) {
  console.error('Использование: npx tsx scripts/react-tasks-in-chrome.mts <dist> <файлы .ex.ts…>');
  process.exit(1);
}

// ONLY=a,b — только задачи с этими именами экспорта.
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);
const tasks: Task[] = [];
for (const file of files) {
  const mod: Record<string, { env?: string; solution?: string; tests?: string }> = await import(resolve(file));
  for (const [key, def] of Object.entries(mod))
    if (def?.env === 'react' && def.solution && def.tests && (!ONLY.length || ONLY.includes(key)))
      tasks.push({ name: `${file.split('/').slice(-2).join('/')}:${key}`, code: def.solution, tests: def.tests });
}

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
};
const ORIGIN = 'http://localhost:5999';
const TIMEOUT = 60_000;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage();
// tsx оборачивает функции в __name(…), а в странице такой функции нет.
await page.addInitScript('window.__name = (f) => f');
const pageErrors: string[] = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
await page.route(`${ORIGIN}/**`, (route) => {
  const file = join(dist, new URL(route.request().url()).pathname);
  if (!existsSync(file)) return route.fulfill({ status: 404 });
  return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] ?? 'application/octet-stream' });
});
const open = async () => {
  await page.goto(`${ORIGIN}/preview.html`);
  await page.waitForFunction(() => document.readyState === 'complete');
};
await open();

let failed = 0;
for (const task of tasks) {
  // Рантайм отвечает в window.parent — у верхнего окна это само окно.
  const run = page.evaluate(
    ({ code, tests }) =>
      new Promise<{ tests: TestResult[] }>((done) => {
        const onMessage = (e: MessageEvent) => {
          if (e.data?.type !== 'result') return;
          removeEventListener('message', onMessage);
          done(e.data.result);
        };
        addEventListener('message', onMessage);
        postMessage({ type: 'test', code, tests }, '*');
      }),
    task,
  );
  const timeout = new Promise<null>((done) => setTimeout(() => done(null), TIMEOUT));
  const result = await Promise.race([run, timeout]);
  if (!result) {
    failed++;
    console.log('✗', task.name, `— нет ответа за ${TIMEOUT / 1000} с, перезагружаю страницу`);
    await open();
    continue;
  }
  const bad = result.tests.filter((t) => !t.passed);
  if (bad.length) failed++;
  console.log(bad.length ? '✗' : '✓', task.name, `${result.tests.length - bad.length}/${result.tests.length}`);
  for (const t of bad) console.log(`    [${t.name}] ${(t.error ?? '').replace(/\s+/g, ' ').slice(0, 260)}`);
}
console.log(`Задач: ${tasks.length}, упало: ${failed}, ошибок страницы: ${pageErrors.length}`);
if (pageErrors.length) console.log(pageErrors.slice(0, 3).join('\n'));
await browser.close();
process.exit(failed ? 1 : 0);
