import { exercise, playground, predict, quiz } from '../../src/data/types';

// Готовый мини-мир (решение задачи worldTask) — подставляется в песочницу и задачу про системы.
const WORLD = `
function createWorld() {
  let next = 0;
  const alive = new Set();
  const stores = new Map(); // имя компонента → Map(сущность → данные)
  const store = (name) => {
    let s = stores.get(name);
    if (!s) { s = new Map(); stores.set(name, s); }
    return s;
  };
  return {
    createEntity() { const e = next++; alive.add(e); return e; },
    destroyEntity(e) {
      if (!alive.delete(e)) return;
      for (const s of stores.values()) s.delete(e);
    },
    isAlive(e) { return alive.has(e); },
    addComponent(e, name, data = {}) {
      if (!alive.has(e)) throw new Error('сущность ' + e + ' не существует');
      store(name).set(e, data);
      return data;
    },
    removeComponent(e, name) { store(name).delete(e); },
    hasComponent(e, name) { return store(name).has(e); },
    getComponent(e, name) { return store(name).get(e); },
    query(...names) {
      const sets = names.map(store).sort((a, b) => a.size - b.size);
      const out = [];
      for (const e of sets[0].keys()) if (sets.every((s) => s.has(e))) out.push(e);
      return out;
    },
  };
}
`;

// ---------- Песочницы ----------

export const oopChest = playground({
  id: 'game-oop-chest',
  title: 'Иерархия классов: где поселить летающий стреляющий сундук?',
  env: 'game',
  code: `
// Обычная иерархия: всё — Entity, у живых — здоровье, у врагов — движение и стрельба.
class Entity {
  constructor(x, y, color) { this.x = x; this.y = y; this.color = color; }
  update(dt) {}
  draw() { ctx.fillStyle = this.color; ctx.fillRect(this.x - 10, this.y - 10, 20, 20); }
}
class Character extends Entity {
  constructor(x, y, color, hp) { super(x, y, color); this.hp = hp; }
}
class Enemy extends Character {
  constructor(x, y) { super(x, y, '#ef4444', 40); this.vx = 60; this.cooldown = 0; }
  update(dt) {
    this.x += this.vx * dt;                       // летает
    if (this.x < 30 || this.x > width - 30) this.vx = -this.vx;
    this.cooldown -= dt;                          // стреляет
    if (this.cooldown <= 0) { this.cooldown = 1; bullets.push({ x: this.x, y: this.y, vy: 160 }); }
  }
}
class Chest extends Entity {                       // сундук: не живой, не летает
  constructor(x, y) { super(x, y, '#eab308'); this.open = false; }
}

// Задача от гейм-дизайнера: «сундук-мимик — летает и стреляет, но открывается как сундук».
// Варианты: Mimic extends Enemy (и скопировать open из Chest)? Mimic extends Chest (и скопировать
// полёт и стрельбу из Enemy)? Поднять стрельбу в Entity (и сундуки, деревья начнут «уметь» стрелять)?
// Попробуй дописать класс Mimic — и посчитай, сколько кода пришлось скопировать.

const bullets = [];
const things = [new Enemy(80, 60), new Enemy(300, 110), new Chest(160, 220), new Chest(360, 220)];

runGame({
  update(dt) {
    for (const t of things) t.update(dt);
    for (const b of bullets) b.y += b.vy * dt;
    while (bullets.length && bullets[0].y > height) bullets.shift();
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    for (const t of things) t.draw();
    ctx.fillStyle = '#f8fafc';
    for (const b of bullets) ctx.fillRect(b.x - 2, b.y - 4, 4, 8);
    ctx.font = '13px sans-serif';
    ctx.fillText('красные — Enemy, жёлтые — Chest. Где Mimic?', 12, 20);
  },
});
`,
});

export const ecsPlay = playground({
  id: 'game-ecs-play',
  title: 'Тот же мир на ECS: мимик — это просто набор компонентов',
  env: 'game',
  code: `${WORLD}
// Мир — из задачи «Свой мини-ECS». Сущность — число, компоненты — данные, системы — функции.
const world = createWorld();

function spawn(parts) {
  const e = world.createEntity();
  for (const name in parts) world.addComponent(e, name, parts[name]);
  return e;
}

spawn({ Position: { x: 80, y: 60 },  Velocity: { x: 60, y: 0 },  Shooter: { every: 1, left: 0 }, Health: { hp: 40 }, Sprite: { color: '#ef4444' } });
spawn({ Position: { x: 300, y: 110 }, Velocity: { x: -60, y: 0 }, Shooter: { every: 1, left: 0.5 }, Health: { hp: 40 }, Sprite: { color: '#ef4444' } });
spawn({ Position: { x: 160, y: 220 }, Openable: { open: false }, Sprite: { color: '#eab308' } });
// Мимик: сундук + полёт + стрельба. Никаких новых классов — только другой набор компонентов.
spawn({ Position: { x: 360, y: 180 }, Openable: { open: false }, Velocity: { x: 90, y: 0 }, Shooter: { every: 0.6, left: 0 }, Sprite: { color: '#f59e0b' } });

// Нажми M — у сундука e2 появятся Velocity и Shooter прямо во время игры.
addEventListener('keydown', (ev) => {
  if (ev.code === 'KeyM' && world.isAlive(2) && !world.hasComponent(2, 'Velocity')) {
    world.addComponent(2, 'Velocity', { x: -80, y: 0 });
    world.addComponent(2, 'Shooter', { every: 0.8, left: 0 });
  }
});

// ---- Системы: каждая берёт только нужные компоненты ----
function movement(dt) {
  for (const e of world.query('Position', 'Velocity')) {
    const p = world.getComponent(e, 'Position'), v = world.getComponent(e, 'Velocity');
    p.x += v.x * dt;
    p.y += v.y * dt;
    if (p.x < 20 || p.x > width - 20) v.x = -v.x;          // отскок от краёв
  }
}
function shooting(dt) {
  for (const e of world.query('Position', 'Shooter')) {
    const s = world.getComponent(e, 'Shooter');
    s.left -= dt;
    if (s.left > 0) continue;
    s.left += s.every;
    const p = world.getComponent(e, 'Position');
    spawn({ Position: { x: p.x, y: p.y }, Velocity: { x: 0, y: 160 }, Lifetime: { left: 1.5 }, Sprite: { color: '#f8fafc', size: 4 } });
  }
}
function lifetime(dt) {
  for (const e of world.query('Lifetime')) {
    const l = world.getComponent(e, 'Lifetime');
    l.left -= dt;
    if (l.left <= 0) world.destroyEntity(e);   // query вернул копию списка — удалять можно
  }
}
function render() {
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  for (const e of world.query('Position', 'Sprite')) {
    const p = world.getComponent(e, 'Position'), s = world.getComponent(e, 'Sprite');
    const r = (s.size || 20) / 2;
    ctx.fillStyle = s.color;
    ctx.fillRect(p.x - r, p.y - r, r * 2, r * 2);
  }
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px sans-serif';
  ctx.fillText('Position+Velocity: ' + world.query('Position', 'Velocity').length +
    ' · Shooter: ' + world.query('Shooter').length + ' · Lifetime: ' + world.query('Lifetime').length +
    ' · M — оживить сундук', 12, 20);
}

runGame({
  update(dt) { shooting(dt); movement(dt); lifetime(dt); },
  draw: render,
});
`,
});

