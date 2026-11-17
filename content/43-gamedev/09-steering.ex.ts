import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общий «набор руля» для песочниц, задач и демо. Агент: { pos, vel, maxSpeed, maxForce }, вектор — { x, y }.
// REACT = 0.25 с: за сколько секунд агент хочет довести скорость до желаемой. Сила руля = (желаемая − текущая) / REACT,
// но не длиннее maxForce. Числа в уроке посчитаны именно с этими константами.
const VEC = `
// ---- Помощники (готовы, менять не нужно) ----
// Вектор — просто объект { x, y }. Агент — { pos, vel, maxSpeed, maxForce } (масса = 1, поэтому сила = ускорение).
const REACT = 0.25;                                   // с: за сколько агент хочет довести скорость до желаемой
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a, k) => ({ x: a.x * k, y: a.y * k });
const len = (a) => Math.hypot(a.x, a.y);             // длина вектора: (3, 4) → 5
const norm = (a) => { const l = len(a); return l === 0 ? { x: 0, y: 0 } : { x: a.x / l, y: a.y / l }; };  // та же сторона, длина 1
const truncate = (a, max) => { const l = len(a); return l > max ? mul(a, max / l) : a; };               // не длиннее max
// Желаемая скорость → сила руля: разница с текущей, поделённая на REACT, но не длиннее maxForce.
const steerTo = (agent, desired) => truncate(mul(sub(desired, agent.vel), 1 / REACT), agent.maxForce);
// Один шаг: сила → скорость (не быстрее maxSpeed) → позиция. Это полунеявный Эйлер из 43/07.
function integrate(agent, force, dt) {
  agent.vel = truncate(add(agent.vel, mul(force, dt)), agent.maxSpeed);
  agent.pos = add(agent.pos, mul(agent.vel, dt));
}
`;

const SEEK_FLEE = `
const seek = (agent, target) => steerTo(agent, mul(norm(sub(target, agent.pos)), agent.maxSpeed));
const flee = (agent, target) => steerTo(agent, mul(norm(sub(agent.pos, target)), agent.maxSpeed));
`;

const ARRIVE = `
const arrive = (agent, target, slowRadius) => {
  const d = len(sub(target, agent.pos));
  const speed = d < slowRadius ? agent.maxSpeed * (d / slowRadius) : agent.maxSpeed;
  return steerTo(agent, mul(norm(sub(target, agent.pos)), speed));
};
`;

const PURSUE = `
const pursue = (agent, target) => {
  const T = len(sub(target.pos, agent.pos)) / agent.maxSpeed;      // за сколько секунд я добегу до цели «как она сейчас»
  return seek(agent, add(target.pos, mul(target.vel, T)));         // и бегу туда, где цель окажется к этому времени
};
const evade = (agent, target) => {
  const T = len(sub(target.pos, agent.pos)) / agent.maxSpeed;
  return flee(agent, add(target.pos, mul(target.vel, T)));
};
`;

const SEPARATION = `
function separation(agent, neighbors, radius) {
  let sum = { x: 0, y: 0 }, count = 0;
  for (const n of neighbors) {
    if (n === agent) continue;                          // себя в соседи не берём
    const away = sub(agent.pos, n.pos);                  // от соседа к нам
    const d = len(away);
    if (d === 0 || d >= radius) continue;                // совпали точка в точку (направления нет) или далеко
    sum = add(sum, mul(away, 1 / (d * d)));              // направление «от соседа», длина 1/d: чем ближе, тем сильнее
    count++;
  }
  if (count === 0) return { x: 0, y: 0 };
  return steerTo(agent, mul(norm(sum), agent.maxSpeed));
}
`;

const ALIGN_COH_BLEND = `
function alignment(agent, neighbors, radius) {
  let sum = { x: 0, y: 0 }, count = 0;
  for (const n of neighbors) {
    if (n === agent || len(sub(n.pos, agent.pos)) >= radius) continue;
    sum = add(sum, n.vel);
    count++;
  }
  if (count === 0) return { x: 0, y: 0 };
  const avg = mul(sum, 1 / count);                       // средняя скорость соседей
  return steerTo(agent, mul(norm(avg), agent.maxSpeed));
}
function cohesion(agent, neighbors, radius) {
  let sum = { x: 0, y: 0 }, count = 0;
  for (const n of neighbors) {
    if (n === agent || len(sub(n.pos, agent.pos)) >= radius) continue;
    sum = add(sum, n.pos);
    count++;
  }
  if (count === 0) return { x: 0, y: 0 };
  return seek(agent, mul(sum, 1 / count));               // центр соседей — это цель для seek
}
function blend(parts, maxForce) {
  let total = { x: 0, y: 0 };
  for (const p of parts) total = add(total, mul(p.force, p.weight));
  return truncate(total, maxForce);
}
`;

// Рисование для демо и песочниц (имена с префиксом draw, чтобы не пересекаться с кодом ученика).
const DRAW = `
function drawBg() { ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height); }
function drawTri(a, color, size = 8) {                  // треугольник носом по скорости
  const ang = Math.atan2(a.vel.y, a.vel.x);
  ctx.save();
  ctx.translate(a.pos.x, a.pos.y);
  ctx.rotate(ang);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(size, 0); ctx.lineTo(-size * 0.7, size * 0.55); ctx.lineTo(-size * 0.7, -size * 0.55); ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawArrow(from, v, k, color) {                  // стрелка from → from + v·k
  ctx.strokeStyle = color; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(from.x + v.x * k, from.y + v.y * k); ctx.stroke();
  ctx.lineWidth = 1;
}
function drawText(lines, x = 12, y = 20) {
  ctx.font = '12px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#e2e8f0';
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * 15));
}
`;

// ---------- Песочницы ----------

export const steerCompare = playground({
  id: 'game-steer-compare',
  title: 'seek и arrive: куда они приходят и как',
  env: 'game',
  code: `${VEC}${SEEK_FLEE}${ARRIVE}${DRAW}
// Два агента едут к одной точке (она показана крестом). Оранжевый — seek: всегда «на полной скорости к цели», зелёный — arrive:
// внутри круга замедления скорость падает пропорционально расстоянию. Щёлкни по холсту — цель перепрыгнет. R — на старт.
// Голубая стрелка — скорость зелёного, фиолетовая — желаемая скорость, жёлтая — сила руля (в 0.1 длины).
const SLOW = 80;
let target = { x: 400, y: 135 };
const mk = (y) => ({ pos: { x: 40, y }, vel: { x: 0, y: 0 }, maxSpeed: 100, maxForce: 200, trail: [] });
let sk = mk(95), ar = mk(175);
addEventListener('mousedown', () => { target = { x: mouse.x, y: mouse.y }; });
addEventListener('keydown', (e) => { if (e.code === 'KeyR') { sk = mk(95); ar = mk(175); } });
function trailOf(a) { a.trail.push({ x: a.pos.x, y: a.pos.y }); if (a.trail.length > 240) a.trail.shift(); }
runGame({
  update(dt) {
    integrate(sk, seek(sk, target), dt);
    integrate(ar, arrive(ar, target, SLOW), dt);
    trailOf(sk); trailOf(ar);
  },
  draw() {
    drawBg();
    ctx.strokeStyle = 'rgba(148,163,184,0.35)';
    ctx.beginPath(); ctx.arc(target.x, target.y, SLOW, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(target.x - 6, target.y); ctx.lineTo(target.x + 6, target.y); ctx.moveTo(target.x, target.y - 6); ctx.lineTo(target.x, target.y + 6); ctx.stroke();
    for (const [a, c] of [[sk, '#f97316'], [ar, '#22c55e']]) {
      ctx.fillStyle = c; ctx.globalAlpha = 0.35;
      for (const p of a.trail) ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
      ctx.globalAlpha = 1;
      drawTri(a, c);
    }
    const dArr = len(sub(target, ar.pos));
    const want = mul(norm(sub(target, ar.pos)), dArr < SLOW ? ar.maxSpeed * dArr / SLOW : ar.maxSpeed);
    drawArrow(ar.pos, ar.vel, 0.5, '#38bdf8');
    drawArrow(ar.pos, want, 0.5, '#c084fc');
    drawArrow(ar.pos, arrive(ar, target, SLOW), 0.1, '#facc15');
    drawText([
      'seek   до цели ' + len(sub(target, sk.pos)).toFixed(1) + '  скорость ' + len(sk.vel).toFixed(1),
      'arrive до цели ' + len(sub(target, ar.pos)).toFixed(1) + '  скорость ' + len(ar.vel).toFixed(1),
    ]);
  },
});
`,
  size: [480, 270],
});

