import { exercise, playground, predict, quiz } from '../../src/data/types';

// В среде `game` (воркер, happy-dom) Web Audio нет: `AudioContext` недоступен. Поэтому и песочницы, и задачи урока — МОДЕЛИ звука:
// числа громкости, панорамы и очереди голосов; звук настоящий получится, когда эти числа попадут в `GainNode.gain.value`,
// `StereoPannerNode.pan.value` и `playbackRate.value` (код с `new AudioContext()` в уроке — блоки без запуска).

const DRAW = `
function drawBg() { ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height); }
function drawText(lines, x = 10, y = 18, color = '#e2e8f0') {
  ctx.font = '11px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = color;
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * 14));
}
function drawDot(p, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); }
function drawRing(p, r, color) { ctx.strokeStyle = color; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke(); }
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function damp(a, b, lambda, dt) { return b + (a - b) * Math.exp(-lambda * dt); }
`;

// ---------- Решения задач (они же — «готовые» функции в песочницах) ----------

const AUDIO_MATH = `
function dbToGain(db) {
  return Math.pow(10, db / 20);
}
function gainToDb(gain) {
  return gain <= 0 ? -Infinity : 20 * Math.log10(gain);
}
function semitoneRate(n) {
  return Math.pow(2, n / 12);
}
`;

const DIST_FN = `
function distanceGain(model, d, opts = {}) {
  const { ref = 1, max = 10000, rolloff = 1 } = opts;
  if (model === 'linear') {
    const r = Math.min(ref, max), m = Math.max(ref, max);
    if (r === m) return 1 - rolloff;
    return 1 - rolloff * (Math.max(Math.min(d, m), r) - r) / (m - r);
  }
  if (model === 'inverse') {
    if (ref === 0) return 0;
    return ref / (ref + rolloff * (Math.max(d, ref) - ref));
  }
  if (model === 'exponential') {
    if (ref === 0) return 0;
    return Math.pow(Math.max(d, ref) / ref, -rolloff);
  }
  throw new Error('Неизвестная модель: ' + model);
}
`;

const PAN_FN = `
function stereoPan(pan) {
  const p = Math.max(-1, Math.min(1, pan));
  const x = (p + 1) / 2;
  return { left: Math.cos((x * Math.PI) / 2), right: Math.sin((x * Math.PI) / 2) };
}
function panFromX(sourceX, listenerX, spread) {
  return Math.max(-1, Math.min(1, (sourceX - listenerX) / spread));
}
`;

const MIXER_FN = `
function createMixer(initial) {
  const volume = { master: 1, ...initial };
  const muted = {};
  const has = (name) => Object.prototype.hasOwnProperty.call(volume, name);
  const check = (name) => { if (!has(name)) throw new Error('Неизвестная шина: ' + name); };
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  for (const k of Object.keys(volume)) volume[k] = clamp01(volume[k]);
  const own = (name) => (muted[name] ? 0 : volume[name]);
  function gain(name) {
    check(name);
    return name === 'master' ? own('master') : own(name) * own('master');
  }
  return {
    setVolume(name, v) { check(name); volume[name] = clamp01(v); },
    setMuted(name, isMuted) { check(name); muted[name] = !!isMuted; },
    volume(name) { check(name); return volume[name]; },
    gain,
    sourceGain(name, g) { return g * gain(name); },
  };
}
`;

const VOICE_FN = `
function createVoicePool(max) {
  let voices = [];   // по порядку старта: { id, priority, start, end }
  const purge = (now) => { voices = voices.filter((v) => v.end > now); };
  return {
    play(id, priority, now, duration) {
      purge(now);
      if (max <= 0) return { started: false, stolen: null };
      let stolen = null;
      if (voices.length >= max) {
        let victim = voices[0];
        for (const v of voices) if (v.priority < victim.priority) victim = v;   // строго меньше: при равных остаётся первый — самый старый
        if (victim.priority > priority) return { started: false, stolen: null };
        voices = voices.filter((v) => v !== victim);
        stolen = victim.id;
      }
      voices.push({ id, priority, start: now, end: now + duration });
      return { started: true, stolen };
    },
    stop(id) { voices = voices.filter((v) => v.id !== id); },
    active(now) { purge(now); return voices.map((v) => v.id); },
  };
}
`;

const AUDIO_MANAGER = `
function createAudioManager(ctx) {
  let queue = [];
  return {
    play(name) {
      if (ctx.state === 'running') ctx.start(name);
      else queue.push(name);
    },
    async unlock() {
      if (ctx.state !== 'running') await ctx.resume();
      const waiting = queue;
      queue = [];
      for (const name of waiting) ctx.start(name);
    },
  };
}
`;

// ---------- Сцены ----------

const DB_SCENE = `
// Мышь по горизонтали — громкость в децибелах от −60 до 0 (без мыши ползунок ездит сам). Сверху — шкала дБ: деления равноудалены.
// Полоса «gain» — то же число как множитель амплитуды (0…1): у левого края она почти невидима. Внизу — волна с этой амплитудой.
let t = 0;
const X0 = 20, X1 = width - 20;
runGame({
  update(dt) { t += dt; },
  draw() {
    const db = mouse.x > 0 ? -60 + 60 * clamp((mouse.x - X0) / (X1 - X0), 0, 1) : -60 + 60 * (0.5 + 0.5 * Math.sin(t * 0.6 - 1.5));
    const g = dbToGain(db);
    drawBg();
    ctx.strokeStyle = '#475569'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(X0, 58); ctx.lineTo(X1, 58); ctx.stroke();
    for (const d of [-60, -40, -20, -12, -6, 0]) {
      const x = X0 + ((d + 60) / 60) * (X1 - X0);
      ctx.beginPath(); ctx.moveTo(x, 52); ctx.lineTo(x, 64); ctx.stroke();
      ctx.fillStyle = '#94a3b8'; ctx.font = '10px monospace'; ctx.textAlign = 'center'; ctx.fillText(d + ' дБ', x, 78);
    }
    const mx = X0 + ((db + 60) / 60) * (X1 - X0);
    drawDot({ x: mx, y: 58 }, 6, '#facc15');
    ctx.fillStyle = '#1e293b'; ctx.fillRect(X0, 100, X1 - X0, 14);
    ctx.fillStyle = '#22c55e'; ctx.fillRect(X0, 100, g * (X1 - X0), 14);
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.beginPath();
    for (let x = X0; x <= X1; x += 2) { const y = 205 - g * 55 * Math.sin(x * 0.12); if (x === X0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
    ctx.stroke();
    drawText(['громкость ' + db.toFixed(1) + ' дБ  →  gain = 10^(' + db.toFixed(1) + ' / 20) = ' + g.toFixed(4), 'gainToDb обратно: ' + gainToDb(g).toFixed(1) + ' дБ'], 10, 16, '#f8fafc');
    drawText(['gain (длина полосы)'], X0, 130, '#94a3b8');
  },
});
`;

const PITCH_SCENE = `
// Высота звука: playbackRate = 2^(n / 12). Сверху — исходный «шаг» (8 колебаний), снизу — тот же звук с выбранным числом полутонов:
// колебаний столько же, но они сжаты (rate > 1) или растянуты (rate < 1), поэтому и выше / ниже, и короче / длиннее.
// Стрелки ← → — полутон; без них n ездит сам. Так «размазывают» повторяющиеся шаги и выстрелы.
let n = 0, t = 0, manual = false;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight') { n = Math.min(12, n + 1); manual = true; }
  if (e.code === 'ArrowLeft') { n = Math.max(-12, n - 1); manual = true; }
});
function clip(y, len, label) {
  ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.beginPath();
  for (let i = 0; i <= 200; i++) {
    const u = i / 200, x = 20 + u * len;
    const yy = y - 28 * Math.sin(u * 8 * Math.PI * 2) * (1 - u);
    if (i === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
  }
  ctx.stroke();
  drawText([label], 20, y + 44, '#94a3b8');
}
runGame({
  update(dt) { t += dt; if (!manual) n = Math.round(12 * Math.sin(t * 0.7)); },
  draw() {
    const rate = semitoneRate(n);
    drawBg();
    clip(100, 400, 'исходный звук: 440 Гц, 1.00 с');
    clip(205, 400 / rate, 'rate = ' + rate.toFixed(4) + ': ' + (440 * rate).toFixed(0) + ' Гц, ' + (1 / rate).toFixed(2) + ' с');
    drawText(['полутонов n = ' + n + '   rate = 2^(' + n + ' / 12) = ' + rate.toFixed(4), '← → — менять n'], 10, 16, '#f8fafc');
  },
});
`;

