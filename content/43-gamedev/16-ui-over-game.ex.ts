import { exercise, playground, predict, quiz } from '../../src/data/types';

// В среде `game` (воркер) нет DOM, поэтому React-интерфейс там не нарисовать. Решение урока: песочницы `game` показывают ЧИСЛА (сколько раз «сработал бы» ре-рендер,
// куда попадает метка поверх холста), а настоящий React-HUD — в песочнице и задачах `env: 'react'`. Три куска про R3F (`useFrame`, drei `Html`) — блоки без запуска.

const DRAW = `
function drawBg() { ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height); }
function drawText(lines, x = 10, y = 18, color = '#e2e8f0') {
  ctx.font = '11px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = color;
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * 14));
}
function drawBar(x, y, w, h, frac, color, back) {
  ctx.fillStyle = back || '#1e293b'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}
`;

// ---------- Решения задач (они же — «готовые» функции в песочницах) ----------

const HUD_FN = `
function formatTime(sec) {
  const s = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
function scoreText(n, digits = 6) {
  const v = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  return String(v).padStart(digits, '0');
}
function barFraction(value, max) {
  if (!Number.isFinite(max) || max <= 0 || Number.isNaN(value)) return 0;
  return Math.min(1, Math.max(0, value / max));
}
function ammoText(mag, reserve) {
  return mag + ' / ' + (reserve === Infinity ? '∞' : reserve);
}
`;

const STORE_FN = `
function createGameStore(initial) {
  let state = initial;
  const listeners = new Set();
  let depth = 0, dirty = false;
  function emit() {
    for (const l of [...listeners]) if (listeners.has(l)) l();
  }
  function setState(patch) {
    const p = (typeof patch === 'function' ? patch(state) : patch) ?? {};
    let changed = false;
    for (const k of Object.keys(p)) {
      if (!(k in state) || !Object.is(state[k], p[k])) { changed = true; break; }
    }
    if (!changed) return;
    state = { ...state, ...p };
    if (depth > 0) dirty = true; else emit();
  }
  function batch(fn) {
    depth++;
    try { fn(); } finally {
      depth--;
      if (depth === 0 && dirty) { dirty = false; emit(); }
    }
  }
  function subscribe(listener) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }
  return { getState: () => state, setState, subscribe, batch };
}
`;

const POINTER_FN = `
function clientToCanvas(p, rect, size) {
  return { x: ((p.x - rect.left) * size.w) / rect.width, y: ((p.y - rect.top) * size.h) / rect.height };
}
function worldToCss(p, cam, size, rect) {
  const sx = (p.x - cam.x) * cam.zoom + size.w / 2;
  const sy = (p.y - cam.y) * cam.zoom + size.h / 2;
  return { x: (sx * rect.width) / size.w, y: (sy * rect.height) / size.h };
}
function cssToWorld(p, cam, size, rect) {
  const sx = (p.x * size.w) / rect.width;
  const sy = (p.y * size.h) / rect.height;
  return { x: (sx - size.w / 2) / cam.zoom + cam.x, y: (sy - size.h / 2) / cam.zoom + cam.y };
}
function inView(p, rect, margin = 0) {
  return p.x >= -margin && p.x <= rect.width + margin && p.y >= -margin && p.y <= rect.height + margin;
}
function isOverUi(p, rects) {
  return rects.some((r) => p.x >= r.left && p.x < r.left + r.width && p.y >= r.top && p.y < r.top + r.height);
}
`;

// ---------- Сцены ----------

const HUD_SCENE = `
// HUD из функций задачи. Пробел — «получить урон» (−15 HP), F — выстрел (−1 патрон, +125 очков), R — перезарядка (магазин на 12, запас 30), H — вылечиться,
// I — бесконечный запас. Время и очки идут сами. Полоска HP краснеет, когда жизней меньше трети.
let t = 0, score = 0, hp = 100, mag = 12, reserve = 30;
addEventListener('keydown', (e) => {
  if (e.code === 'Space') hp = Math.max(0, hp - 15);
  if (e.code === 'KeyF' && mag > 0) { mag--; score += 125; }
  if (e.code === 'KeyR') { const take = Math.min(12 - mag, reserve); mag += take; if (reserve !== Infinity) reserve -= take; }
  if (e.code === 'KeyH') hp = 100;
  if (e.code === 'KeyI') reserve = reserve === Infinity ? 30 : Infinity;
});
runGame({
  update(dt) { t += dt; if (hp > 0) score += dt * 10; },
  draw() {
    drawBg();
    const f = barFraction(hp, 100);
    drawText(['HP ' + hp + ' / 100'], 12, 22, '#f8fafc');
    drawBar(12, 30, 200, 12, f, f < 1 / 3 ? '#ef4444' : '#22c55e');
    drawText(['время  ' + formatTime(t)], 12, 70, '#94a3b8');
    drawText(['очки   ' + scoreText(score)], 12, 86, '#fde68a');
    drawText(['патроны ' + ammoText(mag, reserve)], 12, 102, '#7dd3fc');
    drawText(['формат ' + formatTime(t) + ' · ' + scoreText(score) + ' · ' + ammoText(mag, reserve)], 12, 150, '#475569');
    drawText(['пробел — урон · F — выстрел · R — перезарядка · H — лечение · I — ∞'], 12, 252, '#64748b');
  },
});
`;

const RATE_SCENE = `
// Игрок кружит по экрану, и КАЖДЫЙ кадр игра пишет в стор его позицию (x, y). Раз в 0,1 с растут очки (10 раз в секунду), пробел — урон (меняет hp).
// Три «компонента React» подписаны по-разному, а счётчики показывают, сколько раз за последнюю секунду им пришлось бы перерисоваться:
//   1) слушает весь стор — перерисовывается при любой записи (то есть каждый кадр);
//   2) выбирает только hp — перерисовывается, только когда hp изменилось;
//   3) выбирает только очки — перерисовывается 10 раз в секунду.
// Выборка работает как у useSyncExternalStore: после каждого уведомления сравнить выбранное значение с прошлым через Object.is.
// Поставьте внизу «экран: 5 к/с» — у первого счётчика будет 5, не 60: компонент считает КАДРЫ игры, а не секунды.
const store = createGameStore({ x: 0, y: 0, hp: 100, score: 0 });
function watch(select, onChange) {
  let prev = select(store.getState());
  return store.subscribe(() => {
    const next = select(store.getState());
    if (!Object.is(prev, next)) { prev = next; onChange(); }
  });
}
const views = [
  { name: 'слушает весь стор', n: 0, last: 0, rate: 0 },
  { name: 'выбирает hp', n: 0, last: 0, rate: 0 },
  { name: 'выбирает очки', n: 0, last: 0, rate: 0 },
];
store.subscribe(() => { views[0].n++; });
watch((s) => s.hp, () => { views[1].n++; });
watch((s) => s.score, () => { views[2].n++; });
let t = 0, acc = 0, lastTick = 0, angle = 0;
addEventListener('keydown', (e) => {
  if (e.code === 'Space') store.setState((s) => ({ hp: Math.max(0, s.hp - 10) }));
  if (e.code === 'KeyH') store.setState({ hp: 100 });
});
runGame({
  update(dt) {
    t += dt; angle += dt * 1.5;
    store.setState({ x: 360 + Math.cos(angle) * 70, y: 80 + Math.sin(angle) * 40 });
    acc += dt;
    while (acc >= 0.1) { acc -= 0.1; store.setState((s) => ({ score: s.score + 1 })); }
    if (t - lastTick >= 1) { lastTick += 1; for (const v of views) { v.rate = v.n - v.last; v.last = v.n; } }
  },
  draw() {
    drawBg();
    const s = store.getState();
    ctx.strokeStyle = '#334155'; ctx.strokeRect(290, 20, 180, 120);
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, Math.PI * 2); ctx.fill();
    drawText(['игра: x ' + s.x.toFixed(0) + '  y ' + s.y.toFixed(0) + '  hp ' + s.hp + '  очки ' + s.score], 10, 18, '#f8fafc');
    drawText(['ре-рендеров за последнюю секунду:'], 10, 46, '#94a3b8');
    views.forEach((v, i) => {
      const y = 62 + i * 40;
      drawText([v.name + ':  ' + v.rate], 10, y, '#e2e8f0');
      drawBar(10, y + 8, 260, 10, v.rate / 60, v.rate > 30 ? '#ef4444' : v.rate > 5 ? '#f59e0b' : '#22c55e');
    });
    drawText(['пробел — урон, H — лечение. Красная полоска: React ждёт кадр каждые 16,7 мс.'], 10, 252, '#64748b');
  },
});
`;

