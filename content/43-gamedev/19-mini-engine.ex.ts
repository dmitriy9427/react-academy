import { exercise, playground, predict, quiz } from '../../src/data/types';
import { createInputTask } from './02-input.ex';
import { sceneStackTask } from './03-game-states.ex';
import { worldTask } from './04-entities-ecs.ex';
import { hashTask } from './06-broad-phase.ex';

// ---------- Кирпичи мини-движка ----------
// Ввод со снимком (урок 02), стек сцен (03), мини-ECS (04), spatial hash (06) — решения прошлых задач, берём готовыми.
const PARTS = `${createInputTask.solution}
${sceneStackTask.solution}
${worldTask.solution}
${hashTask.solution}
`;

// Задача 1: связка «цикл + ввод + сцены».
const ENGINE = `
function createEngine({ step = 1 / 60, maxFrame = 0.25, input, scenes }) {
  let last = null;
  let acc = 0;
  return {
    tick(t) {
      let frame = last === null ? 0 : (t - last) / 1000;
      last = t;
      if (frame > maxFrame) frame = maxFrame;
      acc += frame;
      while (acc >= step - 1e-9) {
        scenes.update(step);
        input.endFrame();
        acc -= step;
      }
      scenes.draw(Math.max(0, acc) / step);
    },
  };
}
`;

// Задача 2: пересборка сетки каждый шаг.
const REBUILD = `
function rebuildHash(world, hash) {
  hash.clear();
  for (const e of world.query('Position', 'Size')) {
    const p = world.getComponent(e, 'Position');
    const s = world.getComponent(e, 'Size');
    hash.insert(e, { x: p.x, y: p.y, w: s.w, h: s.h });
  }
}
`;

// Задача 3: попадания пуль во врагов.
const COLLIDE = `
function collisionSystem(world, hash) {
  rebuildHash(world, hash);
  const { pairs } = hash.pairs();
  const sideOf = new Map();
  for (const e of world.query('Team')) sideOf.set(e, world.getComponent(e, 'Team').side);
  const doomed = new Set();
  let kills = 0;
  for (const [i, j] of pairs) {
    let bullet, enemy;
    if (sideOf.get(i) === 'bullet' && sideOf.get(j) === 'enemy') { bullet = i; enemy = j; }
    else if (sideOf.get(j) === 'bullet' && sideOf.get(i) === 'enemy') { bullet = j; enemy = i; }
    else continue;
    if (doomed.has(bullet) || doomed.has(enemy)) continue;
    const health = world.getComponent(enemy, 'Health');
    health.hp -= 1;
    doomed.add(bullet);
    if (health.hp <= 0) { doomed.add(enemy); kills++; }
  }
  for (const e of doomed) world.destroyEntity(e);
  return kills;
}
`;

const MOVE = `
function movementSystem(world, dt) {
  for (const e of world.query('Position', 'Velocity')) {
    const p = world.getComponent(e, 'Position');
    const v = world.getComponent(e, 'Velocity');
    p.x += v.x * dt;
    p.y += v.y * dt;
  }
}
`;

const RNG = `
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
`;

// Задача 4: сама игра.
const SHOOTER = `
function createShooter({ width = 480, height = 270, spawnEvery = 1, seed = 1 } = {}) {
  const world = createWorld();
  const hash = createSpatialHash(32);
  const rnd = makeRng(seed);
  const PW = 24, PH = 16;
  const player = world.createEntity();
  world.addComponent(player, 'Position', { x: width / 2 - PW / 2, y: height - 30 });
  world.addComponent(player, 'Size', { w: PW, h: PH });
  world.addComponent(player, 'Player');
  let score = 0, lives = 3, over = false, timer = 0;

  function spawnBullet(px, py) {
    const b = world.createEntity();
    world.addComponent(b, 'Position', { x: px + PW / 2 - 2, y: py - 8 });
    world.addComponent(b, 'Size', { w: 4, h: 8 });
    world.addComponent(b, 'Velocity', { x: 0, y: -300 });
    world.addComponent(b, 'Team', { side: 'bullet' });
  }
  function spawnEnemy() {
    const e = world.createEntity();
    world.addComponent(e, 'Position', { x: Math.floor(rnd() * (width - 16)), y: -16 });
    world.addComponent(e, 'Size', { w: 16, h: 16 });
    world.addComponent(e, 'Velocity', { x: 0, y: 60 });
    world.addComponent(e, 'Team', { side: 'enemy' });
    world.addComponent(e, 'Health', { hp: 2 });
  }

  return {
    world,
    update(dt, input) {
      if (over) return;
      const p = world.getComponent(player, 'Position');
      if (input.isDown('ArrowLeft')) p.x -= 200 * dt;
      if (input.isDown('ArrowRight')) p.x += 200 * dt;
      p.x = Math.max(0, Math.min(width - PW, p.x));
      if (input.pressed('Space')) spawnBullet(p.x, p.y);
      timer += dt;
      while (timer >= spawnEvery - 1e-9) { timer -= spawnEvery; spawnEnemy(); }
      movementSystem(world, dt);
      score += 10 * collisionSystem(world, hash);
      for (const e of world.query('Team')) {
        const pos = world.getComponent(e, 'Position');
        const size = world.getComponent(e, 'Size');
        const side = world.getComponent(e, 'Team').side;
        if (side === 'bullet' && pos.y + size.h < 0) world.destroyEntity(e);
        else if (side === 'enemy' && pos.y > height) { world.destroyEntity(e); lives--; }
      }
      if (lives <= 0) over = true;
    },
    stats() {
      let bullets = 0, enemies = 0;
      for (const e of world.query('Team')) {
        if (world.getComponent(e, 'Team').side === 'bullet') bullets++; else enemies++;
      }
      return { score, lives, bullets, enemies, over };
    },
  };
}
`;

