import { exercise, playground, quiz } from '../../src/data/types';

// Генератор с зерном (xorshift32) и хеш строки FNV-1a — то же, что в задаче createRandom.
const RANDOM = `
function hashSeed(seed) {
  const text = String(seed);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0 || 1;
}
function createRandom(seed) {
  let x = hashSeed(seed);
  function next() {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x / 4294967296;
  }
  return {
    next,
    range: (min, max) => min + next() * (max - min),
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: (list) => list[Math.floor(next() * list.length)],
  };
}
`;

// Шум из 37/08: случайные значения в узлах решётки и плавный переход между ними.
const NOISE = `
function hash2(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise2(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const tx = x - x0, ty = y - y0;
  const fx = tx * tx * (3 - 2 * tx), fy = ty * ty * (3 - 2 * ty);
  const top = hash2(x0, y0, seed) + (hash2(x0 + 1, y0, seed) - hash2(x0, y0, seed)) * fx;
  const bottom = hash2(x0, y0 + 1, seed) + (hash2(x0 + 1, y0 + 1, seed) - hash2(x0, y0 + 1, seed)) * fx;
  return top + (bottom - top) * fy;
}
`;

const FLOW_ANGLE = `
function flowAngle(x, y, noise, scale = 0.005, turns = 1) {
  return noise(x * scale, y * scale) * Math.PI * 2 * turns;
}
`;

// ---------- Песочницы ----------

export const gridDemo = playground({
  id: 'cv-gen-grid',
  title: 'Сетка, смещение и палитра с весами',
  env: 'game',
  code: `
// ← → — зерно, J — смещение из центра клетки (0 / 0.5 / 1), P — палитра.
${RANDOM}
const palettes = [
  ['#0f172a', '#334155', '#f97316'],
  ['#052e16', '#15803d', '#fde047'],
  ['#2e1065', '#7c3aed', '#f9a8d4'],
];
const weights = [60, 30, 10];
let seed = 1;
let jitter = 0.5;
let palette = 0;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight') seed++;
  if (e.code === 'ArrowLeft') seed--;
  if (e.code === 'KeyJ') jitter = jitter === 0 ? 0.5 : jitter === 0.5 ? 1 : 0;
  if (e.code === 'KeyP') palette = (palette + 1) % palettes.length;
});

function weighted(list, r) {
  let rest = r * 100;
  for (let i = 0; i < list.length; i++) {
    rest -= weights[i];
    if (rest < 0) return list[i];
  }
  return list[list.length - 1];
}

runGame({
  update() {},
  draw() {
    const random = createRandom(seed); // заново каждый кадр: картинка не мигает
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);
    const cell = 40;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 10; col++) {
        const x = 40 + (col + 0.5) * cell + random.range(-0.5, 0.5) * cell * jitter;
        const y = 35 + (row + 0.5) * cell + random.range(-0.5, 0.5) * cell * jitter;
        ctx.fillStyle = weighted(palettes[palette], random.next());
        ctx.beginPath();
        ctx.arc(x, y, random.range(6, 18), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#0f172a';
    ctx.font = '13px monospace';
    ctx.fillText('зерно ' + seed + ' (← →)   смещение ' + jitter + ' (J)   палитра (P)', 12, 20);
  },
});
`,
});

export const angleDemo = playground({
  id: 'cv-gen-angles',
  title: 'Поле углов: случайные числа против шума',
  env: 'game',
  code: `
// N — переключить: случайный угол в каждой клетке ↔ угол из шума. ↑ ↓ — масштаб шума.
${RANDOM}
${NOISE}
let useNoise = true;
let scale = 0.008;
addEventListener('keydown', (e) => {
  if (e.code === 'KeyN') useNoise = !useNoise;
  if (e.code === 'ArrowUp') scale = Math.min(0.064, scale * 2);
  if (e.code === 'ArrowDown') scale = Math.max(0.001, scale / 2);
});

runGame({
  update() {},
  draw() {
    const random = createRandom(5);
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    for (let y = 40; y < height; y += 20) {
      for (let x = 10; x < width; x += 20) {
        const value = useNoise ? noise2(x * scale, y * scale, 3) : random.next();
        const angle = value * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * 13, y + Math.sin(angle) * 13);
        ctx.stroke();
        ctx.fillStyle = '#f97316';
        ctx.fillRect(x - 2, y - 2, 4, 4); // начало стрелки
      }
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText(useNoise ? 'угол из шума, scale = ' + scale + ' (↑ ↓), N' : 'случайный угол в каждой клетке, N', 12, 20);
  },
});
`,
});

