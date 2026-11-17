import { exercise, playground, predict, quiz } from '../../src/data/types';

// В среде `game` (воркер, happy-dom) нет ни `fetch` к файлам, ни `Image`, ни IndexedDB, а `localStorage` в воркере недоступен.
// Поэтому и песочницы, и задачи урока — МОДЕЛИ: загрузчик над «поддельными» промисами (их завершает счётчик времени), атлас —
// чистые функции над числами, сохранение — функции над строками и объектом-«хранилищем» с теми же методами, что у localStorage.
// Настоящий код (`new Image()`, `createImageBitmap`, `localStorage.setItem`) в уроке — блоки без запуска.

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

const ATLAS_FN = `
function gridFrame(index, sheet) {
  const { cols, fw, fh, margin = 0, spacing = 0 } = sheet;
  if (!Number.isInteger(index) || index < 0) throw new Error('Нет кадра: ' + index);
  return {
    x: margin + (index % cols) * (fw + spacing),
    y: margin + Math.floor(index / cols) * (fh + spacing),
    w: fw,
    h: fh,
  };
}
function clipFrame(clip, time) {
  if (clip.frames.length === 0) throw new Error('Пустая анимация');
  const n = Math.max(0, Math.floor(time * clip.fps));
  const i = clip.loop ? n % clip.frames.length : Math.min(n, clip.frames.length - 1);
  return clip.frames[i];
}
function frameUV(rect, texW, texH, inset = 0) {
  return {
    u0: (rect.x + inset) / texW,
    v0: (rect.y + inset) / texH,
    u1: (rect.x + rect.w - inset) / texW,
    v1: (rect.y + rect.h - inset) / texH,
  };
}
`;

const LOADER_FN = `
function createLoader(items, load, opts = {}) {
  const concurrency = Math.max(1, opts.concurrency ?? 3);
  const weightOf = (it) => it.weight ?? 1;
  const totalWeight = items.reduce((s, it) => s + weightOf(it), 0);
  let done = 0, loadedWeight = 0, promise = null;
  const results = {};
  function progress() {
    return { done, total: items.length, loadedWeight, totalWeight, fraction: totalWeight === 0 ? 1 : loadedWeight / totalWeight };
  }
  function start() {
    if (promise) return promise;
    promise = new Promise((resolve, reject) => {
      if (items.length === 0) { resolve(results); return; }
      let next = 0, running = 0, failed = false;
      function pump() {
        while (!failed && running < concurrency && next < items.length) {
          const item = items[next++];
          running++;
          let p;
          try { p = Promise.resolve(load(item)); } catch (e) { p = Promise.reject(e); }
          p.then(
            (value) => {
              results[item.key] = value;
              done++; loadedWeight += weightOf(item); running--;
              if (done === items.length) resolve(results); else pump();
            },
            () => {
              if (!failed) { failed = true; reject(new Error('Не загрузилось: ' + item.key)); }
            },
          );
        }
      }
      pump();
    });
    return promise;
  }
  return { start, progress };
}
`;

const PLAYER_CLASS = `
class Player {
  constructor(name) {
    this.name = name;
    this.hp = 100;
    this.pos = { x: 0, y: 0 };
    this.inventory = new Set();
  }
  heal(n) { this.hp = Math.min(100, this.hp + n); }
  pick(id) { this.inventory.add(id); }
  has(id) { return this.inventory.has(id); }
}
`;

const CLASS_FIXED = `
function save(player) {
  return JSON.stringify({
    name: player.name,
    hp: player.hp,
    pos: { x: player.pos.x, y: player.pos.y },
    inventory: [...player.inventory],
  });
}
function load(text) {
  const d = JSON.parse(text);
  const p = new Player(String(d.name ?? 'Безымянный'));
  if (Number.isFinite(d.hp)) p.hp = d.hp;
  if (d.pos && Number.isFinite(d.pos.x) && Number.isFinite(d.pos.y)) p.pos = { x: d.pos.x, y: d.pos.y };
  if (Array.isArray(d.inventory)) for (const id of d.inventory) p.pick(id);
  return p;
}
`;

const MIGRATE_FN = `
function migrate(save, migrations, current) {
  if (!save || !Number.isInteger(save.version) || save.version < 1) throw new Error('Нет версии сохранения');
  if (save.version > current) throw new Error('Сохранение из будущей версии: ' + save.version);
  let data = JSON.parse(JSON.stringify(save.data));
  for (let v = save.version; v < current; v++) {
    const step = migrations[v];
    if (typeof step !== 'function') throw new Error('Нет миграции с версии ' + v);
    data = step(data);
  }
  return { version: current, data };
}
`;

const PACK_FN = `
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
function packSave(obj) {
  const json = JSON.stringify(obj);
  return fnv1a(json) + '.' + json;
}
function unpackSave(text) {
  if (typeof text !== 'string') return null;
  const dot = text.indexOf('.');
  if (dot !== 8) return null;
  const json = text.slice(dot + 1);
  if (fnv1a(json) !== text.slice(0, dot)) return null;
  try { return JSON.parse(json); } catch (e) { return null; }
}
`;

const SLOTS_FN = `
function createSaveSlots(storage, opts = {}) {
  const prefix = opts.prefix ?? 'save:';
  const count = opts.count ?? 3;
  const keyOf = (slot) => {
    if (!Number.isInteger(slot) || slot < 0 || slot >= count) throw new Error('Нет слота: ' + slot);
    return prefix + slot;
  };
  function read(slot) {
    const text = storage.getItem(keyOf(slot));
    if (text === null) return { kind: 'empty' };
    try {
      const data = JSON.parse(text);
      if (data && typeof data === 'object' && 'state' in data) return { kind: 'ok', data };
    } catch (e) { /* испорченный JSON — ниже */ }
    return { kind: 'corrupt' };
  }
  return {
    save(slot, state, now) {
      const key = keyOf(slot);
      try {
        storage.setItem(key, JSON.stringify({ savedAt: now, state }));
      } catch (e) {
        if (e && e.name === 'QuotaExceededError') return { ok: false, reason: 'quota' };
        throw e;
      }
      return { ok: true };
    },
    load(slot) {
      const r = read(slot);
      return r.kind === 'ok' ? { savedAt: r.data.savedAt, state: r.data.state } : null;
    },
    remove(slot) { storage.removeItem(keyOf(slot)); },
    list() {
      const out = [];
      for (let slot = 0; slot < count; slot++) {
        const r = read(slot);
        if (r.kind === 'ok') out.push({ slot, empty: false, savedAt: r.data.savedAt });
        else if (r.kind === 'corrupt') out.push({ slot, empty: true, corrupt: true });
        else out.push({ slot, empty: true });
      }
      return out;
    },
  };
}
`;

// ---------- Сцены ----------

const LOADER_SCENE = `
// Шесть файлов разного веса (КБ), скорость — 1000 КБ/с на файл (время виртуальное). Одновременно грузятся 2 файла (клавиши 1 / 2 / 3 — другое число).
// Сверху — две полосы: «по штукам» (готово файлов / всего) и «по весу» (готовые файлы + доля скачанного у тех, что грузятся — светлее).
// F — второй файл (tiles.png) «упадёт»: загрузчик отвергнет обещание и новые файлы не запустит. Пробел — заново. После конца сцена перезапускается сама.
const FILES = [
  { key: 'hero.png', weight: 300 }, { key: 'tiles.png', weight: 1200 }, { key: 'bg.png', weight: 2400 },
  { key: 'music.mp3', weight: 3000 }, { key: 'coin.mp3', weight: 60 }, { key: 'font.woff2', weight: 40 },
];
let now = 0, concurrency = 2, failKey = null, loader = null, result = '', doneAt = -1;
const st = {};
const waiting = [];
function fakeLoad(item) {
  st[item.key] = { phase: 'load', t0: now, dur: item.weight / 1000 };
  return new Promise((resolve, reject) => waiting.push({ item, readyAt: now + item.weight / 1000, resolve, reject }));
}
function restart() {
  waiting.length = 0;
  for (const f of FILES) st[f.key] = { phase: 'wait' };
  result = ''; doneAt = -1;
  const mine = createLoader(FILES, fakeLoad, { concurrency });
  loader = mine;
  mine.start().then(
    () => { if (mine === loader) { result = 'готово: все файлы на месте'; doneAt = now; } },
    (e) => { if (mine === loader) { result = 'ОШИБКА: ' + e.message; doneAt = now; } },
  );
}
addEventListener('keydown', (e) => {
  if (e.code === 'Digit1') { concurrency = 1; restart(); }
  if (e.code === 'Digit2') { concurrency = 2; restart(); }
  if (e.code === 'Digit3') { concurrency = 3; restart(); }
  if (e.code === 'KeyF') { failKey = failKey ? null : 'tiles.png'; restart(); }
  if (e.code === 'Space') restart();
});
restart();
runGame({
  update(dt) {
    now += dt;
    for (const w of waiting.slice()) {
      if (now < w.readyAt) continue;
      waiting.splice(waiting.indexOf(w), 1);
      if (failKey === w.item.key) { st[w.item.key].phase = 'fail'; w.reject(new Error('сеть')); }
      else { st[w.item.key].phase = 'done'; w.resolve(w.item.key + ':asset'); }
    }
    if (doneAt >= 0 && now - doneAt > 2.5) restart();
  },
  draw() {
    drawBg();
    const p = loader.progress();
    let partial = 0;
    for (const f of FILES) { const s = st[f.key]; if (s.phase === 'load') partial += f.weight * Math.min(1, (now - s.t0) / s.dur); }
    drawBar(10, 28, 460, 10, p.done / p.total, '#38bdf8');
    drawBar(10, 58, 460, 10, (p.loadedWeight + partial) / p.totalWeight, '#a7f3d0');
    drawBar(10, 58, 460, 10, p.fraction, '#22c55e', 'rgba(0,0,0,0)');
    drawText(['по штукам: ' + p.done + ' из ' + p.total + ' = ' + Math.round(100 * p.done / p.total) + ' %'], 10, 22, '#38bdf8');
    drawText(['по весу: ' + p.loadedWeight + ' из ' + p.totalWeight + ' КБ = ' + Math.round(100 * p.fraction) + ' %  (светлее — уже скачанная часть идущих файлов)'], 10, 52, '#86efac');
    FILES.forEach((f, i) => {
      const y = 86 + i * 20, s = st[f.key];
      const color = s.phase === 'done' ? '#22c55e' : s.phase === 'fail' ? '#ef4444' : s.phase === 'load' ? '#facc15' : '#475569';
      drawText([f.key + '  ' + f.weight + ' КБ'], 10, y + 9, color);
      drawBar(190, y, 200, 10, s.phase === 'done' ? 1 : s.phase === 'load' ? (now - s.t0) / s.dur : 0, color);
      drawText([s.phase === 'wait' ? 'ждёт' : s.phase === 'load' ? 'грузится' : s.phase === 'done' ? 'готов' : 'ошибка'], 400, y + 9, color);
    });
    drawText(['одновременно: ' + concurrency + ' (1 / 2 / 3)   F — ошибка: ' + (failKey ? 'вкл' : 'выкл') + '   пробел — заново'], 10, 222, '#94a3b8');
    drawText([result || 'идёт загрузка… t = ' + now.toFixed(1) + ' с'], 10, 246, result.startsWith('ОШИБКА') ? '#f87171' : '#f8fafc');
  },
});
`;