const ANCHOR_SCENE = `
// Мир 800 × 450, камера (стрелки двигают её) с увеличением ×2: на холст 480 × 270 влезает 240 × 135 единиц мира. «HTML-метки» над врагами — здесь просто
// рамки на холсте, но координаты считает worldToCss — те же, что понадобились бы для position: absolute; left; top над настоящим холстом.
// Мышь: зелёный крестик ставится туда, куда вы кликнули, ПЕРЕСЧИТАННЫМ cssToWorld → мировой точкой; проверка — перекрёстие под курсором и совпадающие числа.
// Клик по кнопке «пауза» (isOverUi) игра не получает. Метки вне экрана (inView) не рисуются.
const SIZE = { w: width, h: height };
const RECT = { left: 0, top: 0, width, height };
const cam = { x: 120, y: 90, zoom: 2 };
const enemies = [{ name: 'гоблин', x: 100, y: 80 }, { name: 'маг', x: 160, y: 110 }, { name: 'тролль', x: 300, y: 300 }];
const ui = [{ left: width - 70, top: 8, width: 62, height: 22 }];
let marker = null, paused = false, note = 'кликните по сцене';
addEventListener('mousedown', (e) => {
  const p = { x: e.x, y: e.y };
  if (isOverUi(p, ui)) { paused = !paused; note = 'клик ушёл в интерфейс, игра его не видела'; return; }
  marker = cssToWorld(p, cam, SIZE, RECT);
  note = 'мир: ' + marker.x.toFixed(1) + ', ' + marker.y.toFixed(1);
});
runGame({
  update(dt) {
    if (paused) return;
    if (keys.has('ArrowLeft')) cam.x -= 80 * dt;
    if (keys.has('ArrowRight')) cam.x += 80 * dt;
    if (keys.has('ArrowUp')) cam.y -= 80 * dt;
    if (keys.has('ArrowDown')) cam.y += 80 * dt;
  },
  draw() {
    drawBg();
    ctx.strokeStyle = '#1e293b';
    for (let gx = 0; gx <= 800; gx += 40) { const a = worldToCss({ x: gx, y: 0 }, cam, SIZE, RECT), b = worldToCss({ x: gx, y: 450 }, cam, SIZE, RECT); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    for (let gy = 0; gy <= 450; gy += 40) { const a = worldToCss({ x: 0, y: gy }, cam, SIZE, RECT), b = worldToCss({ x: 800, y: gy }, cam, SIZE, RECT); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    for (const en of enemies) {
      const c = worldToCss(en, cam, SIZE, RECT);
      ctx.fillStyle = '#ef4444'; ctx.fillRect(c.x - 6, c.y - 6, 12, 12);
      if (!inView(c, RECT, 0)) continue;
      ctx.fillStyle = '#0f172a'; ctx.fillRect(c.x - 22, c.y - 26, 44, 14);
      ctx.strokeStyle = '#38bdf8'; ctx.strokeRect(c.x - 22, c.y - 26, 44, 14);
      drawText([en.name], c.x - 19, c.y - 15, '#e2e8f0');
    }
    if (marker) {
      const c = worldToCss(marker, cam, SIZE, RECT);
      ctx.strokeStyle = '#4ade80'; ctx.beginPath(); ctx.moveTo(c.x - 8, c.y); ctx.lineTo(c.x + 8, c.y); ctx.moveTo(c.x, c.y - 8); ctx.lineTo(c.x, c.y + 8); ctx.stroke();
    }
    const m = cssToWorld({ x: mouse.x, y: mouse.y }, cam, SIZE, RECT);
    drawText(['камера ' + cam.x.toFixed(0) + ', ' + cam.y.toFixed(0) + ' ×' + cam.zoom + ' · под мышью мир ' + m.x.toFixed(1) + ', ' + m.y.toFixed(1)], 8, 16, '#94a3b8');
    ctx.fillStyle = paused ? '#7c2d12' : '#1e293b'; ctx.fillRect(ui[0].left, ui[0].top, ui[0].width, ui[0].height);
    drawText([paused ? 'продолж.' : 'пауза'], ui[0].left + 8, ui[0].top + 15, '#f8fafc');
    drawText([note], 8, 258, '#86efac');
  },
});
`;

// ---------- Песочницы ----------

export const rateLab = playground({
  id: 'game-ui-rate-lab',
  title: 'Сколько раз перерисуется React: весь стор против выборки',
  env: 'game',
  code: `${DRAW}${STORE_FN}${RATE_SCENE}`,
  size: [480, 270],
});

export const anchorLab = playground({
  id: 'game-ui-anchor-lab',
  title: 'Метки над врагами и клик: мир → экран → мир',
  env: 'game',
  code: `${DRAW}${POINTER_FN}${ANCHOR_SCENE}`,
  size: [480, 270],
});

export const hudReact = playground({
  id: 'game-ui-hud-react',
  title: 'Настоящий React-HUD поверх холста: счётчик ре-рендеров',
  env: 'react',
  code: `
import { useEffect, useRef, useSyncExternalStore } from 'react';

// Стор игры (тот же, что в задаче): игра пишет в него каждый кадр, React только читает.
function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    getState: () => state,
    setState(patch) {
      const keys = Object.keys(patch);
      if (keys.every((k) => Object.is(state[k], patch[k]))) return;
      state = { ...state, ...patch };
      listeners.forEach((l) => l());
    },
    subscribe(l) { listeners.add(l); return () => listeners.delete(l); },
  };
}
const store = createStore({ x: 40, y: 80, hp: 100, score: 0 });

// «Счётчик коммитов» — после каждой перерисовки компонента увеличивает число на экране (число пишем прямо в DOM, не в state — иначе сам счётчик
// вызывал бы перерисовки).
function useCommitCounter() {
  const el = useRef(null);
  const n = useRef(0);
  useEffect(() => { n.current += 1; if (el.current) el.current.textContent = String(n.current); });
  return el;
}

// Плохо: подписка на весь стор. Перерисовывается каждый кадр (стор меняется каждый кадр: x, y).
function NaiveHud() {
  const s = useSyncExternalStore(store.subscribe, store.getState);
  const counter = useCommitCounter();
  return (
    <div style={box}>
      <b>Слушает весь стор</b>
      <div>HP {s.hp} · очки {s.score}</div>
      <div>перерисовок: <span ref={counter}>0</span></div>
    </div>
  );
}

// Хорошо: выборка. Пока hp и очки те же, снимок «тот же» — React ничего не делает.
function useSel(select) {
  return useSyncExternalStore(store.subscribe, () => select(store.getState()));
}
function SmartHud() {
  const hp = useSel((s) => s.hp);
  const score = useSel((s) => s.score);
  const counter = useCommitCounter();
  return (
    <div style={box}>
      <b>Выбирает hp и очки</b>
      <div>HP {hp} · очки {score}</div>
      <div>перерисовок: <span ref={counter}>0</span></div>
    </div>
  );
}

const box = { padding: 8, border: '1px solid #475569', borderRadius: 6, minWidth: 150, fontSize: 13 };

export default function App() {
  const canvas = useRef(null);
  useEffect(() => {
    let raf = 0, t0 = performance.now(), last = t0, acc = 0;
    function frame(now) {
      const t = (now - t0) / 1000;
      store.setState({ x: 150 + Math.cos(t * 2) * 100, y: 60 + Math.sin(t * 3) * 35 });
      acc += now - last; last = now;
      while (acc >= 500) { acc -= 500; store.setState({ score: store.getState().score + 5 }); }
      const ctx = canvas.current.getContext('2d');
      ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 300, 120);
      ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(store.getState().x, store.getState().y, 7, 0, 7); ctx.fill();
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <canvas ref={canvas} width={300} height={120} style={{ display: 'block', borderRadius: 6 }} />
      <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
        <NaiveHud />
        <SmartHud />
      </div>
      <button style={{ marginTop: 8 }} onClick={() => store.setState({ hp: Math.max(0, store.getState().hp - 10) })}>
        получить урон (−10 HP)
      </button>
      <p style={{ fontSize: 12, color: '#64748b' }}>
        Игра пишет позицию 60 раз в секунду, очки — 2 раза в секунду. У «весь стор» счётчик растёт на ~60 в секунду, у «выбирает» — только когда меняются hp или очки.
      </p>
    </div>
  );
}
`,
});

// ---------- Задачи ----------

