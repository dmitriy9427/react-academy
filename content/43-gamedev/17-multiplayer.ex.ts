import { exercise, playground, predict, quiz } from '../../src/data/types';

// Урок 43/17 — сетевая игра. Алгоритмы совпадают с моделью визуализации src/components/viz/game/netcode.ts
// (тест netcode.test.ts сверяет решения ниже с моделью: сервер, предсказание со сверкой, интерполяция, перемотка).

const LATENCY_FN = `
// Через сколько мс после отправки ввода клиент БЕЗ предсказания увидит результат.
// Тики сервера — в моменты 0, tick, 2·tick, …; пакет, пришедший ровно в момент тика, успевает в этот тик.
function confirmDelay(sendTime, rtt, tick) {
  const arrive = sendTime + rtt / 2;                 // ввод долетел до сервера
  const processed = Math.ceil(arrive / tick) * tick; // ближайший тик, не раньше прихода
  return processed + rtt / 2 - sendTime;             // снапшот после тика долетел обратно
}

// Размер снапшота: заголовок + perPlayer байт на каждого игрока.
function snapshotBytes(players, perPlayer, header) {
  return header + players * perPlayer;
}

// Сколько байт в секунду отправляет сервер: каждому игроку — снапшот обо всех, hz раз в секунду.
function serverUpload(players, perPlayer, header, hz) {
  return snapshotBytes(players, perPlayer, header) * hz * players;
}
`;

const SERVER_FN = `
function createServer({ start = 0, step = 5, min = 0, max = 400 } = {}) {
  let x = start;
  let lastSeq = -1; // номер последнего применённого ввода — уходит клиенту как ack
  let tickNo = 0;
  let queue = [];   // дошедшие пакеты ждут тика
  return {
    get x() { return x; },
    receive(packet) {
      queue.push(packet);
    },
    tick(now) {
      const ready = queue.filter((p) => p.arrive <= now);
      queue = queue.filter((p) => p.arrive > now);
      const pairs = ready.flatMap((p) => p.inputs).sort((a, b) => a[0] - b[0]);
      for (const [seq, input] of pairs) {
        if (seq <= lastSeq) continue;                        // повтор или опоздавший
        const dir = input === -1 || input === 1 ? input : 0; // клиенту не верим
        x = Math.min(max, Math.max(min, x + dir * step));
        lastSeq = seq;
      }
      return { tick: tickNo++, t: now, x, ack: lastSeq };
    },
  };
}
`;

const PRED_FN = `
function createPredictor({ start = 0, step = 5, min = 0, max = 400, redundancy = 0 } = {}) {
  let x = start;
  let seq = -1;
  let lastTick = -1;
  let pending = []; // [seq, dir] — отправлены, сервер ещё не подтвердил
  const move = (pos, dir) => Math.min(max, Math.max(min, pos + dir * step));
  return {
    get x() { return x; },
    get pending() { return pending.length; },
    input(dir) {
      seq++;
      pending.push([seq, dir]);
      x = move(x, dir); // предсказание: двигаемся сразу
      return { seq, inputs: pending.slice(-(redundancy + 1)).map(([s, d]) => [s, d]) };
    },
    onSnapshot(snap) {
      if (snap.tick <= lastTick) return false; // старый снапшот пришёл после нового
      lastTick = snap.tick;
      pending = pending.filter(([s]) => s > snap.ack); // подтверждённые больше не нужны
      x = snap.x;                                      // сервер прав…
      for (const [, dir] of pending) x = move(x, dir); // …но он о прошлом: повторяем то, чего он ещё не видел
      return true;
    },
  };
}
`;

const INTERP_FN = `
function createInterpolator(delay) {
  let buf = []; // снапшоты { t, x } по возрастанию t
  return {
    get size() { return buf.length; },
    push(snap) {
      if (buf.some((s) => s.t === snap.t)) return; // дубликат
      buf.push(snap);
      buf.sort((a, b) => a.t - b.t);               // мог прийти не по порядку
    },
    sample(serverNow) {
      const rt = serverNow - delay;                // рисуем прошлое
      if (buf.length === 0) return { x: null, state: 'empty' };
      if (rt < buf[0].t) return { x: buf[0].x, state: 'early' };
      let i = buf.length - 1;
      while (buf[i].t > rt) i--;                   // a — последний снапшот не позже rt
      buf = buf.slice(i);                          // более старые больше не понадобятся
      const a = buf[0];
      const b = buf[1];
      if (!b) return { x: a.x, state: 'hold' };    // следующего ещё нет — буфер пуст
      const k = (rt - a.t) / (b.t - a.t);
      return { x: a.x + (b.x - a.x) * k, state: 'interp' };
    },
  };
}
`;

const HISTORY_FN = `
function createHistory(keepMs) {
  let list = []; // { t, x } по возрастанию t
  return {
    get size() { return list.length; },
    record(t, x) {
      list.push({ t, x });
      // оставляем одну запись на границе окна или раньше — чтобы at(t − keepMs) считался точно
      while (list.length > 1 && list[1].t <= t - keepMs) list.shift();
    },
    at(t) {
      if (list.length === 0) return null;
      if (t <= list[0].t) return list[0].x;
      const last = list[list.length - 1];
      if (t >= last.t) return last.x;
      let i = 0;
      while (list[i + 1].t < t) i++;
      const a = list[i];
      const b = list[i + 1];
      return a.x + ((b.x - a.x) * (t - a.t)) / (b.t - a.t);
    },
  };
}

// shot: { renderTime, aimX } — какой момент был на экране у стрелка и куда он целился.
function checkHit(history, shot, now, { radius, maxRewind }) {
  const t = Math.max(shot.renderTime, now - maxRewind); // дальше maxRewind не перематываем
  const x = history.at(t);
  const dist = Math.abs(x - shot.aimX);
  return { t, x, dist, hit: dist <= radius };
}
`;

// Эталоны для тестов: те же функции под именами ref… (код ученика и тесты — в одной области видимости).
function ref(code: string, names: string[]) {
  return names.reduce((c, n) => c.replace(new RegExp(`\\b${n}\\b`, 'g'), 'ref' + n[0].toUpperCase() + n.slice(1)), code);
}

// Игрушечная сеть для песочниц и превью: пакет приходит через delay мс или теряется.
const LINK = `
function createLink() {
  let q = [];
  return {
    send(now, data, delay, loss) {
      if (Math.random() >= loss) q.push({ at: now + delay, data });
    },
    receive(now) {
      const out = q.filter((p) => p.at <= now).sort((a, b) => a.at - b.at);
      q = q.filter((p) => p.at > now);
      return out.map((p) => p.data);
    },
  };
}
function caption(a, b) {
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '12px sans-serif';
  ctx.fillText(a, 8, height - 22);
  if (b) ctx.fillText(b, 8, height - 7);
}
function lane(y, label, color, x, ghost) {
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(40, y - 4, 400, 8);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '11px sans-serif';
  ctx.fillText(label, 40, y - 12);
  if (ghost !== undefined) {
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(40 + ghost, y, 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(40 + x, y, 7, 0, Math.PI * 2);
  ctx.fill();
}
`;

// ---------- Песочницы ----------

