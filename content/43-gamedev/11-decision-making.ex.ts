import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общие куски кода для песочниц, задач и демо. Решения ученика (canSee, stepEnemy, sequence…) вставляются в песочницы
// как «готовые», а в демо задач — подставляет ученик. Числа в уроке посчитаны именно с этими константами.

const DRAW = `
function drawBg() { ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height); }
function drawText(lines, x = 12, y = 20, color = '#e2e8f0') {
  ctx.font = '12px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = color;
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * 15));
}
function drawDot(p, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); }
function drawRing(p, r, color, dash = []) {
  ctx.strokeStyle = color; ctx.setLineDash(dash);
  ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
}
`;

// ---------- Зрение: конус ----------

const CAN_SEE = `
function canSee(enemy, target, viewDist, halfAngleDeg) {
  const dx = target.x - enemy.pos.x, dy = target.y - enemy.pos.y;
  const d = Math.hypot(dx, dy);
  if (d > viewDist) return false;                       // слишком далеко
  if (d === 0) return true;                             // стоим на нём: направления нет, но видим
  const cos = (dx * enemy.facing.x + dy * enemy.facing.y) / d;   // косинус угла между «куда смотрю» и «где цель»
  return cos >= Math.cos((halfAngleDeg * Math.PI) / 180);        // меньший угол = больший косинус
}
`;

const VISION_SCENE = `
// Страж смотрит в направлении facing. Цель — мышь. Зелёный конус — «видит», красный — «не видит».
// Пробел — вращение / страж смотрит на мышь. ↑ / ↓ — шире / уже конус (половина угла, в градусах).
let HALF = 40;
const VIEW_DIST = 140;
const guard = { pos: { x: 240, y: 135 }, facing: { x: 1, y: 0 } };
let angle = 0, spin = true;
addEventListener('keydown', (e) => {
  if (e.code === 'Space') spin = !spin;
  if (e.code === 'ArrowUp') HALF = Math.min(180, HALF + 5);
  if (e.code === 'ArrowDown') HALF = Math.max(5, HALF - 5);
});
let sees = false, cosNow = 0;
runGame({
  update(dt) {
    const m = { x: mouse.x || 360, y: mouse.y || 135 };
    if (spin) angle += 0.7 * dt;
    else angle = Math.atan2(m.y - guard.pos.y, m.x - guard.pos.x);
    guard.facing = { x: Math.cos(angle), y: Math.sin(angle) };
    sees = canSee(guard, m, VIEW_DIST, HALF);
    const d = Math.hypot(m.x - guard.pos.x, m.y - guard.pos.y) || 1;
    cosNow = ((m.x - guard.pos.x) * guard.facing.x + (m.y - guard.pos.y) * guard.facing.y) / d;
  },
  draw() {
    drawBg();
    const h = (HALF * Math.PI) / 180;
    ctx.fillStyle = sees ? 'rgba(34,197,94,0.28)' : 'rgba(239,68,68,0.18)';
    ctx.beginPath(); ctx.moveTo(guard.pos.x, guard.pos.y); ctx.arc(guard.pos.x, guard.pos.y, VIEW_DIST, angle - h, angle + h); ctx.closePath(); ctx.fill();
    drawDot(guard.pos, 7, '#f97316');
    ctx.strokeStyle = '#f97316'; ctx.beginPath(); ctx.moveTo(guard.pos.x, guard.pos.y); ctx.lineTo(guard.pos.x + guard.facing.x * 18, guard.pos.y + guard.facing.y * 18); ctx.stroke();
    drawDot({ x: mouse.x || 360, y: mouse.y || 135 }, 5, sees ? '#22c55e' : '#ef4444');
    drawText(['половина угла ' + HALF + '°  (cos = ' + Math.cos((HALF * Math.PI) / 180).toFixed(3) + ')', 'cos до цели: ' + cosNow.toFixed(3) + (sees ? '  → видит' : '  → не видит')]);
  },
});
`;

// ---------- Конечный автомат врага ----------

const FSM_CONST = `
// Пороги автомата (px, секунды, здоровье). Числа в уроке посчитаны с ними.
const VIEW = 120;        // игрок ближе — патрульный замечает его
const LOSE = 180;        // дальше — враг теряет игрока (больше VIEW: «гистерезис», см. урок)
const ATTACK = 30;       // ближе — бьёт
const ATTACK_OUT = 40;   // дальше — перестаёт бить (больше ATTACK)
const LOW_HP = 25;       // здоровье ниже — бежит
const SAFE = 250;        // убежал дальше — успокоился
const LOSE_TIME = 2;     // секунд подряд игрок должен быть дальше LOSE, чтобы враг сдался
`;

const STEP_ENEMY = `
function stepEnemy(e, s, dt) {
  const inFight = e.state === 'chase' || e.state === 'attack';
  if (inFight && s.hp < LOW_HP) { e.state = 'flee'; e.timer = 0; return e.state; }
  if (e.state === 'patrol') {
    if (s.dist < VIEW) { e.state = 'chase'; e.timer = 0; }
  } else if (e.state === 'chase') {
    if (s.dist < ATTACK) { e.state = 'attack'; e.timer = 0; }
    else if (s.dist > LOSE) {
      e.timer += dt;
      if (e.timer >= LOSE_TIME) { e.state = 'patrol'; e.timer = 0; }
    } else e.timer = 0;
  } else if (e.state === 'attack') {
    if (s.dist > ATTACK_OUT) { e.state = 'chase'; e.timer = 0; }
  } else if (e.state === 'flee') {
    if (s.dist > SAFE) { e.state = 'patrol'; e.timer = 0; }
  }
  return e.state;
}
`;

const FSM_SCENE = `
// Враг (кружок) и игрок (мышь). Круги: серый — «заметил» (VIEW), оранжевый — «потерял» (LOSE), красный — «бьёт» (ATTACK).
// H — «наивный» автомат с одним порогом и без таймера (для сравнения). J — шум измерения дистанции ±6 px вкл/выкл.
// Подразни: держи мышь у серого круга. С гистерезисом враг переключается редко, наивный — дрожит.
let naive = false, noisy = true;
const e = { pos: { x: 60, y: 135 }, state: 'patrol', timer: 0, hp: 100 };
const WPS = [{ x: 60, y: 135 }, { x: 420, y: 135 }];
let wp = 1;
const COLORS = { patrol: '#94a3b8', chase: '#f97316', attack: '#ef4444', flee: '#38bdf8' };
const switches = [];                                       // моменты смены состояния (в секундах игры)
let clock = 0;
addEventListener('keydown', (ev) => {
  if (ev.code === 'KeyH') naive = !naive;
  if (ev.code === 'KeyJ') noisy = !noisy;
});
function stepNaive(en, s) {
  if (en.state === 'flee') { if (s.dist > VIEW) en.state = 'patrol'; }
  else if (s.hp < LOW_HP && s.dist < VIEW) en.state = 'flee';
  else en.state = s.dist < ATTACK ? 'attack' : s.dist < VIEW ? 'chase' : 'patrol';
  return en.state;
}
function moveTo(from, to, speed, dt) {
  const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy);
  if (d < 1e-6) return;
  const k = Math.min(1, (speed * dt) / d);
  from.x += dx * k; from.y += dy * k;
}
runGame({
  update(dt) {
    clock += dt;
    const p = { x: mouse.x || 360, y: mouse.y || 135 };
    const real = Math.hypot(p.x - e.pos.x, p.y - e.pos.y);
    const s = { dist: Math.max(0, real + (noisy ? (Math.random() * 2 - 1) * 6 : 0)), hp: e.hp };
    const before = e.state;
    if (naive) stepNaive(e, s); else stepEnemy(e, s, dt);
    if (e.state !== before) switches.push(clock);
    while (switches.length && switches[0] < clock - 10) switches.shift();
    if (e.state === 'patrol') {
      const t = WPS[wp];
      moveTo(e.pos, t, 40, dt);
      if (Math.hypot(t.x - e.pos.x, t.y - e.pos.y) < 4) wp = 1 - wp;
      e.hp = Math.min(100, e.hp + 6 * dt);
    } else if (e.state === 'chase') moveTo(e.pos, p, 80, dt);
    else if (e.state === 'attack') e.hp = Math.max(0, e.hp - 14 * dt);
    else if (e.state === 'flee') {
      moveTo(e.pos, { x: e.pos.x + (e.pos.x - p.x), y: e.pos.y + (e.pos.y - p.y) }, 90, dt);
      e.hp = Math.min(100, e.hp + 8 * dt);
    }
    e.pos.x = Math.max(10, Math.min(width - 10, e.pos.x)); e.pos.y = Math.max(10, Math.min(height - 10, e.pos.y));
  },
  draw() {
    drawBg();
    drawRing(e.pos, VIEW, 'rgba(148,163,184,0.6)', [4, 4]);
    if (!naive) drawRing(e.pos, LOSE, 'rgba(249,115,22,0.5)', [2, 5]);
    drawRing(e.pos, ATTACK, 'rgba(239,68,68,0.6)');
    drawDot(e.pos, 8, COLORS[e.state]);
    drawDot({ x: mouse.x || 360, y: mouse.y || 135 }, 4, '#f8fafc');
    drawText([
      (naive ? 'НАИВНЫЙ (один порог)' : 'автомат с гистерезисом') + '   состояние: ' + e.state,
      'hp ' + e.hp.toFixed(0) + '   таймер потери ' + e.timer.toFixed(1) + ' с   переключений за 10 с: ' + switches.length,
      'H — наивный / нормальный, J — шум ' + (noisy ? 'вкл' : 'выкл'),
    ]);
  },
});
`;

