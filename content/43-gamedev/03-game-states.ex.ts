import { exercise, playground, predict, quiz } from '../../src/data/types';

// ---------- Общий код: стек сцен и мини-игра «поймай квадрат» ----------

// Решение задачи sceneStackTask — оно же вставляется в песочницу, чтобы игра работала «на готовом».
const STACK_SOLUTION = `
function createSceneStack() {
  const scenes = [];
  return {
    push(scene) {
      scenes.at(-1)?.pause?.();
      scenes.push(scene);
      scene.enter?.();
    },
    pop() {
      const scene = scenes.pop();
      if (!scene) return undefined;
      scene.exit?.();
      scenes.at(-1)?.resume?.();
      return scene;
    },
    replace(scene) {
      const old = scenes.pop();
      old?.exit?.();
      scenes.push(scene);
      scene.enter?.();
      return old;
    },
    update(dt) {
      scenes.at(-1)?.update?.(dt);
    },
    draw(alpha) {
      let from = scenes.length - 1;
      while (from > 0 && scenes[from].transparent) from--;
      for (let i = Math.max(from, 0); i < scenes.length; i++) scenes[i].draw?.(alpha);
    },
    top: () => scenes.at(-1),
    get size() {
      return scenes.length;
    },
  };
}
`;

// Сама игра: меню → игра ⇄ пауза (поверх неё диалог «выйти?») → конец игры. Нужен createSceneStack.
const CATCH_GAME = `
// Управление: Enter — начать, стрелки — ход, P или Esc — пауза, в паузе Q — выйти (диалог: Y / N), R — ещё раз.
// Если окно потеряло фокус (щёлкни мимо холста), игра сама встаёт на паузу.
const stack = createSceneStack();
let best = 0;                            // лучший счёт живёт ВНЕ сцен: сцены приходят и уходят, рекорд остаётся

// Ввод — снимок кадра из урока 02: «нажали» читают сцены, taps.clear() — после каждого update.
const taps = new Set();
addEventListener('keydown', (e) => { if (!e.repeat) taps.add(e.code); });
const hit = (...codes) => codes.some((c) => taps.has(c));

function shade(alpha) {
  ctx.fillStyle = 'rgba(0, 0, 0, ' + alpha + ')';
  ctx.fillRect(0, 0, width, height);
}
function text(str, x, y, color = '#cbd5e1', font = '14px sans-serif', align = 'center') {
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
}

function Menu() {
  return {
    name: 'menu',
    update() {
      if (hit('Enter', 'Space')) stack.replace(Play());
    },
    draw() {
      ctx.fillStyle = '#10131a';
      ctx.fillRect(0, 0, width, height);
      text('ПОЙМАЙ КВАДРАТ', width / 2, 100, '#f97316', 'bold 28px sans-serif');
      text('лучший счёт: ' + best, width / 2, 140);
      text('Enter — начать', width / 2, 190, '#38bdf8');
    },
  };
}

function Play() {
  const p = { x: width / 2, y: height / 2 };
  const spawn = () => ({ x: 30 + Math.random() * (width - 60), y: 50 + Math.random() * (height - 80) });
  let goal = spawn();
  let score = 0;
  let left = 20;                         // секунд игрового времени: убывает ТОЛЬКО в update(dt)
  return {
    name: 'play',
    update(dt) {
      left -= dt;
      const speed = 180;
      if (keys.has('ArrowLeft')) p.x -= speed * dt;
      if (keys.has('ArrowRight')) p.x += speed * dt;
      if (keys.has('ArrowUp')) p.y -= speed * dt;
      if (keys.has('ArrowDown')) p.y += speed * dt;
      p.x = Math.max(12, Math.min(width - 12, p.x));
      p.y = Math.max(40, Math.min(height - 12, p.y));
      if (Math.abs(p.x - goal.x) < 20 && Math.abs(p.y - goal.y) < 20) {
        score++;
        goal = spawn();
      }
      if (left <= 0) stack.replace(GameOver(score));
      else if (hit('KeyP', 'Escape')) stack.push(Pause());
    },
    draw() {
      ctx.fillStyle = '#10131a';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(goal.x - 8, goal.y - 8, 16, 16);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(p.x - 12, p.y - 12, 24, 24);
      text('счёт: ' + score, 12, 24, '#cbd5e1', '15px sans-serif', 'left');
      text('осталось: ' + Math.max(0, left).toFixed(1) + ' с', width - 12, 24, '#cbd5e1', '15px sans-serif', 'right');
    },
  };
}

function Pause() {
  return {
    name: 'pause',
    transparent: true,                   // под паузой видна замершая игра
    update() {
      if (hit('KeyP', 'Escape')) stack.pop();
      else if (hit('KeyQ')) stack.push(Confirm());
    },
    draw() {
      shade(0.55);
      text('ПАУЗА', width / 2, 120, '#f8fafc', 'bold 26px sans-serif');
      text('P — продолжить, Q — выйти', width / 2, 160, '#38bdf8');
    },
  };
}

function Confirm() {
  return {
    name: 'confirm',
    transparent: true,                   // под диалогом видны пауза и игра
    update() {
      if (hit('KeyY')) {
        stack.pop();                     // диалог
        stack.pop();                     // пауза
        stack.replace(Menu());           // игру — на меню
      } else if (hit('KeyN', 'Escape')) {
        stack.pop();
      }
    },
    draw() {
      shade(0.5);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(width / 2 - 120, 100, 240, 70);
      text('Выйти в меню? Y / N', width / 2, 142, '#f8fafc', '16px sans-serif');
    },
  };
}

function GameOver(score) {
  const record = score > best;           // данные между сценами передаём аргументом
  if (record) best = score;
  return {
    name: 'gameover',
    update() {
      if (hit('KeyR')) stack.replace(Play());
      else if (hit('KeyM')) stack.replace(Menu());
    },
    draw() {
      ctx.fillStyle = '#10131a';
      ctx.fillRect(0, 0, width, height);
      text('КОНЕЦ ИГРЫ', width / 2, 100, '#ef4444', 'bold 28px sans-serif');
      text('счёт: ' + score + (record ? '  — новый рекорд!' : '  (рекорд ' + best + ')'), width / 2, 145);
      text('R — ещё раз, M — меню', width / 2, 190, '#38bdf8');
    },
  };
}

stack.push(Menu());
addEventListener('blur', () => {
  if (stack.top()?.name === 'play') stack.push(Pause());
});

runGame({
  update(dt) {
    stack.update(dt);
    taps.clear();                        // «нажали» живёт ровно один update
  },
  draw(alpha) {
    stack.draw(alpha);
  },
});
`;

// ---------- Песочницы ----------

export const flagsMess = playground({
  id: 'game-flags-mess',
  title: 'Состояние флагами: найди невозможные сочетания',
  env: 'game',
  code: `
// Состояние игры хранят четырьмя флагами. Клавиши:
//   Enter — начать игру (menu → playing), P — пауза (переключает paused), G — «игрок умер» (over = true),
//   M — в меню (menu = true). Каждая клавиша честно делает своё — но не проверяет, можно ли это сейчас.
// Нажимай в разном порядке и считай, сколько «невозможных» состояний нашлось.
const s = { menu: true, playing: false, paused: false, over: false };
const seen = new Set();
const names = ['menu', 'playing', 'paused', 'over'];

function legal() {
  const main = [s.menu, s.playing, s.over].filter(Boolean).length;   // ровно одно из трёх
  return main === 1 && (!s.paused || s.playing);                      // пауза — только поверх игры
}

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Enter') { s.menu = false; s.playing = true; }
  if (e.code === 'KeyP') s.paused = !s.paused;
  if (e.code === 'KeyG') { s.over = true; }
  if (e.code === 'KeyM') { s.menu = true; }
  if (!legal()) seen.add(names.map((n) => (s[n] ? 1 : 0)).join(''));
});

runGame({
  update() {},
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'left';
    names.forEach((n, i) => {
      ctx.fillStyle = s[n] ? '#22c55e' : '#334155';
      ctx.fillRect(20 + i * 110, 30, 96, 36);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(n + ' = ' + (s[n] ? 1 : 0), 28 + i * 110, 53);
    });
    ctx.fillStyle = legal() ? '#22c55e' : '#ef4444';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(legal() ? 'состояние возможно' : 'ТАКОГО СОСТОЯНИЯ БЫТЬ НЕ ДОЛЖНО', 20, 110);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px sans-serif';
    ctx.fillText('из 16 сочетаний флагов допустимы 4 (menu, playing, paused, over)', 20, 150);
    ctx.fillText('найдено невозможных: ' + seen.size + '   ' + [...seen].join(' '), 20, 180);
    ctx.fillText('Enter — начать, P — пауза, G — умер, M — в меню (щёлкни по холсту)', 20, 230);
  },
});
`,
});