const SPATIAL_SCENE = `
// Вид сверху. Источник звука — в центре (оранжевый). Слушатель — мышь (без мыши он ходит по эллипсу). Кольца: refDistance = 30
// (внутри — полная громкость) и maxDistance = 200 (дальше линейная модель молчит). Внизу слева — множитель громкости трёх моделей
// по расстоянию (1 / 2 / 3 — выбрать, её число идёт дальше); справа — левый и правый канал после панорамы и расстояния.
const SRC = { x: 240, y: 135 };
const OPTS = { ref: 30, max: 200, rolloff: 1 };
const MODELS = ['inverse', 'linear', 'exponential'];
let sel = 0, t = 0;
addEventListener('keydown', (e) => {
  if (e.code === 'Digit1') sel = 0; if (e.code === 'Digit2') sel = 1; if (e.code === 'Digit3') sel = 2;
});
runGame({
  update(dt) { t += dt; },
  draw() {
    const L = mouse.x > 0 ? { x: mouse.x, y: mouse.y } : { x: 240 + 170 * Math.cos(t * 0.5), y: 135 + 95 * Math.sin(t * 0.8) };
    const d = Math.hypot(L.x - SRC.x, L.y - SRC.y);
    const gains = MODELS.map((m) => distanceGain(m, d, OPTS));
    const pan = panFromX(SRC.x, L.x, 200);
    const ch = stereoPan(pan);
    drawBg();
    drawRing(SRC, OPTS.ref, '#22c55e'); drawRing(SRC, OPTS.max, '#475569');
    ctx.strokeStyle = '#334155'; ctx.beginPath(); ctx.moveTo(L.x, L.y); ctx.lineTo(SRC.x, SRC.y); ctx.stroke();
    drawDot(SRC, 8, '#f97316'); drawDot(L, 6, '#38bdf8');
    ctx.fillStyle = '#38bdf8'; ctx.font = '10px monospace'; ctx.fillText('слушатель', L.x + 9, L.y + 4);
    gains.forEach((g, i) => {
      const y = height - 56 + i * 14;
      ctx.fillStyle = '#1e293b'; ctx.fillRect(10, y, 120, 10);
      ctx.fillStyle = i === sel ? '#22c55e' : '#64748b'; ctx.fillRect(10, y, 120 * g, 10);
      ctx.fillStyle = '#94a3b8'; ctx.font = '10px monospace'; ctx.fillText((i + 1) + ' ' + MODELS[i] + ' ' + g.toFixed(3), 136, y + 9);
    });
    const g = gains[sel];
    [['L', ch.left * g, 330], ['R', ch.right * g, 390]].forEach(([name, v, x]) => {
      ctx.fillStyle = '#1e293b'; ctx.fillRect(x, height - 70, 24, 56);
      ctx.fillStyle = '#facc15'; ctx.fillRect(x, height - 14 - 56 * v, 24, 56 * v);
      ctx.fillStyle = '#94a3b8'; ctx.fillText(name + ' ' + v.toFixed(2), x - 2, height - 4);
    });
    drawText(['расстояние ' + d.toFixed(0) + '   pan = ' + pan.toFixed(2) + '  (источник ' + (pan > 0.05 ? 'справа' : pan < -0.05 ? 'слева' : 'впереди') + ')', 'модель: ' + MODELS[sel] + '   1 / 2 / 3'], 10, 16, '#f8fafc');
  },
});
`;

const MIXER_SCENE = `
// Три шины: music, sfx и master. Музыка — ровная волна, эффект — выстрелы (сами каждые 1.4 с, пробел или щелчок — ещё).
// M / S — заглушить музыку / эффекты, ↑ ↓ — громкость master, D — «ducking»: пока слышен выстрел, музыка плавно тише
// (быстро вниз, медленно обратно — то же setTargetAtTime / damp, что и камера в 43/13). Красная рамка — сумма больше 1: «клиппинг».
const mixer = createMixer({ music: 0.8, sfx: 1 });
let t = 0, sinceShot = 0.7, shot = 0, duck = true, duckGain = 1, master = 1;
function fire() { shot = 1; sinceShot = 0; }
addEventListener('keydown', (e) => {
  if (e.code === 'Space') fire();
  if (e.code === 'KeyM') mixer.setMuted('music', mixer.gain('music') > 0);
  if (e.code === 'KeyS') mixer.setMuted('sfx', mixer.gain('sfx') > 0);
  if (e.code === 'KeyD') duck = !duck;
  if (e.code === 'ArrowUp') { master = clamp(master + 0.1, 0, 1); mixer.setVolume('master', master); }
  if (e.code === 'ArrowDown') { master = clamp(master - 0.1, 0, 1); mixer.setVolume('master', master); }
});
addEventListener('mousedown', fire);
runGame({
  update(dt) {
    t += dt; sinceShot += dt;
    if (sinceShot > 1.4) fire();
    shot = damp(shot, 0, 7, dt);
    const target = duck && shot > 0.3 ? 0.35 : 1;
    duckGain = damp(duckGain, target, target < duckGain ? 25 : 3, dt);
  },
  draw() {
    const music = (0.55 + 0.25 * Math.sin(t * 9)) * duckGain;
    const mOut = mixer.sourceGain('music', music), sOut = mixer.sourceGain('sfx', shot);
    const sum = mOut + sOut;
    drawBg();
    const cols = [
      ['music', music, mixer.gain('music'), '#8b5cf6'],
      ['sfx', shot, mixer.gain('sfx'), '#f59e0b'],
    ];
    cols.forEach(([name, raw, g, color], i) => {
      const x = 40 + i * 110;
      ctx.fillStyle = '#1e293b'; ctx.fillRect(x, 50, 36, 140);
      ctx.fillStyle = color; ctx.fillRect(x, 190 - 140 * raw * g, 36, 140 * raw * g);
      ctx.fillStyle = '#94a3b8'; ctx.font = '10px monospace'; ctx.fillText(name, x, 205); ctx.fillText('× ' + g.toFixed(2), x, 218);
    });
    ctx.fillStyle = '#1e293b'; ctx.fillRect(300, 50, 60, 140);
    ctx.fillStyle = sum > 1 ? '#ef4444' : '#22c55e'; ctx.fillRect(300, 190 - 140 * Math.min(1, sum), 60, 140 * Math.min(1, sum));
    if (sum > 1) { ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.strokeRect(298, 48, 64, 144); }
    ctx.fillStyle = '#94a3b8'; ctx.fillText('выход ' + sum.toFixed(2), 300, 205); ctx.fillText('master ' + mixer.gain('master').toFixed(2), 300, 218);
    drawText(['ducking: ' + (duck ? 'вкл' : 'выкл') + '   множитель музыки ' + duckGain.toFixed(2), 'M S D ↑ ↓ пробел / клик'], 10, 16, '#f8fafc');
  },
});
`;

const VOICE_SCENE = `
// Пул из 4 голосов. Каждые 0.35 с «звук» с приоритетом 1–3 (псевдослучайно, но одинаково при каждом запуске), живёт 2 с.
// Пробел или клик — «босс» с приоритетом 3. Полный пул: слабейший (при равенстве — самый старый) вытесняется, если не важнее нового;
// иначе новый звук отброшен. Внизу — счётчики.
const pool = createVoicePool(4);
const info = {};   // id -> { priority, start, dur }
let t = 0, next = 0, seed = 7, nid = 1;
const count = { started: 0, stolen: 0, rejected: 0 };
let flash = '', flashT = 0;
function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
function spawn(priority) {
  const id = 'v' + nid++;
  const r = pool.play(id, priority, t, 2);
  if (r.started) { info[id] = { priority, start: t, dur: 2 }; count.started++; if (r.stolen) { count.stolen++; flash = id + ' вытеснил ' + r.stolen; flashT = 1; } }
  else { count.rejected++; flash = id + ' (приоритет ' + priority + ') отброшен'; flashT = 1; }
}
addEventListener('keydown', (e) => { if (e.code === 'Space') spawn(3); });
addEventListener('mousedown', () => spawn(3));
const COLORS = ['', '#64748b', '#38bdf8', '#f59e0b'];
runGame({
  update(dt) {
    t += dt; flashT -= dt; next -= dt;
    if (next <= 0) { next = 0.35; spawn(1 + Math.floor(rnd() * 3)); }
  },
  draw() {
    drawBg();
    const ids = pool.active(t);
    for (let i = 0; i < 4; i++) {
      const y = 50 + i * 36;
      ctx.fillStyle = '#1e293b'; ctx.fillRect(20, y, 440, 28);
      const id = ids[i];
      if (id) {
        const v = info[id], left = Math.max(0, 1 - (t - v.start) / v.dur);
        ctx.fillStyle = COLORS[v.priority]; ctx.fillRect(20, y, 440 * left, 28);
        ctx.fillStyle = '#0b0e14'; ctx.font = '11px monospace'; ctx.fillText(id + '  приоритет ' + v.priority, 28, y + 18);
      }
    }
    drawText(['занято голосов: ' + ids.length + ' из 4   (цвет = приоритет: серый 1, голубой 2, жёлтый 3)'], 10, 16, '#f8fafc');
    drawText(['запущено ' + count.started + '   вытеснено ' + count.stolen + '   отброшено ' + count.rejected], 10, height - 28, '#94a3b8');
    if (flashT > 0) drawText([flash], 10, height - 12, '#facc15');
  },
});
`;