// ---------- Дерево поведения ----------

const BT_CONST = `
// Три статуса узла и два готовых листа. Узел — объект с методом tick(bb): bb — «доска» (blackboard): общие данные
// агента, которые читают и пишут узлы. tick возвращает SUCCESS, FAILURE или RUNNING («ещё делаю»).
const SUCCESS = 'success', FAILURE = 'failure', RUNNING = 'running';
const cond = (pred) => ({ tick: (bb) => (pred(bb) ? SUCCESS : FAILURE) });   // условие: вопрос «да/нет»
const act = (fn) => ({ tick: (bb) => fn(bb) });                                // действие: сам возвращает статус
`;

const BT_NODES = `
function sequence(...children) {
  return { tick(bb) {
    for (const c of children) { const s = c.tick(bb); if (s !== SUCCESS) return s; }
    return SUCCESS;
  } };
}
function selector(...children) {
  return { tick(bb) {
    for (const c of children) { const s = c.tick(bb); if (s !== FAILURE) return s; }
    return FAILURE;
  } };
}
function inverter(child) {
  return { tick(bb) { const s = child.tick(bb); return s === SUCCESS ? FAILURE : s === FAILURE ? SUCCESS : RUNNING; } };
}
`;

const BT_SCENE = `
// Страж с деревом поведения. Мышь — игрок. F — «ранен» (вкл/выкл). Дерево тикается каждый кадр; справа — какой узел что вернул
// на последнем тике (зелёный SUCCESS, красный FAILURE, жёлтый RUNNING, серый — узел не опрашивали).
//   selector                       «попробуй по очереди»
//     sequence                       «ранен И игрок рядом → убегай»
//       cond ранен и близко?
//       act бежать
//     sequence                       «игрок виден → драка»
//       cond виден?
//       selector
//         sequence  [ cond рядом? , act бить ]
//         act  преследовать
//     act  патрулировать
const bb = { dist: 999, hurt: false };
const g = { pos: { x: 60, y: 135 }, hp: 100 };
let wp = 1;
const WPS = [{ x: 60, y: 135 }, { x: 300, y: 135 }];
addEventListener('keydown', (ev) => { if (ev.code === 'KeyF') bb.hurt = !bb.hurt; });
function moveTo(from, to, speed, dt) {
  const dx = to.x - from.x, dy = to.y - from.y, d = Math.hypot(dx, dy);
  if (d < 1e-6) return;
  const k = Math.min(1, (speed * dt) / d);
  from.x += dx * k; from.y += dy * k;
}
const rows = [];
function N(row, depth, label, node) {
  const n = { row, depth, label, last: '–', tick(b) { n.last = node.tick(b); return n.last; } };
  rows.push(n);
  return n;
}
let dtNow = 1 / 60, player = { x: 360, y: 135 };
const tree = N(0, 0, 'selector', selector(
  N(1, 1, 'sequence', sequence(
    N(2, 2, 'ранен и близко?', cond((b) => b.hurt && b.dist < 150)),
    N(3, 2, 'бежать', act(() => { moveTo(g.pos, { x: g.pos.x + (g.pos.x - player.x), y: g.pos.y + (g.pos.y - player.y) }, 90, dtNow); return RUNNING; })),
  )),
  N(4, 1, 'sequence', sequence(
    N(5, 2, 'игрок виден (< 120)?', cond((b) => b.dist < 120)),
    N(6, 2, 'selector', selector(
      N(7, 3, 'sequence', sequence(
        N(8, 4, 'рядом (< 30)?', cond((b) => b.dist < 30)),
        N(9, 4, 'бить', act(() => RUNNING)),
      )),
      N(10, 3, 'преследовать', act(() => { moveTo(g.pos, player, 80, dtNow); return RUNNING; })),
    )),
  )),
  N(11, 1, 'патрулировать', act(() => {
    moveTo(g.pos, WPS[wp], 40, dtNow);
    if (Math.hypot(WPS[wp].x - g.pos.x, WPS[wp].y - g.pos.y) < 4) wp = 1 - wp;
    return RUNNING;
  })),
));
const COL = { success: '#22c55e', failure: '#ef4444', running: '#facc15', '–': '#64748b' };
runGame({
  update(dt) {
    dtNow = dt;
    player = { x: mouse.x || 360, y: mouse.y || 135 };
    bb.dist = Math.hypot(player.x - g.pos.x, player.y - g.pos.y);
    for (const r of rows) r.last = '–';
    tree.tick(bb);
  },
  draw() {
    drawBg();
    drawRing(g.pos, 120, 'rgba(148,163,184,0.5)', [4, 4]);
    drawDot(g.pos, 8, bb.hurt ? '#38bdf8' : '#f97316');
    drawDot(player, 4, '#f8fafc');
    ctx.font = '11px monospace';
    for (const r of rows) {
      const x = 270 + r.depth * 10, y = 24 + r.row * 17;
      ctx.fillStyle = COL[r.last]; ctx.fillRect(x - 12, y - 8, 8, 8);
      ctx.fillStyle = '#e2e8f0'; ctx.fillText(r.label, x, y);
    }
    drawText(['F — ранен: ' + (bb.hurt ? 'да' : 'нет'), 'до игрока ' + bb.dist.toFixed(0)], 12, height - 30);
  },
});
`;

// ---------- Utility AI ----------

const UTILITY_FUNCS = `
function curve(kind, x) {
  const t = Math.max(0, Math.min(1, x));                // вход всегда приводим к отрезку 0…1
  if (kind === 'quadratic') return t * t;
  if (kind === 'inverse') return 1 - t;
  return t;                                             // 'linear' и всё незнакомое
}
function utility(action, world) {
  if (action.considerations.length === 0) return 0;     // без причин — незачем
  let u = 1;
  for (const c of action.considerations) u *= curve(c.curve, c.input(world));
  return u;
}
function choose(actions, world, current, inertia) {
  let best = null, bestScore = 0;
  for (const a of actions) {
    let s = utility(a, world);
    if (a.name === current) s *= 1 + inertia;            // инерция: текущему делу — небольшая надбавка
    if (s > bestScore) { best = a.name; bestScore = s; }
  }
  return best;
}
`;

const UTILITY_SCENE = `
// Жилец с тремя «потребностями» от 0 (всё хорошо) до 1 (совсем плохо): голод, усталость, скука.
// У каждого дела — причины-кривые: что чем сильнее, тем охотнее. Каждый кадр жилец выбирает дело с наибольшей полезностью.
// Пробел — инерция 0 / 0.3. Без инерции, когда оценки близки, жилец дёргается между делами; с ней — доводит дело до конца.
let inertia = 0.3, current = null, switches = 0;
const need = { hunger: 0.2, tired: 0.2, bored: 0.2 };
const actions = [
  { name: 'есть',    considerations: [{ input: (w) => w.hunger, curve: 'quadratic' }] },
  { name: 'спать',   considerations: [{ input: (w) => w.tired, curve: 'quadratic' }] },
  { name: 'играть',  considerations: [{ input: (w) => w.bored, curve: 'linear' }, { input: (w) => w.tired, curve: 'inverse' }] },
  { name: 'работать', considerations: [{ input: () => 0.35, curve: 'linear' }] },
];
addEventListener('keydown', (e) => { if (e.code === 'Space') inertia = inertia === 0 ? 0.3 : 0; });
const clamp01 = (v) => Math.max(0, Math.min(1, v));
let scores = [];
runGame({
  update(dt) {
    need.hunger += 0.03 * dt; need.tired += 0.02 * dt; need.bored += 0.04 * dt;
    const pick = choose(actions, need, current, inertia);
    if (pick !== current) { current = pick; switches++; }
    if (current === 'есть') need.hunger -= 0.2 * dt;
    if (current === 'спать') need.tired -= 0.15 * dt;
    if (current === 'играть') { need.bored -= 0.3 * dt; need.tired += 0.05 * dt; }
    if (current === 'работать') { need.hunger += 0.03 * dt; need.tired += 0.03 * dt; need.bored += 0.05 * dt; }
    for (const k of Object.keys(need)) need[k] = clamp01(need[k]);
    scores = actions.map((a) => ({ name: a.name, u: utility(a, need) * (a.name === current ? 1 + inertia : 1) }));
  },
  draw() {
    drawBg();
    const bars = [['голод', need.hunger, '#f97316'], ['усталость', need.tired, '#38bdf8'], ['скука', need.bored, '#c084fc']];
    bars.forEach(([n, v, c], i) => {
      ctx.fillStyle = '#1e293b'; ctx.fillRect(110, 40 + i * 28, 160, 14);
      ctx.fillStyle = c; ctx.fillRect(110, 40 + i * 28, 160 * v, 14);
      drawText([n + ' ' + v.toFixed(2)], 12, 51 + i * 28);
    });
    scores.forEach((s, i) => {
      ctx.fillStyle = '#1e293b'; ctx.fillRect(330, 40 + i * 28, 130, 14);
      ctx.fillStyle = s.name === current ? '#22c55e' : '#64748b'; ctx.fillRect(330, 40 + i * 28, 130 * s.u, 14);
      drawText([s.name + ' ' + s.u.toFixed(2)], 330, 36 + i * 28 - 2, '#cbd5e1');
    });
    drawText(['сейчас: ' + (current || '—') + '    инерция ' + inertia + '    смен дела: ' + switches, 'Пробел — включить / выключить инерцию'], 12, height - 32);
  },
});
`;

