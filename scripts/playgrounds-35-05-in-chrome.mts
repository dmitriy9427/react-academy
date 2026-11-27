// Песочницы 35/05 (dragDemo, handleDemo) и DragViz на странице урока в настоящем Chrome: касания CDP на 375 px —
// прокрутка страницы против touch-action, бросок, перестановка за «ручку». Образец — playgrounds-35-09-in-chrome.mts.
//   npx vite build && npx tsx scripts/playgrounds-35-05-in-chrome.mts      (ONLY=drag,handle,viz)
import { chromium, type Page } from 'playwright-core';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const DIST = 'dist';
const ORIGIN = 'http://localhost:5999';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const mod = await import(resolve('content/35-motion/05-gestures.ex.ts'));
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);

const browser = await chromium.launch({ channel: 'chrome' });
const errors: string[] = [];
let ok = 0, bad = 0;
const check = (label: string, cond: boolean, info: unknown = '') => {
  cond ? ok++ : bad++;
  console.log(cond ? '  ✓' : '  ✗', label, typeof info === 'string' ? info : JSON.stringify(info));
};

async function context() {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 600 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.addInitScript('window.__name = (f) => f');
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.route(`${ORIGIN}/**`, (route) => {
    let file = join(DIST, new URL(route.request().url()).pathname);
    if (!existsSync(file) || !extname(file)) file = join(DIST, 'index.html'); // SPA
    return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] ?? 'application/octet-stream' });
  });
  const cdp = await ctx.newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  /** Протяжка пальцем на (dx, dy) за steps шагов по dt мс; pause — постоять перед отпусканием. */
  const swipe = async (x: number, y: number, dx: number, dy: number, steps = 10, dt = 16, pause = 0) => {
    await touch('touchStart', x, y);
    for (let i = 1; i <= steps; i++) {
      await touch('touchMove', x + (dx * i) / steps, y + (dy * i) / steps);
      await page.waitForTimeout(dt);
    }
    if (pause) await page.waitForTimeout(pause);
    await touch('touchEnd', x + dx, y + dy);
  };
  return { page, swipe };
}

async function preview(code: string) {
  const c = await context();
  await c.page.goto(`${ORIGIN}/preview.html`);
  await c.page.waitForFunction(() => document.readyState === 'complete');
  await c.page.evaluate((code) => postMessage({ type: 'preview', code }, '*'), code);
  await c.page.waitForFunction(() => document.querySelector('#root')?.childElementCount, null, { timeout: 15000 });
  // запас высоты, чтобы страница прокручивалась
  await c.page.evaluate(() => { document.body.style.paddingBottom = '1500px'; });
  await c.page.waitForTimeout(300);
  return c;
}

const rect = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
  }, sel);
const scrollY = (page: Page) => page.evaluate(() => Math.round(scrollY));
const resetScroll = (page: Page) => page.evaluate(() => scrollTo(0, 0));

// ---------- 1. dragDemo ----------
async function drag() {
  console.log('dragDemo, 375 px, касания');
  const { page, swipe } = await preview(mod.dragDemo.code);
  const BOX = '[style*="grab"]';
  const texts = () => page.evaluate(() => [...document.querySelectorAll('p')].map((p) => p.textContent).join(' | '));
  const ta = await page.evaluate(() => getComputedStyle(document.querySelector('[style*="grab"]')!).touchAction);
  check('touch-action у квадрата (drag по обеим осям) = none', ta === 'none', ta);

  let b = (await rect(page, BOX))!;
  // Медленно вправо на 120 px и постоять: бросок погашен, x ≈ 120 (поле 280, квадрат 60 — граница 220)
  await swipe(b.x + 30, b.y + 30, 120, 0, 12, 30, 200);
  await page.waitForTimeout(900);
  let t = await texts();
  const x1 = Number(/x = (-?\d+)/.exec(t)![1]);
  check('палец вправо 120 px с паузой → x ≈ 120, скорость 0', Math.abs(x1 - 120) <= 3 && /velocity\.x = 0 /.test(t), t);

  // Резкий бросок вправо: квадрат упирается в границу 220 (поле 280 − 60), скорость > 0
  b = (await rect(page, BOX))!;
  await swipe(b.x + 30, b.y + 30, 60, 0, 4, 16);
  await page.waitForTimeout(1500);
  t = await texts();
  const v = Number(/velocity\.x = (-?\d+)/.exec(t)![1]);
  const x2 = Number(/x = (-?\d+)/.exec(t)![1]);
  check('бросок пальцем: скорость > 0, остановка на границе 216 (поле 280 − рамки 4 − 60)', v > 300 && Math.abs(x2 - 216) <= 2, t);

  // Вертикальная протяжка по квадрату: страница не прокручивается (touch-action: none), квадрат едет по y
  await resetScroll(page);
  b = (await rect(page, BOX))!;
  const y0 = await scrollY(page);
  await swipe(b.x + 30, b.y + 30, 0, 60, 10, 30, 150);
  await page.waitForTimeout(900);
  const b2 = (await rect(page, BOX))!;
  check('свайп вниз по квадрату: страница стоит, квадрат сдвинулся', (await scrollY(page)) === y0 && b2.y > b.y + 30, { scroll: await scrollY(page), dy: b2.y - b.y });

  // Свайп вверх по тексту под полем: страница прокручивается
  await resetScroll(page);
  const p = (await rect(page, 'p:last-of-type'))!;
  await swipe(150, p.y + 10, 0, -150, 10, 16);
  await page.waitForTimeout(600);
  check('свайп по тексту: страница прокручивается', (await scrollY(page)) > 50, { scrollY: await scrollY(page) });
  await page.context().close();
}

