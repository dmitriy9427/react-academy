import { exercise, playground, predict, quiz } from '../../src/data/types';

// ---------- Песочницы ----------

export const keyDebug = playground({
  id: 'game-key-debug',
  title: 'Что приходит от клавиатуры: code, key, repeat, blur',
  env: 'game',
  code: `
// Щёлкни по холсту и понажимай клавиши: стрелки, W A S D, Shift, пробел. Зажми одну клавишу и подержи —
// появятся события с repeat. Потом щёлкни мимо холста (потеря фокуса) — придёт blur.
const log = [];
function push(line) {
  log.unshift(line);
  if (log.length > 9) log.pop();
}

addEventListener('keydown', (e) => push('keydown  code=' + e.code + '  key=' + JSON.stringify(e.key) + (e.repeat ? '  repeat' : '')));
addEventListener('keyup',   (e) => push('keyup    code=' + e.code + '  key=' + JSON.stringify(e.key)));
addEventListener('blur',    ()  => push('blur — все клавиши считаются отпущенными'));

runGame({
  update() {},
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.font = '13px monospace';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('keys (сейчас нажаты): ' + ([...keys].join(', ') || '—'), 12, 22);
    ctx.fillStyle = '#cbd5e1';
    log.forEach((line, i) => ctx.fillText(line, 12, 52 + i * 20));
    if (log.length === 0) ctx.fillText('щёлкни по холсту и нажми клавишу', 12, 52);
  },
});
`,
});

export const moveSquare = playground({
  id: 'game-move-square',
  title: 'Управляемый квадрат: почему по диагонали быстрее',
  env: 'game',
  code: `
// Стрелки или W A S D двигают квадрат. Скорость по каждой оси — 200 px/с.
// Нажми две клавиши сразу (например, → и ↓) и смотри на «скорость» в углу.
// Клавиша N включает нормализацию диагонали. Щёлкни по холсту, чтобы клавиши заработали.
const SPEED = 200;
const sq = { x: width / 2, y: height / 2 };
let normalize = false;
let speedNow = 0;

addEventListener('keydown', (e) => {
  if (e.code === 'KeyN') normalize = !normalize;
});

runGame({
  update(dt) {
    let x = 0, y = 0;
    if (keys.has('ArrowLeft') || keys.has('KeyA')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('KeyD')) x += 1;
    if (keys.has('ArrowUp') || keys.has('KeyW')) y -= 1;   // ось y смотрит ВНИЗ
    if (keys.has('ArrowDown') || keys.has('KeyS')) y += 1;
    if (normalize && x !== 0 && y !== 0) {
      x *= Math.SQRT1_2;   // 0,7071 — чтобы длина (x, y) снова стала 1
      y *= Math.SQRT1_2;
    }
    speedNow = Math.hypot(x, y) * SPEED;
    sq.x = Math.max(16, Math.min(width - 16, sq.x + x * SPEED * dt));
    sq.y = Math.max(16, Math.min(height - 16, sq.y + y * SPEED * dt));
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = normalize ? '#22c55e' : '#f97316';
    ctx.fillRect(sq.x - 16, sq.y - 16, 32, 32);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('нормализация (N): ' + (normalize ? 'включена' : 'выключена'), 12, 22);
    ctx.fillText('скорость: ' + speedNow.toFixed(0) + ' px/с', 12, 42);
  },
});
`,
});

export const tapLoss = playground({
  id: 'game-tap-loss',
  title: 'Короткое нажатие между шагами: опрос теряет, снимок — нет',
  env: 'game',
  code: `
// update здесь вызывается 10 раз в секунду (шаг 0,1 с) — как на слабом устройстве.
// Постукивай пробел (щёлкни по холсту) — быстро и коротко, как в игре.
// Три счётчика: сколько раз пробел был нажат на самом деле (события), сколько заметил опрос keys.has
// по фронту «не была → стала нажата», и сколько заметил «снимок»: флаг, который ставит событие
// keydown, а update забирает.
let events = 0, polled = 0, snapshot = 0;
let wasDown = false;
let justPressed = false;

addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || e.repeat) return;
  events++;
  justPressed = true;           // запомнили: за этот шаг нажатие было
});

runGame({
  step: 1 / 10,
  update() {
    const down = keys.has('Space');
    if (down && !wasDown) polled++;     // опрос: смотрим на состояние в момент update
    wasDown = down;
    if (justPressed) {                  // снимок: событие уже случилось, update его «забирает»
      snapshot++;
      justPressed = false;
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.font = '15px sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('событий keydown (правда): ' + events, 16, 50);
    ctx.fillStyle = '#f97316';
    ctx.fillText('опрос keys.has: ' + polled, 16, 90);
    ctx.fillStyle = '#22c55e';
    ctx.fillText('снимок по событиям: ' + snapshot, 16, 130);
    ctx.fillStyle = keys.has('Space') ? '#22c55e' : '#334155';
    ctx.fillRect(16, 170, 120, 40);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('пробел ' + (keys.has('Space') ? 'нажат' : 'отпущен'), 24, 195);
  },
});
`,
});

export const mouseCanvas = playground({
  id: 'game-mouse-canvas',
  title: 'Мышь: координаты холста, нажатия и перетаскивание',
  env: 'game',
  code: `
// Двигай мышью по холсту: прицел следует за курсором. Клик ставит круг, зажатая кнопка рисует линию.
// В песочнице координаты уже в пикселях холста (как после пересчёта из урока).
const dots = [];
let trail = [];

addEventListener('mousedown', (e) => {
  dots.push({ x: e.x, y: e.y, button: e.button });
  if (dots.length > 30) dots.shift();
});
addEventListener('mouseup', () => { trail = []; });

runGame({
  update() {
    if (mouse.down) trail.push({ x: mouse.x, y: mouse.y });
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    trail.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.stroke();
    for (const d of dots) {
      ctx.fillStyle = d.button === 2 ? '#a78bfa' : '#f97316';
      ctx.beginPath(); ctx.arc(d.x, d.y, 8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mouse.x - 10, mouse.y); ctx.lineTo(mouse.x + 10, mouse.y);
    ctx.moveTo(mouse.x, mouse.y - 10); ctx.lineTo(mouse.x, mouse.y + 10);
    ctx.stroke();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('мышь: x=' + mouse.x.toFixed(0) + ' y=' + mouse.y.toFixed(0) + (mouse.down ? ' (зажата)' : ''), 12, 22);
  },
});
`,
});

// ---------- Задачи ----------