export const tableGame = playground({
  id: 'game-state-table',
  title: 'Те же состояния — таблицей переходов',
  env: 'game',
  code: `
// Состояние — одна строка, переходы — таблица. Запрещённое событие просто не находит строки и ничего не делает.
// Клавиши: Enter — start, P — pause / resume, G — die, R — restart, M — quit. Загляни в таблицу: что разрешено?
const table = {
  menu:     { start: 'playing' },
  playing:  { pause: 'paused', die: 'gameover' },
  paused:   { resume: 'playing', quit: 'menu' },
  gameover: { restart: 'playing', quit: 'menu' },
};
let state = 'menu';
let rejected = 0, lastEvent = '—';

function send(event) {
  lastEvent = event;
  if (!Object.hasOwn(table[state], event)) { rejected++; return false; }
  state = table[state][event];
  return true;
}

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Enter') send('start');
  if (e.code === 'KeyP') send(state === 'paused' ? 'resume' : 'pause');
  if (e.code === 'KeyG') send('die');
  if (e.code === 'KeyR') send('restart');
  if (e.code === 'KeyM') send('quit');
});

let ball = 40, v = 140;
runGame({
  update(dt) {
    if (state !== 'playing') return;      // вне игры мир стоит
    ball += v * dt;
    if (ball > width - 40 || ball < 40) v = -v;
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.font = '14px monospace';
    ctx.textAlign = 'left';
    Object.keys(table).forEach((name, i) => {
      ctx.fillStyle = name === state ? '#22c55e' : '#334155';
      ctx.fillRect(20, 20 + i * 34, 90, 26);
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(name, 26, 38 + i * 34);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(JSON.stringify(table[name]).replaceAll('"', ''), 120, 38 + i * 34);
    });
    ctx.fillStyle = '#f97316';
    ctx.fillRect(ball - 12, 190, 24, 24);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('последнее событие: ' + lastEvent + '   отклонено: ' + rejected, 20, 245);
  },
});
`,
});

export const pauseClocks = playground({
  id: 'game-pause-clocks',
  title: 'Пауза: два таймера — по часам и по dt',
  env: 'game',
  code: `
// P — пауза. Оба таймера отсчитывают 20 секунд. Верхний считает по performance.now() (настенные часы),
// нижний — копит dt внутри update. Поставь паузу на 5 секунд, сними — и сравни.
// Клавиша L включает «ленивый» режим паузы: update не вызывается, а draw продолжается (так и надо).
const startedAt = performance.now();
let paused = false;
let gameTime = 0;
let updates = 0, draws = 0, x = 20, vx = 120;

addEventListener('keydown', (e) => {
  if (e.code === 'KeyP' && !e.repeat) paused = !paused;
});

runGame({
  update(dt) {
    if (paused) return;                   // пауза = не вызывать update мира
    updates++;
    gameTime += dt;
    x += vx * dt;
    if (x > width - 30 || x < 20) vx = -vx;
  },
  draw() {
    draws++;
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = paused ? '#64748b' : '#f97316';
    ctx.fillRect(x, 150, 24, 24);
    ctx.textAlign = 'left';
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#ef4444';
    ctx.fillText('по performance.now():  ' + (20 - (performance.now() - startedAt) / 1000).toFixed(1) + ' с', 20, 40);
    ctx.fillStyle = '#22c55e';
    ctx.fillText('по сумме dt:                ' + (20 - gameTime).toFixed(1) + ' с', 20, 70);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '14px sans-serif';
    ctx.fillText('update вызван: ' + updates + '   draw вызван: ' + draws + (paused ? '   — ПАУЗА' : ''), 20, 110);
    ctx.fillText('P — пауза / продолжить', 20, 240);
  },
});
`,
});

export const restartListeners = playground({
  id: 'game-restart-listeners',
  title: 'Перезапуск уровня: растущее число слушателей',
  env: 'game',
  code: `
// R — перезапустить уровень. Пробел — выстрел. Каждый старт уровня подписывается на keydown.
// Нажми R три раза, потом пробел один раз: сколько выстрелов засчитано за одно нажатие?
// Клавиша F включает исправление: старый слушатель снимается перед новой подпиской. Нажми F, потом R, потом пробел.
let fixed = false;
let subs = 0;                             // сколько слушателей уровня сейчас подписано
let shots = 0, perPress = 0, level = 0;
let off = null;                           // функция отписки текущего уровня

// Этот слушатель подписан всегда и первым: обнуляет «выстрелов за нажатие» до остальных.
addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat) perPress = 0; });

function startLevel() {
  if (fixed && off) off();                // исправление: сначала снять всё, что подписали в прошлый раз
  level++;
  const onKey = (e) => {
    if (e.code === 'Space' && !e.repeat) { shots++; perPress++; }
  };
  addEventListener('keydown', onKey);
  subs++;
  off = () => { removeEventListener('keydown', onKey); subs--; };
}

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'KeyR') startLevel();
  if (e.code === 'KeyF') fixed = !fixed;
});
startLevel();

runGame({
  update() {},
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.textAlign = 'left';
    ctx.font = '16px sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('уровень №' + level + '   исправление (F): ' + (fixed ? 'включено' : 'выключено'), 20, 40);
    ctx.fillStyle = subs > 1 ? '#ef4444' : '#22c55e';
    ctx.fillText('слушателей уровня: ' + subs, 20, 80);
    ctx.fillStyle = perPress > 1 ? '#ef4444' : '#22c55e';
    ctx.fillText('выстрелов за последнее нажатие: ' + perPress, 20, 120);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('всего выстрелов: ' + shots, 20, 160);
    ctx.font = '14px sans-serif';
    ctx.fillText('R — рестарт, пробел — выстрел, F — исправление', 20, 235);
  },
});
`,
});

export const sceneStackPlay = playground({
  id: 'game-scene-stack-play',
  title: 'Игра на стеке сцен: меню, игра, пауза, диалог, конец',
  env: 'game',
  code: STACK_SOLUTION + CATCH_GAME,
});

// ---------- Задачи ----------