export const hudFormatTask = exercise({
  id: 'game-ui-hud-format',
  title: 'formatTime, scoreText, barFraction, ammoText: цифры для HUD',
  level: 'J',
  env: 'game',
  starter: `
// HUD (head-up display, «интерфейс на экране») показывает числа игры в удобном виде. Четыре маленькие чистые функции — их вызывает любой HUD, на canvas или в React.
//
// formatTime(sec) — секунды прохождения → 'м:сс'. 75.9 → '1:15' (дробную часть отбрасываем), 5 → '0:05', 3600 → '60:00' (часов нет). Отрицательное и не число → '0:00'.
// scoreText(n, digits = 6) — очки как на аркадном автомате: целое, дополненное нулями слева до digits знаков. 1250 → '001250'.
//   Дробную часть отбросить (1250.9 → '001250'), отрицательное и не число → 0. Если цифр больше digits — оставить как есть (1234567 → '1234567').
// barFraction(value, max) — доля для полоски HP от 0 до 1: value / max, обрезанная в [0, 1]. max не больше 0, не число или value — NaN → 0.
//   (Полоска не должна вылезать за рамку при hp > max и «перевёрнуться» при hp < 0.)
// ammoText(mag, reserve) — патроны: 12, 30 → '12 / 30'. Бесконечный запас (reserve === Infinity) → '12 / ∞'.
function formatTime(sec) {
  return '';
}
function scoreText(n, digits = 6) {
  return '';
}
function barFraction(value, max) {
  return 0;
}
function ammoText(mag, reserve) {
  return '';
}
`,
  solution: HUD_FN,
  tests: `
it('formatTime: 0, 5, 59, 60, 75.9, 600, 3600', () => {
  expect(formatTime(0)).toBe('0:00');
  expect(formatTime(5)).toBe('0:05');
  expect(formatTime(59)).toBe('0:59');
  expect(formatTime(60)).toBe('1:00');
  expect(formatTime(75.9)).toBe('1:15');
  expect(formatTime(600)).toBe('10:00');
  expect(formatTime(3600)).toBe('60:00');
});
it('formatTime: 59.99 — всё ещё 0:59 (округляем вниз, как часы)', () => {
  expect(formatTime(59.99)).toBe('0:59');
});
it('formatTime: отрицательное, NaN, не число → 0:00', () => {
  expect(formatTime(-5)).toBe('0:00');
  expect(formatTime(NaN)).toBe('0:00');
  expect(formatTime(undefined)).toBe('0:00');
});
it('scoreText: нули слева до 6 знаков', () => {
  expect(scoreText(0)).toBe('000000');
  expect(scoreText(1250)).toBe('001250');
  expect(scoreText(999999)).toBe('999999');
});
it('scoreText: дробная часть отбрасывается, а не округляется', () => {
  expect(scoreText(1250.9)).toBe('001250');
  expect(scoreText(0.99)).toBe('000000');
});
it('scoreText: свой digits; длинное число не режем', () => {
  expect(scoreText(42, 3)).toBe('042');
  expect(scoreText(1234567)).toBe('1234567');
  expect(scoreText(7, 1)).toBe('7');
});
it('scoreText: отрицательное и не число → 0', () => {
  expect(scoreText(-10)).toBe('000000');
  expect(scoreText(NaN)).toBe('000000');
});
it('barFraction: половина, полная, пустая', () => {
  expect(barFraction(50, 100)).toBe(0.5);
  expect(barFraction(100, 100)).toBe(1);
  expect(barFraction(0, 100)).toBe(0);
});
it('barFraction: больше максимума → 1, меньше нуля → 0', () => {
  expect(barFraction(130, 100)).toBe(1);
  expect(barFraction(-20, 100)).toBe(0);
});
it('barFraction: max 0, отрицательный, NaN и бесконечный; value NaN → 0 (не NaN)', () => {
  expect(barFraction(10, 0)).toBe(0);
  expect(barFraction(10, -5)).toBe(0);
  expect(barFraction(10, NaN)).toBe(0);
  expect(barFraction(10, Infinity)).toBe(0);
  expect(barFraction(NaN, 100)).toBe(0);
});
it('ammoText: обычный запас и бесконечный', () => {
  expect(ammoText(12, 30)).toBe('12 / 30');
  expect(ammoText(0, 0)).toBe('0 / 0');
  expect(ammoText(8, Infinity)).toBe('8 / ∞');
});
`,
  demo: `${DRAW}${HUD_SCENE}`,
  hints: [
    'Минуты — `Math.floor(s / 60)`, секунды — `s % 60`, а ведущий ноль у секунд даёт `String(x).padStart(2, \'0\')`. Сначала приведи секунды к целому неотрицательному: `Math.max(0, Math.floor(...))`; для не-числа подставь 0.',
    '`scoreText`: приведи `n` к целому неотрицательному так же, как секунды, потом `String(v).padStart(digits, \'0\')` — `padStart` длинную строку не режет, это ровно то, что нужно.',
    '`barFraction`: сначала отсеки плохой `max` (`!Number.isFinite(max) || max <= 0`) и `Number.isNaN(value)`, потом `Math.min(1, Math.max(0, value / max))`. `ammoText`: просто склей строку; бесконечность — особый случай.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем отдельные функции', text: 'HUD можно нарисовать на canvas или собрать из React-компонентов, но числа он показывает одни и те же. Если форматирование зашито в компонент, его не проверить тестом и нельзя переиспользовать. Чистая функция «число → строка» проверяется одной строкой кода.' },
      { title: 'Время: целые секунды', text: 'Игра хранит время дробным: 75,9 с. Часы показывают целые секунды и не округляют вверх: в 59,99 с ещё `0:59`. Поэтому `Math.floor`. Минуты — 75 ÷ 60 = 1 (целая часть), секунды — 75 % 60 = 15 (остаток), дополненные нулём до двух знаков: `1:15`.', code: 'const s = Math.max(0, Math.floor(sec));\nreturn Math.floor(s / 60) + \':\' + String(s % 60).padStart(2, \'0\');' },
      { title: 'Полоска: обрезать в [0, 1]', text: 'Доля `value / max` для hp = 130 при максимуме 100 даёт 1,3 — полоска вылезла бы за рамку. Для hp = −20 доля отрицательная. Поэтому `Math.min(1, Math.max(0, …))`. А если `max` равен 0, деление даст `Infinity` или `NaN`: такие входы нужно отсеять заранее и вернуть 0 — тест проверяет, что на выходе не NaN.', code: 'if (!Number.isFinite(max) || max <= 0 || Number.isNaN(value)) return 0;\nreturn Math.min(1, Math.max(0, value / max));' },
      { title: 'Очки и патроны', text: '`padStart(6, \'0\')` превращает `1250` в `001250` и не трогает слишком длинное `1234567`. Бесконечный запас — единственный особый случай `ammoText`: `Infinity` в тексте выглядел бы как слово «Infinity», поэтому его заменяют на `∞`.' },
    ],
    mistakes: [
      '`Math.round` вместо `Math.floor` во времени: 59,6 с покажет `1:00` раньше, чем пройдёт минута, и тест на 59,99 упадёт.',
      'Забыть `padStart` у секунд: `1:5` вместо `1:05`.',
      'Не отсечь `max = 0` в `barFraction`: `0 / 0` — это `NaN`, а `NaN` в `style={{ width }}` ломает вёрстку, и никакой ошибки нет.',
      'Привести очки к строке до `Math.floor`: `String(1250.9)` — это `\'1250.9\'`, а нули дополнят не туда.',
    ],
  },
});