export const wanderLab = playground({
  id: 'game-wander-lab',
  title: 'wander: блуждание без цели',
  env: 'game',
  code: `${VEC}${SEEK_FLEE}${DRAW}
// Wander: впереди агента на расстоянии DIST — воображаемый круг радиуса RAD. На круге есть «точка блуждания», её угол wa
// относительно курса каждую секунду немного и случайно меняется. Агент делает seek на эту точку. Курс плавно виляет, как у
// прогуливающегося человека, а не дёргается, как при «каждый кадр случайное направление».
// ↑ / ↓ — сильнее / слабее «болтанка» (JITTER). Мышью ничего не нужно.
const DIST = 50, RAD = 24;
let JITTER = 4;                                        // рад/с: как быстро может поворачиваться точка на круге
const me = { pos: { x: 240, y: 135 }, vel: { x: 60, y: 0 }, maxSpeed: 70, maxForce: 200 };
let wa = 0, trail = [];
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowUp') JITTER = Math.min(20, JITTER + 2);
  if (e.code === 'ArrowDown') JITTER = Math.max(0, JITTER - 2);
});
function wanderTarget() {
  const h = Math.atan2(me.vel.y, me.vel.x);              // курс — куда смотрит нос
  const center = add(me.pos, { x: Math.cos(h) * DIST, y: Math.sin(h) * DIST });
  return { center, point: add(center, { x: Math.cos(h + wa) * RAD, y: Math.sin(h + wa) * RAD }) };
}
runGame({
  update(dt) {
    wa += (Math.random() * 2 - 1) * JITTER * dt * 3;      // ×3: случайное число в среднем меньше максимума
    wa = Math.max(-Math.PI, Math.min(Math.PI, wa));
    integrate(me, seek(me, wanderTarget().point), dt);
    me.pos.x = (me.pos.x + width) % width; me.pos.y = (me.pos.y + height) % height;   // мир замкнут: вышел справа — вошёл слева
    trail.push({ x: me.pos.x, y: me.pos.y });
    if (trail.length > 400) trail.shift();
  },
  draw() {
    drawBg();
    ctx.fillStyle = 'rgba(56,189,248,0.4)';
    for (const p of trail) ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
    const w = wanderTarget();
    ctx.strokeStyle = 'rgba(148,163,184,0.5)';
    ctx.beginPath(); ctx.arc(w.center.x, w.center.y, RAD, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#f97316'; ctx.beginPath(); ctx.arc(w.point.x, w.point.y, 3, 0, Math.PI * 2); ctx.fill();
    drawTri(me, '#22c55e', 9);
    drawText(['↑/↓ JITTER = ' + JITTER + ' рад/с', 'угол точки на круге: ' + ((wa * 180) / Math.PI).toFixed(0) + '°']);
  },
});
`,
  size: [480, 270],
});

export const boidsLab = playground({
  id: 'game-boids-lab',
  title: 'Стая: separation, alignment, cohesion по отдельности и вместе',
  env: 'game',
  code: `${VEC}${SEEK_FLEE}${SEPARATION}${ALIGN_COH_BLEND}${DRAW}
// 45 «птиц». У каждой три правила: разойтись с теми, кто слишком близко (1), выровнять курс с соседями (2), подтянуться к
// центру соседей (3). Клавиши 1, 2, 3 включают и выключают правила — посмотри, что остаётся без каждого. Зажми мышь — птицы пугаются.
const on = { sep: true, ali: true, coh: true };
const W = { sep: 1.8, ali: 1.0, coh: 0.8 };            // веса правил: разойтись важнее, чем сплотиться
const NEAR = 24, FAR = 60;                             // радиус «слишком близко» и радиус «сосед»
const birds = Array.from({ length: 45 }, () => {
  const a = Math.random() * Math.PI * 2;
  return { pos: { x: Math.random() * width, y: Math.random() * height }, vel: { x: Math.cos(a) * 60, y: Math.sin(a) * 60 }, maxSpeed: 80, maxForce: 140 };
});
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Digit1') on.sep = !on.sep;
  if (e.code === 'Digit2') on.ali = !on.ali;
  if (e.code === 'Digit3') on.coh = !on.coh;
});
runGame({
  update(dt) {
    const forces = birds.map((b) => {
      const parts = [{ force: mul(norm(b.vel), 30), weight: 1 }];            // лёгкий толчок вперёд: не останавливаться
      if (on.sep) parts.push({ force: separation(b, birds, NEAR), weight: W.sep });
      if (on.ali) parts.push({ force: alignment(b, birds, FAR), weight: W.ali });
      if (on.coh) parts.push({ force: cohesion(b, birds, FAR), weight: W.coh });
      if (mouse.down && len(sub(b.pos, mouse)) < 90) parts.push({ force: flee(b, mouse), weight: 3 });
      return blend(parts, b.maxForce);
    });
    birds.forEach((b, i) => {                                                   // сначала силы ВСЕХ, потом шаги всех
      integrate(b, forces[i], dt);
      b.pos.x = (b.pos.x + width) % width; b.pos.y = (b.pos.y + height) % height;
    });
  },
  draw() {
    drawBg();
    birds.forEach((b) => drawTri(b, '#38bdf8', 6));
    drawText(['1 разойтись: ' + (on.sep ? 'вкл' : 'выкл'), '2 выровнять: ' + (on.ali ? 'вкл' : 'выкл'), '3 сплотиться: ' + (on.coh ? 'вкл' : 'выкл')]);
  },
});
`,
  size: [480, 270],
});

// ---------- Задачи ----------