// Готовая «сборка»: сцены меню / игра / пауза / конец поверх createEngine. Она же — демо задачи и песочница.
const GAME_MAIN = `
const input = createInput();
addEventListener('keydown', (e) => input.handle({ type: 'keydown', code: e.code, repeat: e.repeat }));
addEventListener('keyup', (e) => input.handle({ type: 'keyup', code: e.code }));
addEventListener('blur', () => input.handle({ type: 'blur' }));

const scenes = createSceneStack();
let game = createShooter({ width, height });

function text(str, x, y, color = '#e2e8f0', size = 14, align = 'left') {
  ctx.fillStyle = color;
  ctx.font = size + 'px sans-serif';
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
  ctx.textAlign = 'left';
}
function drawWorld() {
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  for (const e of game.world.query('Position', 'Size')) {
    const p = game.world.getComponent(e, 'Position');
    const s = game.world.getComponent(e, 'Size');
    const team = game.world.getComponent(e, 'Team');
    const enemy = team && team.side === 'enemy';
    const hp = enemy ? game.world.getComponent(e, 'Health').hp : 0;
    ctx.fillStyle = !team ? '#38bdf8' : enemy ? (hp > 1 ? '#ef4444' : '#f97316') : '#facc15';
    ctx.fillRect(Math.round(p.x), Math.round(p.y), s.w, s.h);
  }
  const st = game.stats();
  text('счёт ' + st.score + '   жизни ' + st.lives, 10, 20);
}

const playScene = {
  update(dt) {
    if (input.pressed('KeyP')) { scenes.push(pauseScene); return; }
    game.update(dt, input);
    if (game.stats().over) scenes.replace(overScene);
  },
  draw: drawWorld,
};
const pauseScene = {
  transparent: true,
  update() { if (input.pressed('KeyP')) scenes.pop(); },
  draw() {
    ctx.fillStyle = 'rgba(16,19,26,0.7)';
    ctx.fillRect(0, 0, width, height);
    text('ПАУЗА — P', width / 2, height / 2, '#e2e8f0', 24, 'center');
  },
};
const overScene = {
  update() {
    if (input.pressed('Enter')) {
      game = createShooter({ width, height, seed: Math.floor(performance.now()) + 1 });
      scenes.replace(playScene);
    }
  },
  draw() {
    drawWorld();
    ctx.fillStyle = 'rgba(16,19,26,0.7)';
    ctx.fillRect(0, 0, width, height);
    text('конец игры, счёт ' + game.stats().score, width / 2, height / 2 - 6, '#ef4444', 24, 'center');
    text('Enter — ещё раз', width / 2, height / 2 + 20, '#cbd5e1', 14, 'center');
  },
};
const menuScene = {
  update() { if (input.pressed('Space') || input.pressed('Enter')) scenes.replace(playScene); },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    text('МИНИ-ШУТЕР', width / 2, height / 2 - 10, '#38bdf8', 28, 'center');
    text('← → — двигаться, пробел — стрелять, P — пауза. Пробел — начать', width / 2, height / 2 + 18, '#cbd5e1', 13, 'center');
  },
};

const engine = createEngine({ input, scenes });
scenes.push(menuScene);
function frame(t) {
  engine.tick(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`;

// ---------- Песочница ----------

export const shooterPlay = playground({
  id: 'game-mini-engine-play',
  title: 'Весь мини-движок в сборе: меню → игра ⇄ пауза → конец. Попробуй поменять скорострельность и здоровье врагов',
  env: 'game',
  code: `${PARTS}${ENGINE}${REBUILD}${MOVE}${RNG}${COLLIDE}${SHOOTER}${GAME_MAIN}`,
});

// ---------- Задачи ----------

