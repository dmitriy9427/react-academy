import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общий кусок для demo: свой кадр { width, height, data } → настоящий холст.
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

// Эталон для тестов: функции рёбер + правило верхнего левого ребра, ось y вниз, центры (x + 0,5; y + 0,5).
const REF = `
function refEdge(a, b, p) { return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); }
function refCover(w, h, a, b, c) {
  const out = new Uint8Array(w * h);
  if (refEdge(a, b, c) < 0) [b, c] = [c, b];
  if (refEdge(a, b, c) === 0) return out;
  const E = [[b, c], [c, a], [a, b]];
  const tl = E.map(([u, v]) => (v[1] === u[1] && v[0] > u[0]) || v[1] < u[1]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = [x + 0.5, y + 0.5];
      if (E.every(([u, v], k) => { const e = refEdge(u, v, p); return e > 0 || (e === 0 && tl[k]); })) out[y * w + x] = 1;
    }
  return out;
}
const blank = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
function refFrame(w, h, tris, color) {
  const f = blank(w, h);
  for (const [a, b, c] of tris) refCover(w, h, a, b, c).forEach((v, i) => { if (v) f.data.set(color, i * 4); });
  return f;
}
// случайные треугольники с вершинами на сетке полупикселей — рёбра часто проходят ровно через центры
function randTris(n, seed, w, h) {
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const out = [];
  for (let i = 0; i < n; i++) out.push([0, 1, 2].map(() => [Math.floor(r() * (2 * w + 1)) / 2, Math.floor(r() * (2 * h + 1)) / 2]));
  return out;
}
const QUAD = [[1.5, 1.5], [13.5, 1.5], [13.5, 7.5], [1.5, 7.5]];
const FAN = (() => {
  const c = [7.5, 7.5], ring = [[1.5, 7.5], [4.5, 1.5], [10.5, 1.5], [13.5, 7.5], [10.5, 13.5], [4.5, 13.5]];
  return ring.map((p, i) => [c, p, ring[(i + 1) % 6]]);
})();
`;

// ---------- Песочницы ----------