export const seekArriveTask = exercise({
  id: 'game-steer-seek-arrive',
  title: 'seek, flee, arrive: сила руля к цели',
  level: 'M',
  env: 'game',
  starter: `${VEC}
// Напиши три поведения. Каждое возвращает СИЛУ РУЛЯ — вектор { x, y }; саму скорость и позицию меняет integrate.
// Общая схема: желаемая скорость → steerTo(agent, желаемая). Примеры чисел — в уроке.
//   seek(agent, target)  — желаемая скорость: на цель, длиной maxSpeed.
//   flee(agent, target)  — наоборот: от цели, длиной maxSpeed.
//   arrive(agent, target, slowRadius) — как seek, но дальше slowRadius желаемая скорость maxSpeed, а ближе она
//        уменьшается пропорционально расстоянию: на расстоянии d < slowRadius — maxSpeed · d / slowRadius.
// Подсказки: направление «на цель» — norm(sub(target, agent.pos)); если агент уже в цели, norm даёт {0, 0} — и это нормально.
function seek(agent, target) {
  return { x: 0, y: 0 };
}
function flee(agent, target) {
  return { x: 0, y: 0 };
}
function arrive(agent, target, slowRadius) {
  return { x: 0, y: 0 };
}
`,
  solution: `${VEC}${SEEK_FLEE}${ARRIVE}`,
  tests: `
const mk = (x, y, vx = 0, vy = 0, maxSpeed = 100, maxForce = 200) => ({ pos: { x, y }, vel: { x: vx, y: vy }, maxSpeed, maxForce });
const near = (v, x, y) => { expect(v.x).toBeCloseTo(x, 4); expect(v.y).toBeCloseTo(y, 4); };

it('seek с места: желаемая (100, 0), разница 100, делим на 0.25 → 400, но maxForce = 200 обрезает до 200', () => {
  near(seek(mk(0, 0), { x: 100, y: 0 }), 200, 0);
});
it('seek: без обрезки (maxForce 1000) сила — (желаемая − скорость) / REACT = (400, 0)', () => {
  near(seek(mk(0, 0, 0, 0, 100, 1000), { x: 100, y: 0 }), 400, 0);
});
it('seek: уже летим на цель с полной скоростью — руль не нужен', () => {
  near(seek(mk(0, 0, 100, 0), { x: 100, y: 0 }), 0, 0);
});
it('seek: скорость вбок — сила поправляет курс: (100,0) − (0,100) = (100, −100) → ×4', () => {
  near(seek(mk(0, 0, 0, 100, 100, 1000), { x: 100, y: 0 }), 400, -400);
});
it('seek: обрезка сохраняет направление: (400, −400) при maxForce 200 → (141.42, −141.42)', () => {
  near(seek(mk(0, 0, 0, 100), { x: 100, y: 0 }), 141.4214, -141.4214);
});
it('seek: цель по диагонали (30, 40) — желаемая (60, 80), сила (240, 320)', () => {
  near(seek(mk(0, 0, 0, 0, 100, 1000), { x: 30, y: 40 }), 240, 320);
});
it('seek: направление считается от позиции агента, а не от нуля', () => {
  near(seek(mk(50, 50, 0, 0, 100, 1000), { x: 50, y: 10 }), 0, -400);
});
it('seek: агент уже в цели — желаемая 0, сила тормозит: −скорость / REACT', () => {
  near(seek(mk(5, 5, 10, 0, 100, 1000), { x: 5, y: 5 }), -40, 0);
});
it('flee: с места от цели (100, 0) — прочь по оси x', () => {
  near(flee(mk(0, 0, 0, 0, 100, 1000), { x: 100, y: 0 }), -400, 0);
});
it('flee: от цели сверху — сила вниз (ось y направлена вниз: +y)', () => {
  near(flee(mk(0, 0, 0, 0, 100, 1000), { x: 0, y: -50 }), 0, 400);
});
it('flee и seek с места — зеркальные', () => {
  const a = seek(mk(0, 0), { x: 30, y: 40 }), b = flee(mk(0, 0), { x: 30, y: 40 });
  near(b, -a.x, -a.y);
});
it('arrive: далеко от цели — то же, что seek', () => {
  const a = arrive(mk(0, 0, 0, 0, 100, 1000), { x: 200, y: 0 }, 100), s = seek(mk(0, 0, 0, 0, 100, 1000), { x: 200, y: 0 });
  near(a, s.x, s.y);
});
it('arrive: ровно на границе круга скорость ещё полная', () => {
  near(arrive(mk(0, 0, 0, 0, 100, 1000), { x: 100, y: 0 }, 100), 400, 0);
});
it('arrive: на половине радиуса желаемая скорость половинная: d = 50, R = 100 → 50 → сила 200', () => {
  near(arrive(mk(0, 0, 0, 0, 100, 1000), { x: 50, y: 0 }, 100), 200, 0);
});
it('arrive: d = 25, R = 100 → желаемая 25 → сила 100', () => {
  near(arrive(mk(0, 0, 0, 0, 100, 1000), { x: 25, y: 0 }, 100), 100, 0);
});
it('arrive: в самой цели желаемая 0, сила тормозит', () => {
  near(arrive(mk(0, 0, 10, 0, 100, 1000), { x: 0, y: 0 }, 100), -40, 0);
});
it('arrive: летим на цель на скорости больше «положенной» у границы — тормозим (сила против скорости)', () => {
  const f = arrive(mk(0, 0, 100, 0, 100, 1000), { x: 25, y: 0 }, 100);
  near(f, -300, 0);
});
it('arrive: сила не длиннее maxForce', () => {
  const f = arrive(mk(0, 0, 0, 0, 100, 50), { x: 500, y: 0 }, 100);
  expect(Math.hypot(f.x, f.y)).toBeCloseTo(50, 6);
});
it('поведения не меняют агента', () => {
  const a = mk(1, 2, 3, 4);
  const before = JSON.stringify(a);
  seek(a, { x: 9, y: 9 }); flee(a, { x: 9, y: 9 }); arrive(a, { x: 9, y: 9 }, 50);
  expect(JSON.stringify(a)).toBe(before);
});
it('цикл: с места на цель (300, 0) seek+integrate разгоняет по 200 px/с² (через 3 шага скорость 10)', () => {
  const a = mk(0, 0);
  for (let i = 0; i < 3; i++) integrate(a, seek(a, { x: 300, y: 0 }), 1 / 60);
  expect(a.vel.x).toBeCloseTo(10, 6);
  expect(a.vel.y).toBeCloseTo(0, 9);
});
`,
  demo: `
// Оранжевый — твой seek: гонится за мышью. Зелёный — твой arrive: тоже за мышью, но мягко останавливается. Серые точки
// — твой flee: убегают от мыши и отскакивают от стен. Двигай мышь!
const SLOW_R = 80;
const hunter = { pos: { x: 60, y: 60 }, vel: { x: 0, y: 0 }, maxSpeed: 110, maxForce: 220 };
const soft = { pos: { x: 60, y: 210 }, vel: { x: 0, y: 0 }, maxSpeed: 110, maxForce: 220 };
const scared = Array.from({ length: 10 }, (_, i) => ({ pos: { x: 240 + (i % 5) * 40, y: 80 + Math.floor(i / 5) * 100 }, vel: { x: 0, y: 0 }, maxSpeed: 90, maxForce: 300 }));
runGame({
  update(dt) {
    const m = { x: mouse.x || 240, y: mouse.y || 135 };
    integrate(hunter, seek(hunter, m), dt);
    integrate(soft, arrive(soft, m, SLOW_R), dt);
    for (const s of scared) {
      const f = len(sub(s.pos, m)) < 120 ? flee(s, m) : steerTo(s, { x: 0, y: 0 });
      integrate(s, f, dt);
      if (s.pos.x < 8 || s.pos.x > width - 8) { s.vel.x *= -1; s.pos.x = Math.max(8, Math.min(width - 8, s.pos.x)); }
      if (s.pos.y < 8 || s.pos.y > height - 8) { s.vel.y *= -1; s.pos.y = Math.max(8, Math.min(height - 8, s.pos.y)); }
    }
  },
  draw() {
    ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = 'rgba(148,163,184,0.3)';
    ctx.beginPath(); ctx.arc(mouse.x, mouse.y, SLOW_R, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    for (const s of scared) { ctx.beginPath(); ctx.arc(s.pos.x, s.pos.y, 4, 0, Math.PI * 2); ctx.fill(); }
    for (const [a, c] of [[hunter, '#f97316'], [soft, '#22c55e']]) {
      const ang = Math.atan2(a.vel.y, a.vel.x);
      ctx.save(); ctx.translate(a.pos.x, a.pos.y); ctx.rotate(ang); ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, 5); ctx.lineTo(-6, -5); ctx.closePath(); ctx.fill(); ctx.restore();
    }
  },
});
`,
  hints: [
    'Все три — одна и та же схема: найди желаемую скорость (вектор) и верни `steerTo(agent, желаемая)`. Различается только желаемая.',
    '`seek`: желаемая — `mul(norm(sub(target, agent.pos)), agent.maxSpeed)`. `flee` — то же, но вычитаем в обратном порядке: `sub(agent.pos, target)`.',
    '`arrive`: сначала `d = len(sub(target, agent.pos))`. Скорость — `d < slowRadius ? agent.maxSpeed * (d / slowRadius) : agent.maxSpeed`. Дальше как в `seek`, только вместо `maxSpeed` — эта скорость.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что должна вернуть функция', text: 'Не новую позицию и не новую скорость, а **силу руля**: вектор, который `integrate` прибавит к скорости за шаг. Так «мозг» (поведения) отделён от «тела» (физики): одну и ту же `integrate` используют все поведения.' },
      { title: 'seek: желаемая и руль', text: 'Желаемая скорость: туда, где цель, и сразу на полной скорости. Руль — разница между желаемой и текущей скоростью. Если летим уже куда надо, разница нулевая, и руль не нужен; если стоим — руль максимальный.', code: `const desired = mul(norm(sub(target, agent.pos)), agent.maxSpeed);\nreturn steerTo(agent, desired);` },
      { title: 'flee — зеркало seek', text: 'Желаемая скорость — прочь от цели: вычитаем наоборот. Всё остальное то же. Проверка: с места seek и flee дают противоположные силы.' },
      { title: 'arrive: замедление на подходе', text: 'Вдали — полная скорость, как у seek. Внутри круга `slowRadius` желаемая скорость падает линейно: на половине радиуса — половина скорости, у цели — ноль. Так агент не разгоняется на цель и не проскакивает её, а плавно останавливается.', code: `const d = len(sub(target, agent.pos));\nconst speed = d < slowRadius ? agent.maxSpeed * (d / slowRadius) : agent.maxSpeed;\nreturn steerTo(agent, mul(norm(sub(target, agent.pos)), speed));` },
      { title: 'Проверка на числах', text: 'Агент в начале координат, стоит, `maxSpeed = 100`, цель в `(100, 0)`. Желаемая — `(100, 0)`, разница с нулевой скоростью — `(100, 0)`, делим на `REACT = 0,25` → `(400, 0)`; при `maxForce = 200` обрезаем до `(200, 0)`. Это первые две проверки в тестах.' },
    ],
    mistakes: [
      'Вернуть желаемую скорость вместо силы: агент в каждый кадр «телепортирует» скорость, а не разгоняется — пропадают плавные повороты.',
      'Перепутать порядок вычитания в `sub(a, b)` — это «из a вычесть b», то есть вектор **от b к a**. `seek` — от агента к цели (`target − pos`), `flee` — наоборот.',
      'Забыть, что при `d = 0` `norm` вернёт нулевой вектор, а не `NaN`: делить на длину самому — значит получить `NaN` у цели и сломать агента навсегда.',
    ],
  },
});