const AUTOPLAY_SCENE = `
// Страница только что открылась: AudioContext создан до жеста и стоит в состоянии suspended. Игра просит звуки каждые 0.8 с.
// Клик или пробел — «жест пользователя»: вызывается manager.unlock(); resume() в модели завершается через 0.3 с.
// Зелёная строка — звук реально сыграл, красная — ушёл «в тишину» (контекст не running, звук потерян).
const ctxA = {
  state: 'suspended', log: [], resumeAt: 0, resolve: null, started: 0,
  start(name) { this.log.unshift({ name, ok: this.state === 'running', t: now }); if (this.log.length > 8) this.log.pop(); if (this.state === 'running') this.started++; },
  resume() { return new Promise((res) => { this.resolve = res; this.resumeAt = now + 0.3; }); },
};
let now = 0, nextSound = 0.4, n = 0;
const manager = createAudioManager(ctxA);
const NAMES = ['музыка', 'шаг', 'выстрел', 'шаг', 'монета'];
function gesture() { manager.unlock(); }
addEventListener('mousedown', gesture);
addEventListener('keydown', (e) => { if (e.code === 'Space') gesture(); });
runGame({
  update(dt) {
    now += dt; nextSound -= dt;
    if (ctxA.resolve && now >= ctxA.resumeAt) { ctxA.state = 'running'; const r = ctxA.resolve; ctxA.resolve = null; r(); }
    if (nextSound <= 0) { nextSound = 0.8; manager.play(NAMES[n++ % NAMES.length]); }
  },
  draw() {
    drawBg();
    const run = ctxA.state === 'running';
    ctx.fillStyle = run ? '#14532d' : '#7f1d1d'; ctx.fillRect(20, 40, 440, 34);
    drawText(['AudioContext.state = ' + ctxA.state + (run ? '' : '   ← жеста ещё не было: клик или пробел')], 28, 61, '#f8fafc');
    ctxA.log.forEach((l, i) => drawText([l.t.toFixed(1) + ' c  ' + l.name + (l.ok ? '  сыграл' : '  ПОТЕРЯН (контекст не running)')], 28, 100 + i * 18, l.ok ? '#4ade80' : '#f87171'));
    drawText(['сыграно: ' + ctxA.started], 10, height - 10, '#94a3b8');
  },
});
`;

// ---------- Песочницы ----------

export const dbLab = playground({
  id: 'game-audio-db-lab',
  title: 'Децибелы и gain: равные шаги по шкале дБ — разные по амплитуде',
  env: 'game',
  code: `${DRAW}${AUDIO_MATH}${DB_SCENE}`,
  size: [480, 270],
});

export const pitchLab = playground({
  id: 'game-audio-pitch-lab',
  title: 'Высота звука: playbackRate = 2^(n/12)',
  env: 'game',
  code: `${DRAW}${AUDIO_MATH}${PITCH_SCENE}`,
  size: [480, 270],
});

export const spatialLab = playground({
  id: 'game-audio-spatial-lab',
  title: 'Звук в пространстве: расстояние (3 модели) и панорама',
  env: 'game',
  code: `${DRAW}${DIST_FN}${PAN_FN}${SPATIAL_SCENE}`,
  size: [480, 270],
});

export const mixerLab = playground({
  id: 'game-audio-mixer-lab',
  title: 'Микшер: шины, master, ducking и «клиппинг»',
  env: 'game',
  code: `${DRAW}${MIXER_FN}${MIXER_SCENE}`,
  size: [480, 270],
});

export const voiceLab = playground({
  id: 'game-audio-voice-lab',
  title: 'Пул голосов: лимит одновременных звуков и вытеснение',
  env: 'game',
  code: `${DRAW}${VOICE_FN}${VOICE_SCENE}`,
  size: [480, 270],
});

// ---------- Задачи ----------

export const audioMathTask = exercise({
  id: 'game-audio-math',
  title: 'dbToGain, gainToDb и semitoneRate: числа громкости и высоты',
  level: 'J',
  env: 'game',
  starter: `
// Три перевода, которые нужны в любой игре со звуком.
//  dbToGain(db)       — громкость в децибелах → множитель амплитуды (то, что кладут в gain.value): gain = 10^(db / 20).
//                        0 дБ → 1, −6 дБ → 0.501 (вдвое тише по амплитуде), −20 дБ → 0.1, −∞ → 0.
//  gainToDb(gain)     — обратно: db = 20 · log10(gain). gain = 1 → 0 дБ, 0.1 → −20 дБ; для gain ≤ 0 вернуть −Infinity (тишина).
//  semitoneRate(n)    — на сколько полутонов изменить высоту → playbackRate: rate = 2^(n / 12). 12 полутонов (октава) → 2, −12 → 0.5.
function dbToGain(db) {
  return 1;
}
function gainToDb(gain) {
  return 0;
}
function semitoneRate(n) {
  return 1;
}
`,
  solution: AUDIO_MATH,
  tests: `
it('dbToGain: 0 дБ — множитель 1', () => {
  expect(dbToGain(0)).toBeCloseTo(1, 9);
});
it('dbToGain: −20 дБ — 0.1, −40 дБ — 0.01, −60 дБ — 0.001', () => {
  expect(dbToGain(-20)).toBeCloseTo(0.1, 9);
  expect(dbToGain(-40)).toBeCloseTo(0.01, 9);
  expect(dbToGain(-60)).toBeCloseTo(0.001, 9);
});
it('dbToGain: −6 дБ ≈ 0.5012, −12 дБ ≈ 0.2512 (вдвое тише по амплитуде за каждые −6)', () => {
  expect(dbToGain(-6)).toBeCloseTo(0.5012, 4);
  expect(dbToGain(-12)).toBeCloseTo(0.2512, 4);
});
it('dbToGain: +6 дБ ≈ 1.9953 — громче исходного', () => {
  expect(dbToGain(6)).toBeCloseTo(1.9953, 4);
});
it('dbToGain: децибелы складываются, множители перемножаются', () => {
  expect(dbToGain(-6) * dbToGain(-14)).toBeCloseTo(dbToGain(-20), 9);
});
it('dbToGain(−Infinity) — полная тишина, 0', () => {
  expect(dbToGain(-Infinity)).toBe(0);
});
it('gainToDb: 1 → 0, 0.1 → −20, 0.5 → −6.02, 2 → +6.02', () => {
  expect(gainToDb(1)).toBeCloseTo(0, 9);
  expect(gainToDb(0.1)).toBeCloseTo(-20, 9);
  expect(gainToDb(0.5)).toBeCloseTo(-6.0206, 4);
  expect(gainToDb(2)).toBeCloseTo(6.0206, 4);
});
it('gainToDb: 0 и отрицательные — тишина, −Infinity', () => {
  expect(gainToDb(0)).toBe(-Infinity);
  expect(gainToDb(-0.3)).toBe(-Infinity);
});
it('dbToGain и gainToDb — обратные друг другу', () => {
  for (const db of [-60, -33.3, -12, -3, 0, 4.5]) expect(gainToDb(dbToGain(db))).toBeCloseTo(db, 9);
});
it('semitoneRate: 0 → 1, 12 → 2, −12 → 0.5, 24 → 4', () => {
  expect(semitoneRate(0)).toBeCloseTo(1, 9);
  expect(semitoneRate(12)).toBeCloseTo(2, 9);
  expect(semitoneRate(-12)).toBeCloseTo(0.5, 9);
  expect(semitoneRate(24)).toBeCloseTo(4, 9);
});
it('semitoneRate: 1 полутон ≈ 1.0595, 7 полутонов (квинта) ≈ 1.4983', () => {
  expect(semitoneRate(1)).toBeCloseTo(1.0595, 4);
  expect(semitoneRate(7)).toBeCloseTo(1.4983, 4);
});
it('semitoneRate: два шага по 5 и 7 полутонов = один шаг на 12 (отношения перемножаются)', () => {
  expect(semitoneRate(5) * semitoneRate(7)).toBeCloseTo(semitoneRate(12), 9);
});
`,
  demo: `${DRAW}${DB_SCENE}`,
  hints: [
    '`dbToGain`: возведи 10 в степень `db / 20` — `Math.pow(10, db / 20)`. Проверка на числах: −20 / 20 = −1, 10⁻¹ = 0,1.',
    '`gainToDb` — обратная операция: `20 * Math.log10(gain)`. `Math.log10(0)` даёт `−Infinity`, а `Math.log10` от отрицательного — `NaN`, поэтому случай `gain <= 0` разбери отдельно.',
    '`semitoneRate`: каждый полутон — множитель `2^(1/12)`, значит `n` полутонов — `Math.pow(2, n / 12)`. Для n = 12 получается ровно `2`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем два набора чисел', text: 'В `GainNode.gain.value` кладут множитель амплитуды (1 — как есть, 0,5 — вдвое меньше размах волны). А человек слышит «на сколько тише» не по разности размахов, а по их отношению — отсюда децибелы: каждые −20 дБ — это в 10 раз меньший множитель.' },
      { title: 'dbToGain', text: 'Децибел измеряет отношение: `дБ = 20 · log10(gain)`. Обратное действие — степень десяти. −20 дБ: `10^(−20/20) = 10^−1 = 0,1`; −6 дБ: `10^(−0,3) = 0,5012`.', code: 'return Math.pow(10, db / 20);' },
      { title: 'gainToDb и тишина', text: 'Логарифм нуля — минус бесконечность: «бесконечно тихо». `Math.log10(0)` как раз `−Infinity`, но для отрицательных `gain` вышло бы `NaN`. Так как громкость не бывает отрицательной, все `gain ≤ 0` сводим к тишине явно.', code: 'return gain <= 0 ? -Infinity : 20 * Math.log10(gain);' },
      { title: 'semitoneRate', text: 'Октава (12 полутонов) — это удвоение частоты. Все полутоны равны по отношению, поэтому один полутон — `2^(1/12) = 1,0595`, а `n` полутонов — `2^(n/12)`. Именно эту `playbackRate` кладут в `AudioBufferSourceNode`.', code: 'return Math.pow(2, n / 12);' },
    ],
    mistakes: [
      'Делить на 10 вместо 20: `10^(db/10)` — это формула для мощности. Для амплитуды (а `gain` — амплитуда) нужно 20. Тест на −6 дБ ≈ 0,5012 это проверяет.',
      'Использовать `Math.log` (натуральный) вместо `Math.log10`: ответы выйдут в 2,3 раза больше.',
      'Не обработать `gain = 0`: вернётся `−Infinity` случайно и «работает», а для `gain < 0` придёт `NaN`, который потом попадёт в `gain.value`.',
    ],
  },
});

