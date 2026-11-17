import { exercise, playground, predict, quiz } from '../../src/data/types';

// ---------- Песочницы ----------

export const eulerCompare = playground({
  id: 'game-euler-compare',
  title: 'Пружина тремя способами: Эйлер, полунеявный Эйлер, Верле',
  env: 'game',
  code: `
// Пружина: x'' = -x (ускорение = минус смещение), старт x = 1, v = 0. Точное решение — круг в плоскости (x, v):
// белая окружность. Три способа делают шаг H секунд; каждая точка — один шаг.
//   красный  — явный Эйлер: x += v*H, потом v += a*H (оба берут СТАРЫЕ значения)
//   синий    — полунеявный: сначала v += a*H, потом x += v*H (берёт НОВУЮ скорость)
//   зелёный  — Верле (скоростная форма): x += v*H + a*H*H/2, потом v += (a_старое + a_новое)*H/2
// Стрелки вверх/вниз — шаг H (0.05 … 0.8), Пробел — начать заново. Шаги идут раз в 0.12 с, чтобы их было видно.
let H = 0.25;
const accel = (x) => -x;
const fresh = () => ({ ex: { x: 1, v: 0 }, se: { x: 1, v: 0 }, ve: { x: 1, v: 0 }, trail: [] });
let w = fresh();
let wait = 0;
const energy = (s) => 0.5 * (s.x * s.x + s.v * s.v);

function stepAll() {
  const e = w.ex;
  w.ex = { x: e.x + e.v * H, v: e.v + accel(e.x) * H };
  const s = w.se;
  const v2 = s.v + accel(s.x) * H;
  w.se = { x: s.x + v2 * H, v: v2 };
  const q = w.ve;
  const a1 = accel(q.x);
  const x2 = q.x + q.v * H + 0.5 * a1 * H * H;
  w.ve = { x: x2, v: q.v + 0.5 * (a1 + accel(x2)) * H };
  w.trail.push({ ex: w.ex, se: w.se, ve: w.ve });
  if (w.trail.length > 70) w.trail.shift();
}

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'ArrowUp') H = Math.min(0.8, +(H + 0.05).toFixed(2));
  if (e.code === 'ArrowDown') H = Math.max(0.05, +(H - 0.05).toFixed(2));
  if (e.code === 'Space') w = fresh();
});

const SC = 55, CX = 150, CY = 135;
const px = (s) => [CX + s.x * SC, CY - s.v * SC];

runGame({
  update(dt) {
    wait += dt;
    if (wait >= 0.12) { wait = 0; stepAll(); }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, CY); ctx.lineTo(300, CY); ctx.moveTo(CX, 0); ctx.lineTo(CX, height); ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.beginPath(); ctx.arc(CX, CY, SC, 0, Math.PI * 2); ctx.stroke();
    for (const [key, color] of [['ex', '#ef4444'], ['se', '#38bdf8'], ['ve', '#22c55e']]) {
      ctx.fillStyle = color;
      w.trail.forEach((p, i) => {
        const [x, y] = px(p[key]);
        ctx.globalAlpha = 0.15 + 0.85 * (i / w.trail.length);
        ctx.fillRect(x - 2, y - 2, 4, 4);
      });
    }
    ctx.globalAlpha = 1;
    ctx.font = '13px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('шаг H = ' + H.toFixed(2) + ' с  (↑ ↓)', 320, 30);
    ctx.fillText('энергия (должна быть 0.500):', 320, 62);
    [['ex', '#ef4444', 'Эйлер   '], ['se', '#38bdf8', 'полунеяв.'], ['ve', '#22c55e', 'Верле   ']].forEach(([k, c, n], i) => {
      ctx.fillStyle = c;
      ctx.fillText(n + ' ' + energy(w[k]).toFixed(3), 320, 86 + i * 22);
    });
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('Пробел — заново', 320, 230);
  },
});
`,
});

export const dragCompare = playground({
  id: 'game-drag-compare',
  title: 'Трение: «× 0.95 за кадр» против «× e^(−k·dt)»',
  env: 'game',
  fps: 10,
  code: `
// Три шарика стартуют с одной скоростью 400 px/с и тормозят. Здесь НЕТ фиксированного шага: dt — сколько прошло
// между кадрами, как в простом цикле на requestAnimationFrame. Экран выставлен на 10 к/с. Переключи «экран» под
// холстом на 60 — и сравни, где остановился каждый.
//   красный: v *= 0.95            — «умножаем на константу каждый кадр» (ровно то, что пишут первым)
//   жёлтый:  v *= 1 - 3 * dt      — формула с dt, но линейная
//   зелёный: v *= Math.exp(-3*dt) — правильная: за секунду скорость падает в e^3 ≈ 20 раз при любой частоте
// Белая черта — где зелёный должен остановиться: 400 / 3 ≈ 133 px.
const K = 3;
const rows = [
  { color: '#ef4444', name: 'v *= 0.95', f: (v, dt) => v * 0.95 },
  { color: '#eab308', name: 'v *= 1 - 3*dt', f: (v, dt) => v * (1 - K * dt) },
  { color: '#22c55e', name: 'v *= exp(-3*dt)', f: (v, dt) => v * Math.exp(-K * dt) },
].map((r, i) => ({ ...r, y: 70 + i * 55 }));
let balls, age, last = null;
function reset() { balls = rows.map(() => ({ x: 20, v: 400 })); age = 0; }
reset();

function frame(t) {
  const dt = last === null ? 0 : Math.min((t - last) / 1000, 0.5);
  last = t;
  age += dt;
  rows.forEach((r, i) => {
    const b = balls[i];
    b.v = r.f(b.v, dt);
    b.x = Math.min(b.x + b.v * dt, width - 10);
  });
  if (age > 5) reset();
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#f8fafc';
  ctx.beginPath(); ctx.moveTo(20 + 400 / K, 30); ctx.lineTo(20 + 400 / K, 235); ctx.stroke();
  ctx.font = '12px monospace';
  ctx.textAlign = 'left';
  rows.forEach((r, i) => {
    const b = balls[i];
    ctx.fillStyle = r.color;
    ctx.beginPath(); ctx.arc(b.x, r.y, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillText(r.name + '   v = ' + b.v.toFixed(0), 250, r.y + 4);
  });
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('dt последнего кадра: ' + (dt * 1000).toFixed(0) + ' мс', 20, 250);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const bounceLab = playground({
  id: 'game-bounce-lab',
  title: 'Отскок и «засыпание»: зачем порог покоя',
  env: 'game',
  code: `
// Три мяча (упругость e = 0.9, 0.6, 0.3) падают с высоты. Цифра под мячом — сколько раз он ударился о пол.
// Клавиша T включает/выключает ПОРОГ ПОКОЯ: если скорость отскока меньше порога, считаем, что мяч лежит.
// Без порога мяч «дрожит» на полу вечно: каждый кадр гравитация добавляет скорость 600/60 = 10 px/с,
// пол её «отражает» с коэффициентом e — и счётчик ударов растёт без конца. R — бросить заново.
const G = 600, FLOOR = 235;
const balls = [0.9, 0.6, 0.3].map((e, i) => ({ e, x: 80 + i * 150 }));
let useRest = false;
const REST = 25;
function drop() { balls.forEach((b) => { b.y = 40; b.vy = 0; b.hits = 0; }); }
drop();

function stepBall(b, dt) {
  b.vy += G * dt;
  b.y += b.vy * dt;
  if (b.y > FLOOR) {
    b.y = FLOOR;
    b.vy = -b.vy * b.e;
    b.hits++;
    if (useRest && Math.abs(b.vy) < REST) b.vy = 0;
  }
}

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyT') useRest = !useRest;
  if (e.code === 'KeyR') drop();
});