export const flowDemo = playground({
  id: 'cv-gen-flow',
  title: 'Поле течения: частицы рисуют следы',
  env: 'game',
  code: `
// ↑ ↓ — масштаб шума, ← → — зерно, T — сколько оборотов в поле (1 / 2 / 3), щелчок — пачка частиц у курсора.
${RANDOM}
${NOISE}
${FLOW_ANGLE}
const colors = ['#f97316', '#38bdf8', '#e2e8f0'];
let seed = 1;
let scale = 0.006;
let turns = 1;
let random = null;
let particles = [];

function spawn(x, y) {
  return { x, y, life: random.int(40, 160), color: random.pick(colors) };
}
function restart() {
  random = createRandom(seed);
  particles = [];
  for (let i = 0; i < 350; i++) particles.push(spawn(random.range(0, width), random.range(0, height)));
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
}
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowUp') scale = Math.min(0.048, scale * 2);
  else if (e.code === 'ArrowDown') scale = Math.max(0.00075, scale / 2);
  else if (e.code === 'ArrowRight') seed++;
  else if (e.code === 'ArrowLeft') seed--;
  else if (e.code === 'KeyT') turns = (turns % 3) + 1;
  else return;
  restart();
});
addEventListener('mousedown', (e) => {
  for (let i = 0; i < 60; i++) particles[i] = spawn(e.x + random.range(-15, 15), e.y + random.range(-15, 15));
});

restart();
runGame({
  update() {},
  draw() {
    // холст НЕ очищается: следы накапливаются
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 1;
    const angle = (x, y) => flowAngle(x, y, (u, v) => noise2(u, v, seed), scale, turns);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const a = angle(p.x, p.y);
      const nx = p.x + Math.cos(a) * 1.5;
      const ny = p.y + Math.sin(a) * 1.5;
      ctx.strokeStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(nx, ny);
      ctx.stroke();
      p.x = nx;
      p.y = ny;
      p.life -= 1;
      if (p.life <= 0 || nx < 0 || ny < 0 || nx > width || ny > height) {
        particles[i] = spawn(random.range(0, width), random.range(0, height));
      }
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, 300, 24);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('scale ' + scale + ' · оборотов ' + turns + ' · зерно ' + seed, 8, 16);
  },
});
`,
});

// ---------- Квизы ----------

export const seedQuiz = quiz({
  id: 'cv-gen-seed-quiz',
  level: 'M',
  question: 'Обложка статьи строится из её id. При изменении размера окна обложка перерисовывается и каждый раз выходит другой. Почему?',
  code: `const random = createRandom(article.id);

function draw() {
  for (let i = 0; i < 40; i++) {
    circle(random.range(0, width), random.range(0, height), random.range(5, 30));
  }
}
addEventListener('resize', draw);
draw();`,
  options: [
    {
      text: 'Генератор создан один раз: вторая отрисовка берёт следующие 120 чисел последовательности, а не те же самые',
      correct: true,
      explain: 'Повторяется последовательность от начала. Чтобы получить ту же картинку, `createRandom(article.id)` вызывают внутри `draw`.',
    },
    { text: 'Зерно из строки даёт каждый раз новое состояние', explain: 'Хеш строки — чистая функция: у одной строки одно и то же число.' },
    { text: 'xorshift при повторном вызове переключается на Math.random', explain: 'Генератор — обычная арифметика над одним числом, никаких переключений.' },
    { text: 'Координаты зависят от width, поэтому круги обязаны получиться другими', explain: 'При новой ширине круги растянулись бы по тем же долям, а вышли совсем другие — и даже без изменения размера повторный `draw` даст иное.' },
  ],
});

export const scaleQuiz = quiz({
  id: 'cv-gen-scale-quiz',
  level: 'M',
  question: 'Поле течения выглядит как шерсть: соседние линии торчат в разные стороны. Что изменить?',
  code: `const angle = noise2(x * 1.7, y * 1.7, seed) * Math.PI * 2;`,
  options: [
    {
      text: 'Уменьшить множитель координат до тысячных: тогда соседние пиксели попадают в близкие точки шума',
      correct: true,
      explain: 'При множителе 1,7 соседний пиксель уже в другой клетке решётки шума, и значения не связаны. При 0,005 клетка шума растянута на 200 пикселей.',
    },
    { text: 'Увеличить множитель, чтобы шум стал плотнее', explain: 'Станет ещё хаотичнее.' },
    { text: 'Умножить угол на 4π вместо 2π', explain: 'Углы начнут меняться ещё резче.' },
    { text: 'Заменить шум на Math.random', explain: 'Это и есть полный хаос: соседние значения никак не связаны.' },
  ],
});

export const weightQuiz = quiz({
  id: 'cv-gen-weight-quiz',
  level: 'J',
  question: 'Палитра с весами: фон 6, основной 3, акцент 1. Генератор выдал 0,95. Какой цвет выбрать при обходе по порядку?',
  code: `const palette = [['фон', 6], ['основной', 3], ['акцент', 1]];
const r = 0.95;`,
  options: [
    { text: 'Акцент', correct: true, explain: '0,95 · 10 = 9,5. Вычитаем 6 → 3,5; вычитаем 3 → 0,5; вычитаем 1 → −0,5, отрицательное — значит, этот.' },
    { text: 'Фон', explain: 'Фону принадлежит отрезок 0…0,6.' },
    { text: 'Основной', explain: 'Основному принадлежит отрезок 0,6…0,9.' },
    { text: 'Случайный из трёх: веса на результат не влияют', explain: 'Веса задают длину отрезка каждого цвета.' },
  ],
});

// ---------- Задачи ----------