export const scanlineDemo = playground({
  id: 'rs-scanline-demo',
  title: 'Построчная заливка: треугольник режется по средней вершине',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  code: SHOW + `
// Построчный способ (scanline): вершины сортируются по y, треугольник режется горизонталью через среднюю
// вершину на два: верхний с плоским низом (жёлтый) и нижний с плоским верхом (синий). Для каждого ряда
// считаются два пересечения с рёбрами — xLeft и xRight — и красится отрезок между ними.
// Попробуй: остановить вращение (t = 0) и поменять вершины; закомментировать нижнюю половину.
const W = width, H = height;

function fillSpan(frame, y, xa, xb, color) {
  const xl = Math.min(xa, xb), xr = Math.max(xa, xb);
  // пиксель x закрашен, если его центр x + 0,5 в [xl, xr) — левый край свой, правый чужой
  for (let x = Math.ceil(xl - 0.5); x < Math.ceil(xr - 0.5); x++)
    if (x >= 0 && x < W && y >= 0 && y < H) frame.data.set(color, (y * W + x) * 4);
}

// x точки на ребре p → q на высоте y (линейная интерполяция)
const xAt = (p, q, y) => p[0] + ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]);

function scanline(frame, tri) {
  const [top, mid, bot] = [...tri].sort((p, q) => p[1] - q[1]);
  for (let y = 0; y < H; y++) {
    const cy = y + 0.5; // ряд берётся, если его центр в [top.y, bot.y)
    if (cy < top[1] || cy >= bot[1]) continue;
    const xLong = xAt(top, bot, cy); // длинное ребро — через весь треугольник
    if (cy < mid[1]) fillSpan(frame, y, xLong, xAt(top, mid, cy), [250, 204, 21, 255]); // верхняя часть
    else fillSpan(frame, y, xLong, xAt(mid, bot, cy), [96, 165, 250, 255]); // нижняя часть
  }
  return mid[1];
}

function frameLoop(now) {
  const t = now / 1500;
  const frame = darkFrame(W, H);
  const tri = [0, 1, 2].map((k) => {
    const a = t + (k * 2 * Math.PI) / 3 + (k === 1 ? 0.6 : 0);
    const r = k === 2 ? 15 : 17;
    return [32 + r * Math.cos(a) * 1.4, 18 + r * Math.sin(a)];
  });
  const midY = scanline(frame, tri);
  // линия разреза — через среднюю вершину
  const ry = Math.floor(midY);
  if (ry >= 0 && ry < H) for (let x = 0; x < W; x += 2) frame.data.set([200, 80, 80, 255], (ry * W + x) * 4);
  showFrame(frame);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const gpuCompareDemo = playground({
  id: 'rs-gpu-compare-demo',
  title: 'Сверка с видеокартой: какие пиксели на общем ребре берёт WebGL',
  env: 'webgl',
  size: [32, 18],
  pixelated: true,
  code: `
// Рисуем треугольники на ТВОЕЙ видеокарте и сравниваем покрытие с нашей моделью пиксель в пиксель.
// Каждый треугольник прибавляет 0,5 к цвету (смешивание ONE, ONE): один раз — серый, дважды — белый.
const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;

const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
const prog = gl.createProgram();
// вершины задаём в пикселях нашего кадра (y ВНИЗ) и сами переводим в NDC (y вверх)
gl.attachShader(prog, sh(gl.VERTEX_SHADER, \`#version 300 es
in vec2 p; uniform vec2 size;
void main() { gl_Position = vec4(p.x / size.x * 2.0 - 1.0, 1.0 - p.y / size.y * 2.0, 0.0, 1.0); }\`));
gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, \`#version 300 es
precision highp float; out vec4 o; void main() { o = vec4(0.5, 0.5, 0.5, 1.0); }\`));
gl.linkProgram(prog);
gl.useProgram(prog);
gl.uniform2f(gl.getUniformLocation(prog, 'size'), W, H);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.enableVertexAttribArray(0);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.enable(gl.BLEND);
gl.blendFunc(gl.ONE, gl.ONE);

// GPU: сколько раз покрыт каждый пиксель, в рядах НАШЕГО кадра (ряд 0 — верхний)
function gpuCount(tris) {
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  for (const t of tris) {
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(t.flat()), gl.STATIC_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); // ряды СНИЗУ вверх
  const out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = Math.round(px[((H - 1 - y) * W + x) * 4] / 128);
  return out;
}

// Наша модель: функции рёбер + правило верхнего левого ребра. flip — применять правило к рядам WebGL (y вверх)
const edge = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
function cpuCount(tris, flip) {
  const out = new Uint8Array(W * H);
  const T = (p) => (flip ? [p[0], H - p[1]] : p);
  for (const t of tris) {
    let [a, b, c] = t.map(T);
    if (edge(a, b, c) < 0) [b, c] = [c, b];
    if (edge(a, b, c) === 0) continue;
    const E = [[b, c], [c, a], [a, b]];
    const tl = E.map(([u, v]) => (v[1] === u[1] && v[0] > u[0]) || v[1] < u[1]);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const p = T([x + 0.5, y + 0.5]);
        if (E.every(([u, v], k) => { const e = edge(u, v, p); return e > 0 || (e === 0 && tl[k]); })) out[y * W + x]++;
      }
  }
  return out;
}
const diff = (a, b) => a.reduce((n, v, i) => n + (v !== b[i] ? 1 : 0), 0);

// 1) прямоугольник из двух треугольников и веер из шести вокруг центра пикселя
const quad = [[[1.5, 1.5], [13.5, 1.5], [13.5, 7.5]], [[1.5, 1.5], [13.5, 7.5], [1.5, 7.5]]];
const c = [22.5, 9.5], ring = [[16.5, 9.5], [19.5, 3.5], [25.5, 3.5], [28.5, 9.5], [25.5, 15.5], [19.5, 15.5]];
const scene = [...quad, ...ring.map((p, i) => [c, p, ring[(i + 1) % 6]])];
const gpu = gpuCount(scene);
console.log('пикселей:', gpu.filter((v) => v > 0).length, '· двойных на GPU:', gpu.filter((v) => v > 1).length);
console.log('расхождений с правилом в рядах сверху вниз:', diff(gpu, cpuCount(scene, false)));
console.log('расхождений с правилом в рядах WebGL (снизу вверх):', diff(gpu, cpuCount(scene, true)));

// 2) 300 случайных треугольников с вершинами на сетке полупикселей — по одному
let s = 42;
const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
let same = 0;
for (let i = 0; i < 300; i++) {
  const t = [0, 1, 2].map(() => [Math.floor(r() * (2 * W + 1)) / 2, Math.floor(r() * (2 * H + 1)) / 2]);
  if (diff(gpuCount([t]), cpuCount([t], true)) === 0) same++;
}
console.log('случайных треугольников совпало:', same, 'из 300');

gpuCount(scene); // на холсте остаётся сцена: серое — один раз, белое было бы двойным
const dbg = gl.getExtension('WEBGL_debug_renderer_info');
console.log('видеокарта:', dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
console.log('SUBPIXEL_BITS:', gl.getParameter(gl.SUBPIXEL_BITS));
`,
});

// ---------- Задачи ----------

export const edgeFunction = exercise({
  id: 'rs-edge-function',
  title: 'Функция ребра: с какой стороны точка',
  level: 'J',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// edge(a, b, p) — функция ребра: удвоенная знаковая площадь треугольника a, b, p.
//   a, b, p — точки [x, y] в пикселях кадра (ось y смотрит ВНИЗ).
//   Формула: (b.x − a.x) · (p.y − a.y) − (b.y − a.y) · (p.x − a.x)
//   > 0 — p справа от направления a → b (на экране с y вниз), < 0 — слева, 0 — на прямой ab.
function edge(a, b, p) {
  return 0;
}
`,
  solution: `
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}
`,
  demo: SHOW + `
{
  // Каждый пиксель окрашен знаком edge для ребра a → b: справа (> 0) — жёлтый, слева — синий, ≈ 0 — белый.
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const a = [8, 30], b = [56, 6];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const e = edge(a, b, [x + 0.5, y + 0.5]);
      const c = Math.abs(e) < 30 ? [240, 240, 240, 255] : e > 0 ? [180, 150, 40, 255] : [50, 90, 160, 255];
      frame.data.set(c, (y * W + x) * 4);
    }
  showFrame(frame);
}
`,
  tests: `
it('точка под горизонтальным ребром, идущим вправо, — справа по ходу: плюс', () => {
  expect(edge([0, 0], [4, 0], [1, 1])).toBe(4);
});
it('над тем же ребром — минус', () => {
  expect(edge([0, 0], [4, 0], [1, -1])).toBe(-4);
});
it('на прямой — ноль, даже за пределами отрезка', () => {
  expect(edge([1, 1], [3, 2], [7, 4])).toBe(0);
});
it('значение — удвоенная площадь треугольника', () => {
  // треугольник (0,0), (6,0), (0,4) — площадь 12
  expect(edge([0, 0], [6, 0], [0, 4])).toBe(24);
});
it('поменять a и b — сменить знак', () => {
  expect(edge([2, 5], [9, 1], [4, 4])).toBe(-edge([9, 1], [2, 5], [4, 4]));
  expect(edge([2, 5], [9, 1], [4, 4])).toBe(1); // 7 · (−1) − (−4) · 2
});
`,
  walkthrough: {
    steps: [
      { title: 'Два вектора', text: 'Направление ребра — `b − a`, направление на точку — `p − a`. Их «векторное произведение» на плоскости (одно число) и есть функция ребра.', code: `const dx = b[0] - a[0], dy = b[1] - a[1];` },
      { title: 'Формула', text: 'Произведение «крест-накрест»: `dx · (p.y − a.y) − dy · (p.x − a.x)`. Его модуль — площадь параллелограмма на двух векторах, то есть удвоенная площадь треугольника a, b, p.', code: `return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);` },
      { title: 'Знак при y вниз', text: 'Ребро (0, 0) → (4, 0) идёт вправо, точка (1, 1) — ниже на экране, то есть справа по ходу движения: значение +4. В математике с осью y вверх та же формула даёт «+» для точки слева — направление оси y меняет смысл знака, но не формулу.' },
    ],
    mistakes: [
      'Перепутать порядок множителей: `dy · (p.x − a.x) − dx · (p.y − a.y)` — получится то же число с обратным знаком, и дальше все треугольники станут «вывернутыми».',
      'Делить на длину ребра: для проверки «внутри / снаружи» нужен только знак, а деление — лишняя дорогая операция (и ноль у вырожденного ребра).',
    ],
  },
  hints: ['Векторы `b − a` и `p − a`, их произведение «крест-накрест».', '`(b.x − a.x)·(p.y − a.y) − (b.y − a.y)·(p.x − a.x)`.'],
});

export const boundingBox = exercise({
  id: 'rs-bounding-box',
  title: 'Ограничивающий прямоугольник с обрезкой по кадру',
  level: 'J',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// boundingBox(a, b, c, width, height) → [minX, minY, maxX, maxY] или null
//   Пиксели-кандидаты: только их центры могут оказаться внутри треугольника.
//   minX = floor(наименьший x вершин), maxX = floor(наибольший x) — включительно; так же по y.
//   Обрезать по кадру: от 0 до width − 1 и от 0 до height − 1.
//   Если после обрезки прямоугольник пуст (треугольник целиком за краем) — вернуть null.
function boundingBox(a, b, c, width, height) {
  return [0, 0, width - 1, height - 1];
}
`,
  solution: `
function boundingBox(a, b, c, width, height) {
  const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const maxX = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], c[0])));
  const maxY = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], c[1])));
  if (minX > maxX || minY > maxY) return null;
  return [minX, minY, maxX, maxY];
}
`,
  demo: SHOW + `
{
  // Прямоугольник-кандидат (серый) и треугольник внутри него (жёлтый) — проверка идёт только по серому.
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const a = [10.3, 4.2], b = [52.7, 12.5], c = [24.1, 31.6];
  const box = boundingBox(a, b, c, W, H);
  const e = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  if (box) {
    const [x0, y0, x1, y1] = box;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const p = [x + 0.5, y + 0.5];
        const s = Math.sign(e(a, b, c));
        const inside = s * e(b, c, p) >= 0 && s * e(c, a, p) >= 0 && s * e(a, b, p) >= 0;
        frame.data.set(inside ? [250, 204, 21, 255] : [70, 76, 90, 255], (y * W + x) * 4);
      }
  }
  showFrame(frame);
}
`,
  tests: `
it('дробные вершины: границы — floor', () => {
  expect(boundingBox([1.5, 2.2], [9.9, 3], [4, 7.5], 64, 36)).toEqual([1, 2, 9, 7]);
});
it('порядок вершин не важен', () => {
  expect(boundingBox([4, 7.5], [9.9, 3], [1.5, 2.2], 64, 36)).toEqual([1, 2, 9, 7]);
});
it('обрезка по краям кадра', () => {
  expect(boundingBox([-5, -3], [70, 10], [20, 50], 64, 36)).toEqual([0, 0, 63, 35]);
});
it('треугольник целиком слева или снизу за краем — null', () => {
  expect(boundingBox([-9, 1], [-2, 5], [-4, 9], 64, 36)).toBe(null);
  expect(boundingBox([3, 40], [9, 37], [5, 50], 64, 36)).toBe(null);
});
it('правый край ровно на width: последний столбец width − 1', () => {
  expect(boundingBox([60, 1], [64, 1], [62, 3], 64, 36)).toEqual([60, 1, 63, 3]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Проверять все пиксели кадра на каждый треугольник — 64 × 36 = 2304 проверки даже для крошечного. Центр пикселя может быть внутри, только если пиксель внутри прямоугольника вокруг вершин.' },
      { title: 'Границы', text: 'Наименьший и наибольший x вершин → `floor` даёт номера столбцов. Пиксель x = floor(maxX) ещё может иметь центр внутри, x + 1 — уже нет.', code: `const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));` },
      { title: 'Обрезка и пустой случай', text: 'После обрезки по `0…width − 1` прямоугольник треугольника за краем «выворачивается»: minX > maxX. Это и есть признак «рисовать нечего» — вернуть null, а не цикл без итераций.', code: `if (minX > maxX || minY > maxY) return null;` },
    ],
    mistakes: [
      'Обрезать по `width`, а не по `width − 1`: столбец `width` за кадром, `setPixel` запишет в начало следующего ряда.',
      'Использовать `Math.round`: для вершины x = 2,7 потеряется столбец 2, хотя центр 2,5 может быть внутри.',
    ],
  },
  hints: ['`Math.min(a[0], b[0], c[0])` и `Math.floor`.', 'Сначала `Math.max(0, …)` и `Math.min(width − 1, …)`, потом проверка `min > max`.'],
});

export const fillTriangle = exercise({
  id: 'rs-fill-triangle',
  title: 'Заливка треугольника по правилу верхнего левого ребра',
  level: 'M',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// fillTriangle(frame, a, b, c, color) → frame
//   Закрасить color все пиксели, чей центр (x + 0,5; y + 0,5) внутри треугольника a, b, c.
//   Центр ровно на ребре (функция ребра = 0) — брать, только если ребро ВЕРХНЕЕ или ЛЕВОЕ.
//   Обход вершин — любой. Вырожденный треугольник (площадь 0) не рисует ничего.
// План:
//   1. area = edge(a, b, c). 0 — выйти. < 0 — поменять b и c местами: теперь «внутри» = все три edge > 0.
//   2. Для каждого ребра u → v из [b→c, c→a, a→b] заранее посчитать isTopLeft(u, v).
//   3. Цикл по прямоугольнику-кандидату; пиксель внутри, если для каждого ребра w > 0 или (w === 0 и ребро своё).
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function boundingBox(a, b, c, width, height) {
  const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const maxX = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], c[0])));
  const maxY = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], c[1])));
  return minX > maxX || minY > maxY ? null : [minX, minY, maxX, maxY];
}

// Ребро u → v треугольника с площадью > 0 (ось y вниз):
//   верхнее — горизонтальное, идёт вправо; левое — идёт вверх (y убывает).
function isTopLeft(u, v) {
  return false;
}

function fillTriangle(frame, a, b, c, color) {
  return frame;
}
`,
  solution: `
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function boundingBox(a, b, c, width, height) {
  const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const maxX = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], c[0])));
  const maxY = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], c[1])));
  return minX > maxX || minY > maxY ? null : [minX, minY, maxX, maxY];
}

function isTopLeft(u, v) {
  const dx = v[0] - u[0], dy = v[1] - u[1];
  return (dy === 0 && dx > 0) || dy < 0;
}

function fillTriangle(frame, a, b, c, color) {
  const area = edge(a, b, c);
  if (area === 0) return frame;
  if (area < 0) [b, c] = [c, b];
  const box = boundingBox(a, b, c, frame.width, frame.height);
  if (!box) return frame;
  const E = [[b, c], [c, a], [a, b]];
  const own = E.map(([u, v]) => isTopLeft(u, v));
  const [x0, y0, x1, y1] = box;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const p = [x + 0.5, y + 0.5];
      let inside = true;
      for (let k = 0; k < 3; k++) {
        const w = edge(E[k][0], E[k][1], p);
        if (w < 0 || (w === 0 && !own[k])) { inside = false; break; }
      }
      if (inside) frame.data.set(color, (y * frame.width + x) * 4);
    }
  }
  return frame;
}
`,
  demo: SHOW + `
{
  // Прямоугольник из двух треугольников с общей диагональю и веер вокруг одной точки:
  // при верном правиле стыков не видно — ни просветов, ни ярких точек.
  const W = width, H = height;
  const frame = darkFrame(W, H);
  fillTriangle(frame, [3, 3], [29, 3], [29, 17], [96, 165, 250, 255]);
  fillTriangle(frame, [3, 3], [29, 17], [3, 17], [129, 140, 248, 255]);
  const c = [46.5, 18.5], R = 14;
  for (let k = 0; k < 8; k++) {
    const a0 = (k / 8) * Math.PI * 2, a1 = ((k + 1) / 8) * Math.PI * 2;
    const g = 120 + 15 * k;
    fillTriangle(frame, c, [c[0] + R * Math.cos(a0), c[1] + R * Math.sin(a0)], [c[0] + R * Math.cos(a1), c[1] + R * Math.sin(a1)], [g, 200 - 8 * k, 90, 255]);
  }
  showFrame(frame);
}
`,
  tests: REF + `
const C = [255, 255, 255, 255];
it('isTopLeft: верхнее идёт вправо, левое — вверх, остальные — нет', () => {
  expect(isTopLeft([0, 0], [4, 0])).toBe(true);
  expect(isTopLeft([4, 4], [0, 4])).toBe(false);
  expect(isTopLeft([0, 4], [0, 0])).toBe(true);
  expect(isTopLeft([4, 0], [4, 4])).toBe(false);
  expect(isTopLeft([4, 4], [0, 0])).toBe(true);
});
it('прямоугольный треугольник: центры на верхнем и левом рёбрах внутри, на наклонном — снаружи', () => {
  const tri = [[1.5, 1.5], [7.5, 1.5], [1.5, 7.5]];
  expect(diffImage(fillTriangle(blank(10, 10), ...tri, C), refFrame(10, 10, [tri], C))).toEqual({ count: 0, first: null });
});
it('обход вершин не важен', () => {
  const tri = [[1.5, 1.5], [1.5, 7.5], [7.5, 1.5]];
  expect(diffImage(fillTriangle(blank(10, 10), ...tri, C), refFrame(10, 10, [tri], C))).toEqual({ count: 0, first: null });
});
it('прямоугольник 12 × 6 из двух треугольников: каждый пиксель ровно одним треугольником', () => {
  const [A, B, Cc, D] = QUAD;
  const f1 = fillTriangle(blank(16, 10), A, B, Cc, C);
  const f2 = fillTriangle(blank(16, 10), A, Cc, D, C);
  let both = 0, union = 0;
  for (let i = 0; i < 160; i++) { const p = f1.data[i * 4 + 3] > 0, q = f2.data[i * 4 + 3] > 0; if (p && q) both++; if (p || q) union++; }
  expect({ both, union }).toEqual({ both: 0, union: 72 });
});
it('веер из шести треугольников вокруг центра пикселя: 108 пикселей без наложений', () => {
  const sum = new Uint8Array(256);
  for (const t of FAN) fillTriangle(blank(16, 16), ...t, C).data.forEach((v, i) => { if (i % 4 === 3 && v) sum[(i - 3) / 4]++; });
  expect([Math.max(...sum), sum.reduce((s, v) => s + v, 0)]).toEqual([1, 108]);
});
it('300 случайных треугольников совпадают с эталоном пиксель в пиксель', () => {
  for (const tri of randTris(300, 7, 16, 12)) {
    const got = diffImage(fillTriangle(blank(16, 12), ...tri, C), refFrame(16, 12, [tri], C));
    expect({ tri, got }).toEqual({ tri, got: { count: 0, first: null } });
  }
});
it('вырожденный и вылезающий за край треугольники не ломают кадр', () => {
  expect(diffImage(fillTriangle(blank(8, 8), [1, 1], [3, 3], [6, 6], C), blank(8, 8)).count).toBe(0);
  const tri = [[-4, -2], [12, 3], [2, 11]];
  expect(diffImage(fillTriangle(blank(8, 8), ...tri, C), refFrame(8, 8, [tri], C))).toEqual({ count: 0, first: null });
});
`,
  walkthrough: {
    steps: [
      { title: 'Привести обход', text: 'Знак площади говорит, в какую сторону обходятся вершины. Если он отрицательный, меняем b и c — теперь у всех трёх рёбер «внутри» означает одно: функция ребра > 0.', code: `const area = edge(a, b, c);\nif (area === 0) return frame;\nif (area < 0) [b, c] = [c, b];` },
      { title: 'Свои рёбра — один раз', text: 'Верхнее или левое — свойство ребра, а не пикселя: считаем три флага до цикла. При y вниз и площади > 0 верхнее ребро идёт вправо (dy = 0, dx > 0), левое — вверх (dy < 0).', code: `const E = [[b, c], [c, a], [a, b]];\nconst own = E.map(([u, v]) => isTopLeft(u, v));` },
      { title: 'Проверка центра', text: 'Для каждого пикселя прямоугольника три функции рёбер в центре. Снаружи, если хоть одна < 0 или = 0 на чужом ребре.', code: `if (w < 0 || (w === 0 && !own[k])) { inside = false; break; }` },
      { title: 'Почему именно так', text: 'У общего ребра двух треугольников направления противоположные (A → C в одном, C → A в другом), значит одно из них «вверх», другое «вниз» — ровно один треугольник считает ребро своим. Горизонтальное общее ребро: у одного оно верхнее (идёт вправо), у другого нижнее.' },
    ],
    mistakes: [
      'Считать isTopLeft до перестановки b и c: у треугольника, заданного против часовой, флаги окажутся «нижними правыми» — на стыке с соседом появятся двойные пиксели (это баг следующей задачи).',
      'Сравнивать с нулём через `Math.abs(w) < 1e-6`: для вершин на сетке полупикселей числа точные, а допуск превращает «чуть снаружи» во «внутри» — снова двойные пиксели.',
    ],
  },
  hints: [
    'Сначала знак площади и перестановка, потом флаги рёбер, потом циклы.',
    'Верхнее: `dy === 0 && dx > 0`. Левое: `dy < 0`.',
  ],
});