export const nextStateTask = exercise({
  id: 'game-next-state',
  title: 'Следующее состояние по таблице переходов',
  level: 'J',
  env: 'game',
  starter: `
/**
 * nextState(table, state, event) → строка: в какое состояние попадаем.
 *  table[state][event] — куда ведёт событие event из состояния state.
 *  Если такого перехода нет (событие запрещено, неизвестно, неизвестно и состояние) — остаёмся в state.
 * Пример: table = { menu: { start: 'playing' } }; nextState(table, 'menu', 'start') → 'playing',
 *         nextState(table, 'menu', 'pause') → 'menu'.
 */
function nextState(table, state, event) {
  return state;
}
`,
  solution: `
function nextState(table, state, event) {
  if (!Object.hasOwn(table, state)) return state;
  const on = table[state];
  return Object.hasOwn(on, event) ? on[event] : state;
}
`,
  tests: `
const table = {
  menu:     { start: 'playing' },
  playing:  { pause: 'paused', die: 'gameover' },
  paused:   { resume: 'playing', quit: 'menu' },
  gameover: { restart: 'playing', quit: 'menu' },
};
it('разрешённое событие ведёт в новое состояние', () => {
  expect(nextState(table, 'menu', 'start')).toBe('playing');
  expect(nextState(table, 'playing', 'pause')).toBe('paused');
  expect(nextState(table, 'paused', 'resume')).toBe('playing');
  expect(nextState(table, 'gameover', 'quit')).toBe('menu');
});
it('запрещённое в этом состоянии событие ничего не меняет', () => {
  expect(nextState(table, 'menu', 'pause')).toBe('menu');
  expect(nextState(table, 'gameover', 'pause')).toBe('gameover');
  expect(nextState(table, 'playing', 'start')).toBe('playing');
});
it('неизвестное событие и неизвестное состояние — остаёмся на месте', () => {
  expect(nextState(table, 'playing', 'jump')).toBe('playing');
  expect(nextState(table, 'nowhere', 'start')).toBe('nowhere');
});
it('унаследованные ключи объектов не считаются событиями', () => {
  expect(nextState(table, 'menu', 'toString')).toBe('menu');
  expect(nextState(table, 'playing', 'constructor')).toBe('playing');
  expect(nextState(table, 'toString', 'start')).toBe('toString');
});
it('таблицу не меняет', () => {
  const copy = JSON.stringify(table);
  nextState(table, 'menu', 'start');
  expect(JSON.stringify(table)).toBe(copy);
});
`,
  hints: [
    'Нужно прочитать `table[state][event]`, но только если и состояние, и событие есть в таблице.',
    'Обычная проверка `table[state]?.[event]` ошибётся на событии `toString`: оно «найдётся» в прототипе объекта. Сравни с `Object.hasOwn(obj, key)`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Таблица — это данные', text: 'Строка таблицы — состояние, столбец — событие, ячейка — куда идём. Пустая ячейка — «этого события здесь не бывает». Вся логика «что разрешено» лежит в данных, а не в цепочке `if`.' },
      { title: 'Две проверки', text: 'Сначала убеждаемся, что состояние вообще есть в таблице, затем — что в его строке есть событие. Если нет — возвращаем текущее состояние: запрещённый переход молча игнорируется, игра не ломается.', code: `if (!Object.hasOwn(table, state)) return state;\nconst on = table[state];` },
      { title: 'Почему hasOwn', text: 'В JavaScript у любого объекта «в запасе» есть `toString`, `constructor` и другие унаследованные ключи. `on[\'toString\']` вернёт функцию — не `undefined`. `Object.hasOwn(on, event)` проверяет только собственные ключи объекта.', code: `return Object.hasOwn(on, event) ? on[event] : state;` },
    ],
    mistakes: [
      'Писать `table[state][event] ?? state`: на событии `toString` вернётся функция, а не состояние.',
      'Падать на неизвестном состоянии (`table[state][event]` при `table[state] === undefined`).',
      'Менять таблицу внутри функции — таблица общая, её читают все.',
    ],
  },
});

export const machineTask = exercise({
  id: 'game-state-machine',
  title: '🔧 Конечный автомат с enter и exit',
  level: 'M',
  env: 'game',
  starter: `
/**
 * createStateMachine({ initial, states }) → machine.
 *  states = { имя: { on: { событие: 'имя-цели' }, enter(from, data), exit(to) } }  — on, enter, exit необязательны.
 *  machine.state            — текущее состояние (строка);
 *  machine.can(event)       — разрешено ли событие сейчас;
 *  machine.send(event, data) — выполнить переход; вернуть true, если он был, и false, если запрещён.
 *
 * Правила:
 *  - при создании: если initial или цель любого перехода не описаны в states — бросить Error;
 *  - при создании вызвать enter начального состояния с (null, undefined);
 *  - send: порядок строго такой — exit(старого) с аргументом to → machine.state меняется → enter(нового) с (from, data);
 *  - запрещённый переход: возвращает false, никакие обработчики не вызываются, состояние не меняется;
 *  - события и состояния — только собственные ключи объектов (событие 'toString' запрещено).
 */
function createStateMachine({ initial, states }) {
  let current = initial;
  return {
    get state() {
      return current;
    },
    can(event) {
      return false;
    },
    send(event, data) {
      return false;
    },
  };
}
`,
  solution: `
function createStateMachine({ initial, states }) {
  if (!Object.hasOwn(states, initial)) throw new Error('Нет начального состояния: ' + initial);
  for (const [name, def] of Object.entries(states)) {
    for (const [event, target] of Object.entries(def.on ?? {})) {
      if (!Object.hasOwn(states, target)) {
        throw new Error(name + ' --' + event + '--> ' + target + ': такого состояния нет');
      }
    }
  }
  let current = initial;
  const targetOf = (event) => {
    const on = states[current].on;
    return on && Object.hasOwn(on, event) ? on[event] : undefined;
  };
  const machine = {
    get state() {
      return current;
    },
    can: (event) => targetOf(event) !== undefined,
    send(event, data) {
      const to = targetOf(event);
      if (to === undefined) return false;
      const from = current;
      states[from].exit?.(to);
      current = to;
      states[to].enter?.(from, data);
      return true;
    },
  };
  states[initial].enter?.(null, undefined);
  return machine;
}
`,
  tests: `
const make = (log = []) => {
  const note = (s) => (...args) => log.push(s + (args.length ? '(' + args.map((a) => String(a)).join(',') + ')' : ''));
  const machine = createStateMachine({
    initial: 'menu',
    states: {
      menu:     { on: { start: 'playing' }, enter: note('menu.enter'), exit: note('menu.exit') },
      playing:  { on: { pause: 'paused', die: 'gameover', hit: 'playing' }, enter: note('playing.enter'), exit: note('playing.exit') },
      paused:   { on: { resume: 'playing', quit: 'menu' }, enter: note('paused.enter'), exit: note('paused.exit') },
      gameover: { on: { restart: 'playing', quit: 'menu' }, enter: note('gameover.enter'), exit: note('gameover.exit') },
    },
  });
  return { machine, log };
};
it('начинает с initial и сразу вызывает enter(null, undefined) начального состояния', () => {
  const { machine, log } = make();
  expect(machine.state).toBe('menu');
  expect(log).toEqual(['menu.enter(null,undefined)']);
});
it('разрешённый переход: true, состояние сменилось', () => {
  const { machine } = make();
  expect(machine.send('start')).toBe(true);
  expect(machine.state).toBe('playing');
});
it('порядок: exit старого (с to), затем enter нового (с from и data)', () => {
  const { machine, log } = make();
  log.length = 0;
  machine.send('start', { level: 3 });
  expect(log).toEqual(['menu.exit(playing)', 'playing.enter(menu,[object Object])']);
});
it('exit видит старое состояние, enter — уже новое', () => {
  const seen = [];
  let m;
  m = createStateMachine({
    initial: 'a',
    states: {
      a: { on: { go: 'b' }, exit: () => seen.push('exit: ' + m.state) },
      b: { enter: () => seen.push('enter: ' + m.state) },
    },
  });
  m.send('go');
  expect(seen).toEqual(['exit: a', 'enter: b']);
});
it('запрещённый переход: false, ничего не вызвано, состояние то же', () => {
  const { machine, log } = make();
  log.length = 0;
  expect(machine.send('pause')).toBe(false);
  expect(machine.send('unknown')).toBe(false);
  expect(machine.state).toBe('menu');
  expect(log).toEqual([]);
});
it('can отвечает без побочных эффектов', () => {
  const { machine, log } = make();
  log.length = 0;
  expect(machine.can('start')).toBe(true);
  expect(machine.can('pause')).toBe(false);
  expect(log).toEqual([]);
  expect(machine.state).toBe('menu');
});
it('переход в то же состояние выполняет exit и enter (внешний переход)', () => {
  const { machine, log } = make();
  machine.send('start');
  log.length = 0;
  expect(machine.send('hit')).toBe(true);
  expect(log).toEqual(['playing.exit(playing)', 'playing.enter(playing,undefined)']);
});
it('полный круг: меню → игра → пауза → игра → конец → меню', () => {
  const { machine } = make();
  ['start', 'pause', 'resume', 'die', 'quit'].forEach((e) => expect(machine.send(e)).toBe(true));
  expect(machine.state).toBe('menu');
});
it('унаследованные ключи не события', () => {
  const { machine } = make();
  expect(machine.can('toString')).toBe(false);
  expect(machine.send('constructor')).toBe(false);
});
it('состояние без on не падает', () => {
  const m = createStateMachine({ initial: 'end', states: { end: {} } });
  expect(m.send('anything')).toBe(false);
  expect(m.can('anything')).toBe(false);
});
it('опечатка в таблице ловится при создании', () => {
  expect(() => createStateMachine({ initial: 'a', states: { a: { on: { go: 'zzz' } } } })).toThrow();
  expect(() => createStateMachine({ initial: 'nope', states: { a: {} } })).toThrow();
});
it('у каждого автомата своё состояние', () => {
  const states = { a: { on: { go: 'b' } }, b: {} };
  const one = createStateMachine({ initial: 'a', states });
  const two = createStateMachine({ initial: 'a', states });
  one.send('go');
  expect(two.state).toBe('a');
});
`,
  hints: [
    'Сначала проверь таблицу: перебери `Object.entries(states)`, у каждого `on` — цель должна быть среди ключей `states`.',
    'Хелпер `targetOf(event)` возвращает цель или `undefined`. `can` и `send` используют его, чтобы не дублировать проверку.',
    'В `send` запомни `from = current` до смены — он нужен и для `enter`, и для порядка вызовов. Обработчики вызывай через `?.()`, они необязательны.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что должно быть в данных', text: 'Таблица переходов и обработчики лежат вместе: у состояния есть `on` (куда можно уйти), `enter` (что сделать при входе) и `exit` (что сделать при выходе). Сама машина — маленькая функция, которая читает эту таблицу.' },
      { title: 'Проверка таблицы при создании', text: 'Опечатка в имени цели (`pasued`) иначе всплывёт посреди игры, когда игрок нажмёт паузу. Проверить таблицу один раз при создании — бросить ошибку сразу: сломается на старте, а не у игрока.', code: `for (const [event, target] of Object.entries(def.on ?? {})) {\n  if (!Object.hasOwn(states, target)) throw new Error(...);\n}` },
      { title: 'Порядок: exit → смена → enter', text: '`exit` старого состояния вызывается, пока оно ещё текущее (в нём можно, например, остановить звук). Потом `current` меняется. И только затем `enter` нового — он видит уже новое состояние. Перепутаешь порядок — обработчики будут читать не то состояние.', code: `states[from].exit?.(to);\ncurrent = to;\nstates[to].enter?.(from, data);` },
      { title: 'Запрещённое — тишина', text: 'Если цели нет, `send` возвращает `false` и ничего не вызывает. Не бросать исключение: игрок может нажать паузу на экране меню, и это нормально. Вызывающий код при желании смотрит на `false`.' },
      { title: 'Начальный enter', text: 'Начальное состояние тоже надо «войти»: `enter(null, undefined)` при создании — иначе меню не получит команду «показать себя», пока игрок куда-то не сходит и не вернётся.' },
    ],
    mistakes: [
      'Менять `current` до `exit` — обработчик выхода увидит новое состояние.',
      'Вызывать `enter` до смены `current` — внутри него `machine.state` ещё старое.',
      'Бросать исключение на запрещённое событие: кнопка «пауза» в меню — не авария.',
      'Не проверять таблицу при создании: опечатка в цели находится в продакшене.',
      '`on[event]` без `Object.hasOwn`: событие `toString` выполнит «переход» в функцию.',
    ],
  },
});