export const moveVectorTask = exercise({
  id: 'game-move-vector',
  title: 'Куда хочет идти игрок: стрелки, WASD и диагональ',
  level: 'J',
  starter: `
/**
 * moveVector(keys) — куда игрок хочет двигаться. keys — Set из KeyboardEvent.code (нажатые сейчас клавиши).
 * Возвращает { x, y }, где x: -1 влево … 1 вправо, y: -1 ВВЕРХ … 1 вниз (ось y на экране смотрит вниз).
 * Влево: ArrowLeft или KeyA. Вправо: ArrowRight или KeyD. Вверх: ArrowUp или KeyW. Вниз: ArrowDown или KeyS.
 *  - обе противоположные клавиши вместе дают 0 по этой оси;
 *  - две клавиши одного направления (ArrowLeft и KeyA вместе) — всё равно -1, не -2;
 *  - по диагонали длина вектора должна быть 1: умножить x и y на Math.SQRT1_2 (≈ 0,7071).
 */
function moveVector(keys) {
  let x = 0;
  if (keys.has('ArrowLeft')) x -= 1;
  if (keys.has('ArrowRight')) x += 1;
  return { x, y: 0 };
}
`,
  solution: `
function moveVector(keys) {
  const pressed = (codes) => codes.some((c) => keys.has(c));
  let x = (pressed(['ArrowRight', 'KeyD']) ? 1 : 0) - (pressed(['ArrowLeft', 'KeyA']) ? 1 : 0);
  let y = (pressed(['ArrowDown', 'KeyS']) ? 1 : 0) - (pressed(['ArrowUp', 'KeyW']) ? 1 : 0);
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}
`,
  tests: `
it('ничего не нажато — стоим', () => {
  expect(moveVector(new Set())).toEqual({ x: 0, y: 0 });
});
it('стрелки и WASD по осям', () => {
  expect(moveVector(new Set(['ArrowLeft']))).toEqual({ x: -1, y: 0 });
  expect(moveVector(new Set(['KeyD']))).toEqual({ x: 1, y: 0 });
  expect(moveVector(new Set(['KeyW']))).toEqual({ x: 0, y: -1 });
  expect(moveVector(new Set(['ArrowDown']))).toEqual({ x: 0, y: 1 });
});
it('противоположные клавиши гасят друг друга', () => {
  expect(moveVector(new Set(['KeyA', 'KeyD']))).toEqual({ x: 0, y: 0 });
  expect(moveVector(new Set(['ArrowUp', 'KeyS']))).toEqual({ x: 0, y: 0 });
});
it('одно направление двумя клавишами — всё равно 1', () => {
  expect(moveVector(new Set(['ArrowLeft', 'KeyA']))).toEqual({ x: -1, y: 0 });
});
it('по диагонали длина вектора 1', () => {
  const v = moveVector(new Set(['KeyW', 'KeyD']));
  expect(v.x).toBeCloseTo(0.7071, 4);
  expect(v.y).toBeCloseTo(-0.7071, 4);
  expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 9);
});
it('диагональ не появляется, если одна ось погашена', () => {
  expect(moveVector(new Set(['KeyA', 'KeyD', 'KeyS']))).toEqual({ x: 0, y: 1 });
});
it('смотрим на code, а не на key: буква «a» в Set — не клавиша KeyA', () => {
  expect(moveVector(new Set(['a', 'w']))).toEqual({ x: 0, y: 0 });
});
`,
  hints: [
    'Для каждой оси: «есть ли хоть одна клавиша вправо» (1 или 0) минус «есть ли хоть одна клавиша влево». Так две клавиши одного направления не дают 2.',
    '`codes.some((c) => keys.has(c))` — проверка «нажата хоть одна из списка».',
    'Диагональ — когда и x, и y не равны нулю. Тогда оба умножаются на `Math.SQRT1_2`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Ось как разность двух проверок', text: 'Для оси x: 1, если нажата любая клавиша «вправо», минус 1, если нажата любая клавиша «влево». Обе нажаты — 1 − 1 = 0, ни одной — 0 − 0 = 0. Так противоположные клавиши гасятся сами, без отдельного `if`.', code: `let x = (pressed(['ArrowRight', 'KeyD']) ? 1 : 0)\n      - (pressed(['ArrowLeft',  'KeyA']) ? 1 : 0);` },
      { title: 'Почему не «x += 1» на каждую клавишу', text: 'Если игрок держит ArrowRight и KeyD одновременно (левая рука на WASD, правая на стрелках), `x += 1` дважды даст 2 — персонаж побежит вдвое быстрее. Проверка «хоть одна из списка» превращает любое число клавиш одного направления в 1.' },
      { title: 'Диагональ длиннее', text: 'Вправо и вниз: вектор (1, 1). Его длина — √(1² + 1²) = √2 ≈ 1,414. Скорость по диагонали в 1,414 раза выше, чем по прямой — это баг многих игр. Умножаем обе компоненты на 1 / √2 ≈ 0,7071: (0,7071; 0,7071) имеет длину √(0,5 + 0,5) = 1.', code: `if (x !== 0 && y !== 0) {\n  x *= Math.SQRT1_2;\n  y *= Math.SQRT1_2;\n}` },
      { title: 'Минус у «вверх»', text: 'На холсте y растёт вниз: «вверх» — это y = −1. Так устроен и canvas, и CSS. Знак — первое, что путают.' },
    ],
    mistakes: [
      'Сравнивать `e.key === \'a\'` вместо `code`: на русской или французской раскладке «a» — другая физическая клавиша.',
      '`x += 1` на каждую нажатую клавишу — две клавиши одного направления дают скорость 2.',
      'Нормализовать всегда, даже по прямой: (1, 0) × 0,7071 — персонаж идёт медленнее, чем нужно.',
      'Забыть, что «вверх» — это y = −1.',
    ],
  },
});

