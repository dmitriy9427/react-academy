import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общие куски кода для песочниц, задач и демо. Решения ученика (worldToScreen, followDeadZone, damp…) вставляются в песочницы
// как «готовые», а в демо задач — подставляет ученик. Числа в уроке посчитаны именно с этими константами.

const DRAW = `
function drawBg() { ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height); }
function drawText(lines, x = 10, y = 18, color = '#e2e8f0') {
  ctx.font = '11px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = color;
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * 14));
}
function drawDot(p, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); }
function drawRing(p, r, color) { ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke(); }
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
`;

// Для задач, где clamp объявлен в решении ученика (иначе «уже объявлен»).
const DRAW_NO_CLAMP = DRAW.replace(/const clamp = .*\n/, '');

// Мир 960 × 540 с сеткой 60 px и несколькими цветными блоками; камера { x, y, zoom } — мировая точка в центре экрана.
const WORLD = `
const LEVEL = { w: 960, h: 540 };
const BLOCKS = [
  { x: 120, y: 100, w: 80, h: 60, c: '#8b5cf6' }, { x: 400, y: 300, w: 120, h: 40, c: '#22c55e' },
  { x: 700, y: 120, w: 60, h: 140, c: '#f59e0b' }, { x: 250, y: 400, w: 100, h: 70, c: '#06b6d4' },
  { x: 820, y: 400, w: 90, h: 90, c: '#ef4444' },
];
// Нарисовать мир так, как его видит камера cam = { x, y, zoom, angle? }. drawInside() рисует в МИРОВЫХ координатах.
function drawWorld(cam, drawInside) {
  ctx.fillStyle = '#0b0e14'; ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(width / 2, height / 2);       // 3) центр камеры — в центр экрана
  ctx.rotate(cam.angle || 0);
  ctx.scale(cam.zoom, cam.zoom);              // 2) увеличить
  ctx.translate(-cam.x, -cam.y);              // 1) сдвинуть мир так, чтобы точка камеры оказалась в нуле
  ctx.fillStyle = '#161b26'; ctx.fillRect(0, 0, LEVEL.w, LEVEL.h);
  ctx.strokeStyle = '#243044'; ctx.lineWidth = 1; ctx.beginPath();
  for (let x = 0; x <= LEVEL.w; x += 60) { ctx.moveTo(x, 0); ctx.lineTo(x, LEVEL.h); }
  for (let y = 0; y <= LEVEL.h; y += 60) { ctx.moveTo(0, y); ctx.lineTo(LEVEL.w, y); }
  ctx.stroke();
  for (const b of BLOCKS) { ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, b.w, b.h); }
  ctx.strokeStyle = '#64748b'; ctx.lineWidth = 2; ctx.strokeRect(0, 0, LEVEL.w, LEVEL.h);
  ctx.font = '10px monospace'; ctx.fillStyle = '#64748b'; ctx.textAlign = 'left';
  for (let x = 0; x < LEVEL.w; x += 240) for (let y = 0; y < LEVEL.h; y += 180) ctx.fillText(x + ',' + y, x + 3, y + 11);
  if (drawInside) drawInside();
  ctx.restore();
}
`;

// Герой: по умолчанию бегает по замкнутой кривой сам; любая стрелка / WASD — управление вручную; пробел — вернуть автобег.
const PLAYER = `
const player = { x: 860, y: 270 };
let auto = true, clockP = 0;
addEventListener('keydown', (e) => { if (e.code === 'Space') auto = !auto; });
function updatePlayer(p, dt) {
  clockP += dt;
  let dx = 0, dy = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
  if (dx || dy) auto = false;
  if (auto) { p.x = 480 + 380 * Math.cos(clockP * 0.45); p.y = 270 + 200 * Math.sin(clockP * 0.9); }
  else { p.x = clamp(p.x + dx * 200 * dt, 8, LEVEL.w - 8); p.y = clamp(p.y + dy * 200 * dt, 8, LEVEL.h - 8); }
}
`;

const W2S = `
function worldToScreen(cam, view, p) {
  return { x: (p.x - cam.x) * cam.zoom + view.w / 2, y: (p.y - cam.y) * cam.zoom + view.h / 2 };
}
function screenToWorld(cam, view, s) {
  return { x: (s.x - view.w / 2) / cam.zoom + cam.x, y: (s.y - view.h / 2) / cam.zoom + cam.y };
}
`;

const DEADZONE = `
function followDeadZone(cam, target, zone) {
  const hw = zone.w / 2, hh = zone.h / 2;
  const dx = target.x - cam.x, dy = target.y - cam.y;
  let x = cam.x, y = cam.y;
  if (dx > hw) x = target.x - hw; else if (dx < -hw) x = target.x + hw;
  if (dy > hh) y = target.y - hh; else if (dy < -hh) y = target.y + hh;
  return { x, y };
}
`;

const CLAMP_CAM = `
function clampCamera(cam, level, view) {
  const hw = view.w / cam.zoom / 2, hh = view.h / cam.zoom / 2;   // половина видимой области в МИРОВЫХ единицах
  const x = level.w <= 2 * hw ? level.w / 2 : clamp(cam.x, hw, level.w - hw);
  const y = level.h <= 2 * hh ? level.h / 2 : clamp(cam.y, hh, level.h - hh);
  return { x, y, zoom: cam.zoom };
}
`;

const DAMP = `
function damp(a, b, lambda, dt) {
  return b + (a - b) * Math.exp(-lambda * dt);
}
function dampVec(cam, target, lambda, dt) {
  return { ...cam, x: damp(cam.x, target.x, lambda, dt), y: damp(cam.y, target.y, lambda, dt) };
}
`;

const SHAKE_HELPERS = `
const SHAKE_FREQ = 15;   // «изломов» шума в секунду: быстрее — нервнее
function hash(n, seed) {   // стабильное «случайное» число от −1 до 1 для целого n (одинаковые n и seed — одинаковый ответ)
  const s = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}
function noise1(x, seed) {   // плавный шум: между целыми x значения «плавно перетекают» (smoothstep)
  const i = Math.floor(x), f = x - i;
  const u = f * f * (3 - 2 * f);
  return hash(i, seed) * (1 - u) + hash(i + 1, seed) * u;
}
`;

const SHAKE = `
function addTrauma(trauma, amount) { return Math.min(1, trauma + amount); }
function decayTrauma(trauma, dt, rate) { return Math.max(0, trauma - rate * dt); }
function shakeOffset(trauma, time, maxOffset, maxAngle) {
  const amount = trauma * trauma;
  const t = time * SHAKE_FREQ;
  return {
    x: maxOffset * amount * noise1(t, 1),
    y: maxOffset * amount * noise1(t, 2),
    angle: maxAngle * amount * noise1(t, 3),
  };
}
`;

const ZOOM_AT = `
function zoomAt(cam, view, sx, sy, factor, minZoom = 0.25, maxZoom = 4) {
  const zoom = clamp(cam.zoom * factor, minZoom, maxZoom);
  const wx = (sx - view.w / 2) / cam.zoom + cam.x;     // мировая точка под курсором ДО зума
  const wy = (sy - view.h / 2) / cam.zoom + cam.y;
  return { x: wx - (sx - view.w / 2) / zoom, y: wy - (sy - view.h / 2) / zoom, zoom };   // после зума она под тем же пикселем
}
`;

// ---------- Сцены ----------

const CAMERA_SCENE = `
// Стрелки / WASD — двигать камеру, Q / E — отдалить / приблизить. Жёлтое кольцо рисуется ВНУТРИ преобразования ctx
// (translate / scale), красная точка — вручную через worldToScreen: они обязаны совпадать. Мышь — screenToWorld.
const view = { w: width, h: height };
const cam = { x: 480, y: 270, zoom: 1 };
const marker = { x: 480, y: 270 };
runGame({
  update(dt) {
    const sp = 200 / cam.zoom;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) cam.x -= sp * dt;
    if (keys.has('ArrowRight') || keys.has('KeyD')) cam.x += sp * dt;
    if (keys.has('ArrowUp') || keys.has('KeyW')) cam.y -= sp * dt;
    if (keys.has('ArrowDown') || keys.has('KeyS')) cam.y += sp * dt;
    cam.zoom = clamp(cam.zoom * Math.pow(2, ((keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0)) * dt), 0.4, 3);
  },
  draw() {
    drawWorld(cam, () => drawRing(marker, 14, '#facc15'));
    const s = worldToScreen(cam, view, marker);
    drawDot(s, 3, '#ef4444');
    const m = { x: mouse.x || 360, y: mouse.y || 135 };
    const w = screenToWorld(cam, view, m);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(m.x - 8, m.y); ctx.lineTo(m.x + 8, m.y); ctx.moveTo(m.x, m.y - 8); ctx.lineTo(m.x, m.y + 8); ctx.stroke();
    drawText([
      'камера (' + cam.x.toFixed(0) + ', ' + cam.y.toFixed(0) + ')  zoom ' + cam.zoom.toFixed(2),
      'метка мира (480, 270) → экран (' + s.x.toFixed(0) + ', ' + s.y.toFixed(0) + ')',
      'мышь на экране (' + m.x.toFixed(0) + ', ' + m.y.toFixed(0) + ') → в мире (' + w.x.toFixed(0) + ', ' + w.y.toFixed(0) + ')',
    ], 10, 16, '#f8fafc');
  },
});
`;

