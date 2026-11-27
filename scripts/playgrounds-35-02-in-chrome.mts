// Песочница 35/02 variantsDemo настоящей мышью в Chrome (очередь from first/last/center, «свой animate» у второго пункта,
// whileHover спускается к стрелке) и визуализация VariantsViz на странице урока. Образец — playgrounds-35-06-in-chrome.mts.
//   npx vite build && npx tsx scripts/playgrounds-35-02-in-chrome.mts      (ONLY=demo,hover,viz; SHOT=<папка> — снимки viz)
import { chromium, type Page } from 'playwright-core';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const DIST = 'dist';
const ORIGIN = 'http://localhost:5999';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const mod = await import(resolve('content/35-motion/02-variants.ex.ts'));
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);
const SHOT = process.env.SHOT;

const browser = await chromium.launch({ channel: 'chrome' });
const errors: string[] = [];
let ok = 0, bad = 0;
const check = (label: string, cond: boolean, info: unknown = '') => {
  cond ? ok++ : bad++;
  console.log(cond ? '  ✓' : '  ✗', label, typeof info === 'string' ? info : JSON.stringify(info));
};

async function context(width = 1280, isMobile = false) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile, hasTouch: isMobile });
  const page = await ctx.newPage();
  await page.addInitScript('window.__name = (f) => f');
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.route(`${ORIGIN}/**`, (route) => {
    let file = join(DIST, new URL(route.request().url()).pathname);
    if (!existsSync(file) || !extname(file)) file = join(DIST, 'index.html'); // SPA
    return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] ?? 'application/octet-stream' });
  });
  return page;
}