runGame({
  update(dt) { balls.forEach((b) => stepBall(b, dt)); },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, FLOOR + 12, width, 6);
    ctx.font = '13px monospace';
    ctx.textAlign = 'center';
    balls.forEach((b) => {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(b.x, b.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('e = ' + b.e, b.x, 262);
      ctx.fillText('ударов: ' + b.hits, b.x, 20);
      ctx.fillText('vy = ' + b.vy.toFixed(0), b.x, 36 + 0);
    });
    ctx.textAlign = 'left';
    ctx.fillStyle = useRest ? '#22c55e' : '#ef4444';
    ctx.fillText('порог покоя: ' + (useRest ? 'вкл (T)' : 'выкл (T)'), 10, 56);
  },
});
`,
});

export const billiard = playground({
  id: 'game-billiard',
  title: 'Бильярд: обмен импульсами',
  env: 'game',
  code: `
// Шары с массой (масса ~ радиус²). Щёлкни по холсту — белый шар полетит к курсору. Все удары — по формуле импульса
// из урока: j = -(1 + e) * vn / (1/mA + 1/mB). Стрелки вверх/вниз меняют упругость e (0 — шары слипаются по
// нормали, 1 — идеальный удар). Внизу — суммарный импульс: при ударах он не меняется (стены его забирают).
let e = 0.9;
const balls = [];
const mk = (x, y, r, color) => ({ x, y, vx: 0, vy: 0, r, m: r * r, color });
function setup() {
  balls.length = 0;
  balls.push(mk(100, 135, 12, '#f8fafc'));
  const pts = [[300, 135], [322, 122], [322, 148], [344, 109], [344, 135], [344, 161]];
  pts.forEach(([x, y], i) => balls.push(mk(x, y, 12, ['#ef4444', '#eab308', '#22c55e', '#38bdf8', '#a855f7', '#f97316'][i])));
  balls.push(mk(400, 60, 20, '#94a3b8'));
}
setup();

addEventListener('mousedown', (m) => {
  const w = balls[0];
  const dx = m.x - w.x, dy = m.y - w.y, d = Math.hypot(dx, dy) || 1;
  w.vx = (dx / d) * 420;
  w.vy = (dy / d) * 420;
});
addEventListener('keydown', (k) => {
  if (k.repeat) return;
  if (k.code === 'ArrowUp') e = Math.min(1, +(e + 0.1).toFixed(1));
  if (k.code === 'ArrowDown') e = Math.max(0, +(e - 0.1).toFixed(1));
  if (k.code === 'KeyR') setup();
});

function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0 || dist >= a.r + b.r) return;
  const nx = dx / dist, ny = dy / dist;
  const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;       // скорость сближения вдоль нормали (< 0 — сближаются)
  const invA = 1 / a.m, invB = 1 / b.m;
  const push = ((a.r + b.r) - dist) / (invA + invB);          // позиционная коррекция: разводим по обратным массам
  a.x -= nx * push * invA; a.y -= ny * push * invA;
  b.x += nx * push * invB; b.y += ny * push * invB;
  if (vn >= 0) return;                                        // уже разлетаются — импульс не нужен
  const j = (-(1 + e) * vn) / (invA + invB);
  a.vx -= j * invA * nx; a.vy -= j * invA * ny;
  b.vx += j * invB * nx; b.vy += j * invB * ny;
}

runGame({
  update(dt) {
    for (const b of balls) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      const damp = Math.exp(-0.6 * dt);
      b.vx *= damp; b.vy *= damp;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
      if (b.x > width - b.r) { b.x = width - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); }
      if (b.y > height - 28 - b.r) { b.y = height - 28 - b.r; b.vy = -Math.abs(b.vy); }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) collide(balls[i], balls[j]);
  },
  draw() {
    ctx.fillStyle = '#0f3d2e';
    ctx.fillRect(0, 0, width, height);
    for (const b of balls) {
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }
    const px = balls.reduce((s, b) => s + b.m * b.vx, 0), py = balls.reduce((s, b) => s + b.m * b.vy, 0);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '13px monospace';
    ctx.textAlign = 'left';
    ctx.fillText('e = ' + e.toFixed(1) + ' (↑ ↓)   импульс: (' + px.toFixed(0) + ', ' + py.toFixed(0) + ')   R — заново', 10, height - 10);
  },
});
`,
});

// ---------- Задачи ----------

export const eulerStepTask = exercise({
  id: 'game-euler-step',
  title: 'Шаг явного и полунеявного Эйлера',
  level: 'J',
  env: 'game',
  starter: `
// Тело на прямой: s = { x, v } — положение и скорость. accel(x, v) возвращает ускорение (число).
// Напиши ДВА способа сделать шаг dt секунд. Новый объект вернуть, старый не менять.
//   explicitEuler:      x_new = x + v * dt          v_new = v + a * dt           (обе формулы берут СТАРЫЕ x и v)
//   semiImplicitEuler:  v_new = v + a * dt          x_new = x + v_new * dt       (положение берёт НОВУЮ скорость)
// Ускорение считай в точке (s.x, s.v), то есть до шага.
function explicitEuler(s, accel, dt) {
  return s;
}

function semiImplicitEuler(s, accel, dt) {
  return s;
}
`,
  solution: `
function explicitEuler(s, accel, dt) {
  const a = accel(s.x, s.v);
  return { x: s.x + s.v * dt, v: s.v + a * dt };
}

function semiImplicitEuler(s, accel, dt) {
  const v = s.v + accel(s.x, s.v) * dt;
  return { x: s.x + v * dt, v };
}
`,
  tests: `
const gravity = () => 10;
const spring = (x) => -x;