const ATLAS_SCENE = `
// Атлас 138 × 70: 4 колонки × 2 ряда кадров 32 × 32, отступ от края 2 и зазор между кадрами 2 (4 · 32 + 3 · 2 + 2 · 2 = 138). Слева — «картинка» атласа ×2,
// справа — анимация по выбранному клипу: 1 idle (2 кадра, 2 к/с), 2 run (4 кадра, 10 к/с), 3 jump (2 кадра, 4 к/с, один раз). Зелёная рамка — прямоугольник
// кадра из gridFrame. B — «забыть про отступ и зазор»: красная рамка съезжает и в неё попадают края соседей — так выглядят «мусорные полоски» в игре.
const SHEET = { cols: 4, fw: 32, fh: 32, margin: 2, spacing: 2 };
const TW = 138, TH = 70, S = 2;
const CLIPS = [
  { name: 'idle', frames: [0, 1], fps: 2, loop: true },
  { name: 'run', frames: [4, 5, 6, 7], fps: 10, loop: true },
  { name: 'jump', frames: [2, 3], fps: 4, loop: false },
];
let clip = 1, t = 0, wrong = false;
addEventListener('keydown', (e) => {
  if (e.code === 'Digit1') { clip = 0; t = 0; }
  if (e.code === 'Digit2') { clip = 1; t = 0; }
  if (e.code === 'Digit3') { clip = 2; t = 0; }
  if (e.code === 'KeyB') wrong = !wrong;
});
function cellAt(index, x, y, scale) {
  const r = gridFrame(index, SHEET);
  ctx.fillStyle = 'hsl(' + (index * 45) + ' 60% 42%)'; ctx.fillRect(x, y, r.w * scale, r.h * scale);
  ctx.fillStyle = '#fff'; ctx.font = (6 + 4 * scale) + 'px monospace'; ctx.textAlign = 'center';
  ctx.fillText(String(index), x + (r.w * scale) / 2, y + (r.h * scale) / 2 + 4); ctx.textAlign = 'left';
}
runGame({
  update(dt) { t += dt; if (clip === 2 && t > 2) t = 0; },
  draw() {
    drawBg();
    const ox = 10, oy = 30;
    ctx.fillStyle = '#000'; ctx.fillRect(ox, oy, TW * S, TH * S);
    for (let i = 0; i < 8; i++) { const r = gridFrame(i, SHEET); cellAt(i, ox + r.x * S, oy + r.y * S, S); }
    const idx = clipFrame(CLIPS[clip], t);
    const rr = gridFrame(idx, wrong ? { cols: SHEET.cols, fw: SHEET.fw, fh: SHEET.fh } : SHEET);
    ctx.strokeStyle = wrong ? '#ef4444' : '#22c55e'; ctx.lineWidth = 2;
    ctx.strokeRect(ox + rr.x * S, oy + rr.y * S, rr.w * S, rr.h * S);
    cellAt(idx, 330, 60, 3);
    if (wrong) {
      const good = gridFrame(idx, SHEET);
      ctx.fillStyle = 'rgba(239,68,68,0.55)';
      ctx.fillRect(330, 60, Math.max(0, (good.x - rr.x)) * 3, 96);
      ctx.fillRect(330, 60, 96, Math.max(0, (good.y - rr.y)) * 3);
    }
    const uv = frameUV(gridFrame(idx, SHEET), TW, TH);
    drawText(['клип «' + CLIPS[clip].name + '»  t = ' + t.toFixed(2) + ' с  кадр ' + idx], 10, 16, '#f8fafc');
    drawText(['rect  x ' + rr.x + '  y ' + rr.y + '  w ' + rr.w + '  h ' + rr.h + (wrong ? '   ← без отступа и зазора' : '')], 10, 186, wrong ? '#f87171' : '#4ade80');
    drawText(['uv  u0 ' + uv.u0.toFixed(3) + '  v0 ' + uv.v0.toFixed(3) + '  u1 ' + uv.u1.toFixed(3) + '  v1 ' + uv.v1.toFixed(3)], 10, 202, '#94a3b8');
    drawText(['1 / 2 / 3 — клип   B — ошибка «забыл отступ»'], 10, 252, '#94a3b8');
  },
});
`;

const SAVE_SCENE = `
// Слева — игрок (стрелки двигают, пробел — монета). S — сохранить в «слот» (строка: контрольная сумма + точка + JSON), L — загрузить,
// X — испортить один символ в сохранении (как битая запись или ручная правка), C — стереть слот. Контрольная сумма ловит порчу: загрузка отказывается,
// а текущая игра остаётся нетронутой. Сохраняются данные (name, x, y, coins), а не объект игры.
let state = { name: 'Лиса', x: 120, y: 150, coins: 0 };
let stored = null, msg = 'S — сохранить, L — загрузить, X — испортить, C — стереть, пробел — монета', ok = true;
addEventListener('keydown', (e) => {
  if (e.code === 'Space') state.coins++;
  if (e.code === 'KeyS') { stored = packSave({ version: 1, state }); msg = 'сохранено: ' + stored.length + ' символов'; ok = true; }
  if (e.code === 'KeyC') { stored = null; msg = 'слот очищен'; ok = true; }
  if (e.code === 'KeyX' && stored) {
    const i = stored.length - 4;
    stored = stored.slice(0, i) + (stored[i] === 'Z' ? 'Y' : 'Z') + stored.slice(i + 1);
    msg = 'испорчен символ № ' + i; ok = false;
  }
  if (e.code === 'KeyL') {
    if (stored === null) { msg = 'слот пуст'; ok = false; return; }
    const r = unpackSave(stored);
    if (r) { state = r.state; msg = 'загружено: монет ' + state.coins + ', позиция ' + state.x.toFixed(0) + ', ' + state.y.toFixed(0); ok = true; }
    else { msg = 'сохранение повреждено — игра не тронута'; ok = false; }
  }
});
runGame({
  update(dt) {
    if (keys.has('ArrowLeft')) state.x -= 90 * dt;
    if (keys.has('ArrowRight')) state.x += 90 * dt;
    if (keys.has('ArrowUp')) state.y -= 90 * dt;
    if (keys.has('ArrowDown')) state.y += 90 * dt;
    state.x = Math.max(10, Math.min(230, state.x)); state.y = Math.max(40, Math.min(200, state.y));
  },
  draw() {
    drawBg();
    ctx.strokeStyle = '#334155'; ctx.strokeRect(10, 40, 220, 170);
    ctx.fillStyle = '#f97316'; ctx.fillRect(state.x - 8, state.y - 8, 16, 16);
    drawText(['игра: x ' + state.x.toFixed(0) + '  y ' + state.y.toFixed(0) + '  монет ' + state.coins], 10, 16, '#f8fafc');
    drawText(['слот:'], 250, 56, '#94a3b8');
    const s = stored === null ? '(пусто)' : stored;
    for (let i = 0; i * 26 < s.length; i++) drawText([s.slice(i * 26, i * 26 + 26)], 250, 74 + i * 14, stored === null ? '#475569' : ok ? '#4ade80' : '#f87171');
    drawText([msg], 10, 246, ok ? '#86efac' : '#f87171');
  },
});
`;

const MIGRATE_SCENE = `
// «Файл на диске» старой версии (клавиши 1–4: сохранение версии 1, 2, 3 и 4 из будущего) прогоняется через миграции до версии 3 по шагам.
// Миграция N превращает данные версии N в версию N + 1: v1 → v2 переименовывает hp в health и собирает pos; v2 → v3 добавляет coins. Каждую секунду
// показывается следующий шаг. Файл версии 4 игра не понимает — честная ошибка вместо порчи данных.
const MIGRATIONS = {
  1: (d) => ({ health: d.hp, pos: { x: d.x, y: d.y } }),
  2: (d) => ({ ...d, coins: 0 }),
};
const CURRENT = 3;
const FILES = {
  1: { version: 1, data: { hp: 90, x: 120, y: 40 } },
  2: { version: 2, data: { health: 90, pos: { x: 120, y: 40 } } },
  3: { version: 3, data: { health: 90, pos: { x: 120, y: 40 }, coins: 5 } },
  4: { version: 4, data: { health: 90, pos: { x: 120, y: 40 }, coins: 5, shield: 1 } },
};
let pick = 1, t = 0;
addEventListener('keydown', (e) => {
  if (e.code === 'Digit1') { pick = 1; t = 0; } if (e.code === 'Digit2') { pick = 2; t = 0; }
  if (e.code === 'Digit3') { pick = 3; t = 0; } if (e.code === 'Digit4') { pick = 4; t = 0; }
});
runGame({
  update(dt) { t += dt; },
  draw() {
    drawBg();
    const file = FILES[pick];
    drawText(['на диске: версия ' + file.version + '   игра понимает версии до ' + CURRENT, '1 / 2 / 3 / 4 — какой файл лежит на диске'], 10, 16, '#f8fafc');
    drawText(['версия ' + file.version + ': ' + JSON.stringify(file.data)], 10, 62, '#94a3b8');
    let err = null;
    const stages = [];
    try {
      for (let k = file.version + 1; k <= CURRENT; k++) stages.push(migrate(file, MIGRATIONS, k));
      if (file.version === CURRENT) stages.push(migrate(file, MIGRATIONS, CURRENT));
    } catch (e) { err = e.message; }
    if (file.version > CURRENT) { try { migrate(file, MIGRATIONS, CURRENT); } catch (e) { err = e.message; } }
    const shown = Math.min(stages.length, 1 + Math.floor(t));
    for (let i = 0; i < shown; i++) {
      const s = stages[i];
      const last = i === stages.length - 1;
      drawText(['↓ шаг до версии ' + s.version + (file.version === CURRENT ? ' (миграции не нужны)' : '')], 10, 96 + i * 44, '#38bdf8');
      drawText([JSON.stringify(s.data)], 10, 112 + i * 44, last ? '#4ade80' : '#cbd5e1');
    }
    if (err) drawText(['ОШИБКА: ' + err + ' — файл не тронут, игра предложит обновиться'], 10, 130, '#f87171');
    else if (shown === stages.length) drawText(['готово: игра видит данные версии ' + CURRENT], 10, 246, '#86efac');
  },
});
`;