export const soaPlay = playground({
  id: 'game-soa-particles',
  title: 'Структура массивов: 3000 частиц в Float32Array',
  env: 'game',
  code: `
// Частицы без объектов: каждое поле — свой типизированный массив, частица — номер.
const MAX = 3000;
const x = new Float32Array(MAX), y = new Float32Array(MAX);
const vx = new Float32Array(MAX), vy = new Float32Array(MAX);
const life = new Float32Array(MAX);
let count = 0; // живые — это индексы 0 … count-1, без дыр

function spawn(px, py) {
  if (count === MAX) return;
  const i = count++;
  const a = Math.random() * Math.PI * 2, s = 40 + Math.random() * 160;
  x[i] = px; y[i] = py; vx[i] = Math.cos(a) * s; vy[i] = Math.sin(a) * s - 120; life[i] = 1 + Math.random() * 2;
}

function kill(i) {               // swap-remove: последняя живая встаёт на место i
  const last = --count;
  x[i] = x[last]; y[i] = y[last]; vx[i] = vx[last]; vy[i] = vy[last]; life[i] = life[last];
}

runGame({
  update(dt) {
    for (let k = 0; k < 40; k++) spawn(mouse.down ? mouse.x : width / 2, mouse.down ? mouse.y : height / 3);
    for (let i = count - 1; i >= 0; i--) {   // с конца: kill(i) переносит сюда уже проверенную частицу
      vy[i] += 300 * dt;
      x[i] += vx[i] * dt;
      y[i] += vy[i] * dt;
      life[i] -= dt;
      if (life[i] <= 0 || y[i] > height) kill(i);
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#f97316';
    for (let i = 0; i < count; i++) ctx.fillRect(x[i], y[i], 2, 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('частиц: ' + count + ' из ' + MAX + ' · зажми мышь — фонтан в точке курсора', 12, 20);
  },
});
`,
});

// ---------- Задачи ----------

export const maskTask = exercise({
  id: 'game-ecs-mask',
  title: 'Битовые маски компонентов',
  level: 'J',
  starter: `
// У каждого компонента — свой бит. Маска сущности — какие компоненты у неё есть.
const Position = 1, Velocity = 2, Health = 4, Sprite = 8;

/** Маска из набора компонентов: maskOf(Position, Sprite) === 9. */
function maskOf(...components) {
  return 0;
}

/** Есть ли у сущности ВСЕ компоненты запроса. */
function matches(entityMask, queryMask) {
  return false;
}

/** Есть все из all и нет ни одного из none (запрос «с Health, но без Velocity»). */
function matchesNot(entityMask, all, none) {
  return false;
}

/** Добавить компонент в маску / убрать из маски. */
function withComponent(mask, c) {
  return mask;
}
function withoutComponent(mask, c) {
  return mask;
}
`,
  solution: `
const Position = 1, Velocity = 2, Health = 4, Sprite = 8;

function maskOf(...components) {
  return components.reduce((m, c) => m | c, 0);
}

function matches(entityMask, queryMask) {
  return (entityMask & queryMask) === queryMask;
}

function matchesNot(entityMask, all, none) {
  return matches(entityMask, all) && (entityMask & none) === 0;
}

function withComponent(mask, c) {
  return mask | c;
}
function withoutComponent(mask, c) {
  return mask & ~c;
}
`,
  tests: `
it('maskOf складывает биты', () => {
  expect(maskOf(Position, Sprite)).toBe(9);
  expect(maskOf(Position, Velocity, Health, Sprite)).toBe(15);
  expect(maskOf()).toBe(0);
});
it('maskOf не ломается от повтора компонента', () => {
  expect(maskOf(Position, Position)).toBe(1);
});
it('matches: нужны все компоненты, лишние не мешают', () => {
  const player = maskOf(Position, Velocity, Health, Sprite);
  const tree = maskOf(Position, Sprite);
  const move = maskOf(Position, Velocity);
  expect(matches(player, move)).toBe(true);
  expect(matches(tree, move)).toBe(false);
  expect(matches(maskOf(Velocity), move)).toBe(false);
});
it('matches: пустой запрос подходит всем', () => {
  expect(matches(0, 0)).toBe(true);
  expect(matches(13, 0)).toBe(true);
});
it('matchesNot: с Health, без Velocity', () => {
  const chest = maskOf(Position, Health, Sprite);
  const enemy = maskOf(Position, Velocity, Health, Sprite);
  expect(matchesNot(chest, Health, Velocity)).toBe(true);
  expect(matchesNot(enemy, Health, Velocity)).toBe(false);
  expect(matchesNot(maskOf(Sprite), Health, Velocity)).toBe(false);
});
it('добавить и убрать компонент', () => {
  expect(withComponent(maskOf(Position), Velocity)).toBe(3);
  expect(withComponent(3, Velocity)).toBe(3);
  expect(withoutComponent(15, Velocity)).toBe(13);
  expect(withoutComponent(13, Velocity)).toBe(13);
});
`,
  hints: [
    '`|` (ИЛИ) ставит биты, `&` (И) оставляет только общие биты, `~` переворачивает все биты.',
    'Сущность подходит, если после `entityMask & queryMask` остались все биты запроса — то есть получилось ровно `queryMask`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Бит на компонент', text: 'Position = 1 (0001), Velocity = 2 (0010), Health = 4 (0100), Sprite = 8 (1000). Каждый компонент — отдельный разряд, поэтому набор компонентов — одно число.' },
      { title: 'Собрать маску', text: 'ИЛИ ставит биты: 0001 | 1000 = 1001 = 9. Повтор не страшен: 1 | 1 = 1 (сложение дало бы 2 — это уже Velocity!).', code: `return components.reduce((m, c) => m | c, 0);` },
      { title: 'Проверить запрос', text: 'Игрок 1111, запрос «движение» 0011: 1111 & 0011 = 0011 — равно запросу, подходит. Дерево 1001 & 0011 = 0001 — не равно, не хватает Velocity. Сравнение с `!== 0` было бы ошибкой: оно спрашивает «есть ли хоть один», а не «есть ли все».', code: `return (entityMask & queryMask) === queryMask;` },
      { title: 'Исключения и снятие', text: '`(mask & none) === 0` — ни одного запрещённого бита. Снять бит: И с перевёрнутой маской: 1111 & ~0010 = 1111 & 1101 = 1101 = 13.', code: `return matches(entityMask, all) && (entityMask & none) === 0;\n// ...\nreturn mask & ~c;` },
    ],
    mistakes: [
      '`(entityMask & queryMask) !== 0` — подходит сущность с любым одним компонентом из запроса.',
      'Складывать маски `+` вместо `|`: повтор компонента ломает число.',
      'Снимать бит вычитанием: `13 - 2 = 11` — у сущности без Velocity «появился» Velocity и пропал Health.',
    ],
  },
});