export const rebuildTask = exercise({
  id: 'game-engine-rebuild',
  title: 'Сетка в начале каждого шага: rebuildHash',
  level: 'J',
  env: 'game',
  starter: `${PARTS}
/**
 * rebuildHash(world, hash) — привести сетку hash в соответствие с миром world.
 * Мир — мини-ECS (урок 04), сетка — spatial hash (урок 06): clear(), insert(id, box), query(box), pairs().
 * В сетку попадают сущности, у которых есть И Position {x, y}, И Size {w, h}; id в сетке — номер сущности,
 * box = { x, y, w, h } (левый верхний угол и размеры).
 * Сетку пересобирают с нуля КАЖДЫЙ шаг: объекты двигались, и прошлые ячейки устарели.
 */
function rebuildHash(world, hash) {
  for (const e of world.query('Position', 'Size')) {
    const p = world.getComponent(e, 'Position');
    const s = world.getComponent(e, 'Size');
    hash.insert(e, { x: p.x, y: p.y, w: s.w, h: s.h });
  }
}
`,
  solution: `${PARTS}${REBUILD}`,
  demo: `${MOVE}
const world = createWorld();
const hash = createSpatialHash(40);
for (let i = 0; i < 60; i++) {
  const e = world.createEntity();
  world.addComponent(e, 'Position', { x: Math.random() * (width - 20), y: Math.random() * (height - 20) });
  world.addComponent(e, 'Size', { w: 20, h: 20 });
  world.addComponent(e, 'Velocity', { x: (Math.random() - 0.5) * 120, y: (Math.random() - 0.5) * 120 });
}
runGame({
  update(dt) {
    movementSystem(world, dt);
    for (const e of world.query('Position')) {
      const p = world.getComponent(e, 'Position');
      const v = world.getComponent(e, 'Velocity');
      if (p.x < 0 || p.x > width - 20) v.x = -v.x;
      if (p.y < 0 || p.y > height - 20) v.y = -v.y;
    }
    rebuildHash(world, hash);
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const near = new Set(hash.query({ x: mouse.x - 30, y: mouse.y - 30, w: 60, h: 60 }));
    for (const e of world.query('Position')) {
      const p = world.getComponent(e, 'Position');
      ctx.fillStyle = near.has(e) ? '#38bdf8' : '#64748b';
      ctx.fillRect(p.x, p.y, 20, 20);
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.strokeRect(mouse.x - 30, mouse.y - 30, 60, 60);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText('под рамкой у мыши: ' + near.size, 10, 18);
  },
});
`,
  tests: `
const mk = (w, x, y, withSize = true) => {
  const e = w.createEntity();
  w.addComponent(e, 'Position', { x, y });
  if (withSize) w.addComponent(e, 'Size', { w: 10, h: 10 });
  return e;
};
it('кладёт в сетку сущности с Position и Size', () => {
  const w = createWorld(), h = createSpatialHash(32);
  const a = mk(w, 5, 5), b = mk(w, 200, 5);
  rebuildHash(w, h);
  expect(h.query({ x: 0, y: 0, w: 20, h: 20 })).toEqual([a]);
  expect(h.query({ x: 195, y: 0, w: 20, h: 20 })).toEqual([b]);
});
it('сущность без Size в сетку не попадает', () => {
  const w = createWorld(), h = createSpatialHash(32);
  mk(w, 5, 5, false);
  rebuildHash(w, h);
  expect(h.query({ x: 0, y: 0, w: 50, h: 50 })).toEqual([]);
});
it('после движения старое место пусто: сетка пересобрана, а не дополнена', () => {
  const w = createWorld(), h = createSpatialHash(32);
  const a = mk(w, 5, 5);
  rebuildHash(w, h);
  w.getComponent(a, 'Position').x = 300;
  rebuildHash(w, h);
  expect(h.query({ x: 0, y: 0, w: 20, h: 20 })).toEqual([]);
  expect(h.query({ x: 295, y: 0, w: 20, h: 20 })).toEqual([a]);
});
it('удалённая сущность исчезает из сетки', () => {
  const w = createWorld(), h = createSpatialHash(32);
  const a = mk(w, 5, 5), b = mk(w, 8, 8);
  rebuildHash(w, h);
  expect(h.pairs().pairs).toEqual([[a, b]]);
  w.destroyEntity(b);
  rebuildHash(w, h);
  expect(h.pairs()).toEqual({ pairs: [], checks: 0 });
});
`,
  hints: [
    'Сетка хранит объекты прошлого шага. Что нужно сделать с ней до того, как класть новых?',
    'Метод сетки, который убирает всё, — clear(). Вызови его первой строкой.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему не двигать объект внутри сетки', text: 'Объект переехал на 3 пикселя, а ячеек у него могло быть 1–4, и все они могли смениться. Переносить его из ячейки в ячейку аккуратно — отдельная сложность. Дешевле каждый шаг сбросить сетку и положить всех заново: n вставок, и ошибиться негде.' },
      { title: 'clear() первой строкой', text: 'Без неё в сетке остаются записи прошлого шага: объект «живёт» одновременно и там, где был, и там, где стал. Пули-призраки в упор не видно, а столкновения происходят с пустым местом.', code: `hash.clear();\nfor (const e of world.query('Position', 'Size')) {\n  ...\n}` },
      { title: 'Запрос выбирает, кто участвует', text: 'query("Position", "Size") — те, у кого есть оба компонента. Сущность без Size (звук, таймер, камера) в сетку не попадёт сама — это и есть смысл ECS из урока 04: «участвует в коллизиях» = «имеет эти компоненты».' },
    ],
    mistakes: [
      'Не вызвать clear — сетка копит записи за все шаги, проверок всё больше, а столкновения идут со «следами».',
      'Положить в сетку сразу объект-компонент Position вместо { x, y, w, h } — у него нет w и h.',
      'Вызвать rebuildHash один раз при создании мира: сетка устареет уже на втором шаге.',
    ],
  },
});