export const createInputTask = exercise({
  id: 'game-create-input',
  title: '🔧 Ввод со снимком кадра: isDown, pressed, released',
  level: 'M',
  env: 'game',
  starter: `
/**
 * createInput() → input — слой между событиями браузера и игрой.
 *  input.handle(event) — вызывать из обработчиков; event = { type: 'keydown' | 'keyup' | 'blur', code, repeat }
 *  input.isDown(code)   — клавиша нажата прямо сейчас (состояние)
 *  input.pressed(code)  — клавишу НАЖАЛИ с прошлого endFrame() (событие «в этом кадре»), даже если она уже отпущена
 *  input.released(code) — клавишу ОТПУСТИЛИ с прошлого endFrame()
 *  input.endFrame()     — «сфотографировали»: забыть pressed и released
 * Правила:
 *  - keydown с repeat: true (автоповтор при удержании) — игнорировать;
 *  - keydown для уже нажатой клавиши и keyup для не нажатой — игнорировать;
 *  - blur (окно потеряло фокус): все нажатые клавиши считаются отпущенными — и попадают в released.
 */
function createInput() {
  const down = new Set();
  return {
    handle(event) {
      if (event.type === 'keydown') down.add(event.code);
      if (event.type === 'keyup') down.delete(event.code);
    },
    isDown: (code) => down.has(code),
    pressed: (code) => false,
    released: (code) => false,
    endFrame() {},
  };
}
`,
  solution: `
function createInput() {
  const down = new Set();
  const pressedNow = new Set();
  const releasedNow = new Set();
  return {
    handle(event) {
      if (event.type === 'keydown') {
        if (event.repeat || down.has(event.code)) return;
        down.add(event.code);
        pressedNow.add(event.code);
      } else if (event.type === 'keyup') {
        if (!down.has(event.code)) return;
        down.delete(event.code);
        releasedNow.add(event.code);
      } else if (event.type === 'blur') {
        for (const code of down) releasedNow.add(code);
        down.clear();
      }
    },
    isDown: (code) => down.has(code),
    pressed: (code) => pressedNow.has(code),
    released: (code) => releasedNow.has(code),
    endFrame() {
      pressedNow.clear();
      releasedNow.clear();
    },
  };
}
`,
  demo: `
// Квадрат едет стрелками (isDown — состояние) и меняет цвет при каждом нажатии пробела (pressed — событие).
const input = createInput();
addEventListener('keydown', (e) => input.handle({ type: 'keydown', code: e.code, repeat: e.repeat }));
addEventListener('keyup', (e) => input.handle({ type: 'keyup', code: e.code }));
addEventListener('blur', () => input.handle({ type: 'blur' }));

const colors = ['#f97316', '#38bdf8', '#22c55e', '#a78bfa'];
let color = 0, taps = 0;
const sq = { x: width / 2, y: height / 2 };

runGame({
  update(dt) {
    if (input.isDown('ArrowLeft')) sq.x -= 200 * dt;
    if (input.isDown('ArrowRight')) sq.x += 200 * dt;
    if (input.isDown('ArrowUp')) sq.y -= 200 * dt;
    if (input.isDown('ArrowDown')) sq.y += 200 * dt;
    if (input.pressed('Space')) { color = (color + 1) % colors.length; taps++; }
    input.endFrame();
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = colors[color];
    ctx.fillRect(sq.x - 16, sq.y - 16, 32, 32);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('стрелки — ход, пробел — смена цвета, нажатий: ' + taps, 12, 22);
  },
});
// Автопилот превью: квадрат объезжает круг, пробел нажимается 5 раз — цвет меняется, только если pressed работает
autoplay([
  [0, 'down', 'ArrowRight'], [0.3, 'tap', 'Space'], [0.8, 'up', 'ArrowRight'], [0.8, 'down', 'ArrowDown'], [0.9, 'tap', 'Space'],
  [1.4, 'up', 'ArrowDown'], [1.4, 'down', 'ArrowLeft'], [1.5, 'tap', 'Space'], [2.1, 'tap', 'Space'], [2.2, 'up', 'ArrowLeft'],
  [2.2, 'down', 'ArrowUp'], [2.7, 'tap', 'Space'], [2.8, 'up', 'ArrowUp'],
], { loop: 3, reset() { sq.x = width / 2; sq.y = height / 2; } });
`,
  tests: `
const ev = (type, code, extra = {}) => ({ type, code, ...extra });
it('isDown — состояние: нажата до отпускания', () => {
  const input = createInput();
  expect(input.isDown('Space')).toBe(false);
  input.handle(ev('keydown', 'Space'));
  expect(input.isDown('Space')).toBe(true);
  input.endFrame();
  expect(input.isDown('Space')).toBe(true);
  input.handle(ev('keyup', 'Space'));
  expect(input.isDown('Space')).toBe(false);
});
it('pressed — только в кадре нажатия', () => {
  const input = createInput();
  input.handle(ev('keydown', 'Space'));
  expect(input.pressed('Space')).toBe(true);
  expect(input.pressed('KeyA')).toBe(false);
  input.endFrame();
  expect(input.pressed('Space')).toBe(false);
  expect(input.isDown('Space')).toBe(true);
});
it('released — только в кадре отпускания', () => {
  const input = createInput();
  input.handle(ev('keydown', 'Space'));
  input.endFrame();
  input.handle(ev('keyup', 'Space'));
  expect(input.released('Space')).toBe(true);
  input.endFrame();
  expect(input.released('Space')).toBe(false);
});
it('короткое нажатие: нажали и отпустили до endFrame — pressed и released есть, isDown нет', () => {
  const input = createInput();
  input.handle(ev('keydown', 'KeyX'));
  input.handle(ev('keyup', 'KeyX'));
  expect(input.pressed('KeyX')).toBe(true);
  expect(input.released('KeyX')).toBe(true);
  expect(input.isDown('KeyX')).toBe(false);
});
it('автоповтор (repeat: true) не считается новым нажатием', () => {
  const input = createInput();
  input.handle(ev('keydown', 'Space'));
  input.endFrame();
  input.handle(ev('keydown', 'Space', { repeat: true }));
  expect(input.pressed('Space')).toBe(false);
  expect(input.isDown('Space')).toBe(true);
});
it('повторный keydown без repeat у уже нажатой клавиши — не pressed', () => {
  const input = createInput();
  input.handle(ev('keydown', 'Space'));
  input.endFrame();
  input.handle(ev('keydown', 'Space'));
  expect(input.pressed('Space')).toBe(false);
});
it('keyup у ненажатой клавиши игнорируется', () => {
  const input = createInput();
  input.handle(ev('keyup', 'Space'));
  expect(input.released('Space')).toBe(false);
});
it('blur отпускает все клавиши и записывает их в released', () => {
  const input = createInput();
  input.handle(ev('keydown', 'KeyA'));
  input.handle(ev('keydown', 'Space'));
  input.endFrame();
  input.handle({ type: 'blur' });
  expect(input.isDown('KeyA')).toBe(false);
  expect(input.isDown('Space')).toBe(false);
  expect(input.released('KeyA')).toBe(true);
  expect(input.released('Space')).toBe(true);
  input.endFrame();
  expect(input.released('KeyA')).toBe(false);
});
it('у каждого input своя память', () => {
  const a = createInput(), b = createInput();
  a.handle(ev('keydown', 'Space'));
  expect(b.isDown('Space')).toBe(false);
});
`,
  hints: [
    'Три набора: `down` (нажаты сейчас), `pressedNow` и `releasedNow` (что случилось с прошлого `endFrame`). `endFrame` чистит последние два.',
    'В `keydown`: если `event.repeat` или клавиша уже в `down` — выйти; иначе добавить и в `down`, и в `pressedNow`.',
    'В `blur`: для каждой клавиши из `down` добавить её в `releasedNow`, потом `down.clear()`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Состояние и события — разное', text: '«Клавиша нажата сейчас» — состояние: оно держится, пока палец на клавише. «Клавишу нажали» — событие: случилось один раз. Для движения нужно состояние, для прыжка — событие (иначе зажатая клавиша прыгает каждый кадр). Один набор `down` умеет только первое.', code: `const down = new Set();          // состояние\nconst pressedNow = new Set();    // события с прошлого endFrame\nconst releasedNow = new Set();` },
      { title: 'keydown', text: 'Браузер, пока клавиша зажата, присылает keydown снова и снова (автоповтор, `repeat: true`). Новое нажатие — это keydown, когда клавиши ещё не было в `down`. Только тогда пишем её в `pressedNow`.', code: `if (event.repeat || down.has(event.code)) return;\ndown.add(event.code);\npressedNow.add(event.code);` },
      { title: 'keyup и короткие нажатия', text: 'Отпускание убирает клавишу из `down` и записывает в `releasedNow`. Клавиша может оказаться и в `pressedNow`, и в `releasedNow`, хотя `isDown` уже false: нажали и отпустили между двумя кадрами. Опрос состояния такое нажатие пропустил бы, а набор событий — нет.' },
      { title: 'blur', text: 'Если игрок зажал клавишу и переключил окно (Alt+Tab), keyup придёт в другое окно — клавиша «залипнет». Поэтому blur отпускает всё сам, а отпущенные клавиши попадают в `released` (чтобы, например, отпущенная кнопка заряда выстрелила).' },
      { title: 'endFrame', text: 'Игра вызывает `endFrame()` после того, как все `update` кадра прочитали ввод: события «с прошлого раза» забываются, состояние `down` остаётся. Где именно вызывать при фиксированном шаге — следующая задача.', code: `endFrame() {\n  pressedNow.clear();\n  releasedNow.clear();\n}` },
    ],
    mistakes: [
      'Хранить только `down` — «нажатие» тогда определяется сравнением состояний, и короткий тап пропадает.',
      'Не игнорировать `repeat`: зажатая клавиша «нажимается» 30 раз в секунду.',
      'Не обработать `blur`: клавиша залипает, персонаж бежит сам.',
      'Одна общая память на все input (переменная снаружи `createInput`).',
    ],
  },
});