export const jitterGrid = exercise({
  id: 'cv-jitter-grid',
  title: 'Сетка со смещением',
  level: 'J',
  env: 'game',
  starter: `
// jitterGrid(width, height, cols, rows, jitter = 0, random = Math.random) → массив точек { x, y, col, row }.
//   Прямоугольник width × height делится на cols × rows равных клеток.
//   Порядок — по строкам: сначала вся строка row = 0 слева направо, затем row = 1…
//   Без смещения (jitter = 0) точка стоит в центре клетки.
//   Со смещением: x += (random() − 0.5) · ширинаКлетки · jitter, потом так же y (с высотой клетки).
//   На каждую точку — ровно два вызова random: сначала для x, потом для y. Даже при jitter = 0.
function jitterGrid(width, height, cols, rows, jitter = 0, random = Math.random) {
  return [];
}
`,
  solution: `
function jitterGrid(width, height, cols, rows, jitter = 0, random = Math.random) {
  const cellW = width / cols;
  const cellH = height / rows;
  const points = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = (col + 0.5) * cellW + (random() - 0.5) * cellW * jitter;
      const y = (row + 0.5) * cellH + (random() - 0.5) * cellH * jitter;
      points.push({ x, y, col, row });
    }
  }
  return points;
}
`,
  demo: `
${RANDOM}
let seed = 1;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight') seed++;
  if (e.code === 'ArrowLeft') seed--;
});
runGame({
  update() {},
  draw() {
    const random = createRandom(seed);
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    for (const p of jitterGrid(width, height, 12, 7, 0.8, random.next)) {
      ctx.fillStyle = random.pick(['#f97316', '#38bdf8', '#e2e8f0']);
      ctx.beginPath();
      ctx.arc(p.x, p.y, random.range(3, 12), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, 120, 24);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('зерно ' + seed + ' (← →)', 8, 16);
  },
});
`,
  tests: `
const tXY = (list) => list.map((p) => [p.x, p.y]);

it('без смещения — центры клеток по строкам', () => {
  expect(jitterGrid(100, 60, 2, 3)).toEqual([
    { x: 25, y: 10, col: 0, row: 0 }, { x: 75, y: 10, col: 1, row: 0 },
    { x: 25, y: 30, col: 0, row: 1 }, { x: 75, y: 30, col: 1, row: 1 },
    { x: 25, y: 50, col: 0, row: 2 }, { x: 75, y: 50, col: 1, row: 2 },
  ]);
});
it('столбцов и строк разное число', () => {
  const g = jitterGrid(400, 100, 4, 1);
  expect(tXY(g)).toEqual([[50, 50], [150, 50], [250, 50], [350, 50]]);
});
it('смещение: random = 1 сдвигает на половину клетки · jitter', () => {
  expect(tXY(jitterGrid(100, 60, 1, 1, 0.5, () => 1))).toEqual([[125 - 50, 45]]);
});
it('random = 0 сдвигает в другую сторону, у каждой оси свой размер клетки', () => {
  expect(tXY(jitterGrid(200, 40, 2, 1, 1, () => 0))).toEqual([[0, 0], [100, 0]]);
});
it('порядок вызовов: x, потом y, точка за точкой', () => {
  const values = [1, 0.5, 0.5, 0];
  let i = 0;
  const g = jitterGrid(20, 10, 2, 1, 1, () => values[i++]);
  expect(tXY(g)).toEqual([[10, 5], [15, 0]]);
});
it('два вызова на точку даже без смещения', () => {
  let calls = 0;
  jitterGrid(100, 100, 3, 4, 0, () => { calls++; return 0.3; });
  expect(calls).toBe(24);
});
it('при jitter = 1 точка не выходит из своей клетки', () => {
  let v = 0;
  const g = jitterGrid(300, 200, 6, 4, 1, () => (v = (v + 0.377) % 1));
  expect(g.length).toBe(24);
  for (const p of g) {
    expect(p.x >= p.col * 50 && p.x <= (p.col + 1) * 50).toBe(true);
    expect(p.y >= p.row * 50 && p.y <= (p.row + 1) * 50).toBe(true);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Размер клетки', text: 'Ширина делится на число столбцов, высота — на число строк. При 100 × 60 и сетке 2 × 3 клетка — 50 × 20.', code: `const cellW = width / cols;
const cellH = height / rows;` },
      { title: 'Два вложенных цикла', text: 'Внешний — по строкам, внутренний — по столбцам: так получается порядок «слева направо, сверху вниз».' },
      { title: 'Центр клетки', text: '`col + 0.5` — середина клетки в единицах клеток. Для `col = 1` это 1,5 · 50 = 75.', code: `(col + 0.5) * cellW` },
      { title: 'Смещение', text: '`random() − 0.5` лежит от −0,5 до 0,5. Умножив на размер клетки, получаем сдвиг не дальше её края; `jitter` уменьшает его до нуля.', code: `+ (random() - 0.5) * cellW * jitter` },
    ],
    mistakes: [
      '`random() * cellW` без вычитания 0,5: все точки уезжают только вправо и вниз.',
      'Вызывать `random` только при `jitter > 0`: смена настройки сдвинет всю последовательность, и остальные случайные свойства картинки тоже изменятся.',
      'Один вызов на обе оси: точки смещаются строго по диагонали.',
    ],
  },
  hints: ['Сначала посчитай ширину и высоту клетки.', 'Центр: `(col + 0.5) * cellW`; сдвиг: `(random() - 0.5) * cellW * jitter`.'],
});

export const createRandomTask = exercise({
  id: 'cv-create-random',
  title: 'createRandom: случайность с зерном',
  level: 'M',
  env: 'game',
  starter: `
// hashSeed(seed) уже готова: любое зерно (число или строка) → целое от 1 до 2³² − 1.
function hashSeed(seed) {
  const text = String(seed);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0 || 1;
}

// createRandom(seed) → объект с методами (состояние x = hashSeed(seed), у каждого объекта своё):
//   next()           — шаг xorshift32:  x ^= x << 13;  x ^= x >>> 17;  x ^= x << 5;  x >>>= 0;
//                      вернуть x / 4294967296 (число от 0 до 1, единица не достигается);
//   range(min, max)  — дробное: min + next() · (max − min);
//   int(min, max)    — целое от min до max ВКЛЮЧИТЕЛЬНО;
//   pick(list)       — случайный элемент массива.
// Методы должны работать и оторванными от объекта: const { next } = createRandom(1).
function createRandom(seed) {
  return {
    next: () => Math.random(),
    range: (min, max) => min,
    int: (min, max) => min,
    pick: (list) => list[0],
  };
}
`,
  solution: `
${RANDOM}
`,
  demo: `
let seed = 1;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight') seed++;
  if (e.code === 'ArrowLeft') seed--;
});
runGame({
  update() {},
  draw() {
    const r = createRandom('cover-' + seed);
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = r.pick(['#f97316', '#38bdf8', '#e2e8f0', '#a78bfa']);
      ctx.fillRect(r.int(0, 11) * 40, r.int(0, 5) * 40 + 24, r.range(8, 40), r.range(8, 40));
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText("зерно 'cover-" + seed + "' (← →)", 8, 16);
  },
});
`,
  tests: `