export const soaTask = exercise({
  id: 'game-ecs-soa',
  title: 'Массив объектов → структура массивов',
  level: 'J',
  starter: `
/**
 * toSoA(list) превращает массив объектов { x, y, vx, vy } в «структуру массивов»:
 *   { count, x: Float32Array, y: Float32Array, vx: Float32Array, vy: Float32Array }
 * Длина каждого массива = list.length, count = list.length.
 */
function toSoA(list) {
  return { count: 0, x: [], y: [], vx: [], vy: [] };
}

/** Сдвинуть первые s.count частиц: x += vx·dt, y += vy·dt. Остальные ячейки (запас) не трогать. */
function moveAll(s, dt) {
}
`,
  solution: `
function toSoA(list) {
  const n = list.length;
  const s = { count: n, x: new Float32Array(n), y: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n) };
  for (let i = 0; i < n; i++) {
    const o = list[i];
    s.x[i] = o.x; s.y[i] = o.y; s.vx[i] = o.vx; s.vy[i] = o.vy;
  }
  return s;
}

function moveAll(s, dt) {
  for (let i = 0; i < s.count; i++) {
    s.x[i] += s.vx[i] * dt;
    s.y[i] += s.vy[i] * dt;
  }
}
`,
  tests: `
const list = [{ x: 1, y: 2, vx: 10, vy: 0 }, { x: 5, y: 5, vx: 0, vy: -20 }, { x: 0, y: 0, vx: 4, vy: 4 }];
it('поля — Float32Array нужной длины, count = число объектов', () => {
  const s = toSoA(list);
  expect(s.count).toBe(3);
  for (const k of ['x', 'y', 'vx', 'vy']) {
    expect(s[k]).toBeInstanceOf(Float32Array);
    expect(s[k].length).toBe(3);
  }
});
it('значения по индексам', () => {
  const s = toSoA(list);
  expect([...s.x]).toEqual([1, 5, 0]);
  expect([...s.vy]).toEqual([0, -20, 4]);
});
it('moveAll сдвигает на скорость × dt', () => {
  const s = toSoA(list);
  moveAll(s, 0.5);
  expect([...s.x]).toEqual([6, 5, 2]);
  expect([...s.y]).toEqual([2, -5, 2]);
});
it('moveAll не трогает запас за count', () => {
  const s = toSoA(list);
  s.count = 2;
  moveAll(s, 1);
  expect(s.x[2]).toBe(0);
  expect(s.x[0]).toBe(11);
});
it('Float32 хранит приближение: 0.1 превращается в 0.10000000149…', () => {
  const s = toSoA([{ x: 0.1, y: 0, vx: 0, vy: 0 }]);
  expect(s.x[0]).not.toBe(0.1);
  expect(s.x[0]).toBeCloseTo(0.1, 7);
});
`,
  hints: ['`new Float32Array(n)` — массив из n нулей. Заполнить в одном цикле по `list`.', 'В `moveAll` цикл до `s.count`, а не до `s.x.length`.'],
  walkthrough: {
    steps: [
      { title: 'Повернуть таблицу', text: 'В массиве объектов строка — частица, в SoA строка — поле. Частица номер i — это `x[i]`, `y[i]`, `vx[i]`, `vy[i]` в четырёх массивах.' },
      { title: 'Типизированные массивы', text: '`Float32Array` — числа по 4 байта подряд в одном куске памяти, без объектов и указателей. Под капотом это `ArrayBuffer`: 3 частицы × 4 поля × 4 байта = 48 байт.', code: `const s = { count: n, x: new Float32Array(n), y: new Float32Array(n), vx: new Float32Array(n), vy: new Float32Array(n) };` },
      { title: 'Система движения', text: 'Цикл по индексу читает `x`, `vx` подряд — процессор подгружает соседние числа заранее. Граница — `count`: массивы обычно берут с запасом, живые частицы — первые `count`.', code: `for (let i = 0; i < s.count; i++) {\n  s.x[i] += s.vx[i] * dt;\n  s.y[i] += s.vy[i] * dt;\n}` },
    ],
    mistakes: [
      'Цикл до `s.x.length` — двигаются «мёртвые» ячейки запаса.',
      'Ждать точного 0.1 из Float32Array: точность ~7 значащих цифр. Для координат хватает, для денег и счётчиков времени за часы игры — нет.',
    ],
  },
});