export const predictPlay = playground({
  id: 'game-mp-predict',
  title: 'Три клиента на одной сети: ← / → — ввод, ↑ / ↓ — пинг, L — потери 20 %, R — повтор 3 прошлых вводов в пакете',
  env: 'game',
  size: [480, 300],
  code: `${PRED_FN}${SERVER_FN}${LINK}
// Клиент шлёт ввод каждые 25 мс, сервер обрабатывает раз в 50 мс. Сеть — одна на всех: три клиента получают
// одни и те же снапшоты и по-разному их показывают.
let rtt = 150, loss = 0, redundancy = 0, now = 0, ticks = 0;
let server, up, down, pred, naive, waitX, lastWaitTick, jumps;
function reset() {
  server = createServer({ start: 200 });
  up = createLink(); down = createLink();
  pred = createPredictor({ start: 200, redundancy });
  naive = createPredictor({ start: 200 }); // предсказание без сверки — снапшот просто ставим поверх
  waitX = 200; lastWaitTick = -1; jumps = 0;
}
reset();
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowUp') rtt = Math.min(400, rtt + 50);
  if (e.code === 'ArrowDown') rtt = Math.max(0, rtt - 50);
  if (e.code === 'KeyL') loss = loss ? 0 : 0.2;
  if (e.code === 'KeyR') { redundancy = redundancy ? 0 : 3; reset(); }
});

runGame({
  step: 0.025,
  update() {
    now += 25;
    ticks++;
    const dir = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    up.send(now, pred.input(dir), rtt / 2, loss);
    naive.input(dir);
    if (ticks % 2 === 0) {
      for (const p of up.receive(now)) server.receive({ arrive: now, inputs: p.inputs });
      down.send(now, server.tick(now), rtt / 2, loss);
    }
    for (const s of down.receive(now)) {
      const before = pred.x;
      if (pred.onSnapshot(s) && Math.abs(pred.x - before) > 0.01) jumps++;
      naive.onSnapshot({ tick: s.tick, x: s.x, ack: Infinity }); // забыть все вводы и встать, где сервер
      if (s.tick > lastWaitTick) { waitX = s.x; lastWaitTick = s.tick; }
    }
  },
  draw() {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    lane(50, 'ждать сервер: рисуем только снапшоты', '#f59e0b', waitX);
    lane(110, 'предсказание без сверки: снапшот ставим поверх', '#ef4444', naive.x);
    lane(170, 'предсказание + сверка (кольцо — сервер)', '#22c55e', pred.x, server.x);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px sans-serif';
    ctx.fillText('неподтверждённых вводов: ' + pred.pending + '   поправок сверки: ' + jumps, 40, 210);
    caption('пинг ' + rtt + ' мс (↑/↓), потери ' + Math.round(loss * 100) + ' % (L), повтор вводов ' + (redundancy ? 'вкл' : 'выкл') + ' (R)',
      'держи → и отпусти: кто начал сразу, кто дёрнулся, кто встал точно');
  },
});
`,
});

export const interpPlay = playground({
  id: 'game-mp-interp-play',
  title: 'Чужой игрок по снапшотам: ↑ / ↓ — буфер, ← / → — частота снапшотов, L — потери 25 %, E — экстраполяция вместо интерполяции',
  env: 'game',
  size: [480, 300],
  code: `${LINK}
// Сервер двигает бота по кругу (рывок на каждом обороте) и шлёт снапшоты. Клиент рисует бота тремя способами.
let delay = 100, hz = 20, loss = 0, extrapolate = false, now = 0, lastSent = -1000;
const link = createLink();
let buf = [], raw = null;
const PING = 80;
function truth(t) {
  const a = t / 900;
  const r = 70 + 25 * Math.sin(a * 3);
  return { x: 240 + Math.cos(a) * r * 1.6, y: 120 + Math.sin(a) * r };
}
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowUp') delay = Math.min(300, delay + 25);
  if (e.code === 'ArrowDown') delay = Math.max(0, delay - 25);
  if (e.code === 'ArrowRight') hz = Math.min(60, hz * 2);
  if (e.code === 'ArrowLeft') hz = Math.max(5, hz / 2);
  if (e.code === 'KeyL') loss = loss ? 0 : 0.25;
  if (e.code === 'KeyE') extrapolate = !extrapolate;
});
function sample(rt) {
  // интерполяция: два снапшота вокруг rt; экстраполяция: последний + скорость по двум последним
  if (!buf.length) return null;
  if (extrapolate) {
    const b = buf[buf.length - 1], a = buf[buf.length - 2] || b;
    const dt = b.t - a.t || 1, k = (now - PING / 2 - b.t) / dt;
    return { x: b.x + (b.x - a.x) * k, y: b.y + (b.y - a.y) * k };
  }
  let i = buf.length - 1;
  while (i > 0 && buf[i].t > rt) i--;
  const a = buf[i], b = buf[i + 1];
  if (!b) return { x: a.x, y: a.y, hold: true };
  const k = Math.max(0, (rt - a.t) / (b.t - a.t));
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
}
runGame({
  update(dt) {
    now += dt * 1000;
    if (now - lastSent >= 1000 / hz) {
      lastSent = now;
      const p = truth(now);
      link.send(now, { t: now, x: p.x, y: p.y }, PING / 2, loss);
    }
    for (const s of link.receive(now)) {
      buf.push(s);
      raw = s;
    }
    buf.sort((a, b) => a.t - b.t);
    while (buf.length > 2 && buf[1].t < now - PING / 2 - delay - 200) buf.shift();
  },
  draw() {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    const tr = truth(now);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(tr.x, tr.y, 10, 0, Math.PI * 2); ctx.stroke();
    if (raw) { ctx.fillStyle = '#ef4444'; ctx.fillRect(raw.x - 5, raw.y - 5, 10, 10); }
    const s = sample(now - PING / 2 - delay);
    if (s) {
      ctx.fillStyle = s.hold ? '#f59e0b' : '#38bdf8';
      ctx.beginPath(); ctx.arc(s.x, s.y, 7, 0, Math.PI * 2); ctx.fill();
    }
    caption('серое кольцо — бот на сервере сейчас, красный — последний снапшот, ' + (extrapolate ? 'голубой — экстраполяция' : 'голубой — интерполяция (жёлтый — буфер пуст)'),
      'буфер ' + delay + ' мс (↑/↓), снапшоты ' + hz + ' Гц (←/→), пинг ' + PING + ' мс, потери ' + Math.round(loss * 100) + ' % (L), E — экстраполяция');
  },
});
`,
});

// ---------- Задачи ----------

export const latencyTask = exercise({
  id: 'game-mp-latency',
  title: 'Задержка подтверждения и трафик снапшотов',
  level: 'J',
  starter: `
/**
 * confirmDelay(sendTime, rtt, tick) — через сколько мс после отправки ввода клиент БЕЗ предсказания
 *   увидит результат. Ввод летит до сервера rtt / 2, ждёт ближайшего тика сервера (тики в 0, tick, 2·tick, …;
 *   пришедший ровно в момент тика успевает в него), снапшот летит обратно rtt / 2.
 *   confirmDelay(100, 100, 50) → 100;  confirmDelay(100, 150, 50) → 175.
 *
 * snapshotBytes(players, perPlayer, header) — размер снапшота: заголовок + perPlayer байт на игрока.
 *
 * serverUpload(players, perPlayer, header, hz) — байт в секунду, которые сервер отправляет ВСЕМ:
 *   каждому из players — снапшот обо всех, hz раз в секунду.
 */
function confirmDelay(sendTime, rtt, tick) {
  // твой код
}

function snapshotBytes(players, perPlayer, header) {
  // твой код
}

function serverUpload(players, perPlayer, header, hz) {
  // твой код
}
`,
  solution: LATENCY_FN,
  tests: `
it('confirmDelay: числа из урока', () => {
  expect(confirmDelay(100, 100, 50)).toBe(100); // пришёл к 150 — ровно тик
  expect(confirmDelay(100, 150, 50)).toBe(175); // пришёл к 175, ждёт тика 200, обратно к 275
  expect(confirmDelay(0, 0, 50)).toBe(0);
});
it('confirmDelay: ожидание тика — от 0 до tick', () => {
  expect(confirmDelay(10, 100, 50)).toBe(140);  // 60 → тик 100 → 150
  expect(confirmDelay(0, 100, 100)).toBe(150);  // 50 → тик 100 → 150
  expect(confirmDelay(25, 60, 50)).toBe(105);   // 55 → тик 100 → 130; 130 − 25 = 105
});
it('snapshotBytes и serverUpload: 16 игроков по 12 байт, заголовок 8, 20 Гц', () => {
  expect(snapshotBytes(16, 12, 8)).toBe(200);
  expect(serverUpload(16, 12, 8, 20)).toBe(64000);
  expect(serverUpload(64, 12, 8, 20)).toBe(993280);
  expect(serverUpload(1, 10, 0, 30)).toBe(300);
});
it('трафик растёт как квадрат числа игроков (заголовок 0)', () => {
  expect(serverUpload(20, 10, 0, 20) / serverUpload(10, 10, 0, 20)).toBe(4);
});
`,
  hints: [
    'Ввод долетит к sendTime + rtt / 2. Ближайший тик не раньше — Math.ceil(момент / tick) · tick.',
    'Ответ — момент, когда снапшот вернулся (тик + rtt / 2), минус sendTime.',
    'Каждому игроку сервер шлёт снапшот обо всех: snapshotBytes · hz байт в секунду; игроков players.',
  ],
  walkthrough: {
    steps: [
      { title: 'Три отрезка пути', text: 'Без предсказания нажатие проходит три отрезка: ввод летит к серверу (полпинга), ждёт ближайшего тика (от 0 до tick), снапшот летит обратно (полпинга). Сумма — и есть «задержка управления», которую чувствует игрок.', code: `function confirmDelay(sendTime, rtt, tick) {\n  const arrive = sendTime + rtt / 2;\n  const processed = Math.ceil(arrive / tick) * tick;\n  return processed + rtt / 2 - sendTime;\n}` },
      { title: 'На числах', text: 'RTT 150, тик 50, ввод в 100 мс: долетит к 175; тики в 150 и 200 — ближайший не раньше 175 — это 200; снапшот вернётся к 275; 275 − 100 = 175 мс. При RTT 100 ввод приходит ровно к тику 150 и ничего не ждёт: 100 мс.' },
      { title: 'Трафик', text: 'Снапшот обо всех — заголовок + по perPlayer байт на игрока: 8 + 16 · 12 = 200 байт. Каждому из 16 — 20 раз в секунду: 200 · 20 · 16 = 64 000 байт/с. Удвоили игроков — снапшот вдвое больше и получателей вдвое больше: вчетверо больше трафика.', code: `function snapshotBytes(players, perPlayer, header) {\n  return header + players * perPlayer;\n}\nfunction serverUpload(players, perPlayer, header, hz) {\n  return snapshotBytes(players, perPlayer, header) * hz * players;\n}` },
    ],
    mistakes: [
      'Забыть ожидание тика: rtt вместо rtt + ожидание — на RTT 150 и тике 50 получится 150, а не 175.',
      'Math.floor вместо Math.ceil: «обработать» ввод на тике, который был ДО его прихода.',
      'Забыть умножить на число получателей: трафик сервера — это снапшот × частота × игроки.',
    ],
  },
});