export const distanceGainTask = exercise({
  id: 'game-audio-distance-gain',
  title: 'distanceGain: громкость по расстоянию (три модели из Web Audio)',
  level: 'M',
  env: 'game',
  starter: `
// distanceGain(model, d, opts) — множитель громкости (0…1) для источника на расстоянии d от слушателя. Те же три модели и те же
// формулы, что у PannerNode в Web Audio. opts = { ref, max, rolloff }, по умолчанию ref = 1, max = 10000, rolloff = 1.
//   ref — «опорное расстояние»: ближе — полная громкость (1).   f = rolloff — «крутизна» спада.
//   'inverse'     — ref / (ref + f · (max(d, ref) − ref)).            При ref = 0 — 0.
//   'linear'      — 1 − f · (clamp(d, ref, max) − ref) / (max − ref). Расстояние зажато между ref и max. Если ref > max — поменять
//                    их местами; если ref равно max — вернуть 1 − f.
//   'exponential' — (max(d, ref) / ref) ^ (−f).                       При ref = 0 — 0.
// Любая другая модель — бросить Error('Неизвестная модель: …').
// Пример: inverse, ref = 1, f = 1: d = 1 → 1, d = 2 → 0.5, d = 4 → 0.25 (вдвое дальше — вдвое тише, это −6 дБ).
function distanceGain(model, d, opts = {}) {
  return 1;
}
`,
  solution: DIST_FN,
  tests: `
const close = (a, b) => expect(a).toBeCloseTo(b, 9);

it('inverse (ref 1, rolloff 1): d = 1 → 1, 2 → 0.5, 4 → 0.25, 100 → 0.01', () => {
  close(distanceGain('inverse', 1), 1); close(distanceGain('inverse', 2), 0.5);
  close(distanceGain('inverse', 4), 0.25); close(distanceGain('inverse', 100), 0.01);
});
it('inverse: ближе опорного расстояния громкость не растёт — всегда 1', () => {
  close(distanceGain('inverse', 0, { ref: 50 }), 1); close(distanceGain('inverse', 49, { ref: 50 }), 1);
});
it('inverse с ref 50: d = 100 → 50 / (50 + 50) = 0.5; d = 150 → 0.333', () => {
  close(distanceGain('inverse', 100, { ref: 50 }), 0.5); close(distanceGain('inverse', 150, { ref: 50 }), 1 / 3);
});
it('inverse: rolloff 2, d = 3 → 1 / (1 + 2 · 2) = 0.2', () => {
  close(distanceGain('inverse', 3, { rolloff: 2 }), 0.2);
});
it('inverse: max для него не используется (d = 1000 при max 100 — всё равно спадает)', () => {
  close(distanceGain('inverse', 1000, { max: 100 }), 1 / 1000);
});
it('inverse: ref = 0 — тишина', () => {
  close(distanceGain('inverse', 5, { ref: 0 }), 0);
});
it('linear (ref 1, max 11): d = 1 → 1, 3 → 0.8, 6 → 0.5, 11 → 0', () => {
  const o = { ref: 1, max: 11 };
  close(distanceGain('linear', 1, o), 1); close(distanceGain('linear', 3, o), 0.8);
  close(distanceGain('linear', 6, o), 0.5); close(distanceGain('linear', 11, o), 0);
});
it('linear: за пределами [ref, max] расстояние зажимается: ближе — 1, дальше — 1 − f', () => {
  const o = { ref: 10, max: 20 };
  close(distanceGain('linear', 3, o), 1); close(distanceGain('linear', 500, o), 0);
  close(distanceGain('linear', 500, { ...o, rolloff: 0.5 }), 0.5);
});
it('linear: rolloff 0.5, d = max → 0.5; d = середина → 0.75', () => {
  close(distanceGain('linear', 11, { ref: 1, max: 11, rolloff: 0.5 }), 0.5);
  close(distanceGain('linear', 6, { ref: 1, max: 11, rolloff: 0.5 }), 0.75);
});
it('linear: ref = max — вернуть 1 − f (деления на ноль нет)', () => {
  close(distanceGain('linear', 7, { ref: 5, max: 5 }), 0);
  close(distanceGain('linear', 7, { ref: 5, max: 5, rolloff: 0.25 }), 0.75);
});
it('linear: если ref > max, они меняются местами (ref 20, max 10, d = 15 → 0.5)', () => {
  close(distanceGain('linear', 15, { ref: 20, max: 10 }), 0.5);
});
it('exponential (ref 1, rolloff 1): d = 4 → 0.25; rolloff 2, d = 2 → 0.25; ближе ref — 1', () => {
  close(distanceGain('exponential', 4), 0.25);
  close(distanceGain('exponential', 2, { rolloff: 2 }), 0.25);
  close(distanceGain('exponential', 0.3, { ref: 2 }), 1);
});
it('exponential: ref 30, d = 90, rolloff 1 → 1 / 3; ref = 0 — тишина', () => {
  close(distanceGain('exponential', 90, { ref: 30 }), 1 / 3);
  close(distanceGain('exponential', 90, { ref: 0 }), 0);
});
it('неизвестная модель — ошибка', () => {
  expect(() => distanceGain('cubic', 5)).toThrow(/cubic/);
});
it('опции не нужны: функция работает с умолчаниями и ничего не меняет в opts', () => {
  const o = { ref: 5, max: 50, rolloff: 1 };
  const before = JSON.stringify(o);
  distanceGain('linear', 20, o);
  expect(JSON.stringify(o)).toBe(before);
  close(distanceGain('inverse', 2), 0.5);
});
`,
  demo: `${DRAW}${PAN_FN}${SPATIAL_SCENE}`,
  hints: [
    'Начни с `inverse` — это одна строка по формуле. Чтобы «ближе ref — 1», не пиши `if`: возьми `Math.max(d, ref)` — при `d < ref` разность `max(d, ref) − ref` обращается в 0, и дробь равна 1.',
    '`linear`: сначала поменяй `ref` и `max` местами при необходимости (`Math.min` / `Math.max`), потом зажми `d` между ними, потом дробь. Отдельно обработай случай `r === m`, чтобы не делить на ноль.',
    '`exponential`: `Math.pow(Math.max(d, ref) / ref, −rolloff)`. Не забудь про `ref === 0` (деление на ноль) — по спецификации тишина.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что считаем', text: 'Источник звука далеко — тише. Насколько — решают формулой по расстоянию `d`. Три модели из Web Audio отличаются только тем, как быстро громкость падает: `inverse` как в физике (в 2 раза дальше — в 2 раза тише), `linear` доходит до нуля на `max`, `exponential` — степенная кривая.' },
      { title: 'inverse', text: 'Формула `ref / (ref + f · (max(d, ref) − ref))`. Числа: ref = 50, f = 1, d = 100: `100 − 50 = 50`, `50 / (50 + 50) = 0,5`. Если `d ≤ ref`, в скобках 0 и результат `ref / ref = 1`.', code: "if (model === 'inverse') {\n  if (ref === 0) return 0;\n  return ref / (ref + rolloff * (Math.max(d, ref) - ref));\n}" },
      { title: 'linear', text: 'Расстояние зажимают в `[r, m]`, где `r = min(ref, max)`, `m = max(ref, max)` (спецификация сама меняет их местами). Доля пройденного пути `(d − r) / (m − r)` вычитается из единицы, умноженная на `f`. Числа: r = 1, m = 11, d = 6: `(6 − 1) / 10 = 0,5`, `1 − 0,5 = 0,5`.' },
      { title: 'exponential и ошибка', text: '`(max(d, ref) / ref)^(−f)`: ref = 30, d = 90 → `3^−1 = 1/3`. Неизвестная модель — явная ошибка: тихая единица прячет опечатку `\'inverce\'`, а звук «почему-то не затихает».' },
    ],
    mistakes: [
      'Не зажать `d` снизу: при `d < ref` в `inverse` получится громкость больше 1 (звук вблизи «орёт»).',
      'Применить `max` в `inverse` и `exponential`: по спецификации там расстояние сверху не ограничено, `max` работает только в `linear`.',
      'Поделить на `max − ref` при `ref === max`: получается `NaN` или `Infinity` вместо `1 − f`.',
    ],
  },
});

