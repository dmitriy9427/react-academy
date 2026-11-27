// Песочницы 35/06 (followDemo, springDemo, sequenceDemo) настоящей мышью в Chrome и сверка CodeSteps «Что происходит
// после x.set» и Sequence «Три события мыши» с настоящим Motion. Образец — playgrounds-35-07-in-chrome.mts.
//   npx vite build && npx tsx scripts/playgrounds-35-06-in-chrome.mts      (ONLY=follow,spring,sequence,probe,page)
import { chromium, type Page } from 'playwright-core';
import { existsSync, readFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const DIST = 'dist';
const ORIGIN = 'http://localhost:5999';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const mod = await import(resolve('content/35-motion/06-motion-values.ex.ts'));
const ONLY = (process.env.ONLY ?? '').split(',').filter(Boolean);

const browser = await chromium.launch({ channel: 'chrome' });
const errors: string[] = [];
let ok = 0, bad = 0;
const check = (label: string, cond: boolean, info: unknown = '') => {
  cond ? ok++ : bad++;
  console.log(cond ? '  ✓' : '  ✗', label, typeof info === 'string' ? info : JSON.stringify(info));
};

async function context(width = 1280) {
  const ctx = await browser.newContext({ viewport: { width, height: 800 } });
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

type Rect = { x: number; y: number; w: number; h: number; cx: number; cy: number };
const rect = (page: Page, pick: string) => page.evaluate((pick) => {
  const r = (new Function('return ' + pick)() as Element).getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 };
}, pick) as Promise<Rect>;
const text = (page: Page, pick: string) => page.evaluate((pick) => (new Function('return ' + pick)() as Element).textContent!, pick);
const dist = (a: { cx: number; cy: number }, x: number, y: number) => Math.hypot(a.cx - x, a.cy - y);

// ---------- 1. followDemo ----------
async function follow() {
  console.log('followDemo, 1280 px, мышь');
  const page = await preview(mod.followDemo.code);
  const block = (i: number) => `document.querySelector('#root > div > div:nth-child(${i})')`;
  const field = (i: number) => `${block(i)}.querySelector(':scope > div')`;
  const dot = (i: number) => `${field(i)}.firstElementChild`;
  const renders = async (i: number) => Number(await text(page, `${block(i)}.querySelector('b')`));
  const xLabel = async (i: number) => (await text(page, `${block(i)}.querySelector('p')`)).match(/x = (\d+)/)![1];

  check('в начале: оба счётчика 1', (await renders(1)) === 1 && (await renders(2)) === 1, [await renders(1), await renders(2)]);
  // мышь по левому (useState) полю: 30 шагов
  const f1 = await rect(page, field(1));
  await page.mouse.move(f1.x + 10, f1.y + 20);
  await page.mouse.move(f1.x + 300, f1.y + 90, { steps: 30 });
  await page.waitForTimeout(100);
  const r1 = await renders(1);
  check('useState: счётчик рендеров растёт с каждым движением', r1 >= 25, r1);
  check('useState: motion value-блок не перерисовался', (await renders(2)) === 1, await renders(2));
  check('useState: точка под курсором, подпись x = 300', dist(await rect(page, dot(1)), f1.x + 300, f1.y + 90) < 1 && (await xLabel(1)) === '300', { d: dist(await rect(page, dot(1)), f1.x + 300, f1.y + 90), x: await xLabel(1) });

  // мышь по правому полю
  const f2 = await rect(page, field(2));
  await page.mouse.move(f2.x + 10, f2.y + 20);
  await page.mouse.move(f2.x + 420, f2.y + 70, { steps: 30 });
  await page.waitForTimeout(100);
  check('motion value: счётчик рендеров стоит на 1', (await renders(2)) === 1, await renders(2));
  check('motion value: левый счётчик не изменился', (await renders(1)) === r1, [r1, await renders(1)]);
  check('motion value: точка под курсором, подпись x = 420', dist(await rect(page, dot(2)), f2.x + 420, f2.y + 70) < 1 && (await xLabel(2)) === '420', { d: dist(await rect(page, dot(2)), f2.x + 420, f2.y + 70), x: await xLabel(2) });
  await page.context().close();
}

// ---------- 2. springDemo ----------
async function spring() {
  console.log('springDemo, 1280 px, мышь');
  const page = await preview(mod.springDemo.code);
  const FIELD = `document.querySelector('#root > div > div')`;
  const CARD = `${FIELD}.children[0]`;
  const DOT = `${FIELD}.children[1]`;
  const tilt = () => page.evaluate((pick) => {
    const el = new Function('return ' + pick)() as HTMLElement;
    const m = new DOMMatrix(getComputedStyle(el).transform);
    return { rotate: +(Math.atan2(m.b, m.a) * 180 / Math.PI).toFixed(1), shadow: getComputedStyle(el).boxShadow };
  }, CARD);
  const shadowX = (s: string) => Number(s.match(/\) (-?[\d.]+)px/)![1]);
  const f = await rect(page, FIELD);

  const card0 = await rect(page, CARD);
  check('в начале карточка в (150, 110) поля', Math.abs(card0.cx - f.x - 150) < 1 && Math.abs(card0.cy - f.y - 110) < 1, { x: card0.cx - f.x, y: card0.cy - f.y });

  // быстрое движение вправо: точка сразу под курсором, карточка отстаёт, наклон «+», тень «−»
  await page.mouse.move(f.x + 150, f.y + 110);
  await page.mouse.move(f.x + 600, f.y + 110, { steps: 6 });
  await page.waitForTimeout(30);
  const dot = await rect(page, DOT);
  const lag = await rect(page, CARD);
  const t = await tilt();
  check('серая точка под курсором', dist(dot, f.x + 600, f.y + 110) < 1, dist(dot, f.x + 600, f.y + 110));
  check('карточка отстаёт от курсора', f.x + 600 - lag.cx > 100, Math.round(f.x + 600 - lag.cx));
  check('движение вправо: наклон по часовой (> 5°), тень влево', t.rotate > 5 && shadowX(t.shadow) < -5, t);
  await page.waitForTimeout(1500);
  const settled = await rect(page, CARD);
  const t2 = await tilt();
  check('через 1.5 с карточка догнала, наклон и тень ≈ 0', dist(settled, f.x + 600, f.y + 110) < 1 && Math.abs(t2.rotate) < 0.5 && Math.abs(shadowX(t2.shadow)) < 0.5, { d: dist(settled, f.x + 600, f.y + 110), ...t2 });

  // влево: знаки меняются
  await page.mouse.move(f.x + 200, f.y + 110, { steps: 6 });
  await page.waitForTimeout(30);
  const t3 = await tilt();
  check('движение влево: наклон против часовой, тень вправо', t3.rotate < -5 && shadowX(t3.shadow) > 5, t3);
  await page.waitForTimeout(1500);

  /** Мышь прыжком в toX; за ms мс пишем центр карточки: сколько осталось и насколько проскочила цель. */
  const measure = async (fromX: number, toX: number, ms = 250) => {
    await page.mouse.move(f.x + toX, f.y + 110, { steps: 2 });
    const xs = await page.evaluate(({ pick, ms }) => new Promise<number[]>((done) => {
      const out: number[] = [];
      const t0 = performance.now();
      const tick = () => {
        const r = (new Function('return ' + pick)() as Element).getBoundingClientRect();
        out.push(r.x + r.width / 2);
        if (performance.now() - t0 < ms) requestAnimationFrame(tick); else done(out);
      };
      tick();
    }), { pick: CARD, ms });
    const dir = Math.sign(toX - fromX);
    const rel = xs.map((x) => (x - f.x - toX) * dir); // < 0 — ещё не дошла, > 0 — проскочила
    return { left: Math.round(-rel.at(-1)!), overshoot: Math.round(Math.max(0, ...rel)) };
  };
  const slider = (i: number) => `document.querySelectorAll('#root input[type=range]')[${i}]`;
  /** Настоящий клик по краю дорожки (rect берём заново: подпись слева меняет ширину). */
  const clickEdge = async (i: number, side: 'left' | 'right') => {
    const s = await rect(page, slider(i));
    await page.mouse.click(side === 'left' ? s.x + 2 : s.x + s.w - 2, s.cy);
    await page.waitForTimeout(100);
  };
  const labels = async () => (await text(page, `document.querySelector('#root > div')`)).replace(/\s+/g, ' ').slice(0, 30);

  await page.mouse.move(f.x + 200, f.y + 110);
  await page.waitForTimeout(1200);
  const base = await measure(200, 500, 400);
  check('200/20: за 0.4 с почти дошла, проскок небольшой', base.left < 10 && base.overshoot < 30, base);
  await page.waitForTimeout(1200);

  // «пружинистая»: stiffness 800, damping 2 — без перемонтирования, тот же экземпляр
  await clickEdge(0, 'right');
  await clickEdge(1, 'left');
  check('клики по дорожкам: stiffness 800, damping 2', (await labels()) === 'stiffness 800 damping 2 ', await labels());
  const bouncy = await measure(500, 200, 400);
  check('800/2 действует сразу: карточка проскакивает курсор далеко', bouncy.overshoot > 150, { base, bouncy });

  // «вязкая»: damping 80, stiffness 20
  await clickEdge(1, 'right');
  await page.waitForTimeout(1500);
  await clickEdge(0, 'left');
  check('клики по дорожкам: stiffness 20, damping 80', (await labels()) === 'stiffness 20 damping 80 ', await labels());
  await page.waitForTimeout(300);
  const soft = await measure(200, 500, 400);
  check('20/80: ползёт без проскока, за 0.4 с прошла меньше трети', soft.overshoot === 0 && soft.left > 200, { base, soft });
  await page.context().close();
}