export const sharedEdgeBug = exercise({
  id: 'rs-shared-edge-bug',
  title: 'Яркая диагональ на полупрозрачном квадрате',
  level: 'M',
  kind: 'bug',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// fillBlend(frame, a, b, c, color, alpha) — закрашивает треугольник полупрозрачно:
//   новый = старый · (1 − alpha) + color · alpha. Правило верхнего левого ребра уже есть.
// Квадрат из двух треугольников со стеклом alpha = 0,5 выглядит странно: по диагонали яркая
// цепочка пикселей, а у левого края — тёмные. Треугольники приходят в разном обходе
// (из модели так и бывает). Найди и исправь.
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}
function isTopLeft(u, v) {
  const dx = v[0] - u[0], dy = v[1] - u[1];
  return (dy === 0 && dx > 0) || dy < 0;
}

function fillBlend(frame, a, b, c, color, alpha) {
  const area = edge(a, b, c);
  if (area === 0) return frame;
  const s = area > 0 ? 1 : -1; // знак площади: умножаем на него, чтобы «внутри» было > 0
  const E = [[b, c], [c, a], [a, b]];
  const own = E.map(([u, v]) => isTopLeft(u, v));
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const p = [x + 0.5, y + 0.5];
      let inside = true;
      for (let k = 0; k < 3; k++) {
        const w = s * edge(E[k][0], E[k][1], p);
        if (w < 0 || (w === 0 && !own[k])) inside = false;
      }
      if (!inside) continue;
      const i = (y * frame.width + x) * 4;
      for (let ch = 0; ch < 3; ch++) frame.data[i + ch] = frame.data[i + ch] * (1 - alpha) + color[ch] * alpha;
      frame.data[i + 3] = 255;
    }
  }
  return frame;
}
`,
  solution: `
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}
function isTopLeft(u, v) {
  const dx = v[0] - u[0], dy = v[1] - u[1];
  return (dy === 0 && dx > 0) || dy < 0;
}