// ---------- Песочницы ----------

export const visionLab = playground({
  id: 'game-vision-lab',
  title: 'Конус зрения: косинус вместо угла',
  env: 'game',
  code: `${DRAW}${CAN_SEE}${VISION_SCENE}`,
  size: [480, 270],
});

export const fsmLab = playground({
  id: 'game-fsm-lab',
  title: 'Автомат врага: гистерезис и таймер против дрожания',
  env: 'game',
  code: `${DRAW}${FSM_CONST}${STEP_ENEMY}${FSM_SCENE}`,
  size: [480, 270],
});

export const btLab = playground({
  id: 'game-bt-lab',
  title: 'Дерево поведения: что вернул каждый узел на этом тике',
  env: 'game',
  code: `${DRAW}${BT_CONST}${BT_NODES}${BT_SCENE}`,
  size: [480, 270],
});

export const utilityLab = playground({
  id: 'game-utility-lab',
  title: 'Utility AI: оценки дел и инерция',
  env: 'game',
  code: `${DRAW}${UTILITY_FUNCS}${UTILITY_SCENE}`,
  size: [480, 270],
});

// ---------- Задачи ----------

export const visionTask = exercise({
  id: 'game-ai-vision',
  title: 'canSee: видит ли страж цель (конус зрения)',
  level: 'M',
  env: 'game',
  starter: `
// Страж: enemy = { pos: { x, y }, facing: { x, y } } — facing единичной длины («куда смотрит нос»). target = { x, y }.
// Страж видит цель, если ОДНОВРЕМЕННО:
//   1) расстояние до цели не больше viewDist, и
//   2) угол между «куда смотрю» и «где цель» не больше halfAngleDeg (половина ширины конуса, в градусах).
// Угол искать не нужно: косинус угла между единичным вектором facing и направлением на цель — это скалярное произведение
//   cos = (dx · facing.x + dy · facing.y) / d,   где (dx, dy) = цель − страж, d — расстояние.
// Угол меньше ⇔ косинус больше, поэтому сравни cos с Math.cos(halfAngleDeg · π / 180).
// Края включаются: цель ровно на viewDist — видна. Цель ровно под стражем (d = 0) — видна (делить на 0 нельзя).
function canSee(enemy, target, viewDist, halfAngleDeg) {
  return false;
}
`,
  solution: CAN_SEE,
  tests: `
const mk = (fx, fy, px = 0, py = 0) => ({ pos: { x: px, y: py }, facing: { x: fx, y: fy } });
const at = (deg, r) => ({ x: Math.cos((deg * Math.PI) / 180) * r, y: Math.sin((deg * Math.PI) / 180) * r });

it('прямо по курсу, близко — видит', () => {
  expect(canSee(mk(1, 0), { x: 50, y: 0 }, 100, 45)).toBe(true);
});
it('за спиной — не видит', () => {
  expect(canSee(mk(1, 0), { x: -50, y: 0 }, 100, 45)).toBe(false);
});
it('дальше viewDist — не видит, даже прямо по курсу', () => {
  expect(canSee(mk(1, 0), { x: 101, y: 0 }, 100, 45)).toBe(false);
});
it('ровно на viewDist — видит (край включён)', () => {
  expect(canSee(mk(1, 0), { x: 100, y: 0 }, 100, 45)).toBe(true);
});
it('угол 44° при половине конуса 45° — видит, 46° — нет', () => {
  expect(canSee(mk(1, 0), at(44, 50), 100, 45)).toBe(true);
  expect(canSee(mk(1, 0), at(46, 50), 100, 45)).toBe(false);
});
it('вверх от курса и вниз от курса симметричны: −44° видит, −46° нет', () => {
  expect(canSee(mk(1, 0), at(-44, 50), 100, 45)).toBe(true);
  expect(canSee(mk(1, 0), at(-46, 50), 100, 45)).toBe(false);
});
it('курс вверх (ось y вниз, значит facing = (0, −1)): цель выше видна, ниже — нет', () => {
  expect(canSee(mk(0, -1), { x: 0, y: -50 }, 100, 45)).toBe(true);
  expect(canSee(mk(0, -1), { x: 0, y: 50 }, 100, 45)).toBe(false);
});
it('курс по диагонали (√½, √½): цель по диагонали видна, цель строго по оси x при узком конусе — нет', () => {
  const f = Math.SQRT1_2;
  expect(canSee(mk(f, f), { x: 30, y: 30 }, 100, 20)).toBe(true);
  expect(canSee(mk(f, f), { x: 50, y: 0 }, 100, 20)).toBe(false);
});
it('страж не в начале координат: расстояния и направления считаются от его позиции', () => {
  expect(canSee(mk(1, 0, 100, 100), { x: 150, y: 100 }, 80, 30)).toBe(true);
  expect(canSee(mk(1, 0, 100, 100), { x: 50, y: 100 }, 80, 30)).toBe(false);
  expect(canSee(mk(1, 0, 100, 100), { x: 100, y: 200 }, 80, 30)).toBe(false);
});
it('цель точно под стражем (d = 0) — видна, а не NaN', () => {
  expect(canSee(mk(1, 0, 7, 7), { x: 7, y: 7 }, 100, 10)).toBe(true);
});
it('половина конуса 180° — круговой обзор: видит и за спиной, но не дальше viewDist', () => {
  expect(canSee(mk(1, 0), { x: -50, y: 0 }, 100, 180)).toBe(true);
  expect(canSee(mk(1, 0), { x: -150, y: 0 }, 100, 180)).toBe(false);
});
it('узкий конус 10°: цель под углом 20° — не видна', () => {
  expect(canSee(mk(1, 0), at(20, 50), 100, 10)).toBe(false);
});
it('дальность не зависит от угла: у края конуса в пределах дальности — видит, за пределами — нет', () => {
  expect(canSee(mk(1, 0), at(40, 99), 100, 45)).toBe(true);
  expect(canSee(mk(1, 0), at(40, 101), 100, 45)).toBe(false);
});
it('функция не меняет аргументы', () => {
  const e = mk(1, 0, 3, 4), t = { x: 9, y: 9 };
  const before = JSON.stringify([e, t]);
  canSee(e, t, 100, 45);
  expect(JSON.stringify([e, t])).toBe(before);
});
`,
  demo: `${DRAW}${VISION_SCENE}`,
  hints: [
    'Сначала расстояние: `d = Math.hypot(dx, dy)`; если `d > viewDist` — сразу `false`. Потом особый случай `d === 0`.',
    'Скалярное произведение единичного `facing` и вектора `(dx, dy)` равно `d · cos(угла)`. Поделив на `d`, получишь сам косинус.',
    'Сравнение: `cos >= Math.cos(halfAngleDeg * Math.PI / 180)`. Меньше угол — больше косинус (на отрезке 0…180°), поэтому знак «больше или равно».',
  ],
  walkthrough: {
    steps: [
      { title: 'Два вопроса: далеко ли и туда ли смотрит', text: 'Зрение стража — сектор круга: центр в страже, радиус `viewDist`, ширина — `2 · halfAngleDeg`. Цель внутри, если она ближе радиуса и лежит в пределах половины ширины от курса в любую сторону.' },
      { title: 'Расстояние', text: 'Вектор на цель — `(dx, dy)`, его длина — `Math.hypot(dx, dy)`. Дальше `viewDist` — `false` сразу. Если `d` ровно 0, направления на цель нет, а делить на 0 нельзя: цель под ногами считаем видимой.' },
      { title: 'Угол без arccos', text: 'Для двух единичных стрелок скалярное произведение равно косинусу угла между ними. У нас `facing` единичный, а вектор на цель имеет длину `d` — поделим на неё. Пример: страж смотрит вправо `(1, 0)`, цель в `(100, 50)`: `d = 111,8`, `cos = 100 / 111,8 = 0,894` — это угол 26,6°.' },
      { title: 'Сравниваем косинусы', text: 'Порог — `Math.cos(45° в радианах) = 0,707`. Угол меньше ⇔ косинус больше, значит `cos >= порог`. `acos` не нужен: он медленнее и опасен около ±1 (из-за округления туда может прийти 1,0000001, и `acos` вернёт `NaN`).' },
      { title: 'Что проверяют тесты', text: 'Края (ровно `viewDist`), углы 44° и 46° при пороге 45° с обеих сторон, курс вверх при оси y вниз, страж не в нуле, цель под стражем и круговой обзор 180°.' },
    ],
    mistakes: [
      'Считать угол через `Math.atan2` обеих стрелок и вычитать: на границе ±180° разница скачет (350° и −10° — одно направление), и конус «ломается» за спиной. Косинус такой проблемы не имеет.',
      'Забыть поделить на `d`: скалярное произведение растёт вместе с расстоянием, и дальние цели «видны под любым углом».',
      'Не обработать `d === 0`: `0 / 0` даст `NaN`, а любое сравнение с `NaN` — `false`, значит страж не заметит игрока, стоящего прямо на нём.',
    ],
  },
});