export const storeTask = exercise({
  id: 'game-ui-store',
  title: '🔧 createGameStore: стор игры с подпиской, пакетом и защитой от лишних уведомлений',
  level: 'S',
  env: 'game',
  starter: `
// Стор — «ящик с состоянием», который игра пишет, а интерфейс читает и на который подписывается. Нужен createGameStore(initial) → { getState, setState, subscribe, batch }:
//
//   getState() — текущее состояние. Объект ИММУТАБЕЛЕН: пока ничего не менялось, getState() возвращает ТОТ ЖЕ объект (React сравнивает снимки через ===).
//   setState(patch) — patch: объект с изменёнными полями ИЛИ функция state → такой объект (вернула null / undefined — это «ничего»).
//     Если ни одно поле patch не отличается от текущего (сравнение Object.is) — ничего не происходит: состояние тот же объект, подписчиков не зовём.
//     Иначе состояние заменяется НОВЫМ объектом { ...state, ...patch }, и подписчики вызываются без аргументов, в порядке подписки.
//     Поле, которого в состоянии не было, считается изменением, даже если новое значение undefined.
//   subscribe(listener) — вернуть функцию отписки (повторная отписка безвредна). Подписчик, отписанный другим подписчиком во время ТЕКУЩЕЙ рассылки, уже не вызывается.
//     Подписка и отписка во время рассылки не ломают её.
//   batch(fn) — выполнить fn; все setState внутри не зовут подписчиков, а после выхода из самого внешнего batch подписчики зовутся ОДИН раз — если
//     состояние хоть раз менялось. Вложенные batch — тот же пакет. Если fn бросила ошибку, подписчики всё равно зовутся (если были изменения), ошибка летит дальше.
function createGameStore(initial) {
  return {
    getState: () => initial,
    setState() {},
    subscribe() { return () => {}; },
    batch(fn) { fn(); },
  };
}
`,
  solution: STORE_FN,
  tests: `
function spy(store) {
  const calls = [];
  const off = store.subscribe(() => calls.push(store.getState()));
  return { calls, off };
}

it('getState: начальное состояние; без изменений — тот же объект', () => {
  const init = { hp: 100 };
  const s = createGameStore(init);
  expect(s.getState()).toBe(init);
  expect(s.getState()).toBe(s.getState());
});
it('setState(объект): новое состояние — НОВЫЙ объект, старый не тронут', () => {
  const init = { hp: 100, x: 0 };
  const s = createGameStore(init);
  s.setState({ hp: 90 });
  expect(s.getState()).toEqual({ hp: 90, x: 0 });
  expect(s.getState()).not.toBe(init);
  expect(init).toEqual({ hp: 100, x: 0 });
});
it('setState(функция): получает текущее состояние', () => {
  const s = createGameStore({ score: 5 });
  s.setState((st) => ({ score: st.score + 10 }));
  s.setState((st) => ({ score: st.score + 10 }));
  expect(s.getState().score).toBe(25);
});
it('подписчик зовётся без аргументов, после изменения; видит уже новое состояние', () => {
  const s = createGameStore({ hp: 100 });
  const seen = [];
  s.subscribe((...args) => seen.push([args.length, s.getState().hp]));
  s.setState({ hp: 80 });
  expect(seen).toEqual([[0, 80]]);
});
it('то же значение (Object.is) — не изменение: ни уведомления, ни нового объекта', () => {
  const s = createGameStore({ hp: 100, x: 0 });
  const { calls } = spy(s);
  const before = s.getState();
  s.setState({ hp: 100 });
  s.setState({ hp: 100, x: 0 });
  s.setState({});
  s.setState(() => null);
  expect(calls.length).toBe(0);
  expect(s.getState()).toBe(before);
});
it('Object.is, а не ===: NaN → NaN не изменение; 0 → -0 изменение', () => {
  const s = createGameStore({ v: NaN });
  const { calls } = spy(s);
  s.setState({ v: NaN });
  expect(calls.length).toBe(0);
  s.setState({ v: 0 });
  s.setState({ v: -0 });
  expect(calls.length).toBe(2);
});
it('хоть одно поле другое — изменение; остальные поля остаются', () => {
  const s = createGameStore({ hp: 100, x: 0, y: 0 });
  const { calls } = spy(s);
  s.setState({ hp: 100, x: 5 });
  expect(calls.length).toBe(1);
  expect(s.getState()).toEqual({ hp: 100, x: 5, y: 0 });
});
it('поле, которого не было, — изменение, даже если значение undefined', () => {
  const s = createGameStore({ hp: 1 });
  const { calls } = spy(s);
  s.setState({ shield: undefined });
  expect(calls.length).toBe(1);
  expect('shield' in s.getState()).toBe(true);
  s.setState({ shield: undefined });
  expect(calls.length).toBe(1);
});
it('несколько подписчиков — в порядке подписки; отписка работает и безвредна повторно', () => {
  const s = createGameStore({ n: 0 });
  const order = [];
  const offA = s.subscribe(() => order.push('a'));
  s.subscribe(() => order.push('b'));
  s.setState({ n: 1 });
  offA(); offA();
  s.setState({ n: 2 });
  expect(order).toEqual(['a', 'b', 'b']);
});
it('подписчик отписывается сам во время рассылки — остальные получают уведомление', () => {
  const s = createGameStore({ n: 0 });
  const order = [];
  const off1 = s.subscribe(() => { order.push(1); off1(); });
  s.subscribe(() => order.push(2));
  s.setState({ n: 1 });
  s.setState({ n: 2 });
  expect(order).toEqual([1, 2, 2]);
});
it('первый подписчик отписал второго во время рассылки — второй уже не вызывается', () => {
  const s = createGameStore({ n: 0 });
  const order = [];
  let off2;
  s.subscribe(() => { order.push(1); off2(); });
  off2 = s.subscribe(() => order.push(2));
  s.setState({ n: 1 });
  expect(order).toEqual([1]);
});
it('подписка во время рассылки не вызывается в этой же рассылке', () => {
  const s = createGameStore({ n: 0 });
  const order = [];
  s.subscribe(() => { order.push('a'); s.subscribe(() => order.push('новый')); });
  s.setState({ n: 1 });
  expect(order).toEqual(['a']);
});
it('batch: три записи — одно уведомление, итоговое состояние', () => {
  const s = createGameStore({ x: 0, hp: 100 });
  const { calls } = spy(s);
  s.batch(() => { s.setState({ x: 1 }); s.setState({ x: 2 }); s.setState({ hp: 90 }); });
  expect(calls.length).toBe(1);
  expect(calls[0]).toEqual({ x: 2, hp: 90 });
});
it('batch: внутри подписчики не зовутся, снаружи после выхода — да', () => {
  const s = createGameStore({ x: 0 });
  let inside = -1;
  const { calls } = spy(s);
  s.batch(() => { s.setState({ x: 1 }); inside = calls.length; });
  expect(inside).toBe(0);
  expect(calls.length).toBe(1);
});
it('batch без изменений — без уведомления', () => {
  const s = createGameStore({ x: 0 });
  const { calls } = spy(s);
  s.batch(() => { s.setState({ x: 0 }); });
  s.batch(() => {});
  expect(calls.length).toBe(0);
});
it('после batch с изменением следующий пустой batch не уведомляет повторно', () => {
  const s = createGameStore({ x: 0 });
  const { calls } = spy(s);
  s.batch(() => { s.setState({ x: 1 }); });
  s.batch(() => { s.setState({ x: 1 }); });
  s.batch(() => {});
  expect(calls.length).toBe(1);
});
it('вложенные batch — одно уведомление в конце самого внешнего', () => {
  const s = createGameStore({ x: 0 });
  const { calls } = spy(s);
  s.batch(() => {
    s.setState({ x: 1 });
    s.batch(() => { s.setState({ x: 2 }); });
    expect(calls.length).toBe(0);
    s.setState({ x: 3 });
  });
  expect(calls.length).toBe(1);
  expect(s.getState().x).toBe(3);
});
it('batch: fn бросила ошибку — изменения остаются, подписчики зовутся, ошибка летит дальше; следующая запись — снова с уведомлением', () => {
  const s = createGameStore({ x: 0 });
  const { calls } = spy(s);
  expect(() => s.batch(() => { s.setState({ x: 1 }); throw new Error('бум'); })).toThrow('бум');
  expect(calls.length).toBe(1);
  expect(s.getState().x).toBe(1);
  s.setState({ x: 2 });
  expect(calls.length).toBe(2);
});
it('стор не зависит от числа записей: 60 кадров с одной и той же позицией — 0 уведомлений', () => {
  const s = createGameStore({ x: 10, y: 20 });
  const { calls } = spy(s);
  for (let i = 0; i < 60; i++) s.setState({ x: 10, y: 20 });
  expect(calls.length).toBe(0);
});
`,
  demo: `${DRAW}${RATE_SCENE}`,
  hints: [
    'В замыкании: `state`, `listeners` (удобно `Set`) и счётчик вложенности `depth` с флагом `dirty`. `setState` сравнивает каждое поле патча с текущим через `Object.is`; не нашла отличий — `return` до всего остального.',
    'Рассылка: `for (const l of [...listeners]) if (listeners.has(l)) l();` — копия массива защищает от подписки во время рассылки, а проверка `has` — от отписки другим подписчиком.',
    '`batch`: `depth++`, `try { fn() } finally { depth--; if (depth === 0 && dirty) { dirty = false; emit(); } }`. Внутри `setState` вместо рассылки при `depth > 0` ставь `dirty = true`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем стор', text: 'Игра меняет состояние в `update` 60 раз в секунду, а интерфейсу нужна лишь малая часть: HP, очки, время. Стор — граница: игра пишет `setState`, интерфейс подписывается и перечитывает только то, что его касается. Подписка нужна, чтобы интерфейс не «опрашивал» стор сам.' },
      { title: 'Новый объект, только если что-то изменилось', text: 'React-хук `useSyncExternalStore` решает, перерисовываться ли, сравнивая новый снимок со старым через `Object.is`. Значит, состояние нельзя править на месте (`state.hp = 90`: тот же объект, React не увидит изменения) и нельзя создавать новый объект при каждой записи (60 кадров = 60 «изменений»). Правило: изменилось хоть поле — новый объект, нет — тот же.', code: 'for (const k of Object.keys(p)) {\n  if (!(k in state) || !Object.is(state[k], p[k])) { changed = true; break; }\n}\nif (!changed) return;\nstate = { ...state, ...p };' },
      { title: 'Рассылка: копия списка и проверка', text: 'Подписчик может отписаться во время рассылки (например, компонент исчез из-за этого же изменения). Если перебирать `Set` на лету, поведение зависит от порядка. Копия `[...listeners]` фиксирует список на момент начала, а `listeners.has(l)` не позволяет вызвать уже отписанного. Новый подписчик, появившийся посреди рассылки, получит уведомление со следующей записи — в копию он не попал.' },
      { title: 'Пакет: одно уведомление на кадр', text: 'В `update` игра часто пишет пять полей подряд. Без пакета это пять рассылок и пять ре-рендеров; с `batch` — одна, после того как все записи сделаны. Счётчик `depth` нужен для вложенных пакетов: рассылает только самый внешний. А `try / finally` гарантирует, что при ошибке в `fn` счётчик вернётся в ноль — иначе стор «навсегда в пакете» и больше никого не уведомляет.' },
    ],
    mistakes: [
      'Менять состояние на месте (`state.hp = 90`): `getState()` возвращает тот же объект, и `useSyncExternalStore` не перерисует компонент.',
      'Всегда создавать новый объект и звать подписчиков, даже если значения те же: компонент перерисовывается 60 раз в секунду впустую (последний тест про 60 кадров).',
      'Сравнивать через `===`: `NaN !== NaN` даст бесконечные «изменения» на пустом месте, а `0 === -0` пропустит реальное изменение.',
      'Перебирать `listeners` напрямую и менять его во время рассылки: подписчик, добавленный изнутри, вызывается в этой же рассылке, а порядок зависит от реализации.',
      'Забыть `finally` в `batch`: после исключения `depth` навсегда больше нуля, и стор молчит.',
    ],
  },
});