export const pursueTask = exercise({
  id: 'game-steer-pursue',
  title: 'pursue и evade: бежать не за целью, а за её будущим',
  level: 'M',
  env: 'game',
  starter: `${VEC}${SEEK_FLEE}
// Цель движется: target = { pos, vel }. Бежать на то место, где она СЕЙЧАС, — значит всё время отставать (как в seek).
// pursue(agent, target): прикинь, через сколько секунд мы добежим до цели, как она стоит сейчас,
//    T = расстояние до цели / agent.maxSpeed;
// за это время цель уйдёт на target.vel · T. Сделай seek на предсказанное место: target.pos + target.vel · T.
// evade(agent, target) — то же, но flee от предсказанного места.
function pursue(agent, target) {
  return { x: 0, y: 0 };
}
function evade(agent, target) {
  return { x: 0, y: 0 };
}
`,
  solution: `${VEC}${SEEK_FLEE}${PURSUE}`,
  tests: `
const mk = (x, y, vx = 0, vy = 0, maxSpeed = 100, maxForce = 200) => ({ pos: { x, y }, vel: { x: vx, y: vy }, maxSpeed, maxForce });
const tg = (x, y, vx, vy) => ({ pos: { x, y }, vel: { x: vx, y: vy } });
const near = (v, x, y) => { expect(v.x).toBeCloseTo(x, 3); expect(v.y).toBeCloseTo(y, 3); };

it('неподвижная цель — pursue то же, что seek', () => {
  near(pursue(mk(0, 0, 0, 0, 100, 1000), tg(100, 0, 0, 0)), 400, 0);
});
it('цель (100, 0) убегает вбок на 100 px/с: T = 1, предсказание (100, 100) → желаемая (70.71, 70.71) → сила ×4', () => {
  near(pursue(mk(0, 0, 0, 0, 100, 1000), tg(100, 0, 0, 100)), 282.843, 282.843);
});
it('цель (200, 0), скорость (−50, 50): T = 2, предсказание (100, 100) → то же направление 45°', () => {
  near(pursue(mk(0, 0, 0, 0, 100, 1000), tg(200, 0, -50, 50)), 282.843, 282.843);
});
it('время предсказания зависит от maxSpeed агента: у медленного охотника цель уходит дальше', () => {
  // maxSpeed 50: T = 100 / 50 = 2, предсказание (100, 200), направление (1, 2)/√5
  near(pursue(mk(0, 0, 0, 0, 50, 1000), tg(100, 0, 0, 100)), 4 * 50 * 0.447214, 4 * 50 * 0.894427);
});
it('позиция агента учитывается: охотник в (100, 100) за целью (100, 0) с v = (0, 100) бежит к (100, 100) — ему уже никуда', () => {
  // расстояние 100, T = 1, предсказание (100, 100) = позиция охотника → желаемая 0, сила = −скорость / REACT = 0 с места
  near(pursue(mk(100, 100, 0, 0, 100, 1000), tg(100, 0, 0, 100)), 0, 0);
});
it('evade: зеркало pursue для агента с места', () => {
  const a = pursue(mk(0, 0), tg(100, 0, 0, 100)), b = evade(mk(0, 0), tg(100, 0, 0, 100));
  near(b, -a.x, -a.y);
});
it('цель не меняется и агент тоже', () => {
  const t = tg(100, 0, 5, 6), a = mk(0, 0, 1, 2);
  const s = JSON.stringify([t, a]);
  pursue(a, t); evade(a, t);
  expect(JSON.stringify([t, a])).toBe(s);
});
it('погоня: pursue догоняет убегающую цель заметно раньше, чем seek', () => {
  const run = (fn) => {
    const a = mk(0, 0), t = tg(200, 0, 0, 60);
    for (let i = 1; i <= 900; i++) {
      integrate(a, fn(a, t), 1 / 60);
      t.pos = add(t.pos, mul(t.vel, 1 / 60));
      if (len(sub(t.pos, a.pos)) < 5) return i;
    }
    return 900;
  };
  const pursued = run(pursue), sought = run((a, t) => seek(a, t.pos));
  expect(pursued).toBeLessThan(sought - 20);
  expect(pursued).toBeLessThan(300);
});
it('убегание: evade уходит от охотника, но не обязательно прямо от его позиции', () => {
  const f = evade(mk(0, 0, 0, 0, 100, 1000), tg(100, 0, 0, 100));
  expect(f.x).toBeLessThan(0);
  expect(f.y).toBeLessThan(0);
});
`,
  demo: `
// Цель (белая) бегает по овалу. Оранжевый охотник — seek на её текущее место, зелёный — твой pursue (белая точка перед целью —
// куда он целится). Зелёный должен перехватывать цель, а оранжевый — ходить следом. Поймали — все возвращаются.
const target = { pos: { x: 360, y: 135 }, vel: { x: 0, y: 0 } };
let ang = 0;
const mkH = (y) => ({ pos: { x: 40, y }, vel: { x: 0, y: 0 }, maxSpeed: 110, maxForce: 220 });
let sk = mkH(60), pu = mkH(210), caughtSk = 0, caughtPu = 0;
runGame({
  update(dt) {
    ang += dt * 0.9;
    const p = { x: 240 + Math.cos(ang) * 150, y: 135 + Math.sin(ang) * 85 };
    target.vel = { x: (p.x - target.pos.x) / dt, y: (p.y - target.pos.y) / dt };
    target.pos = p;
    integrate(sk, seek(sk, target.pos), dt);
    integrate(pu, pursue(pu, target), dt);
    if (len(sub(target.pos, sk.pos)) < 9) { caughtSk++; sk = mkH(60); }
    if (len(sub(target.pos, pu.pos)) < 9) { caughtPu++; pu = mkH(210); }
  },
  draw() {
    ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height);
    const T = len(sub(target.pos, pu.pos)) / pu.maxSpeed;
    const aim = add(target.pos, mul(target.vel, T));
    ctx.strokeStyle = 'rgba(248,250,252,0.4)';
    ctx.beginPath(); ctx.moveTo(target.pos.x, target.pos.y); ctx.lineTo(aim.x, aim.y); ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(aim.x, aim.y, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(target.pos.x, target.pos.y, 7, 0, Math.PI * 2); ctx.fill();
    for (const [a, c] of [[sk, '#f97316'], [pu, '#22c55e']]) {
      const g = Math.atan2(a.vel.y, a.vel.x);
      ctx.save(); ctx.translate(a.pos.x, a.pos.y); ctx.rotate(g); ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, 5); ctx.lineTo(-6, -5); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.font = '12px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#e2e8f0';
    ctx.fillText('seek поймал: ' + caughtSk + '   pursue поймал: ' + caughtPu, 12, 20);
  },
});
`,
  hints: [
    'Сначала время: `T = len(sub(target.pos, agent.pos)) / agent.maxSpeed` — за сколько секунд мы добежим до цели «как она сейчас».',
    'Предсказанное место: `add(target.pos, mul(target.vel, T))`. Дальше — готовый `seek(agent, предсказанное)`.',
    '`evade` — то же самое, но вместо `seek` — `flee`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему seek отстаёт', text: 'Seek целится туда, где цель была **в этот кадр**. Цель за это время уже ушла, и охотник бежит по кривой, всегда догоняя «вчерашнюю» цель. Если скорости близки, он может не догнать вовсе.' },
      { title: 'Идея предсказания', text: 'Если цель бежит прямо, можно прикинуть: пока я добегу до неё (`T = расстояние / моя скорость`), она сдвинется на `скорость цели × T`. Бегу туда — встречаю цель на пути, а не догоняю сзади.', code: `const T = len(sub(target.pos, agent.pos)) / agent.maxSpeed;\nconst future = add(target.pos, mul(target.vel, T));` },
      { title: 'Дальше — готовый seek', text: 'Предсказанное место — просто ещё одна точка, а поведение «бежать в точку» у нас уже есть: `return seek(agent, future);`. Так поведения собираются как кубики.' },
      { title: 'evade', text: 'Убегающему тоже полезно знать, где охотник окажется, а не где он сейчас. Берём предсказанное место и делаем `flee` от него. Время предсказания считаем так же: расстояние / maxSpeed.' },
      { title: 'Проверка на числах', text: 'Охотник в `(0, 0)`, цель в `(200, 0)`, цель идёт вниз со скоростью 60. `T = 200 / 100 = 2` с; цель окажется в `(200, 120)`. Желаемая скорость — единичный вектор к ней, умноженный на 100: `(85,7; 51,4)`. Обычный seek целился бы в `(200, 0)` и дал бы `(100, 0)` — в хвост. Тест «pursue догоняет раньше» проверяет это симуляцией.' },
    ],
    mistakes: [
      'Делить расстояние на скорость **цели**, а не охотника: получится время, которое цели нужно, чтобы пройти это расстояние, а не охотнику.',
      'Предсказывать далеко вперёд за убегающей целью, которая поворачивает: предсказание — линейное, оно верно лишь на короткое время. Для далёких целей время обычно ограничивают сверху.',
      'Модифицировать `target` внутри функции: `target.pos` — данные игры, поведение только читает.',
    ],
  },
});