export const tapLoopBug = exercise({
  id: 'game-tap-loop-bug',
  title: 'Прыжок срабатывает не всегда (или дважды)',
  kind: 'bug',
  level: 'M',
  env: 'game',
  starter: `
// Игра с фиксированным шагом. Ввод — снимок кадра: pressed(code) верен, пока не вызван input.endFrame().
// Баг: на мониторе 144 Гц и при шаге 1/20 часть нажатий пробела вообще не прыгает, а при 30 к/с и шаге 1/60
// иногда прыгает дважды. Найди причину в createLoop и исправь её (createInput менять не нужно).
function createInput() {
  const down = new Set();
  const pressedNow = new Set();
  return {
    handle(event) {
      if (event.type === 'keydown') {
        if (event.repeat || down.has(event.code)) return;
        down.add(event.code);
        pressedNow.add(event.code);
      } else if (event.type === 'keyup') {
        down.delete(event.code);
      }
    },
    isDown: (code) => down.has(code),
    pressed: (code) => pressedNow.has(code),
    endFrame() {
      pressedNow.clear();
    },
  };
}

function createLoop({ step, update, input, maxFrame = 0.25 }) {
  let acc = 0;
  let last = null;
  return function tick(t) {
    const dt = last === null ? 0 : Math.min((t - last) / 1000, maxFrame);
    last = t;
    acc += dt;
    while (acc >= step - 1e-9) {
      update(step);
      acc -= step;
    }
    input.endFrame();
  };
}
`,
  solution: `
function createInput() {
  const down = new Set();
  const pressedNow = new Set();
  return {
    handle(event) {
      if (event.type === 'keydown') {
        if (event.repeat || down.has(event.code)) return;
        down.add(event.code);
        pressedNow.add(event.code);
      } else if (event.type === 'keyup') {
        down.delete(event.code);
      }
    },
    isDown: (code) => down.has(code),
    pressed: (code) => pressedNow.has(code),
    endFrame() {
      pressedNow.clear();
    },
  };
}

function createLoop({ step, update, input, maxFrame = 0.25 }) {
  let acc = 0;
  let last = null;
  return function tick(t) {
    const dt = last === null ? 0 : Math.min((t - last) / 1000, maxFrame);
    last = t;
    acc += dt;
    while (acc >= step - 1e-9) {
      update(step);
      input.endFrame();
      acc -= step;
    }
  };
}
`,
  demo: `
// Прыгающий квадрат, update 20 раз в секунду. Пробел — прыжок. В начальном коде тапы теряются.
const input = createInput();
addEventListener('keydown', (e) => input.handle({ type: 'keydown', code: e.code, repeat: e.repeat }));
addEventListener('keyup', (e) => input.handle({ type: 'keyup', code: e.code }));

const FLOOR = height - 40;
let y = FLOOR, vy = 0, jumps = 0;
const tick = createLoop({
  step: 1 / 20,
  input,
  update(dt) {
    if (input.pressed('Space') && y >= FLOOR) { vy = -420; jumps++; }
    vy += 900 * dt;
    y = Math.min(FLOOR, y + vy * dt);
    if (y >= FLOOR) vy = 0;
  },
});
function frame(t) {
  tick(t);
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(width / 2 - 16, y - 16, 32, 32);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '13px sans-serif';
  ctx.fillText('прыжков: ' + jumps, 12, 22);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `
const make = (step) => {
  const input = createInput();
  let jumps = 0;
  const tick = createLoop({ step, input, update: () => { if (input.pressed('Space')) jumps++; } });
  const tap = () => { input.handle({ type: 'keydown', code: 'Space' }); input.handle({ type: 'keyup', code: 'Space' }); };
  return { input, tick, tap, jumps: () => jumps };
};
it('кадр без update: нажатие дожидается следующего update', () => {
  const g = make(0.125);
  g.tick(0);
  g.tap();
  g.tick(50);     // прошло 50 мс — шага (125 мс) ещё нет
  expect(g.jumps()).toBe(0);
  g.tick(130);    // накопилось 130 мс — один update
  expect(g.jumps()).toBe(1);
});
it('кадр с двумя update: прыжок один', () => {
  const g = make(0.125);
  g.tick(0);
  g.input.handle({ type: 'keydown', code: 'Space' });
  g.tick(250);    // 250 мс = ровно два шага
  expect(g.jumps()).toBe(1);
});
it('каждое нажатие — один прыжок, при любых кадрах', () => {
  const g = make(0.125);
  let t = 0;
  g.tick(t);
  for (let k = 1; k <= 4; k++) {
    g.tap();
    t += 60;
    g.tick(t);      // шага ещё нет
    t += 70;
    g.tick(t);      // шаг есть: ровно один прыжок
    expect(g.jumps()).toBe(k);
  }
});
it('без нажатий прыжков нет', () => {
  const g = make(0.125);
  [0, 130, 260, 390].forEach(g.tick);
  expect(g.jumps()).toBe(0);
});
it('обычный режим — один кадр, один update — по-прежнему работает', () => {
  const g = make(0.125);
  g.tick(0);
  g.tap();
  g.tick(125);
  expect(g.jumps()).toBe(1);
  g.tick(250);
  expect(g.jumps()).toBe(1);
});
`,
  hints: [
    'Кадров экрана и вызовов update не поровну: за кадр бывает 0, 1 или несколько update. Где сейчас вызывается `input.endFrame()` — относительно `while`?',
    'Снимок ввода должен жить ровно до тех пор, пока его прочитал update. Значит, «забыть» pressed надо после каждого update, а не после каждого кадра экрана.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что видно на числах', text: 'Шаг 125 мс, кадры экрана каждые ~7 мс (144 Гц). Нажатие пришло между кадрами 3 и 4. Кадры 3 и 4: update нет (в аккумуляторе меньше 125 мс), но `endFrame()` в конце `tick` уже стёр pressed. Когда update наконец случился, нажатия «не было» — прыжок потерян.' },
      { title: 'И обратная беда', text: 'Шаг 1/60, кадр 30 к/с (33 мс): за кадр два update подряд, `endFrame()` — только после обоих. Оба update видят `pressed(\'Space\') === true` — два прыжка от одного нажатия (двойной выстрел, двойной прыжок).' },
      { title: 'Исправление', text: 'Ввод — снимок на один update. Забываем pressed сразу после того, как update его прочитал: `endFrame()` переезжает внутрь `while`. Тогда первое update в кадре видит нажатие, второе — уже нет; а кадр без update ничего не стирает, нажатие ждёт следующего.', code: `while (acc >= step - 1e-9) {\n  update(step);\n  input.endFrame();   // снимок прочитан — забыли\n  acc -= step;\n}` },
      { title: 'Что остаётся неизменным', text: '`isDown` (состояние) от этого не страдает — оно не стирается никогда. Проблема только у событий «в этом кадре»: у них нет собственной длительности, и привязывать их надо к тому, кто их читает, то есть к update.' },
    ],
    mistakes: [
      'Вызывать `endFrame()` в draw или в конце rAF-колбэка при фиксированном шаге.',
      'Читать pressed в draw, а не в update: draw вызывается в другом ритме.',
      'Лечить дрожью: «вызывать update хотя бы раз в кадр» — ломает фиксированный шаг.',
    ],
  },
});