const FOLLOW_SCENE = `
// Герой бегает сам (стрелки — вручную, пробел — снова сам). Режимы камеры: 1 — жёстко, 2 — мёртвая зона (рамка по центру),
// 3 — плавно damp, 4 — lerp 0.1 без dt (баг: зависит от частоты кадров — переключи «экран» на 15 к/с). C — границы уровня вкл/выкл.
const view = { w: width, h: height };
const ZONE = { w: 120, h: 80 };
const NAMES = ['', 'жёстко', 'мёртвая зона', 'плавно: damp(λ = 6)', 'lerp(0.1) без dt  ← баг'];
let mode = 3, clampOn = true;
addEventListener('keydown', (e) => {
  if (e.code === 'Digit1') mode = 1; if (e.code === 'Digit2') mode = 2;
  if (e.code === 'Digit3') mode = 3; if (e.code === 'Digit4') mode = 4;
  if (e.code === 'KeyC') clampOn = !clampOn;
});
const cam = { x: 860, y: 270, zoom: 1 };
runGame({
  update(dt) {
    updatePlayer(player, dt);
    if (mode === 1) { cam.x = player.x; cam.y = player.y; }
    else if (mode === 2) { const c = followDeadZone(cam, player, ZONE); cam.x = c.x; cam.y = c.y; }
    else if (mode === 3) { cam.x = damp(cam.x, player.x, 6, dt); cam.y = damp(cam.y, player.y, 6, dt); }
    else { cam.x += (player.x - cam.x) * 0.1; cam.y += (player.y - cam.y) * 0.1; }
    if (clampOn) { const c = clampCamera(cam, LEVEL, view); cam.x = c.x; cam.y = c.y; }
  },
  draw() {
    drawWorld(cam, () => drawDot(player, 8, '#f97316'));
    if (mode === 2) { ctx.strokeStyle = 'rgba(250,204,21,0.8)'; ctx.lineWidth = 1; ctx.strokeRect(width / 2 - ZONE.w / 2, height / 2 - ZONE.h / 2, ZONE.w, ZONE.h); }
    drawText([
      '[' + mode + '] ' + NAMES[mode] + '    границы уровня: ' + (clampOn ? 'да' : 'нет'),
      'герой на экране: (' + (player.x - cam.x + width / 2).toFixed(0) + ', ' + (player.y - cam.y + height / 2).toFixed(0) + ')   отстаёт на ' + Math.hypot(player.x - cam.x, player.y - cam.y).toFixed(0) + ' px',
      '1–4 режим, C границы, пробел автобег',
    ], 10, 16, '#f8fafc');
  },
});
`;

const SMOOTH_SCENE = `
// Две «камеры» догоняют цель по одной линии. Красная: a += (цель − a) · 0.1 каждый кадр. Зелёная: damp(b, цель, λ = 6, dt).
// Цель сама прыгает каждые 3 с; клик — переставить цель. Смени «экран» на 30 / 15 к/с: красная отстаёт всё сильнее, зелёная — нет.
const LAMBDA = 6;
let target = 400, a = 80, b = 80, since = 0;
addEventListener('mousedown', (e) => { target = clamp(e.x, 40, width - 40); since = 0; });
runGame({
  update(dt) {
    since += dt;
    if (since > 3) { target = target === 400 ? 80 : 400; since = 0; }
    a += (target - a) * 0.1;
    b = damp(b, target, LAMBDA, dt);
  },
  draw() {
    drawBg();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1;
    for (const y of [100, 170]) { ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(width - 40, y); ctx.stroke(); }
    ctx.strokeStyle = '#facc15'; ctx.beginPath(); ctx.moveTo(target, 80); ctx.lineTo(target, 190); ctx.stroke();
    drawDot({ x: a, y: 100 }, 8, '#ef4444'); drawDot({ x: b, y: 170 }, 8, '#22c55e');
    drawText([
      'красный: a += (цель − a) · 0.1  → осталось ' + Math.abs(target - a).toFixed(1) + ' px',
      'зелёный: damp(b, цель, ' + LAMBDA + ', dt)  → осталось ' + Math.abs(target - b).toFixed(1) + ' px',
      'с момента смены цели ' + since.toFixed(2) + ' с',
    ], 10, 18, '#f8fafc');
    drawText(['клик — новая цель', 'через 1 с после смены цели при 60 к/с у обоих меньше 1 px, при 15 к/с — у красного ≈ 66 px'], 10, height - 24, '#94a3b8');
  },
});
`;

const SHAKE_SCENE = `
// Пробел или клик — удар: trauma += 0.4. Тряска = trauma² · шум(время). R — вместо шума Math.random (для сравнения).
// Справа внизу — график смещения x за последние 1.5 с: шум плавный, random — «зубья» (и зависит от частоты кадров).
const view = { w: width, h: height };
const cam = { x: 480, y: 270, zoom: 1 };
let trauma = 0, time = 0, useRandom = false;
const hist = [];
addEventListener('keydown', (e) => { if (e.code === 'Space') trauma = addTrauma(trauma, 0.4); if (e.code === 'KeyR') useRandom = !useRandom; });
addEventListener('mousedown', () => { trauma = addTrauma(trauma, 0.4); });
let off = { x: 0, y: 0, angle: 0 };
runGame({
  update(dt) {
    time += dt;
    trauma = decayTrauma(trauma, dt, 1);
    if (useRandom) { const k = trauma * trauma; off = { x: (Math.random() * 2 - 1) * 24 * k, y: (Math.random() * 2 - 1) * 24 * k, angle: (Math.random() * 2 - 1) * 0.05 * k }; }
    else off = shakeOffset(trauma, time, 24, 0.05);
    hist.push({ t: time, x: off.x });
    while (hist.length && hist[0].t < time - 1.5) hist.shift();
  },
  draw() {
    drawWorld({ x: cam.x + off.x, y: cam.y + off.y, zoom: 1, angle: off.angle }, () => drawDot({ x: 480, y: 270 }, 8, '#f97316'));
    drawText(['trauma ' + trauma.toFixed(2) + '  →  trauma² = ' + (trauma * trauma).toFixed(2) + '   (' + (useRandom ? 'Math.random' : 'шум') + ')', 'пробел / клик — удар, R — random / шум'], 10, 16, '#f8fafc');
    ctx.fillStyle = 'rgba(15,23,42,0.85)'; ctx.fillRect(width - 190, height - 80, 180, 70);
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 1; ctx.beginPath();
    hist.forEach((h, i) => { const px = width - 190 + ((h.t - (time - 1.5)) / 1.5) * 180, py = height - 45 - (h.x / 24) * 30; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
    ctx.stroke();
  },
});
`;

const ZOOM_SCENE = `
// Держи Q / E — отдалить / приблизить около курсора. Z — «неправильный» зум к центру экрана (для сравнения).
// В строке снизу — мировая точка под курсором: при правильном зуме она не меняется, при зуме к центру — убегает.
const view = { w: width, h: height };
let cam = { x: 480, y: 270, zoom: 1 }, toCenter = false;
addEventListener('keydown', (e) => { if (e.code === 'KeyZ') toCenter = !toCenter; });
runGame({
  update(dt) {
    const f = Math.pow(2, ((keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0)) * 1.2 * dt);
    const m = { x: mouse.x || 360, y: mouse.y || 135 };
    if (f !== 1) cam = toCenter ? zoomAt(cam, view, width / 2, height / 2, f) : zoomAt(cam, view, m.x, m.y, f);
  },
  draw() {
    const m = { x: mouse.x || 360, y: mouse.y || 135 };
    drawWorld(cam);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1; ctx.beginPath();
    ctx.moveTo(m.x - 8, m.y); ctx.lineTo(m.x + 8, m.y); ctx.moveTo(m.x, m.y - 8); ctx.lineTo(m.x, m.y + 8); ctx.stroke();
    const w = { x: (m.x - width / 2) / cam.zoom + cam.x, y: (m.y - height / 2) / cam.zoom + cam.y };
    drawText(['зум к ' + (toCenter ? 'центру экрана  ← «неправильный»' : 'курсору') + '   zoom ' + cam.zoom.toFixed(2), 'под курсором в мире: (' + w.x.toFixed(1) + ', ' + w.y.toFixed(1) + ')   Q / E, Z'], 10, 16, '#f8fafc');
  },
});
`;

const BUG_SCENE = `
// Герой бегает сам; камеру ведёт твоя stepCamera(cam, player, dt). Переключи «экран» на 15 к/с и сравни, насколько камера отстаёт.
const view = { w: width, h: height };
const cam = { x: 860, y: 270, zoom: 1 };
runGame({
  update(dt) {
    updatePlayer(player, dt);
    stepCamera(cam, player, dt);
    const c = clampCamera({ ...cam }, LEVEL, view); cam.x = c.x; cam.y = c.y;
  },
  draw() {
    drawWorld(cam, () => drawDot(player, 8, '#f97316'));
    drawText(['камера отстаёт от героя на ' + Math.hypot(player.x - cam.x, player.y - cam.y).toFixed(0) + ' px', 'при честной камере отставание одинаково на любой частоте'], 10, 16, '#f8fafc');
  },
});
`;

const PARALLAX_SCENE = `
// Параллакс: далёкие слои сдвигаются медленнее. Слой с коэффициентом p рисуется со сдвигом −cam.x · p.
// P — выключить параллакс (все слои p = 1: картинка плоская). Стрелки — вручную, пробел — автобег.
const LAYERS = [{ p: 0.15, period: 260, color: '#1e3a5f' }, { p: 0.4, period: 170, color: '#27496d' }, { p: 1, period: 120, color: '#3b6ea5' }];
let flat = false, pAuto = true;
const hero = { x: 1000 };
let cam = 0, tt = 0;
addEventListener('keydown', (e) => { if (e.code === 'KeyP') flat = !flat; if (e.code === 'Space') pAuto = !pAuto; });
runGame({
  update(dt) {
    tt += dt;
    const dir = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    if (dir) pAuto = false;
    if (pAuto) hero.x = 1000 + 900 * Math.sin(tt * 0.4);
    else hero.x = clamp(hero.x + dir * 220 * dt, 0, 2000);
    cam = damp(cam, hero.x - width / 2, 6, dt);
  },
  draw() {
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, width, height / 2);
    ctx.fillStyle = '#172554'; ctx.fillRect(0, height / 2, width, height / 2);
    LAYERS.forEach((L, i) => {
      const p = flat ? 1 : L.p;
      const shift = -(((cam * p) % L.period) + L.period) % L.period;
      ctx.fillStyle = L.color;
      const base = height - 60 - (LAYERS.length - 1 - i) * 18;
      for (let x = shift - L.period; x < width + L.period; x += L.period) {
        ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x + L.period / 2, base - 40 - i * 14); ctx.lineTo(x + L.period, base); ctx.closePath(); ctx.fill();
      }
    });
    ctx.fillStyle = '#1e293b'; ctx.fillRect(0, height - 60, width, 60);
    for (let wx = Math.floor(cam / 120) * 120; wx < cam + width + 120; wx += 120) { ctx.fillStyle = '#64748b'; ctx.fillRect(wx - cam, height - 60, 4, 16); }
    drawDot({ x: hero.x - cam, y: height - 68 }, 8, '#f97316');
    drawText(['параллакс: ' + (flat ? 'выключен (все p = 1)' : 'p = 0.15 / 0.4 / 1'), 'камера x = ' + cam.toFixed(0), 'P — вкл / выкл, стрелки, пробел'], 10, 16, '#f8fafc');
  },
});
`;