export const serverTask = exercise({
  id: 'game-mp-server',
  title: 'Авторитетный сервер с тиками',
  level: 'M',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * createServer({ start, step, min, max }) — сервер одного игрока в коридоре [min, max].
 *
 *   receive(packet) — пакет дошёл: { arrive, inputs: [[seq, dir], …] } (seq — номер ввода у клиента).
 *                     Не применять сразу — положить в очередь.
 *   tick(now)       — тик сервера: взять из очереди все пакеты с arrive ≤ now (остальные оставить),
 *                     все пары [seq, dir] из них — по возрастанию seq; применить каждый ввод ОДИН раз:
 *                     seq ≤ последнего применённого — пропустить (повтор или опоздал).
 *                     Движение: x += dir · step, затем зажать в [min, max].
 *                     Клиенту не верим: dir не −1 и не 1 — считать 0 (но seq всё равно засчитать).
 *                     Вернуть снапшот { tick, t: now, x, ack } — tick: 0, 1, 2…; ack — последний применённый seq
 *                     (−1, если ещё ничего).
 *   x               — текущая позиция (геттер).
 */
function createServer({ start = 0, step = 5, min = 0, max = 400 } = {}) {
  // твой код
}
`,
  solution: SERVER_FN,
  demo: `${LINK}
// ← / → — честный ввод, C — «чит»: шлём dir = 20. Пинг 100 мс. Сервер применяет только −1, 0, 1.
const server = createServer({ start: 200 });
const up = createLink(), down = createLink();
let now = 0, n = 0, seq = 0, claimed = 200, shown = 200;
runGame({
  step: 0.025,
  update() {
    now += 25; n++;
    let dir = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    if (keys.has('KeyC')) dir = 20;
    claimed = Math.min(400, Math.max(0, claimed + dir * 5));
    up.send(now, { arrive: now + 50, inputs: [[seq++, dir]] }, 50, 0);
    for (const p of up.receive(now)) server.receive(p);
    if (n % 2 === 0) down.send(now, server.tick(now), 50, 0);
    for (const s of down.receive(now)) shown = s.x;
  },
  draw() {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    lane(70, 'клиент «думает», что он тут (с читом C — улетает)', '#ef4444', claimed);
    lane(140, 'сервер: только −1, 0, 1, по одному разу', '#22c55e', server.x);
    lane(210, 'что пришло клиенту в снапшоте', '#38bdf8', shown);
    caption('← / → — ввод, C — чит dir = 20: сервер считает его нулём', 'клиент шлёт намерения, а не позицию — позицию решает сервер');
  },
});
`,
  tests: `${ref(SERVER_FN, ['createServer'])}
it('ввод не применяется до тика; тик берёт только дошедшие', () => {
  const s = createServer({ start: 100 });
  s.receive({ arrive: 40, inputs: [[0, 1]] });
  s.receive({ arrive: 60, inputs: [[1, 1]] });
  expect(s.x).toBe(100);
  expect(s.tick(50)).toEqual({ tick: 0, t: 50, x: 105, ack: 0 });
  expect(s.tick(100)).toEqual({ tick: 1, t: 100, x: 110, ack: 1 });
  expect(s.tick(150)).toEqual({ tick: 2, t: 150, x: 110, ack: 1 });
});
it('пустой сервер: ack −1', () => {
  expect(createServer({ start: 7 }).tick(0)).toEqual({ tick: 0, t: 0, x: 7, ack: -1 });
});
it('по возрастанию seq, даже если пакеты пришли не по порядку', () => {
  const s = createServer({ start: 0, step: 10, min: 0, max: 15 });
  s.receive({ arrive: 30, inputs: [[1, -1]] });
  s.receive({ arrive: 20, inputs: [[0, 1]] });
  // по порядку: 0 + 10 = 10, 10 − 10 = 0. Наоборот было бы 0 → 0 (упор) → 10.
  expect(s.tick(50).x).toBe(0);
});
it('четыре пакета задом наперёд: применяются все, по порядку seq', () => {
  const s = createServer({ start: 100 });
  for (const q of [3, 2, 1, 0]) s.receive({ arrive: 10 + q, inputs: [[q, 1]] });
  expect(s.tick(50)).toEqual({ tick: 0, t: 50, x: 120, ack: 3 });
});
it('повторы и опоздавшие не применяются второй раз', () => {
  const s = createServer({ start: 100 });
  s.receive({ arrive: 10, inputs: [[0, 1], [1, 1], [2, 1]] });
  s.tick(50);
  s.receive({ arrive: 60, inputs: [[1, 1], [2, 1], [3, 1]] }); // повтор 1 и 2 — для надёжности
  s.receive({ arrive: 70, inputs: [[2, 1]] });                 // опоздавший
  expect(s.tick(100)).toEqual({ tick: 1, t: 100, x: 120, ack: 3 });
});
it('потерянный ввод не ждём: после 3 сразу 5', () => {
  const s = createServer({ start: 100 });
  s.receive({ arrive: 10, inputs: [[3, 1]] });
  s.receive({ arrive: 20, inputs: [[5, 1]] });
  expect(s.tick(50)).toEqual({ tick: 0, t: 50, x: 110, ack: 5 });
  s.receive({ arrive: 60, inputs: [[4, 1]] });
  expect(s.tick(100).x).toBe(110);
});
it('клиенту не верим: dir 20, 0.5, "1" — как 0, но ack засчитан', () => {
  const s = createServer({ start: 100 });
  s.receive({ arrive: 0, inputs: [[0, 20], [1, 0.5], [2, '1'], [3, -1]] });
  expect(s.tick(0)).toEqual({ tick: 0, t: 0, x: 95, ack: 3 });
});
it('позиция зажата в [min, max]', () => {
  const s = createServer({ start: 395, step: 5, min: 0, max: 400 });
  s.receive({ arrive: 0, inputs: [[0, 1], [1, 1], [2, 1]] });
  expect(s.tick(0).x).toBe(400);
});
it('длинный случайный сценарий — как у эталона', () => {
  let seed = 3;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const a = createServer({ start: 200 }), b = refCreateServer({ start: 200 });
  for (let m = 0; m < 60; m++) {
    for (let k = 0; k < 3; k++) {
      const seq = Math.floor(rnd() * 150), dir = [-1, 0, 1, 3][Math.floor(rnd() * 4)];
      const p = { arrive: m * 50 + Math.floor(rnd() * 120), inputs: [[seq, dir], [seq + 1, -dir]] };
      a.receive(p); b.receive(p);
    }
    expect(a.tick(m * 50)).toEqual(b.tick(m * 50));
  }
});
`,
  hints: [
    'В tick: ready = queue.filter(p => p.arrive <= now), queue = остальные. Пары — ready.flatMap(p => p.inputs), сортировка по p[0].',
    'Храни lastSeq = −1. Пара с seq ≤ lastSeq — пропустить; иначе применить и lastSeq = seq.',
    'Проверка «не верим клиенту»: dir === −1 || dir === 1 ? dir : 0. Строка "1" — не 1.',
  ],
  walkthrough: {
    steps: [
      { title: 'Очередь до тика', text: 'Сервер живёт тиками: ввод, пришедший между тиками, ждёт. Так все игроки обрабатываются в одном порядке и в одни моменты — состояние в снапшоте согласовано. receive только кладёт пакет в очередь; tick забирает из неё то, что уже пришло.', code: `receive(packet) { queue.push(packet); },\ntick(now) {\n  const ready = queue.filter((p) => p.arrive <= now);\n  queue = queue.filter((p) => p.arrive > now);\n  …\n}` },
      { title: 'Каждый ввод — один раз', text: 'В пакете может лежать несколько вводов (клиент повторяет прошлые на случай потери), пакеты могут прийти не по порядку. Поэтому все пары сортируем по seq и применяем только новые: seq > lastSeq. lastSeq и есть ack — его клиент получит в снапшоте и поймёт, какие вводы сервер уже учёл.', code: `const pairs = ready.flatMap((p) => p.inputs).sort((a, b) => a[0] - b[0]);\nfor (const [seq, input] of pairs) {\n  if (seq <= lastSeq) continue;\n  const dir = input === -1 || input === 1 ? input : 0;\n  x = Math.min(max, Math.max(min, x + dir * step));\n  lastSeq = seq;\n}` },
      { title: 'Почему не позиция', text: 'Клиент шлёт намерение («нажал вправо»), а не «я в точке 380». Сервер сам двигает игрока по своим правилам: скорость, стены, границы. Подделать можно только намерение — и оно проверяется: dir вне {−1, 0, 1} превращается в 0. Ввод при этом засчитан (ack растёт) — иначе честный клиент повторял бы его вечно.' },
    ],
    mistakes: [
      'Применять ввод сразу в receive — порядок зависит от прихода пакетов, а снапшот получается «посреди» обработки.',
      'Не сортировать по seq — опоздавший пакет 4 после 5 сдвинет игрока в другом порядке, чем у клиента.',
      'Ждать потерянный ввод (не применять 5, пока нет 4) — один потерянный пакет останавливает игрока навсегда.',
      'Не засчитывать ack для отброшенного «читерского» ввода — честный клиент с багом будет слать его снова и снова.',
      'dir == 1 вместо === 1 — строка "1" пройдёт проверку.',
    ],
  },
});

export const predictorTask = exercise({
  id: 'game-mp-predictor',
  title: '🔧 createPredictor: предсказание клиента и сверка с сервером',
  level: 'S',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * createPredictor({ start, step, min, max, redundancy }) — клиент со своим игроком.
 *
 *   input(dir)      — тик клиента: следующий seq (0, 1, 2…), запомнить [seq, dir] как неподтверждённый,
 *                     сразу сдвинуть x (x += dir · step, зажать в [min, max]).
 *                     Вернуть пакет { seq, inputs } — inputs: последние (1 + redundancy) неподтверждённых
 *                     пар [seq, dir] по возрастанию (копии, а не ссылки на внутренние массивы).
 *   onSnapshot(s)   — пришёл снапшот { tick, x, ack }:
 *                     1) s.tick ≤ последнего принятого tick — старый, вернуть false и ничего не менять;
 *                     2) выбросить неподтверждённые с seq ≤ s.ack;
 *                     3) x = s.x — позиция сервера;
 *                     4) повторить оставшиеся неподтверждённые по порядку (с тем же зажатием);
 *                     вернуть true.
 *   x, pending      — геттеры: позиция и число неподтверждённых вводов.
 *
 * План: let x, seq = −1, lastTick = −1, pending = []; move(pos, dir) — с зажатием.
 */
function createPredictor({ start = 0, step = 5, min = 0, max = 400, redundancy = 0 } = {}) {
  // твой код
}
`,
  solution: PRED_FN,
  demo: `${SERVER_FN}${LINK}
// Твой предиктор в сети с пингом 160 мс и потерями. ← / → — ввод, L — потери 20 %, R — повтор 3 вводов.
let loss = 0, redundancy = 0, now = 0, n = 0, jumps = 0, server, pred, up, down;
function reset() {
  server = createServer({ start: 200 });
  pred = createPredictor({ start: 200, redundancy });
  up = createLink(); down = createLink();
}
reset();
addEventListener('keydown', (e) => {
  if (e.code === 'KeyL') loss = loss ? 0 : 0.2;
  if (e.code === 'KeyR') { redundancy = redundancy ? 0 : 3; reset(); }
});
runGame({
  step: 0.025,
  update() {
    now += 25; n++;
    const dir = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    const pk = pred.input(dir);
    if (pk) up.send(now, pk, 80, loss);
    if (n % 2 === 0) {
      for (const p of up.receive(now)) server.receive({ arrive: now, inputs: p.inputs || [] });
      down.send(now, server.tick(now), 80, loss);
    }
    for (const s of down.receive(now)) {
      const before = pred.x;
      pred.onSnapshot(s);
      if (Math.abs(pred.x - before) > 0.01) jumps++;
    }
  },
  draw() {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    lane(90, 'твой клиент (кольцо — сервер)', '#22c55e', pred.x || 0, server.x);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px sans-serif';
    ctx.fillText('неподтверждённых: ' + pred.pending + '   поправок: ' + jumps, 40, 140);
    caption('пинг 160 мс. Без потерь поправок 0; L — потери 20 %; R — повтор 3 вводов в пакете',
      'держи → : зелёный идёт сразу, кольцо догоняет его через пинг');
  },
});
`,
  tests: `${ref(PRED_FN, ['createPredictor'])}
it('input: двигает сразу, seq с нуля, пакет с одним вводом', () => {
  const p = createPredictor({ start: 100 });
  expect(p.input(1)).toEqual({ seq: 0, inputs: [[0, 1]] });
  expect(p.input(1)).toEqual({ seq: 1, inputs: [[1, 1]] });
  expect(p.x).toBe(110);
  expect(p.pending).toBe(2);
});
it('сверка из урока: снапшот (105, ack 0) при вводах 0…3 → 105 + 15 = 120', () => {
  const p = createPredictor({ start: 100 });
  for (let i = 0; i < 4; i++) p.input(1);
  expect(p.x).toBe(120);
  expect(p.onSnapshot({ tick: 3, x: 105, ack: 0 })).toBe(true);
  expect(p.x).toBe(120);
  expect(p.pending).toBe(3);
});
it('сервер потерял ввод: снапшот (110, ack 2) → 110 + 5 = 115', () => {
  const p = createPredictor({ start: 100 });
  for (let i = 0; i < 4; i++) p.input(1);
  p.onSnapshot({ tick: 3, x: 105, ack: 0 });
  p.onSnapshot({ tick: 4, x: 110, ack: 2 });
  expect(p.x).toBe(115);
  expect(p.pending).toBe(1);
  p.input(-1);
  expect(p.x).toBe(110);
});
it('старый снапшот после нового — false и без изменений', () => {
  const p = createPredictor({ start: 100 });
  for (let i = 0; i < 4; i++) p.input(1);
  p.onSnapshot({ tick: 5, x: 110, ack: 1 });
  expect(p.onSnapshot({ tick: 4, x: 105, ack: 0 })).toBe(false);
  expect(p.onSnapshot({ tick: 5, x: 0, ack: 3 })).toBe(false);
  expect(p.x).toBe(120);
  expect(p.pending).toBe(2);
});
it('повтор идёт с зажатием в [min, max]', () => {
  const p = createPredictor({ start: 390, max: 400 });
  p.input(1); p.input(1); p.input(1);
  expect(p.x).toBe(400);
  p.onSnapshot({ tick: 0, x: 380, ack: -1 });
  expect(p.x).toBe(395);
});
it('redundancy: в пакете последние 1 + r неподтверждённых, копиями', () => {
  const p = createPredictor({ start: 100, redundancy: 2 });
  p.input(1); p.input(0);
  expect(p.input(-1).inputs).toEqual([[0, 1], [1, 0], [2, -1]]);
  const pk = p.input(1);
  expect(pk.inputs).toEqual([[1, 0], [2, -1], [3, 1]]);
  pk.inputs[0][1] = 99;
  p.onSnapshot({ tick: 0, x: 100, ack: 0 });
  expect(p.x).toBe(100); // 100 + 0 − 5 + 5: внутренний массив не испорчен
  p.onSnapshot({ tick: 1, x: 100, ack: 2 });
  expect(p.input(0).inputs).toEqual([[3, 1], [4, 0]]); // подтверждённые не повторяем
});
it('случайный поток вводов и снапшотов — как у эталона', () => {
  let seed = 11;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const a = createPredictor({ start: 200, redundancy: 1 }), b = refCreatePredictor({ start: 200, redundancy: 1 });
  let seq = -1;
  for (let i = 0; i < 400; i++) {
    if (rnd() < 0.6) {
      const d = [-1, 0, 1][Math.floor(rnd() * 3)];
      expect(a.input(d)).toEqual(b.input(d));
      seq++;
    } else {
      const s = { tick: Math.floor(i / 3 - rnd() * 4), x: Math.floor(rnd() * 400), ack: seq - Math.floor(rnd() * 6) };
      expect(a.onSnapshot(s)).toBe(b.onSnapshot(s));
    }
    expect(a.x).toBe(b.x);
    expect(a.pending).toBe(b.pending);
  }
});
`,
  hints: [
    'Внутри: let x = start, seq = −1, lastTick = −1, pending = []. move(pos, dir) = Math.min(max, Math.max(min, pos + dir · step)).',
    'input: seq++, pending.push([seq, dir]), x = move(x, dir). inputs: pending.slice(−(redundancy + 1)).map(([s, d]) => [s, d]).',
    'onSnapshot: if (s.tick <= lastTick) return false; lastTick = s.tick; pending = pending.filter(([q]) => q > s.ack); x = s.x; for (const [, d] of pending) x = move(x, d).',
    'Геттеры в объекте: get x() { return x; }, get pending() { return pending.length; }.',
  ],
  walkthrough: {
    steps: [
      { title: 'Предсказание', text: 'Ввод применяется у себя сразу — тем же кодом движения, что и на сервере. Ввод запоминается как «неподтверждённый»: сервер его ещё не видел. Пакет уходит с номером seq — по нему сервер скажет, до какого ввода он дошёл (ack).', code: `input(dir) {\n  seq++;\n  pending.push([seq, dir]);\n  x = move(x, dir);\n  return { seq, inputs: pending.slice(-(redundancy + 1)).map(([s, d]) => [s, d]) };\n}` },
      { title: 'Сверка', text: 'Снапшот — правда о прошлом: позиция после ввода ack. Встаём туда, выбрасываем подтверждённые вводы и повторяем остальные — те, что ещё в пути. Если сервер получил всё, результат совпадает с предсказанием до пикселя: игрок не видит ничего. Если какой-то ввод потерялся — позиция поправится на его шаг.', code: `onSnapshot(s) {\n  if (s.tick <= lastTick) return false;\n  lastTick = s.tick;\n  pending = pending.filter(([q]) => q > s.ack);\n  x = s.x;\n  for (const [, d] of pending) x = move(x, d);\n  return true;\n}` },
      { title: 'На числах', text: 'Старт 100, шаг 5, вводы 0…3 вправо → x = 120. Снапшот (105, ack 0): остались вводы 1, 2, 3 → 105 + 15 = 120 — совпало. Снапшот (110, ack 2), но сервер потерял ввод 1: остался ввод 3 → 110 + 5 = 115. Минус 5 — та самая поправка.' },
      { title: 'Старые снапшоты', text: 'С разбросом задержки снапшот тика 4 может прийти после снапшота тика 5. Применить его — откатиться в прошлое и выбросить уже выброшенное: вводы, которые он не подтверждает, уже удалены. Поэтому номер тика проверяется первым делом.' },
    ],
    mistakes: [
      'Повторять вводы до x = s.x — повтор теряется, клиент прыгает назад к серверу (это 🐞 следующей задачи).',
      'filter(q >= s.ack) — подтверждённый ввод повторяется второй раз, клиент убегает вперёд на шаг.',
      'Повторять без зажатия в [min, max] — у стены клиент «проходит сквозь» на время сверки.',
      'Отдавать в пакет сами массивы из pending — кто-то снаружи поменяет их и испортит повтор.',
      'Двигать по dt кадра, а не фиксированным шагом на ввод, — сервер посчитает другое расстояние, поправки будут всегда.',
    ],
  },
});