export const enemyFsmTask = exercise({
  id: 'game-ai-fsm',
  title: 'stepEnemy: автомат врага с гистерезисом и таймером',
  level: 'M',
  env: 'game',
  starter: `${FSM_CONST}
// Враг: e = { state, timer }. state — 'patrol' | 'chase' | 'attack' | 'flee'. timer — секунды (нужен только в chase).
// Ощущения: s = { dist, hp } — расстояние до игрока и здоровье врага. dt — секунды с прошлого вызова.
// stepEnemy меняет e.state (и e.timer), и возвращает новое состояние. За ОДИН вызов — не больше ОДНОГО перехода.
//
// Правила (проверяй в таком порядке):
//   0) Если враг в chase или attack и s.hp < LOW_HP — он в flee (timer = 0). Это важнее всего остального.
//   1) patrol → chase, когда s.dist < VIEW.
//   2) chase → attack, когда s.dist < ATTACK.
//      chase → patrol, когда игрок дальше LOSE (s.dist > LOSE) ЛИШЬ LOSE_TIME секунд ПОДРЯД:
//        пока он дальше LOSE — копим e.timer += dt; когда timer >= LOSE_TIME — переходим и обнуляем;
//        как только игрок ближе или равен LOSE — timer = 0 (счёт «подряд» начинается заново).
//   3) attack → chase, когда s.dist > ATTACK_OUT.
//   4) flee → patrol, когда s.dist > SAFE.
//   При каждом переходе timer = 0.
function stepEnemy(e, s, dt) {
  return e.state;
}
`,
  solution: `${FSM_CONST}${STEP_ENEMY}`,
  tests: `
const mk = (state = 'patrol', timer = 0) => ({ state, timer });
const step = (e, dist, hp = 100, dt = 0.5) => stepEnemy(e, { dist, hp }, dt);

it('patrol: игрок далеко — остаётся patrol', () => {
  const e = mk(); expect(step(e, 200)).toBe('patrol'); expect(e.state).toBe('patrol');
});
it('patrol → chase при dist < VIEW (119), но не при ровно 120', () => {
  const a = mk(), b = mk();
  expect(step(a, 119)).toBe('chase');
  expect(step(b, 120)).toBe('patrol');
});
it('за один вызов — один переход: игрок рядом (dist 10) — patrol даёт chase, а не attack', () => {
  const e = mk(); expect(step(e, 10)).toBe('chase');
  expect(step(e, 10)).toBe('attack');
});
it('patrol с низким здоровьем и далёким игроком не бежит', () => {
  const e = mk(); expect(step(e, 300, 5)).toBe('patrol');
});
it('chase → attack при dist < ATTACK (29), но не при 30', () => {
  const a = mk('chase'), b = mk('chase');
  expect(step(a, 29)).toBe('attack');
  expect(step(b, 30)).toBe('chase');
});
it('chase: игрок между VIEW и LOSE (150) — враг продолжает погоню и таймер не растёт (гистерезис)', () => {
  const e = mk('chase');
  for (let i = 0; i < 20; i++) step(e, 150);
  expect(e.state).toBe('chase'); expect(e.timer).toBe(0);
});
it('chase: игрок дальше LOSE (200) — копится timer; сдаётся ровно на 4-м шаге по 0.5 с', () => {
  const e = mk('chase');
  expect(step(e, 200)).toBe('chase'); expect(e.timer).toBeCloseTo(0.5, 9);
  expect(step(e, 200)).toBe('chase');
  expect(step(e, 200)).toBe('chase');
  expect(step(e, 200)).toBe('patrol'); expect(e.timer).toBe(0);
});
it('chase: «подряд» — если игрок на секунду вернулся ближе LOSE, счёт начинается заново', () => {
  const e = mk('chase');
  step(e, 200); step(e, 200); step(e, 200);        // 1.5 с
  step(e, 150);                                     // вернулся — сброс
  expect(e.timer).toBe(0);
  expect(step(e, 200)).toBe('chase');
  expect(step(e, 200)).toBe('chase');
  expect(step(e, 200)).toBe('chase');
  expect(step(e, 200)).toBe('patrol');
});
it('chase: ровно LOSE (180) — не «дальше LOSE», таймер не копится', () => {
  const e = mk('chase');
  step(e, 180); step(e, 180); step(e, 180); step(e, 180);
  expect(e.state).toBe('chase');
});
it('таймер зависит от dt, а не от числа вызовов: один вызов с dt = 2 достаточно', () => {
  const e = mk('chase'); expect(stepEnemy(e, { dist: 300, hp: 100 }, 2)).toBe('patrol');
});
it('вход в chase обнуляет таймер (даже если там что-то осталось)', () => {
  const e = mk('patrol', 7); step(e, 50);
  expect(e.state).toBe('chase'); expect(e.timer).toBe(0);
});
it('attack: игрок на 35 (между ATTACK и ATTACK_OUT) — продолжает бить (гистерезис), на 40 — тоже, на 41 — chase', () => {
  const a = mk('attack'), b = mk('attack'), c = mk('attack');
  expect(step(a, 35)).toBe('attack');
  expect(step(b, 40)).toBe('attack');
  expect(step(c, 41)).toBe('chase');
});
it('hp < 25 в chase → flee; в attack → flee; ровно 25 — не бежит', () => {
  expect(step(mk('chase'), 100, 24)).toBe('flee');
  expect(step(mk('attack'), 10, 24)).toBe('flee');
  expect(step(mk('chase'), 100, 25)).toBe('chase');
});
it('flee важнее attack: игрок вплотную (dist 10), hp 10 — бежит, а не бьёт', () => {
  expect(step(mk('chase'), 10, 10)).toBe('flee');
});
it('flee важнее потери игрока: chase, игрок на 300, hp 10 — flee, а не patrol', () => {
  expect(step(mk('chase', 1.5), 300, 10, 1)).toBe('flee');
});
it('flee: остаётся на 250 и ближе, уходит в patrol на 251', () => {
  const a = mk('flee'), b = mk('flee'), c = mk('flee');
  expect(step(a, 100, 5)).toBe('flee');
  expect(step(b, 250, 5)).toBe('flee');
  expect(step(c, 251, 5)).toBe('patrol');
});
it('вернуть можно только текущее состояние: функция возвращает то же, что записала в e.state', () => {
  const e = mk('chase'); const r = step(e, 10); expect(r).toBe(e.state);
});
it('цепочка: patrol → chase → attack → flee → patrol', () => {
  const e = mk();
  expect(step(e, 100)).toBe('chase');
  expect(step(e, 20)).toBe('attack');
  expect(step(e, 20, 20)).toBe('flee');
  expect(step(e, 300, 20)).toBe('patrol');
});
`,
  demo: `${DRAW}${FSM_SCENE}`,
  hints: [
    'Сначала проверь «срочный» случай: `if ((e.state === "chase" || e.state === "attack") && s.hp < LOW_HP)` — переход во flee и сразу `return`. Остальные правила — после него.',
    'Дальше — по состояниям: `if (e.state === "patrol") … else if (e.state === "chase") … else if …`. В каждой ветке не больше одного перехода, поэтому всё остальное в ветке пропускается.',
    'Таймер: в `chase`, если `s.dist > LOSE`, делай `e.timer += dt` и проверяй `>= LOSE_TIME`; иначе (игрок не дальше LOSE) — `e.timer = 0`. Проверку `dist < ATTACK` делай раньше проверки на потерю.',
  ],
  walkthrough: {
    steps: [
      { title: 'Автомат — это таблица «состояние + условие → новое состояние»', text: 'Враг в каждый момент в одном из четырёх состояний. Для каждого выписаны условия выхода: patrol выходит, когда увидел игрока; chase — когда догнал или потерял; attack — когда игрок отошёл; flee — когда убежал. Вся функция — ветки по `e.state` и условия внутри них.' },
      { title: 'Приоритет «срочного»', text: 'Бегство должно побеждать всё: если сначала проверить «бей, если рядом», раненый враг будет драться до смерти. Поэтому правило 0 стоит первым и сразу делает `return`.' },
      { title: 'Два порога — гистерезис', text: 'Заметил на 120, а теряет на 180 (а бьёт на 30, а перестаёт на 40). Между порогами враг держится за то, что уже делает. Если порог один, игрок на границе (119 / 121 / 120 / 122 …) переключает врага каждый кадр: из-за шума измерения он дрожит между состояниями.' },
      { title: 'Таймер «подряд»', text: 'Потерять игрока недостаточно — надо потерять его на 2 секунды. В `chase` копим `e.timer += dt`, а стоит игроку вернуться — обнуляем. Берём `dt`, а не число кадров: при 30 и при 144 к/с враг сдаётся через одни и те же 2 секунды.' },
      { title: 'Один переход за вызов', text: 'Если игрок вплотную, patrol даёт chase, и лишь следующий вызов — attack. Это делает автомат предсказуемым: в каждом кадре видно ровно одно изменение, и его легко отлаживать.' },
    ],
    mistakes: [
      'Один порог для входа и выхода (`dist < 120 ? chase : patrol`): на границе враг переключается каждый кадр — дрожание, мигающая анимация, звук «заметил!» двадцать раз в секунду.',
      'Таймер потери считать в кадрах (`frames++ > 120`): на экране 30 к/с враг сдастся через 4 секунды вместо двух.',
      'Не обнулять таймер при возвращении игрока ближе LOSE: враг «накапливает» потерю за десять коротких отлучек и сдаётся, хотя игрок всё время рядом.',
    ],
  },
});