export const worldTask = exercise({
  id: 'game-ecs-world',
  title: '🔧 Свой мини-ECS: сущности, компоненты, запросы',
  level: 'M',
  env: 'game',
  starter: `
/**
 * createWorld() — мир ECS:
 *  createEntity()                → новый номер сущности: 0, 1, 2… (номера не переиспользуются)
 *  destroyEntity(e)              → убрать сущность и все её компоненты (повторный вызов — ничего)
 *  isAlive(e)                    → жива ли сущность
 *  addComponent(e, name, data)   → прикрепить данные (по умолчанию {}), вернуть data;
 *                                  мёртвой или несуществующей сущности — ошибка
 *  removeComponent(e, name), hasComponent(e, name), getComponent(e, name) → данные или undefined
 *  query(...names)               → массив сущностей, у которых есть ВСЕ компоненты names
 */
function createWorld() {
  return {};
}
`,
  solution: WORLD,
  demo: `
const world = createWorld();
for (let i = 0; i < 40; i++) {
  const e = world.createEntity();
  world.addComponent(e, 'Position', { x: Math.random() * width, y: Math.random() * height });
  if (i % 3) world.addComponent(e, 'Velocity', { x: (Math.random() - 0.5) * 200, y: (Math.random() - 0.5) * 200 });
  world.addComponent(e, 'Sprite', { color: i % 3 ? '#38bdf8' : '#eab308' });
}
runGame({
  update(dt) {
    for (const e of world.query('Position', 'Velocity')) {
      const p = world.getComponent(e, 'Position'), v = world.getComponent(e, 'Velocity');
      p.x += v.x * dt; p.y += v.y * dt;
      if (p.x < 0 || p.x > width) v.x = -v.x;
      if (p.y < 0 || p.y > height) v.y = -v.y;
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    for (const e of world.query('Position', 'Sprite')) {
      const p = world.getComponent(e, 'Position');
      ctx.fillStyle = world.getComponent(e, 'Sprite').color;
      ctx.fillRect(p.x - 5, p.y - 5, 10, 10);
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('движутся (Position+Velocity): ' + world.query('Position', 'Velocity').length + ' · стоят: жёлтые', 12, 20);
  },
});
`,
  tests: `
const sorted = (a) => [...a].sort((x, y) => x - y);
it('номера сущностей идут подряд с нуля', () => {
  const w = createWorld();
  expect([w.createEntity(), w.createEntity(), w.createEntity()]).toEqual([0, 1, 2]);
});
it('addComponent возвращает данные, getComponent — те же самые', () => {
  const w = createWorld();
  const e = w.createEntity();
  const p = w.addComponent(e, 'Position', { x: 1, y: 2 });
  expect(w.getComponent(e, 'Position')).toBe(p);
  expect(w.hasComponent(e, 'Position')).toBe(true);
  expect(w.getComponent(e, 'Velocity')).toBeUndefined();
});
it('компонент без данных — пустой объект', () => {
  const w = createWorld();
  const e = w.createEntity();
  expect(w.addComponent(e, 'Player')).toEqual({});
});
it('query: только сущности со всеми компонентами', () => {
  const w = createWorld();
  const [a, b, c] = [w.createEntity(), w.createEntity(), w.createEntity()];
  w.addComponent(a, 'Position'); w.addComponent(a, 'Velocity');
  w.addComponent(b, 'Position');
  w.addComponent(c, 'Velocity'); w.addComponent(c, 'Position'); w.addComponent(c, 'Sprite');
  expect(sorted(w.query('Position', 'Velocity'))).toEqual([a, c]);
  expect(sorted(w.query('Position'))).toEqual([a, b, c]);
  expect(w.query('Sprite', 'Velocity')).toEqual([c]);
  expect(w.query('Health')).toEqual([]);
});
it('removeComponent убирает сущность из запроса', () => {
  const w = createWorld();
  const e = w.createEntity();
  w.addComponent(e, 'Position'); w.addComponent(e, 'Velocity');
  w.removeComponent(e, 'Velocity');
  expect(w.query('Position', 'Velocity')).toEqual([]);
  expect(w.query('Position')).toEqual([e]);
});
it('destroyEntity убирает все компоненты; номер не переиспользуется', () => {
  const w = createWorld();
  const e = w.createEntity();
  w.addComponent(e, 'Position'); w.addComponent(e, 'Health', { hp: 3 });
  w.destroyEntity(e);
  w.destroyEntity(e);
  expect(w.isAlive(e)).toBe(false);
  expect(w.query('Position')).toEqual([]);
  expect(w.getComponent(e, 'Health')).toBeUndefined();
  expect(w.createEntity()).toBe(1);
});
it('компонент мёртвой сущности — ошибка', () => {
  const w = createWorld();
  const e = w.createEntity();
  w.destroyEntity(e);
  expect(() => w.addComponent(e, 'Position')).toThrow();
  expect(() => w.addComponent(99, 'Position')).toThrow();
});
it('query возвращает новый массив: удалять сущности во время обхода безопасно', () => {
  const w = createWorld();
  for (let i = 0; i < 5; i++) w.addComponent(w.createEntity(), 'Bullet');
  for (const e of w.query('Bullet')) w.destroyEntity(e);
  expect(w.query('Bullet')).toEqual([]);
});
`,
  hints: [
    'Храни компоненты «по типу»: `Map` имя компонента → `Map` сущность → данные. Тогда `query` — пересечение нескольких `Map`.',
    'В `query` начни с самого маленького хранилища и для каждой его сущности проверь `has` в остальных — так меньше работы.',
    'Живые сущности — в `Set`; `destroyEntity` удаляет номер из `Set` и из каждого хранилища.',
  ],
  walkthrough: {
    steps: [
      { title: 'Сущность — просто номер', text: 'Счётчик `next` выдаёт 0, 1, 2… У сущности нет полей и методов — это ключ, по которому лежат компоненты. Живые номера — в `Set`, чтобы ловить обращение к удалённой.', code: `let next = 0;\nconst alive = new Set();\n// createEntity() { const e = next++; alive.add(e); return e; }` },
      { title: 'Хранилище на тип компонента', text: 'Не «объект сущности со всеми полями», а «все Position вместе». Это и есть поворот ECS: данные сгруппированы по типу, а система берёт только свои типы.', code: `const stores = new Map(); // 'Position' → Map(e → { x, y })` },
      { title: 'Запрос = пересечение', text: 'Сортируем хранилища по размеру, идём по самому маленькому и проверяем остальные. Пуль 1000, а Shooter у 3 сущностей — запрос Position+Shooter сделает 3 проверки, а не 1000.', code: `const sets = names.map(store).sort((a, b) => a.size - b.size);\nfor (const e of sets[0].keys()) if (sets.every((s) => s.has(e))) out.push(e);` },
      { title: 'Удаление', text: '`destroyEntity` чистит все хранилища. `query` возвращает новый массив, поэтому система может удалять сущности прямо в цикле — она идёт по копии, а не по живому `Map`.' },
    ],
    mistakes: [
      'Хранить компоненты в объекте сущности (`entity.Position`) — получится «объект с полями», запрос придётся делать перебором всех сущностей.',
      'Возвращать из `query` итератор по живому `Map` и удалять в цикле — результат зависит от реализации обхода.',
      'Переиспользовать номер сразу после удаления — старые ссылки на сущность (цель ракеты) начнут указывать на чужую. В настоящих ECS к номеру добавляют «поколение» (версию).',
    ],
  },
});