export const sceneStackTask = exercise({
  id: 'game-scene-stack',
  title: '🔧 Стек сцен: пауза и диалоги поверх игры',
  level: 'S',
  env: 'game',
  starter: `
/**
 * createSceneStack() → stack.
 * Сцена — объект: { update?(dt), draw?(alpha), enter?(), exit?(), pause?(), resume?(), transparent? } — всё необязательно.
 *  stack.push(scene)    — положить сцену сверху. Прежняя верхняя получает pause(), новая — enter().
 *  stack.pop()          — снять верхнюю: она получает exit(), та, что под ней, — resume(). Вернуть снятую сцену
 *                         (или undefined, если стек пуст — тогда ничего не вызывать).
 *  stack.replace(scene) — заменить верхнюю: старая получает exit(), новая — enter(). Нижним сценам
 *                         pause и resume НЕ вызывать. Вернуть старую (undefined, если стек был пуст — тогда это push).
 *  stack.update(dt)     — update получает ТОЛЬКО верхняя сцена.
 *  stack.draw(alpha)    — рисуются сцены снизу вверх, начиная с самой нижней «видимой»: идём вниз от верхней, пока сцена
 *                         transparent === true; первая нетранспарентная (или самая нижняя) — начало отрисовки.
 *                         Каждой сцене передать alpha.
 *  stack.top()          — верхняя сцена или undefined;  stack.size — число сцен.
 * Порядок вызовов в тестах важен: push → pause(старой), затем enter(новой); pop → exit(снятой), затем resume(нижней).
 */
function createSceneStack() {
  const scenes = [];
  return {
    push(scene) {
      scenes.push(scene);
    },
    pop() {
      return scenes.pop();
    },
    replace(scene) {
      return undefined;
    },
    update(dt) {},
    draw(alpha) {},
    top: () => scenes.at(-1),
    get size() {
      return scenes.length;
    },
  };
}
`,
  solution: STACK_SOLUTION,
  demo: CATCH_GAME,
  tests: `
const scene = (name, log, extra = {}) => ({
  enter: () => log.push(name + ':enter'),
  exit: () => log.push(name + ':exit'),
  pause: () => log.push(name + ':pause'),
  resume: () => log.push(name + ':resume'),
  update: (dt) => log.push(name + ':update ' + dt),
  draw: (a) => log.push(name + ':draw ' + a),
  ...extra,
});
it('push: старая сцена получает pause, затем новая — enter', () => {
  const log = [];
  const stack = createSceneStack();
  stack.push(scene('menu', log));
  stack.push(scene('game', log));
  expect(log).toEqual(['menu:enter', 'menu:pause', 'game:enter']);
  expect(stack.size).toBe(2);
});
it('pop: снятая получает exit, затем нижняя — resume; возвращает снятую', () => {
  const log = [];
  const stack = createSceneStack();
  const menu = scene('menu', log);
  const game = scene('game', log);
  stack.push(menu);
  stack.push(game);
  log.length = 0;
  expect(stack.pop()).toBe(game);
  expect(log).toEqual(['game:exit', 'menu:resume']);
  expect(stack.top()).toBe(menu);
});
it('pop последней сцены: exit без resume; pop пустого стека — undefined и тишина', () => {
  const log = [];
  const stack = createSceneStack();
  stack.push(scene('only', log));
  log.length = 0;
  stack.pop();
  expect(log).toEqual(['only:exit']);
  log.length = 0;
  expect(stack.pop()).toBeUndefined();
  expect(log).toEqual([]);
  expect(stack.size).toBe(0);
});
it('replace: exit старой и enter новой, нижним pause/resume не вызываются', () => {
  const log = [];
  const stack = createSceneStack();
  const menu = scene('menu', log);
  const game = scene('game', log);
  stack.push(menu);
  stack.push(game);
  log.length = 0;
  const over = scene('over', log);
  expect(stack.replace(over)).toBe(game);
  expect(log).toEqual(['game:exit', 'over:enter']);
  expect(stack.top()).toBe(over);
  expect(stack.size).toBe(2);
});
it('replace на пустом стеке работает как push', () => {
  const log = [];
  const stack = createSceneStack();
  expect(stack.replace(scene('a', log))).toBeUndefined();
  expect(log).toEqual(['a:enter']);
  expect(stack.size).toBe(1);
});
it('update получает только верхняя сцена', () => {
  const log = [];
  const stack = createSceneStack();
  stack.push(scene('game', log));
  stack.push(scene('pause', log));
  log.length = 0;
  stack.update(0.5);
  expect(log).toEqual(['pause:update 0.5']);
});
it('draw: непрозрачная верхняя рисуется одна и получает alpha', () => {
  const log = [];
  const stack = createSceneStack();
  stack.push(scene('menu', log));
  stack.push(scene('game', log));
  log.length = 0;
  stack.draw(0.25);
  expect(log).toEqual(['game:draw 0.25']);
});
it('draw: прозрачные сцены рисуются поверх тех, что под ними, снизу вверх', () => {
  const log = [];
  const stack = createSceneStack();
  stack.push(scene('game', log));
  stack.push(scene('pause', log, { transparent: true }));
  stack.push(scene('confirm', log, { transparent: true }));
  log.length = 0;
  stack.draw(0);
  expect(log).toEqual(['game:draw 0', 'pause:draw 0', 'confirm:draw 0']);
});
it('draw: начинается с самой нижней видимой сцены, то, что глубже, не рисуется', () => {
  const log = [];
  const stack = createSceneStack();
  stack.push(scene('menu', log));
  stack.push(scene('game', log));
  stack.push(scene('pause', log, { transparent: true }));
  log.length = 0;
  stack.draw(0);
  expect(log).toEqual(['game:draw 0', 'pause:draw 0']);
});
it('все прозрачные: рисуется весь стек, без ошибки на самой нижней', () => {
  const log = [];
  const stack = createSceneStack();
  stack.push(scene('a', log, { transparent: true }));
  stack.push(scene('b', log, { transparent: true }));
  log.length = 0;
  stack.draw(0);
  expect(log).toEqual(['a:draw 0', 'b:draw 0']);
});
it('все методы сцены необязательны; на пустом стеке update и draw не падают', () => {
  const stack = createSceneStack();
  expect(() => { stack.update(1); stack.draw(0); }).not.toThrow();
  stack.push({});
  stack.push({});
  expect(() => { stack.update(1); stack.draw(0); stack.pop(); stack.replace({}); }).not.toThrow();
});
it('сцена может снять себя прямо из своего update', () => {
  const log = [];
  const stack = createSceneStack();
  stack.push(scene('game', log));
  stack.push(scene('dialog', log, { update: () => { stack.pop(); } }));
  log.length = 0;
  stack.update(1);
  expect(stack.top().draw).toBeTypeOf('function');
  expect(log).toEqual(['dialog:exit', 'game:resume']);
});
`,
  hints: [
    'Стек — обычный массив: верх — `scenes.at(-1)`. Дело в порядке вызовов хуков: в `push` сначала `scenes.at(-1)?.pause?.()`, и только потом кладём новую.',
    '`replace` — это «pop без resume и push без pause»: снять старую с `exit()`, положить новую с `enter()`, нижних не трогать.',
    'Для `draw` найди индекс начала: `let from = scenes.length - 1; while (from > 0 && scenes[from].transparent) from--;` — и нарисуй сцены от `from` до верха.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем стек', text: 'Пауза — не «состояние вместо игры», а «слой поверх игры». Когда он снимается, игра должна оказаться ровно там, где была. Если открыть диалог «выйти?» поверх паузы, вернуться надо в паузу, а не в игру. Автомат без памяти этого не умеет: ему пришлось бы помнить, откуда пришли. Стек помнит сам.' },
      { title: 'push и pop', text: 'Новая сцена кладётся сверху; прежняя верхняя получает `pause()` (остановить звук, не принимать ввод), новая — `enter()`. При `pop` — наоборот: снятая получает `exit()` (снять слушатели), нижняя — `resume()`.', code: `push(scene) {\n  scenes.at(-1)?.pause?.();\n  scenes.push(scene);\n  scene.enter?.();\n}` },
      { title: 'replace — смена экрана', text: 'Из игры в «конец игры» не надо «возвращаться в игру» — её больше нет. `replace` убирает верхнюю и кладёт новую, а те, что под ней, ничего не замечают: ни `pause`, ни `resume`.' },
      { title: 'update — одной сцене, draw — нескольким', text: '`update` получает только верхняя сцена: так пауза останавливает игру без единого `if (paused)` в игре. А рисоваться должно больше одной: полупрозрачное меню паузы лежит поверх замершей игры. Идём вниз по стеку, пока сцены `transparent`, и рисуем от первой непрозрачной.', code: `let from = scenes.length - 1;\nwhile (from > 0 && scenes[from].transparent) from--;\nfor (let i = Math.max(from, 0); i < scenes.length; i++) scenes[i].draw?.(alpha);` },
      { title: 'Живая игра', text: 'В превью справа — игра «поймай квадрат» на твоём стеке: меню, игра, пауза (P), диалог «выйти?» (Q в паузе). Потеряй фокус окна: игра сама встанет на паузу. Если стек написан верно, под паузой всё замирает, а таймер не едет.' },
    ],
    mistakes: [
      'Класть новую сцену до вызова `pause()` старой: хуки идут не в том порядке.',
      'Вызывать `update` у всех сцен — «пауза» перестаёт останавливать игру.',
      'Рисовать только верхнюю сцену: под полупрозрачной паузой — пустой экран.',
      'Рисовать весь стек: игра рисуется под непрозрачным меню — зря тратится кадр.',
      'В `replace` вызывать `pause` или `resume` у нижней сцены: она их не заметит и не должна.',
    ],
  },
});