export const engineTask = exercise({
  id: 'game-engine-core',
  title: '🔧 Ядро движка: цикл + ввод + сцены в одном tick',
  level: 'M',
  env: 'game',
  starter: `${createInputTask.solution}
${sceneStackTask.solution}
/**
 * createEngine({ step, maxFrame, input, scenes }) → { tick(t) } — склейка трёх кирпичей:
 *   input  — ввод со снимком (урок 02): endFrame() «фотографирует» кадр и забывает pressed / released;
 *   scenes — стек сцен (урок 03): update(dt) получает верхняя сцена, draw(alpha) рисует видимые;
 *   цикл   — фиксированный шаг (урок 01).
 * tick(t) вызывают из requestAnimationFrame, t — миллисекунды:
 *   1) первый вызов только запоминает t (кадр длиной 0);
 *   2) кадр в секундах обрезать до maxFrame; прибавить к аккумулятору;
 *   3) пока в аккумуляторе есть целый шаг (acc >= step - 1e-9): scenes.update(step), потом input.endFrame(),
 *      потом вычесть шаг. endFrame — именно после КАЖДОГО update: нажатие видит ровно один шаг;
 *   4) в конце scenes.draw(alpha), alpha = остаток аккумулятора / step (не меньше 0).
 */
function createEngine({ step = 1 / 60, maxFrame = 0.25, input, scenes }) {
  let last = null;
  return {
    tick(t) {
      const dt = last === null ? 0 : (t - last) / 1000;
      last = t;
      scenes.update(dt);
      scenes.draw(1);
      input.endFrame();
    },
  };
}
`,
  solution: `${createInputTask.solution}
${sceneStackTask.solution}
${ENGINE}`,
  tests: `
function mocks() {
  const log = [];
  return {
    log,
    input: { endFrame() { log.push('end'); } },
    scenes: { update(dt) { log.push('u' + Math.round(dt * 1000)); }, draw(a) { log.push('d' + a.toFixed(2)); } },
  };
}
it('первый tick только рисует: обновлений нет', () => {
  const m = mocks();
  const eng = createEngine(m);
  eng.tick(1000);
  expect(m.log).toEqual(['d0.00']);
});
it('кадр в 50 мс — три шага по 17 мс, после каждого endFrame', () => {
  const m = mocks();
  const eng = createEngine(m);
  eng.tick(0);
  m.log.length = 0;
  eng.tick(50);
  expect(m.log).toEqual(['u17', 'end', 'u17', 'end', 'u17', 'end', 'd0.00']);
});
it('экран 144 Гц: кадры по 7 мс — шаг не в каждом кадре, endFrame только после шага', () => {
  const m = mocks();
  const eng = createEngine(m);
  eng.tick(0);
  m.log.length = 0;
  eng.tick(7);
  expect(m.log).toEqual(['d0.42']);
  eng.tick(14);
  expect(m.log).toEqual(['d0.42', 'd0.84']);
  eng.tick(21);
  expect(m.log.slice(2)).toEqual(['u17', 'end', 'd0.26']);
});
it('рывок на 5 секунд обрезается до maxFrame: 15 шагов', () => {
  const m = mocks();
  const eng = createEngine(m);
  eng.tick(0);
  m.log.length = 0;
  eng.tick(5000);
  expect(m.log.filter((x) => x[0] === 'u').length).toBe(15);
});
it('maxFrame можно задать: 0.1 с — 6 шагов', () => {
  const m = mocks();
  const eng = createEngine({ ...m, maxFrame: 0.1 });
  eng.tick(0);
  m.log.length = 0;
  eng.tick(5000);
  expect(m.log.filter((x) => x[0] === 'u').length).toBe(6);
});
it('alpha — доля шага: 25 мс = шаг и ещё половина', () => {
  const m = mocks();
  const eng = createEngine(m);
  eng.tick(0);
  m.log.length = 0;
  eng.tick(25);
  expect(m.log).toEqual(['u17', 'end', 'd0.50']);
});
it('нажатие видит только первый из трёх шагов кадра, а в «пустом» кадре не теряется', () => {
  const input = createInput();
  const seen = [];
  const scenes = createSceneStack();
  scenes.push({ update() { seen.push(input.pressed('Space')); } });
  const eng = createEngine({ input, scenes });
  eng.tick(0);
  input.handle({ type: 'keydown', code: 'Space', repeat: false });
  eng.tick(7); // шага нет — нажатие должно дожить
  expect(seen).toEqual([]);
  eng.tick(57); // 50 мс — три шага
  expect(seen).toEqual([true, false, false]);
});
`,
  hints: [
    'Скелет такой же, как в задаче про цикл из урока 01: last, аккумулятор, while по шагам. Новое — две строки внутри while.',
    'Внутри цикла по шагам: сначала scenes.update(step), потом input.endFrame(), потом acc -= step.',
    'draw вызывается один раз за tick, после цикла; alpha — acc / step, но не меньше нуля (из-за допуска acc может стать −1e-18).',
  ],
  walkthrough: {
    steps: [
      { title: 'Цикл — тот же', text: 'Время кадра в секундах, обрезка до maxFrame (чтобы вкладка, проснувшаяся через минуту, не гоняла 3600 шагов), аккумулятор, пока в нём есть целый шаг — обновляем. Это урок 01 без изменений.', code: `let frame = last === null ? 0 : (t - last) / 1000;\nlast = t;\nif (frame > maxFrame) frame = maxFrame;\nacc += frame;` },
      { title: 'endFrame — после каждого шага', text: 'Нажатие Space в одном кадре видят все шаги этого кадра, если endFrame вызвать после кадра: при трёх шагах пробел «нажмётся» три раза (три выстрела). А если вызвать после кадра, где шагов не было (экран 144 Гц), нажатие пропадёт — так учила задача из урока 02. Поэтому «событие живёт ровно один шаг»: update, потом endFrame.', code: `while (acc >= step - 1e-9) {\n  scenes.update(step);\n  input.endFrame();\n  acc -= step;\n}` },
      { title: 'Сцены не знают про время', text: 'Движок отдаёт стеку сцен только готовый шаг и alpha. Сцена паузы просто не получает update (его получает верхняя), а нижняя игра при этом дорисовывается. Всё «когда» — в движке, всё «что» — в сценах.' },
      { title: 'draw один раз', text: 'Шагов за кадр было 0, 1 или 5 — рисуем всегда один раз, с alpha = сколько шага накопилось в остатке (0…1) для интерполяции движения.', code: `scenes.draw(Math.max(0, acc) / step);` },
    ],
    mistakes: [
      'input.endFrame() в конце tick, а не внутри цикла: при 144 Гц нажатия теряются, при затяжном кадре срабатывают несколько раз.',
      'scenes.update(dt) с переменным dt вместо step: пропадает воспроизводимость и туннелирование из урока 05.',
      'Сравнивать acc >= step без допуска: 1/60 в двоичной дроби неточна, и шаг иногда «теряется».',
    ],
  },
});