function fillBlend(frame, a, b, c, color, alpha) {
  const area = edge(a, b, c);
  if (area === 0) return frame;
  if (area < 0) [b, c] = [c, b]; // привести обход ДО флагов рёбер: направления рёбер тоже развернутся
  const E = [[b, c], [c, a], [a, b]];
  const own = E.map(([u, v]) => isTopLeft(u, v));
  for (let y = 0; y < frame.height; y++) {
    for (let x = 0; x < frame.width; x++) {
      const p = [x + 0.5, y + 0.5];
      let inside = true;
      for (let k = 0; k < 3; k++) {
        const w = edge(E[k][0], E[k][1], p);
        if (w < 0 || (w === 0 && !own[k])) inside = false;
      }
      if (!inside) continue;
      const i = (y * frame.width + x) * 4;
      for (let ch = 0; ch < 3; ch++) frame.data[i + ch] = frame.data[i + ch] * (1 - alpha) + color[ch] * alpha;
      frame.data[i + 3] = 255;
    }
  }
  return frame;
}
`,
  demo: SHOW + `
{
  const W = width, H = height;
  const frame = darkFrame(W, H);
  // квадрат из двух треугольников: первый по часовой (на экране), второй — против
  const A = [6.5, 4.5], B = [36.5, 4.5], C = [36.5, 31.5], D = [6.5, 31.5];
  fillBlend(frame, A, B, C, [250, 250, 250], 0.5);
  fillBlend(frame, A, D, C, [250, 250, 250], 0.5);
  // второй квадрат — оба треугольника по часовой: здесь шва нет и с ошибкой
  const E = [42.5, 4.5], F = [60.5, 4.5], G = [60.5, 31.5], K = [42.5, 31.5];
  fillBlend(frame, E, F, G, [250, 250, 250], 0.5);
  fillBlend(frame, E, G, K, [250, 250, 250], 0.5);
  showFrame(frame);
}
`,
  tests: REF + `