export const pausedGameBug = exercise({
  id: 'game-paused-bug',
  title: 'Игра продолжается под паузой',
  kind: 'bug',
  level: 'M',
  env: 'game',
  starter: `
// Шарик летит вправо 100 px/с, на всё про всё 30 секунд. Когда игрок ставит паузу, игра должна замереть целиком:
// и шарик, и таймер. Игроки жалуются: «поставил паузу, пошёл за чаем, вернулся — а время вышло».
// Найди ДВА места, где игра идёт под паузой, и исправь. now() — настенные часы (как performance.now()).
function createGame({ now }) {
  const startedAt = now();
  let paused = false;
  let x = 0;
  return {
    get x() {
      return x;
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    update(dt) {
      x += 100 * dt;
      if (paused) return;
    },
    timeLeft() {
      return 30 - (now() - startedAt) / 1000;
    },
    isOver() {
      return this.timeLeft() <= 0;
    },
  };
}
`,
  solution: `
function createGame({ now }) {
  let paused = false;
  let x = 0;
  let elapsed = 0;                         // игровое время: копится только в update
  return {
    get x() {
      return x;
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
    },
    update(dt) {
      if (paused) return;
      x += 100 * dt;
      elapsed += dt;
    },
    timeLeft() {
      return 30 - elapsed;
    },
    isOver() {
      return this.timeLeft() <= 0;
    },
  };
}
`,
  demo: `
// Шарик и таймер. Пробел — пауза. С исходным кодом шарик ползёт и под паузой, а время утекает.
const game = createGame({ now: () => performance.now() });
addEventListener('keydown', (e) => {
  if (e.code === 'Space' && !e.repeat) paused = !paused;
});
let paused = false;
runGame({
  update(dt) {
    if (paused) game.pause(); else game.resume();
    game.update(dt);
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = paused ? '#64748b' : '#f97316';
    ctx.fillRect((game.x % (width - 40)) + 8, 140, 24, 24);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('осталось: ' + Math.max(0, game.timeLeft()).toFixed(1) + ' с' + (game.isOver() ? ' — игра окончена' : ''), 12, 28);
    ctx.fillText('пробел — пауза' + (paused ? ' (идёт)' : ''), 12, 250);
  },
});
`,
  tests: `
const make = () => {
  let t = 0;
  const game = createGame({ now: () => t });
  return { game, wall: (ms) => { t += ms; } };
};
it('без паузы шарик едет и время идёт по dt', () => {
  const { game } = make();
  for (let i = 0; i < 10; i++) game.update(1);
  expect(game.x).toBeCloseTo(1000, 6);
  expect(game.timeLeft()).toBeCloseTo(20, 6);
});
it('на паузе шарик стоит', () => {
  const { game } = make();
  game.update(1);
  game.pause();
  game.update(1);
  game.update(1);
  expect(game.x).toBeCloseTo(100, 6);
});
it('на паузе таймер стоит, сколько бы ни прошло по настенным часам', () => {
  const { game, wall } = make();
  game.update(10);
  game.pause();
  wall(100000);
  game.update(1);
  expect(game.timeLeft()).toBeCloseTo(20, 6);
  expect(game.isOver()).toBe(false);
});
it('после resume игра продолжается с того же места', () => {
  const { game } = make();
  game.update(5);
  game.pause();
  game.update(3);
  game.resume();
  game.update(2);
  expect(game.x).toBeCloseTo(700, 6);
  expect(game.timeLeft()).toBeCloseTo(23, 6);
});
it('время игры не зависит от настенных часов: часы идут, а update не вызывали — время то же', () => {
  const { game, wall } = make();
  wall(40000);
  expect(game.timeLeft()).toBeCloseTo(30, 6);
  expect(game.isOver()).toBe(false);
});
it('игра заканчивается, когда накопилось 30 секунд игрового времени', () => {
  const { game } = make();
  for (let i = 0; i < 29; i++) game.update(1);
  expect(game.isOver()).toBe(false);
  game.update(1);
  expect(game.isOver()).toBe(true);
});
`,
  hints: [
    'Прочитай `update` сверху вниз: что делается до проверки `paused`?',
    'Время `timeLeft` считается по `now()` — настенным часам. Часы идут и когда игра на паузе. Что вместо них можно накапливать внутри `update`?',
  ],
  walkthrough: {
    steps: [
      { title: 'Первое место: проверка слишком поздно', text: 'В `update` сначала `x += 100 * dt`, и только потом `if (paused) return`. Шарик успевает сдвинуться — проверка пауз ничего не останавливает. Защита должна стоять в начале функции.', code: `update(dt) {\n  if (paused) return;\n  x += 100 * dt;\n}` },
      { title: 'Второе место: часы идут всегда', text: '`now()` — это настенное время: оно не знает про паузу. Игрок ушёл на 10 минут, вернулся — `now() - startedAt` уже 600 секунд, игра окончена. Игровое время должно быть своим: копить `dt` внутри `update`, который на паузе не считается.', code: `let elapsed = 0;\nupdate(dt) {\n  if (paused) return;\n  elapsed += dt;\n}\ntimeLeft() { return 30 - elapsed; }` },
      { title: 'Что получилось', text: 'Пауза — это «update ничего не делает»: ни движения, ни времени, ни таймеров, которые зависят от `dt`. А `draw` продолжает работать, поэтому можно нарисовать «ПАУЗА» и анимировать меню (и увидеть, что кадры идут, а мир стоит — см. песочницу с двумя таймерами).' },
    ],
    mistakes: [
      'Ставить проверку паузы в середину `update` — всё, что выше неё, продолжает работать.',
      'Считать игровое время по `performance.now()` или `Date.now()` — на паузе оно идёт.',
      'Обнулять `dt` в `update` вместо раннего выхода: счётчики кадров и таймеры «в кадрах» всё равно тикают.',
      'Использовать `setTimeout` для игровых событий: на паузе он срабатывает вовремя.',
    ],
  },
});

