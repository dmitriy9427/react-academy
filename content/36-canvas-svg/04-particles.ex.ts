import { exercise, playground, quiz } from '../../src/data/types';

// Генератор «случайных» чисел с зерном: сцены повторяются от запуска к запуску.
const RAND = `
let seed = 7;
function rand() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
`;

// ---------- Песочницы ----------

export const dragDemo = playground({
  id: 'cv-particles-drag',
  title: 'Торможение «раз в кадр» и торможение «по времени»',
  env: 'game',
  code: `
// Два одинаковых облака частиц. Слева скорость умножается на 0.98 КАЖДЫЙ КАДР,
// справа — на Math.exp(-1.2 * dt), то есть по прошедшему времени.
// На 60 кадрах в секунду они почти совпадают. Переключи «экран» песочницы на 5 или 30 кадров — левое улетит дальше.
${RAND}
function burst(cx) {
  const list = [];
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const s = 60 + rand() * 90;
    list.push({ x: cx, y: 125, vx: Math.cos(a) * s, vy: Math.sin(a) * s });
  }
  return list;
}

let left = burst(120);
let right = burst(360);
let age = 0;
let last = null;

function move(list, k, dt) {
  for (const p of list) {
    p.vx *= k;
    p.vy *= k;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
}

function frame(ms) {
  const dt = last === null ? 0 : Math.min((ms - last) / 1000, 0.25);
  last = ms;
  age += dt;
  if (age > 2) { age = 0; left = burst(120); right = burst(360); }
  if (dt > 0) {
    move(left, 0.98, dt);                  // зависит от числа кадров
    move(right, Math.exp(-1.2 * dt), dt);  // зависит от времени
  }
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#f87171';
  for (const p of left) ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  ctx.fillStyle = '#4ade80';
  for (const p of right) ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px monospace';
  ctx.fillText('v *= 0.98 в кадре', 40, 250);
  ctx.fillText('v *= exp(-1.2 * dt)', 290, 250);
  ctx.fillText('кадр длится ' + Math.round(dt * 1000) + ' мс', 175, 20);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const trailDemo = playground({
  id: 'cv-particles-trail',
  title: 'Шлейф и сложение цвета',
  env: 'game',
  code: `
// F — сменить непрозрачность заливки фона: 1 (обычная очистка) → 0.2 → 0.05.
// L — режим наложения частиц: source-over (обычный) ↔ lighter (цвета складываются).
const fades = [0.2, 0.05, 1];
let fadeIndex = 0;
let lighter = true;
addEventListener('keydown', (e) => {
  if (e.code === 'KeyF') fadeIndex = (fadeIndex + 1) % fades.length;
  if (e.code === 'KeyL') lighter = !lighter;
});

let time = 0;
runGame({
  update(dt) { time += dt; },
  draw() {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(16, 19, 26, ' + fades[fadeIndex] + ')';
    ctx.fillRect(0, 0, width, height);

    ctx.globalCompositeOperation = lighter ? 'lighter' : 'source-over';
    for (let i = 0; i < 24; i++) {
      const a = time * (0.6 + (i % 5) * 0.25) + i * 0.8;
      const r = 40 + (i % 7) * 12;
      ctx.fillStyle = ['#7c2d12', '#134e4a', '#3730a3'][i % 3];
      ctx.beginPath();
      ctx.arc(240 + Math.cos(a) * r * 1.6, 130 + Math.sin(a) * r * 0.75, 11, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 244, width, 26);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('F: заливка ' + fades[fadeIndex] + '   L: ' + (lighter ? 'lighter' : 'source-over'), 12, 261);
  },
});
`,
});

export const fireworksDemo = playground({
  id: 'cv-particles-fireworks',
  title: 'Фейерверк: взрывы, гравитация, затухание, шлейф',
  env: 'game',
  code: `
// Щёлкни мышью — взрыв в этой точке. Без щелчков взрывы идут сами раз в 0,8 секунды.
// Клавиша G выключает гравитацию.
${RAND}
const MAX = 700;
let particles = [];
let gravity = 90;
let wait = 0.2;

function explode(x, y) {
  const hue = Math.floor(rand() * 360);
  for (let i = 0; i < 70 && particles.length < MAX; i++) {
    const angle = rand() * Math.PI * 2;
    const speed = 30 + rand() * 150;
    particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age: 0,
      life: 0.7 + rand() * 0.9,
      color: 'hsl(' + hue + ', 90%, ' + (55 + Math.floor(rand() * 25)) + '%)', // строка создаётся один раз
    });
  }
}
addEventListener('mousedown', (e) => explode(e.x, e.y));
addEventListener('keydown', (e) => { if (e.code === 'KeyG') gravity = gravity ? 0 : 90; });

runGame({
  update(dt) {
    wait -= dt;
    if (wait <= 0) {
      wait = 0.8;
      explode(60 + rand() * 360, 40 + rand() * 110);
    }
    const k = Math.exp(-1.4 * dt);
    let alive = 0;
    for (const p of particles) {
      p.vx *= k;
      p.vy = (p.vy + gravity * dt) * k;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.age += dt;
      if (p.age < p.life) particles[alive++] = p; // живые сдвигаются к началу
    }
    particles.length = alive;                      // хвост отрезается
  },
  draw() {
    ctx.fillStyle = 'rgba(16, 19, 26, 0.25)'; // полупрозрачная очистка — шлейф
    ctx.fillRect(0, 0, width, height);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of particles) {
      const t = p.age / p.life;
      ctx.globalAlpha = 1 - t * t;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.5 - 1.5 * t, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, 190, 24);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('частиц: ' + particles.length + ' · G: ' + (gravity ? 'вкл' : 'выкл'), 8, 16);
  },
});
`,
});

// ---------- Квизы ----------

export const dragQuiz = quiz({
  id: 'cv-particles-drag-quiz',
  level: 'M',
  question: 'Игрок с экраном 120 Гц жалуется: искры гаснут «в двух шагах», а у друга на 60 Гц разлетаются широко. В чём дело?',
  code: `function frame(ms) {
  const dt = (ms - last) / 1000;
  last = ms;
  for (const p of sparks) {
    p.vx *= 0.97;
    p.vy *= 0.97;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  requestAnimationFrame(frame);
}`,
  options: [
    {
      text: 'Умножение на 0.97 выполняется раз в кадр, а кадров в секунду вдвое больше — скорость гаснет вдвое быстрее',
      correct: true,
      explain: 'За секунду на 60 Гц остаётся 0.97⁶⁰ ≈ 0,16 скорости, на 120 Гц — 0.97¹²⁰ ≈ 0,026. Нужно `Math.exp(-k * dt)`.',
    },
    { text: 'Перемещение не умножено на dt', explain: 'Перемещение как раз умножено на dt — эта часть от частоты кадров почти не зависит.' },
    { text: 'requestAnimationFrame на 120 Гц вызывается 60 раз в секунду', explain: 'Он вызывается с частотой экрана, то есть 120 раз.' },
    { text: 'dt на быстром экране отрицательный', explain: 'dt — разность соседних отметок времени, он положительный.' },
  ],
});

export const residueQuiz = quiz({
  id: 'cv-particles-residue-quiz',
  level: 'M',
  question: 'Холст залит белым. Дальше каждый кадр: fillStyle = «чёрный с альфой 0,05» и fillRect на весь холст. Что будет через тысячу кадров на обычном холсте в Chrome?',
  code: `ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
ctx.fillRect(0, 0, width, height); // в каждом кадре`,
  options: [
    {
      text: 'Может остаться едва заметный серый: цвет хранится целым числом, и маленький шаг пропадает при округлении',
      correct: true,
      explain: 'При значении 9 шаг равен 9 · 0,05 = 0,45; 8,55 округляется обратно до 9. В Chrome 158 на обычном холсте след застревает именно на 9.',
    },
    { text: 'Ровно чёрный: 0,95¹⁰⁰⁰ практически ноль', explain: 'Так было бы с дробными числами. В буфере холста на канал отведено 8 бит — только целые от 0 до 255.' },
    { text: 'Серый посередине: заливки компенсируют друг друга', explain: 'Каждая заливка только приближает цвет к чёрному.' },
    { text: 'Белый: полупрозрачная заливка не действует на непрозрачный пиксель', explain: 'Действует: результат — смесь 95 % старого и 5 % нового.' },
  ],
});