export const panTask = exercise({
  id: 'game-audio-pan',
  title: 'stereoPan и panFromX: панорама равной мощности',
  level: 'M',
  env: 'game',
  starter: `
// stereoPan(pan) — как StereoPannerNode для моно-звука. pan от −1 (весь звук в левое ухо) до +1 (весь в правое); значения вне
// диапазона зажать. Громкости каналов: x = (pan + 1) / 2 (от 0 до 1), left = cos(x · π/2), right = sin(x · π/2). Возвращает { left, right }.
//   pan = 0 → x = 0.5 → left = right = 0.7071;  pan = −1 → { left: 1, right: 0 };  pan = +1 → { left: 0, right: 1 }.
// panFromX(sourceX, listenerX, spread) — какую панораму дать источнику, стоящему в точке sourceX, если слушатель в listenerX:
//   разность (sourceX − listenerX), делённая на spread (расстояние, на котором звук уже целиком в одном ухе), и зажатая в [−1, 1].
//   Источник правее слушателя → положительная панорама (правое ухо).
function stereoPan(pan) {
  return { left: 1, right: 1 };
}
function panFromX(sourceX, listenerX, spread) {
  return 0;
}
`,
  solution: PAN_FN,
  tests: `
const close = (a, b) => expect(a).toBeCloseTo(b, 9);

it('pan 0: оба канала 0.7071 (√2/2)', () => {
  const p = stereoPan(0);
  close(p.left, Math.SQRT1_2); close(p.right, Math.SQRT1_2);
});
it('pan −1: весь звук в левом канале', () => {
  const p = stereoPan(-1);
  close(p.left, 1); close(p.right, 0);
});
it('pan +1: весь звук в правом канале', () => {
  const p = stereoPan(1);
  close(p.left, 0); close(p.right, 1);
});
it('pan 0.5: left 0.3827, right 0.9239', () => {
  const p = stereoPan(0.5);
  close(p.left, 0.3826834323650898); close(p.right, 0.9238795325112867);
});
it('pan −0.5 — зеркально pan 0.5', () => {
  const a = stereoPan(-0.5), b = stereoPan(0.5);
  close(a.left, b.right); close(a.right, b.left);
});
it('мощность постоянна: left² + right² = 1 при любой панораме', () => {
  for (const pan of [-1, -0.8, -0.3, 0, 0.1, 0.6, 1]) {
    const p = stereoPan(pan);
    close(p.left * p.left + p.right * p.right, 1);
  }
});
it('значения вне диапазона зажимаются: −5 как −1, 9 как +1', () => {
  const a = stereoPan(-5), b = stereoPan(9);
  close(a.left, 1); close(a.right, 0); close(b.left, 0); close(b.right, 1);
});
it('panFromX: источник правее слушателя на 60 при spread 240 → 0.25', () => {
  close(panFromX(300, 240, 240), 0.25);
});
it('panFromX: источник левее — отрицательная панорама', () => {
  close(panFromX(120, 240, 240), -0.5);
});
it('panFromX: дальше spread зажимается в ±1', () => {
  close(panFromX(1000, 240, 240), 1); close(panFromX(-1000, 240, 240), -1);
});
it('panFromX: источник ровно на слушателе — 0; слушатель сдвинулся — панорама сдвигается', () => {
  close(panFromX(240, 240, 100), 0);
  close(panFromX(240, 190, 100), 0.5);
});
it('цепочка: источник справа на 120 при spread 240 → pan 0.5 → правый канал громче левого', () => {
  const p = stereoPan(panFromX(360, 240, 240));
  expect(p.right).toBeGreaterThan(p.left);
});
`,
  demo: `${DRAW}${DIST_FN}${SPATIAL_SCENE}`,
  hints: [
    '`stereoPan`: сначала `Math.max(−1, Math.min(1, pan))`, потом `x = (p + 1) / 2`, потом `Math.cos(x * Math.PI / 2)` и `Math.sin(x * Math.PI / 2)`. Проверка: p = 0 → x = 0,5 → угол π/4 → оба равны 0,7071.',
    '`panFromX`: `(sourceX − listenerX) / spread` и зажать в [−1, 1]. Знак — по разности: источник справа → плюс.',
    'Если мощность `left² + right²` не равна 1 — формула неверна: скорее всего, перепутан `cos` и `sin` или забыт `π/2`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем нужна панорама', text: 'Два уха — два канала. Чтобы выстрел справа был слышен справа, правый канал делают громче левого. Вопрос — какими именно числами.' },
      { title: 'Почему не «1 − x» и «x»', text: 'Простая схема `left = 1 − x`, `right = x` в центре даёт 0,5 и 0,5: сумма «мощностей» `0,5² + 0,5² = 0,5` — звук в центре проседает вдвое по мощности (≈ −3 дБ). Тест «мощность постоянна» ловит именно это.' },
      { title: 'Равная мощность', text: 'Берём угол `x · π/2` и `cos` / `sin`: `cos² + sin² = 1` всегда. В центре оба канала `0,7071`, а `0,7071² · 2 = 1`. Звук не «ныряет» при перемещении.', code: 'left: Math.cos(x * Math.PI / 2),\nright: Math.sin(x * Math.PI / 2)' },
      { title: 'От позиции к панораме', text: 'Чем дальше источник сбоку от слушателя, тем больше `|pan|`. Делим разность координат на `spread` (при 240 пикселях звук целиком в одном ухе) и зажимаем: дальше звук «стоит» в одном ухе. Источник на 60 правее: `60 / 240 = 0,25`.', code: 'return Math.max(-1, Math.min(1, (sourceX - listenerX) / spread));' },
    ],
    mistakes: [
      'Забыть зажать `pan`: `stereoPan(2)` даёт `x = 1,5` и `cos` / `sin` вне четверти — каналы с неправильными знаками.',
      'Перепутать знак в `panFromX` (`listenerX − sourceX`): звук справа будет звучать слева.',
      'Использовать градусы вместо радиан: `Math.cos(x * 90)` — это радианы, и ответ случаен.',
    ],
  },
});