export const btTask = exercise({
  id: 'game-ai-bt',
  title: 'Мини-дерево поведения: sequence, selector, inverter',
  level: 'S',
  env: 'game',
  starter: `${BT_CONST}
// Каждый узел — объект { tick(bb) } и возвращает SUCCESS, FAILURE или RUNNING. Три составных узла напиши сам.
// Версия «без памяти»: каждый tick начинается с первого ребёнка заново.
//
//   sequence(...children) — «и»: по очереди тикает детей.
//       Ребёнок вернул не SUCCESS (FAILURE или RUNNING) — вернуть это же и дальше не идти.
//       Все дали SUCCESS — SUCCESS. Пустой sequence — SUCCESS.
//   selector(...children) — «или»: по очереди тикает детей.
//       Ребёнок вернул не FAILURE (SUCCESS или RUNNING) — вернуть это же и дальше не идти.
//       Все дали FAILURE — FAILURE. Пустой selector — FAILURE.
//   inverter(child) — «не»: SUCCESS ↔ FAILURE, а RUNNING остаётся RUNNING.
function sequence(...children) {
  return { tick(bb) { return SUCCESS; } };
}
function selector(...children) {
  return { tick(bb) { return FAILURE; } };
}
function inverter(child) {
  return { tick(bb) { return SUCCESS; } };
}
`,
  solution: `${BT_CONST}${BT_NODES}`,
  tests: `
const mk = () => {
  const log = [];
  const leaf = (name, status) => ({ tick() { log.push(name); return status; } });
  return { log, leaf };
};

it('sequence: все SUCCESS — SUCCESS, дети тикнуты по порядку', () => {
  const { log, leaf } = mk();
  expect(sequence(leaf('A', SUCCESS), leaf('B', SUCCESS), leaf('C', SUCCESS)).tick({})).toBe(SUCCESS);
  expect(log).toEqual(['A', 'B', 'C']);
});
it('sequence: FAILURE посередине — FAILURE, остальные не тикаются', () => {
  const { log, leaf } = mk();
  expect(sequence(leaf('A', SUCCESS), leaf('B', FAILURE), leaf('C', SUCCESS)).tick({})).toBe(FAILURE);
  expect(log).toEqual(['A', 'B']);
});
it('sequence: RUNNING посередине — RUNNING, остальные не тикаются', () => {
  const { log, leaf } = mk();
  expect(sequence(leaf('A', SUCCESS), leaf('B', RUNNING), leaf('C', SUCCESS)).tick({})).toBe(RUNNING);
  expect(log).toEqual(['A', 'B']);
});
it('sequence: пустой — SUCCESS', () => {
  expect(sequence().tick({})).toBe(SUCCESS);
});
it('sequence без памяти: следующий tick снова начинает с первого ребёнка', () => {
  const { log, leaf } = mk();
  const s = sequence(leaf('A', SUCCESS), leaf('B', RUNNING));
  s.tick({}); s.tick({});
  expect(log).toEqual(['A', 'B', 'A', 'B']);
});
it('selector: первый SUCCESS — SUCCESS, остальные не тикаются', () => {
  const { log, leaf } = mk();
  expect(selector(leaf('A', FAILURE), leaf('B', SUCCESS), leaf('C', SUCCESS)).tick({})).toBe(SUCCESS);
  expect(log).toEqual(['A', 'B']);
});
it('selector: все FAILURE — FAILURE, все тикнуты', () => {
  const { log, leaf } = mk();
  expect(selector(leaf('A', FAILURE), leaf('B', FAILURE)).tick({})).toBe(FAILURE);
  expect(log).toEqual(['A', 'B']);
});
it('selector: RUNNING — RUNNING, остальные не тикаются', () => {
  const { log, leaf } = mk();
  expect(selector(leaf('A', FAILURE), leaf('B', RUNNING), leaf('C', SUCCESS)).tick({})).toBe(RUNNING);
  expect(log).toEqual(['A', 'B']);
});
it('selector: пустой — FAILURE', () => {
  expect(selector().tick({})).toBe(FAILURE);
});
it('selector реактивен: когда условие слева поменялось, на следующем tick выбирается оно', () => {
  const bb = { danger: false };
  const { log, leaf } = mk();
  const t = selector(sequence(cond((b) => b.danger), leaf('hide', RUNNING)), leaf('work', RUNNING));
  expect(t.tick(bb)).toBe(RUNNING);
  bb.danger = true;
  expect(t.tick(bb)).toBe(RUNNING);
  expect(log).toEqual(['work', 'hide']);
});
it('inverter: SUCCESS → FAILURE, FAILURE → SUCCESS, RUNNING → RUNNING', () => {
  const { leaf } = mk();
  expect(inverter(leaf('A', SUCCESS)).tick({})).toBe(FAILURE);
  expect(inverter(leaf('A', FAILURE)).tick({})).toBe(SUCCESS);
  expect(inverter(leaf('A', RUNNING)).tick({})).toBe(RUNNING);
});
it('inverter тикает ребёнка ровно один раз и передаёт ему bb', () => {
  const seen = [];
  const child = { tick(bb) { seen.push(bb); return SUCCESS; } };
  const bb = { x: 1 };
  inverter(child).tick(bb);
  expect(seen).toEqual([bb]);
  expect(seen[0]).toBe(bb);
});
it('bb доходит до глубоких узлов: дерево читает и пишет общую доску', () => {
  const bb = { hp: 10, log: [] };
  const t = selector(
    sequence(cond((b) => b.hp < 20), act((b) => { b.log.push('heal'); b.hp += 15; return SUCCESS; })),
    act((b) => { b.log.push('fight'); return RUNNING; }),
  );
  expect(t.tick(bb)).toBe(SUCCESS);
  expect(t.tick(bb)).toBe(RUNNING);
  expect(bb.log).toEqual(['heal', 'fight']);
  expect(bb.hp).toBe(25);
});
it('inverter внутри sequence: «НЕ видит игрока → патрулировать»', () => {
  const bb = { sees: false };
  const { log, leaf } = mk();
  const t = sequence(inverter(cond((b) => b.sees)), leaf('patrol', RUNNING));
  expect(t.tick(bb)).toBe(RUNNING);
  bb.sees = true;
  expect(t.tick(bb)).toBe(FAILURE);
  expect(log).toEqual(['patrol']);
});
it('узлы независимы: два sequence не влияют друг на друга', () => {
  const { log, leaf } = mk();
  const a = sequence(leaf('a1', SUCCESS)), b = sequence(leaf('b1', FAILURE));
  a.tick({}); b.tick({}); a.tick({});
  expect(log).toEqual(['a1', 'b1', 'a1']);
});
`,
  demo: `${DRAW}${BT_SCENE}`,
  hints: [
    '`sequence`: `for (const c of children) { const s = c.tick(bb); if (s !== SUCCESS) return s; } return SUCCESS;`. `selector` — зеркало: условие `s !== FAILURE`, в конце `return FAILURE`.',
    'Не нужно хранить ничего между вызовами: версия «без памяти» — это просто цикл по детям при каждом `tick`.',
    '`inverter`: три случая. Можно записать цепочкой: `s === SUCCESS ? FAILURE : s === FAILURE ? SUCCESS : RUNNING`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что такое «тик» и статус', text: 'Дерево — это набор узлов, у каждого метод `tick(bb)`. Каждый кадр (или несколько раз в секунду) корень тикается, он тикает детей, те — своих. Узел отвечает одним из трёх слов: **SUCCESS** (сделал), **FAILURE** (не получилось / «нет»), **RUNNING** (ещё делаю, вернись в следующий тик).' },
      { title: 'sequence — «и»', text: 'Идёт по детям: пока все отвечают SUCCESS — продолжает. Первый FAILURE обрывает всё и сам возвращает FAILURE («шаг не удался — вся цепочка не удалась»). RUNNING тоже обрывает проход и возвращается наверх: дальше идти нельзя, пока этот шаг не закончен.' },
      { title: 'selector — «или»', text: 'Зеркальный: идёт по детям, пока FAILURE — пробует следующий. Первый SUCCESS или RUNNING обрывает проход и возвращается. Порядок детей — это **приоритет**: «сначала убегай, потом дерись, иначе патрулируй».' },
      { title: 'inverter — «не»', text: 'Декоратор вокруг одного ребёнка: меняет SUCCESS и FAILURE местами. Нужен, чтобы из условия «видит игрока?» получить «НЕ видит игрока?». RUNNING менять нельзя: «ещё не знаю» не превращается ни в да, ни в нет.' },
      { title: 'Почему «реактивный»', text: 'Без памяти на каждом тике проверяются условия слева направо заново. Страж шёл патрулировать, но стоило раненому оказаться рядом с игроком — первая ветка selector сработает уже на следующем тике. Это сильная сторона: приоритеты соблюдаются сразу. Цена — условия слева стоит делать дешёвыми, они выполняются каждый тик.' },
    ],
    mistakes: [
      'Перепутать, на каком статусе sequence обрывает проход: он обрывает на **всём, кроме SUCCESS**, а selector — на **всём, кроме FAILURE**. Если RUNNING «проскакивает» в следующий узел, враг одновременно и идёт, и бьёт.',
      'Превратить RUNNING в FAILURE в inverter (`s === SUCCESS ? FAILURE : SUCCESS`): длинное действие инвертируется в «успех», и дерево считает дело сделанным.',
      'Хранить состояние в замыкании без нужды («номер текущего ребёнка») уже в этой версии: тесты на реактивность упадут — приоритеты перестанут перепроверяться. Память добавим в 🐞-задаче и там увидим её цену.',
    ],
  },
});

