// Песочницы 35/09 в настоящем Chrome: мышь и касания (CDP, 375 px), замеры по кадрам. Образец для проверок песочниц.
//   npx vite build && npx tsx scripts/playgrounds-35-09-in-chrome.mts      (ONLY=tabs,modal,toast,sheet,sheet375,pages)
import { chromium, type Page } from 'playwright-core';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const DIST = 'dist';
const ORIGIN = 'http://localhost:5999';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm' };
const mod = await import(resolve('content/35-motion/09-recipes.ex.ts'));
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);

const browser = await chromium.launch({ channel: 'chrome' });
const errors: string[] = [];
let ok = 0, bad = 0;
const check = (label: string, cond: boolean, info: unknown = '') => {
  cond ? ok++ : bad++;
  console.log(cond ? '  ✓' : '  ✗', label, typeof info === 'string' ? info : JSON.stringify(info));
};

async function open(code: string, mobile = false) {
  const ctx = await browser.newContext(
    mobile ? { viewport: { width: 375, height: 700 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 900, height: 700 } },
  );
  const page = await ctx.newPage();
  await page.addInitScript('window.__name = (f) => f');
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.route(`${ORIGIN}/**`, (route) => {
    const file = join(DIST, new URL(route.request().url()).pathname);
    if (!existsSync(file)) return route.fulfill({ status: 404 });
    return route.fulfill({ body: readFileSync(file), contentType: TYPES[extname(file)] ?? 'application/octet-stream' });
  });
  await page.goto(`${ORIGIN}/preview.html`);
  await page.waitForFunction(() => document.readyState === 'complete');
  await page.evaluate((code) => postMessage({ type: 'preview', code }, '*'), code);
  await page.waitForFunction(() => document.querySelector('#root')?.childElementCount, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  return page;
}
const rect = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
  }, sel);
const center = async (page: Page, sel: string) => {
  const r = (await rect(page, sel))!;
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
};
// Замер по кадрам: fn вызывается в каждом кадре ms миллисекунд.
const frames = (page: Page, fnSrc: string, ms: number) =>
  page.evaluate(
    ({ fnSrc, ms }) =>
      new Promise<unknown[]>((done) => {
        const fn = new Function(`return (${fnSrc})()`);
        const out: unknown[] = [];
        const t0 = performance.now();
        const tick = () => {
          out.push(fn());
          performance.now() - t0 < ms ? requestAnimationFrame(tick) : done(out);
        };
        requestAnimationFrame(tick);
      }),
    { fnSrc, ms },
  );
const byText = (text: string) => `xpath=//*[normalize-space(text())="${text}"]`;