export const jumpBug = exercise({
  id: 'game-mp-jump-bug',
  title: 'Рывок при каждом подтверждении',
  level: 'M',
  kind: 'bug',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * Предиктор из урока, но игрок дёргается назад при каждом снапшоте, а при разбросе задержки иногда
 * откатывается в прошлое. Найди две ошибки в onSnapshot. Остальное верно.
 */
function createPredictor({ start = 0, step = 5, min = 0, max = 400, redundancy = 0 } = {}) {
  let x = start;
  let seq = -1;
  let lastTick = -1;
  let pending = [];
  const move = (pos, dir) => Math.min(max, Math.max(min, pos + dir * step));
  return {
    get x() { return x; },
    get pending() { return pending.length; },
    input(dir) {
      seq++;
      pending.push([seq, dir]);
      x = move(x, dir);
      return { seq, inputs: pending.slice(-(redundancy + 1)).map(([s, d]) => [s, d]) };
    },
    onSnapshot(snap) {
      lastTick = snap.tick;
      pending = pending.filter(([s]) => s > snap.ack);
      for (const [, dir] of pending) x = move(x, dir);
      x = snap.x;
      return true;
    },
  };
}
`,
  solution: PRED_FN,
  demo: `${SERVER_FN}${LINK}
// Пинг 200 мс, разброс ±40 мс. Держи → : с ошибкой зелёный дёргается назад к кольцу (серверу).
const server = createServer({ start: 100 });
const pred = createPredictor({ start: 100 });
const up = createLink(), down = createLink();
let now = 0, n = 0, back = 0;
runGame({
  step: 0.025,
  update() {
    now += 25; n++;
    const dir = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
    up.send(now, pred.input(dir), 100, 0);
    if (n % 2 === 0) {
      for (const p of up.receive(now)) server.receive({ arrive: now, inputs: p.inputs });
      down.send(now, server.tick(now), 60 + Math.random() * 80, 0);
    }
    for (const s of down.receive(now)) {
      const before = pred.x;
      pred.onSnapshot(s);
      if (pred.x < before - 0.01) back++;
    }
  },
  draw() {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    lane(90, 'клиент (кольцо — сервер)', '#22c55e', pred.x, server.x);
    ctx.fillStyle = back ? '#ef4444' : '#94a3b8';
    ctx.font = '12px sans-serif';
    ctx.fillText('рывков назад: ' + back, 40, 140);
    caption('держи → : верный предиктор не дёргается назад ни разу', 'пинг 200 мс, разброс ±40 мс — снапшоты приходят не по порядку');
  },
});
`,
  tests: `
it('после снапшота — позиция сервера ПЛЮС повтор неподтверждённых', () => {
  const p = createPredictor({ start: 100 });
  for (let i = 0; i < 4; i++) p.input(1);
  p.onSnapshot({ tick: 1, x: 105, ack: 0 });
  expect(p.x).toBe(120);
});
it('без потерь игрок не дёргается: каждый снапшот — то же x', () => {
  const p = createPredictor({ start: 0 });
  const truth = [];
  let srv = 0;
  for (let i = 0; i < 20; i++) {
    p.input(1);
    truth.push(srv += 5);
    if (i >= 4) {
      const before = p.x;
      p.onSnapshot({ tick: i, x: truth[i - 4], ack: i - 4 });
      expect(p.x).toBe(before);
    }
  }
});
it('старый снапшот после нового — игнорировать', () => {
  const p = createPredictor({ start: 100 });
  for (let i = 0; i < 4; i++) p.input(1);
  p.onSnapshot({ tick: 5, x: 110, ack: 1 });
  expect(p.onSnapshot({ tick: 4, x: 105, ack: 0 })).toBe(false);
  expect(p.onSnapshot({ tick: 5, x: 0, ack: 3 })).toBe(false); // тот же тик второй раз — тоже старый
  expect(p.x).toBe(120);
  expect(p.pending).toBe(2);
});
`,
  hints: [
    'Посчитай руками: вводы 0…3 вправо от 100, снапшот (105, ack 0). Что останется в x после последней строки onSnapshot?',
    'Повтор неподтверждённых должен идти ОТ позиции сервера — значит, после x = snap.x, а не до.',
    'Снапшот тика 4 пришёл после тика 5. Что в коде мешает его применить? Ничего — а должно.',
  ],
  walkthrough: {
    steps: [
      { title: 'Ошибка 1: порядок строк', text: 'Повтор неподтверждённых вводов делается от текущего x, а потом x затирается позицией сервера. Итог — клиент встаёт ровно туда, где сервер был полпинга назад: при каждом снапшоте игрок прыгает назад на все вводы «в пути». На RTT 200 и шаге 5 каждые 25 мс это 8 вводов — 40 пикселей назад.', code: `x = snap.x;\nfor (const [, dir] of pending) x = move(x, dir);` },
      { title: 'Ошибка 2: нет проверки номера тика', text: 'lastTick присваивается, но не проверяется. При разбросе задержки снапшот тика 4 приходит после тика 5 и откатывает позицию в прошлое; хуже того, вводы, которые он «не подтверждает», уже выброшены более новым снапшотом — повторять нечего, и откат остаётся до следующего снапшота.', code: `if (snap.tick <= lastTick) return false;\nlastTick = snap.tick;` },
    ],
    mistakes: [
      'Исправить только порядок — без разброса задержки всё хорошо, на настоящей сети игрок иногда «телепортируется» назад.',
      'Сравнивать snap.ack вместо snap.tick — ack может не расти несколько тиков подряд (игрок стоит, вводы потерялись), и честные новые снапшоты будут выброшены.',
    ],
  },
});

export const interpTask = exercise({
  id: 'game-mp-interp',
  title: 'Буфер интерполяции для чужих игроков',
  level: 'M',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * createInterpolator(delay) — чужого игрока рисуем в прошлом, между двумя пришедшими снапшотами.
 *
 *   push(snap)        — снапшот { t, x } (t — время сервера). Хранить по возрастанию t: снапшоты приходят
 *                       не по порядку. Снапшот с уже имеющимся t — пропустить.
 *   sample(serverNow) — rt = serverNow − delay (момент, который рисуем). Вернуть { x, state }:
 *                       буфер пуст                → { x: null, state: 'empty' };
 *                       rt раньше первого         → { x: первый.x, state: 'early' };
 *                       a — последний с t ≤ rt, b — следующий за ним:
 *                         b есть                  → { x: a.x + (b.x − a.x) · (rt − a.t) / (b.t − a.t), state: 'interp' };
 *                         b нет (новых ещё нет)   → { x: a.x, state: 'hold' }.
 *                       После вызова удалить снапшоты СТАРШЕ a — они больше не понадобятся
 *                       (serverNow только растёт).
 *   size              — геттер: сколько снапшотов в буфере.
 */
function createInterpolator(delay) {
  // твой код
}
`,
  solution: INTERP_FN,
  demo: `${LINK}
// Бот на сервере ходит по кругу; снапшоты 10 Гц, пинг 80 мс, L — потери 25 %. Голубой — твой интерполятор.
const interp = createInterpolator(100);
const link = createLink();
let now = 0, last = -1000, loss = 0, raw = null;
addEventListener('keydown', (e) => { if (e.code === 'KeyL') loss = loss ? 0 : 0.25; });
const bot = (t) => ({ x: 240 + Math.cos(t / 700) * 150 });
runGame({
  update(dt) {
    now += dt * 1000;
    if (now - last >= 100) { last = now; link.send(now, { t: now, x: bot(now).x }, 40, loss); }
    for (const s of link.receive(now)) { interp.push(s); raw = s; }
  },
  draw() {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    const s = interp.sample(now - 40);
    lane(70, 'сервер сейчас', '#64748b', bot(now).x - 40);
    lane(130, 'последний снапшот (рывками)', '#ef4444', raw ? raw.x - 40 : 0);
    lane(190, 'интерполяция: 100 мс в прошлом, плавно' + (s && s.state === 'hold' ? ' — буфер пуст!' : ''), s && s.state === 'hold' ? '#f59e0b' : '#38bdf8', s && s.x !== null ? s.x - 40 : 0);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px sans-serif';
    ctx.fillText('в буфере: ' + interp.size, 40, 225);
    caption('снапшоты 10 Гц, пинг 80 мс. L — потери 25 %', 'голубой отстаёт от серого, зато движется плавно');
  },
});
`,
  tests: `${ref(INTERP_FN, ['createInterpolator'])}
it('пример из урока: снапшоты 1000 и 1050, рисуем 1030', () => {
  const b = createInterpolator(100);
  b.push({ t: 1000, x: 240 });
  b.push({ t: 1050, x: 230 });
  expect(b.sample(1130)).toEqual({ x: 234, state: 'interp' });
});
it('пустой буфер, раньше первого, ровно на снапшоте', () => {
  const b = createInterpolator(100);
  expect(b.sample(500)).toEqual({ x: null, state: 'empty' });
  b.push({ t: 1000, x: 10 });
  b.push({ t: 1100, x: 30 });
  expect(b.sample(1050)).toEqual({ x: 10, state: 'early' });
  expect(b.sample(1100)).toEqual({ x: 10, state: 'interp' });
  expect(b.sample(1150)).toEqual({ x: 20, state: 'interp' });
});
it('новых нет — держим последний (hold)', () => {
  const b = createInterpolator(50);
  b.push({ t: 0, x: 0 });
  b.push({ t: 50, x: 10 });
  expect(b.sample(130)).toEqual({ x: 10, state: 'hold' });
  b.push({ t: 100, x: 20 });
  expect(b.sample(135)).toEqual({ x: 17, state: 'interp' });
});
it('не по порядку и дубликаты', () => {
  const b = createInterpolator(0);
  b.push({ t: 100, x: 100 });
  b.push({ t: 0, x: 0 });
  b.push({ t: 50, x: 40 });
  b.push({ t: 50, x: 999 });
  expect(b.size).toBe(3);
  expect(b.sample(25)).toEqual({ x: 20, state: 'interp' });
  expect(b.sample(75)).toEqual({ x: 70, state: 'interp' });
});
it('старше a удаляются — буфер не растёт', () => {
  const b = createInterpolator(100);
  for (let i = 0; i < 100; i++) {
    b.push({ t: i * 50, x: i });
    b.sample(i * 50);
  }
  expect(b.size).toBeLessThanOrEqual(4);
  expect(b.sample(99 * 50)).toEqual({ x: 97, state: 'interp' });
});
it('потерянный снапшот: интерполяция через дыру', () => {
  const b = createInterpolator(100);
  b.push({ t: 0, x: 0 });
  b.push({ t: 150, x: 30 }); // 50 и 100 потерялись
  expect(b.sample(160)).toEqual({ x: 12, state: 'interp' });
});
it('случайный поток — как у эталона', () => {
  let seed = 5;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const a = createInterpolator(100), e = refCreateInterpolator(100);
  for (let now = 0; now < 4000; now += 10) {
    if (rnd() < 0.3) {
      const s = { t: Math.floor(now / 50) * 50 - Math.floor(rnd() * 3) * 50, x: Math.floor(rnd() * 400) };
      a.push(s); e.push(s);
    }
    expect(a.sample(now)).toEqual(e.sample(now));
    expect(a.size).toBe(e.size);
  }
});
`,
  hints: [
    'push: if (buf.some(s => s.t === snap.t)) return; buf.push(snap); buf.sort((a, b) => a.t − b.t).',
    'sample: rt = serverNow − delay. Пустой → empty; rt < buf[0].t → early. Иначе i с конца, пока buf[i].t > rt — i−−.',
    'Удалить старше a: buf = buf.slice(i). Тогда a = buf[0], b = buf[1].',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему в прошлом', text: 'Снапшоты приходят 20 раз в секунду, а рисуем мы 60. Если рисовать последний пришедший, чужой игрок прыгает ступеньками. Если рисовать момент немного в прошлом, у нас уже есть снапшоты по обе стороны от него — между ними можно плавно провести линию. Задержка delay — запас: обычно два интервала снапшотов, чтобы одна потеря не оставила без пары.' },
      { title: 'Найти пару', text: 'Буфер отсортирован по времени сервера. Идём с конца, пока снапшот новее rt, — получаем a, последний не позже rt. Следующий за ним — b. Всё старше a больше не нужно: время только растёт.', code: `let i = buf.length - 1;\nwhile (buf[i].t > rt) i--;\nbuf = buf.slice(i);\nconst a = buf[0];\nconst b = buf[1];` },
      { title: 'Смешать', text: 'k = (rt − a.t) / (b.t − a.t) — какая доля пути от a до b пройдена. Пример: a = (1000, 240), b = (1050, 230), rt = 1030 → k = 30 / 50 = 0,6 → x = 240 + (230 − 240) · 0,6 = 234. Если b нет — буфер кончился: держим a.x и ждём (state hold).', code: `if (!b) return { x: a.x, state: 'hold' };\nconst k = (rt - a.t) / (b.t - a.t);\nreturn { x: a.x + (b.x - a.x) * k, state: 'interp' };` },
    ],
    mistakes: [
      'Интерполировать по времени прихода пакета, а не по времени сервера, — разброс задержки превращается в рывки.',
      'Не сортировать при push — опоздавший снапшот окажется в конце, и пара a, b будет «наоборот».',
      'Удалять и сам a — следующий кадр останется без левой точки, получится early или hold.',
      'delay меньше интервала снапшотов — буфер постоянно пуст, игрок стоит и прыгает.',
    ],
  },
});