const CLASS_SCENE = `
// Игрок — экземпляр класса с методами, Set в inventory. Пробел — получить урон, P — подобрать предмет. Три строки: что даёт JSON.stringify «в лоб»,
// что кладёт в сохранение ваша save, и что получается после load. После load должен быть настоящий Player: с методами и Set.
const p = new Player('Лиса');
p.pos = { x: 12, y: 34 };
p.pick('key');
let msg = '';
addEventListener('keydown', (e) => {
  if (e.code === 'Space') p.hp = Math.max(0, p.hp - 10);
  if (e.code === 'KeyP') p.pick('item' + p.inventory.size);
});
runGame({
  update() {},
  draw() {
    drawBg();
    const naive = JSON.stringify(p);
    let saved = '', back = null, err = '';
    try { saved = save(p); back = load(saved); } catch (e) { err = String(e.message); }
    const long = (s) => (s.length > 62 ? [s.slice(0, 62), s.slice(62, 124)] : [s]);
    drawText(['JSON.stringify(player) «в лоб»:'], 10, 20, '#94a3b8');
    drawText(long(naive), 10, 36, '#fca5a5');
    drawText(['save(player):'], 10, 76, '#94a3b8');
    drawText(long(saved), 10, 92, '#86efac');
    drawText(['после load:'], 10, 132, '#94a3b8');
    if (err) drawText([err], 10, 148, '#f87171');
    else if (back) {
      const instance = back instanceof Player, method = typeof back.heal === 'function', isSet = back.inventory instanceof Set;
      drawText(['instanceof Player: ' + instance, 'heal — функция: ' + method, 'inventory — Set: ' + isSet], 10, 148, instance && method && isSet ? '#4ade80' : '#f87171');
    }
    drawText(['пробел — урон, P — предмет   (HP: ' + p.hp + ', предметов: ' + p.inventory.size + ')'], 10, 246, '#94a3b8');
  },
});
`;

const SLOTS_SCENE = `
// Три слота поверх «хранилища» с теми же методами, что у localStorage (getItem / setItem / removeItem), но с лимитом символов. 1 / 2 / 3 — выбрать слот,
// S — сохранить, L — загрузить, D — удалить, пробел — монета, Q — «хранилище почти полное» (лимит 120 вместо 400): запись не влезет и вернёт { ok: false, reason: 'quota' },
// а прежнее сохранение в слоте останется целым.
let limit = 400;
const store = new Map();
const used = () => { let s = 0; for (const [k, v] of store) s += k.length + v.length; return s; };
const storage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem(k, v) {
    const old = store.has(k) ? k.length + store.get(k).length : 0;
    if (used() - old + k.length + String(v).length > limit) throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    store.set(k, String(v));
  },
  removeItem: (k) => { store.delete(k); },
};
const slots = createSaveSlots(storage, { count: 3 });
let sel = 0, t = 0, state = { name: 'Лиса', level: 1, coins: 0 }, msg = 'S — сохранить, L — загрузить, D — удалить', good = true;
addEventListener('keydown', (e) => {
  if (e.code === 'Digit1') sel = 0; if (e.code === 'Digit2') sel = 1; if (e.code === 'Digit3') sel = 2;
  if (e.code === 'Space') state.coins++;
  if (e.code === 'KeyQ') limit = limit === 400 ? 120 : 400;
  if (e.code === 'KeyS') {
    const r = slots.save(sel, state, Math.round(t));
    good = r.ok; msg = r.ok ? 'слот ' + (sel + 1) + ' сохранён' : 'не сохранено: ' + r.reason + ' (старое сохранение цело)';
  }
  if (e.code === 'KeyL') {
    const r = slots.load(sel);
    if (r) { state = { ...r.state }; good = true; msg = 'загружено из слота ' + (sel + 1) + ': монет ' + state.coins; }
    else { good = false; msg = 'слот ' + (sel + 1) + ' пуст или испорчен'; }
  }
  if (e.code === 'KeyD') { slots.remove(sel); good = true; msg = 'слот ' + (sel + 1) + ' удалён'; }
});
runGame({
  update(dt) { t += dt; },
  draw() {
    drawBg();
    drawText(['игра: уровень ' + state.level + ', монет ' + state.coins + '   (время ' + t.toFixed(0) + ' с)'], 10, 16, '#f8fafc');
    slots.list().forEach((s, i) => {
      const y = 40 + i * 44;
      ctx.fillStyle = i === sel ? '#1e3a5f' : '#1e293b'; ctx.fillRect(10, y, 460, 36);
      const txt = s.empty ? (s.corrupt ? 'слот ' + (i + 1) + ': испорчен' : 'слот ' + (i + 1) + ': пусто') : 'слот ' + (i + 1) + ': сохранено на ' + s.savedAt + ' с';
      drawText([txt], 20, y + 22, s.empty ? (s.corrupt ? '#f87171' : '#64748b') : '#4ade80');
    });
    drawBar(10, 186, 460, 10, used() / limit, used() > limit * 0.8 ? '#ef4444' : '#38bdf8');
    drawText(['занято ' + used() + ' из ' + limit + ' символов   (Q — переключить лимит)   1 / 2 / 3 — слот'], 10, 214, '#94a3b8');
    drawText([msg], 10, 246, good ? '#86efac' : '#f87171');
  },
});
`;

// ---------- Песочницы ----------

export const loaderLab = playground({
  id: 'game-assets-loader-lab',
  title: 'Загрузчик: прогресс по штукам и по весу, лимит одновременных загрузок, ошибка',
  env: 'game',
  code: `${DRAW}${LOADER_FN}${LOADER_SCENE}`,
  size: [480, 270],
});

export const atlasLab = playground({
  id: 'game-assets-atlas-lab',
  title: 'Атлас: номер кадра → прямоугольник → uv; анимация по времени',
  env: 'game',
  code: `${DRAW}${ATLAS_FN}${ATLAS_SCENE}`,
  size: [480, 270],
});

export const saveLab = playground({
  id: 'game-assets-save-lab',
  title: 'Сохранение с контрольной суммой: порча одного символа',
  env: 'game',
  code: `${DRAW}${PACK_FN}${SAVE_SCENE}`,
  size: [480, 270],
});

export const migrateLab = playground({
  id: 'game-assets-migrate-lab',
  title: 'Миграции сохранения: версия 1 → 2 → 3 по шагам',
  env: 'game',
  code: `${DRAW}${MIGRATE_FN}${MIGRATE_SCENE}`,
  size: [480, 270],
});

export const slotsLab = playground({
  id: 'game-assets-slots-lab',
  title: 'Слоты сохранений поверх хранилища с лимитом (QuotaExceededError)',
  env: 'game',
  code: `${DRAW}${SLOTS_FN}${SLOTS_SCENE}`,
  size: [480, 270],
});

// ---------- Задачи ----------