async function preview(code: string) {
  const page = await context();
  await page.goto(`${ORIGIN}/preview.html`);
  await page.waitForFunction(() => document.readyState === 'complete');
  await page.evaluate((code) => postMessage({ type: 'preview', code }, '*'), code);
  await page.waitForFunction(() => document.querySelector('#root')?.childElementCount, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  return page;
}

/** Настоящий клик мышью по центру элемента. */
async function click(page: Page, selector: string) {
  const box = (await page.locator(selector).first().boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

/**
 * Клик мышью и запись, когда каждый из элементов начал проявляться (opacity > 0.02), в секундах от клика.
 * Время клика — из обработчика pointerdown в странице, кадры — requestAnimationFrame.
 */
async function startsAfterClick(page: Page, button: string, items: string, ms = 1400) {
  await page.evaluate(({ button, items, ms }) => {
    const w = window as any;
    w.__starts = null;
    const btn = document.querySelector(button)!;
    btn.addEventListener('pointerdown', () => {
      const t0 = performance.now();
      const els = [...document.querySelectorAll(items)] as HTMLElement[];
      const start: (number | null)[] = els.map(() => null);
      const tick = () => {
        const t = performance.now() - t0;
        els.forEach((el, i) => {
          if (start[i] === null && Number(getComputedStyle(el).opacity) > 0.02) start[i] = Math.round(t) / 1000;
        });
        if (t < ms) requestAnimationFrame(tick); else w.__starts = start;
      };
      requestAnimationFrame(tick);
    }, { once: true });
  }, { button, items, ms });
  await click(page, button);
  await page.waitForFunction(() => (window as any).__starts !== null, null, { timeout: ms + 3000 });
  return page.evaluate(() => (window as any).__starts as (number | null)[]);
}

const near = (got: (number | null)[], want: (number | null)[], tol = 0.05) =>
  got.length === want.length && got.every((g, i) => (want[i] === null ? g === null : g !== null && Math.abs(g - want[i]!) <= tol));
const opacities = (page: Page, sel: string) =>
  page.$$eval(sel, (els) => els.map((el) => +Number(getComputedStyle(el).opacity).toFixed(2)));

// ---------- 1. variantsDemo: очередь и «свой animate» ----------
async function demo() {
  console.log('variantsDemo, 1280 px, мышь');
  const page = await preview(mod.variantsDemo.code);
  const BTN = '#root button';
  const LI = '#root li';
  check('в начале все 5 пунктов прозрачны', (await opacities(page, LI)).every((o) => o === 0), await opacities(page, LI));

  // Пауза перед стартом у первого пункта — одна кадровая неточность; сравниваем разницы с первым.
  const rel = (s: (number | null)[]) => { const m = Math.min(...(s.filter((x) => x !== null) as number[])); return s.map((x) => (x === null ? null : +(x - m).toFixed(3))); };

  const first = await startsAfterClick(page, BTN, LI);
  check('from first: старты 0 / 0.15 / 0.30 / 0.45 / 0.60 с', near(rel(first), [0, 0.15, 0.3, 0.45, 0.6]), first);
  await page.waitForTimeout(600);
  await click(page, BTN); // закрыть
  await page.waitForTimeout(1300);
  check('после «Закрыть» все снова прозрачны', (await opacities(page, LI)).every((o) => o === 0), await opacities(page, LI));

  await page.selectOption('#root select', 'last');
  const last = await startsAfterClick(page, BTN, LI);
  check('from last: очередь с конца 0.60 … 0', near(rel(last), [0.6, 0.45, 0.3, 0.15, 0]), last);
  await page.waitForTimeout(600);
  await click(page, BTN);
  await page.waitForTimeout(1300);

  await page.selectOption('#root select', 'center');
  const center = await startsAfterClick(page, BTN, LI);
  check('from center: 0.30 / 0.15 / 0 / 0.15 / 0.30 (середина первой)', near(rel(center), [0.3, 0.15, 0, 0.15, 0.3]), center);
  await page.waitForTimeout(600);
  await click(page, BTN);
  await page.waitForTimeout(1300);

  // Галочка «у второго пункта свой animate»
  await page.selectOption('#root select', 'first');
  await click(page, '#root input[type=checkbox]');
  await page.waitForTimeout(900);
  const solo = await opacities(page, LI);
  const bg = await page.$$eval(LI, (els) => getComputedStyle(els[1]).backgroundColor);
  check('галочка: второй пункт (жёлтый) сразу виден при закрытом меню, остальные прозрачны', solo[1] === 1 && [0, 2, 3, 4].every((i) => solo[i] === 0) && bg === 'rgb(255, 227, 179)', { solo, bg });
  const own = await startsAfterClick(page, BTN, LI);
  check('галочка: второй уже открыт, остальные 0 / 0.15 / 0.30 / 0.45 — номер он не занимает', own[1]! <= 0.02 && near(rel([own[0], own[2], own[3], own[4]]), [0, 0.15, 0.3, 0.45]), own);
  await page.waitForTimeout(600);
  await click(page, BTN);
  await page.waitForTimeout(1300);
  const closedOwn = await opacities(page, LI);
  check('галочка: «Закрыть» не трогает второй пункт', closedOwn[1] === 1 && [0, 2, 3, 4].every((i) => closedOwn[i] === 0), closedOwn);

  // Снять галочку: пункт монтируется заново (новый key) и встаёт в очередь на своё место в DOM
  await click(page, '#root input[type=checkbox]');
  await page.waitForTimeout(500);
  check('без галочки второй снова прозрачный (слушает меню)', (await opacities(page, LI))[1] === 0, await opacities(page, LI));
  const back = await startsAfterClick(page, BTN, LI);
  check('без галочки: снова 0 / 0.15 / … — порядок по DOM, а не по времени монтирования', near(rel(back), [0, 0.15, 0.3, 0.45, 0.6]), back);
  await page.context().close();
}

// ---------- 2. variantsDemo: наведение ----------
async function hover() {
  console.log('variantsDemo, наведение мышью на карточку');
  const page = await preview(mod.variantsDemo.code);
  const CARD = '#root > div > div';
  const ARROW = `${CARD} span`;
  const state = () => page.evaluate(({ CARD, ARROW }) => {
    const m = (el: Element) => new DOMMatrix(getComputedStyle(el).transform);
    return { arrowX: +m(document.querySelector(ARROW)!).e.toFixed(1), cardScale: +m(document.querySelector(CARD)!).a.toFixed(3) };
  }, { CARD, ARROW });
  check('без наведения: стрелка 0, карточка 1', JSON.stringify(await state()) === '{"arrowX":0,"cardScale":1}', await state());
  // Наводим на левый край карточки — далеко от стрелки: метка 'hover' идёт от карточки, а не от стрелки
  const box = (await page.locator(CARD).boundingBox())!;
  await page.mouse.move(box.x - 40, box.y - 40);
  await page.mouse.move(box.x + 12, box.y + box.height / 2, { steps: 5 });
  await page.waitForTimeout(900);
  const on = await state();
  check('наведение на край карточки: стрелка уехала на 12 px, карточка 1.03', Math.abs(on.arrowX - 12) < 0.3 && Math.abs(on.cardScale - 1.03) < 0.003, on);
  await page.mouse.move(box.x + box.width + 100, box.y - 60, { steps: 5 });
  await page.waitForTimeout(900);
  const off = await state();
  check('мышь ушла: стрелка и карточка вернулись', Math.abs(off.arrowX) < 0.3 && Math.abs(off.cardScale - 1) < 0.003, off);
  await page.context().close();
}

// ---------- 3. VariantsViz на странице урока ----------
async function viz() {
  console.log('VariantsViz, страница урока 35/02');
  const page = await context();
  await page.goto(`${ORIGIN}/learn/35-motion/02-variants`);
  await page.waitForSelector('figure.vv', { timeout: 20000 });
  await page.locator('figure.vv').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  const OPEN = 'figure.vv .btn-primary';
  const ITEMS = 'figure.vv .vv-item';
  const tab = (label: string) => `figure.vv .fv-tabs button:has-text('${label}')`;

  check('в начале A, B, C прозрачны', (await opacities(page, ITEMS)).every((o) => o === 0), await opacities(page, ITEMS));
  const s1 = await startsAfterClick(page, OPEN, ITEMS);
  check('только variants: A, B, C от клика на 0.2 / 0.3 / 0.4 с', near(s1, [0.2, 0.3, 0.4], 0.04), s1);
  const status1 = await page.$$eval('figure.vv .vv-status', (els) => els.map((e) => e.textContent));
  check('подписи: №0 / №1 / №2, open', status1.every((s, i) => s!.startsWith(`№${i}`) && s!.includes('open')), status1);
  await click(page, OPEN); // закрыть
  await page.waitForTimeout(800);

  await click(page, tab('animate="open"'));
  await page.waitForTimeout(700);
  const b = await opacities(page, ITEMS);
  check('animate="open" у B: B сразу виден, A и C прозрачны, связь B перечёркнута', b[1] === 1 && b[0] === 0 && b[2] === 0 && (await page.locator('figure.vv .vv-off .vv-cut').count()) === 1, b);
  const s2 = await startsAfterClick(page, OPEN, ITEMS);
  check('animate="open" у B: A — 0.2 с, C — 0.3 с (сдвинулся на место B)', s2[1]! <= 0.02 && near([s2[0], s2[2]], [0.2, 0.3], 0.04), s2);
  const lanes = await page.$$eval('figure.vv .vv-lane .vv-d, figure.vv .vv-none', (els) => els.map((e) => e.textContent));
  check('шкала: 0.2 с / метка не приходит / 0.3 с', JSON.stringify(lanes) === '["0.2 с","метка не приходит","0.3 с"]', lanes);
  await click(page, OPEN);
  await page.waitForTimeout(800);
  const closed = await opacities(page, ITEMS);
  check('«Закрыть меню»: B остаётся открытым', closed[1] === 1 && closed[0] === 0 && closed[2] === 0, closed);

  await click(page, tab('initial="closed"'));
  const s3 = await startsAfterClick(page, OPEN, ITEMS);
  check('initial="closed" у B: B не появляется никогда, C — 0.3 с', s3[1] === null && near([s3[0], s3[2]], [0.2, 0.3], 0.04), s3);

  await click(page, tab('inherit={false}'));
  await page.waitForTimeout(300);
  check('inherit={false}: B виден сразу, хотя меню закрыто', (await opacities(page, ITEMS))[1] === 1, await opacities(page, ITEMS));

  await click(page, tab('animate={{…}}'));
  const s4 = await startsAfterClick(page, OPEN, ITEMS);
  const rot = await page.$$eval(ITEMS, (els) => { const m = new DOMMatrix(getComputedStyle(els[1]).transform); return +(Math.atan2(m.b, m.a) * 180 / Math.PI).toFixed(1); });
  check('объект в animate: B в очереди (0.2 / 0.3 / 0.4) и повёрнут на 5°', near(s4, [0.2, 0.3, 0.4], 0.04) && rot === 5, { s4, rot });
  if (SHOT) await page.locator('figure.vv').screenshot({ path: join(SHOT, 'vv-1280.png') });

  // Замедление: при ×4 старт A — 0.8 с
  await click(page, tab('только variants'));
  await click(page, 'figure.vv .fv-check input');
  const s5 = await startsAfterClick(page, OPEN, ITEMS, 2400);
  check('замедлить в 4 раза: A, B, C на 0.8 / 1.2 / 1.6 с', near(s5, [0.8, 1.2, 1.6], 0.08), s5);
  await page.context().close();

  // 375 px: ничего не вылезает за ширину
  const m = await context(375, true);
  await m.goto(`${ORIGIN}/learn/35-motion/02-variants`);
  await m.waitForSelector('figure.vv', { timeout: 20000 });
  await m.locator('figure.vv').scrollIntoViewIfNeeded();
  const fit = await m.evaluate(() => {
    const f = document.querySelector('figure.vv')!;
    const r = f.getBoundingClientRect();
    const over = [...f.querySelectorAll('*')].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > r.right + 1 || b.left < r.left - 1); }).map((e) => e.className).slice(0, 5);
    return { right: Math.round(r.right), over };
  });
  check('375 px: фигура в экране, ничего не торчит за её край', fit.right <= 375 && fit.over.length === 0, fit);
  const tb = (await m.locator('figure.vv .btn-primary').boundingBox())!;
  await m.touchscreen.tap(tb.x + tb.width / 2, tb.y + tb.height / 2);
  await m.waitForTimeout(1000);
  check('375 px: касание открывает меню', (await opacities(m, ITEMS)).every((o) => o === 1), await opacities(m, ITEMS));
  if (SHOT) await m.locator('figure.vv').screenshot({ path: join(SHOT, 'vv-375.png') });
  await m.context().close();
}

const run: [string, () => Promise<void>][] = [['demo', demo], ['hover', hover], ['viz', viz]];
for (const [name, fn] of run) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  try { await fn(); } catch (e) { bad++; console.log('  ✗ исключение', (e as Error).message.split('\n')[0]); }
}
console.log(`Проверок: ${ok + bad}, упало: ${bad}, ошибок страницы: ${errors.length}`);
if (errors.length) console.log([...new Set(errors)].slice(0, 5).join('\n'));
await browser.close();