export const systemsTask = exercise({
  id: 'game-ecs-systems',
  title: 'Системы: движение, гравитация, время жизни',
  level: 'M',
  env: 'game',
  starter: `${WORLD}
// Мир выше — готовый (из прошлой задачи). Напиши системы — функции над запросами.

/** Position += Velocity × dt — у всех, у кого есть оба. */
function movementSystem(world, dt) {
}

/** Velocity.y += Gravity.g × dt — только у тех, у кого есть Velocity и Gravity. */
function gravitySystem(world, dt) {
}

/** Lifetime.left -= dt; если стало ≤ 0 — удалить сущность. */
function lifetimeSystem(world, dt) {
}
`,
  solution: `${WORLD}
function movementSystem(world, dt) {
  for (const e of world.query('Position', 'Velocity')) {
    const p = world.getComponent(e, 'Position');
    const v = world.getComponent(e, 'Velocity');
    p.x += v.x * dt;
    p.y += v.y * dt;
  }
}

function gravitySystem(world, dt) {
  for (const e of world.query('Velocity', 'Gravity')) {
    world.getComponent(e, 'Velocity').y += world.getComponent(e, 'Gravity').g * dt;
  }
}

function lifetimeSystem(world, dt) {
  for (const e of world.query('Lifetime')) {
    const l = world.getComponent(e, 'Lifetime');
    l.left -= dt;
    if (l.left <= 0) world.destroyEntity(e);
  }
}
`,
  demo: `
const world = createWorld();
runGame({
  update(dt) {
    for (let k = 0; k < 3; k++) {
      const e = world.createEntity();
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.8, s = 220 + Math.random() * 80;
      world.addComponent(e, 'Position', { x: width / 2, y: height - 10 });
      world.addComponent(e, 'Velocity', { x: Math.cos(a) * s, y: Math.sin(a) * s });
      world.addComponent(e, 'Gravity', { g: 400 });
      world.addComponent(e, 'Lifetime', { left: 1.2 + Math.random() * 0.6 });
    }
    gravitySystem(world, dt);
    movementSystem(world, dt);
    lifetimeSystem(world, dt);
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#38bdf8';
    for (const e of world.query('Position')) {
      const p = world.getComponent(e, 'Position');
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('живых частиц: ' + world.query('Lifetime').length, 12, 20);
  },
});
`,
  tests: `
function setup() {
  const w = createWorld();
  const ball = w.createEntity();
  w.addComponent(ball, 'Position', { x: 0, y: 0 });
  w.addComponent(ball, 'Velocity', { x: 10, y: 0 });
  w.addComponent(ball, 'Gravity', { g: 100 });
  const rock = w.createEntity();
  w.addComponent(rock, 'Position', { x: 50, y: 50 });
  w.addComponent(rock, 'Gravity', { g: 100 });
  const arrow = w.createEntity();
  w.addComponent(arrow, 'Position', { x: 0, y: 0 });
  w.addComponent(arrow, 'Velocity', { x: 0, y: 20 });
  return { w, ball, rock, arrow };
}
it('movementSystem двигает только сущности с Position и Velocity', () => {
  const { w, ball, rock, arrow } = setup();
  movementSystem(w, 0.5);
  expect(w.getComponent(ball, 'Position')).toEqual({ x: 5, y: 0 });
  expect(w.getComponent(arrow, 'Position')).toEqual({ x: 0, y: 10 });
  expect(w.getComponent(rock, 'Position')).toEqual({ x: 50, y: 50 });
});
it('gravitySystem меняет скорость только у тех, у кого есть Gravity', () => {
  const { w, ball, arrow } = setup();
  gravitySystem(w, 0.1);
  expect(w.getComponent(ball, 'Velocity').y).toBeCloseTo(10, 9);
  expect(w.getComponent(arrow, 'Velocity').y).toBe(20);
});
it('три шага «гравитация → движение» по 0.1 с', () => {
  const { w, ball } = setup();
  for (let i = 0; i < 3; i++) { gravitySystem(w, 0.1); movementSystem(w, 0.1); }
  // скорость 10, 20, 30 → путь 1 + 2 + 3 = 6
  expect(w.getComponent(ball, 'Position').y).toBeCloseTo(6, 9);
  expect(w.getComponent(ball, 'Position').x).toBeCloseTo(3, 9);
});
it('lifetimeSystem уменьшает время и удаляет на нуле', () => {
  const w = createWorld();
  const a = w.createEntity(), b = w.createEntity(), c = w.createEntity();
  w.addComponent(a, 'Lifetime', { left: 0.25 });
  w.addComponent(b, 'Lifetime', { left: 0.5 });
  w.addComponent(c, 'Position', { x: 0, y: 0 });
  lifetimeSystem(w, 0.25);
  expect(w.isAlive(a)).toBe(false);
  expect(w.isAlive(b)).toBe(true);
  expect(w.getComponent(b, 'Lifetime').left).toBeCloseTo(0.25, 9);
  expect(w.isAlive(c)).toBe(true);
});
it('lifetimeSystem удаляет все истёкшие за один вызов', () => {
  const w = createWorld();
  for (let i = 0; i < 6; i++) w.addComponent(w.createEntity(), 'Lifetime', { left: i % 2 ? 1 : 0.1 });
  lifetimeSystem(w, 0.2);
  expect(w.query('Lifetime').length).toBe(3);
});
`,
  hints: [
    'Каждая система — один цикл `for (const e of world.query(...))` и `getComponent` нужных компонентов.',
    'Удалять в `lifetimeSystem` можно прямо в цикле: `query` вернул отдельный массив.',
  ],
  walkthrough: {
    steps: [
      { title: 'Система = запрос + цикл', text: 'Системе всё равно, игрок это, пуля или сундук. Она спрашивает «у кого есть Position и Velocity» и работает только с этими данными.', code: `for (const e of world.query('Position', 'Velocity')) {\n  const p = world.getComponent(e, 'Position');\n  const v = world.getComponent(e, 'Velocity');\n  p.x += v.x * dt;\n  p.y += v.y * dt;\n}` },
      { title: 'Поведение — через наличие компонента', text: 'Камень с Gravity, но без Velocity не падает: gravitySystem его не берёт (нечего ускорять). Стрела без Gravity летит прямо. Чтобы стрела начала падать, достаточно добавить ей Gravity — ни одного нового класса.' },
      { title: 'Порядок систем', text: 'Сначала гравитация, потом движение: скорость 10 → 20 → 30, путь 1 + 2 + 3 = 6. Наоборот было бы 0 + 1 + 2 = 3. Порядок систем — часть правил игры, его задают явно.' },
      { title: 'Удаление', text: 'Время жизни кончилось — `destroyEntity`. Безопасно, потому что цикл идёт по копии списка из `query`.', code: `l.left -= dt;\nif (l.left <= 0) world.destroyEntity(e);` },
    ],
    mistakes: [
      'Проверять `if (world.hasComponent(e, ...))` внутри цикла по всем сущностям — это перебор, запрос для этого и нужен.',
      '`l.left < 0` вместо `<= 0` — частица живёт лишний кадр с нулевым временем.',
    ],
  },
});

export const removeLoopBug = exercise({
  id: 'game-ecs-remove-loop',
  title: 'Пули-призраки: удаление во время обхода',
  kind: 'bug',
  level: 'M',
  env: 'game',
  starter: `
// Пули лежат в массиве. Удаление — swap-remove: последняя пуля встаёт на место удалённой, хвост
// укорачивается на 1 — без сдвига всего массива. Но после removeDead иногда остаются пули с life <= 0,
// а onRemove (взрыв, звук) вызывается не для всех.
function removeDead(bullets, onRemove) {
  for (let i = 0; i < bullets.length; i++) {
    if (bullets[i].life <= 0) {
      onRemove(bullets[i]);
      bullets[i] = bullets[bullets.length - 1];
      bullets.pop();
    }
  }
}
`,
  solution: `
function removeDead(bullets, onRemove) {
  for (let i = bullets.length - 1; i >= 0; i--) {
    if (bullets[i].life <= 0) {
      onRemove(bullets[i]);
      bullets[i] = bullets[bullets.length - 1];
      bullets.pop();
    }
  }
}
`,
  demo: `
const bullets = [];
let booms = 0, t = 0;
runGame({
  update(dt) {
    t += dt;
    if (bullets.length < 60) bullets.push({ x: 20, y: 30 + Math.random() * (height - 60), life: 0.4 + Math.random() * 1.2 });
    for (const b of bullets) if (b.life > 0) { b.x += 260 * dt; b.life -= dt; }
    removeDead(bullets, () => booms++);
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    let ghosts = 0;
    for (const b of bullets) {
      if (b.life <= 0) ghosts++;
      ctx.fillStyle = b.life <= 0 ? '#ef4444' : '#f97316';
      ctx.fillRect(b.x - 4, b.y - 2, 8, 4);
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('взрывов: ' + booms + ' · призраков (красные, life <= 0): ' + ghosts, 12, 20);
  },
});
`,
  tests: `
const mk = (s) => s.split('').map((c, i) => ({ id: i, life: c === 'x' ? 0 : 1 }));
function run(s) {
  const list = mk(s);
  const removed = [];
  removeDead(list, (b) => removed.push(b.id));
  return { left: list.map((b) => b.id).sort((a, b) => a - b), removed: removed.sort((a, b) => a - b) };
}
it('две мёртвые подряд', () => {
  expect(run('.xx.')).toEqual({ left: [0, 3], removed: [1, 2] });
});
it('мёртвая последняя переезжает на место мёртвой', () => {
  expect(run('x.x')).toEqual({ left: [1], removed: [0, 2] });
});
it('все мёртвые', () => {
  expect(run('xxxx')).toEqual({ left: [], removed: [0, 1, 2, 3] });
});
it('живые не трогаются', () => {
  expect(run('...')).toEqual({ left: [0, 1, 2], removed: [] });
});
it('onRemove вызывается ровно один раз на пулю', () => {
  const list = mk('x.xx.x');
  let calls = 0;
  removeDead(list, () => calls++);
  expect(calls).toBe(4);
  expect(list.every((b) => b.life > 0)).toBe(true);
});
it('без splice: массив меняется на месте, хвост не сдвигается', () => {
  const list = mk('.x.x.');
  list.splice = () => { throw new Error('splice сдвигает весь хвост — это O(n) на каждое удаление'); };
  removeDead(list, () => {});
  expect(list.length).toBe(3);
});
`,
  hints: [
    'Проследи на `[мёртвая, живая, мёртвая]`: i = 0 — удалили, на место 0 встала последняя (тоже мёртвая). Что дальше делает цикл?',
    'После swap-remove на месте i новый элемент, а цикл уже делает i++. Обход с конца решает это: на место i приезжает элемент, который уже проверен.',
  ],
  walkthrough: {
    steps: [
      { title: 'Где ошибка', text: 'Swap-remove кладёт на место i последний элемент. Цикл сразу делает i++ и этот элемент не проверяет. Если последний тоже мёртвый — он остаётся призраком.' },
      { title: 'На числах', text: '`x . x` (0 и 2 мёртвые). i = 0: мёртвая 0 → на её место встаёт 2, массив `2 .`; i = 1: живая 1. Конец. Пуля 2 мертва, но осталась, и onRemove для неё не вызван.' },
      { title: 'Обход с конца', text: 'Идём от последнего к первому. На место i приезжает элемент из хвоста — с индексом больше i, то есть уже проверенный. Ни один не пропущен, ни один не проверен дважды.', code: `for (let i = bullets.length - 1; i >= 0; i--) {` },
      { title: 'Как ещё', text: 'Не делать i++ после удаления (`else i++` в `while`); или собрать мёртвые в список и удалить после цикла (так делают ECS: «отложенное удаление», `commandBuffer`). miniplex в README прямо пишет, что `for...of` по запросу идёт с конца, чтобы удалять в цикле было безопасно.' },
    ],
    mistakes: [
      '`splice(i, 1)` — правильно, но каждое удаление сдвигает весь хвост: 1000 пуль, 100 удалений — до 100 000 сдвигов за кадр.',
      '`filter` в новый массив — правильно, но создаёт новый массив каждый кадр (работа сборщику мусора) и ломает ссылки на старый массив у других систем.',
      'Обход с конца и `splice` — работает, но тоже сдвигает хвост.',
    ],
  },
});