export const hitBug = exercise({
  id: 'game-engine-hit-bug',
  title: 'Пуля убила врага дважды (и ранила двоих)',
  kind: 'bug',
  level: 'M',
  env: 'game',
  starter: `${PARTS}${REBUILD}
// collisionSystem(world, hash) → число убитых врагов. Компоненты: Position, Size, Team { side: 'bullet' | 'enemy' },
// у врагов ещё Health { hp }. Попадание: врагу −1 hp, пуля исчезает, враг с hp ≤ 0 исчезает и считается убитым.
// Баг: две пули в один момент по врагу с hp 1 дают 2 убийства, а одна пуля над двумя врагами ранит обоих.
// Правило: пуля попадает не больше одного раза, убитого врага больше не бьют. Найди причину и исправь.
function collisionSystem(world, hash) {
  rebuildHash(world, hash);
  const { pairs } = hash.pairs();
  const sideOf = new Map();
  for (const e of world.query('Team')) sideOf.set(e, world.getComponent(e, 'Team').side);
  const doomed = new Set(); // кого удалить после обработки всех пар
  let kills = 0;
  for (const [i, j] of pairs) {
    let bullet, enemy;
    if (sideOf.get(i) === 'bullet' && sideOf.get(j) === 'enemy') { bullet = i; enemy = j; }
    else if (sideOf.get(j) === 'bullet' && sideOf.get(i) === 'enemy') { bullet = j; enemy = i; }
    else continue;
    const health = world.getComponent(enemy, 'Health');
    health.hp -= 1;
    doomed.add(bullet);
    if (health.hp <= 0) { doomed.add(enemy); kills++; }
  }
  for (const e of doomed) world.destroyEntity(e);
  return kills;
}
`,
  solution: `${PARTS}${REBUILD}${COLLIDE}`,
  demo: `${MOVE}
const world = createWorld();
const hash = createSpatialHash(32);
let kills = 0, t = 0;
function addEnemy(x) {
  const e = world.createEntity();
  world.addComponent(e, 'Position', { x, y: -16 });
  world.addComponent(e, 'Size', { w: 16, h: 16 });
  world.addComponent(e, 'Velocity', { x: 0, y: 50 });
  world.addComponent(e, 'Team', { side: 'enemy' });
  world.addComponent(e, 'Health', { hp: 2 });
}
function addBullet(x) {
  const b = world.createEntity();
  world.addComponent(b, 'Position', { x, y: height });
  world.addComponent(b, 'Size', { w: 4, h: 8 });
  world.addComponent(b, 'Velocity', { x: 0, y: -240 });
  world.addComponent(b, 'Team', { side: 'bullet' });
}
runGame({
  update(dt) {
    t += dt;
    if (t > 0.4) { t = 0; addEnemy(40 + Math.floor(Math.random() * (width - 80))); addBullet(40 + Math.floor(Math.random() * (width - 80))); addBullet(40 + Math.floor(Math.random() * (width - 80))); }
    movementSystem(world, dt);
    kills += collisionSystem(world, hash);
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    for (const e of world.query('Position', 'Size', 'Team')) {
      const p = world.getComponent(e, 'Position');
      const s = world.getComponent(e, 'Size');
      ctx.fillStyle = world.getComponent(e, 'Team').side === 'enemy' ? '#ef4444' : '#facc15';
      ctx.fillRect(p.x, p.y, s.w, s.h);
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText('убито: ' + kills, 10, 18);
  },
});
`,
  tests: `
const mk = (w, side, x, y, hp) => {
  const e = w.createEntity();
  w.addComponent(e, 'Position', { x, y });
  w.addComponent(e, 'Size', { w: 10, h: 10 });
  w.addComponent(e, 'Team', { side });
  if (hp) w.addComponent(e, 'Health', { hp });
  return e;
};
it('пуля в одного врага: −1 hp, пуля исчезает, враг жив', () => {
  const w = createWorld(), h = createSpatialHash(32);
  const en = mk(w, 'enemy', 0, 0, 2), b = mk(w, 'bullet', 4, 4);
  expect(collisionSystem(w, h)).toBe(0);
  expect(w.getComponent(en, 'Health').hp).toBe(1);
  expect(w.isAlive(b)).toBe(false);
  expect(w.isAlive(en)).toBe(true);
});
it('последнее попадание убивает врага, kills = 1', () => {
  const w = createWorld(), h = createSpatialHash(32);
  const en = mk(w, 'enemy', 0, 0, 1), b = mk(w, 'bullet', 4, 4);
  expect(collisionSystem(w, h)).toBe(1);
  expect(w.isAlive(en)).toBe(false);
  expect(w.isAlive(b)).toBe(false);
});
it('две пули по врагу с hp 1: одно убийство, вторая пуля цела', () => {
  const w = createWorld(), h = createSpatialHash(32);
  const en = mk(w, 'enemy', 0, 0, 1);
  const b1 = mk(w, 'bullet', 3, 3), b2 = mk(w, 'bullet', 5, 5);
  expect(collisionSystem(w, h)).toBe(1);
  expect(w.isAlive(en)).toBe(false);
  expect(w.isAlive(b1)).toBe(false);
  expect(w.isAlive(b2)).toBe(true);
});
it('одна пуля над двумя врагами ранит одного: второй цел', () => {
  const w = createWorld(), h = createSpatialHash(32);
  const a = mk(w, 'enemy', 0, 0, 2), c = mk(w, 'enemy', 8, 0, 2);
  const b = mk(w, 'bullet', 6, 4);
  collisionSystem(w, h);
  expect(w.getComponent(a, 'Health').hp).toBe(1);
  expect(w.getComponent(c, 'Health').hp).toBe(2);
  expect(w.isAlive(b)).toBe(false);
});
it('пули между собой и враги между собой не взаимодействуют', () => {
  const w = createWorld(), h = createSpatialHash(32);
  const e1 = mk(w, 'enemy', 0, 0, 1), e2 = mk(w, 'enemy', 4, 4, 1);
  const b1 = mk(w, 'bullet', 100, 100), b2 = mk(w, 'bullet', 102, 102);
  expect(collisionSystem(w, h)).toBe(0);
  for (const e of [e1, e2, b1, b2]) expect(w.isAlive(e)).toBe(true);
});
it('мимо: не пересекаются — ничего не происходит, повторный вызов работает на новой сетке', () => {
  const w = createWorld(), h = createSpatialHash(32);
  const en = mk(w, 'enemy', 0, 0, 1), b = mk(w, 'bullet', 200, 0);
  expect(collisionSystem(w, h)).toBe(0);
  w.getComponent(b, 'Position').x = 2;
  expect(collisionSystem(w, h)).toBe(1);
  expect(w.isAlive(en)).toBe(false);
});
`,
  hints: [
    'Откуда берутся два убийства? Подумай, что известно коду про вторую пару, если первая уже «приговорила» пулю или врага.',
    'Удаление отложено в doomed, а значит, до конца цикла все сущности ещё «живы» в мире. Чего не хватает в начале обработки пары?',
    'Проверь doomed.has(bullet) и doomed.has(enemy) до того, как снять hp.',
  ],
  walkthrough: {
    steps: [
      { title: 'Воспроизвести', text: 'Враг с hp 1 и две пули на нём. Пары: [враг, пуля1] и [враг, пуля2]. Первая: hp 0, убийство. Вторая: hp −1, и условие hp ≤ 0 снова верно — второе убийство. Счёт удвоился, хотя враг один.' },
      { title: 'Причина', text: 'Удаление отложено (чтобы не ломать обход, как в уроке 04), но само решение «эта пара ещё имеет смысл» никто не пересматривает: цикл по парам не знает, что пуля уже потрачена, а враг уже убит.' },
      { title: 'Починка', text: 'Перед обработкой пары — если пуля или враг уже в doomed, пара пропускается. Это же правило «пуля попадает один раз»: пуля, ранившая первого врага, для второго уже не участвует.', code: `if (doomed.has(bullet) || doomed.has(enemy)) continue;` },
      { title: 'Как ещё', text: 'Можно удалять сразу и проверять isAlive: тогда не нужен Set, но надо следить, что у мёртвой сущности getComponent вернёт undefined. Отложенное удаление безопаснее для обхода, поэтому в движках его выбирают чаще — «очередь удаления» в конце шага.' },
    ],
    mistakes: [
      'Проверить только пулю, но не врага: две разные пули всё равно убьют врага дважды.',
      'Проверять hp > 0 вместо doomed: у врага с hp 2 между двумя пулями проверка ничего не отсечёт.',
      'Удалять пулю в конце шага, но сразу забывать о ней: порядок пар (по возрастанию id) делает баг плавающим — тест «в другом порядке» его покажет.',
    ],
  },
});