export const separationTask = exercise({
  id: 'game-steer-separation',
  title: '🔧 separation: не слипаться в толпе',
  level: 'S',
  env: 'game',
  starter: `${VEC}${SEEK_FLEE}
// Толпа агентов едет в одну точку — и слипается в комок. Separation («разойтись») отталкивает каждого от тех, кто слишком близко.
//   separation(agent, neighbors, radius) — сила руля:
//   • соседи — все из neighbors, КРОМЕ самого agent (тот же объект) и тех, чьё расстояние d до agent не меньше radius
//     (ровно на радиусе — уже не сосед);
//   • каждый сосед даёт вектор «от него к нам» (agent.pos − n.pos), длину которого заменяем на 1/d: направление то же,
//     сила — обратно расстоянию (в два раза ближе — в два раза сильнее): это (agent.pos − n.pos) / d²;
//   • если d === 0 (совпали точка в точку) — направления нет, такого соседа пропусти;
//   • складываем векторы всех соседей: сумма = куда лучше всего отойти;
//   • нет ни одного соседа → { x: 0, y: 0 };
//   • иначе желаемая скорость = norm(сумма) · maxSpeed, и ответ steerTo(agent, желаемая).
function separation(agent, neighbors, radius) {
  return { x: 0, y: 0 };
}
`,
  solution: `${VEC}${SEEK_FLEE}${SEPARATION}`,
  tests: `
const mk = (x, y, vx = 0, vy = 0, maxSpeed = 100, maxForce = 1000) => ({ pos: { x, y }, vel: { x: vx, y: vy }, maxSpeed, maxForce });
const near = (v, x, y) => { expect(v.x).toBeCloseTo(x, 3); expect(v.y).toBeCloseTo(y, 3); };

it('соседей нет — нулевая сила', () => {
  near(separation(mk(0, 0), [], 50), 0, 0);
});
it('сосед слева (−10, 0), радиус 50: отталкиваемся вправо; желаемая (100, 0) → сила (400, 0)', () => {
  near(separation(mk(0, 0), [{ pos: { x: -10, y: 0 } }], 50), 400, 0);
});
it('сила не длиннее maxForce', () => {
  near(separation(mk(0, 0, 0, 0, 100, 200), [{ pos: { x: -10, y: 0 } }], 50), 200, 0);
});
it('сосед дальше радиуса не влияет', () => {
  near(separation(mk(0, 0), [{ pos: { x: -80, y: 0 } }], 50), 0, 0);
});
it('сосед ровно на радиусе — уже не сосед (строгое «меньше»)', () => {
  near(separation(mk(0, 0), [{ pos: { x: -50, y: 0 } }], 50), 0, 0);
  near(separation(mk(0, 0), [{ pos: { x: -49.9, y: 0 } }], 50), 400, 0);
});
it('двое: слева на 10 и справа на 20 — ближайший перевешивает: 1/10 против 1/20 → вправо', () => {
  near(separation(mk(0, 0), [{ pos: { x: -10, y: 0 } }, { pos: { x: 20, y: 0 } }], 50), 400, 0);
});
it('двое симметрично (−10 и +10): суммы нет, желаемая 0, сила только тормозит (−скорость / REACT)', () => {
  near(separation(mk(0, 0, 20, 0), [{ pos: { x: -10, y: 0 } }, { pos: { x: 10, y: 0 } }], 50), -80, 0);
});
it('сосед по диагонали (−30, −40): d = 50 < 60 → желаемая (60, 80) → сила (240, 320)', () => {
  near(separation(mk(0, 0), [{ pos: { x: -30, y: -40 } }], 60), 240, 320);
});
it('себя в списке соседей пропускаем (тот же объект)', () => {
  const a = mk(0, 0), l = { pos: { x: -10, y: 0 } };
  const withSelf = separation(a, [a, l], 50), without = separation(a, [l], 50);
  near(withSelf, without.x, without.y);
});
it('сосед в той же точке — не NaN: такого соседа пропускаем', () => {
  const f = separation(mk(5, 5), [{ pos: { x: 5, y: 5 } }], 50);
  expect(Number.isFinite(f.x) && Number.isFinite(f.y)).toBe(true);
  near(f, 0, 0);
});
it('учитывается позиция агента, а не только соседей: агент в (100, 100), сосед (100, 90) → сила вниз', () => {
  near(separation(mk(100, 100), [{ pos: { x: 100, y: 90 } }], 50), 0, 400);
});
it('два агента почти вплотную расходятся: через 30 шагов расстояние больше, чем было', () => {
  const a = mk(0, 0, 0, 0, 100, 200), b = mk(4, 0, 0, 0, 100, 200);
  for (let i = 0; i < 30; i++) {
    const fa = separation(a, [a, b], 30), fb = separation(b, [a, b], 30);
    integrate(a, fa, 1 / 60); integrate(b, fb, 1 / 60);
  }
  expect(len(sub(a.pos, b.pos))).toBeGreaterThan(20);
});
it('агент не изменяется', () => {
  const a = mk(1, 2, 3, 4), n = [{ pos: { x: 0, y: 0 } }];
  const s = JSON.stringify([a, n]);
  separation(a, n, 50);
  expect(JSON.stringify([a, n])).toBe(s);
});
`,
  demo: `
// 28 агентов едут к мыши (seek). Без separation они слипаются в один комок; с твоей — держат дистанцию. Круги — радиус
// «слишком близко» (22 px). В углу — сколько пар агентов сейчас перекрывается. Клавиша S — выключить/включить separation.
let useSep = true;
addEventListener('keydown', (e) => { if (e.code === 'KeyS' && !e.repeat) useSep = !useSep; });
const crowd = Array.from({ length: 28 }, (_, i) => ({
  pos: { x: 30 + (i % 7) * 20, y: 40 + Math.floor(i / 7) * 20 }, vel: { x: 0, y: 0 }, maxSpeed: 90, maxForce: 220,
}));
runGame({
  update(dt) {
    const target = { x: mouse.x || 360, y: mouse.y || 135 };
    const forces = crowd.map((a) => {
      const f = seek(a, target);
      return useSep ? truncate(add(f, mul(separation(a, crowd, 22), 2)), a.maxForce * 1.5) : f;
    });
    crowd.forEach((a, i) => integrate(a, forces[i], dt));
  },
  draw() {
    ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height);
    let overlaps = 0;
    for (let i = 0; i < crowd.length; i++) for (let j = i + 1; j < crowd.length; j++) if (len(sub(crowd[i].pos, crowd[j].pos)) < 11) overlaps++;
    for (const a of crowd) {
      ctx.strokeStyle = 'rgba(148,163,184,0.25)';
      ctx.beginPath(); ctx.arc(a.pos.x, a.pos.y, 11, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(a.pos.x, a.pos.y, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(mouse.x - 6, mouse.y); ctx.lineTo(mouse.x + 6, mouse.y); ctx.moveTo(mouse.x, mouse.y - 6); ctx.lineTo(mouse.x, mouse.y + 6); ctx.stroke();
    ctx.font = '12px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#e2e8f0';
    ctx.fillText('S: separation ' + (useSep ? 'вкл' : 'выкл') + '   перекрытий: ' + overlaps, 12, 20);
  },
});
`,
  hints: [
    'Цикл по `neighbors`: `if (n === agent) continue;`, затем `away = sub(agent.pos, n.pos)`, `d = len(away)`, и `if (d === 0 || d >= radius) continue;`.',
    'Вклад соседа — `mul(away, 1 / (d * d))`: вектор «от соседа» длины `1/d`. Складывай их в `sum` через `add`, и считай, сколько соседей нашлось.',
    'После цикла: нет соседей — `{ x: 0, y: 0 }`; иначе `steerTo(agent, mul(norm(sum), agent.maxSpeed))`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Seek, arrive и pursue ничего не знают друг о друге: двадцать агентов с одной целью приедут в одну точку и сольются в один кружок. Нужна сила, которая пока агент близко к другому, толкает его прочь.' },
      { title: 'Кто сосед', text: 'Сосед — любой другой агент ближе `radius`. Себя пропускаем (иначе «расстояние 0»), далёких — тоже: им дела до нас нет. Совпавшие точка в точку пропускаем: «от кого прочь» не определить, а деление на ноль даст `NaN`.' },
      { title: 'Вес 1/d на числах', text: 'Сосед слева на 10 даёт вектор `(10, 0)`; делим на `d² = 100` → `(0,1; 0)`. Сосед справа на 20: вектор `(−20, 0)`, делим на `400` → `(−0,05; 0)`. Сумма `(0,05; 0)`: ближний сосед перевесил, и агент уйдёт вправо — от ближайшего.', code: `sum = add(sum, mul(away, 1 / (d * d)));` },
      { title: 'От суммы к силе руля', text: 'Сумма — это только **направление**: длина зависит от числа и близости соседей. Желаемая скорость — единичный вектор по сумме × `maxSpeed`; руль — разница с текущей скоростью, как в seek.', code: `return steerTo(agent, mul(norm(sum), agent.maxSpeed));` },
      { title: 'Крайние случаи', text: 'Нет соседей — нулевая сила. Симметричные соседи с обеих сторон: сумма ноль, `norm` даёт `(0, 0)`, желаемая скорость нулевая, и агент тормозит. Это нормально: толпа сжата со всех сторон.' },
    ],
    mistakes: [
      'Не пропустить себя: расстояние до себя — 0, и `1/d` улетает в бесконечность.',
      'Перепутать направление: `sub(n.pos, agent.pos)` — это **к** соседу, агент поедет на него, а не от него.',
      'Делить на `d`, а не на `d²` у вектора `away` (его длина уже `d`): тогда вес не зависит от расстояния — все соседи отталкивают одинаково.',
    ],
  },
});