const W16 = [255, 255, 255];
const black = (w, h) => { const f = blank(w, h); for (let i = 3; i < f.data.length; i += 4) f.data[i] = 255; return f; };
const levels = (f) => {
  const m = {};
  for (let i = 0; i < f.data.length; i += 4) m[f.data[i]] = (m[f.data[i]] || 0) + 1;
  return m;
};
it('один треугольник: по часовой и против часовой — одни и те же пиксели', () => {
  const cw = fillBlend(black(10, 10), [1.5, 1.5], [7.5, 1.5], [1.5, 7.5], W16, 1);
  const ccw = fillBlend(black(10, 10), [1.5, 1.5], [1.5, 7.5], [7.5, 1.5], W16, 1);
  expect(diffImage(ccw, cw)).toEqual({ count: 0, first: null });
});
it('квадрат 12 × 6 со стеклом 0,5 из треугольников в разном обходе: все 72 пикселя одного тона', () => {
  const [A, B, C, D] = QUAD;
  const f = black(16, 10);
  fillBlend(f, A, B, C, W16, 0.5);
  fillBlend(f, A, D, C, W16, 0.5); // против часовой
  expect(levels(f)).toEqual({ 0: 160 - 72, 128: 72 });
});
it('покрытие совпадает с эталоном в обоих обходах', () => {
  for (const tri of randTris(100, 11, 12, 10)) {
    const t2 = [tri[0], tri[2], tri[1]];
    const ref = black(12, 10);
    refCover(12, 10, ...tri).forEach((v, i) => { if (v) ref.data.set([255, 255, 255, 255], i * 4); });
    expect({ tri, d: diffImage(fillBlend(black(12, 10), ...t2, W16, 1), ref) }).toEqual({ tri, d: { count: 0, first: null } });
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Где видно', text: 'Полупрозрачный пиксель, нарисованный дважды, светлее (0 → 128 → 191), пропущенный — тёмный. Непрозрачная заливка такие ошибки прячет: второй раз пишется тот же цвет. Поэтому швы ищут на стекле, дыме, частицах с аддитивным смешиванием.' },
      { title: 'Что не так', text: 'Знак площади учтён в `w` (умножение на `s`), но флаги `own` посчитаны по направлениям рёбер ДО разворота. У треугольника против часовой все рёбра идут «наоборот»: левое ребро в его записи идёт вниз — флаг false, правое идёт вверх — флаг true. Правило превратилось в «нижнее правое».' },
      { title: 'Почему шов', text: 'Общая диагональ в первом треугольнике — C → A (вверх, своя). Во втором (A, D, C) рёбра D → C, C → A, A → D: та же C → A, тоже «своя» — оба берут диагональ. А левый край A → D идёт вниз — не свой, хотя после разворота это D → A, левое ребро.' },
      { title: 'Исправление', text: 'Привести обход один раз, переставив вершины, — тогда и знаки, и направления рёбер согласованы, и множитель `s` больше не нужен.', code: `if (area < 0) [b, c] = [c, b];` },
    ],
    mistakes: [
      'Чинить, переставляя треугольники в вызове: в настоящей модели обход приходит из файла, а рендерер должен работать с любым.',
      'Заменить правило на `w > 0`: двойных не станет, но появятся дырки — тёмные точки на той же диагонали.',
    ],
  },
  hints: ['Сравни флаги `own` у одного треугольника, записанного по часовой и против.', 'Что меняется в направлении ребра, если поменять местами b и c?'],
});