export const atlasTask = exercise({
  id: 'game-assets-atlas',
  title: 'gridFrame, clipFrame и frameUV: кадр атласа и анимация по времени',
  level: 'J',
  env: 'game',
  starter: `
// Спрайт-лист (атлас) — одна картинка, в которой лежит много кадров сеткой. Чтобы нарисовать кадр, нужен его прямоугольник в картинке.
//
// gridFrame(index, sheet) — прямоугольник кадра номер index (счёт с 0, слева направо, ряд за рядом).
//   sheet = { cols, fw, fh, margin = 0, spacing = 0 }: колонок cols, кадр fw × fh, отступ от края картинки margin, зазор между кадрами spacing.
//   Возвращает { x, y, w, h }. Пример: cols 4, 32 × 32, margin 2, spacing 2, index 5 → колонка 1, ряд 1 → x = 2 + 1·34 = 36, y = 36.
//   index не целое или отрицательное → throw new Error('Нет кадра: …').
// clipFrame(clip, time) — какой кадр показать в момент time (секунды от старта клипа). clip = { frames: [номера кадров], fps, loop }.
//   n = floor(time · fps) — сколько кадров «прошло». Зациклен (loop) → frames[n % длина]; нет → застывает на последнем. time < 0 → первый кадр.
//   Пустой frames → throw new Error('Пустая анимация').
// frameUV(rect, texW, texH, inset = 0) — тот же прямоугольник в долях картинки (для WebGL): { u0, v0, u1, v1 } = (x + inset) / texW и т. д.;
//   inset (в пикселях) сжимает прямоугольник со всех сторон — защита от захвата соседнего пикселя.
function gridFrame(index, sheet) {
  return { x: 0, y: 0, w: 0, h: 0 };
}
function clipFrame(clip, time) {
  return 0;
}
function frameUV(rect, texW, texH, inset = 0) {
  return { u0: 0, v0: 0, u1: 1, v1: 1 };
}
`,
  solution: ATLAS_FN,
  tests: `
const close = (a, b) => expect(a).toBeCloseTo(b, 6);

it('gridFrame без отступов: кадр 0 — в углу, 5 — колонка 1, ряд 1, 7 — колонка 3, ряд 1', () => {
  const s = { cols: 4, fw: 32, fh: 32 };
  expect(gridFrame(0, s)).toEqual({ x: 0, y: 0, w: 32, h: 32 });
  expect(gridFrame(5, s)).toEqual({ x: 32, y: 32, w: 32, h: 32 });
  expect(gridFrame(7, s)).toEqual({ x: 96, y: 32, w: 32, h: 32 });
});
it('gridFrame с отступом 2 и зазором 2: кадры 0, 1, 4, 5, 7', () => {
  const s = { cols: 4, fw: 32, fh: 32, margin: 2, spacing: 2 };
  expect(gridFrame(0, s)).toEqual({ x: 2, y: 2, w: 32, h: 32 });
  expect(gridFrame(1, s)).toEqual({ x: 36, y: 2, w: 32, h: 32 });
  expect(gridFrame(4, s)).toEqual({ x: 2, y: 36, w: 32, h: 32 });
  expect(gridFrame(5, s)).toEqual({ x: 36, y: 36, w: 32, h: 32 });
  expect(gridFrame(7, s)).toEqual({ x: 104, y: 36, w: 32, h: 32 });
});
it('gridFrame: кадры не квадратные (16 × 24), 3 колонки, отступ 1 и зазор 1: кадр 4', () => {
  expect(gridFrame(4, { cols: 3, fw: 16, fh: 24 })).toEqual({ x: 16, y: 24, w: 16, h: 24 });
  expect(gridFrame(4, { cols: 3, fw: 16, fh: 24, margin: 1, spacing: 1 })).toEqual({ x: 18, y: 26, w: 16, h: 24 });
});
it('gridFrame: ширина и высота кадра не зависят от отступов', () => {
  const r = gridFrame(3, { cols: 2, fw: 10, fh: 20, margin: 5, spacing: 7 });
  expect(r.w).toBe(10); expect(r.h).toBe(20);
  expect(r).toEqual({ x: 5 + 1 * 17, y: 5 + 1 * 27, w: 10, h: 20 });
});
it('gridFrame: номер не целый или отрицательный — ошибка с номером в тексте', () => {
  const s = { cols: 4, fw: 32, fh: 32 };
  expect(() => gridFrame(-1, s)).toThrow(/-1/);
  expect(() => gridFrame(1.5, s)).toThrow(/1\\.5/);
  expect(() => gridFrame(NaN, s)).toThrow();
});
it('clipFrame, цикл (кадры 4–7, 10 к/с): 0 → 4, 0.1 → 5, 0.25 → 6, 0.3 → 7, 0.45 → снова 4', () => {
  const clip = { frames: [4, 5, 6, 7], fps: 10, loop: true };
  expect(clipFrame(clip, 0)).toBe(4); expect(clipFrame(clip, 0.1)).toBe(5);
  expect(clipFrame(clip, 0.25)).toBe(6); expect(clipFrame(clip, 0.3)).toBe(7);
  expect(clipFrame(clip, 0.45)).toBe(4);
});
it('clipFrame: цикл возвращается много раз подряд (8 к/с, время 5 с = 40 кадров → 40 % 4 = 0)', () => {
  const clip = { frames: [4, 5, 6, 7], fps: 8, loop: true };
  expect(clipFrame(clip, 5)).toBe(4); expect(clipFrame(clip, 5.125)).toBe(5);
});
it('clipFrame без цикла застывает на последнем кадре', () => {
  const clip = { frames: [4, 5, 6, 7], fps: 10, loop: false };
  expect(clipFrame(clip, 0.25)).toBe(6); expect(clipFrame(clip, 0.45)).toBe(7);
  expect(clipFrame(clip, 100)).toBe(7);
});
it('clipFrame: отрицательное время — первый кадр, и с циклом, и без', () => {
  expect(clipFrame({ frames: [9, 8], fps: 10, loop: true }, -1)).toBe(9);
  expect(clipFrame({ frames: [9, 8], fps: 10, loop: false }, -0.5)).toBe(9);
});
it('clipFrame: один кадр и fps = 0 — всегда первый кадр', () => {
  expect(clipFrame({ frames: [3], fps: 10, loop: true }, 7)).toBe(3);
  expect(clipFrame({ frames: [2, 6], fps: 0, loop: true }, 9)).toBe(2);
});
it('clipFrame: кадры в произвольном порядке берутся по позиции в списке, а не по номеру', () => {
  const clip = { frames: [7, 2, 5], fps: 4, loop: true };
  expect(clipFrame(clip, 0)).toBe(7); expect(clipFrame(clip, 0.25)).toBe(2); expect(clipFrame(clip, 0.5)).toBe(5);
  expect(clipFrame(clip, 0.75)).toBe(7);
});
it('clipFrame: пустой список — ошибка', () => {
  expect(() => clipFrame({ frames: [], fps: 10, loop: true }, 1)).toThrow(/Пустая/);
});
it('frameUV: кадр 5 из примера в атласе 138 × 70 → u0 0.2609, v0 0.5143, u1 0.4928, v1 0.9714', () => {
  const uv = frameUV({ x: 36, y: 36, w: 32, h: 32 }, 138, 70);
  close(uv.u0, 36 / 138); close(uv.v0, 36 / 70); close(uv.u1, 68 / 138); close(uv.v1, 68 / 70);
});
it('frameUV: вся картинка — от 0 до 1', () => {
  expect(frameUV({ x: 0, y: 0, w: 64, h: 64 }, 64, 64)).toEqual({ u0: 0, v0: 0, u1: 1, v1: 1 });
});
it('frameUV с inset 0.5 на картинке 64 × 64: u0 = 0.5 / 64, u1 = 63.5 / 64', () => {
  const uv = frameUV({ x: 0, y: 0, w: 64, h: 64 }, 64, 64, 0.5);
  close(uv.u0, 0.5 / 64); close(uv.v0, 0.5 / 64); close(uv.u1, 63.5 / 64); close(uv.v1, 63.5 / 64);
});
it('frameUV: ширина и высота по-разному (текстура 128 × 32, кадр 32 × 16 в точке 32, 8)', () => {
  const uv = frameUV({ x: 32, y: 8, w: 32, h: 16 }, 128, 32);
  close(uv.u0, 0.25); close(uv.v0, 0.25); close(uv.u1, 0.5); close(uv.v1, 0.75);
});
`,
  demo: `${DRAW}${ATLAS_SCENE}`,
  hints: [
    '`gridFrame`: колонка — это `index % cols`, ряд — `Math.floor(index / cols)`. Дальше `x = margin + колонка · (fw + spacing)`; для `y` — то же с `fh` и рядом.',
    '`clipFrame`: сначала `n = Math.floor(time * fps)` (и не меньше нуля). С циклом берут `frames[n % frames.length]`, без цикла — `frames[Math.min(n, frames.length − 1)]`. Пустой список проверь первым.',
    '`frameUV`: четыре деления — `(rect.x + inset) / texW`, `(rect.y + inset) / texH`, `(rect.x + rect.w − inset) / texW`, `(rect.y + rect.h − inset) / texH`. Не путай ширину и высоту текстуры.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что такое «кадр в атласе»', text: 'Загружать по файлу на каждый кадр дорого: сотни запросов вместо одного. Поэтому кадры склеивают в одну картинку, а игра для каждого кадра помнит прямоугольник `{ x, y, w, h }` и рисует `drawImage(img, x, y, w, h, куда…)`. Если сетка ровная, прямоугольник не хранят, а считают по номеру.' },
      { title: 'gridFrame на числах', text: 'Кадров по 4 в ряд, размер 32 × 32, от края отступ 2, между кадрами зазор 2. Кадр 5: колонка `5 % 4 = 1`, ряд `⌊5 / 4⌋ = 1`. Левый край: `2 + 1·(32 + 2) = 36`, верхний — так же `36`. Если забыть отступ и зазор, получится `32` — прямоугольник съедет на 4 пикселя, и в кадр попадёт край соседа.', code: 'x: margin + (index % cols) * (fw + spacing),\ny: margin + Math.floor(index / cols) * (fh + spacing)' },
      { title: 'clipFrame', text: 'Анимация — это список кадров и скорость. За `time` секунд при `fps` кадрах в секунду «прошло» `n = ⌊time · fps⌋` кадров. В цикле `n % длина` возвращает в начало; без цикла `min(n, длина − 1)` держит последний кадр (кадр «приземлился»). Время до старта (минус) — первый кадр, а не `undefined` из отрицательного индекса.', code: 'const n = Math.max(0, Math.floor(time * clip.fps));\nconst i = clip.loop ? n % clip.frames.length : Math.min(n, clip.frames.length - 1);\nreturn clip.frames[i];' },
      { title: 'frameUV для WebGL', text: 'В WebGL картинку адресуют не пикселями, а долями от 0 до 1: `u = x / ширина`. Кадр 5 в атласе 138 × 70: `36 / 138 = 0,2609`, `68 / 70 = 0,9714`. Маленький `inset` (например, полпикселя) отодвигает границу внутрь кадра: при масштабировании видеокарта берёт среднее соседних пикселей, и без отступа в кадр «подмешивается» соседний.' },
    ],
    mistakes: [
      'Считать `y` через `index % cols`: ряд и колонка перепутаны, кадры первого ряда окажутся в первой колонке.',
      'Забыть `spacing` в шаге: `x = margin + col · fw` верно только когда зазора нет. Тест на кадр 5 с зазором 2 даст 34 вместо 36.',
      'Вызвать `clip.frames[n % length]` и для клипа без цикла: прыжок «зациклится», хотя должен застыть на последнем кадре.',
    ],
  },
});

