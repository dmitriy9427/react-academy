// Песочницы 35/07 (progressDemo, targetDemo, revealDemo, horizontalDemo) в настоящем Chrome: колесо мыши (1280 px)
// и касания CDP (375 px) внутри прокручиваемых блоков. Образец — playgrounds-35-05-in-chrome.mts.
//   npx vite build && npx tsx scripts/playgrounds-35-07-in-chrome.mts      (ONLY=progress,target,reveal,horizontal)
import { chromium, type Page } from 'playwright-core';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const DIST = 'dist';
const ORIGIN = 'http://localhost:5999';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const mod = await import(resolve('content/35-motion/07-scroll.ex.ts'));
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);

const browser = await chromium.launch({ channel: 'chrome' });
const errors: string[] = [];
let ok = 0, bad = 0;
const check = (label: string, cond: boolean, info: unknown = '') => {
  cond ? ok++ : bad++;
  console.log(cond ? '  ✓' : '  ✗', label, typeof info === 'string' ? info : JSON.stringify(info));
};
const near = (a: number, b: number, eps = 0.02) => Math.abs(a - b) <= eps;

async function preview(code: string, mobile: boolean) {
  const ctx = await browser.newContext(mobile
    ? { viewport: { width: 375, height: 640 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
    : { viewport: { width: 1280, height: 800 } });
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
  /** Медленная протяжка пальцем (без броска): пауза перед отпусканием гасит инерцию. */
  const swipe = async (x: number, y: number, dy: number, steps = 12) => {
    await touch('touchStart', x, y);
    for (let i = 1; i <= steps; i++) {
      await touch('touchMove', x, y + (dy * i) / steps);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(250);
    await touch('touchEnd', x, y + dy);
    await page.waitForTimeout(400);
  };
  await page.goto(`${ORIGIN}/preview.html`);
  await page.waitForFunction(() => document.readyState === 'complete');
  await page.evaluate((code) => postMessage({ type: 'preview', code }, '*'), code);
  await page.waitForFunction(() => document.querySelector('#root')?.childElementCount, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  /** Колесо мыши над центром прокручиваемого блока. */
  const wheel = async (dy: number) => {
    const r = await boxRect(page);
    await page.mouse.move(r.x + r.w / 2, r.y + Math.min(r.h / 2, 100));
    await page.mouse.wheel(0, dy);
    await page.waitForTimeout(500);
  };
  return { page, wheel, swipe };
}

const BOX = '[style*="overflow: auto"]';
const boxRect = (page: Page) => page.evaluate((sel) => {
  const r = document.querySelector(sel)!.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
}, BOX);
const scrollTop = (page: Page) => page.evaluate((sel) => document.querySelector(sel)!.scrollTop, BOX);
const pageState = (page: Page) => page.evaluate(() => ({ y: Math.round(scrollY), w: document.documentElement.scrollWidth }));
/** Матрица transform: a — scaleX, e — translateX, f — translateY. */
const matrix = (page: Page, pick: string) => page.evaluate((pick) => {
  const el = new Function('return ' + pick)() as Element;
  const m = new DOMMatrix(getComputedStyle(el).transform);
  return { a: +m.a.toFixed(3), e: +m.e.toFixed(1), f: +m.f.toFixed(1) };
}, pick);
const text = (page: Page, sel: string) => page.evaluate((sel) => document.querySelector(sel)!.textContent!, sel);

// ---------- 1. progressDemo ----------
async function progress() {
  for (const mobile of [false, true]) {
    console.log(`progressDemo, ${mobile ? '375 px, палец' : '1280 px, колесо'}`);
    const { page, wheel, swipe } = await preview(mod.progressDemo.code, mobile);
    const TOP = 'document.querySelector("#root > div > div:nth-child(1)")';
    const SMOOTH = 'document.querySelector("#root > div > div:nth-child(2)")';
    const BG = `document.querySelector('${BOX} > div > div')`;
    const max = await page.evaluate((s) => { const b = document.querySelector(s)!; return b.scrollHeight - b.clientHeight; }, BOX);
    if (mobile) { const r = await boxRect(page); await swipe(r.x + r.w / 2, r.y + 220, -180); }
    else await wheel(200);
    const st = await scrollTop(page);
    const top = await matrix(page, TOP);
    const smooth = await matrix(page, SMOOTH);
    check('блок прокрутился, страница — нет', st > 60 && (await pageState(page)).y === 0, { st, page: await pageState(page) });
    check('верхняя полоса = scrollTop / max', near(top.a, st / max), { scaleX: top.a, expect: +(st / max).toFixed(3) });
    check('подпись «прогресс N%» совпадает', (await text(page, '#root p')) === `прогресс ${Math.round((st / max) * 100)}%`, await text(page, '#root p'));
    check('параллакс: фон сдвинут на scrollTop · 0.5', near((await matrix(page, BG)).f, st * 0.5, 1), { f: (await matrix(page, BG)).f, st });
    await page.waitForTimeout(1500);
    const smoothLater = await matrix(page, SMOOTH);
    check('пружина догнала верхнюю полосу', near(smoothLater.a, top.a, 0.01), { right_after: smooth.a, later: smoothLater.a, top: top.a });
    // до конца и проверка 100%
    if (mobile) { for (let i = 0; i < 5; i++) { const r = await boxRect(page); await swipe(r.x + r.w / 2, r.y + 240, -220); } }
    else await wheel(3000);
    check('в конце блока: прогресс 100%, полоса 1', (await text(page, '#root p')) === 'прогресс 100%' && (await matrix(page, TOP)).a === 1, await text(page, '#root p'));
    check('нет горизонтальной прокрутки страницы', (await pageState(page)).w <= (mobile ? 375 : 1280), await pageState(page));
    await page.context().close();
  }
}

// ---------- 2. targetDemo ----------
async function target() {
  for (const mobile of [false, true]) {
    console.log(`targetDemo, ${mobile ? '375 px, палец' : '1280 px, колесо'}`);
    const { page, wheel, swipe } = await preview(mod.targetDemo.code, mobile);
    const value = async () => Number((await text(page, '#root p')).replace('прогресс ', ''));
    const bg = () => page.evaluate((s) => getComputedStyle(document.querySelector(s + ' > div:nth-child(2)')!).backgroundColor, BOX);
    const move = async (dy: number) => {
      if (mobile) { const r = await boxRect(page); await swipe(r.x + r.w / 2, r.y + (dy > 0 ? 260 : 40), -dy); }
      else await wheel(dy);
    };
    // card: top 420, h 140; окно 300. start end → end start: (st − 120) / 440
    check('в начале: прогресс 0, цель серая', (await value()) === 0 && (await bg()) === 'rgb(148, 163, 184)', { v: await value(), bg: await bg() });
    await move(200);
    let st = await scrollTop(page);
    check('start end → end start: (scrollTop − 120) / 440', near(await value(), Math.min(1, Math.max(0, (st - 120) / 440)), 0.011), { st, v: await value() });
    const mid = await bg();
    check('цвет между серым и зелёным', mid !== 'rgb(148, 163, 184)' && mid !== 'rgb(22, 163, 74)', mid);

    // Запись по умолчанию: выбор в select (у Chrome он нативный — выбираем через selectOption, как клавиатура)
    await page.selectOption('select', { index: 3 });
    await page.waitForTimeout(300);
    check('смена записи пересоздала сцену: scrollTop 0', (await scrollTop(page)) === 0, await scrollTop(page));
    check('по умолчанию в начале прогресс 1 (карточка ниже окна)', (await value()) === 1, await value());
    const seen: [number, number][] = [];
    for (let i = 0; i < 6; i++) { await move(90); seen.push([Math.round(await scrollTop(page)), await value()]); }
    // start start → end end: (st − 420) / (140 − 300) = (420 − st) / 160
    const okReverse = seen.every(([s, v]) => near(v, Math.min(1, Math.max(0, (420 - s) / 160)), 0.011));
    const descending = seen.every(([, v], i) => i === 0 || v <= seen[i - 1][1]);
    check('по умолчанию прогресс идёт 1 → 0 по (420 − scrollTop) / 160', okReverse && descending && seen.at(-1)![1] === 0, seen);
    await page.context().close();
  }
}

// ---------- 3. revealDemo ----------
async function reveal() {
  for (const mobile of [false, true]) {
    console.log(`revealDemo, ${mobile ? '375 px, палец' : '1280 px, колесо'}`);
    const { page, wheel, swipe } = await preview(mod.revealDemo.code, mobile);
    const cards = () => page.evaluate((s) => [...document.querySelectorAll(s + ' > div > div')]
      .map((el) => +Number(getComputedStyle(el).opacity).toFixed(2)), BOX);
    const label = () => text(page, '#root p');
    const move = async (dy: number) => {
      if (mobile) { const r = await boxRect(page); await swipe(r.x + r.w / 2, r.y + (dy > 0 ? 250 : 30), -dy); }
      else await wheel(dy);
      await page.waitForTimeout(400);
    };
    // колесо — шагами по 200px (как щелчки колеса), палец — по 220px
    const toEnd = async () => { for (let i = 0; i < 5; i++) await move(mobile ? 220 : 200); };
    const toTop = async () => { for (let i = 0; i < 5; i++) await move(mobile ? -220 : -200); };
    // окно 280: карточка 3 на 228–318, видно 52 из 90 (0.58 ≥ 0.5)
    let c = await cards();
    check('amount 0.5: видны 1–3, с 4-й погашены', c.slice(0, 3).every((o) => o === 1) && c.slice(3).every((o) => o === 0.1), c);
    check('useInView: конец не виден', (await label()) === 'useInView: конец списка не виден', await label());
    await toEnd();
    c = await cards();
    check('внизу: последние карточки проявились, конец виден', c.at(-1) === 1 && (await label()) === 'useInView: конец списка виден', { c, l: await label() });
    await toTop();
    c = await cards();
    check('once: наверху все пройденные остаются яркими', c.every((o) => o === 1), c);

    // снять once (настоящий клик / касание по чекбоксу)
    if (mobile) await page.tap('input[type=checkbox]'); else await page.click('input[type=checkbox]');
    await page.waitForTimeout(500);
    await toEnd();
    await toTop();
    c = await cards();
    check('без once: ушедшие из окна снова гаснут', c.slice(0, 3).every((o) => o === 1) && c.at(-1) === 0.1, c);

    // amount = 1 стрелками с клавиатуры (0 → … ползунок на 0.5, пять шагов вправо)
    await page.focus('input[type=range]');
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(600);
    c = await cards();
    check('amount 1: карточка 3 (видна на 58%) не проявилась', c[0] === 1 && c[1] === 1 && c[2] === 0.1, { c, label: await text(page, 'label:nth-of-type(2)') });
    if (!mobile) {
      // прыжок за один кадр: карточки посередине ни разу не были в окне (находка в уроке, раздел про whileInView)
      await page.click('input[type=checkbox]'); // once снова true, список пересоздан
      await page.waitForTimeout(500);
      await page.evaluate((s) => { const b = document.querySelector(s)!; b.scrollTop = 2000; }, BOX);
      await page.waitForTimeout(600);
      await page.evaluate((s) => { document.querySelector(s)!.scrollTop = 0; }, BOX);
      await page.waitForTimeout(600);
      c = await cards();
      check('прыжок 2000px вниз и обратно: середина так и не проявилась', c[3] === 0.1 && c[4] === 0.1 && c.at(-1) === 1, c);
    }
    check('блок прокручивался, страница — нет', (await pageState(page)).y === 0 && (await pageState(page)).w <= (mobile ? 375 : 1280), await pageState(page));
    await page.context().close();
  }
}

// ---------- 4. horizontalDemo ----------
async function horizontal() {
  for (const mobile of [false, true]) {
    console.log(`horizontalDemo, ${mobile ? '375 px, палец' : '1280 px, колесо'}`);
    const { page, wheel, swipe } = await preview(mod.horizontalDemo.code, mobile);
    const RIBBON = `document.querySelector('${BOX} > div > div > div')`;
    const sticky = () => page.evaluate((s) => {
      const box = document.querySelector(s)!;
      return Math.round((box.querySelector(':scope > div > div') as Element).getBoundingClientRect().top - box.getBoundingClientRect().top);
    }, BOX);
    const move = async (dy: number) => {
      if (mobile) { const r = await boxRect(page); await swipe(r.x + r.w / 2, r.y + (dy > 0 ? 260 : 40), -dy); }
      else await wheel(dy);
    };
    // секция: top 120, высота 1200, окно 300 → прогресс (st − 120) / 900, x = −(st − 120)
    const seen: { st: number; x: number; sticky: number }[] = [];
    for (let i = 0; i < 6; i++) {
      await move(200);
      seen.push({ st: Math.round(await scrollTop(page)), x: (await matrix(page, RIBBON)).e, sticky: await sticky() });
    }
    const formula = seen.every(({ st, x }) => near(x, -Math.min(900, Math.max(0, st - 120)), 1.5));
    check('лента едет вбок: x = −(scrollTop − 120), от 0 до −900', formula, seen);
    check('пока секция идёт — лента прилипла к верху окна', seen.filter(({ st }) => st >= 120 && st <= 1020).every((s) => s.sticky === 0), seen.map((s) => s.sticky));
    for (let i = 0; i < 6; i++) await move(200);
    const end = { st: Math.round(await scrollTop(page)), x: (await matrix(page, RIBBON)).e };
    check('после секции лента стоит на −900 и уезжает вверх', end.x === -900 && (await sticky()) < 0, { ...end, sticky: await sticky() });
    check('страница не прокрутилась, ширина в пределах окна', (await pageState(page)).y === 0 && (await pageState(page)).w <= (mobile ? 375 : 1280), await pageState(page));
    await page.context().close();
  }
}

const run: [string, () => Promise<void>][] = [['progress', progress], ['target', target], ['reveal', reveal], ['horizontal', horizontal]];
for (const [name, fn] of run) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  try { await fn(); } catch (e) { bad++; console.log('  ✗ исключение', (e as Error).message.split('\n')[0]); }
}
console.log(`Проверок: ${ok + bad}, упало: ${bad}, ошибок страницы: ${errors.length}`);
if (errors.length) console.log([...new Set(errors)].slice(0, 5).join('\n'));
await browser.close();