export const lagCompTask = exercise({
  id: 'game-mp-lagcomp',
  title: 'Перемотка для попаданий (lag compensation)',
  level: 'S',
  env: 'game',
  size: [480, 300],
  starter: `
/**
 * createHistory(keepMs) — история позиций цели на сервере.
 *   record(t, x) — тик сервера записал позицию (t растёт). Хранить не дольше keepMs: удалять старые, но
 *                  оставить одну запись с t ≤ (последний t − keepMs), чтобы момент на границе считался точно.
 *   at(t)        — позиция в момент t: линейно между соседними записями; раньше первой — первая,
 *                  позже последней — последняя; пусто — null.
 *   size         — геттер: сколько записей.
 *
 * checkHit(history, shot, now, { radius, maxRewind }) — проверить выстрел.
 *   shot: { renderTime, aimX } — какой момент был на экране у стрелка и куда он целился.
 *   Перематываем в t = max(shot.renderTime, now − maxRewind) — дальше maxRewind не верим.
 *   Вернуть { t, x, dist, hit }: x = history.at(t), dist = |x − aimX|, hit = dist ≤ radius.
 */
function createHistory(keepMs) {
  // твой код
}

function checkHit(history, shot, now, { radius, maxRewind }) {
  // твой код
}
`,
  solution: HISTORY_FN,
  demo: `${LINK}
// Сверху — сервер, снизу — экран стрелка (цель видна на 150 мс в прошлом). Щёлкни по нижней дорожке — выстрел.
const hist = createHistory(1000);
let now = 0, shots = [];
const target = (t) => 200 + Math.sin(t / 400) * 170;
addEventListener('mousedown', (e) => {
  if (e.y < 150) return;
  const shot = { renderTime: now - 150, aimX: e.x - 40 };
  const later = now + 50; // пакет выстрела дойдёт через 50 мс
  shots.push({ shot, at: later, done: false });
});
runGame({
  update(dt) {
    now += dt * 1000;
    hist.record(now, target(now));
    for (const s of shots) if (!s.done && s.at <= now) {
      s.done = true;
      s.plain = checkHit(hist, s.shot, now, { radius: 10, maxRewind: 0 });
      s.rewind = checkHit(hist, s.shot, now, { radius: 10, maxRewind: 300 });
    }
    if (shots.length > 6) shots.shift();
  },
  draw() {
    ctx.fillStyle = '#0b0e14';
    ctx.fillRect(0, 0, width, height);
    lane(80, 'сервер сейчас', '#64748b', target(now));
    lane(190, 'экран стрелка: цель 150 мс назад — щёлкни по ней', '#38bdf8', target(now - 150));
    ctx.font = '12px sans-serif';
    shots.filter((s) => s.done).slice(-3).forEach((s, i) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText('без перемотки: ' + (s.plain && s.plain.hit ? 'попал' : 'мимо') + ' (' + Math.round(s.plain ? s.plain.dist : 0) + ' px)   ' +
        'с перемоткой: ' + (s.rewind && s.rewind.hit ? 'попал' : 'мимо') + ' (' + Math.round(s.rewind ? s.rewind.dist : 0) + ' px)', 40, 222 + i * 14);
    });
    caption('', 'щелчок по голубой цели: сервер проверяет в момент, который ты видел');
  },
});
`,
  tests: `${ref(HISTORY_FN, ['createHistory', 'checkHit'])}
it('at: между записями — линейно, по краям — крайние, пусто — null', () => {
  const h = createHistory(1000);
  expect(h.at(5)).toBe(null);
  h.record(1250, 215);
  h.record(1300, 205);
  h.record(1350, 195);
  expect(h.at(1275)).toBe(210);
  expect(h.at(1300)).toBe(205);
  expect(h.at(1000)).toBe(215);
  expect(h.at(9999)).toBe(195);
});
it('пример из урока: прицел 215, сервер в 1450 — A в 175; перемотка в 1250 — попадание', () => {
  const h = createHistory(1000);
  const xs = { 1200: 225, 1250: 215, 1300: 205, 1350: 195, 1400: 185, 1450: 175 };
  for (const [t, x] of Object.entries(xs)) h.record(Number(t), x);
  expect(checkHit(h, { renderTime: 1250, aimX: 215 }, 1450, { radius: 8, maxRewind: 0 })).toEqual({ t: 1450, x: 175, dist: 40, hit: false });
  expect(checkHit(h, { renderTime: 1250, aimX: 215 }, 1450, { radius: 8, maxRewind: 300 })).toEqual({ t: 1250, x: 215, dist: 0, hit: true });
});
it('maxRewind: дальше не перематываем', () => {
  const h = createHistory(5000);
  for (let t = 0; t <= 2000; t += 50) h.record(t, t / 10);
  const r = checkHit(h, { renderTime: 500, aimX: 50 }, 2000, { radius: 5, maxRewind: 300 });
  expect(r).toEqual({ t: 1700, x: 170, dist: 120, hit: false });
});
it('ровно на границе радиуса — попадание', () => {
  const h = createHistory(1000);
  h.record(0, 100);
  expect(checkHit(h, { renderTime: 0, aimX: 108 }, 0, { radius: 8, maxRewind: 100 }).hit).toBe(true);
  expect(checkHit(h, { renderTime: 0, aimX: 108.5 }, 0, { radius: 8, maxRewind: 100 }).hit).toBe(false);
});
it('история не растёт, но граница окна считается точно', () => {
  const h = createHistory(300);
  for (let t = 0; t <= 5000; t += 50) h.record(t, t);
  expect(h.size).toBeLessThanOrEqual(8);
  expect(h.at(4700)).toBe(4700);
  expect(h.at(4725)).toBe(4725);
  const g = createHistory(300);
  for (let t = 0; t <= 5000; t += 70) g.record(t, t);
  expect(g.at(4970 - 300)).toBe(4670);
});
it('случайная история и выстрелы — как у эталона', () => {
  let seed = 9;
  const rnd = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 4294967296);
  const a = createHistory(400), b = refCreateHistory(400);
  for (let t = 0; t < 6000; t += 50) {
    const x = Math.floor(rnd() * 400);
    a.record(t, x); b.record(t, x);
    expect(a.size).toBe(b.size);
    const shot = { renderTime: t - Math.floor(rnd() * 600), aimX: Math.floor(rnd() * 400) };
    const o = { radius: 8, maxRewind: 300 };
    expect(checkHit(a, shot, t, o)).toEqual(refCheckHit(b, shot, t, o));
  }
});
`,
  hints: [
    'record: list.push({ t, x }); затем while (list.length > 1 && list[1].t <= t − keepMs) list.shift() — удаляем первую, пока ВТОРАЯ уже за границей.',
    'at: краевые случаи сначала; потом i от 0, пока list[i + 1].t < t; a = list[i], b = list[i + 1]; x = a.x + (b.x − a.x) · (t − a.t) / (b.t − a.t).',
    'checkHit: t = Math.max(shot.renderTime, now − maxRewind), x = history.at(t), dist = Math.abs(x − shot.aimX).',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему промах без перемотки', text: 'Стрелок видит цель в прошлом: полпинга (снапшот летел к нему) плюс буфер интерполяции. Его выстрел летит к серверу ещё полпинга и ждёт тика. В уроке: B видит момент 1400 − 50 − 100 = 1250, сервер проверяет на тике 1450 — разница 200 мс; цель идёт 200 px/с — ушла на 40 px. Хитбокс ±8 — промах, хотя на экране стрелка прицел был точно на цели.' },
      { title: 'История', text: 'Сервер записывает позицию каждый тик и держит записи за последние keepMs. Чтобы момент на самой границе окна считался точно, оставляем одну запись на границе или раньше: удаляем первую, только когда вторая уже не новее границы.', code: `record(t, x) {\n  list.push({ t, x });\n  while (list.length > 1 && list[1].t <= t - keepMs) list.shift();\n}` },
      { title: 'Перемотка с пределом', text: 'Сервер берёт позицию цели в момент, который был на экране стрелка, — и сравнивает с прицелом. Время стрелка приходит от клиента, а клиенту не верим: «я стрелял секунду назад» — чит. Поэтому перематываем не дальше maxRewind (в Source-движке по умолчанию — 1 с, часто меньше).', code: `function checkHit(history, shot, now, { radius, maxRewind }) {\n  const t = Math.max(shot.renderTime, now - maxRewind);\n  const x = history.at(t);\n  const dist = Math.abs(x - shot.aimX);\n  return { t, x, dist, hit: dist <= radius };\n}` },
    ],
    mistakes: [
      'Удалять записи старше границы целиком — момент «ровно 300 мс назад» окажется раньше первой записи и вернётся неточным.',
      'Брать ближайшую запись без интерполяции — при тике 50 мс ошибка до половины шага цели.',
      'Верить renderTime без предела — читер «стреляет в прошлое» и попадает в того, кто уже за стеной.',
      'Перематывать стрелка вместе с целями — стрелок стреляет из своего настоящего, перематывают только цели.',
    ],
  },
});

