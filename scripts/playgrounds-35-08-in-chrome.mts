// Песочницы 35/08 (reducedDemo, lazyDemo) в настоящем Chrome настоящей мышью и опыт «domAnimation без drag и layout».
// Значения читаются через getComputedStyle посреди анимации (opacity Motion может вести через WAAPI — в style её нет).
//   npx vite build && npx tsx scripts/playgrounds-35-08-in-chrome.mts      (ONLY=reduced,system,lazy,features)
import { chromium, type Page } from 'playwright-core';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const DIST = 'dist';
const ORIGIN = 'http://localhost:5999';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const mod = await import(resolve('content/35-motion/08-production.ex.ts'));
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);

const browser = await chromium.launch({ channel: 'chrome' });
const errors: string[] = [];
let ok = 0, bad = 0;
const check = (label: string, cond: boolean, info: unknown = '') => {
  cond ? ok++ : bad++;
  console.log(cond ? '  ✓' : '  ✗', label, typeof info === 'string' ? info : JSON.stringify(info));
};

async function preview(code: string, reducedMotion: 'reduce' | 'no-preference' = 'no-preference') {
  const ctx = await browser.newContext({ viewport: { width: 800, height: 600 }, reducedMotion });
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

/** Настоящий клик мышью по центру элемента. */
async function click(page: Page, sel: string) {
  const r = await page.locator(sel).first().boundingBox();
  if (!r) throw new Error(`нет ${sel}`);
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
}

/** Вычисленные значения: x и угол из матрицы, масштаб, ширина, прозрачность, цвет. */
const box = (page: Page, sel: string) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel) as HTMLElement;
    const cs = getComputedStyle(el);
    const m = new DOMMatrix(cs.transform === 'none' ? undefined : cs.transform);
    return {
      x: Math.round(m.m41),
      rotate: Math.round((Math.atan2(m.m12, m.m11) * 180) / Math.PI),
      scale: +Math.hypot(m.m11, m.m12).toFixed(2),
      width: Math.round(parseFloat(cs.width)),
      opacity: +Number(cs.opacity).toFixed(2),
      color: cs.backgroundColor,
    };
  }, sel);

const BLOCK = '[style*="height: 60px"]';
const START = 'rgb(124, 92, 255)', END = 'rgb(255, 122, 89)';
const between = (v: number, a: number, b: number) => v > Math.min(a, b) + 0.01 && v < Math.max(a, b) - 0.01;

// ---------- 1. reducedDemo: never / always, без key ----------
async function reduced() {
  console.log('reducedDemo, мышь');
  let page = await preview(mod.reducedDemo.code);
  await click(page, 'button');
  await page.waitForTimeout(350);
  let s = await box(page, BLOCK);
  check('never, 0,35 с из 1,2: сдвиг, поворот, ширина, прозрачность — все посреди пути',
    between(s.x, 0, 160) && between(s.rotate, 0, 180) && between(s.width, 60, 90) && between(s.opacity, 1, 0.4), s);
  await page.waitForTimeout(1200);
  s = await box(page, BLOCK);
  check('never, после конца: x 160, поворот 180 (±), масштаб 1,3, ширина 90, opacity 0,4, цвет #ff7a59',
    s.x === 160 && Math.abs(s.rotate) === 180 && s.scale === 1.3 && s.width === 90 && s.opacity === 0.4 && s.color === END, s);

  await click(page, 'label:has-text("always") input');
  await page.waitForTimeout(100);
  await click(page, 'button');
  await page.waitForTimeout(120);
  s = await box(page, BLOCK);
  check('always, 0,12 с: x, поворот, масштаб, ширина уже в цели (0 / 0 / 1 / 60)',
    s.x === 0 && s.rotate === 0 && s.scale === 1 && s.width === 60, s);
  check('always, 0,12 с: прозрачность и цвет ещё в пути', between(s.opacity, 0.4, 1) && s.color !== START && s.color !== END, s);
  await page.waitForTimeout(1300);
  s = await box(page, BLOCK);
  check('always, после конца: opacity 1, цвет #7c5cff', s.opacity === 1 && s.color === START, s);
  await page.context().close();

  // Без key: смонтированный MotionConfig новую политику не замечает — always всё равно анимирует сдвиг.
  // Заменять именно в JSX: та же подстрока «key={policy} » есть в комментарии песочницы.
  const noKey = mod.reducedDemo.code.replace('<MotionConfig key={policy} ', '<MotionConfig ');
  if (noKey === mod.reducedDemo.code) throw new Error('в коде нет key={policy}');
  page = await preview(noKey);
  await click(page, 'label:has-text("always") input');
  await click(page, 'button');
  await page.waitForTimeout(350);
  s = await box(page, BLOCK);
  check('без key: выбрали always, а сдвиг и ширина плавные (политика не сменилась)', between(s.x, 0, 160) && between(s.width, 60, 90), s);
  await page.context().close();
}

// ---------- 2. reducedDemo: user и системная настройка ----------
async function system() {
  for (const media of ['no-preference', 'reduce'] as const) {
    console.log(`reducedDemo, user, система prefers-reduced-motion: ${media}`);
    const page = await preview(mod.reducedDemo.code, media);
    const mq = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    check('matchMedia видит эмуляцию', mq === (media === 'reduce'), String(mq));
    await click(page, 'label:has-text("user") input');
    await page.waitForTimeout(100);
    await click(page, 'button');
    await page.waitForTimeout(300);
    const s = await box(page, BLOCK);
    if (media === 'reduce')
      check('user + reduce: сдвиг и ширина сразу в цели, прозрачность в пути', s.x === 160 && s.width === 90 && between(s.opacity, 1, 0.4), s);
    else check('user + no-preference: сдвиг и ширина плавные', between(s.x, 0, 160) && between(s.width, 60, 90), s);
    await page.context().close();
  }
}