export const useSelectorTask = exercise({
  id: 'game-ui-use-selector',
  title: 'useStoreSelector и shallowEqual: подписка React на часть состояния игры',
  level: 'S',
  env: 'react',
  starter: `
import { useRef, useSyncExternalStore } from 'react';

// Стор из прошлой задачи (готовый).
function createGameStore(initial) {
  let state = initial;
  const listeners = new Set();
  let depth = 0, dirty = false;
  function emit() { for (const l of [...listeners]) if (listeners.has(l)) l(); }
  function setState(patch) {
    const p = (typeof patch === 'function' ? patch(state) : patch) ?? {};
    let changed = false;
    for (const k of Object.keys(p)) { if (!(k in state) || !Object.is(state[k], p[k])) { changed = true; break; } }
    if (!changed) return;
    state = { ...state, ...p };
    if (depth > 0) dirty = true; else emit();
  }
  function batch(fn) {
    depth++;
    try { fn(); } finally { depth--; if (depth === 0 && dirty) { dirty = false; emit(); } }
  }
  function subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; }
  return { getState: () => state, setState, subscribe, batch };
}

const store = createGameStore({ hp: 100, maxHp: 100, score: 0, x: 0, y: 0 });

// shallowEqual(a, b) — «поверхностное равенство»: true, если a и b — один и тот же объект (Object.is), ИЛИ оба объекты (не null) с одинаковым набором
//   собственных ключей и Object.is-равными значениями по каждому ключу. Вложенность не смотрим: { p: {} } и { p: {} } — разные.
//   shallowEqual({ a: 1 }, { a: 1 }) → true;  ({ a: 1 }, { a: 1, b: undefined }) → false;  (null, {}) → false;  (NaN, NaN) → true.
// useStoreSelector(store, selector, isEqual = Object.is) — значение selector(store.getState()), которое обновляет компонент ТОЛЬКО когда выбранное
//   изменилось по isEqual. Селектор может возвращать новый объект каждый раз (s => ({ hp: s.hp })) — тогда передают isEqual = shallowEqual,
//   и пока поля те же, хук отдаёт тот же (прежний) объект. subscribe в useSyncExternalStore — stable: store.subscribe, не новая функция на каждый рендер.
function shallowEqual(a, b) {
  return false;
}
function useStoreSelector(store, selector, isEqual = Object.is) {
  return selector(store.getState());
}
`,
  solution: `
import { useRef, useSyncExternalStore } from 'react';

function createGameStore(initial) {
  let state = initial;
  const listeners = new Set();
  let depth = 0, dirty = false;
  function emit() { for (const l of [...listeners]) if (listeners.has(l)) l(); }
  function setState(patch) {
    const p = (typeof patch === 'function' ? patch(state) : patch) ?? {};
    let changed = false;
    for (const k of Object.keys(p)) { if (!(k in state) || !Object.is(state[k], p[k])) { changed = true; break; } }
    if (!changed) return;
    state = { ...state, ...p };
    if (depth > 0) dirty = true; else emit();
  }
  function batch(fn) {
    depth++;
    try { fn(); } finally { depth--; if (depth === 0 && dirty) { dirty = false; emit(); } }
  }
  function subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; }
  return { getState: () => state, setState, subscribe, batch };
}

const store = createGameStore({ hp: 100, maxHp: 100, score: 0, x: 0, y: 0 });

function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => Object.hasOwn(b, k) && Object.is(a[k], b[k]));
}
function useStoreSelector(store, selector, isEqual = Object.is) {
  const cache = useRef(null);
  // getSnapshot обязан отдавать ТОТ ЖЕ результат, пока «ничего не менялось»: возвращаем прежнее значение, если новое равно ему по isEqual.
  const getSnapshot = () => {
    const next = selector(store.getState());
    if (cache.current !== null && isEqual(cache.current.value, next)) return cache.current.value;
    cache.current = { value: next };
    return next;
  };
  return useSyncExternalStore(store.subscribe, getSnapshot);
}
`,
  tests: `
function reset() { store.setState({ hp: 100, maxHp: 100, score: 0, x: 0, y: 0 }); }

it('shallowEqual: одинаковые поля — равны; разные значения, ключи и число ключей — нет', () => {
  expect(shallowEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
  expect(shallowEqual({ a: 1 }, { a: 2 })).toBe(false);
  expect(shallowEqual({ a: 1 }, { b: 1 })).toBe(false);
  expect(shallowEqual({ a: 1 }, { a: 1, b: undefined })).toBe(false);
  expect(shallowEqual({ a: 1, b: undefined }, { a: 1 })).toBe(false);
});
it('shallowEqual: вложенные объекты сравниваются по ссылке', () => {
  const p = { x: 1 };
  expect(shallowEqual({ p }, { p })).toBe(true);
  expect(shallowEqual({ p: { x: 1 } }, { p: { x: 1 } })).toBe(false);
});
it('shallowEqual: примитивы, NaN, null, массивы', () => {
  expect(shallowEqual(5, 5)).toBe(true);
  expect(shallowEqual(5, 6)).toBe(false);
  expect(shallowEqual(NaN, NaN)).toBe(true);
  expect(shallowEqual(null, {})).toBe(false);
  expect(shallowEqual({}, null)).toBe(false);
  expect(shallowEqual(null, null)).toBe(true);
  expect(shallowEqual([1, 2], [1, 2])).toBe(true);
  expect(shallowEqual([1, 2], [1, 3])).toBe(false);
  expect(shallowEqual(0, -0)).toBe(false);
});
it('читает текущее значение и обновляется, когда выбранная часть изменилась', () => {
  reset();
  function C() { return <output>{useStoreSelector(store, (s) => s.hp)}</output>; }
  render(<C />);
  expect(document.querySelector('output').textContent).toBe('100');
  act(() => store.setState({ hp: 70 }));
  expect(document.querySelector('output').textContent).toBe('70');
});
it('не перерисовывается, если выбранное не изменилось (а чужие поля меняются каждый кадр)', () => {
  reset();
  let renders = 0;
  function C() { renders++; return <output>{useStoreSelector(store, (s) => s.hp)}</output>; }
  render(<C />);
  renders = 0;
  for (let i = 1; i <= 30; i++) act(() => store.setState({ x: i, y: i * 2 }));
  expect(renders).toBe(0);
  act(() => store.setState({ hp: 1 }));
  expect(renders).toBe(1);
});
it('селектор возвращает новый объект + shallowEqual: без бесконечного цикла и без лишних перерисовок', () => {
  reset();
  let renders = 0;
  function C() {
    renders++;
    const v = useStoreSelector(store, (s) => ({ hp: s.hp, maxHp: s.maxHp }), shallowEqual);
    return <output>{v.hp}/{v.maxHp}</output>;
  }
  render(<C />);
  expect(document.querySelector('output').textContent).toBe('100/100');
  renders = 0;
  act(() => store.setState({ x: 9 }));
  act(() => store.setState({ score: 50 }));
  expect(renders).toBe(0);
  act(() => store.setState({ hp: 50 }));
  expect(renders).toBe(1);
  expect(document.querySelector('output').textContent).toBe('50/100');
});
it('shallowEqual возвращает прежний объект, пока поля те же', () => {
  reset();
  const seen = [];
  function C() {
    const v = useStoreSelector(store, (s) => ({ hp: s.hp }), shallowEqual);
    seen.push(v);
    return <output>{v.hp}</output>;
  }
  render(<C />);
  act(() => store.setState({ hp: 80 }));
  act(() => store.setState({ hp: 80, x: 4 }));
  const last = seen[seen.length - 1];
  expect(last).toEqual({ hp: 80 });
  expect(new Set(seen).size).toBeLessThanOrEqual(2);
});
it('подписывается один раз и не пересоздаёт подписку на каждом рендере', () => {
  reset();
  const orig = store.subscribe;
  let subscribed = 0;
  store.subscribe = (l) => { subscribed++; return orig(l); };
  try {
    function C({ tick }) { return <output>{tick}:{useStoreSelector(store, (s) => s.hp)}</output>; }
    const { rerender } = render(<C tick={1} />);
    expect(subscribed).toBe(1);
    rerender(<C tick={2} />);
    rerender(<C tick={3} />);
    expect(subscribed).toBe(1);
  } finally {
    store.subscribe = orig;
  }
});
it('отписывается при размонтировании', () => {
  reset();
  const orig = store.subscribe;
  let active = 0;
  store.subscribe = (l) => { active++; const off = orig(l); return () => { active--; off(); }; };
  try {
    function C() { return <output>{useStoreSelector(store, (s) => s.hp)}</output>; }
    const { unmount } = render(<C />);
    expect(active).toBe(1);
    unmount();
    expect(active).toBe(0);
  } finally {
    store.subscribe = orig;
  }
});
it('смена селектора между рендерами подхватывается', () => {
  reset();
  store.setState({ score: 7 });
  function C({ k }) { return <output>{useStoreSelector(store, (s) => s[k])}</output>; }
  const { rerender } = render(<C k="hp" />);
  expect(document.querySelector('output').textContent).toBe('100');
  rerender(<C k="score" />);
  expect(document.querySelector('output').textContent).toBe('7');
});
`,
  hints: [
    '`shallowEqual`: сначала `Object.is(a, b)` → true; потом отсев «не объект или null» → false; потом сравнить число ключей и каждое значение `Object.is`. Проверка `Object.hasOwn(b, k)` отличает `{ a: 1 }` от `{ a: 1, b: undefined }`.',
    '`useSyncExternalStore(store.subscribe, getSnapshot)` перерисует компонент, когда `getSnapshot()` вернёт значение, не равное по `Object.is` прошлому. Селектор, возвращающий `{ hp }`, каждый раз даёт новый объект — значит, надо вернуть ПРЕЖНИЙ, если новый равен ему по `isEqual`.',
    'Прежнее значение держи в `useRef`: `{ value }` (обёртка нужна, чтобы отличить «ещё не было» от «значение — null или undefined»). `store.subscribe` передавай напрямую — новая стрелка на каждый рендер заставила бы React отписываться и подписываться заново.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что делает useSyncExternalStore', text: 'Хук берёт две функции: `subscribe` (как подписаться на стор) и `getSnapshot` (как прочитать значение). Когда стор уведомляет, React вызывает `getSnapshot` и сравнивает результат с прошлым через `Object.is`; не равно — перерисовка, равно — ничего. Вся экономия ре-рендеров в игре — в том, чтобы `getSnapshot` возвращал «то же самое» пока важное для компонента не изменилось.' },
      { title: 'Селектор: возвращаем часть, а не всё', text: 'Если `getSnapshot = () => store.getState()`, снимок новый при каждой записи — и позиция игрока `x, y` в каждом кадре перерисовывает HUD, которому нужен только `hp`. Если `getSnapshot = () => selector(store.getState())` и селектор — `s => s.hp`, снимок — число: `100` против `100` равны, ре-рендера нет.', code: 'useSyncExternalStore(store.subscribe, () => selector(store.getState()))' },
      { title: 'Селектор, который возвращает объект', text: '`s => ({ hp: s.hp, maxHp: s.maxHp })` создаёт новый объект при каждом вызове: `getSnapshot` каждый раз «разный», React видит изменение при каждом чтении и уходит в бесконечный цикл (в документации — ошибка «The result of getSnapshot should be cached»). Лекарство — кэш: хранить прежнее значение и возвращать его, пока `isEqual(прежнее, новое)`. `shallowEqual` как раз сравнивает поля, а не ссылки.' },
      { title: 'Стабильный subscribe и отписка', text: '`store.subscribe` — функция, созданная один раз, поэтому React подписывается один раз. Если написать `(cb) => store.subscribe(cb)` внутри хука, это новая функция на каждый рендер: React отпишется и подпишется заново (в документации — «subscribe gets called after every re-render»). Отписку при размонтировании React делает сам: ему достаточно, чтобы `subscribe` вернула функцию отписки.' },
    ],
    mistakes: [
      '`useSyncExternalStore(store.subscribe, store.getState)` — снимок «весь стор»: HUD перерисовывается на каждую запись позиции.',
      'Селектор с `{ … }` без `isEqual`: снимок каждый раз новый — предупреждение «getSnapshot should be cached» и бесконечные перерисовки.',
      'Хранить прежнее значение в обычной переменной внутри хука: она создаётся заново на каждом рендере. Нужен `useRef` (или `useMemo`).',
      '`isEqual = Object.is` по умолчанию, но забыть передать `shallowEqual` для объектного селектора.',
      'Положить позицию игрока в `useState` и обновлять в игровом цикле: каждое обновление state — перерисовка поддерева, 60 раз в секунду.',
    ],
  },
});