it('явный Эйлер: падение, 4 шага по 0.5 с — путь 15 вместо точных 20', () => {
  let s = { x: 0, v: 0 };
  for (let i = 0; i < 4; i++) s = explicitEuler(s, gravity, 0.5);
  expect(s.x).toBeCloseTo(15, 9);
  expect(s.v).toBeCloseTo(20, 9);
});
it('полунеявный Эйлер: падение, 4 шага по 0.5 с — путь 25 (с другой стороны от точных 20)', () => {
  let s = { x: 0, v: 0 };
  for (let i = 0; i < 4; i++) s = semiImplicitEuler(s, gravity, 0.5);
  expect(s.x).toBeCloseTo(25, 9);
  expect(s.v).toBeCloseTo(20, 9);
});
it('пружина, шаг 0.5: первый и второй шаги явного Эйлера', () => {
  const s1 = explicitEuler({ x: 1, v: 0 }, spring, 0.5);
  expect(s1.x).toBeCloseTo(1, 9);
  expect(s1.v).toBeCloseTo(-0.5, 9);
  const s2 = explicitEuler(s1, spring, 0.5);
  expect(s2.x).toBeCloseTo(0.75, 9);
  expect(s2.v).toBeCloseTo(-1, 9);
});
it('пружина, шаг 0.5: первый и второй шаги полунеявного Эйлера', () => {
  const s1 = semiImplicitEuler({ x: 1, v: 0 }, spring, 0.5);
  expect(s1.x).toBeCloseTo(0.75, 9);
  expect(s1.v).toBeCloseTo(-0.5, 9);
  const s2 = semiImplicitEuler(s1, spring, 0.5);
  expect(s2.x).toBeCloseTo(0.3125, 9);
  expect(s2.v).toBeCloseTo(-0.875, 9);
});
it('ускорение может зависеть от скорости (сопротивление): передаются и x, и v', () => {
  const drag = (x, v) => -2 * v;
  const s = explicitEuler({ x: 0, v: 10 }, drag, 0.1);
  expect(s.v).toBeCloseTo(8, 9);
  expect(s.x).toBeCloseTo(1, 9);
});
it('старый объект не меняется, возвращается новый', () => {
  const s = { x: 1, v: 2 };
  const a = explicitEuler(s, gravity, 0.1);
  const b = semiImplicitEuler(s, gravity, 0.1);
  expect(s).toEqual({ x: 1, v: 2 });
  expect(a).not.toBe(s);
  expect(b).not.toBe(s);
});
`,
  hints: [
    'Сначала посчитай `const a = accel(s.x, s.v)`. Потом в явном Эйлере обе новые величины выражаются через СТАРЫЕ `s.x` и `s.v`.',
    'Разница между двумя способами — одна строка: в полунеявном `x` двигается новой скоростью `v`, а не `s.v`.',
    'Проверь на числах из урока: пружина, шаг 0.5. Явный: `{x: 1, v: -0.5}`, полунеявный: `{x: 0.75, v: -0.5}`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что такое шаг', text: 'Физика в игре — это «знаем состояние сейчас → считаем состояние через `dt`». Положение меняется скоростью: `x += v·dt`. Скорость меняется ускорением: `v += a·dt`. Вопрос только в том, какое значение (старое или новое) брать во второй формуле.' },
      { title: 'Явный Эйлер', text: 'Обе формулы читают состояние **до** шага. Просто и интуитивно, но энергия пружины растёт на каждом шаге (в таблице урока: 0,500 → 0,625 → 0,781).', code: `const a = accel(s.x, s.v);\nreturn { x: s.x + s.v * dt, v: s.v + a * dt };` },
      { title: 'Полунеявный Эйлер', text: 'Сначала обновляем скорость, потом двигаем положение уже новой скоростью. Строк столько же, но энергия не растёт: колеблется около правильной.', code: `const v = s.v + accel(s.x, s.v) * dt;\nreturn { x: s.x + v * dt, v };` },
      { title: 'Проверка на числах', text: 'Падение с `g = 10`, 4 шага по 0,5 с: точно ½·10·2² = 20. Явный даёт 15 (недолёт), полунеявный 25 (перелёт). Ошибка есть у обоих — но у полунеявного она «безопасная».' },
    ],
    mistakes: [
      'В явном Эйлере взять новую скорость для положения — получится полунеявный, тест на 15 упадёт.',
      'Менять `s` на месте (`s.x += …`): старое состояние нужно вызывающему, например для рисования предыдущего кадра.',
      'Считать ускорение после обновления скорости или положения: оно берётся в точке «до шага».',
    ],
  },
});

export const energyTask = exercise({
  id: 'game-energy-drift',
  title: 'Измерь дрейф энергии',
  level: 'M',
  env: 'game',
  starter: `
// Пружина x'' = -x (жёсткость 1, масса 1). Её энергия E = (v² + x²) / 2 должна сохраняться.
// Дано два способа сделать шаг (они работают, трогать не надо): explicit и semi.
// Напиши:
//   springEnergy(s)                  — энергия состояния s = { x, v }
//   maxDrift(step, dt, steps)        — стартуй с { x: 1, v: 0 }, сделай steps шагов функцией step(s, dt) и верни
//                                      наибольшее за всё время отклонение |E - E0| / E0 (E0 — энергия на старте)
const explicit = (s, dt) => ({ x: s.x + s.v * dt, v: s.v - s.x * dt });
const semi = (s, dt) => {
  const v = s.v - s.x * dt;
  return { x: s.x + v * dt, v };
};

function springEnergy(s) {
  return 0;
}

function maxDrift(step, dt, steps) {
  return 0;
}
`,
  solution: `
const explicit = (s, dt) => ({ x: s.x + s.v * dt, v: s.v - s.x * dt });
const semi = (s, dt) => {
  const v = s.v - s.x * dt;
  return { x: s.x + v * dt, v };
};

function springEnergy(s) {
  return (s.v * s.v + s.x * s.x) / 2;
}

function maxDrift(step, dt, steps) {
  let s = { x: 1, v: 0 };
  const e0 = springEnergy(s);
  let worst = 0;
  for (let i = 0; i < steps; i++) {
    s = step(s, dt);
    worst = Math.max(worst, Math.abs(springEnergy(s) - e0) / e0);
  }
  return worst;
}
`,
  tests: `
it('энергия: (1, 0) → 0.5, (0, 2) → 2, (3, 4) → 12.5', () => {
  expect(springEnergy({ x: 1, v: 0 })).toBeCloseTo(0.5, 12);
  expect(springEnergy({ x: 0, v: 2 })).toBeCloseTo(2, 12);
  expect(springEnergy({ x: 3, v: 4 })).toBeCloseTo(12.5, 12);
});
it('шаг, который ничего не меняет, даёт нулевой дрейф', () => {
  expect(maxDrift((s) => s, 0.1, 50)).toBe(0);
});
it('явный Эйлер, 100 шагов по 0.1 с: энергия выросла в 2.7 раза (дрейф ≈ 1.70)', () => {
  expect(maxDrift(explicit, 0.1, 100)).toBeGreaterThan(1.6);
  expect(maxDrift(explicit, 0.1, 100)).toBeLessThan(1.8);
});
it('полунеявный Эйлер, те же 100 шагов: дрейф около 5% и не растёт', () => {
  expect(maxDrift(semi, 0.1, 100)).toBeGreaterThan(0.04);
  expect(maxDrift(semi, 0.1, 100)).toBeLessThan(0.06);
  expect(maxDrift(semi, 0.1, 5000)).toBeLessThan(0.06);
});
it('один шаг явного Эйлера с dt = 0.1: энергия выросла ровно на 1% (дрейф 0.01)', () => {
  expect(maxDrift(explicit, 0.1, 1)).toBeCloseTo(0.01, 9);
});
it('меньший шаг у полунеявного Эйлера — меньший дрейф', () => {
  expect(maxDrift(semi, 0.01, 1000)).toBeLessThan(maxDrift(semi, 0.1, 100) / 5);
});
it('у явного Эйлера дрейф растёт с числом шагов', () => {
  expect(maxDrift(explicit, 0.1, 200)).toBeGreaterThan(maxDrift(explicit, 0.1, 100) * 3);
});
`,
  hints: [
    'Энергия — одна строка: `(s.v * s.v + s.x * s.x) / 2`.',
    'В `maxDrift` запомни `e0` один раз до цикла. В цикле: сделать шаг, посчитать отклонение, обновить `worst = Math.max(worst, …)`.',
    'Отклонение берётся по модулю и делится на `e0`: так «выросла на 70%» и «упала на 70%» выглядят одинаково плохо.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем мерить', text: 'На глаз «пружина стала качаться сильнее» видно не сразу. Энергия — число, по которому ошибку интегратора видно на любом шаге. В физическом движке такую проверку пишут первой, когда подозревают «накачку».' },
      { title: 'Энергия пружины', text: 'Кинетическая часть `v²/2`, потенциальная `x²/2`: на старте `(0 + 1) / 2 = 0,5`. Если у пружины жёсткость `k` и масса `m`, формула `(m·v² + k·x²) / 2`; здесь обе равны 1.' },
      { title: 'Максимальное отклонение, а не последнее', text: 'У полунеявного Эйлера энергия колеблется вокруг правильной: в последний шаг может оказаться «как раз правильной». Поэтому берём наибольшее отклонение за всё время.', code: `worst = Math.max(worst, Math.abs(E - e0) / e0);` },
      { title: 'Что видно в результате', text: 'Явный Эйлер, шаг 0,1: дрейф 1,70 за 100 шагов (энергия ×2,7) и ещё сильнее дальше. Полунеявный: около 0,053 — и столько же через 5000 шагов. Одна перестановка двух строк убрала накачку.' },
    ],
    mistakes: [
      'Сравнивать только последнюю энергию: у полунеявного Эйлера она может случайно оказаться почти точной.',
      'Делить на текущую энергию, а не на стартовую: при росте энергии дрейф получится занижен.',
      'Забыть модуль: падение энергии даст отрицательное число, и `Math.max` его проглотит.',
    ],
  },
});

export const dragBug = exercise({
  id: 'game-drag-bug',
  title: 'Трение зависит от частоты кадров',
  kind: 'bug',
  level: 'M',
  env: 'game',
  starter: `