const tTake = (r, n) => Array.from({ length: n }, () => r.next());
const tRef = (seed, n) => {
  let x = hashSeed(seed);
  return Array.from({ length: n }, () => {
    x ^= x << 13; x ^= x >>> 17; x ^= x << 5; x >>>= 0;
    return x / 4294967296;
  });
};

it('одно зерно — одна последовательность', () => {
  expect(tTake(createRandom('user-1'), 5)).toEqual(tTake(createRandom('user-1'), 5));
});
it('это именно xorshift32 от хеша зерна', () => {
  expect(tTake(createRandom('user-1'), 50)).toEqual(tRef('user-1', 50));
  expect(tTake(createRandom(42), 50)).toEqual(tRef(42, 50));
});
it('первые числа зерна user-1', () => {
  const [a, b, c] = tTake(createRandom('user-1'), 3);
  expect(a).toBeCloseTo(0.8351, 4);
  expect(b).toBeCloseTo(0.9968, 4);
  expect(c).toBeCloseTo(0.2578, 4);
});
it('всегда от 0 до 1', () => {
  for (const v of tTake(createRandom('range'), 2000)) expect(v >= 0 && v < 1).toBe(true);
});
it('у двух генераторов состояние своё', () => {
  const a = createRandom(1);
  const b = createRandom(1);
  a.next();
  a.next();
  expect(b.next()).toBe(tRef(1, 1)[0]);
});
it('range растягивает на отрезок', () => {
  const r = createRandom(7);
  const [u] = tRef(7, 1);
  expect(r.range(10, 30)).toBeCloseTo(10 + u * 20, 9);
});
it('int: целые, обе границы достижимы', () => {
  const r = createRandom('dice');
  const seen = new Set(Array.from({ length: 600 }, () => r.int(1, 6)));
  expect([...seen].sort()).toEqual([1, 2, 3, 4, 5, 6]);
  expect(createRandom(3).int(5, 5)).toBe(5);
});
it('int тратит одно число из последовательности', () => {
  const r = createRandom(9);
  r.int(0, 10);
  expect(r.next()).toBe(tRef(9, 2)[1]);
});
it('pick берёт все элементы и не выходит за край', () => {
  const r = createRandom('pick');
  const seen = new Set(Array.from({ length: 200 }, () => r.pick(['a', 'b', 'c'])));
  expect([...seen].sort()).toEqual(['a', 'b', 'c']);
});
it('методы работают без объекта', () => {
  const { next, range, int, pick } = createRandom(5);
  const ref = tRef(5, 4);
  expect(next()).toBe(ref[0]);
  expect(range(0, 1)).toBeCloseTo(ref[1], 12);
  expect(int(0, 9)).toBe(Math.floor(ref[2] * 10));
  expect(pick([0, 1, 2, 3])).toBe(Math.floor(ref[3] * 4));
});
`,
  walkthrough: {
    steps: [
      { title: 'Состояние в замыкании', text: 'Всё, что помнит генератор, — одно число `x`. Оно объявлено внутри `createRandom`, поэтому у каждого генератора своё.', code: `let x = hashSeed(seed);` },
      { title: 'Три перемешивания', text: 'Каждая строка берёт `x`, сдвигает его биты и соединяет с прежним значением через «исключающее ИЛИ» `^`. Порядок строк и числа 13, 17, 5 менять нельзя: другие дают плохую последовательность.', code: `x ^= x << 13;
x ^= x >>> 17;
x ^= x << 5;` },
      { title: 'Беззнаковое число', text: 'Побитовые операции в JS дают число со знаком: старший бит читается как минус. `>>>= 0` читает те же 32 бита как число от 0 до 4 294 967 295.', code: `x >>>= 0;