export const rerenderBugTask = exercise({
  id: 'game-ui-rerender-bug',
  title: '🐞 HUD перерисовывается 60 раз в секунду: «игра тормозит, когда герой бежит»',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useSyncExternalStore } from 'react';

// Игра пишет в стор позицию героя каждый кадр (x, y), а hp и очки меняются редко. HUD показывает только hp и очки.
// Баг: HUD подписан на ВЕСЬ стор — а он новый при каждой записи позиции. React перерисовывает HUD каждый кадр, хотя на экране не меняется ни цифры.
// Исправь Hud: он должен перерисовываться ТОЛЬКО когда изменились hp или очки (если оба поменялись в одном batch — один раз).
// hudRenders++ в теле Hud — счётчик для тестов, не убирай; Hud оставь ОДНИМ компонентом.
function createGameStore(initial) {
  let state = initial;
  const listeners = new Set();
  let depth = 0, dirty = false;
  function emit() { for (const l of [...listeners]) if (listeners.has(l)) l(); }
  function setState(patch) {
    const p = (typeof patch === 'function' ? patch(state) : patch) ?? {};
    let changed = false;
    for (const k of Object.keys(p)) { if (!(k in state) || !Object.is(state[k], p[k])) { changed = true; break; } }
    if (!changed) return;
    state = { ...state, ...p };
    if (depth > 0) dirty = true; else emit();
  }
  function batch(fn) {
    depth++;
    try { fn(); } finally { depth--; if (depth === 0 && dirty) { dirty = false; emit(); } }
  }
  function subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; }
  return { getState: () => state, setState, subscribe, batch };
}

const store = createGameStore({ hp: 100, score: 0, x: 0, y: 0 });
let hudRenders = 0;

function Hud() {
  hudRenders++;
  const state = useSyncExternalStore(store.subscribe, store.getState);
  return (
    <div className="hud">
      <span data-testid="hp">HP {state.hp}</span>{' '}
      <span data-testid="score">Счёт {state.score}</span>
    </div>
  );
}
`,
  solution: `
import { useSyncExternalStore } from 'react';

function createGameStore(initial) {
  let state = initial;
  const listeners = new Set();
  let depth = 0, dirty = false;
  function emit() { for (const l of [...listeners]) if (listeners.has(l)) l(); }
  function setState(patch) {
    const p = (typeof patch === 'function' ? patch(state) : patch) ?? {};
    let changed = false;
    for (const k of Object.keys(p)) { if (!(k in state) || !Object.is(state[k], p[k])) { changed = true; break; } }
    if (!changed) return;
    state = { ...state, ...p };
    if (depth > 0) dirty = true; else emit();
  }
  function batch(fn) {
    depth++;
    try { fn(); } finally { depth--; if (depth === 0 && dirty) { dirty = false; emit(); } }
  }
  function subscribe(listener) { listeners.add(listener); return () => { listeners.delete(listener); }; }
  return { getState: () => state, setState, subscribe, batch };
}

const store = createGameStore({ hp: 100, score: 0, x: 0, y: 0 });
let hudRenders = 0;

function useStoreValue(select) {
  return useSyncExternalStore(store.subscribe, () => select(store.getState()));
}

function Hud() {
  hudRenders++;
  const hp = useStoreValue((s) => s.hp);
  const score = useStoreValue((s) => s.score);
  return (
    <div className="hud">
      <span data-testid="hp">HP {hp}</span>{' '}
      <span data-testid="score">Счёт {score}</span>
    </div>
  );
}
`,
  tests: `
function reset() { store.setState({ hp: 100, score: 0, x: 0, y: 0 }); }
function mount() { reset(); const view = render(<Hud />); hudRenders = 0; return view; }