export const restartLeakBug = exercise({
  id: 'game-restart-leak-bug',
  title: 'После рестарта выстрел срабатывает дважды',
  kind: 'bug',
  level: 'M',
  env: 'game',
  starter: `
// Уровень при старте подписывается на клавиши и заводит таймер появления врагов. Рестарт — это снова start().
// Баг: после второго и третьего рестарта один пробел стреляет 2–3 раза, а врагов появляется всё быстрее.
// bus.on(type, fn) / bus.off(type, fn) — как addEventListener / removeEventListener;
// timers.setInterval(fn, ms) → id, timers.clearInterval(id) — как у window.
// Исправь createGame: рестарт и stop() обязаны снимать всё, что подписано.
function createGame({ bus, timers, onShoot, onSpawn }) {
  return {
    start() {
      bus.on('keydown', (e) => {
        if (e.code === 'Space') onShoot();
      });
      timers.setInterval(onSpawn, 1000);
    },
    restart() {
      this.start();
    },
    stop() {},
  };
}
`,
  solution: `
function createGame({ bus, timers, onShoot, onSpawn }) {
  let disposers = [];
  function stop() {
    for (const dispose of disposers) dispose();
    disposers = [];
  }
  function start() {
    stop();                                // сначала убрать всё от прошлого запуска
    const onKey = (e) => {
      if (e.code === 'Space') onShoot();
    };
    bus.on('keydown', onKey);
    disposers.push(() => bus.off('keydown', onKey));
    const id = timers.setInterval(onSpawn, 1000);
    disposers.push(() => timers.clearInterval(id));
  }
  return { start, restart: start, stop };
}
`,
  demo: `
// Выстрелы по пробелу, R — рестарт уровня. Счётчик показывает слушателей клавиатуры.
let shots = 0, spawned = 0, perPress = 0;
const handlers = new Set();
const bus = {
  on(type, fn) { addEventListener(type, fn); handlers.add(fn); },
  off(type, fn) { removeEventListener(type, fn); handlers.delete(fn); },
};
const intervals = new Map();
let nextId = 1;
const timers = {
  setInterval(fn, ms) { intervals.set(nextId, { fn, ms, left: ms / 1000 }); return nextId++; },
  clearInterval(id) { intervals.delete(id); },
};
addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat) perPress = 0; });
const game = createGame({ bus, timers, onShoot: () => { shots++; perPress++; }, onSpawn: () => { spawned++; } });
game.start();
addEventListener('keydown', (e) => { if (e.code === 'KeyR' && !e.repeat) game.restart(); });
runGame({
  update(dt) {
    for (const t of intervals.values()) {
      t.left -= dt;
      if (t.left <= 0) { t.left += t.ms / 1000; t.fn(); }
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '15px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('пробел — выстрел, R — рестарт уровня', 12, 28);
    ctx.fillText('таймеров появления врагов: ' + intervals.size, 12, 70);
    ctx.fillText('выстрелов за последнее нажатие: ' + perPress + '   всего: ' + shots, 12, 100);
    ctx.fillText('врагов появилось: ' + spawned, 12, 130);
  },
});
`,
  tests: `
const makeBus = () => {
  const map = new Map();
  return {
    on(type, fn) { if (!map.has(type)) map.set(type, new Set()); map.get(type).add(fn); },
    off(type, fn) { map.get(type)?.delete(fn); },
    emit(type, e) { for (const fn of [...(map.get(type) ?? [])]) fn(e); },
    count: (type) => map.get(type)?.size ?? 0,
  };
};
const makeTimers = () => {
  const active = new Map();
  let id = 0;
  return {
    setInterval(fn, ms) { active.set(++id, fn); return id; },
    clearInterval(i) { active.delete(i); },
    fire() { for (const fn of [...active.values()]) fn(); },
    active: () => active.size,
  };
};
const make = () => {
  const bus = makeBus();
  const timers = makeTimers();
  const calls = { shoot: 0, spawn: 0 };
  const game = createGame({ bus, timers, onShoot: () => calls.shoot++, onSpawn: () => calls.spawn++ });
  return { bus, timers, calls, game };
};
const space = { code: 'Space' };
it('после start один пробел — один выстрел, один таймер', () => {
  const { bus, timers, calls, game } = make();
  game.start();
  bus.emit('keydown', space);
  timers.fire();
  expect(calls.shoot).toBe(1);
  expect(calls.spawn).toBe(1);
  expect(bus.count('keydown')).toBe(1);
  expect(timers.active()).toBe(1);
});
it('после трёх рестартов подписка и таймер по-прежнему по одному', () => {
  const { bus, timers, calls, game } = make();
  game.start();
  game.restart();
  game.restart();
  game.restart();
  expect(bus.count('keydown')).toBe(1);
  expect(timers.active()).toBe(1);
  bus.emit('keydown', space);
  timers.fire();
  expect(calls.shoot).toBe(1);
  expect(calls.spawn).toBe(1);
});
it('stop снимает всё', () => {
  const { bus, timers, calls, game } = make();
  game.start();
  game.restart();
  game.stop();
  expect(bus.count('keydown')).toBe(0);
  expect(timers.active()).toBe(0);
  bus.emit('keydown', space);
  timers.fire();
  expect(calls.shoot).toBe(0);
  expect(calls.spawn).toBe(0);
});
it('stop дважды и stop до start — не ошибка', () => {
  const { game } = make();
  expect(() => { game.stop(); game.start(); game.stop(); game.stop(); }).not.toThrow();
});
it('после stop игру можно запустить заново', () => {
  const { bus, timers, calls, game } = make();
  game.start();
  game.stop();
  game.start();
  bus.emit('keydown', space);
  expect(calls.shoot).toBe(1);
  expect(timers.active()).toBe(1);
});
it('другие клавиши не стреляют', () => {
  const { bus, calls, game } = make();
  game.start();
  bus.emit('keydown', { code: 'KeyA' });
  expect(calls.shoot).toBe(0);
});
it('чужие подписки на ту же шину не снимаются', () => {
  const { bus, game } = make();
  const foreign = () => {};
  bus.on('keydown', foreign);
  game.start();
  game.restart();
  game.stop();
  expect(bus.count('keydown')).toBe(1);
});
`,
  hints: [
    'Каждый `start()` создаёт новую функцию-обработчик, а `bus.on` добавляет её рядом со старой. Старая никуда не делась.',
    'Чтобы снять подписку, нужна ссылка на ту же функцию. Собирай «как отменить» в массив: `disposers.push(() => bus.off(...))`.',
    'Рестарт = `stop()` + подписаться заново. Тогда `restart` и `start` — одна функция.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что копится', text: 'На каждый `start()` добавляется ещё один слушатель клавиш и ещё один таймер. Старые не умирают — они продолжают жить внутри шины событий и таймеров. После трёх рестартов их четыре; нажатие пробела вызывает `onShoot` четыре раза. Это утечка: ресурс занят, а хозяин про него забыл.' },
      { title: 'Почему браузер не защищает', text: 'Браузер отсеивает повторную подписку только той же самой функции (`addEventListener(\'keydown\', fn)` дважды с одним `fn` — одна подписка). Но ты каждый раз создаёшь **новое** замыкание, это разные функции. Снять подписку можно, только если у тебя есть ссылка на неё.' },
      { title: 'Список «как убрать»', text: 'Каждый раз, когда что-то подписываешь или запускаешь, сразу записывай, как это отменить. `stop()` пробегает список и выполняет все отмены. Это работает для чего угодно: слушатели, таймеры, `requestAnimationFrame`, звуки, подписки на сеть.', code: `bus.on('keydown', onKey);\ndisposers.push(() => bus.off('keydown', onKey));` },
      { title: 'Рестарт = stop + start', text: 'В начале `start()` вызываем `stop()`: что бы ни было подписано прошлым запуском, оно снимается. Тогда повторный `start()` безопасен, а `restart` — тот же `start`. Список обнуляем после выполнения, чтобы второй `stop()` не отменял то же самое ещё раз.' },
    ],
    mistakes: [
      'Подписываться анонимной функцией и надеяться потом её снять: ссылки нет.',
      'Чистить только слушатели и забыть про таймеры (и наоборот).',
      'Не обнулять список после `stop()`: повторная отмена снимет лишнее или упадёт.',
      'Снимать `removeEventListener` с новой копией функции: это другая функция, подписка останется.',
    ],
  },
});