export const isBackFace = exercise({
  id: 'rs-is-back-face',
  title: 'Задняя грань по знаку площади',
  level: 'M',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// isBackFace(a, b, c, frontFace = 'ccw') → true, если треугольник НЕ рисуется (отбраковывается).
//   a, b, c — вершины в пикселях кадра, ось y ВНИЗ (ряды сверху вниз).
//   frontFace: 'ccw' — лицевая грань та, чьи вершины на ЭКРАНЕ идут против часовой (как в WebGL по умолчанию),
//              'cw' — по часовой.
//   Вырожденный треугольник (площадь 0) — тоже отбраковать: рисовать нечего.
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function isBackFace(a, b, c, frontFace = 'ccw') {
  return false;
}
`,
  solution: `
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function isBackFace(a, b, c, frontFace = 'ccw') {
  const area = edge(a, b, c);
  if (area === 0) return true;
  // при оси y вниз площадь > 0 — это обход ПО часовой на экране
  const cw = area > 0;
  return frontFace === 'ccw' ? cw : !cw;
}
`,
  demo: SHOW + `
{
  // Кольцо из треугольников, повёрнутых вокруг вертикальной оси: у дальней половины кольца обход на экране
  // переворачивается — isBackFace их убирает (тусклые — то, что отбраковано).
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const t = 0.5;
  for (let k = 0; k < 12; k++) {
    const a = t + (k / 12) * Math.PI * 2, b = t + ((k + 1) / 12) * Math.PI * 2;
    const P = (ang, y) => [32 + 22 * Math.sin(ang), y + 4 * Math.cos(ang)];
    const v = [P(a, 10), P(b, 10), P(a, 26)];
    const back = isBackFace(...v);
    const e = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    let [A, B, C] = v;
    if (e(A, B, C) < 0) [B, C] = [C, B];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const p = [x + 0.5, y + 0.5];
        if (e(B, C, p) > 0 && e(C, A, p) > 0 && e(A, B, p) > 0)
          frame.data.set(back ? [45, 50, 62, 255] : [96 + 12 * k, 165, 250 - 10 * k, 255], (y * W + x) * 4);
      }
  }
  showFrame(frame);
}
`,
  tests: `
it('на экране против часовой (вниз по левому краю, потом вправо-вверх) — лицевая: не отбраковывать', () => {
  // (0,0) — левый верх, (0,4) — левый низ, (4,0) — правый верх
  expect(isBackFace([0, 0], [0, 4], [4, 0])).toBe(false);
});
it('тот же треугольник по часовой — задняя', () => {
  expect(isBackFace([0, 0], [4, 0], [0, 4])).toBe(true);
});
it('frontFace = cw меняет ответ', () => {
  expect(isBackFace([0, 0], [4, 0], [0, 4], 'cw')).toBe(false);
  expect(isBackFace([0, 0], [0, 4], [4, 0], 'cw')).toBe(true);
});
it('циклический сдвиг вершин не меняет обход', () => {
  expect(isBackFace([0, 4], [4, 0], [0, 0])).toBe(false);
  expect(isBackFace([4, 0], [0, 0], [0, 4])).toBe(false);
});
it('вырожденный — отбраковать при любом frontFace', () => {
  expect(isBackFace([1, 1], [2, 2], [3, 3])).toBe(true);
  expect(isBackFace([1, 1], [2, 2], [3, 3], 'cw')).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Обход = знак площади', text: 'Удвоенная знаковая площадь — та же функция ребра `edge(a, b, c)`. Её знак говорит, в какую сторону идут вершины, и не меняется при циклическом сдвиге a, b, c.' },
      { title: 'Ловушка оси y', text: 'В учебниках «площадь > 0 — против часовой» — это при оси y ВВЕРХ (так считает и спецификация OpenGL в оконных координатах). У нас ряды идут вниз, картинка отражена — и тот же знак означает «по часовой» на экране.', code: `const cw = area > 0; // y вниз` },
      { title: 'Ответ', text: 'При `ccw` лицевые — против часовой, значит отбрасываем `cw`; при `cw` — наоборот. Ноль — отбрасываем всегда.', code: `if (area === 0) return true;\nreturn frontFace === 'ccw' ? cw : !cw;` },
    ],
    mistakes: [
      'Перенести «площадь > 0 = против часовой» из учебника без поправки на направление y — модель выведет только задние грани, куб будет виден «изнутри».',
      'Проверять обход до проекции, по 3D-координатам: обход на экране зависит от того, с какой стороны смотрит камера, — для этого отбраковку и делают после деления на w.',
    ],
  },
  hints: ['Посчитай `edge(a, b, c)` для треугольника из первого теста и нарисуй его на бумаге с осью y вниз.', 'Площадь > 0 при y вниз — по часовой на экране.'],
});