// ---------- Predict и квизы ----------

export const reconcilePredict = predict({
  id: 'game-mp-reconcile-predict',
  level: 'M',
  code: `
const step = 5;
let x = 100, pending = [];
function input(seq, dir) { pending.push([seq, dir]); x += dir * step; }
function snapshot(sx, ack) {
  pending = pending.filter(([s]) => s > ack);
  x = sx;
  for (const [, d] of pending) x += d * step;
}
input(0, 1); input(1, 1); input(2, 1); input(3, 1);
console.log(x, pending.length);
snapshot(105, 0);
console.log(x, pending.length);
snapshot(110, 2);
console.log(x, pending.length);
input(4, -1);
console.log(x);
`,
  expected: ['120 4', '120 3', '115 1', '110'],
});

export const transportQuiz = quiz({
  id: 'game-mp-transport-quiz',
  level: 'M',
  question: 'Шутер в браузере шлёт ввод 60 раз в секунду и снапшоты 20 раз в секунду. Что верно про транспорт?',
  options: [
    { text: 'WebSocket работает поверх TCP: потерянный пакет задерживает все следующие, пока его не перешлют', correct: true, explain: 'TCP доставляет всё и по порядку. Потеря превращается в задержку всей очереди (head-of-line blocking) — на графике пинга это «пила».' },
    { text: 'В RTCDataChannel можно выключить порядок и повторы: { ordered: false, maxRetransmits: 0 }', correct: true, explain: 'Так канал ведёт себя почти как UDP: пакет доходит или теряется, а новые не ждут старых. Для снапшотов это то, что нужно.' },
    { text: 'WebTransport даёт датаграммы (ненадёжно) и потоки (надёжно) в одном соединении', correct: true, explain: 'Работает поверх HTTP/3 (QUIC). Поддержка в браузерах ещё неполная — проверяйте перед выбором.' },
    { text: 'Из браузера можно открыть обычный UDP-сокет к серверу', explain: 'Нет: прямого UDP в вебе нет. Только WebRTC (DTLS/SCTP поверх UDP) и WebTransport (QUIC).' },
    { text: 'Для пошаговой игры (шахматы) нужен ненадёжный канал', explain: 'Нет: в шахматах важен каждый ход и порядок — WebSocket идеален, задержка в 100 мс никому не мешает.' },
  ],
});