export const sparseSetTask = exercise({
  id: 'game-ecs-sparse-set',
  title: 'Sparse set: плотные данные без дыр',
  level: 'M',
  starter: `
/**
 * createSparseSet() — хранилище одного компонента, как в EnTT:
 *   dense  — номера сущностей подряд, без дыр (по нему идут системы)
 *   values — данные компонента, values[i] принадлежит dense[i]
 *   sparse — sparse[сущность] = индекс в dense
 * Методы: add(e, value) (повторный add — заменить значение), has(e), get(e) (или undefined),
 * remove(e) (swap-remove; вернуть true, если удалили), size (свойство-геттер).
 */
function createSparseSet() {
  const sparse = [];
  const dense = [];
  const values = [];
  return {
    dense,
    values,
    get size() { return 0; },
    has(e) { return false; },
    add(e, value) {},
    get(e) { return undefined; },
    remove(e) { return false; },
  };
}
`,
  solution: `
function createSparseSet() {
  const sparse = [];
  const dense = [];
  const values = [];
  const has = (e) => {
    const i = sparse[e];
    return i !== undefined && i < dense.length && dense[i] === e;
  };
  return {
    dense,
    values,
    get size() { return dense.length; },
    has,
    add(e, value) {
      if (has(e)) { values[sparse[e]] = value; return; }
      sparse[e] = dense.length;
      dense.push(e);
      values.push(value);
    },
    get(e) { return has(e) ? values[sparse[e]] : undefined; },
    remove(e) {
      if (!has(e)) return false;
      const i = sparse[e];
      const last = dense.length - 1;
      const moved = dense[last];
      dense[i] = moved;
      values[i] = values[last];
      sparse[moved] = i;
      dense.pop();
      values.pop();
      return true;
    },
  };
}
`,
  tests: `
it('add/get/has/size', () => {
  const s = createSparseSet();
  s.add(5, 'a'); s.add(2, 'b'); s.add(9, 'c');
  expect(s.size).toBe(3);
  expect([...s.dense]).toEqual([5, 2, 9]);
  expect(s.get(2)).toBe('b');
  expect(s.has(9)).toBe(true);
  expect(s.has(3)).toBe(false);
  expect(s.get(3)).toBeUndefined();
});
it('повторный add заменяет значение, не дублирует', () => {
  const s = createSparseSet();
  s.add(1, 'a'); s.add(1, 'b');
  expect(s.size).toBe(1);
  expect(s.get(1)).toBe('b');
});
it('remove — swap-remove: последний встаёт на место удалённого', () => {
  const s = createSparseSet();
  [0, 1, 2, 3].forEach((e) => s.add(e, 'v' + e));
  expect(s.remove(1)).toBe(true);
  expect([...s.dense]).toEqual([0, 3, 2]);
  expect([...s.values]).toEqual(['v0', 'v3', 'v2']);
  expect(s.get(3)).toBe('v3');
});
it('remove последнего и отсутствующего', () => {
  const s = createSparseSet();
  s.add(4, 'x'); s.add(7, 'y');
  expect(s.remove(7)).toBe(true);
  expect(s.remove(7)).toBe(false);
  expect(s.remove(100)).toBe(false);
  expect([...s.dense]).toEqual([4]);
});
it('устаревшая запись в sparse не обманывает has', () => {
  const s = createSparseSet();
  s.add(0, 'a'); s.add(1, 'b'); s.add(2, 'c');
  s.remove(0);              // sparse[0] всё ещё 0, но dense[0] теперь 2
  expect(s.has(0)).toBe(false);
  expect(s.get(0)).toBeUndefined();
  s.remove(1);              // sparse[1] = 1, а длина dense уже 1
  expect(s.has(1)).toBe(false);
  expect(s.has(2)).toBe(true);
});
it('удалить и добавить снова', () => {
  const s = createSparseSet();
  s.add(3, 'a'); s.add(8, 'b');
  s.remove(3);
  s.add(3, 'c');
  expect([...s.dense]).toEqual([8, 3]);
  expect(s.get(3)).toBe('c');
  expect(s.get(8)).toBe('b');
});
`,
  hints: [
    '`has(e)` нельзя проверять только `sparse[e] !== undefined`: после удаления там остаётся старый индекс. Проверь, что `dense[sparse[e]] === e`.',
    'В `remove` перенеси последний элемент (и его значение) на место удаляемого и не забудь обновить `sparse` для перенесённой сущности.',
  ],
  walkthrough: {
    steps: [
      { title: 'Два массива', text: '`dense` — кто есть, подряд, без дыр: система идёт по нему как по обычному массиву. `sparse` — обратный указатель «сущность → место в dense», чтобы `has` и `get` были за O(1).' },
      { title: 'Проверка через двойную ссылку', text: '`sparse` никогда не чистим — дешевле проверить: «индекс в пределах dense и там лежу я». Устаревшая запись указывает на чужую сущность или за конец — проверка её отсекает.', code: `const i = sparse[e];\nreturn i !== undefined && i < dense.length && dense[i] === e;` },
      { title: 'Добавление', text: 'В конец dense и values, в sparse — индекс. Повторный add только меняет значение.', code: `sparse[e] = dense.length;\ndense.push(e);\nvalues.push(value);` },
      { title: 'Удаление swap-remove', text: '`[0, 1, 2, 3]`, удаляем 1 (индекс 1): последняя 3 встаёт на индекс 1, `sparse[3] = 1`, хвост укорачиваем: `[0, 3, 2]`. Дыр нет, работа O(1), но порядок меняется — поэтому системы не должны на него рассчитывать.', code: `dense[i] = moved;\nvalues[i] = values[last];\nsparse[moved] = i;\ndense.pop();\nvalues.pop();` },
    ],
    mistakes: [
      'Забыть `sparse[moved] = i` — перенесённая сущность «теряется»: `get` читает чужое значение.',
      'Удалять через `splice` — сдвигаются все элементы после i, и все их записи в sparse становятся неверными.',
      'Хранить sparse в объекте `{}` вместо массива — работает, но медленнее: номера сущностей — маленькие целые, для них массив быстрее.',
    ],
  },
});