return x / 4294967296;` },
      { title: 'Обёртки через next', text: 'Остальные методы вызывают функцию `next` напрямую, а не `this.next`, — поэтому работают и после деструктуризации.', code: `int: (min, max) => min + Math.floor(next() * (max - min + 1)),` },
    ],
    mistakes: [
      'Забыть `>>>= 0`: примерно половина чисел выйдет отрицательной.',
      '`int` без `+ 1`: верхняя граница никогда не выпадает.',
      '`this.next()` внутри методов: `const { int } = random; int(1, 6)` упадёт.',
      'Пропустить хеш и взять зерно как есть: зерно 0 даёт одни нули навсегда, а маленькие зёрна 1, 2, 3 — крошечные первые числа.',
    ],
  },
  hints: ['Объяви `let x = hashSeed(seed)` и функцию `next` внутри `createRandom`.', 'После трёх строк сдвигов не забудь `x >>>= 0`.'],
});

export const flowAngleTask = exercise({
  id: 'cv-flow-angle',
  title: 'Угол поля и шаг по нему',
  level: 'M',
  env: 'game',
  starter: `
// flowAngle(x, y, noise, scale = 0.005, turns = 1) → угол в радианах.
//   noise(u, v) возвращает число от 0 до 1;
//   шум берётся в точке (x · scale, y · scale), результат растягивается на turns полных оборотов.
function flowAngle(x, y, noise, scale = 0.005, turns = 1) {
  return 0;
}

// traceStreamline(start, angleAt, stepLength, steps) → массив точек { x, y } линии тока.
//   Первая точка — копия start. Затем steps раз: угол = angleAt(x, y) в ТЕКУЩЕЙ точке,
//   новая точка — на расстоянии stepLength в этом направлении. Всего steps + 1 точек.
//   Объект start не изменять.
function traceStreamline(start, angleAt, stepLength, steps) {
  return [];
}
`,
  solution: `
${FLOW_ANGLE}
function traceStreamline(start, angleAt, stepLength, steps) {
  let { x, y } = start;
  const points = [{ x, y }];
  for (let i = 0; i < steps; i++) {
    const a = angleAt(x, y);
    x += Math.cos(a) * stepLength;
    y += Math.sin(a) * stepLength;
    points.push({ x, y });
  }
  return points;
}
`,
  demo: `