// Сопротивление воздуха: скорость затухает с коэффициентом k (в 1/с). За 1 секунду скорость должна падать
// в e^k раз при ЛЮБОЙ частоте кадров. Игрок на мониторе 144 Гц жалуется: «мой шарик тормозит быстрее, чем у друга на 60».
// Найди ошибку в applyDrag(v, k, dt) → новая скорость через dt секунд.
function applyDrag(v, k, dt) {
  return v * (1 - k * dt);
}
`,
  solution: `
function applyDrag(v, k, dt) {
  return v * Math.exp(-k * dt);
}
`,
  tests: `
function afterOneSecond(v, k, hz) {
  const n = Math.round(hz);
  for (let i = 0; i < n; i++) v = applyDrag(v, k, 1 / hz);
  return v;
}
it('за секунду при k = 2 скорость падает в e² раз — на 60 Гц', () => {
  expect(afterOneSecond(100, 2, 60)).toBeCloseTo(100 * Math.exp(-2), 6);
});
it('...и на 5 Гц, и на 144 Гц: результат тот же', () => {
  expect(afterOneSecond(100, 2, 5)).toBeCloseTo(100 * Math.exp(-2), 6);
  expect(afterOneSecond(100, 2, 144)).toBeCloseTo(100 * Math.exp(-2), 6);
});
it('два шага по 0.25 с = один шаг 0.5 с', () => {
  const twice = applyDrag(applyDrag(80, 3, 0.25), 3, 0.25);
  expect(twice).toBeCloseTo(applyDrag(80, 3, 0.5), 9);
});
it('скорость никогда не меняет знак, даже при огромном dt', () => {
  expect(applyDrag(10, 2, 0.6)).toBeGreaterThan(0);
  expect(applyDrag(10, 2, 5)).toBeGreaterThanOrEqual(0);
  expect(applyDrag(-10, 2, 5)).toBeLessThanOrEqual(0);
});
it('без шага (dt = 0) и без трения (k = 0) скорость не меняется', () => {
  expect(applyDrag(7, 2, 0)).toBe(7);
  expect(applyDrag(7, 0, 0.5)).toBe(7);
});
`,
  demo: `