export const archetypeTask = exercise({
  id: 'game-ecs-archetypes',
  title: 'Архетипы: таблица на каждый набор компонентов',
  level: 'S',
  starter: `
/**
 * createArchetypes() — хранилище «таблица на набор компонентов».
 * Таблица: { key, names, entities: [], columns: { имя: [] } }; key — имена через запятую по алфавиту.
 * Строка i таблицы: сущность entities[i], её данные — columns[имя][i].
 *
 *  add(e, comps)              → положить новую сущность: comps — { Position: {...}, Velocity: {...} }
 *  addComponent(e, name, v)   → переезд в таблицу с набором + name (если name уже есть — заменить значение на месте)
 *  removeComponent(e, name)   → переезд в таблицу без name (если name нет — ничего)
 *  get(e, name)               → данные или undefined
 *  tableOf(e)                 → key таблицы сущности
 *  query(...names)            → массив таблиц, где есть все names
 * Удаление строки из таблицы — swap-remove (последняя строка встаёт на место удалённой).
 */
function createArchetypes() {
  const tables = new Map();    // key → таблица
  const where = new Map();     // сущность → { table, row }
  const keyOf = (names) => [...names].sort().join(',');
  function tableFor(names) {
    const key = keyOf(names);
    if (!tables.has(key)) {
      const sortedNames = key ? key.split(',') : [];
      tables.set(key, { key, names: sortedNames, entities: [], columns: Object.fromEntries(sortedNames.map((n) => [n, []])) });
    }
    return tables.get(key);
  }

  return {
    add(e, comps) {},
    addComponent(e, name, value) {},
    removeComponent(e, name) {},
    get(e, name) { return undefined; },
    tableOf(e) { return undefined; },
    query(...names) { return []; },
  };
}
`,
  solution: `
function createArchetypes() {
  const tables = new Map();
  const where = new Map();
  const keyOf = (names) => [...names].sort().join(',');
  function tableFor(names) {
    const key = keyOf(names);
    if (!tables.has(key)) {
      const sortedNames = key ? key.split(',') : [];
      tables.set(key, { key, names: sortedNames, entities: [], columns: Object.fromEntries(sortedNames.map((n) => [n, []])) });
    }
    return tables.get(key);
  }

  function insert(e, table, data) {
    const row = table.entities.length;
    table.entities.push(e);
    for (const n of table.names) table.columns[n].push(data[n]);
    where.set(e, { table, row });
  }

  // Вынуть строку сущности из её таблицы (swap-remove) и вернуть её данные
  function takeOut(e) {
    const { table, row } = where.get(e);
    const data = {};
    for (const n of table.names) data[n] = table.columns[n][row];
    const last = table.entities.length - 1;
    if (row !== last) {
      const moved = table.entities[last];
      table.entities[row] = moved;
      for (const n of table.names) table.columns[n][row] = table.columns[n][last];
      where.get(moved).row = row;
    }
    table.entities.pop();
    for (const n of table.names) table.columns[n].pop();
    where.delete(e);
    return { names: table.names, data };
  }

  return {
    add(e, comps) { insert(e, tableFor(Object.keys(comps)), comps); },
    addComponent(e, name, value) {
      const w = where.get(e);
      if (name in w.table.columns) { w.table.columns[name][w.row] = value; return; }
      const { names, data } = takeOut(e);
      data[name] = value;
      insert(e, tableFor([...names, name]), data);
    },
    removeComponent(e, name) {
      if (!(name in where.get(e).table.columns)) return;
      const { names, data } = takeOut(e);
      insert(e, tableFor(names.filter((n) => n !== name)), data);
    },
    get(e, name) {
      const w = where.get(e);
      return w && name in w.table.columns ? w.table.columns[name][w.row] : undefined;
    },
    tableOf(e) { return where.get(e)?.table.key; },
    query(...names) { return [...tables.values()].filter((t) => names.every((n) => n in t.columns)); },
  };
}
`,
  tests: `
function world() {
  const w = createArchetypes();
  w.add(0, { Position: 'p0', Velocity: 'v0', Sprite: 's0' });
  w.add(1, { Position: 'p1', Sprite: 's1' });
  w.add(2, { Sprite: 's2', Velocity: 'v2', Position: 'p2' });
  w.add(3, { Velocity: 'v3', Position: 'p3', Sprite: 's3' });
  return w;
}
it('один набор — одна таблица, ключ по алфавиту', () => {
  const w = world();
  expect(w.tableOf(0)).toBe('Position,Sprite,Velocity');
  expect(w.tableOf(2)).toBe('Position,Sprite,Velocity');
  expect(w.tableOf(1)).toBe('Position,Sprite');
  expect(w.get(2, 'Velocity')).toBe('v2');
});
it('колонки выровнены со списком сущностей', () => {
  const [t] = world().query('Velocity');
  expect(t.entities).toEqual([0, 2, 3]);
  expect(t.columns.Velocity).toEqual(['v0', 'v2', 'v3']);
  expect(t.columns.Position).toEqual(['p0', 'p2', 'p3']);
});
it('query возвращает таблицы, а не сущности', () => {
  const w = world();
  expect(w.query('Position', 'Sprite').map((t) => t.key).sort()).toEqual(['Position,Sprite', 'Position,Sprite,Velocity']);
  expect(w.query('Health')).toEqual([]);
});
it('removeComponent: переезд, данные сохраняются, в старой таблице swap-remove', () => {
  const w = world();
  w.removeComponent(0, 'Velocity');
  expect(w.tableOf(0)).toBe('Position,Sprite');
  expect(w.get(0, 'Position')).toBe('p0');
  expect(w.get(0, 'Velocity')).toBeUndefined();
  const [moving] = w.query('Velocity');
  expect(moving.entities).toEqual([3, 2]);
  expect(moving.columns.Position).toEqual(['p3', 'p2']);
  expect(w.get(3, 'Velocity')).toBe('v3');
  expect(w.query('Position', 'Sprite').find((t) => t.key === 'Position,Sprite').entities).toEqual([1, 0]);
});
it('addComponent: новая таблица; существующий компонент — замена на месте', () => {
  const w = world();
  w.addComponent(1, 'Health', 'h1');
  expect(w.tableOf(1)).toBe('Health,Position,Sprite');
  expect(w.get(1, 'Health')).toBe('h1');
  expect(w.get(1, 'Sprite')).toBe('s1');
  w.addComponent(2, 'Position', 'p2!');
  expect(w.tableOf(2)).toBe('Position,Sprite,Velocity');
  expect(w.query('Velocity')[0].entities).toEqual([0, 2, 3]);
  expect(w.get(2, 'Position')).toBe('p2!');
});
it('снять отсутствующий компонент — ничего не меняется', () => {
  const w = world();
  w.removeComponent(1, 'Velocity');
  expect(w.tableOf(1)).toBe('Position,Sprite');
});
it('туда и обратно: вернуться в старую таблицу, в конец', () => {
  const w = world();
  w.removeComponent(2, 'Velocity');
  w.addComponent(2, 'Velocity', 'v2b');
  const [t] = w.query('Velocity');
  expect(t.entities).toEqual([0, 3, 2]);
  expect(t.columns.Velocity).toEqual(['v0', 'v3', 'v2b']);
});
`,
  hints: [
    'Напиши два помощника: `insert(e, table, data)` — дописать строку в конец таблицы, и `takeOut(e)` — вынуть строку (swap-remove) и вернуть `{ names, data }`.',
    'После swap-remove в `takeOut` обнови `where` у перенесённой сущности: её строка теперь `row`.',
    '`addComponent` = `takeOut` + добавить поле в data + `insert` в `tableFor([...names, name])`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Где кто лежит', text: '`where` — сущность → `{ table, row }`. Без него, чтобы найти сущность, пришлось бы перебирать все таблицы.' },
      { title: 'Вставка — в конец', text: 'Новая строка — номер `entities.length`; в каждую колонку таблицы — своё значение. Все колонки одинаковой длины, строка i во всех — одна сущность.', code: `const row = table.entities.length;\ntable.entities.push(e);\nfor (const n of table.names) table.columns[n].push(data[n]);\nwhere.set(e, { table, row });` },
      { title: 'Вынуть строку', text: 'Сохраняем данные строки, на её место переносим последнюю строку во всех колонках, обрезаем хвост и чиним `where` у перенесённой. Как sparse set, только колонок несколько.', code: `if (row !== last) {\n  const moved = table.entities[last];\n  table.entities[row] = moved;\n  for (const n of table.names) table.columns[n][row] = table.columns[n][last];\n  where.get(moved).row = row;\n}` },
      { title: 'Добавить/снять компонент = переезд', text: 'Набор поменялся — значит, другая таблица. Вынули строку, поправили данные, вставили в новую таблицу. Это и есть цена архетипов: смена набора копирует все компоненты сущности.', code: `const { names, data } = takeOut(e);\ndata[name] = value;\ninsert(e, tableFor([...names, name]), data);` },
      { title: 'Запрос — по таблицам', text: 'Таблиц обычно десятки, сущностей — тысячи. Запрос перебирает таблицы, а система потом идёт по колонкам подряд, без проверок на каждую сущность.', code: `return [...tables.values()].filter((t) => names.every((n) => n in t.columns));` },
    ],
    mistakes: [
      'Ключ без сортировки: `Velocity,Position` и `Position,Velocity` — две разные таблицы для одного набора.',
      'Не обновить `where` у перенесённой строки — следующая `get` для неё читает чужие данные.',
      'Переезжать при `addComponent` уже существующего компонента — лишнее копирование и смена порядка.',
    ],
  },
});