export const loaderTask = exercise({
  id: 'game-assets-loader',
  title: '🔧 createLoader: загрузка файлов с прогрессом и лимитом одновременных загрузок',
  level: 'S',
  env: 'game',
  starter: `
// createLoader(items, load, opts) — загрузчик ресурсов. items = [{ key, weight }] — что грузить (weight — вес, например размер в КБ; не указан → 1);
// load(item) → Promise со значением (в игре это fetch + decode; в тестах — «поддельное» обещание); opts.concurrency — сколько грузить одновременно (по умолчанию 3).
// Возвращает { start, progress }:
//   start() — запускает загрузку и возвращает Promise со словарём { key: значение }, когда готово всё.
//             Файлы стартуют по порядку, одновременно не больше concurrency; освободилось место — стартует следующий.
//             Если хоть один load отвергнут (или бросил ошибку сразу) → Promise отвергается Error('Не загрузилось: ' + key), новые файлы не стартуют.
//             Повторный start() возвращает тот же Promise и load не вызывает второй раз. Пустой список — сразу { }.
//   progress() — { done, total, loadedWeight, totalWeight, fraction }: готово файлов, всего, готовый вес, весь вес, доля по весу (0…1).
//             Для пустого списка fraction = 1.
function createLoader(items, load, opts = {}) {
  return {
    start() { return Promise.resolve({}); },
    progress() { return { done: 0, total: 0, loadedWeight: 0, totalWeight: 0, fraction: 0 }; },
  };
}
`,
  solution: LOADER_FN,
  tests: `
function deferred() {
  let resolve, reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
}
async function flush() { for (let i = 0; i < 20; i++) await Promise.resolve(); }
function setup(items, opts) {
  const calls = [];
  const load = (item) => { const d = deferred(); calls.push({ key: item.key, resolve: d.resolve, reject: d.reject }); return d.promise; };
  return { calls, loader: createLoader(items, load, opts) };
}
const ITEMS = [{ key: 'a', weight: 300 }, { key: 'b', weight: 100 }, { key: 'c', weight: 600 }];

it('до start: ничего не загружено, вес считается заранее', () => {
  const { calls, loader } = setup(ITEMS);
  expect(calls.length).toBe(0);
  expect(loader.progress()).toEqual({ done: 0, total: 3, loadedWeight: 0, totalWeight: 1000, fraction: 0 });
});
it('concurrency 2: сразу стартуют первые два, по порядку', async () => {
  const { calls, loader } = setup(ITEMS, { concurrency: 2 });
  loader.start(); await flush();
  expect(calls.map((c) => c.key)).toEqual(['a', 'b']);
});
it('освободилось место — стартует следующий; больше concurrency не бывает', async () => {
  const { calls, loader } = setup([...ITEMS, { key: 'd', weight: 1 }], { concurrency: 2 });
  loader.start(); await flush();
  expect(calls.length).toBe(2);
  calls[1].resolve('B'); await flush();
  expect(calls.map((c) => c.key)).toEqual(['a', 'b', 'c']);
  calls[0].resolve('A'); await flush();
  expect(calls.map((c) => c.key)).toEqual(['a', 'b', 'c', 'd']);
});
it('по умолчанию одновременно три', async () => {
  const items = ['a', 'b', 'c', 'd', 'e'].map((key) => ({ key }));
  const { calls, loader } = setup(items);
  loader.start(); await flush();
  expect(calls.length).toBe(3);
});
it('progress: после готового файла весом 300 — done 1, loadedWeight 300, fraction 0.3', async () => {
  const { calls, loader } = setup(ITEMS, { concurrency: 2 });
  loader.start(); await flush();
  calls[0].resolve('A'); await flush();
  const p = loader.progress();
  expect(p.done).toBe(1); expect(p.loadedWeight).toBe(300); expect(p.fraction).toBeCloseTo(0.3, 9);
  expect(p.total).toBe(3); expect(p.totalWeight).toBe(1000);
});
it('доля по весу и по штукам отличаются: готов самый лёгкий файл (100 из 1000)', async () => {
  const { calls, loader } = setup(ITEMS, { concurrency: 2 });
  loader.start(); await flush();
  calls[1].resolve('B'); await flush();
  const p = loader.progress();
  expect(p.done / p.total).toBeCloseTo(1 / 3, 9);
  expect(p.fraction).toBeCloseTo(0.1, 9);
});
it('start: Promise со словарём значений по ключам, когда готово всё (в любом порядке завершения)', async () => {
  const { calls, loader } = setup(ITEMS, { concurrency: 3 });
  const p = loader.start(); await flush();
  calls[2].resolve('C'); calls[0].resolve('A'); calls[1].resolve('B');
  expect(await p).toEqual({ a: 'A', b: 'B', c: 'C' });
  expect(loader.progress().fraction).toBe(1);
});
it('weight не указан — каждый файл весит 1', async () => {
  const items = ['a', 'b', 'c', 'd'].map((key) => ({ key }));
  const { calls, loader } = setup(items, { concurrency: 4 });
  loader.start(); await flush();
  calls[0].resolve(1); calls[1].resolve(2); await flush();
  const p = loader.progress();
  expect(p.totalWeight).toBe(4); expect(p.loadedWeight).toBe(2); expect(p.fraction).toBe(0.5);
});
it('ошибка: Promise отвергается с ключом, новые файлы не стартуют, готовые остаются в progress', async () => {
  const { calls, loader } = setup([...ITEMS, { key: 'd', weight: 50 }], { concurrency: 2 });
  const p = loader.start();
  const check = expect(p).rejects.toThrow('Не загрузилось: b');
  await flush();
  calls[0].resolve('A'); await flush();
  calls[1].reject(new Error('net')); await flush();
  await check;
  expect(calls.map((c) => c.key)).toEqual(['a', 'b', 'c']);
  expect(loader.progress().done).toBe(1);
});
it('после ошибки новые файлы не стартуют, даже когда ещё идущий файл завершился', async () => {
  const { calls, loader } = setup([...ITEMS, { key: 'd', weight: 50 }], { concurrency: 2 });
  const p = loader.start();
  const check = expect(p).rejects.toThrow('Не загрузилось: b');
  await flush();
  calls[1].reject(new Error('net')); await flush();
  calls[0].resolve('A'); await flush();
  await check;
  expect(calls.map((c) => c.key)).toEqual(['a', 'b']);
});
it('load вызывается ровно один раз на файл (и не для «несуществующего» следующего)', async () => {
  let n = 0;
  const load = (item) => { n++; expect(item).toBeTruthy(); return Promise.resolve(item.key); };
  const loader = createLoader([{ key: 'a' }, { key: 'b' }], load, { concurrency: 5 });
  expect(await loader.start()).toEqual({ a: 'a', b: 'b' });
  expect(n).toBe(2);
});
it('load, бросивший ошибку сразу (не обещание), тоже отвергает start', async () => {
  const loader = createLoader([{ key: 'x', weight: 1 }], () => { throw new Error('сразу'); });
  await expect(loader.start()).rejects.toThrow('Не загрузилось: x');
});
it('повторный start — тот же Promise, load не вызывается второй раз', async () => {
  const { calls, loader } = setup(ITEMS, { concurrency: 3 });
  const p1 = loader.start(), p2 = loader.start(); await flush();
  expect(p1).toBe(p2);
  expect(calls.length).toBe(3);
});
it('пустой список: start сразу даёт {}, fraction = 1', async () => {
  const { loader } = setup([]);
  expect(await loader.start()).toEqual({});
  expect(loader.progress()).toEqual({ done: 0, total: 0, loadedWeight: 0, totalWeight: 0, fraction: 1 });
});
it('concurrency 1: строго по очереди', async () => {
  const { calls, loader } = setup(ITEMS, { concurrency: 1 });
  const p = loader.start(); await flush();
  expect(calls.length).toBe(1);
  calls[0].resolve('A'); await flush(); expect(calls.length).toBe(2);
  calls[1].resolve('B'); await flush(); expect(calls.length).toBe(3);
  calls[2].resolve('C');
  expect(await p).toEqual({ a: 'A', b: 'B', c: 'C' });
});
`,
  demo: `${DRAW}${LOADER_SCENE}`,
  hints: [
    'Две переменные в замыкании: `next` (индекс следующего файла) и `running` (сколько грузится прямо сейчас). Функция `pump()` в цикле `while (running < concurrency && next < items.length)` запускает файлы; после каждого завершения вызывай её снова.',
    '`load(item)` оберни в `Promise.resolve(...)` внутри `try`, чтобы и обычное значение, и ошибка «сразу» вели себя как обещание. В `.then(успех, провал)`: успех — запомнить значение, прибавить `done` и вес, `running--`, и либо `resolve`, либо `pump()`; провал — один раз `reject(new Error(\'Не загрузилось: \' + item.key))` и поднять флаг `failed`.',
    '`start` кеширует обещание в переменной: если оно уже есть — вернуть его. `progress.fraction`: `totalWeight === 0 ? 1 : loadedWeight / totalWeight` — пустой список не должен давать деление на ноль.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что решаем', text: 'Игре нужно сто файлов. Грузить по одному — долго, все сто разом — забьёт соединение (браузер всё равно держит около шести запросов к одному серверу). Нужен «пул»: одновременно N, закончился один — стартует следующий. И нужно число для полоски загрузки.' },
      { title: 'Пул: next, running, pump', text: '`next` — какой файл запускать следующим, `running` — сколько в пути. `pump` запускает файлы, пока есть свободное место и есть что запускать; каждое завершение освобождает место и снова зовёт `pump`. Порядок запуска — порядок списка, поэтому тест видит `[\'a\', \'b\', \'c\']`.', code: 'while (!failed && running < concurrency && next < items.length) {\n  const item = items[next++];\n  running++;\n  /* … load(item).then(…) … */\n}' },
      { title: 'Прогресс по весу', text: 'Файлы из примера весят 300, 100 и 600. Готов самый лёгкий: «по штукам» это `1 / 3 = 33 %`, а «по весу» `100 / 1000 = 10 %`. Игрок видит вторую цифру: полоска не прыгает на третью сразу, когда готов крохотный шрифт, а тяжёлая музыка ещё качается. Вес — поле манифеста (файл со списком ресурсов), не размер, измеренный на лету.', code: 'fraction: totalWeight === 0 ? 1 : loadedWeight / totalWeight' },
      { title: 'Ошибка и повторный start', text: 'Один упавший файл — вся загрузка упала: игра без текстуры героя не запустится. Обещание отвергается один раз (`failed`), новые файлы больше не стартуют. Повторный `start()` отдаёт то же обещание — так экран загрузки и экран меню могут «подписаться» на одну загрузку, не запуская её дважды.' },
    ],
    mistakes: [
      'Запустить все файлы разом (`items.map(load)`): лимит одновременных загрузок нарушен, первый тест падает на числе вызовов.',
      'Забыть `running--` в обработчике: пул «заполняется» и после первых `concurrency` файлов зависает.',
      'Считать долю как `done / total`: для файлов разного веса полоска врёт, тест «по весу и по штукам отличаются» это ловит.',
      'Отвергать обещание на каждую ошибку: при двух упавших файлах второе `reject` бесполезно, а без флага `failed` загрузчик продолжит стартовать новые файлы.',
    ],
  },
});