export const runningBug = exercise({
  id: 'game-ai-running-bug',
  title: '🐞 Дерево всё время начинает сначала: RUNNING не продолжается',
  level: 'M',
  env: 'game',
  starter: `${BT_CONST}
// «Последовательность с памятью»: запоминает, на каком ребёнке остановилась, и следующий тик продолжает с него.
// Баг: охранник должен [взять ключ] → [идти к двери 3 тика] → [открыть дверь]. А он берёт ключ на каждом тике,
// пока идёт, — и открывает дверь только в конце. Найди причину и почини sequence.
function sequence(...children) {
  let i = 0;
  return { tick(bb) {
    while (i < children.length) {
      const s = children[i].tick(bb);
      if (s === RUNNING) { i = 0; return RUNNING; }
      if (s === FAILURE) { i = 0; return FAILURE; }
      i++;
    }
    i = 0;
    return SUCCESS;
  } };
}
`,
  solution: `${BT_CONST}
function sequence(...children) {
  let i = 0;
  return { tick(bb) {
    while (i < children.length) {
      const s = children[i].tick(bb);
      if (s === RUNNING) return RUNNING;
      if (s === FAILURE) { i = 0; return FAILURE; }
      i++;
    }
    i = 0;
    return SUCCESS;
  } };
}
`,
  tests: `
const mk = () => {
  const log = [];
  const leaf = (name, status) => ({ tick() { log.push(name); return status; } });
  // действие на n тиков: n−1 раз RUNNING, потом SUCCESS; после завершения готово к новому запуску
  const slow = (name, n) => { let k = 0; return { tick() { log.push(name); k++; if (k < n) return RUNNING; k = 0; return SUCCESS; } }; };
  return { log, leaf, slow };
};

it('взять ключ → идти 3 тика → открыть: ключ берётся один раз', () => {
  const { log, leaf, slow } = mk();
  const t = sequence(leaf('key', SUCCESS), slow('walk', 3), leaf('open', SUCCESS));
  expect(t.tick({})).toBe(RUNNING);
  expect(t.tick({})).toBe(RUNNING);
  expect(t.tick({})).toBe(SUCCESS);
  expect(log).toEqual(['key', 'walk', 'walk', 'walk', 'open']);
});
it('RUNNING на первом ребёнке тоже продолжается с него', () => {
  const { log, slow, leaf } = mk();
  const t = sequence(slow('a', 2), leaf('b', SUCCESS));
  expect(t.tick({})).toBe(RUNNING);
  expect(t.tick({})).toBe(SUCCESS);
  expect(log).toEqual(['a', 'a', 'b']);
});
it('после SUCCESS цепочка начинается с первого ребёнка снова', () => {
  const { log, leaf } = mk();
  const t = sequence(leaf('a', SUCCESS), leaf('b', SUCCESS));
  t.tick({}); t.tick({});
  expect(log).toEqual(['a', 'b', 'a', 'b']);
});
it('после FAILURE цепочка начинается с первого ребёнка снова', () => {
  const { log, leaf } = mk();
  let ok = false;
  const t = sequence(leaf('a', SUCCESS), { tick() { log.push('b'); return ok ? SUCCESS : FAILURE; } });
  expect(t.tick({})).toBe(FAILURE);
  ok = true;
  expect(t.tick({})).toBe(SUCCESS);
  expect(log).toEqual(['a', 'b', 'a', 'b']);
});
it('FAILURE в середине длинной цепочки обрывает её и не оставляет «хвоста» памяти', () => {
  const { log, leaf, slow } = mk();
  let fail = true;
  const t = sequence(leaf('a', SUCCESS), slow('b', 2), { tick() { log.push('c'); return fail ? FAILURE : SUCCESS; } });
  t.tick({}); t.tick({});                 // a, b, b, c → FAILURE
  fail = false;
  t.tick({});                              // начало сначала: a, b …
  expect(log).toEqual(['a', 'b', 'b', 'c', 'a', 'b']);
});
it('вложенные sequence: внутренняя продолжается, внешняя не перезапускается', () => {
  const { log, leaf, slow } = mk();
  const t = sequence(leaf('x', SUCCESS), sequence(leaf('y', SUCCESS), slow('z', 2)), leaf('w', SUCCESS));
  expect(t.tick({})).toBe(RUNNING);
  expect(t.tick({})).toBe(SUCCESS);
  expect(log).toEqual(['x', 'y', 'z', 'z', 'w']);
});
it('две независимые последовательности имеют свою память', () => {
  const { log, slow } = mk();
  const a = sequence(slow('a', 2)), b = sequence(slow('b', 2));
  a.tick({}); b.tick({}); a.tick({}); b.tick({});
  expect(log).toEqual(['a', 'b', 'a', 'b']);
});
it('пустая последовательность — SUCCESS', () => {
  expect(sequence().tick({})).toBe(SUCCESS);
});
`,
  demo: `${DRAW}
// Два охранника: слева — со сломанным sequence (badSequence), справа — с твоим. Цепочка: [взять ключ] → [идти к двери] → [открыть].
// В счётчике — сколько раз «взял ключ». У правильного — 1 за проход.
function badSequence(...children) {
  let i = 0;
  return { tick(bb) {
    while (i < children.length) {
      const s = children[i].tick(bb);
      if (s === RUNNING) { i = 0; return RUNNING; }
      if (s === FAILURE) { i = 0; return FAILURE; }
      i++;
    }
    i = 0; return SUCCESS;
  } };
}
function makeGuard(seqFn, x0) {
  const g = { x: x0, keys: 0, opened: 0, walk: 0 };
  const tree = seqFn(
    act(() => { g.keys++; return SUCCESS; }),
    act(() => { g.walk += 1 / 60; g.x += 40 / 60; if (g.walk < 3) return RUNNING; g.walk = 0; return SUCCESS; }),
    act(() => { g.opened++; g.x = x0; return SUCCESS; }),
  );
  g.tree = tree;
  return g;
}
const bad = makeGuard(badSequence, 60), good = makeGuard(sequence, 300);
runGame({
  update() { bad.tree.tick({}); good.tree.tick({}); },
  draw() {
    drawBg();
    [[bad, '#f97316', 'сломанный'], [good, '#22c55e', 'твой']].forEach(([g, c, name], i) => {
      drawDot({ x: g.x, y: 130 }, 8, c);
      drawText([name + ': ключ взят ' + g.keys + ' раз, дверь открыта ' + g.opened], 12 + i * 0, 24 + i * 18, c);
    });
    drawText(['Цепочка: взять ключ → идти 3 с → открыть'], 12, height - 20, '#94a3b8');
  },
});
`,
  hints: [
    'Посмотри на строку с `RUNNING`: что происходит с `i`, когда ребёнок отвечает «ещё иду»? Куда указывает `i` на следующем тике?',
    '`i` — это память «где остановились». На `FAILURE` и на полном `SUCCESS` цепочка закончена — вот там `i = 0` нужен. А на `RUNNING` она ещё не закончена.',
    'Достаточно убрать `i = 0;` из ветки `RUNNING`: останется `if (s === RUNNING) return RUNNING;`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'В журнале: `key, walk, key, walk, key, walk, open`. Ключ берётся на каждом тике, хотя шаг «взять ключ» был сделан в самом начале. В игре это повторяющаяся анимация, пишущий в лог «подобрал ключ» персонаж и лишние эффекты у всего, что стоит перед долгим шагом.' },
      { title: 'Что должна помнить sequence с памятью', text: 'Переменная `i` — «на каком ребёнке я сейчас». Пока шаг не закончился (RUNNING), следующий тик должен прийти в **тот же** ребёнок. Закончилась цепочка (весь SUCCESS) или сорвалась (FAILURE) — память сбрасывается, и следующий запуск начнётся сначала.' },
      { title: 'Причина', text: 'Строка `if (s === RUNNING) { i = 0; … }` сбрасывает память как раз тогда, когда она нужна: на следующем тике `i` снова 0, и цепочка идёт с первого шага. Ходьба так и не продолжается — она каждый раз «стартует заново» вместе с ключом.' },
      { title: 'Починка', text: 'RUNNING — не конец. Убираем сброс: `if (s === RUNNING) return RUNNING;`. Теперь `i` остаётся на ходьбе, ключ не трогаем, на третьем тике ходьба даёт SUCCESS, цепочка открывает дверь и сбрасывает `i`.', code: `if (s === RUNNING) return RUNNING;` },
      { title: 'Цена памяти', text: 'Нет бесплатного обеда. С памятью цепочка уже не перепроверяет условия слева на каждом тике: дошёл до «идти» — идёт, даже если враг уже стоит рядом и надо бы драться. Поэтому в готовых деревьях есть «реактивные» sequence (без памяти, условия слева каждый тик) и «sequence с памятью» (для цепочек действий), и выбирают по месту.' },
    ],
    mistakes: [
      'Убрать сброс везде, в том числе на FAILURE и SUCCESS: цепочка запомнит `i = последний` и в следующий раз сразу вернёт SUCCESS, не выполнив ничего.',
      'Хранить `i` не в замыкании, а в общем объекте (одна переменная на все sequence): две цепочки друг у друга «сдвигают» индекс. В тестах — «две независимые последовательности».',
      'Решить «проблему» хаком: проверять «уже брал ключ» флагом на самом листе. Тесты пройдут, но каждый лист теперь должен защищаться сам; настоящая причина — потерянная память sequence.',
    ],
  },
});