// ---------- 1. tabsDemo ----------
async function tabs() {
  console.log('tabsDemo');
  const page = await open(mod.tabsDemo.code);
  const btn = (i: number) => `button:nth-of-type(${i + 1})`;
  const tabSel = (i: number) => `div[style*="flex"] > button:nth-of-type(${i + 1})`;
  const PILL = 'span[style*="0.22"]';
  const LINE = 'span[style*="height: 3px"]';
  for (const wrong of [false, true]) {
    if (wrong) await page.click('input[type=checkbox]');
    const a = await rect(page, tabSel(0));
    const b = await rect(page, tabSel(1));
    await page.mouse.move(a!.x + 5, a!.y + a!.h / 2);
    await page.waitForTimeout(400);
    // В зазоре между вкладками 0 и 1
    await page.mouse.move(a!.x + a!.w + 7, a!.y + a!.h / 2, { steps: 4 });
    await page.waitForTimeout(100);
    const inGap = await page.$$eval(PILL, (l) => l.length);
    check(`${wrong ? 'ошибка' : 'верно'}: подсветка в зазоре`, wrong ? inGap === 0 : inGap === 1, `pill=${inGap}`);
    await page.mouse.move(b!.x + b!.w / 2, b!.y + b!.h / 2, { steps: 3 });
    const xs = (await frames(page, `() => { const p = document.querySelector('${PILL}'); return p ? Math.round(p.getBoundingClientRect().x) : null }`, 500)) as (number | null)[];
    const mid = xs.filter((x) => x !== null && x > a!.x + 2 && x < b!.x - 2).length;
    check(`${wrong ? 'ошибка' : 'верно'}: подсветка едет (кадров в пути)`, wrong ? mid === 0 : mid > 3, `start=${xs[0]} end=${xs.at(-1)} в пути=${mid}`);
  }
  await page.click('input[type=checkbox]');
  // Полоска: щелчок по вкладке 2
  const l0 = await rect(page, LINE);
  await page.click(tabSel(2));
  const lx = (await frames(page, `() => Math.round(document.querySelector('${LINE}').getBoundingClientRect().x)`, 600)) as number[];
  const t2 = await rect(page, tabSel(2));
  const midL = lx.filter((x) => x > l0!.x + 2 && x < t2!.x - 2).length;
  check('полоска едет к вкладке 2', midL > 3 && Math.abs(lx.at(-1)! - t2!.x) <= 1, `от ${l0!.x} до ${lx.at(-1)} (вкладка ${t2!.x}), в пути ${midL}`);
  // Уход мыши со всего ряда
  await page.mouse.move(400, 500);
  await page.waitForTimeout(500);
  check('мышь ушла — подсветки нет', (await page.$$(PILL)).length === 0);
  // Клавиатура
  await page.focus('input[type=checkbox]');
  await page.keyboard.press('Tab'); // вкладка 0
  await page.waitForTimeout(400);
  const p0 = await rect(page, PILL);
  await page.keyboard.press('Tab');
  await page.waitForTimeout(500);
  const p1 = await rect(page, PILL);
  check('Tab: подсветка у фокуса и переезжает', !!p0 && !!p1 && p1.x > p0.x, { p0: p0?.x, p1: p1?.x });
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  check('Enter: полоска под вкладкой 1', Math.abs((await rect(page, LINE))!.x - (await rect(page, tabSel(1)))!.x) <= 1);
  await page.context().close();
}

