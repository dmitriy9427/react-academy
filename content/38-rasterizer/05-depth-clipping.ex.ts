import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общий кусок для demo и песочниц: свой кадр { width, height, data } → настоящий холст.
const SHOW = `
function showFrame(frame) {
  ctx.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
}
function darkFrame(W, H) {
  const f = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
  for (let i = 0; i < W * H; i++) f.data.set([16, 19, 26, 255], i * 4);
  return f;
}
`;

// Обход покрытых пикселей с барицентрическими весами (38/03 и 38/04). Готовый код: ученик писал его раньше.
const RASTER = `
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

// forEachPixel(a, b, c, width, height, fn) — fn(x, y, l) для каждого покрытого пикселя;
// a, b, c — [x, y] в пикселях (ось y вниз), l = [la, lb, lc] — веса в том же порядке, что вершины.
function forEachPixel(a, b, c, width, height, fn) {
  const area = edge(a, b, c);
  if (area === 0) return;
  const E = [[b, c], [c, a], [a, b]];
  const own = E.map(([u, v]) => {
    const [s, e] = area > 0 ? [u, v] : [v, u]; // правило ребра — для приведённого обхода
    return (e[1] === s[1] && e[0] > s[0]) || e[1] < s[1];
  });
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const x1 = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], c[0])));
  const y1 = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], c[1])));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const p = [x + 0.5, y + 0.5];
      const l = E.map(([u, v]) => edge(u, v, p) / area); // знак площади сокращается
      if (l.every((li, k) => li > 0 || (li === 0 && own[k]))) fn(x, y, l);
    }
}
`;

// Отсечение по ближней плоскости — готовым для задачи drawTriangle (в задаче clipNear ученик пишет его сам).
const CLIP = `
function clipNear(polygon) {
  const dist = (v) => v[2] + v[3];
  const cut = (inside, outside) => {
    const t = dist(inside) / (dist(inside) - dist(outside));
    return inside.map((p, k) => p + (outside[k] - p) * t);
  };
  const out = [];
  for (let i = 0; i < polygon.length; i++) {
    const prev = polygon[(i + polygon.length - 1) % polygon.length];
    const cur = polygon[i];
    const prevIn = dist(prev) >= 0, curIn = dist(cur) >= 0;
    if (prevIn !== curIn) out.push(prevIn ? cut(prev, cur) : cut(cur, prev));
    if (curIn) out.push(cur.slice());
  }
  return out;
}
`;

// Сцены задачи про порядок рисования: { pts: три точки [x, y], z: три глубины, color }.
const SCENES = `
// длинный наклонный треугольник и маленький плоский: центр длинного дальше, но слева он ближе
const FLOOR = [
  { pts: [[1, 6], [15, 1], [15, 11]], z: [0.2, 0.9, 0.9], color: [96, 165, 250, 255] },
  { pts: [[2, 1], [7, 6], [2, 11]], z: [0.5, 0.5, 0.5], color: [250, 180, 60, 255] },
];
// две «палки», пронзающие друг друга: у одной близкий край слева, у другой — справа
const CROSS = [
  { pts: [[1, 2], [23, 9], [1, 13]], z: [0.11, 0.93, 0.11], color: [240, 90, 80, 255] },
  { pts: [[23, 1], [23, 15], [1, 7]], z: [0.17, 0.17, 0.87], color: [80, 210, 120, 255] },
];
// три палки по кругу: каждая закрывает следующую
const CYCLE = [
  { pts: [[8.5, 1], [14, -1], [22.5, 22.5]], z: [0.2, 0.2, 0.8], color: [240, 90, 80, 255] },
  { pts: [[23.5, 16.5], [23.5, 22.5], [0.5, 19.5]], z: [0.2, 0.2, 0.8], color: [80, 210, 120, 255] },
  { pts: [[4, 23.5], [0, 19], [15, 0.5]], z: [0.2, 0.2, 0.8], color: [90, 140, 245, 255] },
];
`;

// ---------- Песочницы ----------