export const bindingsTask = exercise({
  id: 'game-bindings',
  title: 'Действия вместо клавиш: перенастройка управления',
  level: 'M',
  starter: `
/**
 * createBindings(defaults) — таблица «действие → клавиши (KeyboardEvent.code)».
 * defaults — например { jump: ['Space', 'KeyW'], left: ['ArrowLeft', 'KeyA'] }; сам объект менять нельзя.
 *  isActive(action, keys) — нажата ли хоть одна клавиша действия (keys — Set нажатых code); неизвестное действие — false
 *  codesFor(action)       — КОПИЯ массива клавиш действия ([] для неизвестного)
 *  actionsFor(code)       — какие действия используют клавишу, в порядке объявления
 *  addKey(action, code)   — добавить ещё одну клавишу (если её уже нет)
 *  rebind(action, code)   — заменить ВСЕ клавиши действия одной
 * Одна клавиша — одно действие: addKey и rebind снимают code с других действий и возвращают массив
 * названий тех, кто клавишу потерял (в порядке объявления).
 */
function createBindings(defaults) {
  return {
    isActive(action, keys) {
      return false;
    },
    codesFor(action) {
      return [];
    },
    actionsFor(code) {
      return [];
    },
    addKey(action, code) {
      return [];
    },
    rebind(action, code) {
      return [];
    },
  };
}
`,
  solution: `
function createBindings(defaults) {
  const map = new Map(Object.entries(defaults).map(([action, codes]) => [action, [...codes]]));
  const steal = (action, code) => {
    const lost = [];
    for (const [other, codes] of map) {
      if (other !== action && codes.includes(code)) {
        map.set(other, codes.filter((c) => c !== code));
        lost.push(other);
      }
    }
    return lost;
  };
  return {
    isActive(action, keys) {
      return (map.get(action) ?? []).some((code) => keys.has(code));
    },
    codesFor(action) {
      return [...(map.get(action) ?? [])];
    },
    actionsFor(code) {
      return [...map].filter(([, codes]) => codes.includes(code)).map(([action]) => action);
    },
    addKey(action, code) {
      const lost = steal(action, code);
      const codes = map.get(action);
      if (!codes.includes(code)) codes.push(code);
      return lost;
    },
    rebind(action, code) {
      const lost = steal(action, code);
      map.set(action, [code]);
      return lost;
    },
  };
}
`,
  tests: `
const defaults = () => ({ jump: ['Space', 'KeyW'], left: ['ArrowLeft', 'KeyA'], fire: ['KeyF'] });
it('isActive: любая из клавиш действия', () => {
  const b = createBindings(defaults());
  expect(b.isActive('jump', new Set(['KeyW']))).toBe(true);
  expect(b.isActive('jump', new Set(['Space', 'KeyD']))).toBe(true);
  expect(b.isActive('jump', new Set(['KeyA']))).toBe(false);
  expect(b.isActive('jump', new Set())).toBe(false);
});
it('неизвестное действие не падает', () => {
  const b = createBindings(defaults());
  expect(b.isActive('swim', new Set(['Space']))).toBe(false);
  expect(b.codesFor('swim')).toEqual([]);
});
it('codesFor возвращает копию', () => {
  const b = createBindings(defaults());
  b.codesFor('jump').push('KeyZ');
  expect(b.codesFor('jump')).toEqual(['Space', 'KeyW']);
});
it('actionsFor', () => {
  const b = createBindings(defaults());
  expect(b.actionsFor('KeyA')).toEqual(['left']);
  expect(b.actionsFor('KeyQ')).toEqual([]);
});
it('rebind заменяет все клавиши действия', () => {
  const b = createBindings(defaults());
  expect(b.rebind('fire', 'KeyJ')).toEqual([]);
  expect(b.codesFor('fire')).toEqual(['KeyJ']);
  expect(b.isActive('fire', new Set(['KeyF']))).toBe(false);
  expect(b.isActive('fire', new Set(['KeyJ']))).toBe(true);
  expect(b.rebind('jump', 'KeyJ')).toEqual(['fire']);
});
it('rebind на занятую клавишу забирает её у другого действия', () => {
  const b = createBindings(defaults());
  expect(b.rebind('fire', 'Space')).toEqual(['jump']);
  expect(b.codesFor('jump')).toEqual(['KeyW']);
  expect(b.actionsFor('Space')).toEqual(['fire']);
});
it('addKey добавляет без дублей', () => {
  const b = createBindings(defaults());
  expect(b.addKey('fire', 'KeyG')).toEqual([]);
  b.addKey('fire', 'KeyG');
  expect(b.codesFor('fire')).toEqual(['KeyF', 'KeyG']);
});
it('addKey тоже забирает клавишу у другого действия', () => {
  const b = createBindings(defaults());
  expect(b.addKey('fire', 'ArrowLeft')).toEqual(['left']);
  expect(b.codesFor('left')).toEqual(['KeyA']);
});
it('переданный объект defaults не меняется', () => {
  const d = defaults();
  const b = createBindings(d);
  b.rebind('jump', 'KeyZ');
  b.addKey('left', 'KeyQ');
  expect(d).toEqual(defaults());
});
`,
  hints: [
    'Хранить внутри `Map` с копиями массивов: `new Map(Object.entries(defaults).map(([a, c]) => [a, [...c]]))` — тогда `defaults` не пострадает.',
    'Общий помощник `steal(action, code)`: пройти по другим действиям, убрать `code` и собрать названия. И `addKey`, и `rebind` начинаются с него.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем действия', text: 'Код игры спрашивает «нажат ли прыжок?», а не «нажат ли пробел?». Тогда прыжок вешается на пробел, W и кнопку геймпада сразу, а игрок может переназначить клавишу, не трогая логику игры. Таблица «действие → клавиши» — единственное место, где знают про конкретные клавиши.' },
      { title: 'Копии, а не ссылки', text: 'Если сохранить массивы из `defaults` как есть, `push` в `addKey` изменит чужой объект — а он может быть общим «заводским» набором. Копируем массивы при создании, и `codesFor` тоже отдаёт копию.', code: `const map = new Map(Object.entries(defaults)\n  .map(([action, codes]) => [action, [...codes]]));` },
      { title: 'Конфликт клавиш', text: 'Если игрок назначил на «огонь» пробел, а пробел уже «прыжок», остаются два плохих варианта: два действия на одной клавише или молча отобрать клавишу. Мы забираем и возвращаем список «потерявших», чтобы меню показало «Прыжок теперь без клавиши — назначьте».', code: `const lost = steal(action, code);\nmap.set(action, [code]);\nreturn lost;` },
      { title: 'isActive', text: 'Действие активно, если нажата любая из его клавиш: `some`. Тот же приём, что в `moveVector`.' },
    ],
    mistakes: [
      'Сохранить массивы `defaults` без копирования — перенастройка меняет «заводские» значения.',
      'Привязать действие к `e.key`: после смены раскладки или Shift клавиша «пропадает».',
      'Дать одной клавише два действия без предупреждения: нажал «огонь» — и прыгнул.',
    ],
  },
});