export const trustQuiz = quiz({
  id: 'game-mp-trust-quiz',
  level: 'J',
  question: 'Почему клиент шлёт серверу «нажал вправо», а не «я в точке (380, 120)»?',
  options: [
    { text: 'Клиент можно подменить: позицию подделать легко, а ввод сервер проверит своими правилами', correct: true, explain: 'Авторитетный сервер сам двигает игрока: скорость, стены, кулдауны. Подделать можно только намерение, и оно проверяется.' },
    { text: 'Сервер может применить ввод в том же порядке и на том же тике, что и для всех остальных', correct: true, explain: 'Одно согласованное состояние мира — его и рассылают в снапшотах.' },
    { text: 'Ввод занимает меньше байт, чем координаты', explain: 'Обычно правда, но не это главное. Главное — кто решает, где игрок.' },
    { text: 'Позицию нельзя сериализовать в JSON', explain: 'Можно. Дело в доверии, а не в формате.' },
  ],
});

export const interpQuiz = quiz({
  id: 'game-mp-interp-quiz',
  level: 'M',
  question: 'Снапшоты 20 Гц, пинг 100 мс, буфер интерполяции 100 мс. Что верно (числа — из урока)?',
  options: [
    { text: 'Чужого игрока B видит на 150 мс в прошлом: полпинга + буфер', correct: true, explain: 'Момент отрисовки — оценка времени сервера (t − 50) минус буфер (100).' },
    { text: 'Буфер 100 мс — это два интервала снапшотов: одна потеря не оставит без пары', correct: true, explain: 'С потерями 25 % и буфером 100 мс A «замирал» на 235 мс из 2,4 с; с буфером 50 — на 565 мс.' },
    { text: 'Себя клиент тоже рисует через буфер интерполяции', explain: 'Нет: себя — предсказанием, сразу. Иначе управление запаздывало бы на пинг + буфер.' },
    { text: 'Экстраполяция (продолжить движение по последней скорости) всегда лучше: нет задержки', explain: 'Нет: на поворотах и остановках экстраполяция промахивается и потом дёргает игрока назад. Её используют для техники и снарядов, где движение предсказуемо.' },
  ],
});

export const lockstepQuiz = quiz({
  id: 'game-mp-lockstep-quiz',
  level: 'S',
  question: 'Стратегия на 8 игроков, у каждого по 200 юнитов. Почему здесь часто выбирают lockstep, а не снапшоты?',
  options: [
    { text: 'Шлют только команды игроков, а мир каждый считает сам — 1600 юнитов в снапшотах не нужны', correct: true, explain: 'Трафик зависит от числа команд, а не от числа юнитов.' },
    { text: 'Нужен строгий детерминизм: одни команды → одинаковый мир у всех, до бита', correct: true, explain: 'Порядок обхода, случайность с общим зерном, осторожность с плавающей точкой; рассинхрон ловят сравнением контрольных сумм состояния.' },
    { text: 'Шаг ждёт команды всех игроков, поэтому ввод исполняется с задержкой (input delay)', correct: true, explain: 'Команда на шаг N + 2: пока она летит, считаются шаги N и N + 1. Для стратегии 100–200 мс задержки приказа терпимо.' },
    { text: 'Lockstep защищает от читов «вижу сквозь туман войны»', explain: 'Наоборот: у каждого клиента полный мир, значит, и всё, что в тумане. Это известная слабость lockstep.' },
  ],
});