it('показывает hp и очки', () => {
  mount();
  expect(screen.getByTestId('hp').textContent).toBe('HP 100');
  expect(screen.getByTestId('score').textContent).toBe('Счёт 0');
});
it('герой бежит 60 кадров: позиция меняется, HUD не перерисовывается ни разу', () => {
  mount();
  for (let i = 1; i <= 60; i++) act(() => store.setState({ x: i, y: i / 2 }));
  expect(hudRenders).toBe(0);
});
it('hp изменилось — одна перерисовка, цифра обновилась', () => {
  mount();
  act(() => store.setState({ hp: 90 }));
  expect(hudRenders).toBe(1);
  expect(screen.getByTestId('hp').textContent).toBe('HP 90');
});
it('очки изменились — одна перерисовка, цифра обновилась', () => {
  mount();
  act(() => store.setState({ score: 125 }));
  expect(hudRenders).toBe(1);
  expect(screen.getByTestId('score').textContent).toBe('Счёт 125');
});
it('hp и очки в одном batch — одна перерисовка и обе цифры новые', () => {
  mount();
  act(() => store.batch(() => { store.setState({ hp: 80 }); store.setState({ score: 10 }); store.setState({ x: 5 }); }));
  expect(hudRenders).toBe(1);
  expect(screen.getByTestId('hp').textContent).toBe('HP 80');
  expect(screen.getByTestId('score').textContent).toBe('Счёт 10');
});
it('в кадре меняются и позиция, и hp — перерисовка одна, цифра свежая', () => {
  mount();
  act(() => store.setState({ x: 7, y: 7, hp: 60 }));
  expect(hudRenders).toBe(1);
  expect(screen.getByTestId('hp').textContent).toBe('HP 60');
});
it('без таймеров и «замораживания»: изменение видно сразу, в том же act', () => {
  mount();
  act(() => store.setState({ hp: 1 }));
  expect(screen.getByTestId('hp').textContent).toBe('HP 1');
});
`,
  hints: [
    'Hud берёт из стора весь `getState()`, а ему нужны два числа. Сделай хук `useStoreValue(select)` поверх `useSyncExternalStore(store.subscribe, () => select(store.getState()))` и вызови его дважды — для `hp` и для `score`.',
    'Снимок-число сравнивается через `Object.is`: пока `hp` тот же, React не перерисует. А два вызова хука в одном компоненте дают одну перерисовку, если изменилось одно из чисел или оба сразу.',
    'Не лечи симптом: `React.memo`, `setTimeout` или «обновлять раз в 100 мс» не нужны — тесты ждут свежую цифру сразу, а перерисовка из-за позиции вообще не должна запускаться.',
  ],
  walkthrough: {
    steps: [
      { title: 'Найдём, кто будит компонент', text: 'Игровой цикл пишет `x, y` каждый кадр. `useSyncExternalStore(store.subscribe, store.getState)` получает снимок «всё состояние» — а он при каждой записи новый объект. Для React это «значение изменилось», и Hud перерисовывается, хотя вывел бы те же `HP 100` и `Счёт 0`. 60 кадров — 60 перерисовок на пустом месте.' },
      { title: 'Сузить снимок до того, что рисуем', text: 'Hud выводит два числа, значит, снимками должны быть два числа. Для `hp` снимок — `s.hp`: 100 равно 100, перерисовки нет. `x` и `y` в снимок не входят, поэтому их изменения HUD просто не замечает — стор по-прежнему уведомляет, но `getSnapshot` возвращает прежнее значение.', code: 'const hp = useStoreValue((s) => s.hp);\nconst score = useStoreValue((s) => s.score);' },
      { title: 'Проверка на числах', text: 'До исправления тест «герой бежит 60 кадров» видит 60 перерисовок, после — 0. Когда `hp` стал 90, перерисовка одна, и цифра на экране уже новая: HUD обновляется ровно тогда, когда на экране что-то меняется. Если в одном кадре изменились и позиция, и hp, перерисовка тоже одна: её вызывает `hp`.' },
      { title: 'Чего не делать', text: '`React.memo` не помогает: у Hud нет входных свойств, перерисовка идёт изнутри, из подписки. Таймер «обновлять раз в 100 мс» прячет проблему и показывает устаревшие цифры. В большой игре причина часто глубже: игрок положил позицию в `useState` корневого компонента — тогда перерисовывается всё дерево, и выборка уже не спасает. Правило: быстрые данные — не в state React.' },
    ],
    mistakes: [
      'Обернуть Hud в `React.memo`: у компонента нет props, подписка будит его изнутри, memo не при чём.',
      'Сделать задержку (`setTimeout`, «раз в 100 мс»): цифры устаревают, тест «видно сразу» падает, а причина остаётся.',
      'Подписаться на весь стор и потом разобрать `state.hp` в теле: снимок всё равно новый при каждой записи.',
      'Разбить Hud на два компонента, чтобы «каждый брал своё»: идея хорошая, но счётчик тестов стоит в Hud — оставь его одним компонентом, а выборку делай хуками.',
    ],
  },
});

export const pointerTask = exercise({
  id: 'game-ui-pointer',
  title: 'clientToCanvas, worldToCss, cssToWorld, inView, isOverUi: метки поверх холста и клики',
  level: 'M',
  env: 'game',
  starter: `
// HUD в DOM лежит НАД холстом, а холст в CSS растянут: внутри он 480 × 270 пикселей, на странице занимает, например, 960 × 540. Поэтому координаты приходится пересчитывать.
// Договоримся об именах: size = { w, h } — внутренний размер холста (пиксели игры), rect = { left, top, width, height } — где холст на странице в CSS-пикселях
// (то, что вернёт canvas.getBoundingClientRect()), cam = { x, y, zoom } — камера: x, y — точка мира в центре экрана, zoom — во сколько раз увеличено.
//
// clientToCanvas(p, rect, size) — точка мыши p = { x, y } в координатах страницы (event.clientX / clientY) → пиксели холста.
//   ((p.x − rect.left) · size.w / rect.width, по y аналогично). Растяжение по осям может быть разным — считай каждую ось отдельно.
// worldToCss(p, cam, size, rect) — точка мира → CSS-пиксели ВНУТРИ контейнера холста (для position: absolute; left; top у метки). Сначала пиксели холста:
//   (p − cam) · zoom + size / 2 (центр экрана — точка камеры), потом растяжение: · rect.width / size.w. left и top у rect тут не нужны.
// cssToWorld(p, cam, size, rect) — обратное: CSS-точка внутри контейнера → мир.
// inView(p, rect, margin = 0) — лежит ли CSS-точка p внутри контейнера (0 … rect.width, 0 … rect.height), с запасом margin по всем сторонам; границы включаются.
// isOverUi(p, rects) — попала ли точка страницы в один из прямоугольников интерфейса rects (каждый { left, top, width, height }).
//   Левая и верхняя граница входят, правая и нижняя — нет (как у обычного прямоугольника).
function clientToCanvas(p, rect, size) {
  return { x: 0, y: 0 };
}
function worldToCss(p, cam, size, rect) {
  return { x: 0, y: 0 };
}
function cssToWorld(p, cam, size, rect) {
  return { x: 0, y: 0 };
}
function inView(p, rect, margin = 0) {
  return true;
}
function isOverUi(p, rects) {
  return false;
}
`,
  solution: POINTER_FN,
  tests: `
const size = { w: 480, h: 270 };
const rect = { left: 100, top: 50, width: 960, height: 540 };
const cam = { x: 100, y: 50, zoom: 2 };
const near = (p, x, y) => { expect(p.x).toBeCloseTo(x, 6); expect(p.y).toBeCloseTo(y, 6); };