// ---------- 3. lazyDemo ----------
async function lazy() {
  console.log('lazyDemo, мышь');
  const page = await preview(mod.lazyDemo.code);
  const cards = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('p')].map((p) => {
        const cs = getComputedStyle(p);
        return { opacity: +Number(cs.opacity).toFixed(2), x: Math.round(new DOMMatrix(cs.transform === 'none' ? undefined : cs.transform).m41) };
      }),
    );
  // Первый показ: preview уже прошёл 300 мс, набор приходит через 1,5 с
  let c = await cards();
  check('1,5 с, начало: карточка с initial невидима и сдвинута на −40, с initial={false} видна', c[0].opacity === 0 && c[0].x === -40 && c[1].opacity === 1 && c[1].x === 0, c);
  await page.waitForTimeout(1700);
  c = await cards();
  check('после прихода набора и анимации: обе видны, x 0', c[0].opacity === 1 && c[0].x === 0, c);

  const select = page.locator('select');
  const pick = async (value: string) => {
    // Настоящей мышью раскрыть список не выйдет (системное окно); фокус кликом, выбор — с клавиатуры, как у пользователя.
    await click(page, 'select');
    await select.selectOption(value);
  };
  await pick('3000');
  await page.waitForTimeout(2000);
  c = await cards();
  check('3 с, через 2 с: всё ещё невидима', c[0].opacity === 0, c);
  await page.waitForTimeout(1800);
  c = await cards();
  check('3 с, через 3,8 с: появилась', c[0].opacity === 1, c);

  await pick('never');
  await page.waitForTimeout(3500);
  c = await cards();
  check('«не загрузится», через 3,5 с: невидима навсегда, вторая видна', c[0].opacity === 0 && c[1].opacity === 1, c);
  await click(page, 'button');
  await page.waitForTimeout(500);
  c = await cards();
  check('«Перезагрузить» с тем же режимом — снова невидима', c[0].opacity === 0, c);

  await pick('0');
  await page.waitForTimeout(150);
  c = await cards();
  check('«сразу»: через 0,15 с уже проявляется', c[0].opacity > 0, c);
  await page.context().close();
}

// ---------- 4. domAnimation против domMax: drag и layout ----------
const FEATURES = (features: string, policy = 'never') => `
import { useState } from 'react';
import { LazyMotion, MotionConfig, ${features}, m } from 'motion/react';
export default function App() {
  const [wide, setWide] = useState(false);
  return (
    <LazyMotion features={${features}}><MotionConfig reducedMotion="${policy}">
      <m.div id="drag" drag="x" style={{ width: 60, height: 60, background: '#7c5cff', margin: 20 }} />
      <button onClick={() => setWide((w) => !w)}>Шире</button>
      <m.div id="layout" layout transition={{ duration: 1 }} style={{ width: wide ? 300 : 100, height: 40, background: '#ff7a59' }} />
    </MotionConfig></LazyMotion>
  );
}`;

async function features() {
  for (const set of ['domAnimation', 'domMax']) {
    console.log(`LazyMotion features={${set}}: drag и layout`);
    const page = await preview(FEATURES(set));
    const r = (await page.locator('#drag').boundingBox())!;
    await page.mouse.move(r.x + 30, r.y + 30);
    await page.mouse.down();
    for (let i = 1; i <= 10; i++) {
      await page.mouse.move(r.x + 30 + i * 12, r.y + 30);
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(150); // пауза гасит бросок
    await page.mouse.up();
    await page.waitForTimeout(300);
    const moved = Math.round((await page.locator('#drag').boundingBox())!.x - r.x);
    check(set === 'domMax' ? 'drag: тянется (≈ 120 px)' : 'drag: не тянется (0 px)', set === 'domMax' ? Math.abs(moved - 120) <= 5 : moved === 0, `${moved} px`);

    await click(page, 'button');
    await page.waitForTimeout(250);
    const w = Math.round((await page.locator('#layout').boundingBox())!.width);
    check(set === 'domMax' ? 'layout: через 0,25 с ширина на экране ещё в пути' : 'layout: ширина сразу 300 (без анимации)',
      set === 'domMax' ? between(w, 100, 300) : w === 300, `${w} px`);
    await page.context().close();
  }
  console.log('LazyMotion features={domMax} + reducedMotion="always": layout');
  const page = await preview(FEATURES('domMax', 'always'));
  await click(page, 'button');
  await page.waitForTimeout(250);
  const w = Math.round((await page.locator('#layout').boundingBox())!.width);
  check('layout при always: ширина сразу 300 (layout-анимации тоже мгновенны)', w === 300, `${w} px`);
  await page.context().close();
}

const RUN: Record<string, () => Promise<void>> = { reduced, system, lazy, features };
for (const [name, fn] of Object.entries(RUN)) if (!ONLY.length || ONLY.includes(name)) await fn();
console.log(`Проверок: ${ok + bad}, не прошло: ${bad}, ошибок страницы: ${errors.length}`);
if (errors.length) console.log(errors.slice(0, 5).join('\n'));
await browser.close();
process.exit(bad || errors.length ? 1 : 0);