// Два шарика тормозят одной и той же applyDrag(v, 2, dt): верхний считается шагами 1/60 с, нижний — шагами 1/5 с.
// Если формула верна, они остановятся в одной точке (400 / 2 = 200 px от старта).
const lanes = [
  { y: 80, dt: 1 / 60, acc: 0, x: 20, v: 400, color: '#22c55e', name: '60 шагов/с' },
  { y: 160, dt: 1 / 5, acc: 0, x: 20, v: 400, color: '#38bdf8', name: '5 шагов/с' },
];
let age = 0;
runGame({
  update(dt) {
    age += dt;
    if (age > 4) { age = 0; lanes.forEach((l) => { l.x = 20; l.v = 400; l.acc = 0; }); }
    for (const l of lanes) {
      l.acc += dt;
      while (l.acc >= l.dt - 1e-9) {
        l.acc -= l.dt;
        l.v = applyDrag(l.v, 2, l.dt);
        l.x += l.v * l.dt;
      }
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(220, 40); ctx.lineTo(220, 200); ctx.stroke();
    ctx.font = '13px monospace';
    for (const l of lanes) {
      ctx.fillStyle = l.color;
      ctx.beginPath(); ctx.arc(l.x, l.y, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillText(l.name + ' x = ' + l.x.toFixed(0), 260, l.y + 4);
    }
  },
});
`,
  hints: [
    'Подставь числа: `k = 2`, `dt = 0.5` → множитель `1 - 2·0.5 = 0`. Шарик остановился за один шаг. А при `dt = 0.6`? Множитель отрицательный!',
    'Нужна функция, у которой «два шага по `dt/2` = один шаг по `dt`». Умножение на `Math.exp(-k * dt)` именно такое: `e^a · e^b = e^(a+b)`.',
    '`1 - k·dt` — приближение `e^(−k·dt)` для очень маленького `dt`. На больших шагах оно врёт, поэтому и зависит от частоты.',
  ],
  walkthrough: {
    steps: [
      { title: 'Воспроизведи', text: 'Тест «за секунду» на разных частотах. При `k = 2` и 60 Гц остаётся 0,1308 от скорости, при 5 Гц — 0,0778, а должно быть 0,1353 при любой. Чем реже кадры, тем сильнее ошибка.' },
      { title: 'Почему так', text: 'Формула `v · (1 − k·dt)` — это «потеряем долю `k·dt` скорости». Но потеря за большой шаг считается от скорости В НАЧАЛЕ шага, хотя пока шаг идёт, скорость уже падает. Чем больше шаг, тем больше ошибка накопления, и на `dt ≥ 1/k` множитель обнуляется или меняет знак.' },
      { title: 'Исправление', text: 'Правильный множитель за время `dt` — `e^(−k·dt)`: у него свойство «шаг `a` и шаг `b` = шаг `a+b`». Значит, результат не зависит от того, на сколько кусков разбито время.', code: `return v * Math.exp(-k * dt);` },
      { title: 'Что делать, если нужна «доля за кадр»', text: 'Если дизайнер привык к «× 0,99 за кадр на 60 Гц», пересчитай один раз: `k = −ln(0,99) · 60 ≈ 0,603`. И дальше используй `exp(−k·dt)`.' },
    ],
    mistakes: [
      'Умножать скорость на константу каждый кадр (`v *= 0.99`): результат зависит от частоты, мониторы 144 Гц тормозят шарик сильнее.',
      'Писать `v -= v * k * dt` и считать, что это «то же самое»: при большом `dt` скорость меняет знак.',
      'Заменять `exp` на `Math.pow(1 - k, dt)` и забывать, что `k` теперь «доля за секунду», а не «коэффициент в 1/с».',
    ],
  },
});

export const bounceTask = exercise({
  id: 'game-bounce-step',
  title: '🔧 Мяч: падение, отскок, покой',
  level: 'M',
  env: 'game',
  starter: `
// Ось y направлена ВНИЗ (как на холсте), пол — на высоте floorY, ниже него y больше.
// ball = { y, vy }, opts = { g, e, floorY, restSpeed }.  Верни НОВЫЙ мяч (старый не менять).
// Шаг dt секунд:
//   1. vy += g * dt;   y += vy * dt         (полунеявный Эйлер)
//   2. если y > floorY:  y = floorY;  vy = -vy * e         (поставили на пол, отразили скорость с потерей)
//   3. если после отскока |vy| < restSpeed — мяч лежит: vy = 0
function stepBall(ball, opts, dt) {
  return ball;
}
`,
  solution: `
function stepBall(ball, opts, dt) {
  let vy = ball.vy + opts.g * dt;
  let y = ball.y + vy * dt;
  if (y > opts.floorY) {
    y = opts.floorY;
    vy = -vy * opts.e;
    if (Math.abs(vy) < opts.restSpeed) vy = 0;
  }
  return { y, vy };
}
`,
  tests: `
const base = { g: 10, e: 0.8, floorY: 5, restSpeed: 0 };

it('в воздухе: падение с покоя, 5 шагов по 0.1 с → y = 1.5, vy = 5', () => {
  let b = { y: 0, vy: 0 };
  for (let i = 0; i < 5; i++) b = stepBall(b, { ...base, floorY: 100 }, 0.1);
  expect(b.y).toBeCloseTo(1.5, 9);
  expect(b.vy).toBeCloseTo(5, 9);
});
it('удар о пол: скорость 10 вниз, e = 0.8 → отскок 8 вверх, мяч стоит на полу', () => {
  const b = stepBall({ y: 5, vy: 10 }, { ...base, g: 0 }, 0.1);
  expect(b.y).toBe(5);
  expect(b.vy).toBeCloseTo(-8, 9);
});
it('e = 1 сохраняет скорость, e = 0 гасит её', () => {
  expect(stepBall({ y: 5, vy: 10 }, { ...base, g: 0, e: 1 }, 0.1).vy).toBeCloseTo(-10, 9);
  expect(stepBall({ y: 5, vy: 10 }, { ...base, g: 0, e: 0 }, 0.1).vy).toBeCloseTo(0, 9);
});
it('мяч никогда не оказывается ниже пола', () => {
  let b = { y: 0, vy: 0 };
  for (let i = 0; i < 2000; i++) {
    b = stepBall(b, { g: 600, e: 0.7, floorY: 200, restSpeed: 0 }, 1 / 60);
    expect(b.y).toBeLessThanOrEqual(200);
  }
});
it('порог покоя: скорость отскока меньше порога — мяч лежит', () => {
  const b = stepBall({ y: 5, vy: 1.5 }, { ...base, g: 0, restSpeed: 2 }, 0.1);
  expect(b.vy).toBeCloseTo(0, 9);
  expect(b.y).toBe(5);
});
it('без порога мяч скачет всё мельче, но не засыпает; с порогом — засыпает', () => {
  const run = (restSpeed) => {
    let b = { y: 0, vy: 0 };
    for (let i = 0; i < 3000; i++) b = stepBall(b, { g: 600, e: 0.6, floorY: 200, restSpeed }, 1 / 60);
    return b;
  };
  expect(run(0).vy).not.toBe(0);
  const sleeping = run(30);
  expect(sleeping.vy).toBe(0);
  expect(sleeping.y).toBe(200);
});
it('отскок поднимает мяч примерно на e² от высоты падения', () => {
  let b = { y: 0, vy: 0 };
  const o = { g: 600, e: 0.5, floorY: 200, restSpeed: 0 };
  let bounced = false, top = 200;
  for (let i = 0; i < 4000 && !(bounced && b.vy > 0); i++) {
    b = stepBall(b, o, 1 / 240);
    if (b.vy < 0) bounced = true;
    if (bounced) top = Math.min(top, b.y);
  }
  expect(200 - top).toBeGreaterThan(40);
  expect(200 - top).toBeLessThan(60);
});
it('старый мяч не меняется', () => {
  const ball = { y: 1, vy: 2 };
  stepBall(ball, base, 0.1);
  expect(ball).toEqual({ y: 1, vy: 2 });
});
`,
  demo: `
// Три мяча с упругостью 0.9, 0.6 и 0.3 падают с одной высоты. Ты видишь свою stepBall в работе.
const o = { g: 600, floorY: 230, restSpeed: 25 };
const balls = [0.9, 0.6, 0.3].map((e, i) => ({ e, x: 80 + i * 150, ball: { y: 30, vy: 0 } }));
let age = 0;
runGame({
  update(dt) {
    age += dt;
    if (age > 8) { age = 0; balls.forEach((b) => { b.ball = { y: 30, vy: 0 }; }); }
    balls.forEach((b) => { b.ball = stepBall(b.ball, { ...o, e: b.e }, dt); });
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, o.floorY + 12, width, 6);
    balls.forEach((b) => {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(b.x, b.ball.y, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('e = ' + b.e, b.x, 20);
    });
  },
});
`,
  hints: [
    'Порядок: сначала `vy` (из ускорения), потом `y` (из НОВОЙ `vy`), потом проверка пола.',
    'При ударе `y` ставим РОВНО на пол (не остаётся «внутри пола»), а `vy` меняем на `-vy * e`.',
    'Порог покоя проверяй только после отскока: `Math.abs(vy) < restSpeed` → `vy = 0`. Иначе падающий мяч «замрёт» в воздухе.',
  ],
  walkthrough: {
    steps: [
      { title: 'Свободный полёт', text: 'Это просто полунеявный Эйлер из первой задачи: `vy += g·dt`, затем `y += vy·dt`. Ось y вниз, поэтому `g` положительна.' },
      { title: 'Удар о пол', text: 'За шаг мяч мог «залезть» в пол. Возвращаем на пол и разворачиваем скорость с потерей: `vy = −vy·e`. Упругость `e = 0,8` значит «отскочил со скоростью 80% от подлётной» — на высоту `e² = 64%` от прежней (энергия растёт с квадратом скорости).', code: `if (y > floorY) { y = floorY; vy = -vy * e; }` },
      { title: 'Зачем порог покоя', text: 'Лежащий мяч каждый кадр получает `g·dt` скорости (при `g = 600` и 60 Гц — 10 px/с), пол её отражает, мяч подпрыгивает на доли пикселя — и так вечно (песочница `bounceLab`). Порог говорит: «отскок слабее 25 px/с — это не отскок, мяч лежит».', code: `if (Math.abs(vy) < restSpeed) vy = 0;` },
      { title: 'Что проверяют тесты', text: 'Свободный полёт, удар на числах, `e = 0` и `e = 1`, «не ниже пола» за 2000 шагов, отскок на высоту около `e²·h` и засыпание. Старый объект остаётся нетронутым.' },
    ],
    mistakes: [
      'Не ставить `y = floorY`: мяч остаётся внутри пола и на следующем шаге «отскакивает» снова.',
      'Проверять порог покоя ДО отскока: падающий мяч с малой скоростью зависнет.',
      'Брать скорость до обновления ускорением: получится явный Эйлер и тест полёта (`y = 1,5`) упадёт.',
    ],
  },
});

export const collideTask = exercise({
  id: 'game-collide-impulse',
  title: '🔧 Удар двух шаров: обмен импульсами',
  level: 'S',
  env: 'game',
  starter: `
// Два круглых тела: a = { x, y, vx, vy, mass }, b = то же. mass может быть Infinity (стена: не сдвигается).
// Тела УЖЕ касаются. Верни новые скорости: [{ vx, vy }, { vx, vy }]. Входные объекты не менять.
// План (всё пошагово в уроке):
//   1. нормаль n = (b - a) / |b - a|  (единичный вектор от центра a к центру b); центры совпали — вернуть скорости как есть
//   2. vn = (vb - va) · n             (скорость сближения вдоль нормали; vn < 0 — тела сближаются)
//   3. vn >= 0 — тела уже разлетаются: скорости не менять
//   4. invA = 1 / mass_a, invB = 1 / mass_b (у Infinity будет 0)
//   5. j = -(1 + e) * vn / (invA + invB)    (величина импульса; оба обратные нулю — вернуть как есть)
//   6. va -= j * invA * n;   vb += j * invB * n
function collideBalls(a, b, e) {
  return [{ vx: a.vx, vy: a.vy }, { vx: b.vx, vy: b.vy }];
}
`,
  solution: `
function collideBalls(a, b, e) {
  const same = () => [{ vx: a.vx, vy: a.vy }, { vx: b.vx, vy: b.vy }];
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return same();
  const nx = dx / dist, ny = dy / dist;
  const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (vn >= 0) return same();
  const invA = 1 / a.mass, invB = 1 / b.mass;
  if (invA + invB === 0) return same();
  const j = (-(1 + e) * vn) / (invA + invB);
  return [
    { vx: a.vx - j * invA * nx, vy: a.vy - j * invA * ny },
    { vx: b.vx + j * invB * nx, vy: b.vy + j * invB * ny },
  ];
}
`,
  tests: `
const A = (o) => ({ x: 0, y: 0, vx: 0, vy: 0, mass: 1, ...o });
const B = (o) => ({ x: 10, y: 0, vx: 0, vy: 0, mass: 1, ...o });

it('массы 2 и 1, скорости 3 и -1, e = 1: после удара 1/3 и 13/3', () => {
  const [pa, pb] = collideBalls(A({ vx: 3, mass: 2 }), B({ vx: -1 }), 1);
  expect(pa.vx).toBeCloseTo(1 / 3, 9);
  expect(pb.vx).toBeCloseTo(13 / 3, 9);
});
it('те же шары, e = 0: слиплись, обе скорости 5/3', () => {
  const [pa, pb] = collideBalls(A({ vx: 3, mass: 2 }), B({ vx: -1 }), 0);
  expect(pa.vx).toBeCloseTo(5 / 3, 9);
  expect(pb.vx).toBeCloseTo(5 / 3, 9);
});
it('импульс сохраняется (масса × скорость, сумма по обоим телам)', () => {
  const [pa, pb] = collideBalls(A({ vx: 3, mass: 2 }), B({ vx: -1 }), 0.7);
  expect(2 * pa.vx + 1 * pb.vx).toBeCloseTo(2 * 3 + 1 * -1, 9);
});
it('равные массы, e = 1, лоб в лоб: шары обмениваются скоростями', () => {
  const [pa, pb] = collideBalls(A({ vx: 5 }), B({ vx: 0 }), 1);
  expect(pa.vx).toBeCloseTo(0, 9);
  expect(pb.vx).toBeCloseTo(5, 9);
});
it('скользящий удар: касательная составляющая не меняется', () => {
  const [pa, pb] = collideBalls(A({ vx: 3, vy: 4 }), { x: 0, y: 10, vx: 0, vy: 0, mass: 1 }, 1);
  expect(pa.vx).toBeCloseTo(3, 9);
  expect(pa.vy).toBeCloseTo(0, 9);
  expect(pb.vy).toBeCloseTo(4, 9);
});
it('косой удар по диагонали: импульс сохраняется по обеим осям', () => {
  const a = A({ vx: 4, vy: 2, mass: 3 });
  const b = { x: 6, y: 8, vx: -1, vy: -2, mass: 1 };
  const [pa, pb] = collideBalls(a, b, 0.5);
  expect(3 * pa.vx + 1 * pb.vx).toBeCloseTo(3 * 4 + 1 * -1, 9);
  expect(3 * pa.vy + 1 * pb.vy).toBeCloseTo(3 * 2 + 1 * -2, 9);
});
it('вертикальный удар разных масс: b снизу (масса 2) летит вверх, a (масса 1) вниз — импульс по y сохраняется', () => {
  const a = { x: 0, y: 10, vx: 0, vy: -4, mass: 1 };
  const b = { x: 0, y: 0, vx: 0, vy: 2, mass: 2 };
  const [pa, pb] = collideBalls(a, b, 1);
  expect(pa.vy).toBeCloseTo(4, 9);
  expect(pb.vy).toBeCloseTo(-2, 9);
});
it('шары разлетаются — скорости не меняются', () => {
  const [pa, pb] = collideBalls(A({ vx: -2 }), B({ vx: 3 }), 1);
  expect(pa).toEqual({ vx: -2, vy: 0 });
  expect(pb).toEqual({ vx: 3, vy: 0 });
});
it('стена (масса Infinity) не двигается, шар отскакивает с коэффициентом e', () => {
  const ball = { x: 10, y: 0, vx: -5, vy: 0, mass: 2 };
  const wall = { x: 0, y: 0, vx: 0, vy: 0, mass: Infinity };
  const [pb, pw] = collideBalls(ball, wall, 0.6);
  expect(pb.vx).toBeCloseTo(3, 9);
  expect(pw.vx).toBeCloseTo(0, 9);
  expect(Number.isNaN(pw.vx)).toBe(false);
});
it('две стены или совпавшие центры: ничего не ломается', () => {
  const w = (o) => ({ x: 0, y: 0, vx: 1, vy: 0, mass: Infinity, ...o });
  expect(collideBalls(w({}), w({ x: 5, vx: -1 }), 1)[0].vx).toBe(1);
  const [pa, pb] = collideBalls(A({ vx: 2 }), A({ vx: -2 }), 1);
  expect(pa.vx).toBe(2);
  expect(pb.vx).toBe(-2);
});
it('входные объекты не меняются', () => {
  const a = A({ vx: 3, mass: 2 }), b = B({ vx: -1 });
  collideBalls(a, b, 1);
  expect(a.vx).toBe(3);
  expect(b.vx).toBe(-1);
});
`,
  demo: `
// Бильярд на твоей collideBalls: щёлкни по холсту — белый шар полетит к курсору.
const balls = [];
const mk = (x, y, r, color) => ({ x, y, vx: 0, vy: 0, r, mass: r * r, color });
balls.push(mk(100, 135, 12, '#f8fafc'));
[[300, 135], [322, 122], [322, 148], [344, 109], [344, 135], [344, 161]].forEach(([x, y], i) =>
  balls.push(mk(x, y, 12, ['#ef4444', '#eab308', '#22c55e', '#38bdf8', '#a855f7', '#f97316'][i])));
addEventListener('mousedown', (m) => {
  const w = balls[0];
  const d = Math.hypot(m.x - w.x, m.y - w.y) || 1;
  w.vx = ((m.x - w.x) / d) * 420;
  w.vy = ((m.y - w.y) / d) * 420;
});
runGame({
  update(dt) {
    for (const b of balls) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.vx *= Math.exp(-0.6 * dt); b.vy *= Math.exp(-0.6 * dt);
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); }
      if (b.x > width - b.r) { b.x = width - b.r; b.vx = -Math.abs(b.vx); }
      if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); }
      if (b.y > height - b.r) { b.y = height - b.r; b.vy = -Math.abs(b.vy); }
    }
    for (let i = 0; i < balls.length; i++) {
      for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j];
        const d = Math.hypot(b.x - a.x, b.y - a.y);
        if (d === 0 || d >= a.r + b.r) continue;
        const nx = (b.x - a.x) / d, ny = (b.y - a.y) / d, push = (a.r + b.r - d) / 2;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        const [pa, pb] = collideBalls(a, b, 0.9);
        a.vx = pa.vx; a.vy = pa.vy; b.vx = pb.vx; b.vy = pb.vy;
      }
    }
  },
  draw() {
    ctx.fillStyle = '#0f3d2e';
    ctx.fillRect(0, 0, width, height);
    for (const b of balls) {
      ctx.fillStyle = b.color;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
    }
  },
});
`,
  hints: [
    'Шаги 1–3 — подготовка: нормаль, скорость сближения, ранний выход. Реальная физика начинается с `invA`, `invB` и `j`.',
    'Проверка на числах из урока: массы 2 и 1, скорости 3 и −1, `e = 1`: `vn = −4`, `j = 8 / 1,5 = 5,333`, скорости `3 − 5,333/2 = 0,333` и `−1 + 5,333 = 4,333`.',
    '`1 / Infinity === 0` — стена получается сама, отдельного `if` для неё не нужно. Особый случай один: сумма обратных масс равна нулю.',
  ],
  walkthrough: {
    steps: [
      { title: 'Нормаль и скорость сближения', text: 'Удар передаёт импульс только вдоль линии, соединяющей центры (трения нет). Нормаль — единичный вектор от `a` к `b`. Скорость сближения `vn = (vb − va)·n`: минус — тела летят навстречу, плюс — уже разлетаются.', code: `const n = (b - a) / dist;\nconst vn = (vb - va) · n;` },
      { title: 'Откуда формула импульса', text: 'Хотим, чтобы после удара скорость сближения стала `−e·vn` (отскочили с потерей). Импульс `j` меняет скорости на `j/mA` и `j/mB`, значит `vn` меняется на `j·(1/mA + 1/mB)`. Приравниваем `vn + j·(invA + invB) = −e·vn` и получаем `j = −(1 + e)·vn / (invA + invB)`.', code: `const j = -(1 + e) * vn / (invA + invB);` },
      { title: 'Раздать импульс', text: '`a` получает `−j·invA·n`, `b` получает `+j·invB·n`. Тяжёлый (маленький `inv`) меняется мало, лёгкий — сильно. Стена: `inv = 0`, не меняется вообще.', code: `va -= j * invA * n;\nvb += j * invB * n;` },
      { title: 'Проверить на числах', text: 'Массы 2 и 1, скорости 3 и −1, `e = 1`: `vn = −4`, `j = 8 / (0,5 + 1) = 5,333`. `va = 3 − 2,667 = 0,333`, `vb = −1 + 5,333 = 4,333`. Импульс до: 2·3 + 1·(−1) = 5; после: 0,667 + 4,333 = 5. Сохранился.' },
    ],
    mistakes: [
      'Не проверять `vn >= 0`: уже разлетающиеся шары получат лишний импульс и «прилипнут».',
      'Забыть нормировать нормаль: все скорости получаются завышенными в `dist` раз.',
      'Делать `if (mass === Infinity)` для стены вместо `1 / mass`: код разрастается, а `invA = 0` решает всё сам.',
      'Применять формулу к скорости, а не к вектору вдоль нормали: касательная составляющая обязана остаться как была.',
    ],
  },
});

export const separateTask = exercise({
  id: 'game-separate-circles',
  title: 'Разведи круги, пока стопка не дрожит',
  level: 'M',
  env: 'game',
  starter: `