// ---------- 3. sequenceDemo ----------
async function sequence() {
  console.log('sequenceDemo, 1280 px, мышь');
  const page = await preview(mod.sequenceDemo.code);
  const btn = (name: string) => page.getByRole('button', { name, exact: true });
  const bonus = async () => Number(await text(page, `document.querySelector('#root p b')`));
  const state = () => page.evaluate(() => {
    const tx = (el: Element) => new DOMMatrix(getComputedStyle(el).transform);
    return {
      h4: { x: +tx(document.querySelector('#root h4')!).e.toFixed(1), o: +(+getComputedStyle(document.querySelector('#root h4')!).opacity).toFixed(2) },
      li: [...document.querySelectorAll('#root li')].map((el) => +tx(el).e.toFixed(1)),
      buy: +tx(document.querySelector('#root button.buy')!).a.toFixed(3),
    };
  });
  /** Снимки сцены каждые ~50 мс после клика: старт каждого отрезка. */
  const record = (ms: number) => page.evaluate((ms) => new Promise<{ t: number; h4: number; li: number[]; buy: number }[]>((done) => {
    const out: { t: number; h4: number; li: number[]; buy: number }[] = [];
    const t0 = performance.now();
    const tick = () => {
      const tx = (el: Element) => new DOMMatrix(getComputedStyle(el).transform);
      out.push({
        t: Math.round(performance.now() - t0),
        h4: +(+getComputedStyle(document.querySelector('#root h4')!).opacity).toFixed(2),
        li: [...document.querySelectorAll('#root li')].map((el) => +tx(el).e.toFixed(1)),
        buy: +tx(document.querySelector('#root button.buy')!).a.toFixed(3),
      });
      if (performance.now() - t0 < ms) requestAnimationFrame(tick); else done(out);
    };
    tick();
  }), ms);

  const rec = record(2200);
  await btn('Запустить').click();
  const frames = await rec;
  const start = (pick: (f: (typeof frames)[0]) => boolean) => frames.find(pick)?.t ?? -1;
  // клик попадает в запись чуть позже её начала: меряем от первого кадра, где h4 начал проявляться
  const t0 = start((f) => f.h4 < 1);
  const at = {
    li1: start((f) => f.li[0] > 0.5) - t0,
    li2: start((f) => f.li[1] > 0.5) - t0,
    li3: start((f) => f.li[2] > 0.5) - t0,
    buy: start((f) => f.buy > 1.005) - t0,
  };
  // ожидание: '<0.3' → li1 в 0.3 с, шаг stagger 0.15 → 0.45, 0.6; кнопка — после конца последнего li: 0.6 + 0.8 = 1.4
  const near = (v: number, ms: number) => Math.abs(v - ms) <= 70;
  check("'<0.3' и stagger(0.15): пункты стартуют в 0.3 / 0.45 / 0.6 с", near(at.li1, 300) && near(at.li2, 450) && near(at.li3, 600), at);
  check('кнопка стартует после последнего пункта: 1.4 с', near(at.buy, 1400), at.buy);
  await page.waitForTimeout(300);
  check('бонусы: 1000 после первого запуска', (await bonus()) === 1000, await bonus());

  // два быстрых запуска подряд
  await btn('Запустить').click();
  await page.waitForTimeout(250);
  const mid = await bonus();
  await btn('Запустить').click();
  await page.waitForTimeout(250);
  const s = await state();
  check('повторный запуск посреди сцены начинает её заново (h4 снова выезжает слева)', s.h4.x < -5 && s.h4.o < 0.8, s.h4);
  await page.waitForTimeout(2200);
  check('после трёх запусков бонусы 3000, счёт шёл плавно', (await bonus()) === 3000 && mid > 1000 && mid < 2000, { mid, end: await bonus() });
  const done = await state();
  check('сцена закончилась в исходном виде', done.h4.x === 0 && done.h4.o === 1 && done.li.every((x) => x === 0) && done.buy === 1, done);

  // Пауза / Дальше
  await btn('Запустить').click();
  await page.waitForTimeout(700);
  await btn('Пауза').click();
  const p1 = await state();
  const b1 = await bonus();
  await page.waitForTimeout(800);
  const p2 = await state();
  const b2 = await bonus();
  check('пауза: сцена замерла (пункты не двигаются)', JSON.stringify(p1.li) === JSON.stringify(p2.li) && p2.li.some((x) => x > 1), { p1: p1.li, p2: p2.li });
  check('пауза касается только сцены: бонусы досчитали до 4000', b2 === 4000 && b2 > b1, { b1, b2 });
  await btn('Дальше').click();
  await page.waitForTimeout(150);
  const p3 = await state();
  check('«Дальше»: сцена пошла с места паузы', JSON.stringify(p3.li) !== JSON.stringify(p2.li), { paused: p2.li, after: p3.li });
  await page.waitForTimeout(1500);
  const end = await state();
  check('после «Дальше» сцена доиграла до конца', end.li.every((x) => x === 0) && end.buy === 1, end);
  await page.context().close();
}