export const flockTask = exercise({
  id: 'game-steer-flock',
  title: '🔧 стая: alignment, cohesion и сумма правил',
  level: 'S',
  env: 'game',
  starter: `${VEC}${SEEK_FLEE}${SEPARATION}
// Boids — три правила: разойтись (separation, готово выше), выровняться и сплотиться. Напиши остальные два и сумматор.
// Все три считают соседей одинаково: все из neighbors, кроме самого agent и тех, чьё расстояние до agent не меньше radius.
//   alignment(agent, neighbors, radius) — «лети, куда летят соседи»: средняя скорость соседей → её направление ·
//        agent.maxSpeed — желаемая скорость → steerTo. Нет соседей → { x: 0, y: 0 }.
//   cohesion(agent, neighbors, radius) — «держись к своим»: центр соседей (среднее их pos) — это цель для seek.
//        Нет соседей → { x: 0, y: 0 }.
//   blend(parts, maxForce) — parts = [{ force, weight }, ...]: сумма force · weight, но не длиннее maxForce.
function alignment(agent, neighbors, radius) {
  return { x: 0, y: 0 };
}
function cohesion(agent, neighbors, radius) {
  return { x: 0, y: 0 };
}
function blend(parts, maxForce) {
  return { x: 0, y: 0 };
}
`,
  solution: `${VEC}${SEEK_FLEE}${SEPARATION}${ALIGN_COH_BLEND}`,
  tests: `
const mk = (x, y, vx = 0, vy = 0, maxSpeed = 100, maxForce = 1000) => ({ pos: { x, y }, vel: { x: vx, y: vy }, maxSpeed, maxForce });
const near = (v, x, y) => { expect(v.x).toBeCloseTo(x, 3); expect(v.y).toBeCloseTo(y, 3); };
const ns = () => [mk(10, 0, 0, 50), mk(0, 10, 0, 30)];

it('alignment: средняя скорость соседей (0, 40) → желаемая (0, 100); у агента скорость (30, 0) → сила (−120, 400)', () => {
  near(alignment(mk(0, 0, 30, 0), ns(), 50), -120, 400);
});
it('alignment: нет соседей — ноль', () => {
  near(alignment(mk(0, 0, 30, 0), [], 50), 0, 0);
});
it('alignment: дальний сосед (за радиусом) не учитывается', () => {
  const list = [...ns(), mk(100, 0, 500, 0)];
  near(alignment(mk(0, 0, 30, 0), list, 50), -120, 400);
});
it('alignment: сосед ровно на радиусе — не сосед', () => {
  near(alignment(mk(0, 0, 0, 0), [mk(50, 0, 0, 50)], 50), 0, 0);
});
it('alignment: себя пропускаем', () => {
  const a = mk(0, 0, 30, 0);
  const l = [a, ...ns()];
  near(alignment(a, l, 50), -120, 400);
});
it('alignment: все соседи летят туда же, куда и мы — руль не нужен', () => {
  near(alignment(mk(0, 0, 100, 0), [mk(5, 5, 100, 0), mk(-5, 5, 100, 0)], 50), 0, 0);
});
it('alignment: сила не длиннее maxForce', () => {
  const f = alignment(mk(0, 0, 30, 0, 100, 50), ns(), 50);
  expect(Math.hypot(f.x, f.y)).toBeCloseTo(50, 6);
});
it('cohesion: центр соседей (30, 10) и (50, −10) — это (40, 0), seek с места → (400, 0)', () => {
  near(cohesion(mk(0, 0), [mk(30, 10), mk(50, -10)], 60), 400, 0);
});
it('cohesion: нет соседей — ноль', () => {
  near(cohesion(mk(0, 0), [], 60), 0, 0);
});
it('cohesion: дальний сосед не двигает центр', () => {
  near(cohesion(mk(0, 0), [mk(30, 10), mk(50, -10), mk(500, 500)], 60), 400, 0);
});
it('cohesion: сосед ровно на радиусе — не сосед', () => {
  near(cohesion(mk(0, 0), [mk(60, 0)], 60), 0, 0);
});
it('cohesion: себя пропускаем, иначе центр смещается к нам', () => {
  const a = mk(0, 0);
  near(cohesion(a, [a, mk(30, 10), mk(50, -10)], 60), 400, 0);
});
it('cohesion: центр считается от позиции агента: агент в (100, 0), соседи вокруг (40, 0)', () => {
  near(cohesion(mk(100, 0), [mk(70, 10), mk(90, -10)], 60), -400, 0);
});
it('blend: сумма с весами — (3, 0)·2 + (0, 4)·1 = (6, 4)', () => {
  near(blend([{ force: { x: 3, y: 0 }, weight: 2 }, { force: { x: 0, y: 4 }, weight: 1 }], 100), 6, 4);
});
it('blend: длиннее maxForce обрезается с тем же направлением: (6, 4) при maxForce 5 → (4.16, 2.77)', () => {
  near(blend([{ force: { x: 3, y: 0 }, weight: 2 }, { force: { x: 0, y: 4 }, weight: 1 }], 5), 4.1603, 2.7735);
});
it('blend: пустой список — ноль', () => {
  near(blend([], 100), 0, 0);
});
it('blend: вес 0 выключает правило', () => {
  near(blend([{ force: { x: 100, y: 0 }, weight: 0 }, { force: { x: 0, y: 7 }, weight: 1 }], 100), 0, 7);
});
it('стая из трёх правил: через 10 с агенты в среднем ближе друг к другу и летят более согласованно', () => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const flock = Array.from({ length: 20 }, () => {
    const ang = rnd() * Math.PI * 2;
    return mk(100 + rnd() * 80, 100 + rnd() * 80, Math.cos(ang) * 50, Math.sin(ang) * 50, 80, 140);
  });
  const order = () => {
    let s = { x: 0, y: 0 };
    for (const b of flock) s = add(s, norm(b.vel));
    return len(s) / flock.length;
  };
  const before = order();
  for (let i = 0; i < 600; i++) {
    const fs = flock.map((b) => blend([
      { force: mul(norm(b.vel), 30), weight: 1 },
      { force: separation(b, flock, 24), weight: 1.8 },
      { force: alignment(b, flock, 90), weight: 1 },
      { force: cohesion(b, flock, 90), weight: 0.8 },
    ], b.maxForce));
    flock.forEach((b, k) => integrate(b, fs[k], 1 / 60));
  }
  expect(order()).toBeGreaterThan(before);
  expect(order()).toBeGreaterThan(0.8);
});
`,
  demo: `
// Стая: separation (готов), твои alignment, cohesion, blend. 1, 2, 3 — включить/выключить правило. Зажми мышь — испугаются.
const on = { sep: true, ali: true, coh: true };
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Digit1') on.sep = !on.sep;
  if (e.code === 'Digit2') on.ali = !on.ali;
  if (e.code === 'Digit3') on.coh = !on.coh;
});
const birds = Array.from({ length: 40 }, () => {
  const a = Math.random() * Math.PI * 2;
  return { pos: { x: Math.random() * width, y: Math.random() * height }, vel: { x: Math.cos(a) * 60, y: Math.sin(a) * 60 }, maxSpeed: 80, maxForce: 140 };
});
runGame({
  update(dt) {
    const forces = birds.map((b) => {
      const parts = [{ force: mul(norm(b.vel), 30), weight: 1 }];
      if (on.sep) parts.push({ force: separation(b, birds, 24), weight: 1.8 });
      if (on.ali) parts.push({ force: alignment(b, birds, 60), weight: 1 });
      if (on.coh) parts.push({ force: cohesion(b, birds, 60), weight: 0.8 });
      if (mouse.down && len(sub(b.pos, mouse)) < 90) parts.push({ force: flee(b, mouse), weight: 3 });
      return blend(parts, b.maxForce);
    });
    birds.forEach((b, i) => {
      integrate(b, forces[i], dt);
      b.pos.x = (b.pos.x + width) % width; b.pos.y = (b.pos.y + height) % height;
    });
  },
  draw() {
    ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height);
    for (const b of birds) {
      const g = Math.atan2(b.vel.y, b.vel.x);
      ctx.save(); ctx.translate(b.pos.x, b.pos.y); ctx.rotate(g); ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.moveTo(6, 0); ctx.lineTo(-4, 3.3); ctx.lineTo(-4, -3.3); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.font = '12px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#e2e8f0';
    ctx.fillText('1 sep ' + (on.sep ? 'вкл' : 'выкл') + '  2 align ' + (on.ali ? 'вкл' : 'выкл') + '  3 coh ' + (on.coh ? 'вкл' : 'выкл'), 12, 20);
  },
});
`,
  hints: [
    '`alignment` и `cohesion` устроены как `separation`: цикл, `if (n === agent || len(sub(n.pos, agent.pos)) >= radius) continue;`, накопление суммы, счётчик.',
    '`alignment`: накопи `n.vel`, средняя — `mul(sum, 1 / count)`, ответ `steerTo(agent, mul(norm(avg), agent.maxSpeed))`. `cohesion`: накопи `n.pos`, центр — `mul(sum, 1 / count)`, ответ `seek(agent, центр)`.',
    '`blend`: цикл по `parts`, `total = add(total, mul(p.force, p.weight))`, в конце `truncate(total, maxForce)`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Три правила, у каждого свой вопрос', text: 'Separation: «кто у меня на пути?» — отойти. Alignment: «куда летят все?» — лететь туда же. Cohesion: «где мои?» — держаться ближе к центру. Ни у одного правила нет «вожака» и общей команды: каждая птица смотрит только на соседей.' },
      { title: 'alignment', text: 'Складываем скорости соседей и берём среднее: `(0, 50)` и `(0, 30)` дают `(0, 40)`. Нам важно только направление: желаемая скорость — единичный вектор `(0, 1)` × `maxSpeed`. Руль — разница с нашей скоростью, поэтому, если мы уже летим туда же, он нулевой.', code: `const avg = mul(sum, 1 / count);\nreturn steerTo(agent, mul(norm(avg), agent.maxSpeed));` },
      { title: 'cohesion', text: 'Центр группы — среднее положений: `(30, 10)` и `(50, −10)` дают `(40, 0)`. «Держаться к своим» — это просто `seek` на эту точку, и готовое поведение работает без изменений.', code: `return seek(agent, mul(sum, 1 / count));` },
      { title: 'blend: сумма с весами', text: 'Правила дают силы разной «громкости»; вес решает, какое важнее. Например separation ×1,8, alignment ×1, cohesion ×0,8: разойтись важнее, чем сплотиться, иначе стая слипнется. Сумму обрезаем до `maxForce`, чтобы три правила вместе не давали руль сильнее, чем может агент.', code: `total = add(total, mul(p.force, p.weight));\n// ... после цикла:\nreturn truncate(total, maxForce);` },
      { title: 'Проверка стаи', text: 'Тест запускает 20 агентов на 10 секунд: в начале направления случайные (согласованность ~0), в конце — почти одинаковые (больше 0,8). Согласованность — длина среднего из единичных векторов скоростей: 1 значит «все летят в одну сторону».' },
    ],
    mistakes: [
      'Включить в соседи самого себя: тогда в cohesion центр сдвигается к агенту, а в alignment скорость усредняется с собственной — правила ослабляются.',
      'В cohesion вернуть вектор «центр − позиция» без `seek`: сила не зависит от `maxSpeed` и текущей скорости, и агент ускоряется без предела.',
      'Забыть `truncate` в blend: при многих соседях сумма сил огромна, птицы дёргаются, а не плавно поворачивают.',
    ],
  },
});