const RAIL_SCENE = `
// Камера на «рельсах»: точка плавно едет по кривой Безье (формула из 37/07) за 6 с. E — смягчение (smoothstep) вкл / выкл.
// Точки на кривой — позиции камеры через каждые 0.5 с: с линейным временем они стоят равномерно, со смягчением — гуще у концов.
const P0 = { x: 80, y: 440 }, P1 = { x: 300, y: 60 }, P2 = { x: 880, y: 300 };
const DUR = 6;
let t = 0, eased = true;
const bez = (u) => ({
  x: (1 - u) * (1 - u) * P0.x + 2 * (1 - u) * u * P1.x + u * u * P2.x,
  y: (1 - u) * (1 - u) * P0.y + 2 * (1 - u) * u * P1.y + u * u * P2.y,
});
const smooth = (u) => u * u * (3 - 2 * u);
addEventListener('keydown', (e) => { if (e.code === 'KeyE') eased = !eased; if (e.code === 'Space') t = 0; });
runGame({
  update(dt) { t = (t + dt) % (DUR + 1); },
  draw() {
    drawBg();
    ctx.save(); ctx.scale(0.5, 0.5);
    ctx.fillStyle = '#161b26'; ctx.fillRect(0, 0, 960, 540);
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= 40; i++) { const q = bez(i / 40); if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); }
    ctx.stroke();
    for (const c of [P0, P1, P2]) drawDot(c, 8, '#64748b');
    for (let k = 0; k <= DUR / 0.5; k++) { const u = (k * 0.5) / DUR; drawDot(bez(eased ? smooth(u) : u), 6, '#facc15'); }
    const u = Math.min(1, t / DUR), pos = bez(eased ? smooth(u) : u);
    ctx.strokeStyle = '#22c55e'; ctx.lineWidth = 3; ctx.strokeRect(pos.x - 240, pos.y - 135, 480, 270);
    drawDot(pos, 9, '#22c55e');
    ctx.restore();
    drawText(['время u = ' + u.toFixed(2) + '   ' + (eased ? 'smoothstep(u) = ' + smooth(u).toFixed(2) : 'линейно'), 'зелёная рамка — что видит камера', 'E — смягчение, пробел — заново'], 10, 16, '#f8fafc');
  },
});
`;

const JITTER_SCENE = `
// Обновление раз в 0.1 с (step: 0.1) — чтобы «лесенка» была видна. Герой бежит вправо, камера привязана к нему.
// Баг: камера берёт позицию из ПОСЛЕДНЕГО update, а герой нарисован между двумя update (интерполяция) — на экране он ходит
// взад-вперёд на 18 px каждые 0.1 с. Пробел: камера берёт ТУ ЖЕ интерполированную позицию, что и герой — дрожь исчезает.
let honest = false;
const p = { prev: 0, cur: 0 };
addEventListener('keydown', (e) => { if (e.code === 'Space') honest = !honest; });
runGame({
  step: 0.1,
  update(dt) { p.prev = p.cur; p.cur += 180 * dt; },
  draw(alpha) {
    const render = p.prev + (p.cur - p.prev) * alpha;
    const camX = honest ? render : p.cur;
    drawBg();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 1; ctx.beginPath();
    const first = Math.floor((camX - width / 2) / 40) * 40;
    for (let wx = first; wx < camX + width / 2 + 40; wx += 40) { const sx = wx - camX + width / 2; ctx.moveTo(sx, 0); ctx.lineTo(sx, height); }
    ctx.stroke();
    const sx = render - camX + width / 2;
    drawDot({ x: sx, y: 135 }, 9, '#f97316');
    ctx.strokeStyle = '#facc15'; ctx.beginPath(); ctx.moveTo(width / 2, 100); ctx.lineTo(width / 2, 170); ctx.stroke();
    drawText(['камера из ' + (honest ? 'интерполированной позиции (честно)' : 'последнего update (баг)'), 'герой относительно центра экрана: ' + (sx - width / 2).toFixed(1) + ' px   alpha ' + alpha.toFixed(2), 'пробел — переключить'], 10, 16, '#f8fafc');
  },
});
`;

// ---------- Песочницы ----------

export const cameraLab = playground({
  id: 'game-camera-lab',
  title: 'Мир и экран: translate, scale и worldToScreen дают одно и то же',
  env: 'game',
  code: `${DRAW}${WORLD}${W2S}${CAMERA_SCENE}`,
  size: [480, 270],
});

export const followLab = playground({
  id: 'game-camera-follow-lab',
  title: 'Как камера следует за героем: жёстко, мёртвая зона, плавно, баг',
  env: 'game',
  code: `${DRAW}${WORLD}${PLAYER}${DEADZONE}${CLAMP_CAM}${DAMP}${FOLLOW_SCENE}`,
  size: [480, 270],
});

export const smoothLab = playground({
  id: 'game-camera-smooth-lab',
  title: 'lerp(0.1) против damp: одна и та же «плавность» на любой частоте кадров?',
  env: 'game',
  code: `${DRAW}${DAMP}${SMOOTH_SCENE}`,
  size: [480, 270],
  fps: 15,
});

export const jitterLab = playground({
  id: 'game-camera-jitter-lab',
  title: 'Камера и интерполяция: откуда берётся дрожь героя',
  env: 'game',
  code: `${DRAW}${JITTER_SCENE}`,
  size: [480, 270],
});

export const shakeLab = playground({
  id: 'game-camera-shake-lab',
  title: 'Тряска экрана: trauma², плавный шум и Math.random',
  env: 'game',
  code: `${DRAW}${WORLD}${SHAKE_HELPERS}${SHAKE}${SHAKE_SCENE}`,
  size: [480, 270],
});

export const zoomLab = playground({
  id: 'game-camera-zoom-lab',
  title: 'Зум к курсору: точка под мышью остаётся на месте',
  env: 'game',
  code: `${DRAW}${WORLD}${ZOOM_AT}${ZOOM_SCENE}`,
  size: [480, 270],
});

export const parallaxLab = playground({
  id: 'game-camera-parallax-lab',
  title: 'Параллакс: слои с разной скоростью',
  env: 'game',
  code: `${DRAW}${DAMP}${PARALLAX_SCENE}`,
  size: [480, 270],
});

export const railLab = playground({
  id: 'game-camera-rail-lab',
  title: 'Кинематографическая камера: рельсы-кривая и смягчение времени',
  env: 'game',
  code: `${DRAW}${RAIL_SCENE}`,
  size: [480, 270],
});

// ---------- Задачи ----------