// ---------- 4. CodeSteps и Sequence на настоящем Motion ----------
async function probe() {
  console.log('CodeSteps «Что происходит после x.set» и Sequence «Три события мыши» — настоящий Motion в Chrome');
  const page = await preview(`
import { useEffect } from 'react';
import { motion, useMotionValue, useTransform } from 'motion/react';
export default function App() {
  const x = useMotionValue(0);
  const opacity = useTransform(x, (v) => { window.__calls = (window.__calls || 0) + 1; return v / 100; });
  useEffect(() => { window.__x = x; window.__opacity = opacity; }, []);
  return <motion.div id="box" style={{ x, opacity, width: 40, height: 40, background: 'tomato' }} />;
}
`);
  const steps = await page.evaluate(async () => {
    const w = window as any;
    const box = document.getElementById('box')!;
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const log: string[] = [];
    w.__x.on('change', (v: number) => log.push('стало ' + v));
    w.__x.set(100);
    const afterSet = [...log];
    log.push(String(w.__x.get()));
    w.__x.set(100);
    const afterRepeat = [...log];
    const styleBefore = box.style.transform;
    await frame();
    return { afterSet, afterRepeat, styleBefore, styleAfter: box.style.transform };
  });
  check('set зовёт слушателя синхронно: «стало 100»', JSON.stringify(steps.afterSet) === '["стало 100"]', steps.afterSet);
  check('get сразу 100, повтор того же числа — слушатель молчит', JSON.stringify(steps.afterRepeat) === '["стало 100","100"]', steps.afterRepeat);
  check('стиль пишется в кадре: до кадра нет 100px, после — translateX(100px)', !steps.styleBefore.includes('100px') && steps.styleAfter === 'translateX(100px)', steps);

  const seq = await page.evaluate(async () => {
    const w = window as any;
    const box = document.getElementById('box')!;
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    await frame();
    w.__calls = 0;
    w.__x.set(10); w.__x.set(20); w.__x.set(30);
    const sync = { x: w.__x.get(), opacity: w.__opacity.get(), calls: w.__calls };
    await frame();
    return { sync, frame: { opacity: w.__opacity.get(), calls: w.__calls, style: box.style.opacity } };
  });
  check('три set подряд: x = 30, opacity.get() ещё старое (1), формула не вызывалась', seq.sync.x === 30 && seq.sync.opacity === 1 && seq.sync.calls === 0, seq.sync);
  check('в кадре: один пересчёт по 30, style.opacity = 0.3', seq.frame.calls === 1 && seq.frame.opacity === 0.3 && seq.frame.style === '0.3', seq.frame);

  // Находка из sequenceDemo: motion value можно положить в саму сцену — тогда «Пауза» остановит и его
  await page.context().close();
  const p2 = await preview(`
import { useEffect } from 'react';
import { useAnimate, useMotionValue, useTransform, motion } from 'motion/react';
export default function App() {
  const [scope, run] = useAnimate();
  const count = useMotionValue(0);
  const rounded = useTransform(count, (v) => Math.round(v));
  useEffect(() => {
    window.__start = () => (window.__c = run([
      ['h4', { opacity: [0, 1] }, { duration: 0.6 }],
      [count, 1000, { duration: 1.5, at: 0 }],
    ]));
  }, []);
  return <div ref={scope}><h4>Nova</h4><motion.b id="n">{rounded}</motion.b></div>;
}
`);
  const paused = await p2.evaluate(async () => {
    const w = window as any;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
    const n = () => Number(document.getElementById('n')!.textContent);
    w.__start();
    await wait(500);
    w.__c.pause();
    await wait(50); // подпись — производное значение, обновляется в следующем кадре
    const a = n();
    await wait(800);
    const b = n();
    w.__c.play();
    await wait(1400);
    return { a, b, end: n() };
  });
  check('motion value внутри сцены: пауза останавливает и число, «Дальше» досчитывает', paused.a > 100 && paused.a === paused.b && paused.end === 1000, paused);
  await p2.context().close();
}