// ---------- 2. modalDemo ----------
async function modal() {
  console.log('modalDemo');
  const page = await open(mod.modalDemo.code);
  const card = (t: string) => `button:has-text("${t}")`;
  const rect = async (_p: Page, sel: string) => {
    const l = page.locator(sel);
    if (!(await l.count())) return null;
    const b = (await l.first().boundingBox())!;
    return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
  };
  const DIALOG = '[role=dialog]';
  const BACK = 'div[style*="0.45"]';
  const c = await rect(page, card('Море'));
  await page.mouse.click(c!.x + c!.w / 2, c!.y + c!.h / 2);
  const ws = (await frames(page, `() => { const d = document.querySelector('${DIALOG}'); return d ? Math.round(d.getBoundingClientRect().width) : null }`, 600)) as (number | null)[];
  const growing = ws.filter((w) => w !== null && w > c!.w + 5 && w < 315).length;
  check('окно растёт из карточки', ws[0] !== null && ws[0]! < 200 && growing > 3 && ws.at(-1) === 320, `первый ${ws[0]}, последний ${ws.at(-1)}, в пути ${growing}`);
  check('фокус на «Закрыть»', await page.evaluate(() => document.activeElement?.textContent === 'Закрыть'));
  // Закрыть Escape
  await page.keyboard.press('Escape');
  const ws2 = (await frames(page, `() => { const d = document.querySelector('${DIALOG}'); const b = [...document.querySelectorAll('button')].find(x => x.textContent === 'Море'); return [d ? 1 : 0, b ? Math.round(b.getBoundingClientRect().width) : null] }`, 700)) as [number, number | null][];
  const back = ws2.filter(([, w]) => w !== null && w > c!.w + 5).length;
  check('Escape: окно летит обратно в карточку', back > 3 && ws2.at(-1)![0] === 0 && ws2.at(-1)![1] === c!.w, { back, end: ws2.at(-1) });
  // Затемнение
  await page.click(card('Горы'));
  await page.waitForTimeout(600);
  await page.mouse.click(20, 650);
  await page.waitForTimeout(700);
  check('щелчок по затемнению закрывает', (await page.$$(DIALOG)).length === 0 && (await page.$$(BACK)).length === 0);
  // Крестик (кнопка «Закрыть»)
  await page.click(card('Лес'));
  await page.waitForTimeout(600);
  await page.click(`${DIALOG} button`);
  await page.waitForTimeout(700);
  check('кнопка «Закрыть» закрывает', (await page.$$(DIALOG)).length === 0);
  // Открыть и сразу закрыть, потом повторно открыть посреди выхода (медленно)
  await page.click('label:has-text("медленно") input');
  await page.click(card('Море'));
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const midExit = await rect(page, DIALOG);
  const cardNow = await rect(page, card('Море'));
  await page.mouse.click(cardNow!.x + cardNow!.w / 2, cardNow!.y + cardNow!.h / 2).catch(() => {});
  const ws3 = (await frames(page, `() => { const d = document.querySelectorAll('${DIALOG}'); const b = document.querySelectorAll('${BACK}'); return [d.length, b.length, d[0] ? Math.round(d[0].getBoundingClientRect().width) : null] }`, 2200)) as [number, number, number | null][];
  check('повторное открытие посреди выхода: одно окно и одно затемнение', ws3.every(([d, b]) => d <= 1 && b <= 2) && ws3.at(-1)![0] === 1 && ws3.at(-1)![1] === 1 && ws3.at(-1)![2] === 320,
    { midExit: midExit?.w, maxDialogs: Math.max(...ws3.map((x) => x[0])), maxBacks: Math.max(...ws3.map((x) => x[1])), end: ws3.at(-1) });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1800);
  await page.click('label:has-text("медленно") input');
  // Без AnimatePresence
  await page.click('label:has-text("без AnimatePresence") input');
  await page.click(card('Горы'));
  await page.waitForTimeout(600);
  const gc = await page.evaluate(() => 1);
  await page.keyboard.press('Escape');
  const fr = (await frames(page, `() => { const d = document.querySelector('${DIALOG}'); const b = document.querySelector('${BACK}'); const c = [...document.querySelectorAll('button')].find(x => x.textContent === 'Горы'); return [d ? 1 : 0, b ? 1 : 0, Math.round(c.getBoundingClientRect().width)] }`, 600)) as number[][];
  const cardBig = fr.filter((x) => x[2] > c!.w + 5).length;
  check('без AnimatePresence: окно и затемнение исчезли сразу, карточка прилетает', fr[0][0] === 0 && fr[0][1] === 0 && cardBig > 2 && fr.at(-1)![2] === c!.w, { first: fr[0], cardBig, gc });
  await page.context().close();
}

// ---------- 3. toastDemo ----------
async function toast() {
  console.log('toastDemo');
  const page = await open(mod.toastDemo.code);
  for (let i = 0; i < 5; i++) await page.click('button:has-text("Показать")');
  await page.waitForTimeout(500);
  const txt = () => page.evaluate(() => [...document.querySelectorAll('li span')].map((s) => s.textContent));
  const wait = () => page.evaluate(() => document.querySelector('span[style*="margin-left"]')!.textContent);
  check('видимых 3, ждут 2', (await page.$$('li')).length === 3 && (await wait()) === 'ждут: 2', { li: await txt(), w: await wait() });
  const ul = await rect(page, 'ul');
  await page.mouse.move(ul!.x + 100, ul!.y + 20);
  await page.waitForTimeout(150);
  const t1 = await txt();
  await page.waitForTimeout(1000);
  const t2 = await txt();
  check('наведение: отсчёт стоит', JSON.stringify(t1) === JSON.stringify(t2) && (await wait())!.includes('пауза'), { t1, t2 });
  // Закрыть среднее
  const mids = await page.$$('li');
  const midBefore = await txt();
  const y0 = await page.evaluate(() => [...document.querySelectorAll('li')].map((l) => Math.round(l.getBoundingClientRect().y)));
  await (await mids[1].$('button'))!.click();
  const ys = (await frames(page, `() => [...document.querySelectorAll('li')].map(l => Math.round(l.getBoundingClientRect().y) + ':' + getComputedStyle(l).position)`, 700)) as string[][];
  check('закрыли среднее: снова три, очередь подтянулась', (await page.$$('li')).length === 3 && (await wait())!.startsWith('ждут: 1'), { before: midBefore, after: await txt() });
  check('popLayout: уходящее вынуто из потока (absolute) в первом кадре', ys[0].some((s) => s.endsWith('absolute')), { y0, first: ys[0], last: ys.at(-1) });
  await page.mouse.move(600, 600);
  await page.waitForTimeout(300);
  const t3 = await txt();
  await page.waitForTimeout(700);
  check('мышь ушла: отсчёт идёт', JSON.stringify(t3) !== JSON.stringify(await txt()));
  await page.context().close();
}