export const cameraMathTask = exercise({
  id: 'game-camera-math',
  title: 'worldToScreen и screenToWorld: перевод между миром и экраном',
  level: 'J',
  env: 'game',
  starter: `
// Камера: cam = { x, y, zoom } — МИРОВАЯ точка, которая лежит в центре экрана, и увеличение (2 = всё вдвое крупнее).
// view = { w, h } — размер экрана в пикселях. Точка — { x, y }. Ось y направлена ВНИЗ и в мире, и на экране.
//   worldToScreen(cam, view, p) — где на экране окажется мировая точка p?
//     экран = (мир − камера) · zoom + половина экрана
//   screenToWorld(cam, view, s) — какая мировая точка лежит под пикселем s экрана (например, под мышью)? Обратное действие:
//     мир = (экран − половина экрана) / zoom + камера
// Обе функции возвращают НОВЫЙ объект { x, y } и не меняют аргументы.
function worldToScreen(cam, view, p) {
  return { x: 0, y: 0 };
}
function screenToWorld(cam, view, s) {
  return { x: 0, y: 0 };
}
`,
  solution: W2S,
  tests: `
const view = { w: 480, h: 270 };
const cam = (x, y, zoom = 1) => ({ x, y, zoom });
const close = (p, x, y) => { expect(p.x).toBeCloseTo(x, 9); expect(p.y).toBeCloseTo(y, 9); };

it('мировая точка в центре камеры — центр экрана (240, 135)', () => {
  close(worldToScreen(cam(100, 100), view, { x: 100, y: 100 }), 240, 135);
});
it('правее центра на 120: мир (220, 100) → экран (360, 135)', () => {
  close(worldToScreen(cam(100, 100), view, { x: 220, y: 100 }), 360, 135);
});
it('zoom 2: расстояния растут вдвое — мир (220, 100) → экран (480, 135)', () => {
  close(worldToScreen(cam(100, 100, 2), view, { x: 220, y: 100 }), 480, 135);
});
it('zoom 0.5: расстояния вдвое меньше — мир (220, 100) → экран (300, 135)', () => {
  close(worldToScreen(cam(100, 100, 0.5), view, { x: 220, y: 100 }), 300, 135);
});
it('ось y вниз: мир (100, 160) при камере (100, 100) → экран (240, 195)', () => {
  close(worldToScreen(cam(100, 100), view, { x: 100, y: 160 }), 240, 195);
});
it('мир (0, 0) при камере (100, 100): левее и выше центра → экран (140, 35)', () => {
  close(worldToScreen(cam(100, 100), view, { x: 0, y: 0 }), 140, 35);
});
it('screenToWorld: экран (360, 135), zoom 2, камера (100, 100) → мир (160, 100)', () => {
  close(screenToWorld(cam(100, 100, 2), view, { x: 360, y: 135 }), 160, 100);
});
it('центр экрана — всегда позиция камеры, при любом zoom', () => {
  close(screenToWorld(cam(33, -7, 1.7), view, { x: 240, y: 135 }), 33, -7);
});
it('туда и обратно возвращает исходную точку (разные камеры и zoom)', () => {
  for (const c of [cam(0, 0), cam(100, 100, 2), cam(-50, 300, 0.4), cam(960, 540, 3.3)]) {
    for (const p of [{ x: 0, y: 0 }, { x: 123, y: -45 }, { x: 960, y: 540 }]) {
      close(screenToWorld(c, view, worldToScreen(c, view, p)), p.x, p.y);
    }
  }
});
it('размер экрана учитывается: view 800 × 600 — центр (400, 300)', () => {
  close(worldToScreen(cam(10, 20), { w: 800, h: 600 }, { x: 10, y: 20 }), 400, 300);
});
it('функции не меняют аргументы и возвращают новые объекты', () => {
  const c = cam(100, 100, 2), p = { x: 5, y: 6 };
  const before = JSON.stringify([c, view, p]);
  const r = worldToScreen(c, view, p);
  screenToWorld(c, view, p);
  expect(JSON.stringify([c, view, p])).toBe(before);
  expect(r).not.toBe(p);
});
`,
  demo: `${DRAW}${WORLD}${CAMERA_SCENE}`,
  hints: [
    '`worldToScreen`: сначала сдвиг — `p.x - cam.x`, потом увеличение — `· cam.zoom`, потом «ноль камеры в центр экрана» — `+ view.w / 2`. Для y то же с `view.h`.',
    '`screenToWorld` — те же три шага в обратном порядке с обратными действиями: `− view.w / 2`, `/ cam.zoom`, `+ cam.x`. Деление там, где было умножение.',
    'Проверь на числах из теста: камера `(100, 100)`, zoom 2, мир `(220, 100)`: `(220 − 100) · 2 + 240 = 480`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Два набора координат', text: 'Мир — где всё лежит на самом деле (уровень 960 × 540, герой в `(220, 100)`). Экран — где это видно в пикселях холста (480 × 270). Камера — «окно», через которое экран смотрит в мир; ею задаётся, какая часть мира видна и во сколько раз крупнее.' },
      { title: 'Камера как точка в центре', text: 'Договор: `cam.x, cam.y` — это мировая точка, которая лежит ровно в центре экрана. Тогда «героя видно в центре» — это `cam = герой`. Центр экрана — `(view.w / 2, view.h / 2) = (240, 135)`.' },
      { title: 'Мир → экран', text: 'Сколько мировых единиц от центра камеры до точки: `p.x − cam.x`. Увеличили в `zoom` раз. Прибавили центр экрана. Камера `(100, 100)`, точка `(220, 100)`: `(220 − 100) = 120 → · 2 = 240 → + 240 = 480`.', code: 'x: (p.x - cam.x) * cam.zoom + view.w / 2' },
      { title: 'Экран → мир', text: 'Каждый шаг отменяем в обратном порядке. Мышь на `(360, 135)`: `360 − 240 = 120 → / 2 = 60 → + 100 = 160`. Именно так кликом по холсту узнают, на какой клетке мира стоит курсор.', code: 'x: (s.x - view.w / 2) / cam.zoom + cam.x' },
      { title: 'Что проверяют тесты', text: 'Центр экрана, сдвиги по x и y, zoom 2 и 0,5, обратимость (туда и обратно — исходная точка), другой размер экрана и то, что аргументы не меняются.' },
    ],
    mistakes: [
      'Умножить на `zoom` до вычитания камеры: `p.x · zoom − cam.x` — камера сдвигается в «увеличенных» единицах, и при zoom ≠ 1 картинка уезжает.',
      'Забыть прибавить центр экрана: тогда камера стоит в левом верхнем углу, а не в центре.',
      'В `screenToWorld` умножить вместо деления на `zoom` — туда-обратно не возвращает исходную точку.',
    ],
  },
});

export const deadZoneTask = exercise({
  id: 'game-camera-deadzone',
  title: 'followDeadZone: камера двигается, только когда герой вышел из рамки',
  level: 'M',
  env: 'game',
  starter: `
// Мёртвая зона — прямоугольник zone = { w, h } с центром в камере. Пока герой внутри — камера стоит. Вышел — камера
// двигается НА СТОЛЬКО, чтобы герой оказался ровно на границе рамки (и не больше).
// cam = { x, y }, target = { x, y } — позиции в мире. Возвращает НОВЫЙ объект { x, y }, аргументы не меняет.
// Оси независимы: по x камера может двигаться, а по y стоять.
// Пример: рамка 120 × 80, камера (200, 100), герой (290, 110). Вправо от камеры 90 > 60 (половина ширины) — камера
// едет в x = 290 − 60 = 230. По y: 10 ≤ 40 — стоит.
function followDeadZone(cam, target, zone) {
  return { x: 0, y: 0 };
}
`,
  solution: DEADZONE,
  tests: `
const zone = { w: 120, h: 80 };
const at = (cam, t) => followDeadZone(cam, t, zone);

it('герой внутри рамки — камера не двигается', () => {
  expect(at({ x: 200, y: 100 }, { x: 230, y: 120 })).toEqual({ x: 200, y: 100 });
});
it('герой ровно на границе (260, 100) — камера ещё стоит: граница включена', () => {
  expect(at({ x: 200, y: 100 }, { x: 260, y: 100 })).toEqual({ x: 200, y: 100 });
});
it('вышел вправо: герой (290, 110) → камера x = 230, y стоит', () => {
  expect(at({ x: 200, y: 100 }, { x: 290, y: 110 })).toEqual({ x: 230, y: 100 });
});
it('вышел влево: герой (100, 100) → камера x = 160', () => {
  expect(at({ x: 200, y: 100 }, { x: 100, y: 100 })).toEqual({ x: 160, y: 100 });
});
it('вышел вниз: герой (200, 170) → камера y = 130 (ось y вниз)', () => {
  expect(at({ x: 200, y: 100 }, { x: 200, y: 170 })).toEqual({ x: 200, y: 130 });
});
it('вышел вверх: герой (200, 10) → камера y = 50', () => {
  expect(at({ x: 200, y: 100 }, { x: 200, y: 10 })).toEqual({ x: 200, y: 50 });
});
it('вышел по обеим осям: герой (300, 200) → камера (240, 160)', () => {
  expect(at({ x: 200, y: 100 }, { x: 300, y: 200 })).toEqual({ x: 240, y: 160 });
});
it('после движения герой лежит ровно на границе рамки, а не за ней и не глубоко внутри', () => {
  const c = at({ x: 200, y: 100 }, { x: 290, y: 110 });
  expect(290 - c.x).toBe(60);
});
it('рамка 0 × 0 — камера всегда в герое', () => {
  expect(followDeadZone({ x: 5, y: 5 }, { x: 77, y: -3 }, { w: 0, h: 0 })).toEqual({ x: 77, y: -3 });
});
it('несколько кадров подряд: герой едет вправо по 10 px, камера отстаёт на половину рамки', () => {
  let cam = { x: 0, y: 0 };
  for (let i = 1; i <= 20; i++) cam = at(cam, { x: i * 10, y: 0 });
  expect(cam).toEqual({ x: 140, y: 0 });
});
it('не меняет аргументы, возвращает новый объект', () => {
  const cam = { x: 200, y: 100 }, t = { x: 300, y: 300 };
  const before = JSON.stringify([cam, t, zone]);
  const r = at(cam, t);
  expect(JSON.stringify([cam, t, zone])).toBe(before);
  expect(r).not.toBe(cam);
});
`,
  demo: `${DRAW}${WORLD}${PLAYER}${`
const ZONE = { w: 120, h: 80 };
const cam = { x: 860, y: 270, zoom: 1 };
runGame({
  update(dt) { updatePlayer(player, dt); const c = followDeadZone(cam, player, ZONE); cam.x = c.x; cam.y = c.y; },
  draw() {
    drawWorld(cam, () => drawDot(player, 8, '#f97316'));
    ctx.strokeStyle = 'rgba(250,204,21,0.9)'; ctx.lineWidth = 1; ctx.strokeRect(width / 2 - ZONE.w / 2, height / 2 - ZONE.h / 2, ZONE.w, ZONE.h);
    drawText(['жёлтая рамка — мёртвая зона; внутри неё камера стоит', 'стрелки / WASD — вручную, пробел — автобег'], 10, 16, '#f8fafc');
  },
});
`}`,
  hints: [
    'Считай по каждой оси отдельно. `dx = target.x − cam.x`; половина рамки по x — `zone.w / 2`.',
    'Если `dx > половина` — камера уезжает вправо: `x = target.x − половина` (герой станет ровно на правой границе). Если `dx < −половина` — `x = target.x + половина`. Иначе `x` не меняется.',
    'Для y то же, с `zone.h`. Вернуть нужно `{ x, y }` — новый объект, `cam` не трогать.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем рамка', text: 'Камера, жёстко привязанная к герою, двигает весь мир при каждом шаге — картинка «плывёт», в шутерах и платформерах это утомляет. Рамка вокруг центра даёт герою свободу ходить, пока он в ней: камера стоит, и мир спокоен.' },
      { title: 'Где герой относительно рамки', text: '`dx = target.x − cam.x` — смещение героя от центра. Рамка занимает от `−zone.w / 2` до `+zone.w / 2`. Внутри — ничего не делаем. Пример: рамка 120 × 80, `dx = 90`, половина ширины 60.' },
      { title: 'Минимальный сдвиг камеры', text: 'Если герой за правой границей, камеру сдвигают ровно настолько, чтобы он снова оказался на границе: `cam.x = target.x − 60 = 230`. Не в центр (камера прыгнула бы), а к границе — движение камеры повторяет движение героя, но только «лишнюю» часть.', code: 'if (dx > hw) x = target.x - hw;' },
      { title: 'Оси независимы', text: 'Герой может выйти из рамки только по x. Тогда y камеры стоит. Поэтому каждую ось проверяем отдельно, а не «вышел ли из прямоугольника».' },
      { title: 'Что проверяют тесты', text: 'Внутри (стоит), на границе (стоит), выход в каждую из четырёх сторон, по двум осям сразу, рамка нулевая, десятки кадров подряд (камера отстаёт на половину рамки) и отсутствие мутации.' },
    ],
    mistakes: [
      'Ставить камеру в `target.x` при выходе за рамку: камера «прыгает» к герою, а рамка превращается в порог включения жёсткой привязки.',
      'Двигать камеру в `target.x − dx` вместо `target.x − половина рамки`: камера окажется там же, где и была, — рамка перестаёт работать.',
      'Проверять выход из рамки сразу по обеим осям одним `if`: когда вышел только по x, y тоже сдвинется.',
    ],
  },
});