export const utilityTask = exercise({
  id: 'game-ai-utility',
  title: 'Utility AI: кривые, полезность дела и выбор с инерцией',
  level: 'S',
  env: 'game',
  starter: `
// Каждое дело — { name, considerations: [{ input(world) → число, curve: 'linear' | 'quadratic' | 'inverse' }] }.
// «Причина» (consideration) берёт из мира число, приводит его кривой к оценке 0…1.
//
//   curve(kind, x) — x сначала зажми в отрезок [0, 1], потом:
//        'linear' → t,  'quadratic' → t·t,  'inverse' → 1 − t.   Незнакомое имя — как 'linear'.
//   utility(action, world) — произведение оценок всех причин; без причин — 0.
//   choose(actions, world, current, inertia) — вернуть name дела с наибольшей полезностью.
//        Текущему делу (name === current) полезность умножается на (1 + inertia): «не бросай начатое из-за пустяка».
//        Победитель должен иметь полезность строго больше 0; иначе вернуть null. При равенстве побеждает тот, кто раньше в списке.
function curve(kind, x) {
  return 0;
}
function utility(action, world) {
  return 0;
}
function choose(actions, world, current, inertia) {
  return null;
}
`,
  solution: UTILITY_FUNCS,
  tests: `
const eat = { name: 'eat', considerations: [{ input: (w) => w.hunger, curve: 'linear' }] };
const sleep = { name: 'sleep', considerations: [{ input: (w) => w.tired, curve: 'quadratic' }] };
const play = { name: 'play', considerations: [{ input: (w) => w.bored, curve: 'linear' }, { input: (w) => w.tired, curve: 'inverse' }] };

it('curve linear: 0.3 → 0.3', () => { expect(curve('linear', 0.3)).toBeCloseTo(0.3, 9); });
it('curve quadratic: 0.5 → 0.25, 0.9 → 0.81', () => {
  expect(curve('quadratic', 0.5)).toBeCloseTo(0.25, 9);
  expect(curve('quadratic', 0.9)).toBeCloseTo(0.81, 9);
});
it('curve inverse: 0.25 → 0.75, 1 → 0', () => {
  expect(curve('inverse', 0.25)).toBeCloseTo(0.75, 9);
  expect(curve('inverse', 1)).toBe(0);
});
it('curve зажимает вход: linear(1.5) = 1, linear(−1) = 0, quadratic(2) = 1, inverse(2) = 0, inverse(−1) = 1', () => {
  expect(curve('linear', 1.5)).toBe(1);
  expect(curve('linear', -1)).toBe(0);
  expect(curve('quadratic', 2)).toBe(1);
  expect(curve('inverse', 2)).toBe(0);
  expect(curve('inverse', -1)).toBe(1);
});
it('curve: незнакомое имя ведёт себя как linear', () => {
  expect(curve('wobble', 0.4)).toBeCloseTo(0.4, 9);
});
it('utility одной причины — её оценка: hunger 0.8, linear → 0.8', () => {
  expect(utility(eat, { hunger: 0.8 })).toBeCloseTo(0.8, 9);
});
it('utility нескольких причин — произведение: bored 0.8 (linear) × tired 0.25 (inverse → 0.75) = 0.6', () => {
  expect(utility(play, { bored: 0.8, tired: 0.25 })).toBeCloseTo(0.6, 9);
});
it('utility: одна причина с оценкой 0 обнуляет всё дело (усталый не играет)', () => {
  expect(utility(play, { bored: 1, tired: 1 })).toBe(0);
});
it('utility без причин — 0', () => {
  expect(utility({ name: 'x', considerations: [] }, {})).toBe(0);
});
it('choose: выбирает дело с наибольшей полезностью: hunger 0.6 (0.6), tired 0.7 (0.49) → eat', () => {
  expect(choose([eat, sleep], { hunger: 0.6, tired: 0.7 }, null, 0)).toBe('eat');
});
it('choose: порядок в списке не важен: тот же ответ, если дела переставить', () => {
  expect(choose([sleep, eat], { hunger: 0.6, tired: 0.7 }, null, 0)).toBe('eat');
});
it('choose: при равенстве побеждает тот, кто раньше в списке', () => {
  expect(choose([eat, { name: 'eat2', considerations: [{ input: (w) => w.hunger, curve: 'linear' }] }], { hunger: 0.5 }, null, 0)).toBe('eat');
});
it('choose без инерции: оценки 0.6 и 0.55 — выигрывает eat, текущее sleep не удерживается', () => {
  expect(choose([eat, sleep], { hunger: 0.6, tired: Math.sqrt(0.55) }, 'sleep', 0)).toBe('eat');
});
it('choose с инерцией 0.2: тот же мир — текущее sleep (0.55 · 1.2 = 0.66 > 0.6) остаётся', () => {
  expect(choose([eat, sleep], { hunger: 0.6, tired: Math.sqrt(0.55) }, 'sleep', 0.2)).toBe('sleep');
});
it('инерция не вечна: если другое дело сильно лучше, текущее бросают: eat 0.9 против sleep 0.25 · 1.2 = 0.3', () => {
  expect(choose([eat, sleep], { hunger: 0.9, tired: 0.5 }, 'sleep', 0.2)).toBe('eat');
});
it('choose: все полезности 0 — null', () => {
  expect(choose([eat, sleep], { hunger: 0, tired: 0 }, null, 0.5)).toBe(null);
});
it('choose: инерция не помогает делу с нулевой полезностью (0 · 1.5 = 0): текущее брошено', () => {
  expect(choose([eat, sleep], { hunger: 0.2, tired: 0 }, 'sleep', 0.5)).toBe('eat');
});
it('choose: пустой список дел — null', () => {
  expect(choose([], {}, null, 0)).toBe(null);
});
it('choose не меняет мир и дела', () => {
  const w = { hunger: 0.6, tired: 0.7 };
  const before = JSON.stringify(w);
  choose([eat, sleep], w, 'eat', 0.1);
  expect(JSON.stringify(w)).toBe(before);
});
`,
  demo: `${DRAW}${UTILITY_SCENE}`,
  hints: [
    '`curve`: `const t = Math.max(0, Math.min(1, x));` — потом `if (kind === "quadratic") return t * t; if (kind === "inverse") return 1 - t; return t;`.',
    '`utility`: пустой список причин — сразу `return 0`. Иначе начни с `u = 1` и умножай на `curve(c.curve, c.input(world))` для каждой причины.',
    '`choose`: заведи `best = null`, `bestScore = 0`; для каждого дела посчитай `s = utility(...)`, умножь на `1 + inertia`, если это текущее; обновляй победителя условием `s > bestScore` — строгое сравнение даёт и «раньше в списке», и «полезность строго больше нуля».',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея: не «если–то», а «насколько хочется»', text: 'Автомат и дерево отвечают «да/нет». Utility AI даёт каждому делу число от 0 до 1 — **полезность** — и выбирает наибольшее. Голод 0,8 — «поесть» 0,8; усталость 0,3 — «поспать» 0,09. Никаких переходов между делами писать не нужно: добавил дело — оно само вписалось в сравнение.' },
      { title: 'Кривая: как вход превращается в желание', text: 'Входы разные (здоровье 0–100, расстояние 0–500, голод 0–1). Сначала приводим к отрезку 0…1, потом кривая: `linear` — «пропорционально», `quadratic` — «почти не хочу, пока не прижмёт» (0,5 → 0,25; 0,9 → 0,81), `inverse` — «чем меньше, тем охотнее» (0,25 → 0,75).' },
      { title: 'Несколько причин — произведение', text: '«Играть»: скука 0,8 **и** усталость мала. Оценки перемножаются: `0,8 · 0,75 = 0,6`. Если хоть одна причина равна 0, всё дело 0: усталый не играет, как бы скучно ему ни было. Это логическое «И», только плавное.' },
      { title: 'choose и инерция', text: 'Победитель — дело с максимальной полезностью. Без инерции, когда два дела близки (0,60 и 0,59), оценки колеблются с кадра на кадр, и персонаж дёргается между «есть» и «спать». Надбавка `× (1 + inertia)` текущему делу создаёт зазор: чтобы его бросить, другое должно быть заметно лучше.' },
      { title: 'Проверка на числах', text: 'Мир `hunger 0,6`, `tired = √0,55`: eat = 0,6, sleep = `tired² = 0,55`. Без инерции текущее sleep проигрывает (0,55 < 0,6). С инерцией 0,2 → `0,55 · 1,2 = 0,66 > 0,6` — sleep остаётся. Такие два теста есть среди проверок.' },
    ],
    mistakes: [
      'Не зажимать вход в `[0, 1]`: `curve("quadratic", 3) = 9` — одна переросшая причина забивает все остальные дела.',
      'Складывать оценки вместо умножения: усталый и скучающий «играет» с полезностью 0,8 + 0 = 0,8, потому что скука высокая. Сумма — это «ИЛИ», а нужно «И».',
      'Сравнивать нестрого (`s >= bestScore`) и стартовать с `bestScore = -1`: дело с полезностью 0 может выиграть у пустоты, и персонаж «делает» то, чего не хочет.',
    ],
  },
});