// ---------- 4. sheetDemo ----------
async function sheet(mobile: boolean) {
  console.log('sheetDemo', mobile ? '375 px, касания' : 'мышь');
  const page = await open(mod.sheetDemo.code, mobile);
  const cdp = mobile ? await page.context().newCDPSession(page) : null;
  const touch = async (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    cdp!.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  // Протяжка: from → to за steps шагов с паузой dt мс
  const drag = async (x: number, y0: number, dy: number, steps: number, dt: number) => {
    if (mobile) {
      await touch('touchStart', x, y0);
      for (let i = 1; i <= steps; i++) { await touch('touchMove', x, y0 + (dy * i) / steps); await page.waitForTimeout(dt); }
      await touch('touchEnd', x, y0 + dy);
    } else {
      await page.mouse.move(x, y0);
      await page.mouse.down();
      for (let i = 1; i <= steps; i++) { await page.mouse.move(x, y0 + (dy * i) / steps); await page.waitForTimeout(dt); }
      await page.mouse.up();
    }
  };
  const last = () => page.evaluate(() => [...document.querySelectorAll('p')].find((p) => p.textContent!.startsWith('Последнее'))!.textContent);
  const openSheet = async () => {
    if (mobile) await page.tap('button:has-text("Открыть")'); else await page.click('button:has-text("Открыть")');
    await page.waitForTimeout(700);
  };
  const HANDLE = '[role=dialog] > div:first-child';
  await openSheet();
  const s0 = await rect(page, '[role=dialog]');
  check('шторка открыта у низа', !!s0 && s0.y + s0.h === 700, s0!);
  let h = await center(page, HANDLE);
  // Медленно чуть-чуть: 50 px
  await drag(h.x, h.y, 50, 10, 40);
  await page.waitForTimeout(150);
  await page.waitForTimeout(700);
  check('медленно 50 px → остаться', (await last())!.includes('остаться') && (await rect(page, '[role=dialog]'))!.y === s0!.y, await last());
  // Вверх: не уезжает выше (dragElastic top 0)
  h = await center(page, HANDLE);
  const upYs: number[] = [];
  if (mobile) { await touch('touchStart', h.x, h.y); for (let i = 1; i <= 8; i++) { await touch('touchMove', h.x, h.y - i * 10); await page.waitForTimeout(30); upYs.push((await rect(page, '[role=dialog]'))!.y); } await touch('touchEnd', h.x, h.y - 80); }
  else { await page.mouse.move(h.x, h.y); await page.mouse.down(); for (let i = 1; i <= 8; i++) { await page.mouse.move(h.x, h.y - i * 10); await page.waitForTimeout(30); upYs.push((await rect(page, '[role=dialog]'))!.y); } await page.mouse.up(); }
  await page.waitForTimeout(700);
  check('вверх не тянется', Math.min(...upYs) >= s0!.y - 1, { min: Math.min(...upYs), top: s0!.y, last: await last() });
  // Список прокручивается, шторка стоит
  const ULs = '[role=dialog] ul';
  const ul = await center(page, ULs);
  if (mobile) {
    await touch('touchStart', ul.x, ul.y + 60);
    for (let i = 1; i <= 10; i++) { await touch('touchMove', ul.x, ul.y + 60 - i * 12); await page.waitForTimeout(16); }
    await touch('touchEnd', ul.x, ul.y - 60);
  } else {
    await page.mouse.move(ul.x, ul.y);
    await page.mouse.wheel(0, 120);
  }
  await page.waitForTimeout(500);
  const scrolled = await page.evaluate((s) => document.querySelector(s)!.scrollTop, ULs);
  check('список прокручивается, шторка на месте', scrolled > 20 && (await rect(page, '[role=dialog]'))!.y === s0!.y, { scrollTop: scrolled });
  // Тянуть за список мышью (не полоска) — шторка не едет
  if (!mobile) {
    await drag(ul.x, ul.y, 120, 8, 20);
    await page.waitForTimeout(300);
    check('тяга за список не двигает шторку', (await rect(page, '[role=dialog]'))!.y === s0!.y);
  }
  // Далеко и медленно: 150 px > 280/3
  h = await center(page, HANDLE);
  await drag(h.x, h.y, 150, 15, 50);
  await page.waitForTimeout(800);
  check('медленно 150 px → закрыть', (await last())!.includes('закрыть') && (await page.$$('[role=dialog]')).length === 0, await last());
  // Коротко и резко
  await openSheet();
  h = await center(page, HANDLE);
  await drag(h.x, h.y, 60, 3, 8);
  await page.waitForTimeout(800);
  check('резко 60 px → закрыть', (await last())!.includes('закрыть') && (await page.$$('[role=dialog]')).length === 0, await last());
  // Кнопка «Закрыть»
  await openSheet();
  if (mobile) await page.tap('[role=dialog] button'); else await page.click('[role=dialog] button');
  await page.waitForTimeout(700);
  check('кнопка «Закрыть»', (await page.$$('[role=dialog]')).length === 0);
  await page.context().close();
}

// ---------- 5. pagesDemo ----------
async function pages() {
  console.log('pagesDemo');
  const page = await open(mod.pagesDemo.code);
  const sample = `() => [...document.querySelectorAll('main')].map(m => m.textContent + '@' + (+getComputedStyle(m).opacity).toFixed(2))`;
  await page.click('a:has-text("two")');
  const f1 = (await frames(page, sample, 1300)) as string[][];
  const leaving1 = f1.filter((x) => x.length === 1 && +x[0].split('@')[1] < 0.9 && +x[0].split('@')[1] > 0.1).map((x) => x[0].split('@')[0]);
  check('<Outlet />: гаснет уже новая страница', leaving1.length > 3 && leaving1.every((t) => t === 'Страница two') && f1.at(-1)!.join() === 'Страница two@1.00', { гаснет: [...new Set(leaving1)], конец: f1.at(-1) });
  await page.click('input[type=checkbox]');
  await page.click('a:has-text("three")');
  const f2 = (await frames(page, sample, 1300)) as string[][];
  const texts = f2.map((x) => x.map((s) => s.split('@')[0]).join('|'));
  const firstHalf = texts.slice(0, Math.floor(texts.length / 3));
  check('useOutlet(): гаснет старая, потом новая', firstHalf.every((t) => t === 'Страница two') && f2.at(-1)!.join() === 'Страница three@1.00', { начало: [...new Set(firstHalf)], конец: f2.at(-1) });
  await page.context().close();
}

const run: [string, () => Promise<void>][] = [
  ['tabs', tabs], ['modal', modal], ['toast', toast], ['sheet', () => sheet(false)], ['sheet375', () => sheet(true)], ['pages', pages],
];
for (const [name, fn] of run) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  try { await fn(); } catch (e) { bad++; console.log('  ✗ исключение', (e as Error).message.split('\n')[0]); }
}
console.log(`Проверок: ${ok + bad}, упало: ${bad}, ошибок страницы: ${errors.length}`);
if (errors.length) console.log([...new Set(errors)].slice(0, 5).join('\n'));
await browser.close();