${NOISE}
let seed = 1;
let scale = 0.006;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight') seed++;
  if (e.code === 'ArrowLeft') seed--;
  if (e.code === 'ArrowUp') scale = Math.min(0.048, scale * 2);
  if (e.code === 'ArrowDown') scale = Math.max(0.00075, scale / 2);
});
runGame({
  update() {},
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1;
    const angleAt = (x, y) => flowAngle(x, y, (u, v) => noise2(u, v, seed), scale);
    for (let y = 15; y < height; y += 30) {
      for (let x = 15; x < width; x += 40) {
        const line = traceStreamline({ x, y }, angleAt, 3, 25);
        ctx.beginPath();
        for (const p of line) ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('зерно ' + seed + ' (← →)  scale ' + scale + ' (↑ ↓)', 8, 16);
  },
});
`,
  tests: `
const tRound = (points) => points.map((p) => [+p.x.toFixed(4) + 0, +p.y.toFixed(4) + 0]);

it('шум берётся в уменьшенных координатах', () => {
  const seen = [];
  flowAngle(200, 80, (u, v) => { seen.push([u, v]); return 0; }, 0.01);
  expect(seen).toEqual([[2, 0.8]]);
});
it('0…1 растягивается на полный круг', () => {
  expect(flowAngle(0, 0, () => 0)).toBe(0);
  expect(flowAngle(0, 0, () => 0.25)).toBeCloseTo(Math.PI / 2, 9);
  expect(flowAngle(0, 0, () => 0.5)).toBeCloseTo(Math.PI, 9);
});
it('turns добавляет обороты', () => {
  expect(flowAngle(0, 0, () => 0.25, 0.005, 3)).toBeCloseTo(Math.PI * 1.5, 9);
});
it('значения по умолчанию', () => {
  let seen;
  const a = flowAngle(400, 200, (u, v) => { seen = [u, v]; return 0.5; });
  expect(seen).toEqual([2, 1]);
  expect(a).toBeCloseTo(Math.PI, 9);
});
it('прямая линия при постоянном угле', () => {
  expect(tRound(traceStreamline({ x: 1, y: 2 }, () => 0, 5, 3))).toEqual([[1, 2], [6, 2], [11, 2], [16, 2]]);
});
it('угол берётся заново в каждой новой точке', () => {
  // правее x = 5 поворачиваем вниз
  const angleAt = (x) => (x < 5 ? 0 : Math.PI / 2);
  expect(tRound(traceStreamline({ x: 0, y: 0 }, angleAt, 5, 3))).toEqual([[0, 0], [5, 0], [5, 5], [5, 10]]);
});
it('angleAt получает обе координаты', () => {
  const seen = [];
  traceStreamline({ x: 3, y: 4 }, (x, y) => { seen.push([+x.toFixed(4), +y.toFixed(4)]); return Math.PI / 2; }, 2, 2);
  expect(seen).toEqual([[3, 4], [3, 6]]);
});
it('steps = 0 — только начало; start не изменён и скопирован', () => {
  const start = { x: 1, y: 1 };
  const line = traceStreamline(start, () => 0, 10, 0);
  expect(line).toEqual([{ x: 1, y: 1 }]);
  expect(line[0]).not.toBe(start);
  traceStreamline(start, () => 0, 10, 4);
  expect(start).toEqual({ x: 1, y: 1 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Уменьшить координаты', text: 'Пиксели 0…480 превращаются в числа 0…2,4: поле проходит всего две с половиной клетки решётки шума и меняется плавно.', code: `noise(x * scale, y * scale)` },
      { title: 'Число в угол', text: 'Полный круг — `2π` радиан. Значение 0,25 при одном обороте — четверть круга, то есть вниз (ось y смотрит вниз).', code: `return noise(x * scale, y * scale) * Math.PI * 2 * turns;` },
      { title: 'Копия начала', text: 'Дальше меняются локальные `x` и `y`, а объект вызывающего остаётся прежним.', code: `let { x, y } = start;
const points = [{ x, y }];` },
      { title: 'Шаг по полю', text: 'В каждой точке спрашиваем угол и сдвигаемся: `cos` даёт долю шага по x, `sin` — по y.', code: `const a = angleAt(x, y);
x += Math.cos(a) * stepLength;
y += Math.sin(a) * stepLength;` },
    ],
    mistakes: [
      'Спросить угол один раз в начале: получится прямая, а не линия по полю.',
      'Класть в массив один и тот же объект и менять его: все точки окажутся равны последней.',
      'Перепутать `cos` и `sin`: поле отразится относительно диагонали.',
    ],
  },
  hints: ['Угол — это шум, умноженный на `Math.PI * 2 * turns`.', 'Внутри цикла: сначала угол в текущей точке, потом сдвиг, потом `push` новой точки.'],
});

export const wrapBug = exercise({
  id: 'cv-wrap-streak',
  title: 'Полосы через весь экран',
  level: 'M',
  kind: 'bug',
  env: 'game',
  starter: `
// stepFlow(p, angle, speed, width, height) — один шаг частицы по полю с «заворачиванием» краёв:
// вылетела справа — появляется слева (и так по всем сторонам).
// Рисует отрезок пройденного пути и меняет p.x, p.y.
//
// Баг: время от времени картинку перечёркивают прямые линии от края до края. Найди и исправь.
// Правила: за шаг рисуется только настоящий путь, в том числе тот кусок, что ведёт за край;
// после шага 0 <= p.x < width и 0 <= p.y < height.
function stepFlow(p, angle, speed, width, height) {
  const fromX = p.x;
  const fromY = p.y;
  p.x += Math.cos(angle) * speed;
  p.y += Math.sin(angle) * speed;

  if (p.x >= width) p.x -= width;
  if (p.x < 0) p.x += width;
  if (p.y >= height) p.y -= height;
  if (p.y < 0) p.y += height;

  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
}
`,
  solution: `
function stepFlow(p, angle, speed, width, height) {
  const fromX = p.x;
  const fromY = p.y;
  p.x += Math.cos(angle) * speed;
  p.y += Math.sin(angle) * speed;

  ctx.beginPath();
  ctx.moveTo(fromX, fromY);
  ctx.lineTo(p.x, p.y);
  ctx.stroke();

  if (p.x >= width) p.x -= width;
  if (p.x < 0) p.x += width;
  if (p.y >= height) p.y -= height;
  if (p.y < 0) p.y += height;
}
`,
  demo: `
const particles = Array.from({ length: 40 }, (_, i) => ({ x: (i * 97) % 480, y: (i * 53) % 270 }));
ctx.fillStyle = '#10131a';
ctx.fillRect(0, 0, width, height);
runGame({
  update() {},
  draw() {
    ctx.fillStyle = 'rgba(16, 19, 26, 0.1)';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#38bdf8';
    for (const p of particles) {
      stepFlow(p, 0.5 + Math.sin(p.x * 0.015), 3, width, height); // угол зависит только от x: частицы не слипаются
    }
  },
});
`,
  tests: `
// что нарисовано: все подпути из записей stroke
const tDrawn = (p, angle, speed) => {
  const from = ctx.calls.length;
  stepFlow(p, angle, speed, 100, 80);
  return ctx.calls.slice(from).filter((c) => c.name === 'stroke').flatMap((c) => c.path.map((s) => s.points.map(([x, y]) => [+x.toFixed(4) + 0, +y.toFixed(4) + 0])));
};
const tPos = (p) => [+p.x.toFixed(4) + 0, +p.y.toFixed(4) + 0];

it('обычный шаг: отрезок от старой точки к новой', () => {
  const p = { x: 10, y: 20 };
  expect(tDrawn(p, 0, 5)).toEqual([[[10, 20], [15, 20]]]);
  expect(tPos(p)).toEqual([15, 20]);
});
it('выход вправо: рисуется короткий кусок за край, частица — слева', () => {
  const p = { x: 98, y: 20 };
  expect(tDrawn(p, 0, 5)).toEqual([[[98, 20], [103, 20]]]);
  expect(tPos(p)).toEqual([3, 20]);
});
it('выход влево', () => {
  const p = { x: 2, y: 20 };
  expect(tDrawn(p, Math.PI, 5)).toEqual([[[2, 20], [-3, 20]]]);
  expect(tPos(p)).toEqual([97, 20]);
});
it('выход вниз', () => {
  const p = { x: 40, y: 78 };
  expect(tDrawn(p, Math.PI / 2, 5)).toEqual([[[40, 78], [40, 83]]]);
  expect(tPos(p)).toEqual([40, 3]);
});
it('выход вверх', () => {
  const p = { x: 40, y: 1 };
  expect(tDrawn(p, -Math.PI / 2, 5)).toEqual([[[40, 1], [40, -4]]]);
  expect(tPos(p)).toEqual([40, 76]);
});
it('следующий шаг после заворота начинается с новой стороны', () => {
  const p = { x: 98, y: 20 };
  tDrawn(p, 0, 5);
  expect(tDrawn(p, 0, 5)).toEqual([[[3, 20], [8, 20]]]);
});
it('ровно на краю — уже заворот', () => {
  const p = { x: 95, y: 20 };
  tDrawn(p, 0, 5);
  expect(tPos(p)).toEqual([0, 20]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда полоса', text: 'Частица у правого края: было `x = 98`, стало `103`, после заворота `3`. Линия из 98 в 3 идёт через весь экран — 95 пикселей назад вместо 5 вперёд.' },
      { title: 'Где место рисованию', text: 'Отрезок должен соединять две точки одного непрерывного пути. Такие — старая позиция и новая **до** заворота.', code: `p.x += Math.cos(angle) * speed;
p.y += Math.sin(angle) * speed;
// здесь рисуем` },
      { title: 'Заворот после', text: 'Кусок за краем холст просто не покажет. Перенос частицы на другую сторону делается после `stroke` и ничего не рисует.' },
    ],
    mistakes: [
      'Не рисовать шаг с заворотом вовсе: у краёв появятся разрывы длиной в шаг.',
      'Проверять «длина отрезка больше 50 — не рисовать»: маскирует причину и ломается при другой скорости или размере.',
      'Заменить заворот на остановку у края: частицы соберутся в линию по границе.',
    ],
  },
  hints: ['Выведи на бумаге три числа: старый x, новый x и x после заворота.', 'Переставь блоки местами, а не добавляй условия.'],
});

