import { exercise, playground, predict, quiz } from '../../src/data/types';

// ---------- Песочницы ----------

export const rafHello = playground({
  id: 'game-raf-hello',
  title: 'Первый цикл: requestAnimationFrame и 3 пикселя за кадр',
  env: 'game',
  code: `
// Шарик едет на 3 пикселя за кадр. Попробуй под холстом «экран: 15 к/с» — и шарик поедет вчетверо медленнее.
let x = 0;
let frames = 0;

function frame(t) {
  // 1. Обновить мир
  x += 3;
  if (x > width + 20) x = -20;

  // 2. Нарисовать мир: стереть прошлый кадр и нарисовать заново
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.arc(x, height / 2, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '14px sans-serif';
  ctx.fillText('t = ' + (t / 1000).toFixed(2) + ' с, кадр ' + frames, 12, 24);

  if (frames < 5) console.log('кадр', frames, 't =', t.toFixed(1));
  frames++;

  // 3. Попросить следующий кадр
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
`,
});

export const dtCompare = playground({
  id: 'game-dt-compare',
  title: 'Пиксели за кадр против пикселей в секунду',
  env: 'game',
  fps: 15,
  code: `
// Верхний шарик: 4 px за кадр. Нижний: 240 px/с × dt.
// При 60 к/с они едут вместе. Переключи «экран» (сейчас 15 к/с) — верхний отстаёт.
const perFrame = { x: 0 };
const perSecond = { x: 0 };
let last = null;

function frame(t) {
  const dt = last === null ? 0 : (t - last) / 1000; // секунды с прошлого кадра
  last = t;

  perFrame.x += 4;           // зависит от частоты кадров
  perSecond.x += 240 * dt;   // не зависит
  if (perFrame.x > width) perFrame.x -= width;
  if (perSecond.x > width) perSecond.x -= width;

  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#334155';
  for (let s = 0; s <= 2; s++) {        // отметки: где шарик должен быть через 0, 1, 2 с
    ctx.beginPath();
    ctx.moveTo(s * 240, 40);
    ctx.lineTo(s * 240, height - 20);
    ctx.stroke();
  }
  ctx.fillStyle = '#f97316';
  ctx.beginPath(); ctx.arc(perFrame.x, 90, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(perSecond.x, 190, 14, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px sans-serif';
  ctx.fillText('4 px за кадр', 8, 66);
  ctx.fillText('240 px/с × dt', 8, 166);
  ctx.fillText('dt = ' + (dt * 1000).toFixed(1) + ' мс', width - 110, 24);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const jumpVariable = playground({
  id: 'game-jump-variable',
  title: 'Прыжок с переменным dt: высота зависит от частоты экрана',
  env: 'game',
  code: `
// Прыжок: скорость вверх 420 px/с, гравитация 900 px/с². Точная высота: v² / 2g = 98 px.
// Каждый кадр — явный метод Эйлера с настоящим dt. Пробел — прыгнуть (щёлкни по холсту).
// Сравни высоту при «экран: как монитор» и «5 к/с».
const G = 900, JUMP = 420, FLOOR = 230;
let y = FLOOR, vy = 0, onGround = true, peak = 0, trail = [];
let last = null;

addEventListener('keydown', (e) => {
  if (e.code === 'Space' && onGround) {
    vy = -JUMP; onGround = false; peak = 0; trail = [];
  }
});

function frame(t) {
  const dt = last === null ? 0 : Math.min((t - last) / 1000, 0.25);
  last = t;
  if (!onGround) {
    y += vy * dt;      // сначала позиция старой скоростью…
    vy += G * dt;      // …потом скорость (явный Эйлер)
    peak = Math.max(peak, FLOOR - y);
    trail.push([trail.length * 6 + 140, y]);
    if (y >= FLOOR) { y = FLOOR; vy = 0; onGround = true; }
  }
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#334155';
  ctx.beginPath(); ctx.moveTo(0, FLOOR + 16); ctx.lineTo(width, FLOOR + 16); ctx.stroke();
  ctx.strokeStyle = '#22c55e';
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(0, FLOOR - 98); ctx.lineTo(width, FLOOR - 98); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#64748b';
  for (const [tx, ty] of trail) ctx.fillRect(tx - 2, ty - 2, 4, 4);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(100, y - 16, 32, 32);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px sans-serif';
  ctx.fillText('пунктир — точная высота 98 px', 12, 22);
  ctx.fillText('высота прыжка: ' + peak.toFixed(1) + ' px, dt = ' + (dt * 1000).toFixed(1) + ' мс', 12, 42);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const fixedStepDemo = playground({
  id: 'game-fixed-step-demo',
  title: 'Фиксированный шаг 10 Гц: без интерполяции и с ней',
  env: 'game',
  code: `
// Шаг симуляции нарочно крупный — 1/10 с, чтобы было видно. Оба квадрата движутся одинаково (update общий),
// но верхний рисуется в последнем посчитанном положении, а нижний — между прошлым и текущим (alpha).
const STEP = 1 / 10;
let prev = { x: 40 }, curr = { x: 40 }, dir = 1;

runGame({
  step: STEP,
  update(dt) {
    prev = { ...curr };
    curr.x += 200 * dir * dt;
    if (curr.x > width - 40) { curr.x = width - 40; dir = -1; }
    if (curr.x < 40) { curr.x = 40; dir = 1; }
  },
  draw(alpha) {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(curr.x - 16, 60, 32, 32);
    const x = prev.x + (curr.x - prev.x) * alpha;
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(x - 16, 170, 32, 32);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('без интерполяции: рывками по 20 px, 10 раз в секунду', 12, 40);
    ctx.fillText('с интерполяцией: alpha = ' + alpha.toFixed(2), 12, 150);
  },
});
`,
});

// ---------- Задачи ----------

export const deltaTask = exercise({
  id: 'game-frame-delta',
  title: 'dt: секунды с прошлого кадра',
  level: 'J',
  starter: `
/**
 * createDelta(maxFrame = 0.25) возвращает функцию delta(t).
 * t — время кадра в миллисекундах (аргумент колбэка requestAnimationFrame).
 * delta(t) возвращает, сколько СЕКУНД прошло с прошлого вызова:
 *  - первый вызов — 0 (прошлого кадра нет);
 *  - больше maxFrame — ровно maxFrame (вкладка спала, отладчик стоял на паузе).
 */
function createDelta(maxFrame = 0.25) {
  return function delta(t) {
    return t / 1000;
  };
}
`,
  solution: `
function createDelta(maxFrame = 0.25) {
  let last = null;
  return function delta(t) {
    const dt = last === null ? 0 : (t - last) / 1000;
    last = t;
    return Math.min(dt, maxFrame);
  };
}
`,
  tests: `
it('первый вызов — 0', () => {
  expect(createDelta()(1234)).toBe(0);
});
it('60 к/с — около 0.01667 с', () => {
  const d = createDelta();
  d(1000);
  expect(d(1000 + 1000 / 60)).toBeCloseTo(1 / 60, 6);
});
it('кадры разной длины считаются от прошлого вызова', () => {
  const d = createDelta();
  expect([0, 16, 50, 58].map(d).map((x) => Math.round(x * 1000))).toEqual([0, 16, 34, 8]);
});
it('длинный кадр обрезается до maxFrame', () => {
  const d = createDelta(0.1);
  d(0);
  expect(d(5000)).toBe(0.1);
  expect(d(5016)).toBeCloseTo(0.016, 6);
});
it('у каждой функции своя память', () => {
  const a = createDelta(), b = createDelta();
  a(0); a(100);
  expect(b(500)).toBe(0);
});
`,
  hints: [
    'Нужна переменная `last` в замыкании: снаружи `delta`, но внутри `createDelta`.',
    'Сначала посчитать `(t - last) / 1000`, потом запомнить `last = t`, в конце — `Math.min(dt, maxFrame)`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Память между кадрами', text: 'Чтобы узнать, сколько прошло, нужно помнить время прошлого кадра. Хранить его в замыкании `createDelta` — у каждого цикла своя память, глобальной переменной нет.', code: `let last = null;` },
      { title: 'Первый кадр', text: 'У первого кадра прошлого нет. Если взять `t` целиком, первый dt будет «время с открытия страницы» — несколько секунд, и мир прыгнет. Поэтому `null` → 0.', code: `const dt = last === null ? 0 : (t - last) / 1000;` },
      { title: 'Миллисекунды → секунды', text: 'rAF даёт миллисекунды, а скорости в игре удобно задавать в единицах в секунду (px/с). Делим на 1000 один раз — здесь.' },
      { title: 'Обрезать длинный кадр', text: 'Вкладка в фоне, отладчик, сборка мусора — и dt становится 5 секунд. Обрезка `Math.min(dt, maxFrame)` превращает это в «игра на мгновение замедлилась», а не «враги телепортировались сквозь стены».', code: `last = t;\nreturn Math.min(dt, maxFrame);` },
    ],
    mistakes: [
      'Запомнить `last = t` до вычисления — dt всегда 0.',
      'Вернуть миллисекунды: скорость 240 «px/с» станет 240 000.',
      'Хранить `last` снаружи `createDelta` — два цикла будут мешать друг другу.',
    ],
  },
});

export const perFrameBug = exercise({
  id: 'game-per-frame-bug',
  title: 'Шарик медленнее на слабом ноутбуке',
  kind: 'bug',
  level: 'J',
  env: 'game',
  fps: 15,
  starter: `
// Шарик должен проходить 240 пикселей в секунду вправо при ЛЮБОЙ частоте кадров.
// dt — секунды с прошлого кадра. На мониторе 60 Гц всё верно, на 144 Гц шарик летит,
// а когда браузер выдаёт 15 кадров в секунду — ползёт.
function moveBall(ball, dt) {
  ball.x += 4; // 4 пикселя за кадр × 60 кадров = 240 px/с
  if (ball.x > 480) ball.x -= 480;
}
`,
  solution: `
function moveBall(ball, dt) {
  ball.x += 240 * dt; // пиксели в секунду × секунды = пиксели
  if (ball.x > 480) ball.x -= 480;
}
`,
  demo: `
const ball = { x: 0 };
let last = null;
function frame(t) {
  const dt = last === null ? 0 : (t - last) / 1000;
  last = t;
  moveBall(ball, dt);
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#f97316';
  ctx.beginPath(); ctx.arc(ball.x, height / 2, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '14px sans-serif';
  ctx.fillText('t = ' + (t / 1000).toFixed(1) + ' с, x = ' + ball.x.toFixed(0), 12, 24);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `
const run = (fps, seconds) => {
  const ball = { x: 0 };
  for (let i = 0; i < fps * seconds; i++) moveBall(ball, 1 / fps);
  return ball.x;
};
it('60 к/с: за секунду 240 px', () => {
  expect(run(60, 1)).toBeCloseTo(240, 6);
});
it('15 к/с: за секунду тоже 240 px', () => {
  expect(run(15, 1)).toBeCloseTo(240, 6);
});
it('144 к/с: за секунду тоже 240 px', () => {
  expect(run(144, 1)).toBeCloseTo(240, 6);
});
it('за 3 секунды шарик проходит 720 px и переносится к левому краю', () => {
  expect(run(30, 3)).toBeCloseTo(240, 6);
});
`,
  hints: ['Скорость — в пикселях в секунду, dt — в секундах. Их произведение — пиксели за этот кадр.'],
  walkthrough: {
    steps: [
      { title: 'Где ошибка', text: '`+= 4` — «4 пикселя за кадр». За секунду шарик проходит 4 × (число кадров): 240 при 60 к/с, 576 при 144, 60 при 15. Скорость игры привязана к частоте экрана.' },
      { title: 'Единицы измерения', text: 'Скорость задаём в px/с. Кадр длился dt секунд — значит, шарик сдвинулся на скорость × dt. Секунды сокращаются, остаются пиксели.', code: `ball.x += 240 * dt;` },
      { title: 'Проверка на числах', text: '60 кадров × 240 × (1/60) = 240. 15 кадров × 240 × (1/15) = 240. Частота больше не влияет на путь за секунду.' },
    ],
    mistakes: ['Умножить на dt в миллисекундах: 240 × 16,7 = 4000 px за кадр.', 'Делить на dt вместо умножения.'],
  },
});

export const fixedLoopTask = exercise({
  id: 'game-fixed-loop',
  title: '🔧 Свой цикл с фиксированным шагом',
  level: 'M',
  env: 'game',
  fps: 15,
  starter: `
/**
 * createFixedLoop({ step, maxFrame, update, render }) → tick(t)
 * tick(t) вызывают из requestAnimationFrame, t — миллисекунды.
 *  1) первый вызов только запоминает t (кадр длиной 0);
 *  2) dt кадра в секундах обрезать до maxFrame;
 *  3) dt добавить в аккумулятор; пока в нём есть целый шаг — update(step) и вычесть шаг
 *     (сравнивать с допуском: acc >= step - 1e-9, иначе 1/60 теряется из-за округления);
 *  4) в конце render(alpha), alpha = acc / step — сколько шага уже накопилось.
 */
function createFixedLoop({ step = 1 / 60, maxFrame = 0.25, update, render }) {
  return function tick(t) {
    const dt = t / 1000;
    update(dt);
    render(1);
  };
}
`,
  solution: `
function createFixedLoop({ step = 1 / 60, maxFrame = 0.25, update, render }) {
  let last = null;
  let acc = 0;
  return function tick(t) {
    let dt = last === null ? 0 : (t - last) / 1000;
    last = t;
    if (dt > maxFrame) dt = maxFrame;
    acc += dt;
    while (acc >= step - 1e-9) {
      update(step);
      acc -= step;
    }
    render(Math.max(0, acc) / step);
  };
}
`,
  demo: `
// Мяч под гравитацией, update — 30 раз в секунду. Экран 15 к/с: по 2 update на кадр.
const ball = { x: 60, y: 60, vx: 140, vy: 0 };
let updates = 0;
const tick = createFixedLoop({
  step: 1 / 30,
  update(dt) {
    updates++;
    ball.vy += 900 * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.y > height - 20) { ball.y = height - 20; ball.vy = -ball.vy * 0.9; }
    if (ball.x > width - 20 || ball.x < 20) { ball.vx = -ball.vx; ball.x = Math.max(20, Math.min(width - 20, ball.x)); }
  },
  render(alpha) {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('update: ' + updates + ', alpha = ' + alpha.toFixed(2), 12, 22);
  },
});
function frame(t) { tick(t); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
`,
  tests: `
function setup(opts = {}) {
  const log = { updates: [], alphas: [], perFrame: [] };
  const tick = createFixedLoop({
    step: 1 / 60,
    ...opts,
    update: (dt) => log.updates.push(dt),
    render: (a) => { log.alphas.push(a); log.perFrame.push(log.updates.length); },
  });
  const frames = (times) => times.forEach(tick);
  const counts = () => log.perFrame.map((v, i) => v - (log.perFrame[i - 1] ?? 0));
  return { log, frames, counts };
}
it('первый кадр: update нет, render(0)', () => {
  const { log, frames } = setup();
  frames([500]);
  expect(log.updates).toEqual([]);
  expect(log.alphas).toEqual([0]);
});
it('60 к/с: ровно по одному update на кадр, 60 за секунду (допуск округления)', () => {
  const { log, frames, counts } = setup();
  frames(Array.from({ length: 61 }, (_, k) => (1000 / 60) * k));
  expect(log.updates.length).toBe(60);
  expect(counts().slice(1).every((n) => n === 1)).toBe(true);
});
it('update всегда получает step, а не dt кадра', () => {
  const { log, frames } = setup();
  frames([0, 40, 75]);
  expect(log.updates.every((dt) => dt === 1 / 60)).toBe(true);
});
it('30 к/с — по 2 update на кадр', () => {
  const { frames, counts } = setup();
  frames([0, 1000 / 30, 2000 / 30, 3000 / 30]);
  expect(counts()).toEqual([0, 2, 2, 2]);
});
it('144 к/с — update примерно в каждом втором-третьем кадре, alpha копится', () => {
  const { log, frames, counts } = setup();
  frames([0, 1, 2, 3, 4, 5].map((k) => (1000 / 144) * k));
  expect(counts()).toEqual([0, 0, 0, 1, 0, 1]);
  expect(log.alphas[3]).toBeCloseTo(0.25, 6);
  expect(log.alphas.every((a) => a >= 0 && a < 1)).toBe(true);
});
it('рывок в 2 с обрезан до maxFrame = 0.25 → 15 update', () => {
  const { frames, counts } = setup();
  frames([0, 2000]);
  expect(counts()).toEqual([0, 15]);
});
it('свой step и maxFrame', () => {
  const { log, frames } = setup({ step: 0.1, maxFrame: 0.5 });
  frames([0, 250, 3000]);
  expect(log.updates.length).toBe(7);
  expect(log.alphas[1]).toBeCloseTo(0.5, 6);
});
`,
  hints: [
    'Две переменные в замыкании: `last` (время прошлого кадра) и `acc` (накопленное, но ещё не просимулированное время).',
    'Шаги: dt → обрезать → `acc += dt` → `while (acc >= step - 1e-9) { update(step); acc -= step; }` → `render(acc / step)`.',
    'В `update` всегда передаётся `step`, а не `dt` кадра — в этом весь смысл фиксированного шага.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что храним', text: '`last` — время прошлого кадра, чтобы посчитать dt. `acc` — «долг» симуляции: реальное время, которое уже прошло, но ещё не превращено в шаги update.', code: `let last = null;\nlet acc = 0;` },
      { title: 'dt и обрезка', text: 'Как в задаче `createDelta`: первый кадр — 0, потом разница в секундах, обрезанная до `maxFrame`. Без обрезки после сна вкладки цикл попробует догнать минуты — спираль смерти.', code: `let dt = last === null ? 0 : (t - last) / 1000;\nlast = t;\nif (dt > maxFrame) dt = maxFrame;` },
      { title: 'Тратим время целыми шагами', text: 'Пока в аккумуляторе есть целый шаг, делаем `update(step)` и вычитаем шаг. Кадр 30 к/с (33,3 мс) даёт 2 шага по 16,7, кадр 144 к/с (6,9 мс) — чаще 0. Остаток меньше шага ждёт следующего кадра.', code: `acc += dt;\nwhile (acc >= step - 1e-9) {\n  update(step);\n  acc -= step;\n}` },
      { title: 'Почему допуск 1e-9', text: '1/60 в двоичной дроби не точная: (1000/60·3 − 1000/60·2)/1000 = 0,016666666666666663 — чуть меньше 1/60. Без допуска на третьем кадре `acc >= step` ложно (0 update), а на четвёртом — 2 update. Мир дёргается на ровных 60 к/с.' },
      { title: 'alpha для рисования', text: '`acc / step` — какую долю следующего шага реальное время уже прошло: 0 — ровно на шаге, 0,9 — почти следующий. `render` смешивает прошлое и текущее состояния по alpha (следующая задача).', code: `render(Math.max(0, acc) / step);` },
    ],
    mistakes: [
      'Передавать в `update` dt кадра — получится обычный переменный шаг, только сложнее.',
      '`if` вместо `while`: на 30 к/с игра пойдёт вдвое медленнее (один шаг на кадр вместо двух).',
      'Сбрасывать `acc = 0` после цикла: остатки теряются, игра идёт медленнее реального времени.',
      'Не обрезать dt: после вкладки в фоне — тысячи update в одном кадре.',
    ],
  },
});

export const interpolateTask = exercise({
  id: 'game-interpolate',
  title: 'Интерполяция между шагами',
  level: 'M',
  env: 'game',
  starter: `
/**
 * lerp(a, b, t) — точка на отрезке от a до b: t = 0 → a, t = 1 → b, t = 0.25 → четверть пути.
 * interpolate(prev, curr, alpha) — НОВЫЙ объект { x, y } между прошлым и текущим состоянием.
 * prev и curr не менять.
 */
function lerp(a, b, t) {
  return b;
}

function interpolate(prev, curr, alpha) {
  return curr;
}
`,
  solution: `
function lerp(a, b, t) {
  return a + (b - a) * t;
}

function interpolate(prev, curr, alpha) {
  return { x: lerp(prev.x, curr.x, alpha), y: lerp(prev.y, curr.y, alpha) };
}
`,
  demo: `
// Шаг 1/8 с — крупный, чтобы было видно. Квадрат ходит по кругу; рисуется interpolate(prev, curr, alpha).
let angle = 0;
const pos = (a) => ({ x: width / 2 + Math.cos(a) * 100, y: height / 2 + Math.sin(a) * 100 });
let prev = pos(0), curr = pos(0);
runGame({
  step: 1 / 8,
  update(dt) {
    prev = curr;
    angle += 2 * dt;
    curr = pos(angle);
  },
  draw(alpha) {
    const p = interpolate(prev, curr, alpha);
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#334155';
    ctx.fillRect(curr.x - 4, curr.y - 4, 8, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(p.x - 14, p.y - 14, 28, 28);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('alpha = ' + alpha.toFixed(2) + ' (серая точка — curr)', 12, 22);
  },
});
`,
  tests: `
it('lerp: концы и середина', () => {
  expect(lerp(10, 20, 0)).toBe(10);
  expect(lerp(10, 20, 1)).toBe(20);
  expect(lerp(10, 20, 0.25)).toBe(12.5);
  expect(lerp(20, 10, 0.5)).toBe(15);
});
it('interpolate: обе координаты', () => {
  expect(interpolate({ x: 0, y: 100 }, { x: 40, y: 80 }, 0.75)).toEqual({ x: 30, y: 85 });
});
it('alpha = 0 — прошлое состояние, alpha = 1 — текущее', () => {
  expect(interpolate({ x: 1, y: 2 }, { x: 3, y: 4 }, 0)).toEqual({ x: 1, y: 2 });
  expect(interpolate({ x: 1, y: 2 }, { x: 3, y: 4 }, 1)).toEqual({ x: 3, y: 4 });
});
it('возвращает новый объект и не меняет prev и curr', () => {
  const prev = { x: 0, y: 0 }, curr = { x: 10, y: 10 };
  const p = interpolate(prev, curr, 0.5);
  expect(p).not.toBe(curr);
  expect(p).not.toBe(prev);
  expect(prev).toEqual({ x: 0, y: 0 });
  expect(curr).toEqual({ x: 10, y: 10 });
});
`,
  hints: ['`a + (b - a) * t`: начать в a и пройти долю t от расстояния до b.'],
  walkthrough: {
    steps: [
      { title: 'lerp на числах', text: 'От 10 до 20 расстояние 10. Доля 0,25 — это 2,5. Значит 10 + 2,5 = 12,5. Формула `a + (b − a)·t` ровно это и делает; при t = 0 даёт a, при t = 1 — b.', code: `return a + (b - a) * t;` },
      { title: 'Почему prev, а не curr', text: 'alpha говорит, что реального времени прошло на долю шага больше, чем посчитано в curr. Честно показать «будущее» мы не можем — его ещё нет. Поэтому показываем мир на один шаг позже: между prev и curr. Цена — задержка до одного шага (16,7 мс при 60 Гц).' },
      { title: 'Новый объект', text: 'prev и curr — состояние симуляции. Если интерполяция их поменяет, следующий update начнёт с неправильного места. Рисование только читает мир.', code: `return { x: lerp(prev.x, curr.x, alpha), y: lerp(prev.y, curr.y, alpha) };` },
    ],
    mistakes: ['`lerp(curr, prev, alpha)` — квадрат дёргается назад.', 'Записать результат в `curr.x` — интерполяция начинает влиять на физику.'],
  },
});

export const spiralBug = exercise({
  id: 'game-spiral-bug',
  title: 'Игра замирает после возвращения во вкладку',
  kind: 'bug',
  level: 'M',
  starter: `
// Цикл с фиксированным шагом. Игрок ушёл в другую вкладку на 10 секунд — браузер не вызывал rAF.
// Вернулся: первый кадр приносит dt = 10 с, и цикл делает 500 update подряд. Игра зависает,
// а если update дорогой — каждый следующий кадр ещё длиннее (спираль смерти).
// Исправь: за один кадр учитывать не больше maxFrame секунд.
function createLoop({ step, maxFrame = 0.25, update }) {
  let acc = 0;
  let last = null;
  return function tick(t) {
    const frame = last === null ? 0 : (t - last) / 1000;
    last = t;
    acc += frame;
    while (acc >= step) {
      update(step);
      acc -= step;
    }
  };
}
`,
  solution: `
function createLoop({ step, maxFrame = 0.25, update }) {
  let acc = 0;
  let last = null;
  return function tick(t) {
    const frame = last === null ? 0 : (t - last) / 1000;
    last = t;
    acc += Math.min(frame, maxFrame);
    while (acc >= step) {
      update(step);
      acc -= step;
    }
  };
}
`,
  tests: `
const count = (times, opts = {}) => {
  let n = 0;
  const tick = createLoop({ step: 0.02, update: () => n++, ...opts });
  times.forEach(tick);
  return n;
};
it('обычные кадры: по одному update', () => {
  expect(count([0, 20, 40, 60, 80])).toBe(4);
});
it('10 с во вкладке в фоне — не больше 13 update (1 + 0.25 / 0.02)', () => {
  expect(count([0, 20, 10020])).toBeLessThanOrEqual(13);
});
it('свой maxFrame', () => {
  // 1/16 и 1/4 — точные двоичные дроби: 0.25 / 0.0625 ровно 4 без погрешности округления
  expect(count([0, 10000], { step: 0.0625, maxFrame: 0.25 })).toBe(4);
});
it('после рывка игра идёт дальше нормально', () => {
  expect(count([0, 10000, 10020, 10040])).toBe(12 + 2);
});
`,
  hints: ['Обрезать нужно время кадра перед тем, как класть его в аккумулятор.'],
  walkthrough: {
    steps: [
      { title: 'Что происходит', text: 'Вкладка в фоне — браузер не вызывает rAF (для экономии батареи). Первый кадр после возвращения: t − last = 10 000 мс. Аккумулятор получает 10 с, цикл честно делает 10 / 0,02 = 500 update подряд. Пока они идут, кадр не рисуется.' },
      { title: 'Спираль', text: 'Если update стоит 3 мс, 500 штук — 1,5 с. Следующий кадр придёт через 1,5 с и потребует 75 update — 225 мс работы… Пока update дешевле шага, цикл выкарабкается; если дороже — каждый кадр длиннее прошлого. Это и есть спираль смерти.' },
      { title: 'Исправление', text: 'Не пытаться догнать больше `maxFrame` реального времени за кадр. Лишнее время выбрасывается: игра на мгновение «замедляется», зато не зависает.', code: `acc += Math.min(frame, maxFrame);` },
      { title: 'Как ещё', text: 'Ограничить число update за кадр (`let n = 0; while (acc >= step && n++ < 8)`) и выбросить остаток аккумулятора; или по `visibilitychange` ставить игру на паузу и сбрасывать `last`. В сетевой игре выбрасывать нельзя — там догоняют по снапшоту сервера (урок 17).' },
    ],
    mistakes: ['Обрезать после добавления (`acc = Math.min(acc, ...)` до цикла с неправильным пределом) — тоже работает, но легко забыть про остаток.', 'Обнулять `last` в каждом кадре — dt всегда 0.'],
  },
});

export const clockTask = exercise({
  id: 'game-clock-pause',
  title: '🔧 Часы игры: пауза и замедление',
  level: 'M',
  starter: `
/**
 * createGameClock({ maxFrame = 0.25 }) → clock
 *  clock.tick(t)   — вызывать каждый кадр (t в мс), возвращает dt ИГРЫ в секундах:
 *                    реальный dt (первый кадр 0, обрезан maxFrame) × scale; на паузе — 0
 *  clock.pause(), clock.resume()
 *  clock.setScale(k) — 0.5 — замедление вдвое, 2 — ускорение
 *  clock.time      — сколько секунд прошло в игре (сумма всех возвращённых dt)
 * Важно: пока игра на паузе, кадры могут вообще не приходить (вкладка в фоне).
 * Первый tick после resume НЕ должен вернуть время, проведённое на паузе.
 */
function createGameClock({ maxFrame = 0.25 } = {}) {
  let last = null;
  return {
    time: 0,
    tick(t) {
      const dt = last === null ? 0 : (t - last) / 1000;
      last = t;
      this.time += dt;
      return dt;
    },
    pause() {},
    resume() {},
    setScale(k) {},
  };
}
`,
  solution: `
function createGameClock({ maxFrame = 0.25 } = {}) {
  let last = null;
  let paused = false;
  let scale = 1;
  return {
    time: 0,
    tick(t) {
      const real = last === null ? 0 : Math.min((t - last) / 1000, maxFrame);
      last = t;
      if (paused) return 0;
      const dt = real * scale;
      this.time += dt;
      return dt;
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
      last = null; // следующий кадр — как первый: время паузы не считается
    },
    setScale(k) {
      scale = k;
    },
  };
}
`,
  tests: `
it('обычный ход: dt в секундах, time копится', () => {
  const c = createGameClock();
  expect(c.tick(0)).toBe(0);
  expect(c.tick(100)).toBeCloseTo(0.1, 9);
  expect(c.tick(150)).toBeCloseTo(0.05, 9);
  expect(c.time).toBeCloseTo(0.15, 9);
});
it('длинный кадр обрезан', () => {
  const c = createGameClock({ maxFrame: 0.1 });
  c.tick(0);
  expect(c.tick(3000)).toBeCloseTo(0.1, 9);
});
it('на паузе dt = 0 и время игры стоит', () => {
  const c = createGameClock();
  c.tick(0); c.tick(100);
  c.pause();
  expect(c.tick(116)).toBe(0);
  expect(c.tick(132)).toBe(0);
  expect(c.time).toBeCloseTo(0.1, 9);
});
it('пауза без кадров (вкладка в фоне): после resume время паузы не прибавляется', () => {
  const c = createGameClock({ maxFrame: 10 });
  c.tick(0); c.tick(100);
  c.pause();
  c.resume();         // через 5 с, кадров не было
  expect(c.tick(5100)).toBe(0);
  expect(c.tick(5120)).toBeCloseTo(0.02, 9);
  expect(c.time).toBeCloseTo(0.12, 9);
});
it('замедление и ускорение', () => {
  const c = createGameClock();
  c.tick(0);
  c.setScale(0.5);
  expect(c.tick(100)).toBeCloseTo(0.05, 9);
  c.setScale(2);
  expect(c.tick(200)).toBeCloseTo(0.2, 9);
  expect(c.time).toBeCloseTo(0.25, 9);
});
`,
  hints: [
    'Пауза — флаг: `tick` всё равно обновляет `last`, но возвращает 0.',
    'В `resume` сбросить `last = null`: следующий кадр будет «первым», и долгий промежуток без кадров не попадёт в dt.',
  ],
  walkthrough: {
    steps: [
      { title: 'Реальное время и время игры', text: 'Реальное время идёт всегда. Время игры — то, что видит симуляция: может стоять (пауза), идти медленнее (bullet time) или быстрее. `tick` переводит одно в другое.' },
      { title: 'Пауза', text: 'На паузе кадры обычно продолжают приходить (рисуем меню), поэтому `last` обновляем всегда — иначе первый кадр после паузы принесёт всю её длительность.', code: `last = t;\nif (paused) return 0;` },
      { title: 'Пауза без кадров', text: 'Если вкладка в фоне, rAF не вызывается и `last` застревает. Поэтому `resume` сбрасывает `last = null`: следующий кадр считается первым, dt = 0.', code: `resume() {\n  paused = false;\n  last = null;\n}` },
      { title: 'Масштаб времени', text: 'Умножаем уже обрезанный реальный dt на `scale`. В фиксированном шаге так же: в аккумулятор кладём `dt × scale`, а шаг не меняем — физика остаётся устойчивой, просто шагов в секунду меньше.', code: `const dt = real * scale;` },
    ],
    mistakes: [
      'Не обновлять `last` на паузе — после снятия паузы мир прыгает на всю её длину.',
      'Менять размер шага вместо масштаба времени: на ×4 шаг 1/15 — физика становится другой.',
    ],
  },
});

// ---------- Предскажи и квизы ----------

export const accPredict = predict({
  id: 'game-acc-predict',
  level: 'M',
  code: `
const step = 20; // мс
let acc = 0, last = 0;
for (const t of [0, 25, 50, 58, 100]) {
  acc += t - last;
  last = t;
  let n = 0;
  while (acc >= step) { acc -= step; n++; }
  console.log('t=' + t + ': update × ' + n + ', остаток ' + acc);
}
`,
  expected: ['t=0: update × 0, остаток 0', 't=25: update × 1, остаток 5', 't=50: update × 1, остаток 10', 't=58: update × 0, остаток 18', 't=100: update × 3, остаток 0'],
});

export const intervalQuiz = quiz({
  id: 'game-interval-quiz',
  level: 'J',
  question: 'Почему игровой цикл строят на requestAnimationFrame, а не на setInterval(fn, 16)?',
  options: [
    { text: 'rAF вызывается перед отрисовкой кадра браузером, в такт с экраном — кадр не рисуется дважды и не пропускается из-за рассинхрона', correct: true, explain: 'setInterval ничего не знает о vsync: на 60 Гц 16 мс — это то 1, то 0, то 2 вызова на кадр экрана, движение дрожит.' },
    { text: 'В фоновой вкладке rAF не вызывается — игра не тратит батарею', correct: true, explain: 'setInterval в фоне тоже замедляется (до раза в секунду и реже), но продолжает работать. rAF останавливается — и это надо учитывать: dt после возвращения огромный.' },
    { text: 'rAF гарантирует ровно 60 кадров в секунду на любом устройстве', explain: 'Нет: rAF идёт с частотой экрана (60, 120, 144 Гц) и может пропускать кадры, если главный поток занят. Поэтому и нужен dt.' },
    { text: 'setInterval нельзя остановить', explain: 'Можно — clearInterval. Дело не в этом.' },
  ],
});

export const eulerQuiz = quiz({
  id: 'game-euler-quiz',
  level: 'M',
  question: 'В игре с переменным dt прыжок на мониторе 144 Гц ниже, чем на 30 Гц, хотя скорость и гравитация умножаются на dt. Почему?',
  options: [
    { text: 'Численное интегрирование (метод Эйлера) даёт ошибку, которая зависит от размера шага: разный dt — разная траектория', correct: true, explain: 'Формулы точны только для бесконечно малого шага. С шагом dt позиция за кадр считается старой скоростью, и ошибка ≈ g·dt·T/2 — больше при большом dt. Фиксированный шаг делает ошибку одинаковой у всех.' },
    { text: 'На 144 Гц забыли умножить на dt', explain: 'Тогда прыжок был бы в разы выше, а не чуть ниже.' },
    { text: 'Браузер округляет t до целых миллисекунд', explain: 'Округление есть (защита от атак по времени), но оно даёт шум в долях пикселя, а не систематическую разницу высоты.' },
  ],
});

export const latencyQuiz = quiz({
  id: 'game-latency-quiz',
  level: 'S',
  question: 'Что верно про интерполяцию состояния (рисуем lerp(prev, curr, alpha))?',
  options: [
    { text: 'Картинка отстаёт от симуляции на величину до одного шага', correct: true, explain: 'Показываем мир между прошлым и последним посчитанным состоянием — то есть в прошлом. При шаге 1/60 это до 16,7 мс; при 1/20 уже до 50 мс — заметно в управлении.' },
    { text: 'Интерполяция меняет физику: столкновения считаются по интерполированной позиции', explain: 'Нет, интерполяция только для рисования; физика работает с curr.' },
    { text: 'Вместо интерполяции можно экстраполировать: curr + v·alpha·step — без задержки, но иногда с «отскоком» назад после столкновения', correct: true, explain: 'Экстраполяция угадывает будущее и ошибается, когда скорость резко меняется (стена, прыжок).' },
    { text: 'При частоте экрана, равной частоте шага, alpha всегда ровно 0', explain: 'Почти, но кадры экрана неровные (16,5…17 мс), поэтому alpha гуляет около 0 и около 1 — интерполяция всё равно нужна, иначе бывают кадры с 0 и 2 шагами.' },
  ],
});