// ---------- Предсказание и квизы ----------

export const swapPredict = predict({
  id: 'game-ecs-swap-predict',
  level: 'M',
  code: `
const units = [
  { id: 'a', hp: 5 }, { id: 'b', hp: 0 }, { id: 'c', hp: 3 }, { id: 'd', hp: 0 },
];
const seen = [];
for (let i = 0; i < units.length; i++) {
  seen.push(units[i].id);
  if (units[i].hp <= 0) {
    units[i] = units[units.length - 1]; // swap-remove
    units.pop();
  }
}
console.log('проверены: ' + seen.join(' '));
console.log('остались: ' + units.map((u) => u.id).join(' '));
`,
  expected: ['проверены: a b c', 'остались: a d c'],
});

export const oopQuiz = quiz({
  id: 'game-ecs-oop-quiz',
  level: 'J',
  question: 'Почему глубокая иерархия классов (Entity → Character → Enemy → FlyingEnemy) плохо подходит для игровых объектов?',
  options: [
    { text: 'Возможности объекта (летает, стреляет, открывается) не укладываются в одно дерево: объекту с возможностями из двух веток приходится копировать код или поднимать его в общего предка', correct: true, explain: 'Это «проблема ромба» и «божественного базового класса»: в итоге у Entity появляются методы shoot и open, которые нужны трём классам из двадцати.' },
    { text: 'Набор возможностей нельзя поменять во время игры: класс объекта задаётся при создании', correct: true, explain: 'Враг заморожен — перестал двигаться; сундук ожил. С классами это новый объект и перенос состояния; с компонентами — снять или добавить компонент.' },
    { text: 'Классы в JavaScript медленные, поэтому в играх их не используют', explain: 'Классы — обычные объекты с прототипом, V8 их хорошо оптимизирует. Многие игры на JS (и движки вроде Phaser) построены на классах.' },
    { text: 'В JavaScript нет наследования', explain: 'Есть: `extends` и прототипы.' },
  ],
});

export const cacheQuiz = quiz({
  id: 'game-ecs-cache-quiz',
  level: 'M',
  question: 'Система движения обходит 100 000 сущностей. Почему структура массивов (x, y, vx, vy — по Float32Array) обычно быстрее массива объектов?',
  options: [
    { text: 'Нужные числа лежат подряд: процессор читает память кусками (кеш-линиями по 64 байта) и подгружает следующие заранее, почти каждое чтение — из кеша', correct: true, explain: 'В Float32Array 64 байта — это 16 чисел подряд. У объектов между нужными полями заголовки, указатели, чужие поля, а сами объекты могут лежать в разных местах кучи.' },
    { text: 'Не нужно проверять форму объекта и переходить по ссылкам: цикл по индексу компилируется в простые машинные инструкции', correct: true, explain: 'В типизированном массиве тип элементов известен заранее; у объекта движок проверяет скрытый класс (форму), а при разных формах в одном месте кода — ищет поле медленнее.' },
    { text: 'Float32Array вычисляет на видеокарте', explain: 'Нет, это обычная память и обычный процессор. На видеокарту данные попадают только через WebGL/WebGPU.' },
    { text: 'При 500 сущностях разница будет решающей', explain: 'При сотнях сущностей обход занимает микросекунды в любой раскладке. Раскладка памяти важна на десятках тысяч или в горячих циклах физики.' },
  ],
});

export const archQuiz = quiz({
  id: 'game-ecs-arch-quiz',
  level: 'S',
  question: 'Что верно про архетипы и sparse set?',
  options: [
    { text: 'В архетипах запрос перебирает таблицы и читает колонки подряд; зато добавление и снятие компонента переносит сущность со всеми данными в другую таблицу', correct: true, explain: 'Поэтому в архетипных ECS часто меняемые флаги (Stunned на 0,2 с) делают полем внутри компонента, а не отдельным компонентом.' },
    { text: 'В sparse set добавить и снять компонент — O(1) без копирования остальных компонентов; зато запрос из нескольких компонентов проверяет сущности через sparse', correct: true, explain: 'Идём по самому короткому набору и для каждой сущности смотрим sparse остальных — это случайные обращения в память.' },
    { text: 'Swap-remove сохраняет порядок сущностей', explain: 'Нет: последняя встаёт на место удалённой, порядок меняется. Системы не должны рассчитывать на порядок.' },
    { text: 'SoA по номеру сущности (как bitECS) не тратит память на сущности без компонента', explain: 'Тратит: массив длиной «число сущностей», у кого компонента нет — дыра. Зато доступ `Position.x[eid]` без всяких индексов.' },
  ],
});