export const painterDemo = playground({
  id: 'rs-painter-demo',
  title: 'Алгоритм художника: три сцены, где сортировка целых треугольников врёт',
  env: 'game',
  size: [96, 48],
  pixelated: true,
  code: RASTER + SCENES + `
// Треугольники сортируются по средней глубине и рисуются от дальних к ближним — без буфера глубины.
// Слева — «пол и плашка», посередине — две пронзающие друг друга палки, справа — три палки по кругу.
// Щелчок мышью переворачивает порядок. Сравни: бывает ли так, что верны сразу все три сцены?
const W = width, H = height;
const frame = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
let reversed = false, wasDown = false, shown = '';

function drawPainter(scene, dx, dy) {
  const center = (t) => (t.z[0] + t.z[1] + t.z[2]) / 3;
  const order = [...scene].sort((p, q) => center(q) - center(p)); // дальние первыми
  if (reversed) order.reverse();
  for (const t of order) {
    const [a, b, c] = t.pts.map(([x, y]) => [x + dx, y + dy]);
    forEachPixel(a, b, c, W, H, (x, y) => frame.data.set(t.color, (y * W + x) * 4));
  }
}

function frameLoop() {
  if (mouse.down && !wasDown) reversed = !reversed;
  wasDown = mouse.down;
  for (let i = 0; i < W * H; i++) frame.data.set([16, 19, 26, 255], i * 4);
  drawPainter(FLOOR, 1, 6);
  drawPainter(CROSS, 38, 6);
  drawPainter(CYCLE, 68, 12);
  ctx.putImageData(new ImageData(frame.data, W, H), 0, 0);
  const note = reversed ? 'ближние первыми' : 'дальние первыми (по центру)';
  if (note !== shown) { shown = note; console.log('порядок:', note); }
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const zbufferDemo = playground({
  id: 'rs-zbuffer-demo',
  title: 'Z-буфер: слева цвет, справа буфер глубины',
  env: 'game',
  size: [96, 40],
  pixelated: true,
  code: RASTER + `
// Три треугольника появляются по одному. Справа — буфер глубины: чем светлее, тем ближе, чёрный = 1 (пусто).
// Зажми мышь — порядок рисования станет обратным: промежуточные кадры другие, итоговый тот же.
// Попробуй: поменять '<' на '<=' или убрать запись depth[i] = z.
const W = 48, H = height;
const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
const depth = new Float32Array(W * H);
const scene = [
  { pts: [[3, 4], [44, 20], [3, 34]], z: [0.15, 0.9, 0.15], color: [240, 90, 80] },
  { pts: [[44, 2], [44, 37], [4, 17]], z: [0.2, 0.2, 0.85], color: [80, 210, 120] },
  { pts: [[14, 36], [24, 3], [34, 36]], z: [0.5, 0.5, 0.5], color: [90, 140, 245] },
];

function frameLoop(now) {
  for (let i = 0; i < width * height; i++) frame.data.set([16, 19, 26, 255], i * 4);
  depth.fill(1); // очистка: «бесконечно далеко»
  const order = mouse.down ? [...scene].reverse() : scene;
  const count = 1 + (Math.floor(now / 1500) % 4); // 1, 2, 3 и пауза на полной сцене
  for (const t of order.slice(0, count)) {
    forEachPixel(t.pts[0], t.pts[1], t.pts[2], W, H, (x, y, l) => {
      const i = y * W + x;
      const z = Math.fround(l[0] * t.z[0] + l[1] * t.z[1] + l[2] * t.z[2]);
      if (!(z < depth[i])) return; // тест глубины
      depth[i] = z;                // запись глубины
      frame.data.set(t.color, (y * width + x) * 4);
    });
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const g = 255 * (1 - depth[y * W + x]);
      frame.data.set([g, g, g, 255], (y * width + x + W) * 4);
    }
  ctx.putImageData(new ImageData(frame.data, width, height), 0, 0);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const flipDemo = playground({
  id: 'rs-behind-camera-demo',
  title: 'Вершина за камерой: деление на w без отсечения',
  env: 'game',
  size: [48, 48],
  pixelated: true,
  code: RASTER + `
// A и B стоят перед камерой на расстоянии 2, вершина C ездит от расстояния 3 до −1 (за спину камеры).
// Никакого отсечения: все вершины просто делятся на w. Зажми мышь и веди по горизонтали, чтобы двигать C самому.
// Следи за C в консоли: пока w > 0, всё честно; после перехода через ноль треугольник «выворачивается».
const W = width, H = height;
const frame = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
let shown = 0;

// камера 38/05: ближняя плоскость 1, дальняя 3: clip = [x, y, 2·d − 3, d]
const clip = (x, y, d) => [x, y, 2 * d - 3, d];
const screen = ([x, y, z, w]) => [((x / w + 1) / 2) * W, ((1 - y / w) / 2) * H];

function frameLoop(now) {
  const d = mouse.down ? -1 + (mouse.x / W) * 4 : 1 + 2 * Math.cos(now / 1600);
  const A = clip(-1, -1, 2), B = clip(1, -1, 2), C = clip(0, 1, d);
  for (let i = 0; i < W * H; i++) frame.data.set([16, 19, 26, 255], i * 4);
  forEachPixel(screen(A), screen(B), screen(C), W, H, (x, y) => {
    frame.data.set(d > 0 ? [96, 165, 250, 255] : [240, 90, 80, 255], (y * W + x) * 4);
  });
  ctx.putImageData(new ImageData(frame.data, W, H), 0, 0);
  if (now - shown > 700) {
    shown = now;
    const [sx, sy] = screen(C);
    console.log('w у C =', d.toFixed(2), '→ на экране (', sx.toFixed(0), ';', sy.toFixed(0), ')');
  }
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const gpuClipDemo = playground({
  id: 'rs-gpu-clip-demo',
  title: 'WebGL: тот же треугольник с вершиной за камерой',
  env: 'webgl',
  size: [96, 96],
  pixelated: true,
  code: `
// Координаты из урока подаём прямо в gl_Position (это clip space). Видеокарта отсекает сама.
// Попробуй: поменять z и w у вершины C — например, вернуть её вперёд: (0, 1, 1, 2).
const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
const compile = (type, src) => {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
};
const prog = gl.createProgram();
gl.attachShader(prog, compile(gl.VERTEX_SHADER, \`#version 300 es
in vec4 aPos;
void main() { gl_Position = aPos; }\`));
gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, \`#version 300 es
precision highp float;
out vec4 o;
void main() { o = vec4(0.38, 0.65, 0.98, 1.0); }\`));
gl.linkProgram(prog);
gl.useProgram(prog);

const data = new Float32Array([
  -1, -1,  1,  2,  // A: перед камерой
   1, -1,  1,  2,  // B: перед камерой
   0,  1, -5, -1,  // C: за камерой, w < 0
]);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, 'aPos');
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, 0, 0);

gl.clearColor(0.06, 0.07, 0.1, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.drawArrays(gl.TRIANGLES, 0, 3);

// Какие ряды и сколько пикселей закрашено (ряд 0 переворачиваем наверх, как в уроке)
const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
const px = new Uint8Array(W * H * 4);
gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
const rows = [];
let total = 0;
for (let y = 0; y < H; y++) {
  let n = 0;
  for (let x = 0; x < W; x++) if (px[((H - 1 - y) * W + x) * 4 + 2] > 200) n++;
  if (n) rows.push(y);
  total += n;
}
console.log('ряды с ' + rows[0] + ' по ' + rows[rows.length - 1] + ', пикселей: ' + total);
`,
});

// ---------- Задачи ----------

export const depthTestTask = exercise({
  id: 'rs-depth-test',
  title: 'Буфер глубины: тест и запись',
  level: 'J',
  env: 'game',
  size: [48, 8],
  pixelated: true,
  starter: `
// createDepthBuffer(width, height) → Float32Array из width · height чисел, все равны 1 («пусто, дальше некуда»).
//
// depthTest(buffer, index, depth, state = {}) → true, если фрагмент прошёл тест (и его надо рисовать)
//   state.func  — как сравнивать новую глубину со старой из buffer[index]:
//                 'less' (по умолчанию): новая < старой;   'lequal': новая <= старой;
//                 'greater': новая > старой;                'always': проходит любая.
//   state.write — записывать ли новую глубину в буфер, если тест пройден (по умолчанию true).
//   Не прошёл — буфер не меняется.
//   Float32Array хранит число с меньшей точностью, чем обычные числа JS: сравнивай то значение,
//   которое реально ляжет в буфер, — Math.fround(depth).
function createDepthBuffer(width, height) {
  return new Float32Array(0);
}

function depthTest(buffer, index, depth, state = {}) {
  return false;
}
`,
  solution: `
function createDepthBuffer(width, height) {
  return new Float32Array(width * height).fill(1);
}

function depthTest(buffer, index, depth, state = {}) {
  const { func = 'less', write = true } = state;
  const next = Math.fround(depth);
  const prev = buffer[index];
  const pass =
    func === 'always' ||
    (func === 'less' && next < prev) ||
    (func === 'lequal' && next <= prev) ||
    (func === 'greater' && next > prev);
  if (pass && write) buffer[index] = next;
  return pass;
}
`,
  demo: SHOW + `
{
  // Каждый столбик — пиксель, в который по очереди пришли фрагменты трёх цветов с разной глубиной.
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const depth = createDepthBuffer(W, H);
  const layers = [
    [[240, 90, 80, 255], (x) => 0.2 + 0.6 * (x / W)],
    [[80, 210, 120, 255], (x) => 0.8 - 0.6 * (x / W)],
    [[90, 140, 245, 255], () => 0.35],
  ];
  for (const [color, z] of layers)
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (depthTest(depth, y * W + x, z(x))) frame.data.set(color, (y * W + x) * 4);
  showFrame(frame);
}
`,
  tests: `
it('новый буфер: width · height единиц типа Float32Array', () => {
  const b = createDepthBuffer(4, 3);
  expect(b instanceof Float32Array).toBe(true);
  expect(b.length).toBe(12);
  expect(Array.from(b).every((v) => v === 1)).toBe(true);
});
it('по умолчанию less: ближний проходит и записывается, дальний — нет', () => {
  const b = createDepthBuffer(2, 1);
  expect(depthTest(b, 0, 0.5)).toBe(true);
  expect(b[0]).toBe(0.5);
  expect(depthTest(b, 0, 0.75)).toBe(false);
  expect(b[0]).toBe(0.5);
  expect(depthTest(b, 0, 0.25)).toBe(true);
  expect(b[0]).toBe(0.25);
  expect(b[1]).toBe(1);
});
it('less: та же самая глубина второй раз не проходит — даже 0,3, которой нет во float32 точно', () => {
  const b = createDepthBuffer(1, 1);
  expect(depthTest(b, 0, 0.3)).toBe(true);
  expect(depthTest(b, 0, 0.3)).toBe(false);
});
it('lequal: та же самая глубина проходит (0,9 тоже не точна во float32)', () => {
  const b = createDepthBuffer(1, 1);
  expect(depthTest(b, 0, 0.9, { func: 'lequal' })).toBe(true);
  expect(depthTest(b, 0, 0.9, { func: 'lequal' })).toBe(true);
  expect(depthTest(b, 0, 0.95, { func: 'lequal' })).toBe(false);
});
it('greater и always', () => {
  const b = createDepthBuffer(1, 1);
  b[0] = 0.5;
  expect(depthTest(b, 0, 0.25, { func: 'greater' })).toBe(false);
  expect(depthTest(b, 0, 0.75, { func: 'greater' })).toBe(true);
  expect(b[0]).toBe(0.75);
  expect(depthTest(b, 0, 0.875, { func: 'always' })).toBe(true);
  expect(b[0]).toBe(0.875);
  expect(depthTest(b, 0, 1, { func: 'always' })).toBe(true);
  expect(b[0]).toBe(1);
});
it('write: false — тест идёт, буфер не меняется', () => {
  const b = createDepthBuffer(1, 1);
  expect(depthTest(b, 0, 0.5, { write: false })).toBe(true);
  expect(b[0]).toBe(1);
});
it('фрагмент дальше очищенного значения не проходит', () => {
  expect(depthTest(createDepthBuffer(1, 1), 0, 1.25)).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Буфер', text: 'Отдельный массив, по числу на пиксель, заполненный самой дальней глубиной. Тогда первый же фрагмент в пикселе пройдёт тест.', code: `return new Float32Array(width * height).fill(1);` },
      { title: 'Настройки со значениями по умолчанию', text: 'Деструктуризация даёт `less` и запись глубины, если ничего не передали, — так же ведёт себя WebGL.', code: `const { func = 'less', write = true } = state;` },
      { title: 'Сравнить то, что хранится', text: '`0.3` в JS и `0.3` во float32 — разные числа: в буфере лежит `0.30000001192…`. Без `Math.fround` повторный фрагмент с той же глубиной «оказывается ближе» и проходит `less`.', code: `const next = Math.fround(depth);\nconst prev = buffer[index];` },
      { title: 'Тест, потом запись', text: 'Запись — только если тест пройден и разрешена. Результат теста возвращаем независимо от `write`: цвет прозрачного объекта рисуется, а глубину он не пишет.', code: `if (pass && write) buffer[index] = next;\nreturn pass;` },
    ],
    mistakes: [
      'Заполнить буфер нулями (значение по умолчанию у `Float32Array`): с `less` не пройдёт ни один фрагмент — пустой экран.',
      'Сравнивать `depth` без `Math.fround`: два одинаковых слоя дают случайный результат по пикселям.',
      'Писать глубину до проверки: дальний фрагмент затирает ближнюю глубину, и следующие проходят зря.',
    ],
  },
  hints: ['Новый буфер: `new Float32Array(n).fill(1)`.', 'Сравни `Math.fround(depth)` с `buffer[index]`; запись — отдельным `if` после сравнения.'],
});

// Эталон тестов: функции рёбер + правило верхнего левого + свой буфер глубины в обычных числах.
const REF = `
const blank = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
function refCover(w, h, a, b, c, fn) {
  const e = (u, v, p) => (v[0] - u[0]) * (p[1] - u[1]) - (v[1] - u[1]) * (p[0] - u[0]);
  const area = e(a, b, c);
  if (area === 0) return;
  const E = [[b, c], [c, a], [a, b]];
  const own = E.map(([u, v]) => {
    const [s, t] = area > 0 ? [u, v] : [v, u];
    return (t[1] === s[1] && t[0] > s[0]) || t[1] < s[1];
  });
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const l = E.map(([u, v]) => e(u, v, [x + 0.5, y + 0.5]) / area);
      if (l.every((li, k) => li > 0 || (li === 0 && own[k]))) fn(x, y, l);
    }
}
function refScene(w, h, scene) {
  const f = blank(w, h);
  const best = new Array(w * h).fill(1);
  for (const t of scene)
    refCover(w, h, t.pts[0], t.pts[1], t.pts[2], (x, y, l) => {
      const z = l[0] * t.z[0] + l[1] * t.z[1] + l[2] * t.z[2];
      const i = y * w + x;
      if (z < best[i]) { best[i] = z; f.data.set(t.color, i * 4); }
    });
  return f;
}
const SAME = { count: 0, first: null };
const px = (f, x, y) => Array.from(f.data.slice((y * f.width + x) * 4, (y * f.width + x) * 4 + 4));
`;

const PAINTER_HEAD = `
// drawScene(frame, triangles) → frame
//   triangles — массив { pts: [[x, y], [x, y], [x, y]], z: [z0, z1, z2], color: [r, g, b, a] };
//   z — глубина в вершинах: 0 — у самой камеры, 1 — предел. Меньше — ближе.
// Сейчас треугольники сортируются по средней глубине и рисуются целиком от дальних к ближним — и в трёх
// сценах это даёт неверную картинку. Нужен верный результат в КАЖДОМ пикселе при любом порядке в массиве.
// Массив triangles не менять.
`;

export const painterBug = exercise({
  id: 'rs-painter-bug',
  title: '🐞 Сортировка по центру закрывает не то',
  level: 'M',
  kind: 'bug',
  env: 'game',
  size: [64, 24],
  pixelated: true,
  starter: PAINTER_HEAD + RASTER + `
function drawScene(frame, triangles) {
  const center = (t) => (t.z[0] + t.z[1] + t.z[2]) / 3;
  const order = [...triangles].sort((p, q) => center(q) - center(p));
  for (const t of order) {
    forEachPixel(t.pts[0], t.pts[1], t.pts[2], frame.width, frame.height, (x, y, l) => {
      frame.data.set(t.color, (y * frame.width + x) * 4);
    });
  }
  return frame;
}
`,
  solution: PAINTER_HEAD + RASTER + `
function drawScene(frame, triangles) {
  const depth = new Float32Array(frame.width * frame.height).fill(1);
  for (const t of triangles) {
    forEachPixel(t.pts[0], t.pts[1], t.pts[2], frame.width, frame.height, (x, y, l) => {
      const i = y * frame.width + x;
      const z = Math.fround(l[0] * t.z[0] + l[1] * t.z[1] + l[2] * t.z[2]);
      if (z < depth[i]) {
        depth[i] = z;
        frame.data.set(t.color, i * 4);
      }
    });
  }
  return frame;
}
`,
  demo: SHOW + SCENES + `
{
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const moved = (scene, dx) => scene.map((t) => ({ ...t, pts: t.pts.map(([x, y]) => [x + dx, y]) }));
  drawScene(frame, [...moved(FLOOR, 0), ...moved(CROSS, 16), ...moved(CYCLE, 40)]);
  showFrame(frame);
}
`,
  tests: REF + SCENES + `
const both = (scene, w, h) => {
  expect(diffImage(drawScene(blank(w, h), scene), refScene(w, h, scene))).toEqual(SAME);
  const back = [...scene].reverse();
  expect(diffImage(drawScene(blank(w, h), back), refScene(w, h, scene))).toEqual(SAME);
};
it('длинный треугольник ближе плашки там, где они пересекаются (пиксель (3; 6))', () => {
  expect(px(drawScene(blank(16, 12), FLOOR), 3, 6)).toEqual([96, 165, 250, 255]);
});
it('«пол и плашка» совпадают с эталоном при обоих порядках', () => {
  both(FLOOR, 16, 12);
});
it('пронзающие друг друга палки: граница проходит внутри треугольников', () => {
  both(CROSS, 24, 16);
});
it('три палки по кругу', () => {
  both(CYCLE, 24, 24);
});
it('глубина одного кадра не переходит в следующий', () => {
  const near = [{ pts: [[0, 0], [8, 0], [0, 8]], z: [0.1, 0.1, 0.1], color: [255, 0, 0, 255] }];
  const far = [{ pts: [[0, 0], [8, 0], [0, 8]], z: [0.8, 0.8, 0.8], color: [0, 255, 0, 255] }];
  drawScene(blank(8, 8), near);
  expect(px(drawScene(blank(8, 8), far), 1, 1)).toEqual([0, 255, 0, 255]);
});
it('массив треугольников не меняется', () => {
  for (const scene of [[...FLOOR], [...FLOOR].reverse()]) {
    const before = scene.map((t) => t.color);
    drawScene(blank(16, 12), scene);
    expect(scene.map((t) => t.color)).toEqual(before);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему сортировка не спасёт', text: 'У каждого треугольника одно число-«центр», а ближе он или дальше — вопрос **пикселя**. В сцене с палками по кругу правильного порядка вообще нет: A над B, B над C, C над A.' },
      { title: 'Буфер на кадр', text: 'Заводим массив глубин внутри функции и заполняем единицей: тогда прошлый кадр не мешает новому.', code: `const depth = new Float32Array(frame.width * frame.height).fill(1);` },
      { title: 'Глубина пикселя', text: 'Те же экранные веса, что решают покрытие: `z = l0·z0 + l1·z1 + l2·z2`. Поправка на перспективу не нужна — глубина `z / w` уже равномерна по экрану.', code: `const z = Math.fround(l[0] * t.z[0] + l[1] * t.z[1] + l[2] * t.z[2]);` },
      { title: 'Тест и запись', text: 'Ближе того, что лежит в буфере, — красим и запоминаем. Сортировка становится не нужна: убираем.', code: `if (z < depth[i]) {\n  depth[i] = z;\n  frame.data.set(t.color, i * 4);\n}` },
    ],
    mistakes: [
      'Сортировать по ближайшей или дальней вершине: ломается на другой паре треугольников, а круг не решается никаким ключом.',
      'Объявить буфер вне функции и не очищать: второй кадр окажется «дальше» первого и не нарисуется.',
      'Сравнивать среднюю глубину треугольника вместо глубины пикселя: это тот же алгоритм художника с лишней памятью.',
    ],
  },
  hints: ['Решать «кто ближе» нужно в каждом пикселе отдельно.', 'Внутри `forEachPixel` есть веса `l` — из них получается глубина этого пикселя.'],
});

export const clipNearTask = exercise({
  id: 'rs-clip-near',
  title: '🔧 Отсечение по ближней плоскости (Сазерленд — Ходжман)',
  level: 'S',
  env: 'game',
  size: [48, 48],
  pixelated: true,
  starter: `
// clipNear(polygon) → новый многоугольник
//   polygon — массив вершин по кругу. Вершина — массив чисел [x, y, z, w, ...атрибуты]:
//             первые четыре — координаты в clip space, дальше сколько угодно своих чисел (цвет, uv…).
//   Вершина «внутри» (перед ближней плоскостью), если z + w >= 0.
//   Результат — тот кусок многоугольника, что внутри, с тем же направлением обхода:
//   0 вершин, если всё снаружи; для треугольника — 3 или 4 вершины.
//   Новая вершина на ребре от inside к outside: t = d(inside) / (d(inside) − d(outside)),
//   КАЖДОЕ число (и координаты, и атрибуты): inside + (outside − inside) · t.
//   Считать всегда от внутренней вершины к внешней — тогда соседние треугольники получат
//   на общем ребре одну и ту же точку. Входные массивы не менять.
// План: пройти по парам (предыдущая, текущая):
//   - они по разные стороны плоскости → добавить точку пересечения;
//   - текущая внутри → добавить (копию) текущей.
function clipNear(polygon) {
  return polygon;
}
`,
  solution: `
function clipNear(polygon) {
  const dist = (v) => v[2] + v[3];
  const cut = (inside, outside) => {
    const t = dist(inside) / (dist(inside) - dist(outside));
    return inside.map((p, k) => p + (outside[k] - p) * t);
  };
  const out = [];
  for (let i = 0; i < polygon.length; i++) {
    const prev = polygon[(i + polygon.length - 1) % polygon.length];
    const cur = polygon[i];
    const prevIn = dist(prev) >= 0, curIn = dist(cur) >= 0;
    if (prevIn !== curIn) out.push(prevIn ? cut(prev, cur) : cut(cur, prev));
    if (curIn) out.push(cur.slice());
  }
  return out;
}
`,
  demo: SHOW + RASTER + `
{
  // Треугольник из урока: C за камерой. Цвет — атрибут вершины, он режется вместе с координатами.
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const A = [-1, -1, 1, 2, 240, 90, 80], B = [1, -1, 1, 2, 80, 210, 120], C = [0, 1, -5, -1, 90, 140, 245];
  const poly = clipNear([A, B, C]).filter((v) => v[3] > 0);
  const screen = (v) => [((v[0] / v[3] + 1) / 2) * W, ((1 - v[1] / v[3]) / 2) * H];
  for (let i = 1; i + 1 < poly.length; i++) {
    const tri = [poly[0], poly[i], poly[i + 1]];
    forEachPixel(screen(tri[0]), screen(tri[1]), screen(tri[2]), W, H, (x, y, l) => {
      const c = [4, 5, 6].map((k) => l[0] * tri[0][k] + l[1] * tri[1][k] + l[2] * tri[2][k]);
      frame.data.set([c[0], c[1], c[2], 255], (y * W + x) * 4);
    });
  }
  showFrame(frame);
}
`,
  tests: `
const A = [-1, -1, 1, 2], B = [1, -1, 1, 2], C = [0, 1, -5, -1];
const IAC = [-2 / 3, -1 / 3, -1, 1], IBC = [2 / 3, -1 / 3, -1, 1];
// сравнение по кругу: та же последовательность вершин, начинаться может с любой; повторы подряд не в счёт
const same = (got, want) => {
  expect(Array.isArray(got)).toBe(true);
  const eq = (a, b) => a.length === b.length && a.every((v, k) => Math.abs(v - b[k]) < 1e-9);
  const clean = got.filter((v, i) => got.length < 2 || !eq(v, got[(i + 1) % got.length]));
  const found = want.some((_, s) => clean.length === want.length && want.every((w, i) => eq(clean[(i + s) % clean.length], w)));
  expect({ got: clean, ok: want.length === 0 ? clean.length === 0 : found }).toEqual({ got: clean, ok: true });
};
it('одна вершина за камерой: четырёхугольник A, B и две точки на плоскости', () => {
  same(clipNear([A, B, C]), [A, B, IBC, IAC]);
});
it('обход сохраняется и при другом порядке входа', () => {
  same(clipNear([C, B, A]), [IAC, IBC, B, A]);
});
it('все внутри — тот же треугольник', () => {
  const D = [0, 1, 0, 2];
  same(clipNear([A, B, D]), [A, B, D]);
});
it('все снаружи — пустой массив', () => {
  same(clipNear([C, [1, 0, -3, 1], [0, 0, -4, -2]]), []);
});
it('две вершины снаружи — треугольник поменьше', () => {
  const E = [1, 1, -5, -1];
  const iae = A.map((v, k) => v + (E[k] - v) / 3);
  same(clipNear([A, C, E]), [A, IAC, iae]);
});
it('режутся все числа вершины, а не только первые четыре', () => {
  const r = clipNear([[...A, 240, 0, 0], [...B, 0, 240, 0], [...C, 0, 0, 240]]);
  same(r, [[...A, 240, 0, 0], [...B, 0, 240, 0], [...IBC, 0, 160, 80], [...IAC, 160, 0, 80]]);
});
it('четырёхугольник на входе тоже режется', () => {
  const D = [-1, 1, -5, -1], E = [1, 1, -5, -1];
  const iad = A.map((v, k) => v + (D[k] - v) / 3);
  const ibe = B.map((v, k) => v + (E[k] - v) / 3);
  same(clipNear([A, B, E, D]), [A, B, ibe, iad]);
});
it('вершина ровно на плоскости считается внутренней', () => {
  const P = [0, 0, -1, 1];
  same(clipNear([A, B, P]), [A, B, P]);
  expect(clipNear([P, C, [0, 0, -9, 1]]).length > 0).toBe(true);
});
it('общее ребро двух треугольников даёт точку пересечения бит в бит', () => {
  const P = [2, -4.5, 1.75, -0.25], Q = [4.25, 3, -3.75, 0.25];
  const cutOf = (poly) => clipNear(poly).find((v) => Math.abs(v[0] - 2.675) < 1e-9);
  const one = cutOf([P, Q, [0, 0, 1, 2]]);
  const two = cutOf([Q, P, [0, 0, -9, 1]]);
  expect(Array.isArray(one) && Array.isArray(two)).toBe(true);
  expect(one).toEqual(two);
});
it('входные вершины не меняются, а в результате — новые массивы', () => {
  const input = [A.slice(), B.slice(), C.slice()];
  const r = clipNear(input);
  expect(input).toEqual([A, B, C]);
  expect(r.every((v) => !input.includes(v))).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Расстояние до плоскости', text: 'Одно число на вершину: `z + w`. Плюс — перед ближней плоскостью, минус — за ней. Величина пропорциональна тому, насколько далеко.', code: `const dist = (v) => v[2] + v[3];` },
      { title: 'Точка пересечения', text: 'Расстояние меняется вдоль ребра равномерно, поэтому доля пути до нуля — `dIn / (dIn − dOut)`. Тем же `t` смешиваем все числа вершины: в clip space атрибуты линейны.', code: `const t = dist(inside) / (dist(inside) - dist(outside));\nreturn inside.map((p, k) => p + (outside[k] - p) * t);` },
      { title: 'Обход по кругу', text: 'Пара «предыдущая → текущая», начиная с ребра из последней вершины в первую. Пересекли плоскость — добавили точку; текущая внутри — добавили её. Порядок вершин не меняется сам собой.', code: `if (prevIn !== curIn) out.push(prevIn ? cut(prev, cur) : cut(cur, prev));\nif (curIn) out.push(cur.slice());` },
      { title: 'Зачем cut с разным порядком аргументов', text: 'Одно и то же ребро два соседних треугольника проходят в разные стороны. Если всегда считать от внутренней точки, арифметика совпадёт до последнего бита, и в кадре не будет щели.' },
    ],
    mistakes: [
      'Выбросить вершины за плоскостью и оставить остальные: пропадает весь кусок треугольника между ними и плоскостью.',
      'Считать пересечение «от предыдущей к текущей»: результат на общем ребре отличается в последних знаках — возможны дырки в один пиксель.',
      'Проверять `w > 0` вместо `z + w >= 0`: у точки между камерой и ближней плоскостью `w` крошечный, и деление даёт огромные координаты.',
      'Интерполировать только `x, y, z, w`: цвет и UV новой вершины пропадут.',
    ],
  },
  hints: [
    'Заведи `dist(v) = v[2] + v[3]` и функцию «точка на ребре» от внутренней вершины к внешней.',
    'Цикл по `i`: `prev = polygon[(i + n − 1) % n]`, `cur = polygon[i]`. Два независимых `if`.',
  ],
});

const DRAW_HEAD = `
// drawTriangle(frame, depth, verts, color) → число нарисованных на экране треугольников (0, 1 или 2)
//   frame — { width, height, data }; depth — Float32Array width · height, очищенный единицами (или с прошлыми
//           треугольниками этого же кадра); verts — три вершины [x, y, z, w] в clip space; color — [r, g, b, a].
// План:
//   1. clipNear(verts) — дана готовой. Меньше трёх вершин — вернуть 0.
//   2. Разрезать многоугольник «веером»: (0, i, i + 1) для i = 1 … n − 2.
//   3. Каждую вершину — на экран: x = (x/w + 1)/2 · width, y = (1 − y/w)/2 · height, глубина = (z/w + 1)/2.
//      Экранные x и y прилепить к сетке 1/16 пикселя: Math.round(v * 16) / 16 — иначе на общих рёбрах щели.
//   4. forEachPixel(...): глубина пикселя — смесь трёх глубин экранными весами, Math.fround;
//      тест '<' с depth[i]; прошёл — записать глубину и цвет.
`;

export const drawTriangleTask = exercise({
  id: 'rs-draw-triangle-3d',
  title: '🔧 Треугольник из clip space в кадр: отсечение, веер, глубина',
  level: 'S',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: DRAW_HEAD + RASTER + CLIP + `
function drawTriangle(frame, depth, verts, color) {
  return 0;
}
`,
  solution: DRAW_HEAD + RASTER + CLIP + `
function drawTriangle(frame, depth, verts, color) {
  const { width: W, height: H } = frame;
  const poly = clipNear(verts);
  if (poly.length < 3) return 0;
  const snap = (v) => Math.round(v * 16) / 16;
  const points = poly.map(([x, y, z, w]) => ({
    xy: [snap(((x / w + 1) / 2) * W), snap(((1 - y / w) / 2) * H)],
    z: (z / w + 1) / 2,
  }));
  for (let k = 1; k + 1 < points.length; k++) {
    const a = points[0], b = points[k], c = points[k + 1];
    forEachPixel(a.xy, b.xy, c.xy, W, H, (x, y, l) => {
      const i = y * W + x;
      const z = Math.fround(l[0] * a.z + l[1] * b.z + l[2] * c.z);
      if (z < depth[i]) {
        depth[i] = z;
        frame.data.set(color, i * 4);
      }
    });
  }
  return points.length - 2;
}
`,
  demo: SHOW + `
{
  // Камера внутри «коридора»: пол и две стены уходят за спину, красная перегородка пронзает пол.
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const depth = new Float32Array(W * H).fill(1);
  const n = 1, f = 20, a = (f + n) / (f - n), b = (2 * f * n) / (f - n);
  const V = (x, y, d) => [(x * 1.5 * H) / W, y * 1.5, a * d - b, d]; // d — расстояние вперёд
  const quad = (p, q, r, s, color) => {
    drawTriangle(frame, depth, [p, q, r], color);
    drawTriangle(frame, depth, [p, r, s], color);
  };
  quad(V(-3, -1, -2), V(3, -1, -2), V(3, -1, 14), V(-3, -1, 14), [90, 100, 125, 255]);
  quad(V(-3, -1, -2), V(-3, -1, 14), V(-3, 1.5, 14), V(-3, 1.5, -2), [80, 150, 110, 255]);
  quad(V(3, -1, -2), V(3, 1.5, -2), V(3, 1.5, 14), V(3, -1, 14), [90, 120, 190, 255]);
  quad(V(-1.4, -1.6, 4), V(1.2, -1.6, 6), V(1.2, 0.2, 6), V(-1.4, 0.2, 4), [220, 90, 80, 255]);
  showFrame(frame);
}
`,
  tests: REF + `
const W = 24, H = 24;
const RED = [240, 90, 80, 255], GREEN = [80, 210, 120, 255];
const clear = () => new Float32Array(W * H).fill(1);
const clip = (x, y, d) => [x, y, 2 * d - 3, d]; // ближняя плоскость 1, дальняя 3
const flat = (pts, z, color) => ({ pts, z, color });
const snap = (v) => Math.round(v * 16) / 16;
const A = clip(-1, -1, 2), B = clip(1, -1, 2), C = clip(0, 1, -1);
it('треугольник целиком перед камерой: один треугольник, пиксели и глубина', () => {
  const D = clip(0, 1, 2);
  const f = blank(W, H), d = clear();
  expect(drawTriangle(f, d, [A, B, D], RED)).toBe(1);
  expect(diffImage(f, refScene(W, H, [flat([[6, 18], [18, 18], [12, 6]], [0.75, 0.75, 0.75], RED)]))).toEqual(SAME);
  expect([d[12 * W + 12], d[0]]).toEqual([0.75, 1]);
});
it('вершина за камерой: два треугольника — трапеция над AB, под AB пусто', () => {
  const f = blank(W, H);
  expect(drawTriangle(f, clear(), [A, B, C], RED)).toBe(2);
  const want = refScene(W, H, [
    flat([[6, 18], [18, 18], [20, 16]], [0.75, 0.75, 0], RED),
    flat([[6, 18], [20, 16], [4, 16]], [0.75, 0, 0], RED),
  ]);
  expect(diffImage(f, want)).toEqual(SAME);
  expect(px(f, 12, 20)).toEqual([0, 0, 0, 0]);
});
it('две вершины за камерой: один треугольник', () => {
  expect(drawTriangle(blank(W, H), clear(), [A, C, clip(1, 1, -1)], RED)).toBe(1);
});
it('всё за камерой: 0, кадр и глубина нетронуты', () => {
  const f = blank(W, H), d = clear();
  expect(drawTriangle(f, d, [C, clip(1, 0, -2), clip(-1, 0, 0.5)], RED)).toBe(0);
  expect(diffImage(f, blank(W, H))).toEqual(SAME);
  expect(Array.from(d).every((v) => v === 1)).toBe(true);
});
it('дальше дальней плоскости (глубина > 1) пиксели не рисуются', () => {
  const f = blank(W, H);
  drawTriangle(f, clear(), [clip(-5, -5, 5), clip(5, -5, 5), clip(0, 5, 5)], RED);
  expect(diffImage(f, blank(W, H))).toEqual(SAME);
});
it('экранные вершины прилипают к сетке 1/16 пикселя', () => {
  let s = 5;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 200; n++) {
    const t = [0, 1, 2].map(() => clip(r() * 4 - 2, r() * 4 - 2, 2));
    const pts = t.map(([x, y, z, w]) => [snap(((x / w + 1) / 2) * W), snap(((1 - y / w) / 2) * H)]);
    const f = blank(W, H);
    drawTriangle(f, clear(), t, RED);
    expect(diffImage(f, refScene(W, H, [flat(pts, [0.75, 0.75, 0.75], RED)]))).toEqual(SAME);
  }
});
it('пересекающиеся треугольники: итог не зависит от порядка и совпадает с эталоном', () => {
  const t1 = [clip(-1.5, -1.5, 1.5), clip(2.5, 0, 2.5), clip(-1.5, 1.5, 1.5)];
  const t2 = [clip(1.5, -1.6, 1.6), clip(1.6, 1.4, 1.6), clip(-2.4, 0.1, 2.4)];
  const screen = (t, color) => flat(
    t.map(([x, y, z, w]) => [snap(((x / w + 1) / 2) * W), snap(((1 - y / w) / 2) * H)]),
    t.map(([x, y, z, w]) => (z / w + 1) / 2),
    color,
  );
  const want = refScene(W, H, [screen(t1, RED), screen(t2, GREEN)]);
  for (const order of [[[t1, RED], [t2, GREEN]], [[t2, GREEN], [t1, RED]]]) {
    const f = blank(W, H), d = clear();
    for (const [t, color] of order) drawTriangle(f, d, t, color);
    expect(diffImage(f, want)).toEqual(SAME);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Сначала отсечь', text: 'Пока вершины в clip space, их можно честно резать. После деления на `w` информация «спереди или сзади» уже потеряна.', code: `const poly = clipNear(verts);\nif (poly.length < 3) return 0;` },
      { title: 'На экран', text: 'Деление на `w` (теперь `w ≥ 1`, ноль невозможен), окно просмотра с перевёрнутой осью y и глубина 0…1. `snap` прилепляет точку к сетке 1/16 пикселя — тогда функции рёбер считаются точно и соседние треугольники не оставляют щелей.', code: `xy: [snap(((x / w + 1) / 2) * W), snap(((1 - y / w) / 2) * H)],\nz: (z / w + 1) / 2,` },
      { title: 'Веер', text: 'Выпуклый многоугольник режется на треугольники от первой вершины: (0,1,2), (0,2,3)… Общие диагонали не рисуются дважды благодаря правилу ребра.', code: `for (let k = 1; k + 1 < points.length; k++) {\n  const a = points[0], b = points[k], c = points[k + 1];` },
      { title: 'Растеризация с тестом глубины', text: 'Глубина пикселя — смесь экранными весами. Пиксели дальше дальней плоскости имеют глубину больше 1 и не проходят `<` против очищенного буфера — отдельной проверки не нужно.', code: `const z = Math.fround(l[0] * a.z + l[1] * b.z + l[2] * c.z);\nif (z < depth[i]) { … }` },
    ],
    mistakes: [
      'Делить на `w` до отсечения: треугольник с вершиной за камерой рисуется «вывернутым».',
      'Нарисовать только первые три вершины многоугольника: от четырёхугольника остаётся половина.',
      'Очищать `depth` внутри функции: каждый новый треугольник забывает предыдущие и всегда рисуется поверх.',
      'Забыть `1 −` у `y`: картинка вверх ногами.',
      'Не прилепить вершины к сетке: пиксель на общем ребре может отвергнуть оба треугольника — точечные дырки.',
    ],
  },
  hints: [
    'Порядок: отсечь → разделить → окно просмотра → веер → пиксели.',
    'Из многоугольника в `n` вершин получается `n − 2` треугольника — это и есть ответ функции.',
  ],
});

// ---------- Квизы и предсказание ----------

export const froundPredict = predict({
  id: 'rs-depth-fround-predict',
  level: 'M',
  code: `const buffer = new Float32Array(1);

buffer[0] = 0.3;
console.log(buffer[0] === 0.3);
console.log(0.3 < buffer[0]);

buffer[0] = 0.9;
console.log(0.9 <= buffer[0]);

buffer[0] = 0.75;
console.log(0.75 <= buffer[0]);`,
  expected: ['false', 'true', 'false', 'true'],
});

export const cycleQuiz = quiz({
  id: 'rs-painter-cycle-quiz',
  level: 'M',
  question: 'Три палки лежат по кругу: A закрывает B, B закрывает C, C закрывает A. Как нарисовать это алгоритмом художника?',
  options: [
    { text: 'Никак целыми треугольниками: нужно разрезать хотя бы один или решать видимость по пикселям', correct: true, explain: 'Любой порядок ставит одну палку последней — она закроет обе соседние, а должна закрывать одну.' },
    { text: 'Сортировать по ближайшей вершине', explain: 'Меняется только ключ сортировки, а результатом всё равно будет какой-то порядок из шести. Ни один не подходит.' },
    { text: 'Сортировать по дальней вершине', explain: 'То же самое: круг нельзя выстроить в очередь.' },
    { text: 'Нарисовать A дважды: в начале и в конце', explain: 'Второй раз A закроет и B, и C — в том числе то место, где C должна быть сверху.' },
  ],
});

export const zFightingQuiz = quiz({
  id: 'rs-zfighting-quiz',
  level: 'M',
  question: 'Плакат лежит ровно в плоскости стены (разные треугольники, та же плоскость), и по нему идут мерцающие пятна. Что поможет?',
  options: [
    { text: 'Отодвинуть плакат от стены на небольшое расстояние', correct: true, explain: 'Глубины перестают быть почти равными. Расстояние должно быть больше шага буфера на этой дальности.' },
    { text: 'Включить polygonOffset (или добавить такой же сдвиг глубины в своём растеризаторе) при рисовании плаката', correct: true, explain: 'Это сдвиг самой глубины на маленькую величину: геометрия не двигается.' },
    { text: 'Увеличить far, чтобы глубине было просторнее', explain: 'far почти не влияет на точность, а у совпадающих плоскостей глубины равны при любой точности.' },
    { text: 'Заменить less на lequal — и мерцание пропадёт', explain: 'Равными оказываются лишь часть пикселей; остальные различаются в последних знаках в обе стороны, и сравнение по-прежнему решается случайно.' },
  ],
});

export const clipQuiz = quiz({
  id: 'rs-clip-reason-quiz',
  level: 'M',
  question: 'Почему отсечение по ближней плоскости делают до деления на w?',
  options: [
    { text: 'После деления у вершины за камерой знаки x и y перевёрнуты, и по экранным точкам уже не восстановить, где проходило ребро', correct: true, explain: 'Видимая часть ребра уходит к краю экрана «в бесконечность», а отрезок между экранными точками идёт с другой стороны.' },
    { text: 'В clip space координаты и атрибуты меняются вдоль ребра линейно, и точка пересечения считается простой смесью', correct: true, explain: 'clip space — результат умножения на матрицу, то есть линейное преобразование трёхмерной сцены.' },
    { text: 'Деление на w при w = 0 невозможно', correct: true, explain: 'Вершина в плоскости камеры имеет w = 0. После отсечения по ближней плоскости у всех вершин w не меньше near.' },
    { text: 'Так экономится одно деление на пиксель', explain: 'Отсечение — работа на уровне вершин, на число делений на пиксель оно не влияет.' },
  ],
});

export const transparentQuiz = quiz({
  id: 'rs-transparent-order-quiz',
  level: 'M',
  question: 'В сцене стена, перед ней два стекла (дальнее и ближнее). Какой порядок и настройки дают верную картинку?',
  options: [
    { text: 'Стена; затем дальнее стекло и ближнее — оба с тестом глубины, но без записи глубины', correct: true, explain: 'Непрозрачное пишет глубину первым; прозрачные идут от дальних к ближним и не вырезают друг друга.' },
    { text: 'Стёкла, потом стена: буфер глубины сам разберётся', explain: 'Смешивание берёт то, что уже есть в кадре. Под стеклом пусто, а стена потом отбрасывается по глубине.' },
    { text: 'В любом порядке, если включён тест глубины', explain: 'Тест глубины оставляет один ближайший фрагмент, а прозрачности нужны все слои по очереди.' },
    { text: 'Стена; затем ближнее стекло и дальнее, с записью глубины', explain: 'Ближнее запишет глубину, и дальнее не пройдёт тест — пропадёт.' },
  ],
});