export const jitterBug = exercise({
  id: 'game-steer-jitter',
  title: '🐞 NPC дрожит возле точки назначения',
  level: 'M',
  env: 'game',
  starter: `${VEC}${SEEK_FLEE}${ARRIVE}
// Охранник должен дойти до поста и ЗАМЕРЕТЬ. Вместо этого он проскакивает пост, возвращается, снова проскакивает — и так вечно.
// В игре это дрожание на месте. Найди причину в chase и исправь, чтобы агент плавно подходил и останавливался.
function chase(agent, target, dt) {
  integrate(agent, seek(agent, target), dt);
}
`,
  solution: `${VEC}${SEEK_FLEE}${ARRIVE}
function chase(agent, target, dt) {
  integrate(agent, arrive(agent, target, 80), dt);
}
`,
  tests: `
const mk = (x, y, vx = 0, vy = 0) => ({ pos: { x, y }, vel: { x: vx, y: vy }, maxSpeed: 100, maxForce: 200 });
const dt = 1 / 60;
function run(agent, target, steps, lastN = 0) {
  let path = 0, maxSide = -Infinity;
  const start = JSON.parse(JSON.stringify(agent.pos));
  const dir = norm(sub(target, start));
  for (let i = 0; i < steps; i++) {
    const p0 = agent.pos;
    chase(agent, target, dt);
    if (i >= steps - lastN) path += len(sub(agent.pos, p0));
    maxSide = Math.max(maxSide, (agent.pos.x - target.x) * dir.x + (agent.pos.y - target.y) * dir.y);
  }
  return { path, over: maxSide };
}

it('через 15 секунд агент у цели: расстояние < 0.5, скорость < 0.5', () => {
  const a = mk(0, 0);
  run(a, { x: 300, y: 0 }, 900);
  expect(len(sub({ x: 300, y: 0 }, a.pos))).toBeLessThan(0.5);
  expect(len(a.vel)).toBeLessThan(0.5);
});
it('последние 5 секунд он стоит: путь за 300 шагов меньше 1 px (без дрожания)', () => {
  const a = mk(0, 0);
  const r = run(a, { x: 300, y: 0 }, 900, 300);
  expect(r.path).toBeLessThan(1);
});
it('и когда цель по диагонали, и когда близко (внутри круга замедления), и когда у агента скорость «от цели»', () => {
  for (const [t, a] of [[{ x: 200, y: 150 }, mk(0, 0)], [{ x: 30, y: 0 }, mk(0, 0)], [{ x: 150, y: 0 }, mk(0, 0, -100, 0)]]) {
    const r = run(a, t, 1200, 300);
    expect(len(sub(t, a.pos))).toBeLessThan(0.5);
    expect(r.path).toBeLessThan(1);
  }
});
it('не пролетает цель дальше 10 px', () => {
  const a = mk(0, 0);
  const r = run(a, { x: 300, y: 0 }, 900);
  expect(r.over).toBeLessThan(10);
});
it('издалека едет бодро: за секунду проходит больше 55 px', () => {
  const a = mk(0, 0);
  run(a, { x: 1000, y: 0 }, 60);
  expect(a.pos.x).toBeGreaterThan(55);
});
it('скорость не превышает maxSpeed ни в какой момент', () => {
  const a = mk(0, 0);
  for (let i = 0; i < 400; i++) { chase(a, { x: 300, y: 0 }, dt); expect(len(a.vel)).toBeLessThanOrEqual(100 + 1e-9); }
});
`,
  demo: `
// Два охранника идут к посту (крест). Оранжевый — с seek, зелёный — твой chase. Щёлкни — пост переедет.
let post = { x: 400, y: 135 };
addEventListener('mousedown', () => { post = { x: mouse.x, y: mouse.y }; });
const mkG = (y) => ({ pos: { x: 40, y }, vel: { x: 0, y: 0 }, maxSpeed: 100, maxForce: 200, trail: [] });
const bad = mkG(90), good = mkG(180);
function pushTrail(a) { a.trail.push({ x: a.pos.x, y: a.pos.y }); if (a.trail.length > 240) a.trail.shift(); }
runGame({
  update(dt) {
    integrate(bad, seek(bad, post), dt);
    chase(good, post, dt);
    pushTrail(bad); pushTrail(good);
  },
  draw() {
    ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(post.x - 7, post.y); ctx.lineTo(post.x + 7, post.y); ctx.moveTo(post.x, post.y - 7); ctx.lineTo(post.x, post.y + 7); ctx.stroke();
    for (const [a, c] of [[bad, '#f97316'], [good, '#22c55e']]) {
      ctx.fillStyle = c; ctx.globalAlpha = 0.4;
      for (const p of a.trail) ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
      ctx.globalAlpha = 1;
      const g = Math.atan2(a.vel.y, a.vel.x);
      ctx.save(); ctx.translate(a.pos.x, a.pos.y); ctx.rotate(g); ctx.fillStyle = c;
      ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, 5); ctx.lineTo(-6, -5); ctx.closePath(); ctx.fill(); ctx.restore();
    }
    ctx.font = '12px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#e2e8f0';
    ctx.fillText('seek:  до поста ' + len(sub(post, bad.pos)).toFixed(1) + ', скорость ' + len(bad.vel).toFixed(1), 12, 20);
    ctx.fillText('chase: до поста ' + len(sub(post, good.pos)).toFixed(1) + ', скорость ' + len(good.vel).toFixed(1), 12, 36);
  },
});
`,
  hints: [
    'Что делает seek в одном шаге от цели? Желаемая скорость — `maxSpeed` и «на цель», как бы близко цель ни была. Запусти демо и посмотри на скорость оранжевого у поста.',
    'В этом файле уже есть поведение, которое замедляется перед целью: `arrive(agent, target, slowRadius)`. Подставь его вместо `seek`.',
    'Радиус замедления должен быть больше тормозного пути: при `maxSpeed = 100` и `maxForce = 200` это около `100² / (2 · 200) = 25` px. Бери с запасом — например 80.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'Агент подходит к цели, проскакивает, разворачивается, снова проскакивает: путь за последние секунды — десятки пикселей. Скорость у цели — около 50–60 px/с, а не 0.' },
      { title: 'Причина', text: 'Seek всегда хочет ехать на цель на **полной** скорости, даже в сантиметре от неё. У поста желаемая скорость 100, текущая тоже около 100, но руль ограничен `maxForce`: затормозить на метре невозможно. Агент пролетает цель, а seek тут же разворачивает его обратно.' },
      { title: 'Лечение: arrive', text: 'Arrive уменьшает желаемую скорость пропорционально расстоянию: у поста она близка к 0, и руль тормозит заранее, на подходе. Это и есть «замереть у цели».', code: `integrate(agent, arrive(agent, target, 80), dt);` },
      { title: 'Какой радиус', text: 'Радиус замедления — не «чем меньше, тем точнее»: агент, ехавший на `100`, с `maxForce = 200` тормозит с ускорением 200 px/с² и остановится только через `100² / (2 · 200) = 25` px. Если радиус меньше, он всё равно пролетит пост. Радиус 80 пролёта почти не даёт (0,1 px), а радиус 10 даёт 17 px.' },
      { title: 'Что проверяют тесты', text: 'Расстояние и скорость в конце, путь за последние 5 секунд (дрожание — это путь без прогресса), пролёт за цель и бодрый ход издалека: так нельзя «вылечить» дрожание, просто сделав агента черепахой.' },
    ],
    mistakes: [
      'Лечить дрожание «мёртвой зоной» (`if (d < 1) vel = 0`) вместо arrive: агент резко останавливается, а подходит всё равно с полной скоростью.',
      'Взять слишком маленький `slowRadius`: он меньше тормозного пути, агент пролетает пост на десятки пикселей.',
      'Уменьшить `maxSpeed` до черепашьего «чтобы не проскакивал»: проходят тесты на дрожание, но агент ползёт по всей карте.',
    ],
  },
});