export const bestScoreTask = exercise({
  id: 'game-best-score',
  title: 'Лучший счёт, который переживёт перезапуск игры',
  level: 'M',
  env: 'game',
  starter: `
/**
 * createBestScore(storage, key = 'best') → { get(), submit(score) }.
 * storage — как localStorage: getItem(key) → строка или null, setItem(key, строка). Любой из двух методов может бросить
 * исключение (приватный режим, переполнение) — игра из-за этого падать не должна.
 *  get()         — лучший счёт: целое число ≥ 0. Нет записи или в ней мусор ('abc', '-3', 'NaN', 'Infinity') → 0.
 *  submit(score) — сообщить результат партии. Вернуть true, если это НОВЫЙ рекорд (строго больше лучшего),
 *                  и тогда записать его в storage как строку. Иначе false и в storage не писать.
 *                  Не число (NaN, строка, undefined) — false.
 * Если запись в storage не удалась, рекорд всё равно запоминается в памяти до закрытия вкладки.
 */
function createBestScore(storage, key = 'best') {
  let best = 0;
  return {
    get: () => best,
    submit(score) {
      return false;
    },
  };
}
`,
  solution: `
function createBestScore(storage, key = 'best') {
  let best = 0;
  try {
    const n = Number(storage.getItem(key));
    if (Number.isFinite(n) && n >= 0) best = Math.floor(n);
  } catch {
    best = 0;
  }
  return {
    get: () => best,
    submit(score) {
      if (typeof score !== 'number' || !Number.isFinite(score)) return false;
      const value = Math.floor(score);
      if (value <= best) return false;
      best = value;
      try {
        storage.setItem(key, String(value));
      } catch {
        // не записалось — рекорд остаётся в памяти
      }
      return true;
    },
  };
}
`,
  tests: `
const fakeStorage = (data = {}) => ({
  data,
  getItem(k) { return Object.hasOwn(data, k) ? data[k] : null; },
  setItem(k, v) { data[k] = String(v); },
});
it('пустое хранилище: рекорд 0, первый результат — рекорд', () => {
  const s = fakeStorage();
  const b = createBestScore(s);
  expect(b.get()).toBe(0);
  expect(b.submit(10)).toBe(true);
  expect(b.get()).toBe(10);
  expect(s.data.best).toBe('10');
});
it('не побили или сравняли — не рекорд, запись не меняется', () => {
  const s = fakeStorage();
  const b = createBestScore(s);
  b.submit(10);
  expect(b.submit(7)).toBe(false);
  expect(b.submit(10)).toBe(false);
  expect(b.get()).toBe(10);
  expect(s.data.best).toBe('10');
  expect(b.submit(11)).toBe(true);
  expect(s.data.best).toBe('11');
});
it('рекорд читается из хранилища при создании', () => {
  const s = fakeStorage({ best: '25' });
  const b = createBestScore(s);
  expect(b.get()).toBe(25);
  expect(b.submit(20)).toBe(false);
  expect(s.data.best).toBe('25');
  expect(b.submit(26)).toBe(true);
});
it('другой ключ — другая запись', () => {
  const s = fakeStorage({ best: '99', 'catch:best': '5' });
  const b = createBestScore(s, 'catch:best');
  expect(b.get()).toBe(5);
  b.submit(6);
  expect(s.data.best).toBe('99');
  expect(s.data['catch:best']).toBe('6');
});
it('мусор в хранилище считается нулём', () => {
  for (const junk of ['abc', '-3', 'NaN', 'Infinity', 'undefined', '{"a":1}']) {
    const b = createBestScore(fakeStorage({ best: junk }));
    expect(b.get()).toBe(0);
  }
});
it('дробная запись в хранилище округляется вниз', () => {
  expect(createBestScore(fakeStorage({ best: '7.9' })).get()).toBe(7);
});
it('submit не числа и не конечного числа — false', () => {
  const s = fakeStorage();
  const b = createBestScore(s);
  expect(b.submit(NaN)).toBe(false);
  expect(b.submit(Infinity)).toBe(false);
  expect(b.submit('50')).toBe(false);
  expect(b.submit(undefined)).toBe(false);
  expect(b.get()).toBe(0);
  expect(s.data.best).toBeUndefined();
});
it('нулевой и отрицательный результат не рекорд', () => {
  const b = createBestScore(fakeStorage());
  expect(b.submit(0)).toBe(false);
  expect(b.submit(-4)).toBe(false);
  expect(b.get()).toBe(0);
});
it('дробный счёт округляется вниз', () => {
  const s = fakeStorage();
  const b = createBestScore(s);
  expect(b.submit(7.9)).toBe(true);
  expect(b.get()).toBe(7);
  expect(s.data.best).toBe('7');
});
it('setItem бросает: рекорд всё равно запомнен и исключения нет', () => {
  const s = { getItem: () => null, setItem: () => { throw new Error('QuotaExceeded'); } };
  const b = createBestScore(s);
  expect(() => b.submit(5)).not.toThrow();
  expect(b.get()).toBe(5);
  expect(b.submit(3)).toBe(false);
  expect(b.submit(8)).toBe(true);
});
it('getItem бросает: начинаем с нуля, игра работает', () => {
  const written = [];
  const s = { getItem: () => { throw new Error('SecurityError'); }, setItem: (k, v) => written.push(v) };
  let b;
  expect(() => { b = createBestScore(s); }).not.toThrow();
  expect(b.get()).toBe(0);
  expect(b.submit(4)).toBe(true);
  expect(written).toEqual(['4']);
});
`,
  hints: [
    '`Number(строка)` даёт `NaN` на мусоре. Проверь `Number.isFinite(n) && n >= 0` — тогда и `\'Infinity\'`, и `\'abc\'`, и `\'-3\'` отсеются.',
    'Чтение и запись оберни в `try { ... } catch {}` — по отдельности: падение записи не должно отменять запоминание рекорда в памяти.',
    'Сначала проверь, что `score` — конечное число; потом сравни со `best` строго (`<=` → `false`).',
  ],
  walkthrough: {
    steps: [
      { title: 'Рекорд живёт вне сцен', text: 'Сцены приходят и уходят — «конец игры» создаётся заново на каждую партию. Лучший счёт не принадлежит ни одной из них: он хранится выше (в памяти игры) и сохраняется между запусками. Этот маленький объект и есть «хранилище рекорда».' },
      { title: 'Хранилище не доверяем', text: 'В `localStorage` лежат только строки. Игрок (или другая версия игры, или расширение) мог записать что угодно. Поэтому читаем осторожно: `Number(...)`, проверка на конечность и неотрицательность, иначе — ноль. Игра не должна падать от мусора.', code: `const n = Number(storage.getItem(key));\nif (Number.isFinite(n) && n >= 0) best = Math.floor(n);` },
      { title: 'Хранилище может бросить', text: 'В приватном режиме некоторых браузеров и при переполнении `setItem` бросает исключение, а в iframe без разрешений — даже `getItem`. Оборачиваем в `try/catch`. Если запись не получилась — рекорд всё равно остаётся в переменной до закрытия вкладки.' },
      { title: 'Когда это рекорд', text: 'Только строго больше прежнего: ничья — не рекорд, запись не трогаем (меньше лишних записей). Не-числа (`NaN`, строка) отбрасываем — иначе `NaN > best` — `false`, но `\'50\' > 10` — `true`, и в память попадёт строка.' },
    ],
    mistakes: [
      'Читать `localStorage` каждый кадр: это синхронный вызов, дорого и ненужно.',
      '`parseInt(\'12abc\')` даёт 12: мусор принимается за число. `Number` строже.',
      'Не обернуть `setItem` в `try/catch`: игра падает у тех, у кого хранилище закрыто.',
      'Сохранять объект напрямую (`setItem(key, obj)`): получится строка `[object Object]`.',
    ],
  },
});