export const lighterQuiz = quiz({
  id: 'cv-particles-lighter-quiz',
  level: 'J',
  question: 'Какого цвета станет пиксель?',
  code: `ctx.fillStyle = 'rgb(100, 60, 0)';
ctx.fillRect(0, 0, 1, 1);
ctx.globalCompositeOperation = 'lighter';
ctx.fillStyle = 'rgb(200, 60, 0)';
ctx.fillRect(0, 0, 1, 1);`,
  options: [
    { text: 'rgb(255, 120, 0)', correct: true, explain: 'Каналы складываются: 100 + 200 = 300 → потолок 255; 60 + 60 = 120; 0 + 0 = 0.' },
    { text: 'rgb(200, 60, 0)', explain: 'Так сработал бы обычный режим source-over: непрозрачный цвет заменяет старый.' },
    { text: 'rgb(150, 60, 0)', explain: 'Это среднее, а lighter складывает.' },
    { text: 'rgb(44, 120, 0)', explain: 'Переполнения «по кругу» нет: значение останавливается на 255.' },
  ],
});

// ---------- Задачи ----------

export const particleStyle = exercise({
  id: 'cv-particle-style',
  title: 'Вид частицы по возрасту',
  level: 'J',
  starter: `
// particleStyle(particle, startRadius = 4, endRadius = 0) → { t, alpha, radius }
//   particle = { age, life } — сколько секунд частица уже живёт и сколько ей отпущено;
//   t      — доля прожитой жизни, от 0 до 1 (age / life, зажатая в эти границы);
//            если life не больше 0, частица считается дожившей: t = 1;
//   alpha  — непрозрачность 1 − t²: в начале яркая и долго такой остаётся, к концу быстро гаснет;
//   radius — плавный переход от startRadius (t = 0) к endRadius (t = 1).
function particleStyle(particle, startRadius = 4, endRadius = 0) {
  return { t: 0, alpha: 1, radius: startRadius };
}
`,
  solution: `
function particleStyle(particle, startRadius = 4, endRadius = 0) {
  const { age, life } = particle;
  const t = life > 0 ? Math.min(1, Math.max(0, age / life)) : 1;
  return {
    t,
    alpha: 1 - t * t,
    radius: startRadius + (endRadius - startRadius) * t,
  };
}
`,
  tests: `
it('только что родилась', () => {
  expect(particleStyle({ age: 0, life: 2 })).toEqual({ t: 0, alpha: 1, radius: 4 });
});
it('середина жизни: прозрачность 0,75, радиус — половина пути', () => {
  expect(particleStyle({ age: 1, life: 2 })).toEqual({ t: 0.5, alpha: 0.75, radius: 2 });
});
it('свои радиусы, в том числе растущие', () => {
  expect(particleStyle({ age: 0.5, life: 2 }, 2, 10).radius).toBe(4);
});
it('конец жизни: невидима', () => {
  expect(particleStyle({ age: 2, life: 2 }, 6, 1)).toEqual({ t: 1, alpha: 0, radius: 1 });
});
it('перерасход жизни не даёт отрицательных значений', () => {
  const s = particleStyle({ age: 3, life: 2 });
  expect(s).toEqual({ t: 1, alpha: 0, radius: 0 });
});
it('отрицательный возраст (отложенный старт) — как ноль', () => {
  expect(particleStyle({ age: -0.5, life: 2 }).t).toBe(0);
});
it('life = 0: частица дожила, а не NaN', () => {
  expect(particleStyle({ age: 0, life: 0 })).toEqual({ t: 1, alpha: 0, radius: 0 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Доля жизни', text: 'Все эффекты удобно считать не от секунд, а от доли `t` от 0 до 1: она одинакова для искры на полсекунды и дыма на пять секунд.', code: `const t = life > 0 ? Math.min(1, Math.max(0, age / life)) : 1;` },
      { title: 'Зажим', text: 'Последний кадр часто «перелетает»: `age` 2,01 при `life` 2. Без `Math.min` радиус стал бы отрицательным, а `arc` с отрицательным радиусом бросает `IndexSizeError` и роняет весь кадр.' },
      { title: 'Кривая яркости', text: 'При `t` = 0,5 линейное затухание дало бы 0,5, а `1 − t²` даёт 0,75. Частица дольше видна и резче исчезает.', code: `alpha: 1 - t * t,` },
      { title: 'Переход радиуса', text: '«Начало плюс доля разницы»: при 4 → 0 и `t` = 0,5 это `4 + (0 − 4) · 0,5 = 2`. Та же формула годится и для растущего дыма.', code: `radius: startRadius + (endRadius - startRadius) * t,` },
    ],
    mistakes: [
      'Не зажать `t`: отрицательный радиус и исключение в `arc`.',
      'Делить на `life` без проверки: `0 / 0` — это `NaN`, и частица молча не рисуется, но продолжает жить.',
      '`(1 − t)²` вместо `1 − t²`: частица гаснет почти сразу после рождения.',
    ],
  },
  hints: ['Сначала посчитай `t` и зажми его через `Math.min` и `Math.max`.', 'Радиус: `start + (end − start) * t`.'],
});

export const createEmitter = exercise({
  id: 'cv-particle-emitter',
  title: 'Эмиттер: сколько частиц родить в этом кадре',
  level: 'M',
  starter: `
// createEmitter(rate, maxPerFrame = Infinity) → { rate, update(dt) }
//   rate — частиц в секунду (свойство можно менять на ходу);
//   update(dt) — прошло dt секунд; вернуть ЦЕЛОЕ число частиц, которые пора родить.
// Дробный остаток не теряется: он копится и добавляется к следующему кадру.
// За один вызов — не больше maxPerFrame; всё, что сверх потолка, выбрасывается (в долг не копится).
// dt не больше 0 или rate не больше 0 — вернуть 0 и накопленный остаток не менять.
function createEmitter(rate, maxPerFrame = Infinity) {
  return {
    rate,
    update(dt) {
      return Math.floor(this.rate * dt);
    },
  };
}
`,
  solution: `
function createEmitter(rate, maxPerFrame = Infinity) {
  let carry = 0;
  return {
    rate,
    update(dt) {
      if (!(dt > 0) || !(this.rate > 0)) return 0;
      carry += this.rate * dt;
      const due = Math.floor(carry);
      carry -= due;
      return Math.min(due, maxPerFrame);
    },
  };
}
`,
  tests: `
const tRun = (e, dt, n) => Array.from({ length: n }, () => e.update(dt));

it('10 в секунду при кадре 0,125 с: остаток копится', () => {
  expect(tRun(createEmitter(10), 0.125, 8)).toEqual([1, 1, 1, 2, 1, 1, 1, 2]);
});
it('меньше одной частицы за кадр — эмиттер всё равно не молчит', () => {
  expect(tRun(createEmitter(2), 0.125, 8)).toEqual([0, 0, 0, 1, 0, 0, 0, 1]);
});
it('за секунду на 144 Гц набирается столько же, сколько на 60 Гц (с точностью до одной)', () => {
  const total = (fps) => tRun(createEmitter(50), 1 / fps, fps).reduce((a, b) => a + b, 0);
  for (const fps of [30, 60, 144]) {
    expect(total(fps)).toBeGreaterThanOrEqual(49);
    expect(total(fps)).toBeLessThanOrEqual(50);
  }
});
it('потолок за вызов, а лишнее не копится в долг', () => {
  const e = createEmitter(100, 20);
  expect(e.update(10)).toBe(20);
  expect(e.update(0.125)).toBe(12);
});
it('rate можно менять на ходу, остаток сохраняется', () => {
  const e = createEmitter(4);
  expect(e.update(0.125)).toBe(0); // накоплено 0,5
  e.rate = 12;
  expect(e.update(0.125)).toBe(2); // 0,5 + 1,5
});
it('пауза и нулевой rate не трогают остаток', () => {
  const e = createEmitter(4);
  e.update(0.125);
  expect(e.update(0)).toBe(0);
  expect(e.update(-1)).toBe(0);
  e.rate = 0;
  expect(e.update(1)).toBe(0);
  e.rate = -5;
  expect(e.update(1)).toBe(0);
  e.rate = 4;
  expect(e.update(0.125)).toBe(1);
});
it('у двух эмиттеров остатки свои', () => {
  const a = createEmitter(4);
  const b = createEmitter(4);
  a.update(0.125);
  expect(b.update(0.125)).toBe(0);
  expect(a.update(0.125)).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Где теряются частицы', text: '`Math.floor(50 / 60)` равно 0 в каждом кадре: эмиттер на 50 частиц в секунду не родит ни одной. А при 100 в секунду из 1,67 за кадр остаётся 1 — теряется 40 %.' },
      { title: 'Копилка', text: 'Прибавляем дробное количество к переменной `carry`, которая живёт между вызовами, и забираем из неё целую часть.', code: `carry += this.rate * dt;
const due = Math.floor(carry);
carry -= due;` },
      { title: 'Пауза', text: 'Нулевой и отрицательный `dt` (первый кадр, пауза) ничего не меняют. Запись `!(dt > 0)` отсекает заодно и `NaN`.', code: `if (!(dt > 0) || !(this.rate > 0)) return 0;` },
      { title: 'Потолок без долга', text: 'Из копилки уже вычли всю целую часть `due`, а вернуть можем меньше. Поэтому после долгого простоя не будет взрыва из тысяч частиц ни сразу, ни в следующих кадрах.', code: `return Math.min(due, maxPerFrame);` },
    ],
    mistakes: [
      '`Math.round(rate * dt)`: при 50 в секунду на 60 Гц получается 1 в каждом кадре — 60 вместо 50, а на 144 Гц — ноль.',
      '`carry -= Math.min(due, maxPerFrame)`: лишнее остаётся долгом и выливается потоком в следующие кадры.',
      'Хранить `carry` вне замыкания, в общей переменной: два эмиттера начнут делить одну копилку.',
    ],
  },
  hints: ['Заведи в замыкании переменную для дробного остатка.', 'Вычитай из остатка всё целое, а возвращай не больше потолка.'],
});