export const incrementalEdges = exercise({
  id: 'rs-incremental-edges',
  title: '🔧 Функции рёбер прибавлением: без умножений в цикле',
  level: 'S',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// fillTriangleFast(frame, a, b, c, color) → frame — те же пиксели, что fillTriangle (правило верхнего левого),
// но в циклах по x и y — ТОЛЬКО сложения: edge вызывается не больше трёх раз на треугольник
// (тест подменяет edge и считает вызовы — не превращай её в const).
//
// Функция ребра линейна: edge(u, v, [x + 1, y]) = edge(u, v, [x, y]) + stepX,  stepX = −(v.y − u.y)
//                        edge(u, v, [x, y + 1]) = edge(u, v, [x, y]) + stepY,  stepY =  (v.x − u.x)
// План:
//   1. Обход и флаги рёбер — как в fillTriangle. Прямоугольник [x0, y0, x1, y1].
//   2. Для каждого ребра: row = edge(u, v, [x0 + 0,5; y0 + 0,5]) — значение в центре первого пикселя.
//   3. Ряд: w = row (копия трёх чисел); по x — проверка и w += stepX; после ряда row += stepY.
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}
function isTopLeft(u, v) {
  const dx = v[0] - u[0], dy = v[1] - u[1];
  return (dy === 0 && dx > 0) || dy < 0;
}
function boundingBox(a, b, c, width, height) {
  const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const maxX = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], c[0])));
  const maxY = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], c[1])));
  return minX > maxX || minY > maxY ? null : [minX, minY, maxX, maxY];
}

function fillTriangleFast(frame, a, b, c, color) {
  return frame;
}
`,
  solution: `
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}
function isTopLeft(u, v) {
  const dx = v[0] - u[0], dy = v[1] - u[1];
  return (dy === 0 && dx > 0) || dy < 0;
}
function boundingBox(a, b, c, width, height) {
  const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const maxX = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], c[0])));
  const maxY = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], c[1])));
  return minX > maxX || minY > maxY ? null : [minX, minY, maxX, maxY];
}

function fillTriangleFast(frame, a, b, c, color) {
  if (edge(a, b, c) === 0) return frame;
  if (edge(a, b, c) < 0) [b, c] = [c, b];
  const box = boundingBox(a, b, c, frame.width, frame.height);
  if (!box) return frame;
  const [x0, y0, x1, y1] = box;
  const E = [[b, c], [c, a], [a, b]];
  const p0 = [x0 + 0.5, y0 + 0.5];
  // три числа на ребро: значение в первом центре и два шага
  const row = E.map(([u, v]) => (v[0] - u[0]) * (p0[1] - u[1]) - (v[1] - u[1]) * (p0[0] - u[0]));
  const sx = E.map(([u, v]) => -(v[1] - u[1]));
  const sy = E.map(([u, v]) => v[0] - u[0]);
  const own = E.map(([u, v]) => isTopLeft(u, v));
  const ok = (w, k) => w > 0 || (w === 0 && own[k]);
  for (let y = y0; y <= y1; y++) {
    let w0 = row[0], w1 = row[1], w2 = row[2];
    let i = (y * frame.width + x0) * 4;
    for (let x = x0; x <= x1; x++) {
      if (ok(w0, 0) && ok(w1, 1) && ok(w2, 2)) frame.data.set(color, i);
      w0 += sx[0]; w1 += sx[1]; w2 += sx[2];
      i += 4;
    }
    row[0] += sy[0]; row[1] += sy[1]; row[2] += sy[2];
  }
  return frame;
}
`,
  demo: SHOW + `
{
  // 400 треугольников на кадр 64 × 36. Время — настоящее (Date.now): performance.now() здесь идёт по виртуальным часам.
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const t0 = Date.now();
  let runs = 0;
  do {
    let s = 3;
    const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let k = 0; k < 400; k++) {
      const c = [r() * W, r() * H];
      fillTriangleFast(frame, c, [c[0] + r() * 12 - 6, c[1] + r() * 12 - 6], [c[0] + r() * 12 - 6, c[1] + r() * 12 - 6],
        [80 + r() * 170, 80 + r() * 170, 120 + r() * 130, 255]);
    }
    runs++;
  } while (Date.now() - t0 < 100);
  console.log('400 треугольников:', ((Date.now() - t0) / runs).toFixed(2), 'мс');
  showFrame(frame);
}
`,
  tests: REF + `