// ---------- Предсказание и квизы ----------

export const stackPredict = predict({
  id: 'game-stack-predict',
  level: 'M',
  code: `
const log = [];
const stack = [];
const push = (name) => {
  if (stack.length) log.push(stack.at(-1) + ':pause');
  stack.push(name);
  log.push(name + ':enter');
};
const pop = () => {
  log.push(stack.pop() + ':exit');
  if (stack.length) log.push(stack.at(-1) + ':resume');
};
push('menu');
push('game');
push('dialog');
pop();
pop();
console.log(log.join(' '));
`,
  expected: ['menu:enter menu:pause game:enter game:pause dialog:enter dialog:exit game:resume game:exit menu:resume'],
});

export const flagsQuiz = quiz({
  id: 'game-flags-quiz',
  level: 'J',
  question: 'В игре четыре булевых флага: `isMenu`, `isPlaying`, `isPaused`, `isGameOver`. Чем плохо хранить состояние так?',
  options: [
    { text: 'Сочетаний 2⁴ = 16, а осмысленных только 4: остальные 12 — баги, которые возможны, пока кто-то забыл сбросить флаг', correct: true, explain: 'Каждый новый флаг удваивает число сочетаний. «На паузе и в меню одновременно» — не состояние, а ошибка, но код её не запрещает. Одна строка `state` с таблицей переходов делает невозможное невозможным.' },
    { text: 'Булевы флаги занимают больше памяти, чем строка', explain: 'Нет: разница в байтах несущественна. Беда не в памяти, а в нелегальных сочетаниях.' },
    { text: 'Флаги нельзя читать из разных мест кода', explain: 'Можно. Проблема в том, что их надо менять согласованно, а язык этого не гарантирует.' },
  ],
});

export const pauseQuiz = quiz({
  id: 'game-pause-quiz',
  level: 'M',
  question: 'Как правильно ставить игру на паузу в главном цикле?',
  options: [
    { text: 'Цикл крутится дальше, `draw` рисует (в том числе меню паузы), а `update` мира не вызывается', correct: true, explain: 'Кадры нужны, чтобы рисовать «ПАУЗА», обрабатывать клавишу «продолжить» и перерисовывать окно при изменении размера. А мир не меняется, потому что его никто не обновляет.' },
    { text: '`cancelAnimationFrame` — цикл остановлен, а при продолжении запускается снова', explain: 'Теряется отрисовка (меню паузы, смена размера окна), а при возобновлении первый `dt` будет за всё время паузы — без `maxFrame` мир прыгнет вперёд.' },
    { text: 'Заменить `setInterval` на `setTimeout` с большим интервалом', explain: 'Это не пауза, а тормоза: игра не замирает, а просто обновляется реже, и вернуть её без рывка нельзя.' },
  ],
});

export const stackVsMachineQuiz = quiz({
  id: 'game-stack-vs-machine-quiz',
  level: 'M',
  question: 'Диалог «Выйти?» можно открыть из паузы, из настроек и из экрана конца игры. Что удобнее для такого диалога?',
  options: [
    { text: 'Стек сцен: диалог кладётся сверху и при закрытии просто снимается — под ним остаётся то, откуда его открыли', correct: true, explain: 'Диалогу не нужно знать, кто его вызвал. Автомат без стека потребовал бы отдельные переходы «диалог → пауза», «диалог → настройки», «диалог → конец игры» и дублировал бы состояние диалога.' },
    { text: 'Отдельное состояние автомата `dialog` и переход «назад» в `menu`', explain: 'Вернётся в меню, а не туда, откуда открыли. Чтобы вернуться правильно, надо помнить предыдущее состояние — то есть завести стек вручную.' },
    { text: 'Булев флаг `showDialog`, который проверяют во всех экранах', explain: 'Каждый экран придётся учить игнорировать ввод, пока флаг включён. Забудешь в одном — клавиша «пробел» стрельнёт под диалогом.' },
  ],
});