export const shooterTask = exercise({
  id: 'game-engine-shooter',
  title: '🔧 Шутер сверху: игрок, пули, враги, счёт и жизни на мини-движке',
  level: 'S',
  env: 'game',
  starter: `${PARTS}${ENGINE}${REBUILD}${MOVE}${RNG}${COLLIDE}
/**
 * createShooter({ width = 480, height = 270, spawnEvery = 1, seed = 1 }) → game
 *   game.world           — мир ECS (тесты кладут в него свои сущности)
 *   game.update(dt, input) — один шаг; input умеет isDown(code) и pressed(code). Если игра окончена — ничего не делать.
 *   game.stats()         → { score, lives, bullets, enemies, over }  (lives в начале 3, score 0)
 *
 * Мир (сущности и компоненты — как в задачах выше; у игрока Position, Size, Player, без Velocity):
 *   игрок  — Position { x: width/2 − 12, y: height − 30 }, Size { w: 24, h: 16 }, Player (компонент без данных)
 *   пуля   — Position, Size { w: 4, h: 8 }, Velocity { x: 0, y: −300 }, Team { side: 'bullet' }
 *   враг   — Position, Size { w: 16, h: 16 }, Velocity { x: 0, y: 60 }, Team { side: 'enemy' }, Health { hp: 2 }
 *
 * Порядок внутри update (порядок — часть правил игры!):
 *   1) игрок: ArrowLeft / ArrowRight — x −/+= 200 · dt, потом зажать x в [0, width − 24];
 *   2) если pressed('Space') — пуля: x = x игрока + 24/2 − 2, y = y игрока − 8;
 *   3) таймер += dt; пока таймер >= spawnEvery − 1e-9: таймер −= spawnEvery и появился враг —
 *      x = Math.floor(rnd() * (width − 16)), y = −16; rnd — makeRng(seed), берётся ровно один раз на врага;
 *   4) movementSystem(world, dt);
 *   5) score += 10 · collisionSystem(world, hash);   (hash — createSpatialHash(32), один на игру)
 *   6) уборка: пуля с y + h < 0 удаляется; враг с y > height удаляется и lives −= 1;
 *   7) lives <= 0 → over = true.
 * Готовые из прошлых задач: createWorld, createSpatialHash, rebuildHash, movementSystem, collisionSystem, makeRng.
 */
function createShooter({ width = 480, height = 270, spawnEvery = 1, seed = 1 } = {}) {
  const world = createWorld();
  return {
    world,
    update(dt, input) {},
    stats() {
      return { score: 0, lives: 3, bullets: 0, enemies: 0, over: false };
    },
  };
}
`,
  solution: `${PARTS}${ENGINE}${REBUILD}${MOVE}${RNG}${COLLIDE}${SHOOTER}`,
  demo: GAME_MAIN,
  tests: `
const inp = (down = [], pressed = []) => ({ isDown: (c) => down.includes(c), pressed: (c) => pressed.includes(c) });
const idle = inp();
const mk = (w, side, x, y, hp) => {
  const e = w.createEntity();
  w.addComponent(e, 'Position', { x, y });
  w.addComponent(e, 'Size', { w: side === 'bullet' ? 4 : 16, h: side === 'bullet' ? 8 : 16 });
  w.addComponent(e, 'Team', { side });
  if (hp) w.addComponent(e, 'Health', { hp });
  return e;
};
const playerPos = (g) => g.world.getComponent(g.world.query('Player')[0], 'Position');

it('в начале: игрок в центре снизу, жизни 3, счёт 0, ни пуль, ни врагов', () => {
  const g = createShooter({ spawnEvery: 1e9 });
  expect(g.stats()).toEqual({ score: 0, lives: 3, bullets: 0, enemies: 0, over: false });
  expect(playerPos(g)).toEqual({ x: 228, y: 240 });
});
it('стрелки двигают игрока на 200 px/с и не выпускают за поле', () => {
  const g = createShooter({ spawnEvery: 1e9 });
  g.update(0.1, inp(['ArrowLeft']));
  expect(playerPos(g).x).toBeCloseTo(208, 9);
  g.update(5, inp(['ArrowLeft']));
  expect(playerPos(g).x).toBe(0);
  g.update(5, inp(['ArrowRight']));
  expect(playerPos(g).x).toBe(456);
});
it('Space (pressed) — одна пуля над серединой игрока; зажатая клавиша без pressed — нет', () => {
  const g = createShooter({ spawnEvery: 1e9 });
  g.update(0.1, inp(['Space']));
  expect(g.stats().bullets).toBe(0);
  g.update(0.1, inp(['Space'], ['Space']));
  expect(g.stats().bullets).toBe(1);
  const b = g.world.query('Team').find((e) => g.world.getComponent(e, 'Team').side === 'bullet');
  const pos = g.world.getComponent(b, 'Position');
  expect(pos.x).toBe(238);
  expect(pos.y).toBeCloseTo(232 - 30, 9); // вылетела и в том же шаге пролетела 300 · 0.1
});
it('пуля, улетевшая за верхний край, удаляется', () => {
  const g = createShooter({ spawnEvery: 1e9 });
  g.update(0.1, inp([], ['Space']));
  g.update(0.5, idle); // y 202 → 52
  expect(g.stats().bullets).toBe(1);
  g.update(0.5, idle); // 52 → −98, y + h < 0
  expect(g.stats().bullets).toBe(0);
});
it('враги появляются раз в spawnEvery секунд; x в пределах поля', () => {
  const g = createShooter({ spawnEvery: 1 });
  g.update(0.5, idle);
  expect(g.stats().enemies).toBe(0);
  g.update(0.5, idle);
  expect(g.stats().enemies).toBe(1);
  g.update(2, idle);
  expect(g.stats().enemies).toBe(3);
  for (const e of g.world.query('Team')) {
    const x = g.world.getComponent(e, 'Position').x;
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThanOrEqual(464);
  }
});
it('новый враг: 16×16, hp 2, падает со скоростью 60; x у 50 врагов не выходит за поле', () => {
  const g = createShooter({ spawnEvery: 0.01 });
  g.update(0.5, idle);
  const list = g.world.query('Team');
  expect(list.length).toBe(50);
  for (const e of list) {
    expect(g.world.getComponent(e, 'Size')).toEqual({ w: 16, h: 16 });
    expect(g.world.getComponent(e, 'Health')).toEqual({ hp: 2 });
    expect(g.world.getComponent(e, 'Velocity')).toEqual({ x: 0, y: 60 });
    const p = g.world.getComponent(e, 'Position');
    expect(p.x).toBeLessThanOrEqual(464);
    expect(p.y).toBeCloseTo(-16 + 30, 9);
  }
});
it('одинаковый seed — одинаковые места появления врагов', () => {
  const xs = (seed) => {
    const g = createShooter({ spawnEvery: 1, seed });
    g.update(3, idle);
    return g.world.query('Team').map((e) => g.world.getComponent(e, 'Position').x);
  };
  expect(xs(5)).toEqual(xs(5));
  expect(xs(5)).not.toEqual(xs(6));
});
it('две пули убивают врага с hp 2: +10 очков, пули и враг исчезают', () => {
  const g = createShooter({ spawnEvery: 1e9 });
  mk(g.world, 'enemy', 100, 100, 2);
  mk(g.world, 'bullet', 102, 102);
  mk(g.world, 'bullet', 106, 104);
  g.update(0.001, idle);
  expect(g.stats()).toMatchObject({ score: 10, bullets: 0, enemies: 0, lives: 3 });
});
it('одна пуля только ранит: враг остаётся, очков нет', () => {
  const g = createShooter({ spawnEvery: 1e9 });
  mk(g.world, 'enemy', 100, 100, 2);
  mk(g.world, 'bullet', 102, 102);
  g.update(0.001, idle);
  expect(g.stats()).toMatchObject({ score: 0, bullets: 0, enemies: 1 });
});
it('враг, дошедший до низа, исчезает и отнимает жизнь', () => {
  const g = createShooter({ spawnEvery: 1e9 });
  mk(g.world, 'enemy', 100, 300, 2);
  g.update(0.01, idle);
  expect(g.stats()).toMatchObject({ lives: 2, enemies: 0, over: false });
});
it('три пропущенных врага — конец игры, дальше update ничего не делает', () => {
  const g = createShooter({ spawnEvery: 1e9 });
  for (let i = 0; i < 3; i++) mk(g.world, 'enemy', 20 * i, 300, 2);
  g.update(0.01, idle);
  expect(g.stats()).toMatchObject({ lives: 0, over: true });
  g.update(1, inp([], ['Space']));
  expect(g.stats().bullets).toBe(0);
  expect(g.stats().over).toBe(true);
});
`,
  hints: [
    'Мир создан: добавь игрока и заведи переменные score, lives, over и таймер. Два помощника spawnBullet и spawnEnemy сильно сократят update.',
    'Порядок шагов update — в комментарии, и он важен: пуля, созданная в шаге 2, в том же update ещё и двигается (шаг 4).',
    'Уборку (шаг 6) делай обходом query("Team") и смотри на side. Удалять внутри обхода можно — query вернул отдельный массив.',
  ],
  walkthrough: {
    steps: [
      { title: 'Сущности — набор компонентов', text: 'Игрок, пуля и враг не классы, а наборы: у игрока нет Velocity, поэтому movementSystem его не двигает (он двигается от клавиш), у пули нет Health, и она бьёт, но не получает ударов. Новый вид врага — ещё один набор.', code: `world.addComponent(b, 'Position', { x: ..., y: ... });\nworld.addComponent(b, 'Size', { w: 4, h: 8 });\nworld.addComponent(b, 'Velocity', { x: 0, y: -300 });\nworld.addComponent(b, 'Team', { side: 'bullet' });` },
      { title: 'Порядок систем', text: 'Ввод и появление новых → движение → столкновения → уборка → проверка конца. Столкновения после движения: иначе пуля попадёт в позицию прошлого шага. Уборка в самом конце: пуля, попавшая во врага в этом шаге, уже удалена коллизией, а улетевшая вверх — уборкой.' },
      { title: 'Деньги за убийство — снаружи системы', text: 'collisionSystem возвращает число убитых, а счёт считает игра: система не знает про очки, она лишь делает свою работу и сообщает итог. Завтра в игре появится «комбо» — и менять придётся только игру.', code: `score += 10 * collisionSystem(world, hash);` },
      { title: 'Таймер появления', text: 'Враг появляется не по счётчику кадров, а по накопленному времени шага: таймер += dt, пока таймер >= spawnEvery − 1e-9 — вычесть и создать. При большом dt (рывок) за один update может появиться несколько — как и в цикле с фиксированным шагом.', code: `timer += dt;\nwhile (timer >= spawnEvery - 1e-9) {\n  timer -= spawnEvery;\n  spawnEnemy();\n}` },
      { title: 'Конец игры', text: 'Когда lives дошли до нуля, ставим over = true, и на следующем update игра сразу выходит. Сцена конца в демо замечает это через stats().over и подменяет сцену игры — движок знает про сцены, а игра про них нет.' },
    ],
    mistakes: [
      'Класть игрока в ECS без Size — он выпадает из сетки, и пули летят сквозь него (в этой игре не страшно, но в следующей нет).',
      'Считать появление врага по числу кадров: на экране 144 Гц враги вылезают в 2,4 раза чаще.',
      'collisionSystem до movementSystem: столкновения идут с позициями прошлого шага, пуля «догоняет» врага на кадр позже.',
      'Читать rnd() два раза на врага (x и ещё что-то): тест «одинаковый seed» ломается при малейшей смене порядка вызовов.',
    ],
  },
});