export const classBugTask = exercise({
  id: 'game-assets-class-bug',
  title: '🐞 Сохранение теряет методы: «после загрузки героя нельзя лечить»',
  level: 'M',
  kind: 'bug',
  env: 'game',
  starter: `
// Баг: после load игрок вроде бы на месте (имя, HP), но player.heal(...) падает: «heal is not a function», а player.has('key') тоже.
// Причина: JSON.stringify сохраняет только данные, а JSON.parse возвращает ОБЫЧНЫЙ объект, не Player; Set превращается в {}.
// Что нужно:
//   save(player) → строка JSON с полями name, hp, pos { x, y }, inventory (МАССИВ id, порядок как в Set); ничего лишнего, объект игрока не менять.
//   load(text) → настоящий Player (new Player(name)) с теми же hp, pos и inventory-Set. Из JSON берём только известные поля и только годные значения
//   (hp — конечное число, pos — два конечных числа, inventory — массив); остальное остаётся по умолчанию. Лишние поля (в том числе 'heal') игнорируются.
class Player {
  constructor(name) {
    this.name = name;
    this.hp = 100;
    this.pos = { x: 0, y: 0 };
    this.inventory = new Set();
  }
  heal(n) { this.hp = Math.min(100, this.hp + n); }
  pick(id) { this.inventory.add(id); }
  has(id) { return this.inventory.has(id); }
}
function save(player) {
  return JSON.stringify(player);
}
function load(text) {
  return JSON.parse(text);
}
`,
  solution: `${PLAYER_CLASS}${CLASS_FIXED}`,
  tests: `
function sample() {
  const p = new Player('Лиса');
  p.hp = 60; p.pos = { x: 12, y: 34 };
  p.pick('key'); p.pick('map');
  return p;
}

it('save: данные в JSON, inventory — массив, функций и лишнего нет', () => {
  const text = save(sample());
  expect(typeof text).toBe('string');
  const d = JSON.parse(text);
  expect(d).toEqual({ name: 'Лиса', hp: 60, pos: { x: 12, y: 34 }, inventory: ['key', 'map'] });
});
it('save не меняет игрока: inventory остаётся Set', () => {
  const p = sample();
  save(p);
  expect(p.inventory instanceof Set).toBe(true);
  expect(p.inventory.size).toBe(2);
});
it('load возвращает настоящий Player', () => {
  const p = load(save(sample()));
  expect(p instanceof Player).toBe(true);
  expect(p.name).toBe('Лиса'); expect(p.hp).toBe(60); expect(p.pos).toEqual({ x: 12, y: 34 });
});
it('после load работают методы: heal (с потолком 100), pick, has', () => {
  const p = load(save(sample()));
  p.heal(30); expect(p.hp).toBe(90);
  p.heal(30); expect(p.hp).toBe(100);
  expect(p.has('key')).toBe(true); expect(p.has('sword')).toBe(false);
  p.pick('sword'); expect(p.has('sword')).toBe(true);
});
it('inventory после load — Set с тем же порядком', () => {
  const p = load(save(sample()));
  expect(p.inventory instanceof Set).toBe(true);
  expect([...p.inventory]).toEqual(['key', 'map']);
});
it('круг: save(load(save(p))) совпадает с save(p)', () => {
  const t1 = save(sample());
  expect(save(load(t1))).toBe(t1);
});
it('лишние и «злые» поля игнорируются: heal из JSON не затеняет метод', () => {
  const p = load('{"name":"A","hp":10,"heal":1,"evil":true,"pos":{"x":1,"y":2},"inventory":[]}');
  expect(typeof p.heal).toBe('function');
  expect(p.evil).toBeUndefined();
  p.heal(5); expect(p.hp).toBe(15);
});
it('нет полей — значения по умолчанию', () => {
  const p = load('{"name":"B"}');
  expect(p.hp).toBe(100); expect(p.pos).toEqual({ x: 0, y: 0 }); expect(p.inventory.size).toBe(0);
});
it('негодные значения игнорируются: hp строкой или null, pos с одним числом, inventory не массив', () => {
  expect(load('{"name":"C","hp":"lots"}').hp).toBe(100);
  expect(load('{"name":"C","hp":null}').hp).toBe(100);
  expect(load('{"name":"C","pos":{"x":5}}').pos).toEqual({ x: 0, y: 0 });
  expect(load('{"name":"C","inventory":"key"}').inventory.size).toBe(0);
});
it('два загруженных игрока независимы', () => {
  const a = load(save(sample())), b = load(save(sample()));
  a.pos.x = 999; a.pick('only-a');
  expect(b.pos.x).toBe(12); expect(b.has('only-a')).toBe(false);
});
`,
  demo: `${DRAW}${CLASS_SCENE}`,
  hints: [
    '`save`: не отдавай объект целиком. Собери простой объект из нужных полей, а `Set` разверни в массив: `[...player.inventory]`. Ключи объекта в тесте сверяются целиком, лишних быть не должно.',
    '`load`: распарси JSON, потом создай `new Player(имя)` и по одному копируй годные поля. `Object.assign(new Player(), data)` — ловушка: из файла может прийти поле `heal`, и оно закроет метод.',
    'Проверки годности: `Number.isFinite(d.hp)` (пропускает `"lots"`, `null`), для `pos` — оба числа, для `inventory` — `Array.isArray`. Предметы добавляй через `p.pick(id)`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что на самом деле сохраняется', text: 'JSON — это текст про данные: объекты, массивы, строки, числа, `true/false/null`. У него нет ни функций, ни классов, ни `Set`. Поэтому `JSON.stringify(player)` кладёт в строку только собственные поля, а `Set` превращает в `{}`; методы живут в прототипе класса и в текст вообще не попадают.' },
      { title: 'Сохранять данные, а не объект', text: 'Правило: сохраняется **состояние** (то, что нужно, чтобы восстановить игру), а не «слепок памяти». Выписываем явный список полей: имя, HP, позиция, предметы. `Set` — в массив (порядок сохранён). Так сохранение читается глазами и не зависит от того, как класс устроен внутри.', code: 'return JSON.stringify({\n  name: player.name, hp: player.hp,\n  pos: { x: player.pos.x, y: player.pos.y },\n  inventory: [...player.inventory],\n});' },
      { title: 'Загрузка — через конструктор', text: '`JSON.parse` вернёт простой объект. Настоящего игрока создаёт конструктор: `new Player(name)` — у него есть прототип с методами, пустой `Set` и значения по умолчанию. Затем копируем годные поля. Неизвестные или чужие поля выбрасываем: сохранение — внешний вход, файл могли править руками или повредить.', code: 'const p = new Player(String(d.name ?? \'Безымянный\'));\nif (Number.isFinite(d.hp)) p.hp = d.hp;\nif (Array.isArray(d.inventory)) for (const id of d.inventory) p.pick(id);' },
      { title: 'Почему не Object.assign', text: '`Object.assign(new Player(), data)` копирует всё подряд: поле `"heal": 1` из файла превратит метод в число, а `inventory` останется массивом вместо `Set`. Тест «лишние и злые поля» ловит именно это.' },
    ],
    mistakes: [
      'Сохранить `JSON.stringify(player)` как есть: `Set` превращается в `{}`, а после `JSON.parse` нет ни методов, ни `Set`.',
      'Вернуть из `load` результат `JSON.parse` — «объект похож на игрока», но `instanceof Player` ложь и методов нет.',
      '`Object.assign(new Player(), data)`: из файла приходят чужие поля, `inventory` остаётся массивом, метод можно затереть.',
      'Класть в сохранение ссылку `player.pos` вместо копии: затем изменения позиции в игре меняют уже подготовленное сохранение.',
    ],
  },
});

export const migrateTask = exercise({
  id: 'game-assets-migrate',
  title: '🔧 migrate: сохранение старой версии догоняет текущую',
  level: 'S',
  env: 'game',
  starter: `
// В сохранении лежит номер версии: { version, data }. Игру обновили — формат data изменился, а у игроков лежат старые файлы. Нужны миграции.
// migrations — объект { 1: fn, 2: fn, … }: функция migrations[v] принимает data версии v и возвращает data версии v + 1.
// migrate(save, migrations, current) → { version: current, data } — прогнать save по всем шагам от save.version до current.
//   - у save нет целого version ≥ 1 → throw new Error('Нет версии сохранения');
//   - save.version больше current (файл из будущего) → throw new Error('Сохранение из будущей версии: N');
//   - для нужного шага нет функции → throw new Error('Нет миграции с версии N');
//   - исходный save менять нельзя (миграция получает копию data); version равна current → просто копия данных, миграции не зовутся.
// Пример: save = { version: 1, data: { hp: 90 } }, migrations = { 1: d => ({ health: d.hp }) }, current = 2 → { version: 2, data: { health: 90 } }.
function migrate(save, migrations, current) {
  return save;
}
`,
  solution: MIGRATE_FN,
  tests: `
const M = {
  1: (d) => ({ health: d.hp, pos: { x: d.x, y: d.y } }),
  2: (d) => ({ ...d, coins: 0 }),
};

it('версия 1 → 3: оба шага по порядку', () => {
  const r = migrate({ version: 1, data: { hp: 90, x: 120, y: 40 } }, M, 3);
  expect(r).toEqual({ version: 3, data: { health: 90, pos: { x: 120, y: 40 }, coins: 0 } });
});
it('версия 2 → 3: только второй шаг', () => {
  const r = migrate({ version: 2, data: { health: 90, pos: { x: 1, y: 2 } } }, M, 3);
  expect(r).toEqual({ version: 3, data: { health: 90, pos: { x: 1, y: 2 }, coins: 0 } });
});
it('шаги вызываются по порядку, каждый один раз', () => {
  const calls = [];
  const spy = { 1: (d) => { calls.push(1); return { ...d, a: 1 }; }, 2: (d) => { calls.push(2); return { ...d, b: 2 }; }, 3: (d) => { calls.push(3); return d; } };
  migrate({ version: 1, data: {} }, spy, 4);
  expect(calls).toEqual([1, 2, 3]);
});
it('current меньше последней миграции — останавливаемся вовремя', () => {
  const r = migrate({ version: 1, data: { hp: 5, x: 0, y: 0 } }, M, 2);
  expect(r.version).toBe(2);
  expect(r.data).toEqual({ health: 5, pos: { x: 0, y: 0 } });
});
it('версия уже текущая: копия данных, миграции не вызываются', () => {
  let called = 0;
  const spy = { 1: (d) => { called++; return d; } };
  const src = { version: 3, data: { health: 1, coins: 7 } };
  const r = migrate(src, spy, 3);
  expect(called).toBe(0);
  expect(r).toEqual({ version: 3, data: { health: 1, coins: 7 } });
  expect(r.data).not.toBe(src.data);
});
it('исходное сохранение не меняется, даже если миграция правит данные «на месте»', () => {
  const src = { version: 1, data: { hp: 90, nested: { a: 1 } } };
  const before = JSON.stringify(src);
  const r = migrate(src, { 1: (d) => { d.hp = 1; d.nested.a = 99; return d; } }, 2);
  expect(JSON.stringify(src)).toBe(before);
  expect(r.data.hp).toBe(1);
});
it('файл из будущего — ошибка с номером версии', () => {
  expect(() => migrate({ version: 5, data: {} }, M, 3)).toThrow('Сохранение из будущей версии: 5');
});
it('нет нужной миграции — ошибка с номером шага', () => {
  expect(() => migrate({ version: 1, data: {} }, {}, 2)).toThrow('Нет миграции с версии 1');
  expect(() => migrate({ version: 1, data: {} }, { 1: (d) => d }, 3)).toThrow('Нет миграции с версии 2');
});
it('нет версии: пустое сохранение, нет поля, ноль, дробь, строка — ошибка', () => {
  for (const bad of [null, undefined, {}, { data: {} }, { version: 0, data: {} }, { version: 1.5, data: {} }, { version: '2', data: {} }]) {
    expect(() => migrate(bad, M, 3)).toThrow('Нет версии сохранения');
  }
});
it('результат — новый объект, версия равна current', () => {
  const src = { version: 1, data: { hp: 1, x: 2, y: 3 } };
  const r = migrate(src, M, 3);
  expect(r).not.toBe(src);
  expect(r.version).toBe(3);
});
`,
  demo: `${DRAW}${MIGRATE_SCENE}`,
  hints: [
    'Сначала три проверки (нет версии, версия из будущего), потом копия данных: `JSON.parse(JSON.stringify(save.data))` — тогда миграция может спокойно менять свою копию.',
    'Цикл `for (let v = save.version; v < current; v++)`: на шаге `v` берёшь `migrations[v]`, проверяешь, что это функция, и заменяешь `data` её результатом. Версия `v` превращается в `v + 1`, поэтому цикл идёт, пока `v < current`.',
    'После цикла верни новый объект `{ version: current, data }`. Если версия уже текущая, цикл не выполнится ни разу — копия вернётся как есть.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем версия в файле', text: 'Игру обновили: поле `hp` теперь называется `health`, позиция из двух полей стала объектом. Игроки сохранились до обновления — у них в файле старый формат. Без номера версии игра не знает, что именно перед ней, и либо падает, либо молча читает мусор (`health` — `undefined`, герой «с нулём жизней»).' },
      { title: 'Цепочка маленьких шагов', text: 'Каждая миграция делает один шаг `N → N + 1`. Тогда файл любого возраста проходит по цепочке: версия 1 → 2 → 3. Не нужно писать «из 1 сразу в 3», «из 2 в 3»: при новой версии 4 добавляется один шаг. Числа: `{ hp: 90, x: 120, y: 40 }` → шаг 1 → `{ health: 90, pos: { x: 120, y: 40 } }` → шаг 2 → `{ …, coins: 0 }`.', code: 'for (let v = save.version; v < current; v++) {\n  data = migrations[v](data);\n}' },
      { title: 'Копия и честные ошибки', text: 'Миграция получает **копию** данных: если она сломается посреди цепочки или игрок откажется обновляться, исходный файл не тронут. Файл из будущей версии (игрок откатил игру) не пытаемся «угадать»: ошибка с номером — и игра предложит обновиться, а не затрёт новое сохранение старым форматом.' },
      { title: 'Отсутствующая миграция — тоже ошибка', text: 'Если для шага `N` нет функции, это дыра в коде игры (забыли дописать). Молча пропустить её нельзя: формат не изменится, а версия поднимется. Бросаем `Нет миграции с версии N` — разработчик заметит это на первом же тесте.' },
    ],
    mistakes: [
      'Менять `save.data` на месте: если дальше миграция упала, исходный файл уже испорчен.',
      'Не проверять `version > current`: «будущий» файл читается как текущий, и игра теряет поля, о которых не знает.',
      'Начинать цикл с `v = 0` или с `1` вместо `save.version`: версия 3 снова прогонится через миграции 1 и 2 и сломает новые данные.',
      'Писать миграции «сразу до текущей»: при каждой новой версии придётся переписывать все старые функции.',
    ],
  },
});