export const clampCameraTask = exercise({
  id: 'game-camera-clamp',
  title: 'clampCamera: не показывать то, что за краем уровня',
  level: 'M',
  env: 'game',
  starter: `
// Камера cam = { x, y, zoom } (x, y — мировая точка в центре экрана), уровень level = { w, h }, экран view = { w, h }.
// Видимая область в МИРОВЫХ единицах: view.w / zoom × view.h / zoom. Половина: hw = view.w / zoom / 2, hh = view.h / zoom / 2.
// Нужно, чтобы видимая область не вылезала за уровень: x от hw до level.w − hw, y от hh до level.h − hh.
// Если уровень в какой-то оси УЖЕ видимой области (level.w <= 2 · hw) — зажимать нечем, камеру ставят в центр уровня (level.w / 2).
// Возвращает НОВЫЙ { x, y, zoom } (zoom тот же), аргументы не меняет.
// Пример: уровень 960 × 540, экран 480 × 270, zoom 1 → x ∈ [240, 720], y ∈ [135, 405].
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function clampCamera(cam, level, view) {
  return { ...cam };
}
`,
  solution: `const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));${CLAMP_CAM}`,
  tests: `
const level = { w: 960, h: 540 }, view = { w: 480, h: 270 };
const c = (x, y, zoom = 1) => ({ x, y, zoom });

it('камера внутри допустимой области — не меняется', () => {
  expect(clampCamera(c(480, 270), level, view)).toEqual(c(480, 270));
});
it('слева: x = 100 → 240', () => { expect(clampCamera(c(100, 270), level, view).x).toBe(240); });
it('справа: x = 900 → 720', () => { expect(clampCamera(c(900, 270), level, view).x).toBe(720); });
it('сверху: y = 50 → 135', () => { expect(clampCamera(c(480, 50), level, view).y).toBe(135); });
it('снизу: y = 500 → 405', () => { expect(clampCamera(c(480, 500), level, view).y).toBe(405); });
it('угол: камера (0, 0) → (240, 135)', () => {
  expect(clampCamera(c(0, 0), level, view)).toEqual(c(240, 135));
});
it('ровно на границе (240, 135) — остаётся', () => {
  expect(clampCamera(c(240, 135), level, view)).toEqual(c(240, 135));
});
it('zoom 2: видно 240 × 135 мира, значит x ∈ [120, 840], y ∈ [67.5, 472.5]', () => {
  expect(clampCamera(c(50, 10, 2), level, view)).toEqual(c(120, 67.5, 2));
  expect(clampCamera(c(900, 530, 2), level, view)).toEqual(c(840, 472.5, 2));
});
it('zoom 0.5: видно 960 × 540 — ровно уровень: камера всегда в центре (480, 270)', () => {
  expect(clampCamera(c(0, 0, 0.5), level, view)).toEqual(c(480, 270, 0.5));
  expect(clampCamera(c(900, 500, 0.5), level, view)).toEqual(c(480, 270, 0.5));
});
it('zoom 0.25: видно больше уровня — камера по центру, а не зажата «наоборот»', () => {
  expect(clampCamera(c(0, 0, 0.25), level, view)).toEqual(c(480, 270, 0.25));
});
it('уровень уже экрана только по x (300 × 540): x = центр уровня (150), y зажимается как обычно', () => {
  expect(clampCamera(c(400, 50), { w: 300, h: 540 }, view)).toEqual(c(150, 135));
});
it('не меняет аргументы, возвращает новый объект', () => {
  const cam = c(0, 0), before = JSON.stringify([cam, level, view]);
  const r = clampCamera(cam, level, view);
  expect(JSON.stringify([cam, level, view])).toBe(before);
  expect(r).not.toBe(cam);
});
`,
  demo: `${DRAW_NO_CLAMP}${WORLD}${PLAYER}${`
const view = { w: width, h: height };
let zoom = 1;
const cam = { x: 860, y: 270, zoom: 1 };
runGame({
  update(dt) {
    updatePlayer(player, dt);
    zoom = clamp(zoom * Math.pow(2, ((keys.has('KeyE') ? 1 : 0) - (keys.has('KeyQ') ? 1 : 0)) * dt), 0.3, 3);
    const c = clampCamera({ x: player.x, y: player.y, zoom }, LEVEL, view);
    cam.x = c.x; cam.y = c.y; cam.zoom = c.zoom;
  },
  draw() {
    drawWorld(cam, () => drawDot(player, 8, '#f97316'));
    drawText(['камера прилипла к герою и зажата краями уровня, zoom ' + cam.zoom.toFixed(2), 'Q / E — отдалить / приблизить: при zoom < 0.5 уровень меньше экрана — камера по центру'], 10, 16, '#f8fafc');
  },
});
`}`,
  hints: [
    'Половина видимой области в мире: `hw = view.w / cam.zoom / 2`. При zoom 2 экран показывает вдвое меньше мира.',
    'Обычный случай: `x = clamp(cam.x, hw, level.w − hw)`. Но если `level.w <= 2 · hw`, нижняя граница больше верхней, и `clamp` даст ерунду — тогда `x = level.w / 2`.',
    'Ось y — то же с `hh`, `view.h`, `level.h`. Верни `{ x, y, zoom: cam.zoom }`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'У уровня есть края. Если камера прилипла к герою, у стены она покажет пустоту за пределами уровня — «чёрные поля». Камеру зажимают так, чтобы видимая область целиком лежала внутри уровня.' },
      { title: 'Сколько мира видно', text: 'Экран 480 × 270 при zoom 2 показывает 240 × 135 мировых единиц; при zoom 0,5 — 960 × 540. Половины — `hw = 120`, `hh = 67,5`. Камера (центр экрана) должна быть не ближе `hw` к левому краю уровня и не ближе `hw` к правому.' },
      { title: 'Зажим по краям', text: 'Допустимый x — от `hw` до `level.w − hw`; для уровня 960 при zoom 1 это `[240, 720]`. Значение за пределами заменяется на ближайшую границу — это и делает `clamp(v, lo, hi) = max(lo, min(hi, v))`.', code: 'x = clamp(cam.x, hw, level.w - hw)' },
      { title: 'Уровень меньше экрана', text: 'Если видимая область шире уровня (отдалили камеру на zoom 0,25), `level.w − hw` меньше `hw`, и `clamp` вернёт `hw` — камера уедет в сторону. Для такого случая отдельное правило: показываем уровень по центру — `x = level.w / 2`.' },
      { title: 'Проверки', text: 'Каждая из четырёх сторон и угол, граница, zoom 2, zoom 0,5 (область равна уровню) и 0,25 (область больше), узкий по одной оси уровень, неизменность аргументов.' },
    ],
    mistakes: [
      'Не учесть `zoom`: при zoom 2 камера считает, что видно 480 × 270, и подпускает к краю слишком близко.',
      'Не обработать «уровень меньше экрана»: `clamp(x, hw, level.w − hw)` при `hw > level.w − hw` возвращает `hw`, и уровень уезжает к краю экрана.',
      'Зажать только `x` и забыть `y` (или наоборот).',
    ],
  },
});