// ---------- 2. handleDemo ----------
async function handle() {
  console.log('handleDemo, 375 px, касания');
  const { page, swipe } = await preview(mod.handleDemo.code);
  const order = () => page.$$eval('li', (l) => l.map((x) => x.textContent!.replace('⠿', '').trim()));
  const start = await order();
  const tas = await page.evaluate(() => {
    const li = document.querySelector('li')!;
    return { item: getComputedStyle(li).touchAction, grip: getComputedStyle(li.querySelector('span')!).touchAction };
  });
  check('touch-action: у строки не задан (dragListener={false}), у ручки none', tas.item === 'auto' && tas.grip === 'none', tas);

  // Свайп вверх по тексту первой строки: страница прокручивается, порядок тот же
  const li = (await rect(page, 'li'))!;
  await swipe(li.x + 150, li.y + li.h / 2 + 100, 0, -1, 1, 16); // разминка, чтобы следующий жест не был первым
  await resetScroll(page);
  await page.waitForTimeout(200);
  await swipe(li.x + 150, li.y + li.h / 2, 0, -120, 10, 16);
  await page.waitForTimeout(600);
  check('свайп по тексту строки: страница прокручивается, порядок прежний', (await scrollY(page)) > 40 && (await order()).join() === start.join(), { scrollY: await scrollY(page), order: await order() });

  // Ручка первой строки — вниз на две строки: порядок меняется, страница стоит
  await resetScroll(page);
  await page.waitForTimeout(200);
  const grip = (await rect(page, 'li span'))!;
  const y0 = await scrollY(page);
  await swipe(grip.x + grip.w / 2, grip.y + grip.h / 2, 0, (li.h + 8) * 2 + 10, 20, 30, 100);
  await page.waitForTimeout(700);
  const after = await order();
  check('ручка вниз на две строки: первая стала третьей, страница стоит', after[2] === start[0] && (await scrollY(page)) === y0, { order: after, scrollY: await scrollY(page) });
  await page.context().close();
}

// ---------- 3. DragViz на странице урока ----------
async function viz() {
  console.log('DragViz на странице урока, 375 px, касания');
  const { page, swipe } = await context();
  await page.goto(`${ORIGIN}/learn/35-motion/05-gestures`);
  await page.waitForSelector('.drag-viz', { timeout: 20000 });
  await page.evaluate(() => document.querySelector('.drag-viz')!.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(400);
  // isMobile: при широком контенте Chrome растягивает раскладку (innerWidth > 375) и уменьшает масштаб
  const width = await page.evaluate(() => ({ layout: innerWidth, scroll: document.documentElement.scrollWidth }));
  check('страница в ширину экрана 375 px (не уменьшена)', width.layout === 375 && width.scroll === 375, width);
  const status = () => page.$eval('.dv-status', (e) => e.textContent!);
  const stats = () => page.$$eval('.drag-viz .sv-stats span', (l) => l.map((e) => e.textContent).join(' | '));
  const BOX = '[data-testid=drag-box] rect';

  // Вбок с паузой: квадрат едет, скорость 0, бросок не катится
  let b = (await rect(page, BOX))!;
  await swipe(b.x + b.w / 2, b.y + b.h / 2, 80, 0, 10, 30, 200);
  await page.waitForTimeout(600);
  check('палец вбок с паузой: квадрат сдвинулся, v = 0', /= 0 px\/с/.test(await stats()) && /Остановился в x = (\d+)/.test(await status()), { status: await status(), stats: (await stats()).slice(0, 120) });

  // Резко за правую границу: резинка, потом остановка ровно на 400
  b = (await rect(page, BOX))!;
  const track = (await rect(page, '.dv-track'))!;
  await swipe(b.x + b.w / 2, b.y + b.h / 2, track.x + track.w - 6 - (b.x + b.w / 2), 0, 5, 16);
  await page.waitForTimeout(2000);
  check('бросок пальцем вправо: остановка ровно на 400', /Остановился в x = 400$/.test(await status()), { status: await status(), stats: (await stats()).slice(0, 160) });

  // Вертикальный свайп по квадрату: прокручивает страницу (touch-action: pan-y), квадрат стоит
  b = (await rect(page, BOX))!;
  const y0 = await scrollY(page);
  await swipe(b.x + b.w / 2, b.y + b.h / 2, 0, -150, 10, 16);
  await page.waitForTimeout(600);
  const y1 = await scrollY(page);
  check('свайп вверх по квадрату: страница прокручивается, x прежний', y1 > y0 + 50 && /x = 400$/.test(await status()), { dy: y1 - y0, status: await status() });
  await page.context().close();
}

const run: [string, () => Promise<void>][] = [['drag', drag], ['handle', handle], ['viz', viz]];
for (const [name, fn] of run) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  try { await fn(); } catch (e) { bad++; console.log('  ✗ исключение', (e as Error).message.split('\n')[0]); }
}
console.log(`Проверок: ${ok + bad}, упало: ${bad}, ошибок страницы: ${errors.length}`);
if (errors.length) console.log([...new Set(errors)].slice(0, 5).join('\n'));
await browser.close();