// ---------- Предсказание и квизы ----------

export const frameEndPredict = predict({
  id: 'game-engine-endframe-predict',
  level: 'M',
  code: `
// Игрок нажал пробел перед первым кадром. Кадры содержат 0, 2 и 1 шаг соответственно.
function run(endAfterEachStep) {
  let pressed = true;
  const log = [];
  for (const steps of [0, 2, 1]) {
    for (let i = 0; i < steps; i++) {
      log.push(pressed ? 'Y' : '-');
      if (endAfterEachStep) pressed = false;
    }
    if (!endAfterEachStep) pressed = false;
  }
  return log.join('');
}
console.log('после шага: ' + run(true));
console.log('после кадра: ' + run(false));
`,
  expected: ['после шага: Y--', 'после кадра: ---'],
});

export const layersQuiz = quiz({
  id: 'game-engine-layers-quiz',
  level: 'M',
  question: 'Почему в движке разделены цикл, ввод, сцены, мир и сетка, а не лежат в одном большом объекте Game?',
  options: [
    { text: 'Каждый кирпич решает одну задачу и проверяется отдельно: цикл — тестом на dt, ввод — тестом на события, сетка — тестом на пары; их можно заменить по одному', correct: true, explain: 'Именно так в этом уроке: задачи 1–3 проверяются без игры и без холста, а потом собираются в шутер.' },
    { text: 'Сцены ничего не знают про время, а ввод — про сцены: пауза — это просто сцена, которая не передаёт шаг нижним', correct: true, explain: 'Граница «кто что знает» — главное, что даёт разделение. Паузу делают без флагов `if (paused)` в каждом месте.' },
    { text: 'Так быстрее работает: JavaScript быстрее выполняет код в нескольких объектах', explain: 'Нет, скорость тут ни при чём. Разделение — про понятность и замену частей.' },
    { text: 'Это требование браузера: requestAnimationFrame нельзя вызывать из одного объекта', explain: 'Ничего подобного: rAF можно вызвать откуда угодно. Разделение — решение автора, а не ограничение платформы.' },
  ],
});

export const orderQuiz = quiz({
  id: 'game-engine-order-quiz',
  level: 'S',
  question: 'В шутере столкновения посчитаны ДО движения, а уборка вылетевших пуль — ПЕРЕД столкновениями. Что может пойти не так?',
  options: [
    { text: 'Столкновения проверят позиции прошлого шага: пуля «попадёт» во врага на кадр позже, а при высокой скорости пролетит сквозь него', correct: true, explain: 'Система смотрит на то, что есть в мире на момент вызова. Пусть движение идёт первым — тогда столкновения видят текущие положения.' },
    { text: 'Пуля, вылетевшая за край и ещё не удалённая, один шаг участвует в столкновениях — «пуля из-за экрана» может убить врага', correct: true, explain: 'Порядок систем — часть правил. Для невидимой пули это ещё и несправедливо к игроку.' },
    { text: 'Ничего: порядок систем в ECS не важен, каждая работает сама по себе', explain: 'Важен: системы разделяют данные (Position читают и движение, и столкновения). В уроке 04 «гравитация → движение» давало путь 6, наоборот — 3.' },
    { text: 'Порядок важен только для рисования, для update — нет', explain: 'Наоборот: в update порядок меняет результат, а рисование — просто следствие состояния мира.' },
  ],
});