it('clientToCanvas: левый верхний, центр и правый нижний угол холста на странице', () => {
  near(clientToCanvas({ x: 100, y: 50 }, rect, size), 0, 0);
  near(clientToCanvas({ x: 580, y: 320 }, rect, size), 240, 135);
  near(clientToCanvas({ x: 1060, y: 590 }, rect, size), 480, 270);
});
it('clientToCanvas: холст растянут неравномерно (по x ×1,5, по y ×2) — каждая ось своя', () => {
  const r = { left: 10, top: 20, width: 720, height: 540 };
  near(clientToCanvas({ x: 370, y: 290 }, r, size), 240, 135);
  near(clientToCanvas({ x: 10 + 150, y: 20 + 100 }, r, size), 100, 50);
});
it('clientToCanvas: холст не растянут — только сдвиг; точка вне холста даёт значения вне диапазона', () => {
  const r = { left: 8, top: 8, width: 480, height: 270 };
  near(clientToCanvas({ x: 18, y: 28 }, r, size), 10, 20);
  near(clientToCanvas({ x: 0, y: 0 }, r, size), -8, -8);
});
it('worldToCss: точка камеры — центр холста на странице (480, 270 внутри контейнера 960 × 540)', () => {
  near(worldToCss({ x: 100, y: 50 }, cam, size, rect), 480, 270);
});
it('worldToCss: сдвиг на 10 единиц мира при zoom 2 и растяжении ×2 — это 40 CSS-пикселей', () => {
  near(worldToCss({ x: 110, y: 60 }, cam, size, rect), 520, 310);
  near(worldToCss({ x: 90, y: 40 }, cam, size, rect), 440, 230);
});
it('worldToCss: без растяжения, zoom 1: мир → холст с центром в середине', () => {
  const r = { left: 0, top: 0, width: 480, height: 270 };
  near(worldToCss({ x: 5, y: 5 }, { x: 0, y: 0, zoom: 1 }, size, r), 245, 140);
  near(worldToCss({ x: 0, y: 0 }, { x: 0, y: 0, zoom: 1 }, size, r), 240, 135);
});
it('worldToCss: неравномерное растяжение учитывается по осям', () => {
  const r = { left: 0, top: 0, width: 720, height: 540 };
  near(worldToCss({ x: 10, y: 10 }, { x: 0, y: 0, zoom: 1 }, size, r), (10 + 240) * 1.5, (10 + 135) * 2);
});
it('cssToWorld: центр контейнера — точка камеры', () => {
  near(cssToWorld({ x: 480, y: 270 }, cam, size, rect), 100, 50);
});
it('cssToWorld: (520, 310) → мир (110, 60)', () => {
  near(cssToWorld({ x: 520, y: 310 }, cam, size, rect), 110, 60);
});
it('worldToCss и cssToWorld — взаимно обратны (в том числе при дробной камере, zoom и растяжении)', () => {
  const cams = [{ x: 0, y: 0, zoom: 1 }, { x: 123.5, y: -40.25, zoom: 3 }, { x: 7, y: 9, zoom: 0.5 }];
  const rects = [rect, { left: 0, top: 0, width: 720, height: 540 }, { left: 5, top: 5, width: 480, height: 270 }];
  for (const c of cams) for (const r of rects) for (const p of [{ x: 0, y: 0 }, { x: 55.5, y: -12 }, { x: -300, y: 410 }]) {
    const back = cssToWorld(worldToCss(p, c, size, r), c, size, r);
    near(back, p.x, p.y);
  }
});
it('клик на странице → мир: clientToCanvas, потом (в контейнере) cssToWorld через вычитание left / top', () => {
  const click = { x: 580 + 40, y: 320 + 40 };
  const inside = { x: click.x - rect.left, y: click.y - rect.top };
  near(cssToWorld(inside, cam, size, rect), 110, 60);
  const c = clientToCanvas(click, rect, size);
  near(c, 260, 155);
});
it('inView: внутри, на границах (включая), за границей', () => {
  const r = { width: 960, height: 540 };
  expect(inView({ x: 480, y: 270 }, r)).toBe(true);
  expect(inView({ x: 0, y: 0 }, r)).toBe(true);
  expect(inView({ x: 960, y: 540 }, r)).toBe(true);
  expect(inView({ x: -1, y: 10 }, r)).toBe(false);
  expect(inView({ x: 10, y: 541 }, r)).toBe(false);
});
it('inView: margin расширяет область со всех сторон', () => {
  const r = { width: 960, height: 540 };
  expect(inView({ x: -5, y: 10 }, r)).toBe(false);
  expect(inView({ x: -5, y: 10 }, r, 10)).toBe(true);
  expect(inView({ x: 965, y: 545 }, r, 5)).toBe(true);
  expect(inView({ x: 971, y: 545 }, r, 10)).toBe(false);
});
it('isOverUi: внутри прямоугольника, на левой/верхней границе — да; на правой/нижней — нет', () => {
  const ui = [{ left: 100, top: 20, width: 50, height: 30 }];
  expect(isOverUi({ x: 120, y: 30 }, ui)).toBe(true);
  expect(isOverUi({ x: 100, y: 20 }, ui)).toBe(true);
  expect(isOverUi({ x: 150, y: 30 }, ui)).toBe(false);
  expect(isOverUi({ x: 120, y: 50 }, ui)).toBe(false);
  expect(isOverUi({ x: 99, y: 30 }, ui)).toBe(false);
});
it('isOverUi: несколько прямоугольников и пустой список', () => {
  const ui = [{ left: 0, top: 0, width: 10, height: 10 }, { left: 200, top: 200, width: 10, height: 10 }];
  expect(isOverUi({ x: 205, y: 205 }, ui)).toBe(true);
  expect(isOverUi({ x: 100, y: 100 }, ui)).toBe(false);
  expect(isOverUi({ x: 5, y: 5 }, [])).toBe(false);
});
`,
  demo: `${DRAW}${ANCHOR_SCENE}`,
  hints: [
    'Две ступени. `worldToCss`: сначала пиксели холста `sx = (p.x − cam.x) · cam.zoom + size.w / 2`, потом растяжение `sx · rect.width / size.w`. `cssToWorld` — те же шаги в обратном порядке: сначала `p.x · size.w / rect.width`, потом `(sx − size.w / 2) / cam.zoom + cam.x`.',
    '`clientToCanvas` — вычесть положение холста на странице (`rect.left`, `rect.top`), потом растяжение `· size.w / rect.width`. Ось y — отдельной формулой со своими `size.h` и `rect.height`.',
    '`isOverUi`: `rects.some(...)` с условием `p.x >= left && p.x < left + width && p.y >= top && p.y < top + height`. Именно строгое `<` справа и снизу — иначе соседние кнопки делят общий пиксель.',
  ],
  walkthrough: {
    steps: [
      { title: 'Три системы координат', text: 'Страница: пиксели окна браузера, где лежит холст (`clientX`, `clientY`). Холст: его собственные 480 × 270 пикселей. Мир: единицы игры, через камеру с зумом. Метка (HTML-элемент поверх холста) расставляется в CSS-пикселях контейнера. Каждая точка проходит цепочку мир → холст → CSS, а клик — обратную страница → холст → мир.' },
      { title: 'Мир → холст → CSS на числах', text: 'Камера в (100, 50), zoom 2, холст 480 × 270 растянут до 960 × 540 (×2). Точка мира (110, 60): сдвиг от камеры (10, 10), после zoom (20, 20), центр экрана в (240, 135) → пиксели холста (260, 155). Растяжение ×2 → CSS (520, 310). Точка самой камеры (100, 50) даёт (240, 135) на холсте и (480, 270) в CSS — ровно центр. Центр не зависит ни от zoom, ни от растяжения; по нему удобно проверять формулы.', code: 'const sx = (p.x - cam.x) * cam.zoom + size.w / 2;   // (110−100)·2 + 240 = 260\nreturn { x: sx * rect.width / size.w, … };            // 260 · 960 / 480 = 520' },
      { title: 'Клик: страница → холст', text: 'Холст стоит на странице со сдвигом: `rect.left = 100`, `rect.top = 50`. Клик в (620, 360): вычитаем сдвиг → (520, 310) CSS внутри холста → делим на растяжение 2 → (260, 155) пикселя холста. Это ровно те же числа, что и в прямом направлении, только пройденные задом наперёд — поэтому тест «взаимно обратны» ловит большинство ошибок.' },
      { title: 'Клик по интерфейсу не должен стрелять', text: 'Кнопка HUD лежит над холстом. Клик по ней — не выстрел и не движение героя. Игра проверяет `isOverUi` и пропускает такой клик. Границы — «левая включительно, правая нет»: если сделать обе включительными, на стыке двух кнопок один пиксель принадлежит обеим.' },
    ],
    mistakes: [
      'Забыть про растяжение холста (`rect.width / size.w`): метки съезжают тем сильнее, чем дальше от центра, а в центре всё совпадает — ошибка не видна при быстрой проверке.',
      'Применить zoom после растяжения или вычитать `size / 2` не в ту сторону: центр экрана совпадёт, а точки около краёв — нет.',
      'Использовать `rect.left` внутри `worldToCss`: метка лежит ВНУТРИ контейнера, ей позиция холста на странице не нужна.',
      'Не учитывать, что клиентские координаты (`clientX`) считаются от окна, а не от холста: нужно вычесть `rect.left`.',
      'Считать границы кнопки обе включительными: на стыке два элемента «ловят» один и тот же клик.',
    ],
  },
});

// ---------- Предсказание и квизы ----------

export const storePredict = predict({
  id: 'game-ui-store-predict',
  level: 'M',
  code: `${STORE_FN}
const s = createGameStore({ hp: 100, x: 0 });
let calls = 0;
const off = s.subscribe(() => calls++);
const first = s.getState();

s.setState({ hp: 100 });
console.log(calls, s.getState() === first);

s.setState({ x: 1 });
console.log(calls, s.getState() === first);

s.batch(() => { s.setState({ x: 2 }); s.setState({ x: 3 }); s.setState({ hp: 90 }); });
console.log(calls, s.getState().x, s.getState().hp);

off();
s.setState({ x: 4 });
console.log(calls);
`,
  expected: ['0 true', '1 false', '2 3 90', '2'],
});

export const rerenderQuiz = quiz({
  id: 'game-ui-rerender-quiz',
  level: 'M',
  question: 'В игре на React HUD с очками и HP, а герой, враги и пули — на canvas. Игрок жалуется на тормоза. В профайлере: компонент Hud перерисовывается 60 раз в секунду. Что вы проверите первым?',
  options: [
    { text: 'На что подписан Hud: если на весь стор (или позиции героя лежат в `useState`), то каждая запись позиции — перерисовка. Подписать на выборку (`hp`, очки) — число перерисовок упадёт до числа реальных изменений', correct: true, explain: 'Hud показывает редко меняющиеся числа; перерисовка 60 раз в секунду означает, что снимок в подписке меняется каждый кадр. Выборка сужает снимок до нужного, и React пропускает рендер, когда значение то же.' },
    { text: 'Обернуть Hud в `React.memo` — и всё пройдёт', explain: 'У Hud обычно нет props — будит его подписка изнутри, а `memo` сравнивает только props. Не поможет.' },
    { text: 'Уменьшить частоту игрового цикла до 30 к/с, чтобы React успевал', explain: 'Это ухудшает игру, а причина (лишние перерисовки) остаётся. Правильно — не будить React без нужды, а не замедлять игру.' },
    { text: 'Перенести canvas в React-компонент и отрисовывать героя через JSX — тогда всё будет «по-реактовски»', explain: 'Наоборот: быстро меняющееся (позиции) в React не кладут — именно это даёт 60 перерисовок в секунду. Холст рисуют императивно в цикле.' },
  ],
});

export const clickQuiz = quiz({
  id: 'game-ui-click-quiz',
  level: 'M',
  question: 'Над canvas лежит DOM-кнопка «Пауза». Игрок нажимает на неё — и герой стреляет в эту точку. Обработчик `mousedown` повешен на `window`. Как исправить правильно?',
  options: [
    { text: 'В обработчике игры проверить, не в интерфейсе ли клик (`event.target` внутри HUD или `isOverUi`), либо повесить обработчик не на `window`, а на сам canvas; а у кнопки остановить всплытие (`stopPropagation`) — клик не дойдёт до игры', correct: true, explain: 'Событие всплывает от кнопки к родителям и до `window`. Игра должна либо слушать только холст, либо проверять источник клика. Слой HUD с `pointer-events: none` и кнопками с `pointer-events: auto` — отдельный приём: пустые места слоя пропускают клик на холст.' },
    { text: 'Сдвинуть кнопку так, чтобы она не перекрывала сцену', explain: 'Интерфейс поверх игры — нормальная практика; прятать его от кликов расположением нельзя: на другом экране размеры другие.' },
    { text: 'Добавить `setTimeout(…, 0)` в обработчик игры, чтобы кнопка успела обработать клик', explain: 'Порядок обработки событий не про время: клик попадёт и в кнопку, и в игру, `setTimeout` лишь отложит выстрел.' },
    { text: 'Отключить мышь в игре, оставить только клавиатуру', explain: 'Это обход проблемы, а не решение: остаются другие кнопки и касания на телефоне.' },
  ],
});