export const mixerTask = exercise({
  id: 'game-audio-mixer',
  title: '🔧 createMixer: шины music / sfx и master',
  level: 'S',
  env: 'game',
  starter: `
// Микшер — набор «шин» (групп звуков) с громкостью у каждой плюс общая шина master (по умолчанию 1).
// createMixer({ music: 0.8, sfx: 1 }) → объект с методами:
//   setVolume(name, v)    — громкость шины в [0, 1] (зажать); name может быть и 'master'.
//   setMuted(name, flag)  — заглушить / вернуть шину; сама громкость при этом сохраняется.
//   volume(name)          — сохранённая громкость шины (без учёта mute и master).
//   gain(name)            — итог для шины: свой множитель (0, если шина заглушена) × множитель master (0, если master заглушён).
//                            Для самого 'master' — только его собственный множитель.
//   sourceGain(name, g)   — громкость отдельного звука g в этой шине: g × gain(name).
// Неизвестное имя шины → throw new Error('Неизвестная шина: …') во всех методах. У каждого микшера своё состояние.
// Пример: music 0.8, master 0.5 → gain('music') = 0.4; после setMuted('music', true) → 0, а volume('music') всё ещё 0.8.
function createMixer(initial) {
  return {
    setVolume() {},
    setMuted() {},
    volume() { return 0; },
    gain() { return 0; },
    sourceGain() { return 0; },
  };
}
`,
  solution: MIXER_FN,
  tests: `
const close = (a, b) => expect(a).toBeCloseTo(b, 9);

it('начальные громкости и master = 1 по умолчанию', () => {
  const m = createMixer({ music: 0.8, sfx: 1 });
  close(m.volume('music'), 0.8); close(m.volume('sfx'), 1); close(m.volume('master'), 1);
  close(m.gain('music'), 0.8); close(m.gain('master'), 1);
});
it('master умножается на каждую шину: music 0.8 × master 0.5 = 0.4', () => {
  const m = createMixer({ music: 0.8, sfx: 1 });
  m.setVolume('master', 0.5);
  close(m.gain('music'), 0.4); close(m.gain('sfx'), 0.5); close(m.gain('master'), 0.5);
});
it('mute шины: gain = 0, а сохранённая громкость жива; unmute возвращает', () => {
  const m = createMixer({ music: 0.8, sfx: 1 });
  m.setMuted('music', true);
  close(m.gain('music'), 0); close(m.volume('music'), 0.8); close(m.gain('sfx'), 1);
  m.setMuted('music', false);
  close(m.gain('music'), 0.8);
});
it('mute master глушит все шины и сам даёт 0', () => {
  const m = createMixer({ music: 0.8, sfx: 1 });
  m.setMuted('master', true);
  close(m.gain('music'), 0); close(m.gain('sfx'), 0); close(m.gain('master'), 0);
  m.setMuted('master', false);
  close(m.gain('sfx'), 1);
});
it('громкость зажимается в [0, 1]', () => {
  const m = createMixer({ music: 0.8 });
  m.setVolume('music', 3); close(m.volume('music'), 1);
  m.setVolume('music', -2); close(m.volume('music'), 0);
});
it('setVolume одной шины не трогает остальные', () => {
  const m = createMixer({ music: 0.8, sfx: 0.6 });
  m.setVolume('sfx', 0.1);
  close(m.volume('music'), 0.8); close(m.gain('music'), 0.8); close(m.gain('sfx'), 0.1);
});
it('sourceGain: звук 0.5 в шине с gain 0.4 → 0.2', () => {
  const m = createMixer({ music: 0.8 });
  m.setVolume('master', 0.5);
  close(m.sourceGain('music', 0.5), 0.2);
});
it('sourceGain в заглушённой шине — 0', () => {
  const m = createMixer({ sfx: 1 });
  m.setMuted('sfx', true);
  close(m.sourceGain('sfx', 1), 0);
});
it('неизвестная шина — ошибка в каждом методе', () => {
  const m = createMixer({ music: 1 });
  expect(() => m.setVolume('voice', 1)).toThrow(/voice/);
  expect(() => m.setMuted('voice', true)).toThrow(/voice/);
  expect(() => m.volume('voice')).toThrow(/voice/);
  expect(() => m.gain('voice')).toThrow(/voice/);
  expect(() => m.sourceGain('voice', 1)).toThrow(/voice/);
});
it('имена из прототипа объекта — не шины', () => {
  const m = createMixer({ music: 1 });
  expect(() => m.gain('toString')).toThrow();
  expect(() => m.gain('constructor')).toThrow();
});
it('начальная громкость тоже зажимается', () => {
  const m = createMixer({ music: 5, sfx: -1 });
  close(m.volume('music'), 1); close(m.volume('sfx'), 0);
});
it('у двух микшеров независимое состояние', () => {
  const a = createMixer({ music: 1 }), b = createMixer({ music: 1 });
  a.setVolume('master', 0.2); a.setMuted('music', true);
  close(b.gain('music'), 1); close(b.volume('master'), 1);
});
it('метод можно взять в переменную: const { gain } = mixer', () => {
  const m = createMixer({ music: 0.5 });
  const { gain, sourceGain } = m;
  close(gain('music'), 0.5); close(sourceGain('music', 1), 0.5);
});
`,
  demo: `${DRAW}${MIXER_SCENE}`,
  hints: [
    'Храни громкости в объекте `volume` (сразу `{ master: 1, ...initial }`) и заглушённые шины — в отдельном объекте `muted`. Так mute не стирает громкость.',
    'Заведи вспомогательные функции: `own(name)` — «свой множитель»: `muted[name] ? 0 : volume[name]`, и `check(name)` — проверка имени. Для проверки используй `Object.prototype.hasOwnProperty.call(volume, name)`, а не `name in volume`: `"toString" in {}` — `true`.',
    '`gain(name)`: для `master` — `own("master")`, для остальных — `own(name) * own("master")`. Объяви `gain` отдельной функцией (не `this.gain`), чтобы `const { gain } = mixer` работало.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем шины', text: 'Игроку нужны отдельные ползунки «музыка», «эффекты» и общий. Звуки не регулируются по одному: каждый звук приписан к шине, а у шины одна громкость. Это и есть микшер; в Web Audio каждая шина — это `GainNode`, соединённый с `GainNode` master.' },
      { title: 'Состояние', text: 'Две карты: `volume[name]` (то, что выставил игрок) и `muted[name]` (заглушена ли шина). Почему отдельно: при `mute` громкость должна сохраниться, чтобы `unmute` вернул прежний уровень — иначе ползунок «забывает» значение.' },
      { title: 'Итоговый множитель', text: 'Громкость звука идёт через шину, потом через master: числа перемножаются. music 0,8 × master 0,5 = 0,4. Заглушён любой из двух — получается 0. Это то же правило «множители в цепочке перемножаются», что и в `GainNode`.', code: "name === 'master' ? own('master') : own(name) * own('master')" },
      { title: 'Защитные детали', text: 'Громкость зажимаем в [0, 1], неизвестная шина — ошибка (опечатка `\'musik\'` не должна тихо превращаться в «молчащую» шину). `hasOwnProperty` вместо `in`, потому что `\'toString\' in {}` — `true`. Состояние — внутри замыкания, поэтому микшеры не мешают друг другу.' },
    ],
    mistakes: [
      'Хранить заглушённость как `volume = 0`: после unmute громкость уже потеряна.',
      'Забыть про master в `gain` — ползунок общей громкости перестаёт что-либо менять.',
      'Писать методы через `this.gain(...)`: стоит один раз передать `mixer.gain` как колбэк — `this` потеряется.',
    ],
  },
});