// ---------- Предсказание и квизы ----------

export const pursuePredict = predict({
  id: 'game-steer-predict',
  level: 'M',
  code: `
// Охотник стоит в (0, 0), maxSpeed 100. Цель в (200, 0) бежит вниз со скоростью 60 (вектор (0, 60)).
const maxSpeed = 100;
const target = { pos: { x: 200, y: 0 }, vel: { x: 0, y: 60 } };
const T = Math.hypot(target.pos.x, target.pos.y) / maxSpeed;
console.log(T);
const aim = { x: target.pos.x + target.vel.x * T, y: target.pos.y + target.vel.y * T };
console.log(aim.x, aim.y);
const l = Math.hypot(aim.x, aim.y);
console.log(Math.round((aim.x / l) * maxSpeed), Math.round((aim.y / l) * maxSpeed));
`,
  expected: ['2', '200 120', '86 51'],
});

export const steerQuiz = quiz({
  id: 'game-steer-quiz',
  level: 'M',
  question: 'Почему руль — это «желаемая скорость минус текущая», а не просто «скорость = желаемая»?',
  options: [
    { text: 'Скорость меняется постепенно: руль — ускорение, и его ограничивает maxForce, поэтому поворот и разгон плавные', correct: true, explain: 'Агент не может мгновенно развернуться. Разница «хочу минус есть» — это то, сколько скорости не хватает, и из неё получается плавная дуга вместо рывка.' },
    { text: 'Так быстрее считается: вычитание дешевле присваивания', explain: 'Дело не в скорости вычислений. Разница нужна, чтобы получить ускорение, которое можно ограничить.' },
    { text: 'Чтобы агент никогда не превышал maxSpeed', explain: 'За maxSpeed отвечает отдельное ограничение скорости в integrate (`truncate(vel, maxSpeed)`); руль решает про плавность.' },
    { text: 'Это нужно только для seek; у остальных поведений желаемая скорость сразу становится скоростью', explain: 'Все поведения возвращают один и тот же вид силы: `steerTo(agent, желаемая)`. Поэтому их можно складывать.' },
  ],
});

export const pursueQuiz = quiz({
  id: 'game-pursue-quiz',
  level: 'M',
  question: 'Когда pursue не лучше seek: цель убегает точно от охотника по прямой с той же скоростью, что у него. Что получится?',
  options: [
    { text: 'И seek, и pursue не догонят: цель не сближается; предсказание ничего не меняет, потому что цель уходит по линии «охотник → цель»', correct: true, explain: 'Предсказанное место лежит на той же прямой, что и цель, и охотник бежит в ту же сторону. Перехват работает, когда цель движется не по линии от охотника.' },
    { text: 'Pursue догонит: предсказание перебирает скорость цели', explain: 'Предсказание не делает охотника быстрее. При равных скоростях и движении «от» он не сократит дистанцию.' },
    { text: 'Seek догонит, а pursue — нет', explain: 'Они бегут в одну сторону, так что результат одинаков.' },
    { text: 'Оба поймают цель за время T = расстояние / скорость', explain: 'T — оценка, на сколько вперёд предсказывать; ловит охотник только если он быстрее цели или цель идёт ему навстречу или вбок.' },
  ],
});

export const flockQuiz = quiz({
  id: 'game-flock-quiz',
  level: 'M',
  question: 'В стае выключили separation, но оставили alignment и cohesion. Что произойдёт?',
  options: [
    { text: 'Птицы будут лететь в одну сторону и сжиматься в плотный комок: ничто не мешает им наложиться друг на друга', correct: true, explain: 'Cohesion подтягивает к центру, alignment выравнивает курс, а «не налезать» делает только separation. Без неё птицы рано или поздно сливаются.' },
    { text: 'Стая разлетится в разные стороны', explain: 'Разлетаются, если выключить cohesion и alignment. Cohesion как раз собирает птиц вместе.' },
    { text: 'Ничего: separation — только украшение', explain: 'Без неё агенты перекрываются, а на экране «десять птиц» превращаются в одну.' },
    { text: 'Птицы остановятся', explain: 'Скорость дают alignment и лёгкий толчок вперёд; они остаются.' },
  ],
});