export const stepParticles = exercise({
  id: 'cv-step-particles',
  title: 'Один шаг системы частиц',
  level: 'M',
  env: 'game',
  starter: `
// stepParticles(list, dt, forces) → сколько частиц умерло за этот шаг
//   list   — массив { x, y, vx, vy, age, life }; меняется НА МЕСТЕ;
//   dt     — шаг в секундах;
//   forces — { gravity = 0, drag = 0 } (может отсутствовать целиком):
//            gravity — ускорение вниз, пикселей в секунду за секунду; drag — коэффициент сопротивления.
// Для каждой частицы, строго в этом порядке:
//   1) k = Math.exp(-drag * dt);  vx = vx * k;  vy = (vy + gravity * dt) * k;
//   2) x и y сдвинуть новой скоростью;
//   3) age увеличить на dt.
// После шага частицы с age >= life убрать из массива. Порядок оставшихся сохранить,
// сам массив и объекты частиц — те же (без новых массивов и без splice).
function stepParticles(list, dt, forces) {
  return 0;
}
`,
  solution: `
function stepParticles(list, dt, { gravity = 0, drag = 0 } = {}) {
  const k = Math.exp(-drag * dt);
  let alive = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    p.vx *= k;
    p.vy = (p.vy + gravity * dt) * k;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.age += dt;
    if (p.age < p.life) list[alive++] = p;
  }
  const dead = list.length - alive;
  list.length = alive;
  return dead;
}
`,
  demo: `
{
  const list = [];
  let carry = 0;
  let angle = 0;
  runGame({
    update(dt) {
      carry += 120 * dt;
      while (carry >= 1) {
        carry -= 1;
        angle += 2.4;
        const spread = Math.sin(angle) * 0.35;
        const speed = 170 + 40 * Math.cos(angle * 3);
        list.push({ x: 240, y: 240, vx: Math.sin(spread) * speed, vy: -Math.cos(spread) * speed, age: 0, life: 1.2 + 0.5 * Math.abs(Math.cos(angle)) });
      }
      stepParticles(list, dt, { gravity: 160, drag: 0.4 });
    },
    draw() {
      ctx.fillStyle = '#10131a';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#38bdf8';
      for (const p of list) ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '13px monospace';
      ctx.fillText('частиц в массиве: ' + list.length, 10, 20);
    },
  });
}
`,
  tests: `
const tP = (over) => ({ x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 10, ...over });

it('без сил: равномерное движение и возраст', () => {
  const p = tP({ x: 10, y: 20, vx: 100, vy: -50 });
  stepParticles([p], 0.1);
  expect(p.x).toBeCloseTo(20, 8);
  expect(p.y).toBeCloseTo(15, 8);
  expect(p.age).toBeCloseTo(0.1, 8);
});
it('гравитация меняет скорость до перемещения', () => {
  const p = tP({ vy: -100 });
  stepParticles([p], 0.1, { gravity: 300 });
  expect(p.vy).toBeCloseTo(-70, 8);
  expect(p.y).toBeCloseTo(-7, 8);
});
it('сопротивление — exp(-drag · dt), действует на обе оси и после гравитации', () => {
  const p = tP({ vx: 100, vy: 50 });
  stepParticles([p], 0.5, { gravity: 20, drag: 2 });
  const k = Math.exp(-1);
  expect(p.vx).toBeCloseTo(100 * k, 8);
  expect(p.vy).toBeCloseTo(60 * k, 8);
  expect(p.x).toBeCloseTo(100 * k * 0.5, 8);
  expect(p.y).toBeCloseTo(60 * k * 0.5, 8);
});
it('торможение не зависит от дробления шага', () => {
  const a = tP({ vx: 100 });
  const b = tP({ vx: 100 });
  stepParticles([a], 0.1, { drag: 3 });
  for (let i = 0; i < 4; i++) stepParticles([b], 0.025, { drag: 3 });
  expect(b.vx).toBeCloseTo(a.vx, 8);
});
it('возвращает число умерших; граница age = life — смерть', () => {
  const list = [tP({ age: 0.5, life: 1 }), tP({ age: 0.5, life: 2 })];
  expect(stepParticles(list, 0.5)).toBe(1);
  expect(list.length).toBe(1);
  expect(list[0].life).toBe(2);
});
it('несколько умерших подряд, в начале и в конце; порядок живых сохранён', () => {
  const lives = [0.1, 5, 0.1, 0.1, 6, 7, 0.1];
  const list = lives.map((life, id) => ({ ...tP({ life }), id }));
  const same = list;
  const survivors = [list[1], list[4], list[5]];
  expect(stepParticles(list, 0.2)).toBe(4);
  expect(list).toBe(same);
  expect(list.map((p) => p.id)).toEqual([1, 4, 5]);
  survivors.forEach((p, i) => expect(list[i]).toBe(p));
});
it('каждая частица продвинута ровно один раз, даже после удалённых', () => {
  const list = [tP({ life: 0.1 }), tP({ vx: 10 }), tP({ life: 0.1 }), tP({ vx: 10 })];
  stepParticles(list, 0.5);
  expect(list.map((p) => p.x)).toEqual([5, 5]);
});
it('без splice', () => {
  const list = [tP({ life: 0.1 }), tP()];
  list.splice = () => { throw new Error('splice сдвигает весь хвост при каждом удалении'); };
  stepParticles(list, 0.5);
  expect(list.length).toBe(1);
});
it('пустой список и все умерли', () => {
  expect(stepParticles([], 0.1)).toBe(0);
  const list = [tP({ life: 0.05 }), tP({ life: 0.05 })];
  expect(stepParticles(list, 0.1)).toBe(2);
  expect(list).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Общее — до цикла', text: 'Множитель торможения одинаков для всех частиц в этом шаге. Считаем его один раз, а не десять тысяч.', code: `const k = Math.exp(-drag * dt);` },
      { title: 'Силы, потом позиция', text: 'Сначала новая скорость, затем сдвиг ею. При `vy` −100, гравитации 300 и шаге 0,1: скорость −70, сдвиг −7.', code: `p.vx *= k;
p.vy = (p.vy + gravity * dt) * k;
p.x += p.vx * dt;
p.y += p.vy * dt;` },
      { title: 'Уплотнение на месте', text: 'Счётчик `alive` показывает, куда записать следующую живую частицу. Читаем по `i`, пишем по `alive`; `alive` не обгоняет `i`, поэтому непрочитанное не затирается.', code: `if (p.age < p.life) list[alive++] = p;` },
      { title: 'Отрезать хвост', text: 'После цикла за позицией `alive` остались старые ссылки. Запись в `length` убирает их разом.', code: `const dead = list.length - alive;
list.length = alive;` },
    ],
    mistakes: [
      '`splice(i, 1)` в цикле вперёд: следующая частица съезжает на место `i` и пропускает свой шаг (и свою смерть).',
      '`list = list.filter(…)`: переменная внутри функции получает новый массив, а снаружи остаётся прежний.',
      '`vx *= 1 - drag * dt`: при большом `drag` или длинном кадре множитель уходит в минус, и частица разворачивается.',
      'Сдвинуть позицию до применения гравитации — результат отличается от контракта на `gravity · dt²` за шаг.',
    ],
  },
  hints: ['Для удаления заведи второй индекс — «место для записи следующей живой».', 'Значения по умолчанию удобно задать прямо в параметрах: `{ gravity = 0, drag = 0 } = {}`.'],
});

export const trailBug = exercise({
  id: 'cv-particles-trail-bug',
  title: 'Экран белеет через две секунды',
  level: 'M',
  env: 'game',
  kind: 'bug',
  starter: `
// drawFrame(ctx, particles, width, height, fade) рисует один кадр эффекта:
//   1) заливает ВЕСЬ холст цветом фона 'rgba(16, 19, 26, FADE)' обычным способом
//      (source-over, globalAlpha 1) — так старые кадры постепенно гаснут (шлейф);
//   2) рисует частицы { x, y, radius, alpha, color } в режиме 'lighter',
//      каждую — со своей непрозрачностью alpha;
//   3) оставляет настройки контекста такими, какими получила.
// Сейчас через пару секунд экран заливается белым, а шлейфы не гаснут. Найди и исправь.
function drawFrame(ctx, particles, width, height, fade) {
  ctx.fillStyle = 'rgba(16, 19, 26, ' + fade + ')';
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
}
`,
  solution: `
function drawFrame(ctx, particles, width, height, fade) {
  ctx.fillStyle = 'rgba(16, 19, 26, ' + fade + ')';
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
`,
  demo: `
{
  let time = 0;
  runGame({
    update(dt) { time += dt; },
    draw() {
      const list = [];
      for (let i = 0; i < 6; i++) {
        const a = time * 1.5 + i;
        list.push({ x: 240 + Math.cos(a) * (60 + i * 25), y: 135 + Math.sin(a * 1.3) * 90, radius: 9, alpha: 0.9 - i * 0.12, color: i % 2 ? '#c2410c' : '#1d4ed8' });
      }
      drawFrame(ctx, list, width, height, 0.15);
    },
  });
}
`,
  tests: `
const tParts = [
  { x: 10, y: 10, radius: 3, alpha: 0.8, color: '#ff0000' },
  { x: 20, y: 15, radius: 5, alpha: 0.25, color: '#00ff00' },
];
const tTwo = () => {
  const g = createRecorder(100, 60);
  drawFrame(g, tParts, 100, 60, 0.2);
  drawFrame(g, tParts, 100, 60, 0.2);
  return g;
};

it('фон заливается во весь холст в обоих кадрах, цветом с заданной альфой', () => {
  const fills = tTwo().callsOf('fillRect');
  expect(fills.length).toBe(2);
  for (const c of fills) {
    expect(c.args).toEqual([0, 0, 100, 60]);
    expect(c.fillStyle).toBe('rgba(16, 19, 26, 0.2)');
  }
});
it('второй кадр: фон — обычным наложением', () => {
  expect(tTwo().callsOf('fillRect')[1].globalCompositeOperation).toBe('source-over');
});
it('второй кадр: прозрачность фона не унаследована от последней частицы', () => {
  expect(tTwo().callsOf('fillRect')[1].globalAlpha).toBe(1);
});
it('каждая частица — lighter, своя альфа и цвет, отдельный путь из одной дуги', () => {
  const fills = tTwo().callsOf('fill');
  expect(fills.length).toBe(4);
  fills.forEach((c, i) => {
    const p = tParts[i % 2];
    expect(c.globalCompositeOperation).toBe('lighter');
    expect(c.globalAlpha).toBe(p.alpha);
    expect(c.fillStyle).toBe(p.color);
    expect(c.path.length).toBe(1);
    // все точки пути лежат на окружности этой частицы: чужих дуг в пути нет
    for (const [x, y] of c.path[0].points) expect(Math.hypot(x - p.x, y - p.y)).toBeCloseTo(p.radius, 6);
  });
});
it('настройки после кадра — как до него, стек save не растёт', () => {
  const g = createRecorder(100, 60);
  g.globalAlpha = 0.5;
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#123456';
  drawFrame(g, tParts, 100, 60, 0.2);
  expect(g.globalCompositeOperation).toBe('multiply');
  expect(g.globalAlpha).toBe(0.5);
  expect(g.depth).toBe(0);
});
it('фон не наследует чужие настройки только из-за нашей функции: после неё режим по умолчанию остаётся по умолчанию', () => {
  const g = tTwo();
  expect([g.globalCompositeOperation, g.globalAlpha, g.depth]).toEqual(['source-over', 1, 0]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что происходит во втором кадре', text: 'После первого кадра контекст остаётся в режиме `lighter`. Заливка фона теперь не затемняет, а **прибавляет** его цвет: при альфе 0,15 к пикселю добавляется примерно (2,4; 2,9; 3,9) за кадр. Через сотню кадров все каналы упираются в 255.' },
      { title: 'Вторая утечка', text: '`globalAlpha` остаётся равной альфе последней частицы. Фон заливается слабее, чем задумано, и шлейфы гаснут медленнее.' },
      { title: 'Границы изменений', text: 'Всё, что нужно только частицам, заключаем между `save` и `restore`. `restore` вернёт и режим, и альфу, и цвет.', code: `ctx.save();
ctx.globalCompositeOperation = 'lighter';
// …частицы…
ctx.restore();` },
      { title: 'Почему не сбросить руками', text: 'Запись `source-over` и `1` в конце сломала бы того, кто вызвал функцию со своими настройками. `restore` возвращает именно прежние значения.' },
    ],
    mistakes: [
      'Вернуть в конце только режим наложения и забыть `globalAlpha`: белизна пропадёт, а шлейф останется длиннее задуманного.',
      '`save` внутри цикла без парного `restore` на каждом витке: стек растёт, а настройки всё равно утекают.',
      'Убрать `lighter` совсем: ошибка исчезнет вместе с эффектом свечения.',
    ],
  },
  hints: ['Прогони два кадра в уме: с какими настройками заливается фон во второй раз?', 'Настройки, нужные только части рисунка, ограничивают парой `save` / `restore`.'],
});

export const particleBuffer = exercise({
  id: 'cv-particle-buffer',
  title: '🔧 Хранилище частиц на типизированных массивах',
  level: 'S',
  env: 'game',
  starter: `
// createParticleBuffer(capacity) → объект:
//   x, y, vx, vy, age, life — шесть Float32Array длиной capacity; частица номер i — это i-е элементы всех шести.
//                             Массивы создаются один раз и никогда не заменяются;
//   count  — сколько частиц живо; живые всегда занимают номера 0 … count−1, без дыр (свойство для чтения);
//   spawn(x, y, vx, vy, life) → true, если частица создана (age = 0);
//                             false, если мест нет или life не больше 0;
//   step(dt, gravity = 0, drag = 0) → сколько частиц умерло. Физика — как в stepParticles:
//                             k = exp(−drag·dt); vx *= k; vy = (vy + gravity·dt)·k; сдвиг; age += dt.
//                             Умершую (age >= life) заменяет ПОСЛЕДНЯЯ живая — перенести все шесть полей;
//   forEach(fn)             — вызвать fn(x, y, t, i) для каждой живой, t = age / life;
//   clear()                 — убрать все.
function createParticleBuffer(capacity) {
  return {
    count: 0,
    spawn(x, y, vx, vy, life) { return false; },
    step(dt, gravity = 0, drag = 0) { return 0; },
    forEach(fn) {},
    clear() {},
  };
}
`,
  solution: `
function createParticleBuffer(capacity) {
  const make = () => new Float32Array(capacity);
  const x = make(), y = make(), vx = make(), vy = make(), age = make(), life = make();
  const fields = [x, y, vx, vy, age, life];
  let count = 0;
  return {
    x, y, vx, vy, age, life,
    get count() {
      return count;
    },
    spawn(px, py, pvx, pvy, plife) {
      if (count >= capacity || !(plife > 0)) return false;
      const i = count++;
      x[i] = px;
      y[i] = py;
      vx[i] = pvx;
      vy[i] = pvy;
      age[i] = 0;
      life[i] = plife;
      return true;
    },
    step(dt, gravity = 0, drag = 0) {
      const k = Math.exp(-drag * dt);
      let dead = 0;
      for (let i = count - 1; i >= 0; i--) {
        vx[i] *= k;
        vy[i] = (vy[i] + gravity * dt) * k;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;
        age[i] += dt;
        if (age[i] >= life[i]) {
          const last = --count;
          for (const field of fields) field[i] = field[last];
          dead++;
        }
      }
      return dead;
    },
    forEach(fn) {
      for (let i = 0; i < count; i++) fn(x[i], y[i], age[i] / life[i], i);
    },
    clear() {
      count = 0;
    },
  };
}
`,
  demo: `
{
  const buffer = createParticleBuffer(1500);
  let angle = 0;
  runGame({
    update(dt) {
      for (let k = 0; k < 8; k++) {
        angle += 0.37;
        const speed = 40 + (k * 17) % 90;
        buffer.spawn(240, 120, Math.cos(angle) * speed, Math.sin(angle) * speed - 60, 0.6 + (k % 4) * 0.4);
      }
      buffer.step(dt, 150, 0.8);
    },
    draw() {
      ctx.fillStyle = '#10131a';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#f97316';
      buffer.forEach((x, y, t) => {
        const size = 4 - 3 * t;
        ctx.fillRect(x - size / 2, y - size / 2, size, size);
      });
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '13px monospace';
      ctx.fillText('живых: ' + buffer.count + ' из 1500', 10, 20);
    },
  });
}
`,
  tests: `
const tNames = ['x', 'y', 'vx', 'vy', 'age', 'life'];
const tRows = (b) => Array.from({ length: b.count }, (_, i) => tNames.map((n) => +b[n][i].toFixed(4) + 0));
const tIds = (b) => Array.from({ length: b.count }, (_, i) => b.x[i]).sort((a, c) => a - c);

it('шесть Float32Array нужной длины, пока пусто', () => {
  const b = createParticleBuffer(4);
  for (const n of tNames) {
    expect(b[n] instanceof Float32Array).toBe(true);
    expect(b[n].length).toBe(4);
  }
  expect(b.count).toBe(0);
});
it('spawn пишет поля в следующий свободный номер', () => {
  const b = createParticleBuffer(3);
  expect(b.spawn(1, 2, 3, 4, 5)).toBe(true);
  expect(b.spawn(6, 7, 8, 9, 10)).toBe(true);
  expect(tRows(b)).toEqual([[1, 2, 3, 4, 0, 5], [6, 7, 8, 9, 0, 10]]);
});
it('мест нет или life не больше 0 — false, ничего не меняется', () => {
  const b = createParticleBuffer(1);
  expect(b.spawn(0, 0, 0, 0, 0)).toBe(false);
  expect(b.spawn(0, 0, 0, 0, -1)).toBe(false);
  expect(b.count).toBe(0);
  expect(b.spawn(1, 0, 0, 0, 1)).toBe(true);
  expect(b.spawn(2, 0, 0, 0, 1)).toBe(false);
  expect(tIds(b)).toEqual([1]);
});
it('физика шага: гравитация, торможение, сдвиг, возраст', () => {
  const b = createParticleBuffer(1);
  b.spawn(0, 0, 100, 50, 10);
  b.step(0.5, 20, 2);
  const k = Math.exp(-1);
  expect(b.vx[0]).toBeCloseTo(100 * k, 4);
  expect(b.vy[0]).toBeCloseTo(60 * k, 4);
  expect(b.x[0]).toBeCloseTo(50 * k, 4);
  expect(b.y[0]).toBeCloseTo(30 * k, 4);
  expect(b.age[0]).toBeCloseTo(0.5, 4);
});
it('умершую заменяет последняя живая со всеми полями', () => {
  const b = createParticleBuffer(3);
  b.spawn(1, 1, 0, 0, 0.25);
  b.spawn(2, 2, 0, 0, 9);
  b.spawn(3, 30, 8, 16, 4);
  expect(b.step(0.5)).toBe(1);
  expect(tRows(b)).toEqual([[7, 38, 8, 16, 0.5, 4], [2, 2, 0, 0, 0.5, 9]]);
});
it('много смертей подряд и в конце: все пересчитаны ровно один раз', () => {
  const b = createParticleBuffer(8);
  const lives = [9, 0.1, 0.1, 9, 0.1, 9, 0.1, 0.1];
  lives.forEach((l, i) => b.spawn(i * 100, 0, 10, 0, l));
  expect(b.step(0.5)).toBe(5);
  expect(tIds(b)).toEqual([5, 305, 505]);
});
it('граница age = life — смерть, освободившееся место занимается снова', () => {
  const b = createParticleBuffer(1);
  b.spawn(1, 0, 0, 0, 0.5);
  expect(b.step(0.5)).toBe(1);
  expect(b.count).toBe(0);
  expect(b.spawn(7, 0, 0, 0, 1)).toBe(true);
  expect(tRows(b)).toEqual([[7, 0, 0, 0, 0, 1]]);
});
it('forEach: только живые, с долей жизни и номером', () => {
  const b = createParticleBuffer(5);
  b.spawn(1, 2, 0, 0, 2);
  b.spawn(3, 4, 0, 0, 4);
  b.step(1);
  const seen = [];
  b.forEach((x, y, t, i) => seen.push([x, y, t, i]));
  expect(seen).toEqual([[1, 2, 0.5, 0], [3, 4, 0.25, 1]]);
});
it('массивы не пересоздаются; clear опустошает', () => {
  const b = createParticleBuffer(3);
  const before = tNames.map((n) => b[n]);
  b.spawn(1, 1, 1, 1, 0.1);
  b.spawn(2, 2, 2, 2, 5);
  b.step(0.2);
  b.clear();
  tNames.forEach((n, i) => expect(b[n]).toBe(before[i]));
  expect(b.count).toBe(0);
  const seen = [];
  b.forEach(() => seen.push(1));
  expect(seen).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Шесть массивов', text: 'Вся память берётся один раз. Список `fields` пригодится, чтобы переносить частицу одной строкой и не забыть поле.', code: `const make = () => new Float32Array(capacity);
const x = make(), y = make(), vx = make(), vy = make(), age = make(), life = make();
const fields = [x, y, vx, vy, age, life];` },
      { title: 'Живые впереди', text: 'Занято всегда начало массивов: номера `0 … count−1`. Новая частица идёт в номер `count`. Всё, что дальше, — мусорные старые значения, их никто не читает.', code: `const i = count++;` },
      { title: 'Свойство только для чтения', text: '`get count()` возвращает переменную из замыкания. Обычное поле `count: 0` пришлось бы менять через `this`, и внешний код мог бы его испортить.', code: `get count() {
  return count;
},` },
      { title: 'Обход с конца', text: 'Когда `i` умерла, на её место переезжает последняя живая. При обходе с конца она уже обработана в этом шаге, поэтому второй раз не двигается и не пропускается.', code: `for (let i = count - 1; i >= 0; i--) {` },
      { title: 'Подмена последней', text: 'Уменьшаем `count` и копируем все поля с освободившегося хвоста. Если умерла сама последняя, она копируется в себя — вреда нет.', code: `const last = --count;
for (const field of fields) field[i] = field[last];` },
    ],
    mistakes: [
      'Обход вперёд с подменой последней: переехавшая частица не обрабатывается в этом шаге (или остаётся мёртвой в массиве).',
      'Перенести только координаты: у переехавшей окажутся чужие скорость и возраст.',
      '`subarray` или новый `Float32Array` на каждый шаг «чтобы обрезать мёртвых» — это те самые аллокации в кадре, от которых уходили.',
      'Забыть проверку места: запись за концом типизированного массива молча пропадает, а `count` растёт дальше.',
    ],
  },
  hints: [
    'Номер частицы — это индекс во всех шести массивах сразу; живые лежат в начале.',
    'Удаление: `last = --count`, затем все поля `[i] = [last]`. Подумай, с какой стороны обходить.',
  ],
});