export const dampTask = exercise({
  id: 'game-camera-damp',
  title: 'damp: плавное догонялка, не зависящее от частоты кадров',
  level: 'S',
  env: 'game',
  starter: `
// Плавно приблизить a к b за кадр длительностью dt секунд. lambda — «скорость сближения» в 1/секунду: за каждые 1 / lambda
// секунд расстояние до цели сжимается в e ≈ 2,718 раза. Формула: new = b + (a − b) · e^(−lambda · dt),
// где e^x — Math.exp(x). То же самое: lerp(a, b, 1 − e^(−lambda · dt)).
// Главное свойство: два кадра по dt/2 дают то же, что один кадр dt — результат не зависит от частоты кадров.
// dampVec(cam, target, lambda, dt) — то же по x и y для камеры { x, y, ... }: вернуть НОВЫЙ объект, остальные поля (zoom)
// сохранить. Аргументы не менять.
function damp(a, b, lambda, dt) {
  return a;
}
function dampVec(cam, target, lambda, dt) {
  return { ...cam };
}
`,
  solution: DAMP,
  tests: `
it('damp(0, 100, 10, 0.1) = 63.2121 (расстояние сжалось в e раз: остаётся 36.79 из 100)', () => {
  expect(damp(0, 100, 10, 0.1)).toBeCloseTo(63.2121, 3);
});
it('dt = 0 — ничего не меняется', () => { expect(damp(7, 100, 6, 0)).toBe(7); });
it('lambda = 0 — камера не двигается', () => { expect(damp(7, 100, 0, 1)).toBe(7); });
it('a уже равно b — остаётся там', () => { expect(damp(42, 42, 6, 0.016)).toBe(42); });
it('движется и вниз: damp(100, 0, 6, 1) = 100 · e^−6 = 0.2479', () => {
  expect(damp(100, 0, 6, 1)).toBeCloseTo(0.2479, 3);
});
it('не перелетает цель, даже при огромном dt (100 с): результат между a и b', () => {
  const r = damp(0, 100, 6, 100);
  expect(r).toBeGreaterThan(99.999); expect(r).toBeLessThanOrEqual(100);
});
it('два кадра по 1/60 = один кадр 1/30 (независимость от частоты кадров)', () => {
  let x = 0; x = damp(x, 100, 6, 1 / 60); x = damp(x, 100, 6, 1 / 60);
  expect(x).toBeCloseTo(damp(0, 100, 6, 1 / 30), 9);
});
it('секунда игры: 60 кадров по 1/60, 144 кадра по 1/144 и один кадр в 1 с — одно и то же (99.752)', () => {
  const run = (n) => { let x = 0; for (let i = 0; i < n; i++) x = damp(x, 100, 6, 1 / n); return x; };
  expect(run(60)).toBeCloseTo(99.7521, 3);
  expect(run(144)).toBeCloseTo(99.7521, 3);
  expect(run(1)).toBeCloseTo(99.7521, 3);
});
it('отрицательные числа и разные знаки: damp(50, −50, 10, 0.1) = −13.2', () => {
  expect(damp(50, -50, 10, 0.1)).toBeCloseTo(-13.212, 2);
});
it('dampVec: x и y независимо, остальные поля сохраняются', () => {
  const r = dampVec({ x: 0, y: 100, zoom: 2 }, { x: 100, y: 0 }, 10, 0.1);
  expect(r.x).toBeCloseTo(63.2121, 3);
  expect(r.y).toBeCloseTo(36.7879, 3);
  expect(r.zoom).toBe(2);
});
it('dampVec не меняет аргументы и возвращает новый объект', () => {
  const cam = { x: 1, y: 2, zoom: 1 }, t = { x: 9, y: 9 };
  const before = JSON.stringify([cam, t]);
  const r = dampVec(cam, t, 5, 0.05);
  expect(JSON.stringify([cam, t])).toBe(before);
  expect(r).not.toBe(cam);
});
`,
  demo: `${DRAW}${WORLD}${PLAYER}${`
let cam = { x: 860, y: 270, zoom: 1 };
runGame({
  update(dt) { updatePlayer(player, dt); cam = dampVec(cam, player, 6, dt); },
  draw() {
    drawWorld(cam, () => drawDot(player, 8, '#f97316'));
    drawText(['камера догоняет героя через dampVec(cam, герой, 6, dt)', 'смени «экран» на 15 к/с — отставание то же'], 10, 16, '#f8fafc');
  },
});
`}`,
  hints: [
    '`Math.exp(x)` — это e в степени x. Для `damp`: `b + (a − b) · Math.exp(−lambda · dt)`. Расстояние `(a − b)` умножается на долю, которая остаётся.',
    'Проверка на числах: `lambda = 10`, `dt = 0.1` → `Math.exp(−1) = 0.3679`, остаётся 36,79 % расстояния, от `a = 0` до `b = 100` дошли до `63,21`.',
    '`dampVec`: `{ ...cam, x: damp(cam.x, target.x, lambda, dt), y: damp(cam.y, target.y, lambda, dt) }`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что не так с `a += (b − a) · 0.1`', text: 'Каждый кадр камера проходит десятую часть расстояния. Кадров в секунду на мониторе 144 Гц — в 2,4 раза больше, чем на 60: камера «сойдётся» за ту же долю секунды в 2,4 раза быстрее. Нужна формула, где доля зависит от `dt`.' },
      { title: 'Хотим: «за секунду теряем одну и ту же долю»', text: 'За время `t` расстояние до цели должно умножаться на `e^(−lambda · t)` — независимо от того, на сколько кадров мы это время разрезали. Один кадр длиной `dt` умножает расстояние на `e^(−lambda · dt)`. Два кадра по `dt/2`: `e^(−lambda·dt/2) · e^(−lambda·dt/2) = e^(−lambda·dt)` — то же самое.' },
      { title: 'Формула на числах', text: '`lambda = 6`: за кадр 1/60 остаётся `e^(−0,1) = 0,9048` расстояния → от 0 до 100 доехали до 9,52. Второй кадр: остаток 90,48 · 0,9048 = 81,87 → 18,13. Один кадр 1/30: `e^(−0,2) = 0,8187` → 18,13. Те же 18,13.', code: 'return b + (a - b) * Math.exp(-lambda * dt);' },
      { title: 'Почему не перелетает', text: '`e^(−x)` при любом `x ≥ 0` лежит между 0 и 1, значит остаток всегда между «ничего не сдвинулось» и «пришли». Даже если `dt` огромный (вкладка зависла), камера просто окажется в цели.' },
      { title: 'dampVec и что проверяют тесты', text: '`dampVec` — та же `damp` по каждой оси, с копированием остальных полей камеры. Тесты сверяют числа (63,21; 36,79; 99,752), независимость от разбиения секунды на кадры, нулевые `dt` и `lambda`, огромный `dt`, знаки.' },
    ],
    mistakes: [
      'Оставить `lerp(a, b, lambda · dt)`: при `lambda · dt > 1` (зависшая вкладка: dt = 0,5, lambda = 6 → 3) камера перелетает цель и улетает в бесконечность.',
      'Перепутать, что растёт: `Math.exp(lambda · dt)` без минуса даёт больше 1 — камера убегает от цели.',
      'Менять `cam` на месте в `dampVec`: ломается история камеры (интерполяция, повторы кадров) — возвращай новый объект.',
    ],
  },
});

export const shakeTask = exercise({
  id: 'game-camera-shake',
  title: 'Тряска экрана: trauma, затухание и смещение по шуму',
  level: 'S',
  env: 'game',
  starter: `
${SHAKE_HELPERS}
// Модель «травмы» (trauma — «потрясение», число от 0 до 1):
//   addTrauma(trauma, amount)      — удар добавляет амплитуды, но не больше 1.
//   decayTrauma(trauma, dt, rate)  — со временем трясёт меньше: trauma − rate · dt, но не меньше 0 (rate — на секунду).
//   shakeOffset(trauma, time, maxOffset, maxAngle) — смещение камеры в этот момент: { x, y, angle }.
//     Сила тряски — trauma в КВАДРАТЕ: amount = trauma · trauma (слабые удары почти не видны, сильные — сразу заметны).
//     x = maxOffset · amount · noise1(time · SHAKE_FREQ, 1)
//     y = maxOffset · amount · noise1(time · SHAKE_FREQ, 2)
//     angle = maxAngle · amount · noise1(time · SHAKE_FREQ, 3)
//   (noise1 и SHAKE_FREQ уже даны выше: плавный шум от −1 до 1 и частота. Math.random не использовать — почему, в уроке.)
function addTrauma(trauma, amount) {
  return trauma;
}
function decayTrauma(trauma, dt, rate) {
  return trauma;
}
function shakeOffset(trauma, time, maxOffset, maxAngle) {
  return { x: 0, y: 0, angle: 0 };
}
`,
  solution: `${SHAKE_HELPERS}${SHAKE}`,
  tests: `
const near = (a, b) => expect(a).toBeCloseTo(b, 9);

it('addTrauma: 0.3 + 0.4 = 0.7', () => { near(addTrauma(0.3, 0.4), 0.7); });
it('addTrauma не превышает 1: 0.8 + 0.5 → 1', () => { expect(addTrauma(0.8, 0.5)).toBe(1); });
it('decayTrauma: 0.6 за 0.3 с при rate 1 → 0.3', () => { near(decayTrauma(0.6, 0.3, 1), 0.3); });
it('decayTrauma не уходит ниже 0', () => { expect(decayTrauma(0.2, 1, 1)).toBe(0); });
it('decayTrauma с rate 0 ничего не меняет', () => { expect(decayTrauma(0.5, 10, 0)).toBe(0.5); });

it('trauma 0 — тряски нет', () => {
  const r = shakeOffset(0, 1.234, 24, 0.05);
  near(r.x, 0); near(r.y, 0); near(r.angle, 0);
});
it('trauma 1: x = maxOffset · noise1(time · SHAKE_FREQ, 1) (и y, angle — с другими зёрнами 2 и 3)', () => {
  const t = 0.37, r = shakeOffset(1, t, 24, 0.05);
  near(r.x, 24 * noise1(t * SHAKE_FREQ, 1));
  near(r.y, 24 * noise1(t * SHAKE_FREQ, 2));
  near(r.angle, 0.05 * noise1(t * SHAKE_FREQ, 3));
});
it('сила — trauma²: при 0.5 смещение ровно в 4 раза меньше, чем при 1 (а не в 2)', () => {
  const t = 0.37, a = shakeOffset(1, t, 24, 0.05), b = shakeOffset(0.5, t, 24, 0.05);
  near(b.x, a.x / 4); near(b.y, a.y / 4); near(b.angle, a.angle / 4);
});
it('x, y и angle — разные шумы (зёрна разные), а не одно число трижды', () => {
  const r = shakeOffset(1, 0.37, 24, 24);
  expect(Math.abs(r.x - r.y)).toBeGreaterThan(1e-3);
  expect(Math.abs(r.x - r.angle)).toBeGreaterThan(1e-3);
});
it('смещение не больше maxOffset, угол не больше maxAngle (проверка на 500 моментах)', () => {
  for (let i = 0; i < 500; i++) {
    const r = shakeOffset(1, i * 0.013, 24, 0.05);
    expect(Math.abs(r.x)).toBeLessThanOrEqual(24);
    expect(Math.abs(r.y)).toBeLessThanOrEqual(24);
    expect(Math.abs(r.angle)).toBeLessThanOrEqual(0.05);
  }
});
it('детерминировано: одинаковые аргументы — одинаковый результат (так повтор записи кадров даёт ту же тряску)', () => {
  expect(shakeOffset(0.8, 2.5, 24, 0.05)).toEqual(shakeOffset(0.8, 2.5, 24, 0.05));
});
it('плавно: за 1/240 с смещение при trauma 1 меняется меньше, чем на 5 px (random бы прыгал на десятки)', () => {
  let prev = shakeOffset(1, 0, 24, 0.05).x, worst = 0;
  for (let i = 1; i <= 480; i++) {
    const cur = shakeOffset(1, i / 240, 24, 0.05).x;
    worst = Math.max(worst, Math.abs(cur - prev)); prev = cur;
  }
  expect(worst).toBeLessThan(5);
});
`,
  demo: `${DRAW}${WORLD}${SHAKE_SCENE}`,
  hints: [
    '`addTrauma`: `Math.min(1, trauma + amount)`; `decayTrauma`: `Math.max(0, trauma − rate · dt)`.',
    '`shakeOffset`: начни с `const amount = trauma * trauma;` и `const t = time * SHAKE_FREQ;`.',
    'Три смещения похожи друг на друга, различается только последний аргумент `noise1`: зерно 1, 2, 3 — у каждой оси своя «случайность».',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея: травма, а не «подёргать»', text: 'Если при каждом ударе просто дёргать камеру `random`-ом на 10 px, десять ударов подряд не складываются, а тряска либо всегда одинаковая, либо не затухает. Вместо этого копят **травму** — число от 0 до 1. Каждый удар её добавляет, время убавляет, а трясёт тем сильнее, чем больше травма.' },
      { title: 'Почему в квадрате', text: 'Травма 0,5 — не половина тряски, а четверть: `0,5² = 0,25`. Травма 0,2 даёт 0,04 — едва заметно. Травма 1 — максимум. Так слабые удары (подобрал монету) почти не трясут, много слабых вместе — сильно, а сильный удар сразу бьёт по глазам. Линейная тряска слабые удары слишком раздувает.' },
      { title: 'Шум вместо random', text: '`Math.random()` в каждом кадре выдаёт независимое число: на 144 Гц это быстрое мелькание, на 30 — редкие рывки. `noise1(time · SHAKE_FREQ, seed)` зависит от **времени**, а не от кадров, и плавно переходит от значения к значению: 15 «изломов» в секунду на любой частоте.' },
      { title: 'Три независимых оси', text: 'Зёрна 1, 2, 3 дают разные шумы для x, y и угла. Если взять одно зерно, камера будет качаться по диагонали, как маятник. Угол — небольшой (0,05 рад ≈ 3°).' },
      { title: 'Что проверяют тесты', text: 'Сложение и затухание с границами, нулевая травма, формула с точными значениями шума, «в 4 раза меньше при 0,5», границы смещения, детерминизм и плавность (за 1/240 с шаг меньше 5 px).' },
    ],
    mistakes: [
      'Умножить на `trauma`, а не на `trauma²`: слабые удары трясут слишком заметно, разница между 0,3 и 0,6 слишком мала.',
      'Прибавлять смещение к самой `cam.x` каждый кадр: камера «дрейфует» и не возвращается. Смещение хранят отдельно и прибавляют только при рисовании.',
      'Использовать `Math.random()`: тряска зависит от частоты кадров, не воспроизводится при записи и перемотке (replay), и «звенит» на 144 Гц.',
    ],
  },
});