export const voicePoolTask = exercise({
  id: 'game-audio-voice-pool',
  title: '🔧 createVoicePool: лимит одновременных звуков и вытеснение',
  level: 'S',
  env: 'game',
  starter: `
// Пул голосов: игра не должна играть больше max звуков одновременно (иначе каша, клиппинг и нагрузка на процессор).
// createVoicePool(max) → { play, stop, active }.
//   play(id, priority, now, duration) — запустить звук с приоритетом (больше — важнее), начавшийся в момент now (секунды), длиной duration.
//      Перед этим закончившиеся голоса (now ≥ start + duration) освобождаются. Есть свободное место — запускаем.
//      Места нет — ищем слабейший голос (наименьший приоритет; при равенстве — самый старый). Если его приоритет не больше, чем у нового,
//      вытесняем его, а новый запускаем. Иначе новый отбрасываем.
//      Возвращает { started: true | false, stolen: id вытесненного голоса | null }.
//   stop(id) — остановить голос досрочно (неизвестный id — ничего).
//   active(now) — id играющих сейчас голосов в порядке старта (сначала освободить закончившиеся).
// max ≤ 0 → никогда не запускает ({ started: false, stolen: null }).
// Пример: max = 2; play('a', 1, 0, 5), play('b', 1, 1, 5), play('c', 1, 2, 5) → c вытеснил самого старого, a: { started: true, stolen: 'a' }.
function createVoicePool(max) {
  return {
    play() { return { started: false, stolen: null }; },
    stop() {},
    active() { return []; },
  };
}
`,
  solution: VOICE_FN,
  tests: `
it('пока есть место, запускает всё и никого не вытесняет', () => {
  const p = createVoicePool(3);
  expect(p.play('a', 1, 0, 5)).toEqual({ started: true, stolen: null });
  expect(p.play('b', 2, 0, 5)).toEqual({ started: true, stolen: null });
  expect(p.active(0)).toEqual(['a', 'b']);
});
it('пул полон: вытесняет самый слабый по приоритету', () => {
  const p = createVoicePool(2);
  p.play('weak', 1, 0, 9); p.play('strong', 3, 0, 9);
  expect(p.play('mid', 2, 1, 9)).toEqual({ started: true, stolen: 'weak' });
  expect(p.active(1)).toEqual(['strong', 'mid']);
});
it('при равных приоритетах вытесняется самый старый', () => {
  const p = createVoicePool(2);
  p.play('a', 1, 0, 9); p.play('b', 1, 1, 9);
  expect(p.play('c', 1, 2, 9)).toEqual({ started: true, stolen: 'a' });
  expect(p.active(2)).toEqual(['b', 'c']);
});
it('одновременный старт с равным приоритетом: вытесняется тот, кто запущен первым', () => {
  const p = createVoicePool(2);
  p.play('a', 1, 0, 9); p.play('b', 1, 0, 9);
  expect(p.play('c', 1, 0, 9)).toEqual({ started: true, stolen: 'a' });
  expect(p.active(0)).toEqual(['b', 'c']);
});
it('самый слабый среди равных — тот, у кого приоритет меньше, даже если он моложе', () => {
  const p = createVoicePool(2);
  p.play('old-strong', 2, 0, 9); p.play('young-weak', 1, 5, 9);
  expect(p.play('new', 2, 6, 9)).toEqual({ started: true, stolen: 'young-weak' });
});
it('новый слабее всех играющих: отбрасывается, играющие не тронуты', () => {
  const p = createVoicePool(2);
  p.play('a', 3, 0, 9); p.play('b', 2, 0, 9);
  expect(p.play('c', 1, 1, 9)).toEqual({ started: false, stolen: null });
  expect(p.active(1)).toEqual(['a', 'b']);
});
it('равный по приоритету новый вытесняет (не отбрасывается)', () => {
  const p = createVoicePool(1);
  p.play('a', 2, 0, 9);
  expect(p.play('b', 2, 1, 9)).toEqual({ started: true, stolen: 'a' });
});
it('закончившиеся голоса освобождают место: вытеснять не нужно', () => {
  const p = createVoicePool(1);
  p.play('a', 3, 0, 2);
  expect(p.play('b', 1, 2, 2)).toEqual({ started: true, stolen: null });
  expect(p.active(2)).toEqual(['b']);
});
it('голос длиной duration играет до now < start + duration', () => {
  const p = createVoicePool(2);
  p.play('a', 1, 10, 0.5);
  expect(p.active(10.4)).toEqual(['a']);
  expect(p.active(10.5)).toEqual([]);
});
it('stop освобождает место; stop неизвестного id безопасен', () => {
  const p = createVoicePool(2);
  p.play('a', 1, 0, 9); p.play('b', 1, 0, 9);
  p.stop('a'); p.stop('нет такого');
  expect(p.active(0)).toEqual(['b']);
  expect(p.play('c', 1, 0, 9)).toEqual({ started: true, stolen: null });
});
it('max = 0: ничего не запускается', () => {
  const p = createVoicePool(0);
  expect(p.play('a', 9, 0, 1)).toEqual({ started: false, stolen: null });
  expect(p.active(0)).toEqual([]);
});
it('у двух пулов независимое состояние', () => {
  const a = createVoicePool(1), b = createVoicePool(1);
  a.play('x', 1, 0, 9);
  expect(b.active(0)).toEqual([]);
});
it('серия: пул на 3, шесть звуков подряд — всегда не больше 3 играющих', () => {
  const p = createVoicePool(3);
  for (let i = 0; i < 6; i++) { p.play('s' + i, 1, i * 0.1, 9); expect(p.active(i * 0.1).length).toBeLessThanOrEqual(3); }
  expect(p.active(0.5)).toEqual(['s3', 's4', 's5']);
});
`,
  demo: `${DRAW}${VOICE_SCENE}`,
  hints: [
    'Храни массив голосов `{ id, priority, start, end }` в порядке запуска (новые добавляй в конец). Тогда `active` — это `map(v => v.id)` после очистки, а «самый старый» среди равных — первый в массиве.',
    'В начале `play` вызови очистку: оставь голоса, у которых `end > now`. Ровно в момент окончания голос уже не играет.',
    'Слабейший голос: начни с `victim = voices[0]` и пройди циклом, заменяя `victim`, только если приоритет текущего **строго меньше** (`<`) — тогда среди равных останется самый ранний (массив лежит по порядку старта). Вытесняй, если `victim.priority <= priority`, иначе верни `{ started: false, stolen: null }`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем лимит', text: 'Один выстрел — это голос. Тридцать выстрелов за секунду — это тридцать голосов, которые складываются в кашу и перегружают звук (клиппинг: сумма больше 1 «срезается»). Игры задают потолок — 16–32 голоса — и решают, чьё место отдать новому.' },
      { title: 'Что хранить', text: 'Список голосов: у каждого id, приоритет, время старта и конца. Закончившиеся убираем при каждом `play` и `active`: времени в модели нет само по себе, его передаёт вызывающий (`now`) — так и тесты, и игра управляют временем сами.' },
      { title: 'Кого вытеснить', text: 'Полный пул — ищем жертву: наименьший приоритет, а при равных — самый старый (он уже почти отзвучал и его потеря менее заметна). Если жертва важнее нового звука, новый отбрасываем: выстрелы не должны глушить речь босса.', code: 'let victim = voices[0];           // голоса лежат по порядку старта\nfor (const v of voices) if (v.priority < victim.priority) victim = v;   // строго меньше: из равных остаётся самый старый' },
      { title: 'Границы', text: 'Равный приоритет вытесняет (новый звук свежее и должен быть слышен). `max ≤ 0` — не запускаем ничего, иначе `voices[0]` пуст и код упадёт. Состояние — внутри замыкания.' },
    ],
    mistakes: [
      'Вытеснять самый новый голос: при шквале звуков каждый новый выстрел обрывает предыдущий — слышен только «клик» без хвоста.',
      'Не освобождать закончившиеся голоса: пул «заполняется» навсегда, и все новые звуки отбрасываются.',
      'Отбрасывать равный по приоритету: при `max = 1` второй такой же звук не играет, хотя должен заменить первый.',
    ],
  },
});