export const packTask = exercise({
  id: 'game-assets-pack',
  title: 'packSave и unpackSave: контрольная сумма против порчи сохранения',
  level: 'M',
  env: 'game',
  starter: `
// Сохранение могло испортиться: диск, обрыв записи, ручная правка. Чтобы отличить целое от битого, к тексту добавляют контрольную сумму — число,
// посчитанное по тексту; изменился хоть символ — сумма другая.
// fnv1a(str) — 32-битная сумма FNV-1a. Начало h = 0x811c9dc5. Для каждого символа: h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193).
//   В конце (h >>> 0).toString(16).padStart(8, '0') — ровно 8 шестнадцатеричных цифр. fnv1a('') → '811c9dc5', fnv1a('a') → 'e40c292c'.
// packSave(obj) → строка: сумма от JSON-текста + '.' + JSON-текст. Пример: packSave({ hp: 90 }) → 'a9708f18.{"hp":90}'.
// unpackSave(text) → объект, или null, если текст не строка, нет суммы (8 цифр и точка в начале), сумма не сходится или JSON не разбирается.
//   (В JSON тоже могут быть точки — отделять надо только первую, она всегда на позиции 8.)
function fnv1a(str) {
  return '';
}
function packSave(obj) {
  return '';
}
function unpackSave(text) {
  return null;
}
`,
  solution: PACK_FN,
  tests: `
it('fnv1a: известные значения — пустая строка, "a", "foobar"', () => {
  expect(fnv1a('')).toBe('811c9dc5');
  expect(fnv1a('a')).toBe('e40c292c');
  expect(fnv1a('foobar')).toBe('bf9cf968');
});
it('fnv1a всегда 8 символов (с ведущими нулями) и зависит от каждого символа', () => {
  for (const s of ['x', 'hp:90', 'Лиса', '{"a":1}']) expect(fnv1a(s)).toMatch(/^[0-9a-f]{8}$/);
  expect(fnv1a('abc')).not.toBe(fnv1a('abd'));
  expect(fnv1a('ab')).not.toBe(fnv1a('ba'));
});
it('packSave({ hp: 90 }) → a9708f18.{"hp":90}', () => {
  expect(packSave({ hp: 90 })).toBe('a9708f18.{"hp":90}');
});
it('круг: упаковали и распаковали — тот же объект (вложенные данные, кириллица)', () => {
  const state = { version: 2, state: { name: 'Лиса', pos: { x: 1.5, y: -2 }, items: ['key', 'map'], done: false } };
  expect(unpackSave(packSave(state))).toEqual(state);
});
it('точки внутри данных не мешают: делится только по первой', () => {
  const o = { path: 'a.b.c', x: 0.25 };
  expect(unpackSave(packSave(o))).toEqual(o);
});
it('изменили данные (90 → 91) — null', () => {
  expect(unpackSave('a9708f18.{"hp":91}')).toBeNull();
});
it('изменили сумму — null', () => {
  expect(unpackSave('a9708f19.{"hp":90}')).toBeNull();
});
it('усечённая запись (обрыв посередине) — null', () => {
  const text = packSave({ name: 'Лиса', coins: 12345 });
  expect(unpackSave(text.slice(0, text.length - 3))).toBeNull();
});
it('нет суммы или точки в нужном месте — null', () => {
  expect(unpackSave('{"hp":90}')).toBeNull();
  expect(unpackSave('')).toBeNull();
  expect(unpackSave('.')).toBeNull();
  expect(unpackSave('a9708f1.{"hp":90}')).toBeNull();
});
it('не строка (null, undefined, число, объект) — null, без исключений', () => {
  for (const bad of [null, undefined, 5, {}, ['a']]) expect(unpackSave(bad)).toBeNull();
});
it('сумма верна, но JSON сломан — null, без исключения', () => {
  const body = '{bad json';
  expect(unpackSave(fnv1a(body) + '.' + body)).toBeNull();
});
it('сумма записана заглавными буквами — это уже не наша запись, null', () => {
  expect(unpackSave('A9708F18.{"hp":90}')).toBeNull();
});
`,
  demo: `${DRAW}${SAVE_SCENE}`,
  hints: [
    '`fnv1a` — цикл по символам: `h ^= str.charCodeAt(i)`, потом `h = Math.imul(h, 0x01000193)`. `Math.imul` — умножение с обрезкой до 32 бит; обычное `*` теряет точность. В конце `h >>> 0` делает число беззнаковым, а `padStart(8, \'0\')` дописывает нули.',
    '`packSave`: `const json = JSON.stringify(obj); return fnv1a(json) + \'.\' + json;`.',
    '`unpackSave`: проверь, что это строка и что `text.indexOf(\'.\') === 8`; пересчитай `fnv1a` по тексту после точки и сравни с первыми 8 символами; `JSON.parse` оберни в `try`. Любой провал — `null`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что такое контрольная сумма', text: 'Это короткое число, посчитанное по всему тексту: каждый символ «перемешивается» с накопленным числом. Изменился один символ — число совсем другое. Хранишь число рядом с текстом, при чтении пересчитываешь и сравниваешь: не совпало — запись испорчена.' },
      { title: 'FNV-1a по шагам', text: 'Начинаем с `h = 0x811c9dc5`. Для каждого символа: `h = h XOR код_символа`, затем `h = h · 16777619` (это `0x01000193`) с обрезкой до 32 бит — её делает `Math.imul`. Для `\'a\'` (код 97) получается `e40c292c`. Алгоритм простой, быстрый и подходит для проверки на порчу.', code: 'let h = 0x811c9dc5;\nfor (let i = 0; i < str.length; i++) {\n  h ^= str.charCodeAt(i);\n  h = Math.imul(h, 0x01000193);\n}\nreturn (h >>> 0).toString(16).padStart(8, \'0\');' },
      { title: 'Упаковка и проверка', text: 'Формат: 8 цифр суммы, точка, JSON. Для `{"hp":90}` это `a9708f18.{"hp":90}`. При чтении проверяем всё по порядку: строка ли, точка на 8-й позиции, совпала ли сумма, разобрался ли JSON. Любой провал — `null`: игра скажет «сохранение повреждено» и не тронет текущее состояние.', code: 'const dot = text.indexOf(\'.\');\nif (dot !== 8) return null;\nconst json = text.slice(dot + 1);\nif (fnv1a(json) !== text.slice(0, dot)) return null;' },
      { title: 'Что сумма не делает', text: 'Это защита от **случайной** порчи, не от читера: любой может поправить JSON и пересчитать сумму тем же способом. От подделки защищает сервер (проверка на его стороне) или подпись ключом, который клиенту неизвестен. В одиночной игре без сервера читерство — выбор игрока.' },
    ],
    mistakes: [
      'Делить текст по всем точкам (`split(\'.\')`): точка в данных (`"a.b"`) ломает проверку. Отделять нужно только первую.',
      'Использовать обычное `h * 0x01000193`: произведение выходит за точность числа, и сумма расходится с эталоном (`fnv1a(\'foobar\')` не сойдётся).',
      'Забыть `padStart(8, \'0\')`: сумма с ведущими нулями станет короче 8 символов и перестанет совпадать с проверкой позиции точки.',
      'Не оборачивать `JSON.parse` в `try`: сумма верна, но запись обрезана по символу — `SyntaxError` падает наружу и «ломает» загрузку вместо понятного отказа.',
    ],
  },
});