export const deadZoneTask = exercise({
  id: 'game-dead-zone',
  title: 'Мёртвая зона стика геймпада: по осям и радиальная',
  level: 'M',
  starter: `
/**
 * Стик геймпада даёт два числа от -1 до 1 (x вправо, y ВНИЗ). В покое они не ровно 0, а 0,03 или -0,07 —
 * «дрейф». Поэтому маленькие отклонения (меньше мёртвой зоны dz, например 0,2) надо обнулять.
 *
 * deadZoneAxis(v, dz) — по одной оси: |v| ≤ dz → 0; иначе значение пересчитывается так, чтобы сразу за
 *   границей зоны получался 0, а на краю стика (±1) — по-прежнему ±1: sign(v) · (|v| − dz) / (1 − dz).
 *
 * deadZoneRadial(x, y, dz) → { x, y } — для всего стика сразу. Длина вектора m = √(x² + y²).
 *   m ≤ dz → { x: 0, y: 0 }. Иначе новая длина m' = min(1, (m − dz) / (1 − dz)), направление не меняется:
 *   результат — (x, y), умноженные на m' / m.
 */
function deadZoneAxis(v, dz) {
  return v;
}

function deadZoneRadial(x, y, dz) {
  return { x, y };
}
`,
  solution: `
function deadZoneAxis(v, dz) {
  if (Math.abs(v) <= dz) return 0;
  return Math.sign(v) * (Math.abs(v) - dz) / (1 - dz);
}

function deadZoneRadial(x, y, dz) {
  const m = Math.hypot(x, y);
  if (m <= dz) return { x: 0, y: 0 };
  const k = Math.min(1, (m - dz) / (1 - dz)) / m;
  return { x: x * k, y: y * k };
}
`,
  tests: `
it('по оси: внутри зоны — 0', () => {
  expect(deadZoneAxis(0.1, 0.2)).toBe(0);
  expect(deadZoneAxis(-0.2, 0.2)).toBe(0);
  expect(deadZoneAxis(0, 0.2)).toBe(0);
});
it('по оси: за границей плавно растёт с нуля, на краю — 1', () => {
  expect(deadZoneAxis(0.5, 0.2)).toBeCloseTo(0.375, 9);
  expect(deadZoneAxis(-0.6, 0.2)).toBeCloseTo(-0.5, 9);
  expect(deadZoneAxis(1, 0.2)).toBeCloseTo(1, 9);
  expect(deadZoneAxis(-1, 0.2)).toBeCloseTo(-1, 9);
  expect(deadZoneAxis(0.2001, 0.2)).toBeCloseTo(0, 3);
});
it('радиально: внутри круга — (0, 0), даже если одна ось больше половины зоны', () => {
  expect(deadZoneRadial(0.15, 0.15, 0.3)).toEqual({ x: 0, y: 0 });
  expect(deadZoneRadial(0.2, 0, 0.2)).toEqual({ x: 0, y: 0 });
});
it('радиально: направление сохраняется, длина пересчитывается', () => {
  const v = deadZoneRadial(0.5, 0.15, 0.2);
  expect(v.x).toBeCloseTo(0.3855, 4);
  expect(v.y).toBeCloseTo(0.1157, 4);
  expect(Math.atan2(v.y, v.x)).toBeCloseTo(Math.atan2(0.15, 0.5), 9);
});
it('радиально: по осям направление ломается, радиально — нет', () => {
  const axis = { x: deadZoneAxis(0.5, 0.2), y: deadZoneAxis(0.15, 0.2) };
  expect(axis.y).toBe(0);      // по осям: ушло в строго горизонталь
  expect(deadZoneRadial(0.5, 0.15, 0.2).y).toBeGreaterThan(0.1);
});
it('радиально: на краю круга длина 1, по диагонали (1, 1) — тоже не больше 1', () => {
  const edge = deadZoneRadial(0.6, 0.8, 0.2);
  expect(edge.x).toBeCloseTo(0.6, 9);
  expect(edge.y).toBeCloseTo(0.8, 9);
  const corner = deadZoneRadial(1, 1, 0.2);
  expect(Math.hypot(corner.x, corner.y)).toBeCloseTo(1, 9);
  expect(corner.x).toBeCloseTo(0.7071, 4);
});
it('радиально: минус сохраняется', () => {
  const v = deadZoneRadial(-0.6, 0.8, 0.2);
  expect(v.x).toBeCloseTo(-0.6, 9);
  expect(v.y).toBeCloseTo(0.8, 9);
});
`,
  hints: [
    'Для оси: `Math.sign(v) * (Math.abs(v) - dz) / (1 - dz)`. Проверь на числах: dz = 0,2, v = 0,5 → (0,5 − 0,2) / 0,8 = 0,375.',
    'Для круга: `m = Math.hypot(x, y)`; новая длина `Math.min(1, (m - dz) / (1 - dz))`; множитель для обоих чисел — новая длина, делённая на старую `m`.',
    'Корень из суммы квадратов на диагонали (1, 1) даёт 1,414 — поэтому длина ограничена сверху через `Math.min(1, …)`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем зона', text: 'Аналоговый стик в покое выдаёт не 0, а мелочь: x = 0,04, y = −0,06. Без мёртвой зоны персонаж медленно уезжает сам. Зона 0,2 говорит: «всё, что меньше 20% хода стика, — это ноль».' },
      { title: 'Пересчёт, чтобы не было скачка', text: 'Если просто обнулять `|v| < 0,2`, сразу за границей скорость скачет с 0 до 0,2. Пересчёт `(|v| − 0,2) / 0,8` растягивает «живую» часть 0,2…1 на 0…1: на границе 0, на краю 1. Для v = 0,5: (0,5 − 0,2) / 0,8 = 0,375; для v = 0,6: 0,4 / 0,8 = 0,5.', code: `return Math.sign(v) * (Math.abs(v) - dz) / (1 - dz);` },
      { title: 'Почему по осям плохо', text: 'Стик (0,5; 0,15), угол ≈ 16,7° от горизонтали. По осям: x → 0,375, а y = 0,15 < 0,2 → 0. Результат (0,375; 0) — строго вправо, направление исказилось. Игрок целится чуть вверх, а персонаж идёт горизонтально; в играх с точным прицелом это заметно как «прилипание к осям».' },
      { title: 'Радиально: длина, а не координаты', text: 'Меряем длину стика m = √(0,5² + 0,15²) = √0,2725 ≈ 0,522. Это больше 0,2 → зона пройдена. Новая длина m′ = (0,522 − 0,2) / 0,8 ≈ 0,4025. Направление не меняем: умножаем обе координаты на m′ / m ≈ 0,771: (0,3855; 0,1157). Угол снова 16,7°.', code: `const m = Math.hypot(x, y);\nconst k = Math.min(1, (m - dz) / (1 - dz)) / m;\nreturn { x: x * k, y: y * k };` },
      { title: 'Край стика', text: 'Физический стик ограничен кругом, но в диагонали некоторые геймпады дают (1; 1): длина 1,414. `Math.min(1, …)` обрезает её, иначе по диагонали персонаж бежал бы быстрее — тот же эффект, что у клавиатуры в `moveVector`.' },
    ],
    mistakes: [
      'Обнулять без пересчёта — на границе зоны скорость скачком становится 0,2.',
      'Делить на `m`, когда `m = 0` (стик в покое): сначала проверка `m <= dz`, потом деление.',
      'Забыть `Math.sign(v)` — отрицательные значения станут положительными.',
      'Мёртвая зона по осям для стика, который задаёт направление.',
    ],
  },
});