const C = [255, 255, 255, 255];
it('совпадает с эталоном на 300 случайных треугольниках', () => {
  for (const tri of randTris(300, 5, 16, 12)) {
    const d = diffImage(fillTriangleFast(blank(16, 12), ...tri, C), refFrame(16, 12, [tri], C));
    expect({ tri, d }).toEqual({ tri, d: { count: 0, first: null } });
  }
});
it('стык двух треугольников и веер — без двойных и дырок', () => {
  const [A, B, Cc, D] = QUAD;
  const f = fillTriangleFast(fillTriangleFast(blank(16, 10), A, B, Cc, C), A, Cc, D, C);
  expect(diffImage(f, refFrame(16, 10, [[A, B, Cc], [A, Cc, D]], C))).toEqual({ count: 0, first: null });
  const g = blank(16, 16);
  for (const t of FAN) fillTriangleFast(g, ...t, C);
  expect(diffImage(g, refFrame(16, 16, FAN, C))).toEqual({ count: 0, first: null });
});
it('edge вызывается не больше трёх раз на треугольник — в цикле только сложения', () => {
  const real = edge;
  let calls = 0;
  edge = (...args) => (calls++, real(...args));
  try {
    fillTriangleFast(blank(32, 32), [1.5, 2], [30, 9.5], [8, 29], C);
  } finally {
    edge = real;
  }
  expect(calls).toBeLessThanOrEqual(3);
});
it('треугольник за краем кадра — без ошибок и без пикселей', () => {
  expect(diffImage(fillTriangleFast(blank(8, 8), [-9, 1], [-2, 5], [-4, 9], C), blank(8, 8)).count).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему можно прибавлять', text: 'В `edge(u, v, p)` координаты p входят линейно: `(v.x − u.x)·p.y − (v.y − u.y)·p.x + константа`. Шаг на пиксель вправо меняет p.x на 1 — значение меняется на `−(v.y − u.y)`, шаг вниз — на `v.x − u.x`. Оба шага постоянны для ребра.' },
      { title: 'Подготовка', text: 'Обход, прямоугольник, флаги — как раньше. Затем для каждого ребра — значение в центре левого верхнего пикселя прямоугольника (одно умножение на ребро, можно и без вызова edge) и два шага.', code: `const row = E.map(([u, v]) => (v[0] - u[0]) * (p0[1] - u[1]) - (v[1] - u[1]) * (p0[0] - u[0]));\nconst sx = E.map(([u, v]) => -(v[1] - u[1]));\nconst sy = E.map(([u, v]) => v[0] - u[0]);` },
      { title: 'Два цикла', text: 'В начале ряда копируем три значения из `row`, по x прибавляем `sx`, после ряда сдвигаем `row` на `sy`. Индекс байта тоже двигается прибавлением: `i += 4`.', code: `for (let y = y0; y <= y1; y++) {\n  let w0 = row[0], w1 = row[1], w2 = row[2];\n  for (let x = x0; x <= x1; x++) {\n    if (ok(w0, 0) && ok(w1, 1) && ok(w2, 2)) frame.data.set(color, i);\n    w0 += sx[0]; w1 += sx[1]; w2 += sx[2]; i += 4;\n  }\n  row[0] += sy[0]; row[1] += sy[1]; row[2] += sy[2];\n}` },
      { title: 'Точность', text: 'Сложения копят ошибку округления, если числа дробные «не по-двоичному» (0,1 нельзя записать точно). Видеокарта поэтому переводит вершины в целые числа с фиксированной точкой (подпиксельная сетка: `SUBPIXEL_BITS` — не меньше 4 бит, то есть шаг 1/16 пикселя) и прибавляет целые — ошибки нет вовсе. У нас вершины на сетке полупикселей: двоичные дроби складываются точно.' },
    ],
    mistakes: [
      'Сдвигать `row` внутри цикла по x или забыть копию в начале ряда: второй ряд начнётся со значения в правом конце первого.',
      'Пересчитывать индекс `(y * width + x) * 4` в цикле — ещё одно умножение на пиксель там, где хватает `i += 4`.',
    ],
  },
  hints: [
    'Начни с одного ребра: напечатай `edge` в двух соседних центрах и их разность.',
    'Шаг по x: `−(v.y − u.y)`, по y: `v.x − u.x`.',
    'Три переменные w0, w1, w2 для ряда и массив row для начала следующего ряда.',
  ],
});

// ---------- Квизы и предсказание ----------

export const sharedEdgeQuiz = quiz({
  id: 'rs-shared-edge-quiz',
  level: 'M',
  question: 'Два треугольника с общим ребром, центр пикселя лежит ровно на нём. Что делает правильный растеризатор?',
  options: [
    { text: 'Рисует пиксель ровно одним из двух треугольников', correct: true, explain: 'Это требование и OpenGL ES, и Direct3D: «ровно один». Иначе полупрозрачная сетка получит яркие швы (дважды) или просветы (ни разу).' },
    { text: 'Рисует обоими — второй всё равно перекроет первый', explain: 'Для непрозрачных — почти незаметно, но при смешивании (стекло, частицы) шов виден, а фрагментный шейдер считается лишний раз.' },
    { text: 'Не рисует ни одним — пиксель на границе ничей', explain: 'Тогда в сетке из треугольников видны дырки: фон просвечивает по всем рёбрам.' },
    { text: 'Рисует тем, у кого больше площадь', explain: 'Решение должно зависеть только от самого ребра, иначе у двух соседей нет способа договориться без обмена данными — а треугольники растеризуются независимо.' },
  ],
});

export const windingQuiz = quiz({
  id: 'rs-winding-quiz',
  level: 'M',
  question: 'Растеризатор рисует в кадр с рядами сверху вниз. После переноса формул из учебника с осью y вверх куб видно «изнутри»: рисуются дальние грани. Что случилось?',
  options: [
    { text: 'Ось y перевёрнута — тот же знак площади теперь означает противоположный обход на экране, и отбраковываются лицевые грани', correct: true, explain: 'Площадь > 0: против часовой при y вверх и по часовой при y вниз. Исправление — сменить знак в проверке (или frontFace), а не формулу площади.' },
    { text: 'Не хватает теста глубины', explain: 'С тестом глубины дальние грани всё равно будут видны, если ближние отброшены отбраковкой: закрывать их нечем.' },
    { text: 'Неправильное правило верхнего левого ребра', explain: 'Правило решает только судьбу пикселей ровно на ребре — оно не может убрать целую грань.' },
  ],
});

export const edgePredict = predict({
  id: 'rs-edge-predict',
  level: 'J',
  code: `const edge = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
const A = [1, 1], B = [7, 1], C = [1, 5];   // y вниз
console.log(edge(A, B, C));                 // площадь ×2
console.log(edge(B, C, [2.5, 2.5]), edge(C, A, [2.5, 2.5]), edge(A, B, [2.5, 2.5]));
console.log(edge(B, C, [4, 3]));            // центр на ребре BC?
console.log(edge(B, C, [3.5, 2.5]), edge(B, C, [4.5, 2.5])); // соседние центры`,
  expected: ['24', '9 6 9', '0', '5 1'],
});