export const zoomAtTask = exercise({
  id: 'game-camera-zoom-at',
  title: 'zoomAt: зум к точке под курсором',
  level: 'S',
  env: 'game',
  starter: `
// zoomAt(cam, view, sx, sy, factor, minZoom = 0.25, maxZoom = 4) — приблизить (factor > 1) или отдалить (factor < 1) так,
// чтобы мировая точка ПОД ПИКСЕЛЕМ экрана (sx, sy) осталась под ним же. Возвращает НОВЫЙ { x, y, zoom }, аргументы не меняет.
//   1) новый zoom = cam.zoom · factor, но не меньше minZoom и не больше maxZoom;
//   2) мировая точка под курсором ДО зума: wx = (sx − view.w / 2) / cam.zoom + cam.x   (так же wy);
//   3) после зума она должна лежать на том же расстоянии от центра экрана: sx − view.w / 2 = (wx − x') · zoom'.
//      Значит новая камера: x' = wx − (sx − view.w / 2) / zoom'   (так же y').
// Пример: камера (100, 100), zoom 1, экран 480 × 270, курсор (360, 135), factor 2: wx = 220, zoom' = 2, x' = 220 − 120 / 2 = 160.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function zoomAt(cam, view, sx, sy, factor, minZoom = 0.25, maxZoom = 4) {
  return { ...cam };
}
`,
  solution: `const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));${ZOOM_AT}`,
  tests: `
const view = { w: 480, h: 270 };
const toWorld = (c, sx, sy) => ({ x: (sx - view.w / 2) / c.zoom + c.x, y: (sy - view.h / 2) / c.zoom + c.y });

it('пример из условия: камера (100, 100), курсор (360, 135), factor 2 → (160, 100), zoom 2', () => {
  const r = zoomAt({ x: 100, y: 100, zoom: 1 }, view, 360, 135, 2);
  expect(r.x).toBeCloseTo(160, 9); expect(r.y).toBeCloseTo(100, 9); expect(r.zoom).toBe(2);
});
it('точка под курсором не сдвигается: до и после зума под пикселем одна мировая точка', () => {
  for (const [cx, cy, z, sx, sy, f] of [[100, 100, 1, 360, 135, 2], [300, 50, 2, 10, 260, 0.5], [0, 0, 0.5, 240, 135, 3], [500, 400, 1.5, 479, 1, 1.1]]) {
    const c = { x: cx, y: cy, zoom: z }, r = zoomAt(c, view, sx, sy, f);
    const a = toWorld(c, sx, sy), b = toWorld(r, sx, sy);
    expect(b.x).toBeCloseTo(a.x, 9); expect(b.y).toBeCloseTo(a.y, 9);
  }
});
it('курсор в центре экрана: позиция камеры не меняется, только zoom', () => {
  const r = zoomAt({ x: 77, y: 33, zoom: 1 }, view, 240, 135, 2);
  expect(r.x).toBeCloseTo(77, 9); expect(r.y).toBeCloseTo(33, 9); expect(r.zoom).toBe(2);
});
it('отдаление: камера (100, 100), курсор (360, 135), factor 0.5 → x = −20', () => {
  const r = zoomAt({ x: 100, y: 100, zoom: 1 }, view, 360, 135, 0.5);
  expect(r.x).toBeCloseTo(-20, 9); expect(r.zoom).toBe(0.5);
});
it('maxZoom: zoom 3, factor 2 → 4 (а не 6), и точка под курсором всё равно на месте', () => {
  const c = { x: 100, y: 100, zoom: 3 }, r = zoomAt(c, view, 400, 50, 2);
  expect(r.zoom).toBe(4);
  const a = toWorld(c, 400, 50), b = toWorld(r, 400, 50);
  expect(b.x).toBeCloseTo(a.x, 9); expect(b.y).toBeCloseTo(a.y, 9);
});
it('minZoom: zoom 0.3, factor 0.5 → 0.25', () => {
  expect(zoomAt({ x: 0, y: 0, zoom: 0.3 }, view, 100, 100, 0.5).zoom).toBe(0.25);
});
it('уже на максимуме и factor 2 — камера не двигается вообще', () => {
  const r = zoomAt({ x: 10, y: 20, zoom: 4 }, view, 400, 50, 2);
  expect(r.x).toBeCloseTo(10, 9); expect(r.y).toBeCloseTo(20, 9); expect(r.zoom).toBe(4);
});
it('свои границы: minZoom 1, maxZoom 2', () => {
  expect(zoomAt({ x: 0, y: 0, zoom: 1.5 }, view, 0, 0, 10, 1, 2).zoom).toBe(2);
  expect(zoomAt({ x: 0, y: 0, zoom: 1.5 }, view, 0, 0, 0.01, 1, 2).zoom).toBe(1);
});
it('зум туда и обратно (×2, потом ×0.5) возвращает исходную камеру', () => {
  const c = { x: 123, y: 45, zoom: 1.3 };
  const r = zoomAt(zoomAt(c, view, 70, 200, 2), view, 70, 200, 0.5);
  expect(r.x).toBeCloseTo(123, 9); expect(r.y).toBeCloseTo(45, 9); expect(r.zoom).toBeCloseTo(1.3, 9);
});
it('не меняет аргументы, возвращает новый объект', () => {
  const c = { x: 1, y: 2, zoom: 1 }, before = JSON.stringify([c, view]);
  const r = zoomAt(c, view, 5, 5, 2);
  expect(JSON.stringify([c, view])).toBe(before);
  expect(r).not.toBe(c);
});
`,
  demo: `${DRAW_NO_CLAMP}${WORLD}${ZOOM_SCENE}`,
  hints: [
    'Сначала посчитай новый `zoom` с ограничением `clamp(cam.zoom * factor, minZoom, maxZoom)`. Реальное отношение зумов — это `zoom / cam.zoom`, а не `factor` (на границах они расходятся).',
    'Мировая точка под курсором до зума — как в `screenToWorld`: `wx = (sx − view.w / 2) / cam.zoom + cam.x`.',
    'Новая камера — формула `screenToWorld`, решённая относительно `cam.x`: `x = wx − (sx − view.w / 2) / zoom`. Для y то же.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему не просто zoom *= factor', text: 'Зум в игре — всегда вокруг центра экрана (`cam.x, cam.y` — центр). Если приближать карту у курсора, нужная точка под мышью «убегает» к краю: зум вокруг центра раздвигает всё от центра, а курсор стоит не в центре.' },
      { title: 'Что должно сохраниться', text: 'Мировая точка W под курсором до зума и после должна быть под тем же пикселем. Это условие и определяет новый центр камеры.' },
      { title: 'Шаг 1: где W сейчас', text: 'Камера `(100, 100)`, zoom 1, курсор `(360, 135)`, центр экрана `(240, 135)`: `wx = (360 − 240) / 1 + 100 = 220`, `wy = 100`.', code: 'const wx = (sx - view.w / 2) / cam.zoom + cam.x;' },
      { title: 'Шаг 2: где должна стоять камера после зума', text: 'Хотим `(sx − 240) = (wx − x\') · zoom\'`. Для zoom\' = 2: `120 = (220 − x\') · 2 → 220 − x\' = 60 → x\' = 160`. Общая формула: `x\' = wx − (sx − view.w / 2) / zoom\'`. Проверка: `(220 − 160) · 2 + 240 = 360` — точка снова под курсором.', code: 'x: wx - (sx - view.w / 2) / zoom' },
      { title: 'Границы зума', text: 'Новый zoom ограничен `[minZoom, maxZoom]`. Формула выше использует уже ограниченный `zoom` — тогда на максимуме и `factor 2` камера не сдвинется, а точка под курсором остаётся на месте.' },
    ],
    mistakes: [
      'Вычислять `wx` по уже новому `zoom` — точка под курсором считается «после», и получается, что она уже на месте: камера не двигается.',
      'Забыть `clamp` на зум: колесо мыши доводит zoom до 0 или 1000, и мир превращается в точку или в пиксель.',
      'Зум «в числах» добавлять, а не умножать: от 1 к 2 и от 2 к 3 — разные по ощущениям шаги. Умножение (×1,1) даёт одинаковую «скорость» на любом масштабе.',
    ],
  },
});