// ---------- 5. Страница урока ----------
async function lessonPage() {
  console.log('Страница урока 35/06');
  const page = await context();
  await page.goto(`${ORIGIN}/learn/35-motion/06-motion-values`);
  await page.waitForFunction(() => document.body.textContent!.includes("useAnimate"), null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  const has = await page.evaluate(() => ({
    codeSteps: document.body.textContent!.includes('Что происходит после x.set'),
    sequence: document.body.textContent!.includes('Три события мыши между двумя кадрами'),
  }));
  check('CodeSteps и Sequence на странице', has.codeSteps && has.sequence, has);
  if (!has.codeSteps) console.log(page.url(), (await page.evaluate(() => document.body.innerText)).slice(0, 500));
  await page.context().close();
}

const run: [string, () => Promise<void>][] = [['follow', follow], ['spring', spring], ['sequence', sequence], ['probe', probe], ['page', lessonPage]];
for (const [name, fn] of run) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  try { await fn(); } catch (e) { bad++; console.log('  ✗ исключение', (e as Error).message.split('\n')[0]); }
}
console.log(`Проверок: ${ok + bad}, упало: ${bad}, ошибок страницы: ${errors.length}`);
if (errors.length) console.log([...new Set(errors)].slice(0, 5).join('\n'));
await browser.close();