export const canvasPointTask = exercise({
  id: 'game-canvas-point',
  title: 'Координаты мыши на холсте, растянутом стилями',
  level: 'M',
  starter: `
/**
 * Событие мыши даёт clientX и clientY — пиксели относительно окна браузера. Игра ждёт другое: координаты
 * на холсте, в его собственных единицах. Они совпадают, только если холст стоит в левом верхнем углу
 * окна и CSS не меняет его размер.
 *
 * toCanvasPoint(event, rect, canvas) → { x, y }
 *   event  — { clientX, clientY }
 *   rect   — то, что вернул canvas.getBoundingClientRect(): { left, top, width, height } — где холст на экране
 *            и какого он размера на экране (в CSS-пикселях)
 *   canvas — { width, height } — внутренний размер холста (атрибуты width и height, в пикселях холста)
 */
function toCanvasPoint(event, rect, canvas) {
  return { x: event.clientX, y: event.clientY };
}
`,
  solution: `
function toCanvasPoint(event, rect, canvas) {
  return {
    x: (event.clientX - rect.left) * (canvas.width / rect.width),
    y: (event.clientY - rect.top) * (canvas.height / rect.height),
  };
}
`,
  tests: `
it('холст в углу, масштаб 1', () => {
  const p = toCanvasPoint({ clientX: 100, clientY: 60 }, { left: 0, top: 0, width: 480, height: 270 }, { width: 480, height: 270 });
  expect(p).toEqual({ x: 100, y: 60 });
});
it('холст сдвинут: вычитаем его положение', () => {
  const p = toCanvasPoint({ clientX: 300, clientY: 200 }, { left: 100, top: 50, width: 480, height: 270 }, { width: 480, height: 270 });
  expect(p).toEqual({ x: 200, y: 150 });
});
it('холст уменьшен стилями вдвое: клик по середине даёт середину холста', () => {
  const rect = { left: 100, top: 50, width: 240, height: 135 };
  const p = toCanvasPoint({ clientX: 100 + 120, clientY: 50 + 67.5 }, rect, { width: 480, height: 270 });
  expect(p.x).toBeCloseTo(240, 9);
  expect(p.y).toBeCloseTo(135, 9);
});
it('холст растянут на всю ширину: масштаб больше нуля', () => {
  const rect = { left: 0, top: 10, width: 960, height: 540 };
  const p = toCanvasPoint({ clientX: 960, clientY: 550 }, rect, { width: 480, height: 270 });
  expect(p.x).toBeCloseTo(480, 9);
  expect(p.y).toBeCloseTo(270, 9);
});
it('разный масштаб по осям (холст сжат неравномерно)', () => {
  const rect = { left: 0, top: 0, width: 240, height: 270 };
  const p = toCanvasPoint({ clientX: 120, clientY: 135 }, rect, { width: 480, height: 270 });
  expect(p.x).toBeCloseTo(240, 9);
  expect(p.y).toBeCloseTo(135, 9);
});
it('левый верхний угол холста — (0, 0)', () => {
  const p = toCanvasPoint({ clientX: 40, clientY: 30 }, { left: 40, top: 30, width: 100, height: 50 }, { width: 480, height: 270 });
  expect(p).toEqual({ x: 0, y: 0 });
});
`,
  hints: [
    'Сначала от `clientX` вычесть `rect.left` — получится сдвиг внутри холста в экранных пикселях.',
    'Потом умножить на «сколько пикселей холста в одном экранном пикселе»: `canvas.width / rect.width`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Три системы координат', text: 'У холста два размера. **Внутренний**: атрибуты `width=480 height=270` — сколько пикселей в картинке, в этих единицах рисует `ctx`. **Экранный**: сколько места холст занимает на странице; его задают стили (`width: 100%`). Они совпадают редко: на ноутбуке холст 480×270 может быть растянут до 960×540.' },
      { title: 'Где холст', text: '`getBoundingClientRect()` возвращает прямоугольник холста в тех же единицах, что и `clientX` / `clientY`: `left` и `top` — где его угол, `width` и `height` — размер на экране. Поэтому `clientX − rect.left` — сдвиг клика внутри холста.', code: `const dx = event.clientX - rect.left;` },
      { title: 'Масштаб', text: 'Холст 480 пикселей показан в 240 экранных: одному экранному пикселю соответствует 480 / 240 = 2 пикселя холста. Клик в 60 экранных пикселях от левого края — это 120 на холсте. Формула: `dx × canvas.width / rect.width`. На числах: клик по середине уменьшенного холста (120 из 240) даёт 120 × 2 = 240 — середину холста 480.', code: `x: (event.clientX - rect.left) * (canvas.width / rect.width)` },
      { title: 'Откуда берут rect', text: 'В обработчике: `const rect = canvas.getBoundingClientRect()` — прямо в нём, а не один раз при загрузке: страница может прокрутиться, окно изменить размер. Не используйте `pageX`/`offsetX` без понимания: `pageX` считается от начала страницы (после прокрутки сдвинется), а `offsetX` отсчитывается от рамки элемента и ломается на вложенных объектах.' },
    ],
    mistakes: [
      'Использовать `clientX` напрямую: клики смещены на положение холста и промахиваются по масштабу.',
      'Взять `rect` один раз при загрузке: после прокрутки или изменения окна координаты уезжают.',
      'Делить на размер холста вместо размера на экране (`canvas.width / canvas.width`) — всегда даёт 1.',
      'Забыть про границу (border) и padding холста: `getBoundingClientRect` включает рамку, область рисования — внутри неё. Проще не задавать их у холста.',
    ],
  },
});