export const slotsTask = exercise({
  id: 'game-assets-slots',
  title: 'createSaveSlots: слоты поверх localStorage, квота и испорченные записи',
  level: 'M',
  env: 'game',
  starter: `
// createSaveSlots(storage, opts) — слоты сохранений поверх объекта с методами localStorage: getItem(key) (строка или null), setItem(key, text), removeItem(key).
// opts.prefix (по умолчанию 'save:') — начало ключа, opts.count (по умолчанию 3) — число слотов. Слот хранится под ключом prefix + номер (слот 1 → 'save:1').
// Методы (slot — целое от 0 до count − 1, иначе throw new Error('Нет слота: ' + slot)):
//   save(slot, state, now) → записывает JSON { savedAt: now, state }. Успех → { ok: true }. Если хранилище бросило ошибку с name 'QuotaExceededError'
//                            (нет места) → { ok: false, reason: 'quota' }, прежнее сохранение в слоте остаётся. Остальные ошибки бросаются дальше.
//   load(slot)             → { savedAt, state } или null, если слот пуст или запись испорчена (не JSON, или в нём нет поля state). Исключений нет.
//   remove(slot)           → удалить запись слота.
//   list()                 → массив из count элементов: { slot, empty: false, savedAt } для целых, { slot, empty: true } для пустых,
//                            { slot, empty: true, corrupt: true } для испорченных.
function createSaveSlots(storage, opts = {}) {
  return {
    save() { return { ok: true }; },
    load() { return null; },
    remove() {},
    list() { return []; },
  };
}
`,
  solution: SLOTS_FN,
  tests: `
function fakeStorage(limit = Infinity) {
  const m = new Map();
  return {
    m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem(k, v) {
      let size = k.length + String(v).length;
      for (const [kk, vv] of m) if (kk !== k) size += kk.length + vv.length;
      if (size > limit) throw Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
      m.set(k, String(v));
    },
    removeItem(k) { m.delete(k); },
  };
}

it('пустое хранилище: list даёт три пустых слота, load — null', () => {
  const s = createSaveSlots(fakeStorage());
  expect(s.list()).toEqual([{ slot: 0, empty: true }, { slot: 1, empty: true }, { slot: 2, empty: true }]);
  expect(s.load(1)).toBeNull();
});
it('save → { ok: true }, load возвращает savedAt и state', () => {
  const s = createSaveSlots(fakeStorage());
  expect(s.save(1, { coins: 7, name: 'Лиса' }, 120)).toEqual({ ok: true });
  expect(s.load(1)).toEqual({ savedAt: 120, state: { coins: 7, name: 'Лиса' } });
});
it('запись лежит под ключом prefix + номер, в виде JSON', () => {
  const st = fakeStorage();
  createSaveSlots(st).save(1, { a: 1 }, 5);
  expect(JSON.parse(st.m.get('save:1'))).toEqual({ savedAt: 5, state: { a: 1 } });
});
it('свои prefix и count', () => {
  const st = fakeStorage();
  const s = createSaveSlots(st, { prefix: 'game:', count: 2 });
  s.save(0, { a: 1 }, 1);
  expect(st.m.has('game:0')).toBe(true);
  expect(s.list().length).toBe(2);
  expect(() => s.save(2, {}, 0)).toThrow('Нет слота: 2');
});
it('слот вне диапазона или не целый — ошибка (во всех методах)', () => {
  const s = createSaveSlots(fakeStorage());
  for (const bad of [-1, 3, 1.5, '0', NaN, undefined]) {
    expect(() => s.save(bad, {}, 0)).toThrow(/Нет слота/);
    expect(() => s.load(bad)).toThrow(/Нет слота/);
    expect(() => s.remove(bad)).toThrow(/Нет слота/);
  }
});
it('list после записей: { slot, empty: false, savedAt }', () => {
  const s = createSaveSlots(fakeStorage());
  s.save(0, { a: 1 }, 10); s.save(2, { a: 2 }, 30);
  expect(s.list()).toEqual([{ slot: 0, empty: false, savedAt: 10 }, { slot: 1, empty: true }, { slot: 2, empty: false, savedAt: 30 }]);
});
it('слоты независимы, перезапись слота меняет только его', () => {
  const s = createSaveSlots(fakeStorage());
  s.save(0, { v: 'a' }, 1); s.save(1, { v: 'b' }, 2); s.save(0, { v: 'c' }, 3);
  expect(s.load(0).state).toEqual({ v: 'c' });
  expect(s.load(1).state).toEqual({ v: 'b' });
});
it('remove: слот снова пуст; удалить пустой слот можно', () => {
  const s = createSaveSlots(fakeStorage());
  s.save(1, { a: 1 }, 1);
  s.remove(1);
  expect(s.load(1)).toBeNull();
  expect(s.list()[1]).toEqual({ slot: 1, empty: true });
  expect(() => s.remove(1)).not.toThrow();
});
it('испорченные записи: не JSON, JSON без state — load даёт null, list помечает corrupt', () => {
  const st = fakeStorage();
  st.setItem('save:0', '{oops');
  st.setItem('save:1', '{"x":1}');
  st.setItem('save:2', 'null');
  const s = createSaveSlots(st);
  for (const i of [0, 1, 2]) expect(s.load(i)).toBeNull();
  expect(s.list()).toEqual([{ slot: 0, empty: true, corrupt: true }, { slot: 1, empty: true, corrupt: true }, { slot: 2, empty: true, corrupt: true }]);
});
it('нет места: { ok: false, reason: "quota" }, прежнее сохранение цело', () => {
  const st = fakeStorage(90);
  const s = createSaveSlots(st);
  expect(s.save(0, { n: 1 }, 1).ok).toBe(true);
  const r = s.save(0, { text: 'очень-очень-очень длинная строка, которая не поместится в оставшееся место хранилища' }, 2);
  expect(r).toEqual({ ok: false, reason: 'quota' });
  expect(s.load(0)).toEqual({ savedAt: 1, state: { n: 1 } });
});
it('другие ошибки хранилища не глотаются', () => {
  const st = fakeStorage();
  st.setItem = () => { throw new Error('boom'); };
  const s = createSaveSlots(st);
  expect(() => s.save(0, {}, 0)).toThrow('boom');
});
it('state копируется в текст: поздние изменения объекта не меняют сохранённое', () => {
  const s = createSaveSlots(fakeStorage());
  const state = { coins: 1 };
  s.save(0, state, 1);
  state.coins = 99;
  expect(s.load(0).state).toEqual({ coins: 1 });
});
`,
  demo: `${DRAW}${SLOTS_SCENE}`,
  hints: [
    'Одна внутренняя функция `keyOf(slot)` проверяет номер (`Number.isInteger`, диапазон) и возвращает `prefix + slot`. Зови её первой во всех методах — тогда проверка не забудется.',
    '`save`: `JSON.stringify({ savedAt: now, state })` в `storage.setItem` внутри `try`. В `catch`: если `e.name === \'QuotaExceededError\'` — вернуть `{ ok: false, reason: \'quota\' }`, иначе `throw e`.',
    '`load` и `list` читают через общий помощник: `getItem` → `null` (пусто) или `JSON.parse` в `try` (не JSON — испорчено); запись годна, если это объект с полем `state`. Из него `list` собирает три вида ответа.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что такое слот', text: 'Игрок хочет несколько сохранений: «до босса», «автосохранение», «на всякий случай». Слот — это просто ключ в хранилище: `save:0`, `save:1`, `save:2`. Внутри — JSON с временем записи и состоянием игры. Время нужно меню слотов, чтобы показать «сохранено 12 минут назад».' },
      { title: 'Хранилище как договорённость', text: 'Функция получает не `localStorage`, а любой объект с `getItem`, `setItem`, `removeItem`. Так её можно проверить без браузера (тест подставляет карту в памяти), а в игре — передать `localStorage` или обёртку над IndexedDB с теми же методами. Это же причина, по которой в этой среде мы вообще можем её запускать.' },
      { title: 'Квота и испорченные записи', text: '`setItem` бросает `QuotaExceededError`, когда места нет (в `localStorage` обычно около 5 МиБ на источник). Это не «баг»: игра должна сказать «нет места» и оставить прежнее сохранение целым — запись не изменила хранилище. Чтение, наоборот, никогда не бросает: пустой слот — `null`, битый — тоже `null`, но `list` помечает его `corrupt`, чтобы меню показало «повреждено», а не «пусто».', code: 'try {\n  storage.setItem(key, JSON.stringify({ savedAt: now, state }));\n} catch (e) {\n  if (e && e.name === \'QuotaExceededError\') return { ok: false, reason: \'quota\' };\n  throw e;\n}' },
      { title: 'Почему чужие ошибки пробрасываем', text: 'Если `setItem` упал по другой причине (в приватном режиме или при запрете доступа к хранилищу), проглотить ошибку значит сказать игроку «сохранено» там, где ничего не сохранилось. Поэтому ловим только квоту, остальное — наверх.' },
    ],
    mistakes: [
      'Поймать любую ошибку и вернуть `{ ok: false, reason: \'quota\' }`: игрок увидит «нет места» при запрещённом хранилище.',
      'Вернуть `null` и для пустого, и для испорченного слота в `list`: меню покажет «пусто», а там лежит повреждённая запись — её можно случайно затереть.',
      'Не проверять номер слота: `save(-1, …)` создаст ключ `save:-1`, а `save(\'0\', …)` — ещё один «слот 0» с другим типом ключа.',
      'Сохранять ссылку на объект `state` до записи (`storage` = объект в памяти): позднейшие изменения игры «просочатся» в сохранённое. JSON-текст — копия.',
    ],
  },
});

// ---------- Предсказание и квизы ----------

export const jsonPredict = predict({
  id: 'game-assets-json-predict',
  level: 'M',
  code: `
const hero = { name: 'Лиса', hp: 90, tags: new Set(['fox']), hit: undefined, speed: NaN, onDie() {}, pos: { x: 1, y: 2 } };

console.log(JSON.stringify(hero));
console.log(JSON.stringify([undefined, NaN]));
console.log(JSON.parse(JSON.stringify(hero)).tags instanceof Set);
console.log(typeof JSON.parse(JSON.stringify(hero)).onDie);
`,
  expected: ['{"name":"Лиса","hp":90,"tags":{},"speed":null,"pos":{"x":1,"y":2}}', '[null,null]', 'false', 'undefined'],
});

export const progressQuiz = quiz({
  id: 'game-assets-progress-quiz',
  level: 'M',
  question: 'Экран загрузки показывает «готово файлов / всего». Файлов пять: четыре по 100 КБ и музыка на 20 МБ. Полоска дошла до 80 % и стоит там почти минуту. Что происходит и как исправить?',
  options: [
    { text: 'Четыре лёгких файла готовы, а тяжёлый ещё качается: по штукам 4 / 5 = 80 %, по весу всего около 2 %. Считать долю по весу (размеры из манифеста), а лучше добавить скачанную часть идущих файлов', correct: true, explain: 'Полоска «по штукам» не знает, сколько весит файл. Вес из манифеста (400 из 20 400 КБ ≈ 2 %) честнее; ещё лучше — читать поток и учитывать частично скачанное.' },
    { text: 'Загрузчик завис: надо перезапустить загрузку, когда полоска долго стоит', explain: 'Загрузчик не завис — музыка просто большая. Перезапуск начнёт качать её заново.' },
    { text: 'Нужно грузить все файлы по одному, тогда полоска будет двигаться плавно', explain: 'Последовательная загрузка замедлит всё и не решит проблему: полоска всё равно не знает о размерах.' },
    { text: 'Нужно убрать музыку из загрузки: полоска по штукам тогда дойдёт до 100 %', explain: 'Музыка нужна игре. Это скрывает симптом, а не причину; игроку всё равно надо дождаться тяжёлого файла.' },
  ],
});

export const storageQuiz = quiz({
  id: 'game-assets-storage-quiz',
  level: 'M',
  question: 'Игра хранит прогресс игрока (около 2 КБ JSON) и три пользовательских уровня, каждый по 1,5 МБ. Где разумно хранить?',
  options: [
    { text: 'Прогресс — в `localStorage` (мало, читается один раз при старте); уровни — в IndexedDB (большие данные, асинхронные операции, не блокируют кадр)', correct: true, explain: '`localStorage` синхронный и ограничен примерно 5 МиБ на источник: запись 4,5 МБ уровней зависнет на кадр и может упереться в квоту. IndexedDB асинхронна, хранит большие значения (в том числе `Blob` и `ArrayBuffer`) и имеет квоту, зависящую от диска.' },
    { text: 'Всё в `localStorage`, одной строкой', explain: '4,5 МБ почти исчерпывают квоту, а запись такой строки блокирует главный поток — кадры пропадут.' },
    { text: 'Всё в cookie', explain: 'Cookie уходят на сервер с каждым запросом, а их размер ограничен несколькими килобайтами — для сохранений не подходят.' },
    { text: 'Ничего не хранить: игрок начнёт заново', explain: 'Потеря сохранения — одна из самых болезненных ошибок игры.' },
  ],
});