// Два круга пересеклись: a = { x, y, r, mass }, b = то же (mass может быть Infinity). Верни НОВЫЕ положения [{x, y}, {x, y}]:
// круги разводятся вдоль линии центров, каждый на долю, пропорциональную 1 / mass (лёгкий едет больше, стена — 0).
// Две поправки, без которых стопка дрожит:
//   slop    — «терпимое» перекрытие: depth = max(overlap - slop, 0)  (мелкое перекрытие не трогаем)
//   percent — доля, которую исправляем за один кадр: depth *= percent  (0.8 — не сразу, а плавно)
// overlap = a.r + b.r - dist. Нет перекрытия или совпали центры — вернуть положения как есть.
function separate(a, b, opts) {
  return [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
}
`,
  solution: `
function separate(a, b, opts) {
  const same = () => [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist === 0) return same();
  const overlap = a.r + b.r - dist;
  const depth = Math.max(overlap - opts.slop, 0) * opts.percent;
  if (depth <= 0) return same();
  const invA = 1 / a.mass, invB = 1 / b.mass;
  if (invA + invB === 0) return same();
  const nx = dx / dist, ny = dy / dist;
  const move = depth / (invA + invB);
  return [
    { x: a.x - nx * move * invA, y: a.y - ny * move * invA },
    { x: b.x + nx * move * invB, y: b.y + ny * move * invB },
  ];
}
`,
  tests: `
const C = (o) => ({ x: 0, y: 0, r: 10, mass: 1, ...o });
const full = { slop: 0, percent: 1 };

it('радиусы 10 и 10, центры в 15: перекрытие 5, равные массы — каждый уезжает на 2.5', () => {
  const [pa, pb] = separate(C({}), C({ x: 15 }), full);
  expect(pa.x).toBeCloseTo(-2.5, 9);
  expect(pb.x).toBeCloseTo(17.5, 9);
});
it('после разведения круги ровно касаются', () => {
  const [pa, pb] = separate(C({}), C({ x: 15 }), full);
  expect(pb.x - pa.x).toBeCloseTo(20, 9);
});
it('лёгкий уезжает больше: массы 1 и 3 → доли 3/4 и 1/4 от 5', () => {
  const [pa, pb] = separate(C({ mass: 1 }), C({ x: 15, mass: 3 }), full);
  expect(pa.x).toBeCloseTo(-3.75, 9);
  expect(pb.x).toBeCloseTo(16.25, 9);
});
it('стена (Infinity) стоит на месте, круг уезжает на всё перекрытие', () => {
  const [pa, pb] = separate(C({}), C({ x: 15, mass: Infinity }), full);
  expect(pa.x).toBeCloseTo(-5, 9);
  expect(pb.x).toBe(15);
});
it('slop 0.01 и percent 0.8: двигаем на (5 - 0.01) * 0.8 = 3.992, каждый на 1.996', () => {
  const [pa, pb] = separate(C({}), C({ x: 15 }), { slop: 0.01, percent: 0.8 });
  expect(pa.x).toBeCloseTo(-1.996, 9);
  expect(pb.x).toBeCloseTo(16.996, 9);
});
it('перекрытие меньше slop — круги не двигаются', () => {
  const [pa, pb] = separate(C({}), C({ x: 19.995 }), { slop: 0.01, percent: 0.8 });
  expect(pa.x).toBe(0);
  expect(pb.x).toBe(19.995);
});
it('по диагонали: направление берётся от центра a к центру b', () => {
  const [pa, pb] = separate(C({}), { x: 12, y: 9, r: 10, mass: 1 }, full);
  expect(pa.x).toBeCloseTo(-2.5 * 0.8, 9);
  expect(pa.y).toBeCloseTo(-2.5 * 0.6, 9);
  expect(pb.x).toBeCloseTo(12 + 2.5 * 0.8, 9);
});
it('вертикально: b выше a (по оси y вниз — меньше y), массы 1 и 3', () => {
  const [pa, pb] = separate(C({ y: 15, mass: 1 }), C({ y: 0, mass: 3 }), full);
  expect(pa.y).toBeCloseTo(15 + 3.75, 9);
  expect(pb.y).toBeCloseTo(-1.25, 9);
  expect(pa.x).toBe(0);
  expect(pb.x).toBe(0);
});
it('нет перекрытия и совпавшие центры — без изменений и без NaN', () => {
  const [pa, pb] = separate(C({}), C({ x: 30 }), full);
  expect(pa.x).toBe(0);
  expect(pb.x).toBe(30);
  const [qa] = separate(C({}), C({}), full);
  expect(Number.isNaN(qa.x)).toBe(false);
});
`,
  hints: [
    'Вектор сдвига: `n · depth / (invA + invB)`. Круг `a` едет назад на `· invA`, круг `b` вперёд на `· invB`.',
    'Проверь на числах: перекрытие 5, равные массы, `slop = 0`, `percent = 1` — каждый уезжает на 2,5.',
    'Для стены `invB = 0`: она не двигается, а `a` получает `depth / invA · invA = depth` — всё перекрытие целиком.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем разводить', text: 'Скорости после удара поправлены, но круги всё ещё пересекаются: за кадр они успели вдвинуться друг в друга. Если не раздвинуть, на следующем кадре они снова «столкнутся» и импульс применится повторно — шары слипнутся или стопка начнёт трястись.' },
      { title: 'Кому сколько', text: 'Разводим по обратным массам: тяжёлому достаётся меньше. Если масса бесконечна, `inv = 0` — стена не двигается вообще. Весь сдвиг равен `depth`, а между телами делится как `invA : invB`.', code: `const move = depth / (invA + invB);\na -= n * move * invA;  b += n * move * invB;` },
      { title: 'Зачем slop и percent', text: 'Если выталкивать идеально ровно, круги окажутся ровно в касании. На следующем кадре из-за погрешности они то касаются, то нет — картинка дрожит. `slop` оставляет микроскопическое перекрытие, `percent` растягивает исправление на несколько кадров. Типичные значения: `slop = 0,01`, `percent = 0,2…0,8`.' },
      { title: 'Проверка', text: 'Равные массы, перекрытие 5: `slop = 0`, `percent = 1` → по 2,5. С `slop = 0,01`, `percent = 0,8`: `(5 − 0,01) · 0,8 = 3,992`, по 1,996.' },
    ],
    mistakes: [
      'Двигать только один круг: стена начнёт «ездить» или тяжёлый шар раскидает лёгкие.',
      'Не защититься от `dist === 0`: деление на ноль даёт `NaN`, и круг исчезает с холста.',
      'Исправлять всё перекрытие сразу (`percent = 1`, `slop = 0`) в стопке тел: они дёргаются, потому что каждый кадр передвигает всех на доли пикселя.',
    ],
  },
});

// ---------- Квизы и предсказание ----------

export const eulerPredict = predict({
  id: 'game-euler-predict',
  level: 'M',
  code: `
// Падение с g = 10, шаг dt = 0.5 с, 4 шага. Точный путь за 2 с: 0.5 * 10 * 2 * 2.
let a = { y: 0, v: 0 };
let b = { y: 0, v: 0 };
for (let i = 0; i < 4; i++) {
  a = { y: a.y + a.v * 0.5, v: a.v + 10 * 0.5 };
  const v = b.v + 10 * 0.5;
  b = { y: b.y + v * 0.5, v };
}
console.log(a.y);
console.log(b.y);
console.log(0.5 * 10 * 2 * 2);
`,
  expected: ['15', '25', '20'],
});

export const eulerQuiz = quiz({
  id: 'game-euler-quiz',
  level: 'M',
  question: 'Какой интегратор брать по умолчанию для скорости и положения тела в игре?',
  options: [
    { text: 'Полунеявный Эйлер: сначала скорость, потом положение по новой скорости', correct: true, explain: 'Почти бесплатно (те же операции, что у явного), но энергия колебаний не растёт, а гуляет около правильной. Именно его используют большинство игровых движков.' },
    { text: 'Явный Эйлер: удобно, обе формулы читают старые значения', explain: 'Для пружин и орбит он накачивает энергию: в таблице урока 0,5 → 0,625 → 0,781 за три шага. Через минуту пружина разлетается.' },
    { text: 'Любой, главное — маленький dt', explain: 'Малый шаг уменьшает ошибку, но у явного Эйлера она всё равно копится; а ещё маленький шаг — это больше update за кадр.' },
    { text: 'Верле всегда — он точнее', explain: 'Точнее, но сложнее, когда ускорение зависит от скорости (трение), и не нужен там, где хватает полунеявного. Верле берут для тканей, верёвок и точных траекторий.' },
  ],
});

export const dragQuiz = quiz({
  id: 'game-drag-quiz',
  level: 'M',
  question: 'В коде `v *= 0.99` каждый кадр. Игрок включил монитор 144 Гц вместо 60. Что изменится?',
  options: [
    { text: 'Тело будет тормозить в 2,4 раза быстрее по времени (144 умножения в секунду вместо 60)', correct: true, explain: 'За секунду множитель 0,99^144 ≈ 0,235, а 0,99^60 ≈ 0,547. Формула привязана к числу кадров, а не к секундам.' },
    { text: 'Ничего: 0,99 — одно и то же число', explain: 'Число то же, но применяется оно в 2,4 раза чаще. Нужна зависимость от dt.' },
    { text: 'Тело будет тормозить медленнее: кадры короче', explain: 'Кадры короче, но множитель каждого кадра не уменьшается, а умножений за секунду больше.' },
    { text: 'Тело остановится сразу', explain: '0,99 — слабое затухание, с ним тело замедляется постепенно, а не останавливается.' },
  ],
});

export const restQuiz = quiz({
  id: 'game-rest-quiz',
  level: 'M',
  question: 'Мяч лежит на полу, `restitution = 0.8`, порога покоя нет. Что видим?',
  options: [
    { text: 'Мяч микроскопически дрожит: гравитация каждый кадр прибавляет скорость, пол её отражает, и так без конца', correct: true, explain: 'Каждый кадр vy += g·dt (при g = 600 и 60 Гц это 10 px/с), удар отражает её на 80%, мяч чуть подскакивает, падает — и так по кругу. Порог покоя и «сон» тел как раз про это.' },
    { text: 'Мяч спокойно лежит: скорость после отскока меньше с каждым ударом', explain: 'Скорость после отскока уменьшается, но гравитация следующим кадром снова даёт ей ту же прибавку — до нуля она не доходит.' },
    { text: 'Мяч проваливается сквозь пол', explain: 'Нет: мы каждый раз ставим его на пол. Проблема не в проваливании, а в бесконечной микро-тряске.' },
  ],
});