// ---------- Предскажи и квизы ----------

export const diagonalPredict = predict({
  id: 'game-diagonal-predict',
  level: 'J',
  code: `
const x = 1, y = 1;
console.log(Math.hypot(x, y).toFixed(3));
const k = Math.SQRT1_2;
console.log((x * k).toFixed(3), Math.hypot(x * k, y * k).toFixed(3));
`,
  expected: ['1.414', '0.707 1.000'],
});

export const codeKeyQuiz = quiz({
  id: 'game-code-key-quiz',
  level: 'J',
  question: 'Игра ставит движение на W A S D. Француз с раскладкой AZERTY жалуется, что клавиши «не на своих местах». Что сделать?',
  options: [
    { text: 'Слушать `e.code`: `KeyW`, `KeyA`, `KeyS`, `KeyD` — это положение клавиши на клавиатуре, а не буква', correct: true, explain: '`code` описывает физическую клавишу: левый верхний ряд «WASD» у американца и «ZQSD» у француза — одни и те же `KeyW KeyA KeyS KeyD`. Рука игрока остаётся на привычном месте.' },
    { text: 'Слушать `e.key`: `\'w\'`, `\'a\'`, `\'s\'`, `\'d\'`', explain: '`key` — это символ, который получился с учётом раскладки и Shift. На AZERTY на месте QWERTY-«W» находится «Z», на русской раскладке — «ц», и игра не реагирует.' },
    { text: 'Добавить в настройки выбор раскладки и сравнивать `e.key` с нужной буквой', explain: 'Работает, но это велосипед: `code` уже решает задачу без настройки. `key` нужен там, где важен символ (ввод имени игрока, подсказка «нажми E»).' },
  ],
});

export const blurQuiz = quiz({
  id: 'game-blur-quiz',
  level: 'M',
  question: 'Игрок зажал → и переключился в другое окно (Alt+Tab), отпустил стрелку там и вернулся. Что произойдёт, если игра слушает только keydown и keyup и не слушает blur?',
  options: [
    { text: 'Игра не получит keyup — клавиша останется в `keys`, персонаж побежит вправо сам, пока игрок не нажмёт и не отпустит → ещё раз', correct: true, explain: 'keyup приходит окну, у которого фокус. Поэтому на blur (окно потеряло фокус) надо очистить все клавиши и отпустить зажатое: так делает и `runGame` песочницы.' },
    { text: 'Браузер сам пошлёт keyup при потере фокуса', explain: 'Нет: браузер просто перестаёт доставлять события клавиатуры этому окну. Состояние, которое вёл ты, остаётся устаревшим.' },
    { text: 'Ничего: `keys.has(...)` всегда читает настоящее состояние клавиатуры', explain: '`keys` — это твой набор, он заполняется только теми событиями, которые ты обработал. Браузер не даёт спросить «нажата ли клавиша сейчас» — только события.' },
  ],
});

export const pointerQuiz = quiz({
  id: 'game-pointer-quiz',
  level: 'M',
  question: 'Чем Pointer Events (`pointerdown`, `pointermove`) удобнее для игры, чем `mousedown` и `touchstart`?',
  options: [
    { text: 'Один набор событий для мыши, пальца и стилуса: игра не дублирует код под каждое устройство', correct: true, explain: 'У `PointerEvent` есть `pointerType` (`mouse`, `touch`, `pen`), `pointerId` для нескольких пальцев и общие `clientX` / `clientY`.' },
    { text: 'С `pointerdown` не нужно пересчитывать координаты холста', explain: 'Нужно: `clientX` по-прежнему относительно окна, формула из задачи `toCanvasPoint` та же.' },
    { text: 'Они работают без фокуса окна и даже когда курсор вышел за холст', explain: 'Только через `setPointerCapture(pointerId)`: после него события идут холсту, пока кнопка зажата, даже за его границами. Без него — как у мыши.' },
  ],
});