export const lerpBugTask = exercise({
  id: 'game-camera-lerp-bug',
  title: '🐞 Камера «тормозит» на слабых компьютерах',
  level: 'M',
  kind: 'bug',
  env: 'game',
  starter: `
// Баг: на мониторе 144 Гц камера почти приклеена к герою, а на 30 к/с заметно отстаёт — игра «чувствуется» по-разному.
// stepCamera вызывается каждый кадр, dt — длительность кадра в секундах. Камера должна догонять героя так, чтобы за любое
// время (например, за секунду) расстояние сжималось одинаково при любой частоте кадров: за секунду должно остаться
// e^(−FOLLOW) = e^−6 ≈ 0,25 % расстояния. Исправь stepCamera. (Меняет cam на месте, как раньше.)
const FOLLOW = 6;   // λ, 1/секунду
function stepCamera(cam, target, dt) {
  const k = 0.1;
  cam.x += (target.x - cam.x) * k;
  cam.y += (target.y - cam.y) * k;
}
`,
  solution: `
const FOLLOW = 6;   // λ, 1/секунду
function stepCamera(cam, target, dt) {
  const k = 1 - Math.exp(-FOLLOW * dt);
  cam.x += (target.x - cam.x) * k;
  cam.y += (target.y - cam.y) * k;
}
`,
  tests: `
const run = (fps, seconds = 1) => {
  const cam = { x: 0, y: 0 };
  for (let i = 0; i < Math.round(fps * seconds); i++) stepCamera(cam, { x: 100, y: 50 }, 1 / fps);
  return cam;
};
const expected = 1 - Math.exp(-6);

it('за секунду камера проходит 99.752 % пути на 60 к/с', () => {
  const c = run(60);
  expect(c.x / 100).toBeCloseTo(expected, 6); expect(c.y / 50).toBeCloseTo(expected, 6);
});
it('и на 30, и на 15, и на 144 к/с — столько же', () => {
  for (const fps of [15, 30, 144, 240]) expect(run(fps).x / 100).toBeCloseTo(expected, 6);
});
it('за 0.25 секунды — одинаково при 20 и 80 к/с (1 − e^−1.5 = 77.7 %)', () => {
  expect(run(20, 0.25).x / 100).toBeCloseTo(1 - Math.exp(-1.5), 6);
  expect(run(80, 0.25).x / 100).toBeCloseTo(1 - Math.exp(-1.5), 6);
});
it('dt = 0 — камера стоит', () => {
  const cam = { x: 3, y: 4 }; stepCamera(cam, { x: 100, y: 100 }, 0);
  expect(cam).toEqual({ x: 3, y: 4 });
});
it('зависшая вкладка (dt = 2 с): не перелетает цель', () => {
  const cam = { x: 0, y: 0 }; stepCamera(cam, { x: 100, y: 50 }, 2);
  expect(cam.x).toBeLessThanOrEqual(100); expect(cam.x).toBeGreaterThan(99.99);
});
it('камера, уже стоящая в цели, не двигается', () => {
  const cam = { x: 7, y: 7 }; stepCamera(cam, { x: 7, y: 7 }, 0.016);
  expect(cam).toEqual({ x: 7, y: 7 });
});
`,
  demo: `${DRAW}${WORLD}${PLAYER}${CLAMP_CAM}${BUG_SCENE}`,
  hints: [
    'Фиксированное `k = 0.1` — доля расстояния «за кадр»: на 144 Гц таких кадров в секунду больше, поэтому догоняет быстрее. Доля должна зависеть от `dt`.',
    'Правильная доля за кадр: `k = 1 − Math.exp(−FOLLOW · dt)`. При dt = 1/60 это 0,0952, при 1/30 — 0,1813.',
    'Остальной код (`cam.x += (target.x − cam.x) · k`) остаётся — меняется только то, как считается `k`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Где граница бага', text: 'Тест на 15, 30, 60, 144 и 240 к/с сравнивает, сколько камера прошла за секунду. С `k = 0.1` оставшийся хвост — `0.9^N`, где `N` — число кадров: 60 кадров дают 0,18 %, 30 кадров — 4,2 %, 15 — 20,6 %.' },
      { title: 'Что должно быть вместо', text: 'За секунду нужно оставить `e^−6 = 0,25 %` на любой частоте. Один кадр длиной `dt` должен оставлять `e^(−6·dt)` расстояния; тогда `N` кадров, дающие в сумме 1 секунду, оставят `e^(−6·dt·N) = e^−6`.' },
      { title: 'Правка в одну строку', text: '`k` — это доля пройденного расстояния. Если остаётся `e^(−λ·dt)`, то проходим `1 − e^(−λ·dt)`.', code: 'const k = 1 - Math.exp(-FOLLOW * dt);' },
      { title: 'Что ещё чинится бесплатно', text: 'Зависшая вкладка: `dt = 2` → `k = 1 − e^−12 ≈ 1`, камера оказывается в цели, а не улетает (как улетела бы `k = λ · dt = 12`).' },
    ],
    mistakes: [
      'Заменить `0.1` на `FOLLOW * dt` — для 60 к/с это 0,1 (похоже на правду), но для dt = 0,5 даёт `k = 3` и камера перелетает цель в три раза.',
      'Умножать `dt` на 60 («нормировать на 60 к/с»): `k = 0.1 · dt · 60` — то же `FOLLOW · dt`, та же ошибка при больших `dt`.',
      'Чинить частоту кадров, а не формулу: ограничивать FPS до 60 бесполезно, потому что на слабом компьютере кадров всё равно меньше.',
    ],
  },
});

// ---------- Предсказание и квизы ----------

export const dampPredict = predict({
  id: 'game-camera-damp-predict',
  level: 'M',
  code: `
const damp = (a, b, lambda, dt) => b + (a - b) * Math.exp(-lambda * dt);

let x = 0;
for (let i = 0; i < 3; i++) {
  x = damp(x, 100, 6, 1 / 60);
  console.log(x.toFixed(2));
}
console.log(damp(0, 100, 6, 1 / 30).toFixed(2));
console.log(damp(0, 100, 6, 1 / 20).toFixed(2));
`,
  expected: ['9.52', '18.13', '25.92', '18.13', '25.92'],
});

export const lerpFpsQuiz = quiz({
  id: 'game-camera-lerp-fps-quiz',
  level: 'M',
  question: 'В игре на 60 к/с камера делает `cam.x += (target.x − cam.x) · 0.1` каждый кадр и выглядит отлично. Что будет на мониторе 144 Гц?',
  options: [
    { text: 'Камера будет догонять героя заметно быстрее: в секунду кадров в 2,4 раза больше, и «десятая часть» выбирается чаще', correct: true, explain: 'Остаток после секунды: 0,9⁶⁰ ≈ 0,18 % при 60 кадрах, 0,9¹⁴⁴ ≈ 0,000026 % при 144. Игра на разных мониторах «чувствуется» по-разному; чинится долей `1 − e^(−λ·dt)`.' },
    { text: 'Ничего: `0.1` — безразмерная доля, она не зависит от частоты', explain: 'Это доля «за кадр», а число кадров в секунду разное. Доля в секунду получается как 0,9 в степени числа кадров.' },
    { text: 'Камера будет двигаться медленнее, потому что dt меньше', explain: 'В этой формуле `dt` не участвует, поэтому и меньше он не влияет. Именно в этом баг: время кадра никак не учитывается.' },
    { text: 'Камера перелетит цель', explain: 'Нет: `0.1` меньше 1, перелёта не бывает. Перелёт возможен у формулы `lerp(a, b, λ · dt)` при большом `dt`.' },
  ],
});

export const zoomPointQuiz = quiz({
  id: 'game-camera-zoom-quiz',
  level: 'M',
  question: 'Игрок крутит колесо мыши над картой, и она приближается. Что нужно сделать, чтобы точка под курсором осталась под курсором?',
  options: [
    { text: 'Пересчитать центр камеры после изменения zoom: `x\' = wx − (sx − w/2) / zoom\'`, где wx — мировая точка под курсором до зума', correct: true, explain: 'Условие «точка под тем же пикселем» даёт ровно эту формулу; увеличение растёт от центра экрана, поэтому камера смещается к курсору.' },
    { text: 'Умножить zoom на factor — этого достаточно', explain: 'Тогда мир раздвигается от центра экрана; курсор стоит не в центре, и точка под ним убегает.' },
    { text: 'Сдвинуть камеру на положение курсора в экранных пикселях', explain: 'Пиксели экрана и единицы мира — разные единицы (при zoom ≠ 1). Сначала курсор нужно перевести в мир, потом уже двигать.' },
    { text: 'Зум должен всегда идти к центру карты, это стандарт', explain: 'К центру зумят только в играх без указателя. В картах, редакторах и стратегиях принято — к курсору.' },
  ],
});

export const interpJitterQuiz = quiz({
  id: 'game-camera-interp-quiz',
  level: 'S',
  question: 'Игровой цикл обновляется 60 раз в секунду, а рисует героя с интерполяцией (alpha) на 144 Гц. Камера привязана к герою, и герой на экране дрожит на несколько пикселей. Что исправить?',
  options: [
    { text: 'Считать камеру по той же интерполированной позиции героя, что и рисование (или интерполировать и камеру тоже)', correct: true, explain: 'Герой нарисован между двумя update, а камера стоит на позиции последнего update — их разность скачет от 0 до шага героя каждые 1/60 с. Единая позиция для обоих убирает разность.' },
    { text: 'Отключить интерполяцию героя', explain: 'Дрожь исчезнет, но движение станет «ступенчатым» на 144 Гц — вместо плавных кадров 60 раз в секунду.' },
    { text: 'Увеличить `dt` камеры', explain: '`dt` ни при чём: рассинхронизация позиций героя и камеры не зависит от её скорости.' },
    { text: 'Округлить позицию камеры до целых', explain: 'Округление уберёт мерцание субпикселей, но не разницу в позициях героя и камеры.' },
  ],
});