export const autoplayBugTask = exercise({
  id: 'game-audio-autoplay-bug',
  title: '🐞 Звук не играет, пока игрок не нажмёт на страницу',
  level: 'M',
  kind: 'bug',
  env: 'game',
  starter: `
// Баг: игра сразу просит музыку и звуки, но браузер не даёт запустить звук, пока пользователь не взаимодействовал со страницей:
// AudioContext стоит в состоянии 'suspended', ctx.start(name) в этом состоянии «играет в никуда» — звук потерян навсегда.
// Что нужно: до unlock() звуки не теряются, а ждут в очереди; unlock() (его вызывают из обработчика клика) выполняет
// await ctx.resume() и играет накопленное по порядку; после этого play играет сразу. Повторный unlock() ничего не повторяет
// (resume второй раз не зовём, очередь уже пуста).
// ctx = { state: 'suspended' | 'running', start(name), resume() → Promise }.
function createAudioManager(ctx) {
  return {
    play(name) {
      ctx.start(name);
    },
    unlock() {
      return ctx.resume();
    },
  };
}
`,
  solution: AUDIO_MANAGER,
  tests: `
function fakeCtx() {
  const ctx = {
    state: 'suspended', started: [], lost: [], resumeCalls: 0,
    start(name) { (ctx.state === 'running' ? ctx.started : ctx.lost).push(name); },
    resume() { ctx.resumeCalls++; return Promise.resolve().then(() => { ctx.state = 'running'; }); },
  };
  return ctx;
}

it('до unlock звуки не теряются и ничего не играет', () => {
  const ctx = fakeCtx(), m = createAudioManager(ctx);
  m.play('music'); m.play('step');
  expect(ctx.lost).toEqual([]);
  expect(ctx.started).toEqual([]);
});
it('unlock запускает накопленное по порядку и переводит контекст в running', async () => {
  const ctx = fakeCtx(), m = createAudioManager(ctx);
  m.play('music'); m.play('step'); m.play('coin');
  await m.unlock();
  expect(ctx.state).toBe('running');
  expect(ctx.started).toEqual(['music', 'step', 'coin']);
  expect(ctx.lost).toEqual([]);
});
it('после unlock play играет сразу', async () => {
  const ctx = fakeCtx(), m = createAudioManager(ctx);
  await m.unlock();
  m.play('shot');
  expect(ctx.started).toEqual(['shot']);
});
it('повторный unlock ничего не повторяет и не зовёт resume второй раз', async () => {
  const ctx = fakeCtx(), m = createAudioManager(ctx);
  m.play('music');
  await m.unlock(); await m.unlock();
  expect(ctx.started).toEqual(['music']);
  expect(ctx.resumeCalls).toBe(1);
});
it('очередь не проигрывается снова, если после unlock добавились новые звуки', async () => {
  const ctx = fakeCtx(), m = createAudioManager(ctx);
  m.play('a');
  await m.unlock();
  m.play('b');
  await m.unlock();
  expect(ctx.started).toEqual(['a', 'b']);
});
it('контекст уже running (жест был раньше): play играет сразу, unlock безвреден', async () => {
  const ctx = fakeCtx(); ctx.state = 'running';
  const m = createAudioManager(ctx);
  m.play('a');
  await m.unlock();
  expect(ctx.started).toEqual(['a']);
  expect(ctx.resumeCalls).toBe(0);
});
it('звук, попросивший играть во время resume (до его завершения), тоже не теряется', async () => {
  const ctx = fakeCtx(), m = createAudioManager(ctx);
  const p = m.unlock();
  m.play('during');
  await p;
  m.play('after');
  expect(ctx.lost).toEqual([]);
  expect(ctx.started.sort()).toEqual(['after', 'during']);
});
`,
  demo: `${DRAW}${AUTOPLAY_SCENE}`,
  hints: [
    'В `play` посмотри на `ctx.state`: если он не `"running"`, не вызывай `ctx.start`, а положи имя в очередь (массив в замыкании).',
    '`unlock` — асинхронная функция: если контекст ещё не `running`, `await ctx.resume()`, потом пройди по очереди по порядку и вызови `ctx.start` для каждого, затем очисти очередь.',
    'Очередь обнуляй до цикла (`const waiting = queue; queue = [];`), чтобы звуки, пришедшие во время `await`, не пропали и не сыграли дважды.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что на самом деле происходит', text: 'Контекст, созданный до жеста пользователя, стоит в `suspended`: время звука не идёт, воспроизводить нечем. Вызов `start` не бросает ошибку — звук просто никуда не уходит. Поэтому баг тихий: консоль чиста, музыки нет.' },
      { title: 'Очередь вместо потери', text: 'Если контекст не `running`, запрос на звук нужно запомнить: `queue.push(name)`. Тест «до unlock звуки не теряются» проверяет, что `lost` пуст — ничего не «сыграно в никуда».' },
      { title: 'unlock внутри жеста', text: '`ctx.resume()` разрешён только из обработчика пользовательского события (клик, нажатие клавиши). Он возвращает промис: после `await` контекст `running`, и можно играть накопленное по порядку.', code: "if (ctx.state !== 'running') await ctx.resume();\nconst waiting = queue; queue = [];\nfor (const name of waiting) ctx.start(name);" },
      { title: 'Повторы и гонка', text: 'Очередь забираем одним действием (`const waiting = queue; queue = [];`): звуки, которые игра попросит во время `await`, попадут в новую очередь или сыграют сразу, а не потеряются и не сыграют дважды. Второй `unlock` видит `running` и не зовёт `resume`.' },
    ],
    mistakes: [
      'Звать `ctx.resume()` при загрузке страницы: без жеста браузер его проигнорирует (или оставит промис ждать), и музыки не будет.',
      'Проигрывать всю накопленную очередь без ограничений: если игрок кликнул через минуту, он получит «залп» из шестидесяти устаревших шагов. В настоящей игре очередь хранят только нужное (музыку, текущий уровень).',
      'Создавать новый `AudioContext` на каждый клик: у страницы их число ограничено, а звуки одного контекста не слышны в другом.',
    ],
  },
});

// ---------- Предсказание и квизы ----------

export const dbPredict = predict({
  id: 'game-audio-db-predict',
  level: 'M',
  code: `
const dbToGain = (db) => 10 ** (db / 20);

console.log(dbToGain(-6).toFixed(3));
console.log(dbToGain(-12).toFixed(3));
console.log((dbToGain(-6) * dbToGain(-6)).toFixed(3));
console.log((20 * Math.log10(0.5)).toFixed(2));
console.log((20 * Math.log10(4)).toFixed(2));
`,
  expected: ['0.501', '0.251', '0.251', '-6.02', '12.04'],
});

export const autoplayQuiz = quiz({
  id: 'game-audio-autoplay-quiz',
  level: 'M',
  question: 'Игра сразу после загрузки страницы создаёт `new AudioContext()` и запускает музыку. В Chrome и Safari звука нет, ошибок в консоли тоже нет. Что происходит и как исправить?',
  options: [
    { text: 'Контекст создан без жеста пользователя и остаётся в `suspended`; нужно вызвать `ctx.resume()` из обработчика клика или нажатия клавиши (или создать контекст там же)', correct: true, explain: 'Политика автозапуска: пока пользователь не взаимодействовал со страницей, браузер держит контекст в `suspended`. Музыка, запущенная в этот момент, не слышна. Правило: `resume()` в обработчике жеста, до этого звуки откладывать.' },
    { text: 'Звук не декодировался: нужно увеличить размер буфера `AudioBuffer`', explain: 'Размер буфера не влияет на автозапуск. Если бы декодирование упало, `decodeAudioData` вернул бы ошибку.' },
    { text: 'Нужно поставить `ctx.volume = 1`', explain: 'У контекста нет свойства громкости; громкость задают `GainNode`. И проблема не в громкости, а в том, что контекст не запущен.' },
    { text: 'Нужно вызывать `source.start()` чаще, пока не заработает', explain: 'Пока контекст `suspended`, каждый `start` «играет» в никуда. Повторы не помогают, пока не вызван `resume()`.' },
  ],
});

export const sliderQuiz = quiz({
  id: 'game-audio-slider-quiz',
  level: 'M',
  question: 'Ползунок громкости в настройках идёт от 0 до 1 и напрямую кладётся в `gain.value`. Игроки жалуются: «от 0 до 20 % громкость скачет, а от 60 до 100 % почти не меняется». Почему и что делать?',
  options: [
    { text: 'Слух логарифмический: равные шаги множителя звучат по-разному; сопоставить ползунок кривой (например, `gain = v²` или перевод через дБ), а не линейно', correct: true, explain: 'Шаг 0,1 → 0,2 — это +6 дБ (вдвое громче), а 0,9 → 1,0 — всего +0,9 дБ. Квадрат или децибельная шкала выравнивают ощущение по ползунку.' },
    { text: 'Ползунок надо сделать дискретным: шаг ровно 0,1', explain: 'Дискретность не меняет проблему: скачок между 0,1 и 0,2 всё равно слышен сильнее, чем между 0,9 и 1,0.' },
    { text: 'Слушать громкость надо на разных колонках: баг в динамиках', explain: 'Это свойство слуха, а не динамиков. Воспроизводится на любых.' },
    { text: 'Нужно умножить значение ползунка на 100 перед записью', explain: 'Масштаб «в процентах» не меняет форму зависимости, а gain больше 1 ещё и усиливает сигнал и даёт клиппинг.' },
  ],
});