export const traceLinesTask = exercise({
  id: 'cv-trace-lines',
  title: '🔧 Линии тока, не налезающие друг на друга',
  level: 'S',
  env: 'game',
  starter: `
// traceLines(starts, angleAt, options) → массив линий; линия — массив точек { x, y }.
//   starts    — начальные точки { x, y }, обрабатываются по порядку;
//   angleAt(x, y) — угол поля;
//   options   = { width, height, step, maxSteps, spacing }.
//
// Прямоугольник width × height разбит на квадратные клетки со стороной spacing:
//   клетка точки — (floor(x / spacing), floor(y / spacing)).
// Каждая линия растёт от своего начала шагами длиной step (направление — angleAt в текущей точке),
// не больше maxSteps шагов. Точка ГОДИТСЯ, если она внутри (0 <= x < width, 0 <= y < height)
// и её клетка не занята ДРУГОЙ, уже построенной линией. На первой негодной точке линия кончается
// (эта точка в неё не входит).
// Своя линия себе не мешает: клетки помечаются занятыми только ПОСЛЕ того, как она построена целиком.
// Линия, в которой меньше двух точек, в результат не входит и клетки не занимает.
function traceLines(starts, angleAt, options) {
  return [];
}
`,
  solution: `
function traceLines(starts, angleAt, { width, height, step, maxSteps, spacing }) {
  const taken = new Set();
  const cellOf = (x, y) => Math.floor(x / spacing) + ':' + Math.floor(y / spacing);
  const fits = (x, y) => x >= 0 && y >= 0 && x < width && y < height && !taken.has(cellOf(x, y));
  const lines = [];
  for (const start of starts) {
    let { x, y } = start;
    if (!fits(x, y)) continue;
    const line = [{ x, y }];
    for (let i = 0; i < maxSteps; i++) {
      const a = angleAt(x, y);
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      if (!fits(x, y)) break;
      line.push({ x, y });
    }
    if (line.length < 2) continue;
    for (const p of line) taken.add(cellOf(p.x, p.y));
    lines.push(line);
  }
  return lines;
}
`,
  demo: `
${RANDOM}
${NOISE}
let seed = 1;
let spacing = 8;
let lines = [];
function build() {
  const random = createRandom(seed);
  const starts = Array.from({ length: 700 }, () => ({ x: random.range(0, width), y: random.range(0, height) }));
  const angleAt = (x, y) => noise2(x * 0.007, y * 0.007, seed) * Math.PI * 2;
  lines = traceLines(starts, angleAt, { width, height, step: 3, maxSteps: 80, spacing });
}
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowRight') seed++;
  else if (e.code === 'ArrowLeft') seed--;
  else if (e.code === 'ArrowUp') spacing = Math.min(32, spacing * 2);
  else if (e.code === 'ArrowDown') spacing = Math.max(2, spacing / 2);
  else return;
  build();
});
build();
runGame({
  update() {},
  draw() {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, width, height);
    const colors = ['#0f172a', '#0f172a', '#334155', '#ea580c'];
    ctx.lineWidth = 2;
    lines.forEach((line, i) => {
      ctx.strokeStyle = colors[i % colors.length];
      ctx.beginPath();
      for (const p of line) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    });
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 320, 22);
    ctx.fillStyle = '#0f172a';
    ctx.font = '13px monospace';
    ctx.fillText('линий ' + lines.length + ' · зерно ' + seed + ' (← →) · шаг сетки ' + spacing + ' (↑ ↓)', 8, 16);
  },
});
`,
  tests: `
const tRound = (lines) => lines.map((l) => l.map((p) => [+p.x.toFixed(4) + 0, +p.y.toFixed(4) + 0]));
const tOpt = (over) => ({ width: 100, height: 60, step: 10, maxSteps: 50, spacing: 10, ...over });
const tRight = () => 0;
const tDown = () => Math.PI / 2;

it('одна линия идёт до правого края, точка снаружи не входит', () => {
  const lines = traceLines([{ x: 65, y: 5 }], tRight, tOpt());
  expect(tRound(lines)).toEqual([[[65, 5], [75, 5], [85, 5], [95, 5]]]);
});
it('правая и нижняя границы не включаются, левая и верхняя — включаются', () => {
  expect(tRound(traceLines([{ x: 80, y: 0 }], tRight, tOpt()))).toEqual([[[80, 0], [90, 0]]]);
  expect(tRound(traceLines([{ x: 20, y: 0 }], () => Math.PI, tOpt()))).toEqual([[[20, 0], [10, 0], [0, 0]]]);
  expect(tRound(traceLines([{ x: 5, y: 40 }], tDown, tOpt()))).toEqual([[[5, 40], [5, 50]]]);
});
it('maxSteps ограничивает длину', () => {
  expect(traceLines([{ x: 5, y: 5 }], tRight, tOpt({ maxSteps: 3 }))[0].length).toBe(4);
});
it('своя линия себе не мешает: шаг меньше клетки', () => {
  const lines = traceLines([{ x: 1, y: 5 }], tRight, tOpt({ step: 2, maxSteps: 6 }));
  expect(lines[0].length).toBe(7);
});
it('вторая линия останавливается перед занятой клеткой', () => {
  // первая — горизонтальная на y = 35, вторая идёт сверху вниз по x = 45
  const angleAt = (x, y) => (y === 35 ? 0 : Math.PI / 2);
  const lines = traceLines([{ x: 5, y: 35 }, { x: 45, y: 5 }], angleAt, tOpt());
  expect(lines.length).toBe(2);
  expect(tRound(lines)[1]).toEqual([[45, 5], [45, 15], [45, 25]]);
});
it('начало в занятой клетке — линии нет', () => {
  const lines = traceLines([{ x: 5, y: 5 }, { x: 47, y: 7 }], tRight, tOpt());
  expect(lines.length).toBe(1);
});
it('начало снаружи — линии нет', () => {
  expect(traceLines([{ x: -5, y: 5 }, { x: 5, y: 60 }], tRight, tOpt())).toEqual([]);
});
it('линия из одной точки не входит в результат и не занимает клетку', () => {
  // первая начинается у самого края и никуда не может шагнуть; вторая проходит через её клетку
  const lines = traceLines([{ x: 95, y: 5 }, { x: 65, y: 5 }], tRight, tOpt());
  expect(tRound(lines)).toEqual([[[65, 5], [75, 5], [85, 5], [95, 5]]]);
});
it('клетки зависят от spacing', () => {
  // при клетке 30 точки y = 5 и y = 25 соседствуют в одной клетке
  expect(traceLines([{ x: 5, y: 5 }, { x: 5, y: 25 }], tRight, tOpt({ spacing: 30 })).length).toBe(1);
  expect(traceLines([{ x: 5, y: 5 }, { x: 5, y: 25 }], tRight, tOpt({ spacing: 10 })).length).toBe(2);
});
it('пара (1, 12) и пара (11, 2) — разные клетки', () => {
  const lines = traceLines([{ x: 15, y: 125 }, { x: 115, y: 25 }], tRight, tOpt({ width: 200, height: 200, maxSteps: 1, step: 1 }));
  expect(lines.length).toBe(2);
});
it('повторный вызов начинается с чистой сетки; starts не меняются', () => {
  const starts = [{ x: 5, y: 5 }];
  const a = traceLines(starts, tRight, tOpt());
  const b = traceLines(starts, tRight, tOpt());
  expect(b).toEqual(a);
  expect(starts).toEqual([{ x: 5, y: 5 }]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Занятые клетки', text: 'Хранить все точки и искать ближайшую перебором дорого. Достаточно помнить клетки, в которых уже есть чья-то линия: проверка — один поиск в `Set`.', code: `const taken = new Set();
const cellOf = (x, y) => Math.floor(x / spacing) + ':' + Math.floor(y / spacing);` },
      { title: 'Одна проверка', text: 'И для начала, и для каждой новой точки условие одно: внутри холста и клетка свободна.', code: `const fits = (x, y) => x >= 0 && y >= 0 && x < width && y < height && !taken.has(cellOf(x, y));` },
      { title: 'Рост линии', text: 'Тот же шаг по полю, что в `traceStreamline`, но с выходом на первой негодной точке.', code: `if (!fits(x, y)) break;
line.push({ x, y });` },
      { title: 'Пометить потом', text: 'Если занимать клетку сразу, вторая точка той же линии при шаге меньше клетки сочтёт её занятой. Поэтому клетки помечаются после цикла — и только у линий, которые остаются.', code: `if (line.length < 2) continue;
for (const p of line) taken.add(cellOf(p.x, p.y));
lines.push(line);` },
    ],
    mistakes: [
      'Помечать клетку прямо при добавлении точки: при `step < spacing` каждая линия обрывается на первом же шаге.',
      'Ключ без разделителя (`"" + col + row`): клетки (1, 12) и (11, 2) сольются в «112».',
      'Объявить `taken` вне функции: второй вызов получит пустой холст «занятым».',
      'Добавлять негодную точку, а потом выходить: линии наезжают друг на друга на один шаг.',
    ],
  },
  hints: [
    'Заведи `Set` строк вида `"3:7"` и функцию «годится ли точка».',
    'Клетки линии добавляй в `Set` отдельным циклом после того, как она построена.',
  ],
});