// ---------- Предсказание и квизы ----------

export const btPredict = predict({
  id: 'game-ai-bt-predict',
  level: 'M',
  code: `
const S = 'success', F = 'failure', R = 'running';
const leaf = (name, status) => ({ tick() { console.log(name); return status; } });
const seq = (...c) => ({ tick() { for (const n of c) { const s = n.tick(); if (s !== S) return s; } return S; } });
const sel = (...c) => ({ tick() { for (const n of c) { const s = n.tick(); if (s !== F) return s; } return F; } });

const tree = sel(
  seq(leaf('A', S), leaf('B', F), leaf('C', S)),
  seq(leaf('D', S), leaf('E', R), leaf('F', S)),
  leaf('G', S),
);
console.log(tree.tick());
`,
  expected: ['A', 'B', 'D', 'E', 'running'],
});

export const hysteresisQuiz = quiz({
  id: 'game-hysteresis-quiz',
  level: 'M',
  question: 'Враг замечает игрока на расстоянии 120 и теряет его на 180. Зачем два разных числа, а не одно?',
  options: [
    { text: 'Между порогами враг держится за текущее состояние: расстояние, «дрожащее» около одного порога, не заставляет его переключаться каждый кадр', correct: true, explain: 'Это гистерезис (от греч. «запаздывание»). Один порог — флип туда-сюда на каждом шуме измерения; два порога — переключение только при реальном изменении.' },
    { text: 'Чтобы враг видел дальше, чем на 120', explain: 'Видит он по-прежнему с 120: на 180 он лишь не бросает того, кого уже заметил. Это разные вещи.' },
    { text: 'Чтобы автомат работал быстрее: на 180 условие проверяется реже', explain: 'Скорость тут ни при чём: условия проверяются одинаково часто, меняется только момент, когда они срабатывают.' },
    { text: 'Это защита от переполнения таймера', explain: 'Таймер потери — отдельная, вторая защита (от кратких отлучек игрока). Два порога решают дрожание на границе.' },
  ],
});

export const selectorQuiz = quiz({
  id: 'game-selector-quiz',
  level: 'M',
  question: 'Какой составной узел дерева поведения выражает «попробуй по очереди, пока что-то не получится», а какой — «сделай всё по порядку»?',
  options: [
    { text: 'selector — «попробуй по очереди»; sequence — «всё по порядку»', correct: true, explain: 'Selector идёт по детям, пока те отвечают FAILURE; sequence идёт, пока те отвечают SUCCESS. Поэтому selector — приоритеты и запасные планы, sequence — шаги плана.' },
    { text: 'sequence — «попробуй по очереди»; selector — «всё по порядку»', explain: 'Наоборот. Sequence обрывается на первой неудаче («шаг не удался — вся цепочка не удалась»), а selector на неудаче идёт дальше.' },
    { text: 'Оба выражают одно и то же, различается только имя', explain: 'Результаты противоположны: sequence возвращает FAILURE от первой неудачи, selector — SUCCESS от первого успеха.' },
    { text: 'inverter — «попробуй по очереди»', explain: 'Inverter — декоратор вокруг одного ребёнка: он меняет SUCCESS и FAILURE местами и не выбирает между детьми.' },
  ],
});

export const whichAiQuiz = quiz({
  id: 'game-which-ai-quiz',
  level: 'M',
  question: 'У жильцов симулятора города десять потребностей и два десятка дел. Автомат тут обрастает переходами. Что подходит лучше?',
  options: [
    { text: 'Utility AI: каждому делу — оценка из потребностей, выбирается наибольшая; новое дело добавляется без правки остальных', correct: true, explain: 'Для таких систем (потребности, настроение, много «примерно равных» вариантов) utility и подходит: оценки сравниваются все сразу, а связей между делами нет.' },
    { text: 'Один большой автомат с переходами между всеми делами', explain: 'При 20 делах возможных переходов до 20 · 19 = 380; каждое новое дело нужно связывать со всеми остальными.' },
    { text: 'Дерево поведения: sequence из всех двадцати дел', explain: 'Sequence выполняет дела подряд и обрывается на неудаче; выбирать «самое нужное сейчас» он не умеет.' },
    { text: 'Случайный выбор, чтобы жильцы выглядели живыми', explain: 'Случайность добавляют к оценкам как небольшой разброс, но выбор «куда пойти» должен идти от потребностей.' },
  ],
});
