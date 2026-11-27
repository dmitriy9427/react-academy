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

// Обход покрытых пикселей (38/03: функции рёбер + правило верхнего левого ребра) с барицентрическими весами.
// Готовый код для задач и песочниц: ученик писал его в уроке 03.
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

// ---------- Песочницы ----------

export const weightsDemo = playground({
  id: 'rs-bary-weights-demo',
  title: 'Три веса: цвет вершин и полосы равного веса',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  code: RASTER + `
// Цвет каждого пикселя — смесь цветов вершин по весам. Тёмные полосы — шаги по одному весу (через 1/6):
// это прямые, ПАРАЛЛЕЛЬНЫЕ стороне напротив вершины. Вес меняется каждые 2,5 секунды: A, B, C.
// Зажми мышь — вершина A пойдёт за ней. Попробуй: убрать полосы, поменять цвета.
const W = width, H = height;
const frame = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
let a = [8, 4];
const b = [60, 10], c = [22, 34];
const colors = [[240, 80, 70], [70, 210, 110], [80, 130, 245]];

function frameLoop(now) {
  for (let i = 0; i < W * H; i++) frame.data.set([16, 19, 26, 255], i * 4);
  if (mouse.down) a = [mouse.x, mouse.y];
  const k = Math.floor(now / 2500) % 3; // по какому весу полосы
  forEachPixel(a, b, c, W, H, (x, y, l) => {
    const dim = Math.floor(l[k] * 6) % 2 ? 0.55 : 1;
    const i = (y * W + x) * 4;
    for (let ch = 0; ch < 3; ch++)
      frame.data[i + ch] = dim * (l[0] * colors[0][ch] + l[1] * colors[1][ch] + l[2] * colors[2][ch]);
  });
  // белая точка — вершина, чей вес показан полосами
  const v = [a, b, c][k];
  const px = Math.min(W - 1, Math.max(0, Math.floor(v[0]))), py = Math.min(H - 1, Math.max(0, Math.floor(v[1])));
  frame.data.set([255, 255, 255, 255], (py * W + px) * 4);
  ctx.putImageData(new ImageData(frame.data, W, H), 0, 0);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const checkerDemo = playground({
  id: 'rs-affine-checker-demo',
  title: 'Шахматный пол: слева аффинно, справа с поправкой на перспективу',
  env: 'game',
  size: [160, 90],
  pixelated: true,
  code: RASTER + `
// Один и тот же пол из двух треугольников. Слева uv смешиваются экранными весами, справа — с поправкой на w.
// Глубина дальнего края меняется сама; зажми мышь и веди по горизонтали, чтобы задать её вручную.
// Попробуй: SPLIT = 4 — разрезать пол на мелкие куски (приём старых приставок).
const SPLIT = 1;
const SQUARES = 8;
const W = width, H = height;
const frame = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };

// Точка пола: u — поперёк (0…1), v — вдаль (0…1). Расстояние до камеры w растёт от 1 до farW.
function floorVertex(u, v, farW, cx) {
  const w = 1 + (farW - 1) * v;
  return { x: cx + ((u - 0.5) * 72) / w, y: 2 + 84 / w, w, uv: [u, v] };
}

function triangle(a, b, c, correct) {
  forEachPixel([a.x, a.y], [b.x, b.y], [c.x, c.y], W, H, (x, y, l) => {
    const vs = [a, b, c];
    let u = 0, v = 0, invW = 0;
    for (let i = 0; i < 3; i++) {
      const q = correct ? l[i] / vs[i].w : l[i];
      u += q * vs[i].uv[0];
      v += q * vs[i].uv[1];
      invW += q;
    }
    u /= invW; // аффинно: invW = 1, деление ничего не меняет
    v /= invW;
    const dark = (Math.floor(u * SQUARES) + Math.floor(v * SQUARES)) % 2;
    frame.data.set(dark ? [60, 66, 84, 255] : [226, 200, 120, 255], (y * W + x) * 4);
  });
}

function floor(farW, cx, correct) {
  for (let i = 0; i < SPLIT; i++)
    for (let j = 0; j < SPLIT; j++) {
      const q = (du, dv) => floorVertex((i + du) / SPLIT, (j + dv) / SPLIT, farW, cx);
      triangle(q(0, 1), q(1, 1), q(1, 0), correct);
      triangle(q(0, 1), q(1, 0), q(0, 0), correct);
    }
}

let farW = 3, shown = 0;
function frameLoop(now) {
  for (let i = 0; i < W * H; i++) frame.data.set([16, 19, 26, 255], i * 4);
  farW = mouse.down ? 1.2 + (mouse.x / W) * 6.8 : 3.5 - 2.3 * Math.cos(now / 1800);
  floor(farW, 40, false);
  floor(farW, 120, true);
  for (let y = 0; y < H; y++) frame.data.set([200, 80, 80, 255], (y * W + 80) * 4);
  ctx.putImageData(new ImageData(frame.data, W, H), 0, 0);
  if (now - shown > 2000) { shown = now; console.log('дальний край в', farW.toFixed(1), 'раза дальше ближнего'); }
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const gpuAffineDemo = playground({
  id: 'rs-gpu-affine-demo',
  title: 'WebGL: перспективная поправка по умолчанию и как от неё отказаться',
  env: 'webgl',
  size: [160, 90],
  pixelated: true,
  errors: true, // последний шейдер намеренно не компилируется
  code: `
// Слева — аффинная интерполяция (обходной приём), справа — обычный varying: видеокарта сама делает поправку.
// Попробуй: поставить farW = 1 — половины станут одинаковыми.
const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
const farW = 3;

const compile = (type, src) => {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
};
const vs = compile(gl.VERTEX_SHADER, \`#version 300 es
in vec2 aUv;
uniform float uFarW;
out vec2 vUv;       // обычный varying: с поправкой на перспективу
out vec2 vUvTimesW; // приём: заранее умножаем на w …
out float vW;       // … и передаём само w
void main() {
  float w = mix(1.0, uFarW, aUv.y);
  vec2 ndc = vec2((aUv.x - 0.5) * 1.8 / w, 0.95 - 1.87 / w);
  gl_Position = vec4(ndc * w, 0.0, w); // видеокарта поделит на w и получит ndc
  vUv = aUv;
  vUvTimesW = aUv * w;
  vW = w;
}\`);
const fs = compile(gl.FRAGMENT_SHADER, \`#version 300 es
precision highp float;
in vec2 vUv;
in vec2 vUvTimesW;
in float vW;
uniform bool uAffine;
out vec4 o;
void main() {
  vec2 uv = uAffine ? vUvTimesW / vW : vUv; // деление «отменяет» поправку
  float dark = mod(floor(uv.x * 8.0) + floor(uv.y * 8.0), 2.0);
  o = vec4(mix(vec3(0.89, 0.78, 0.47), vec3(0.24, 0.26, 0.33), dark), 1.0);
}\`);
const prog = gl.createProgram();
gl.attachShader(prog, vs);
gl.attachShader(prog, fs);
gl.linkProgram(prog);
gl.useProgram(prog);

gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
const loc = gl.getAttribLocation(prog, 'aUv');
gl.enableVertexAttribArray(loc);
gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
gl.uniform1f(gl.getUniformLocation(prog, 'uFarW'), farW);

const W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
gl.clearColor(0.06, 0.07, 0.1, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
for (const [i, affine] of [[0, 1], [1, 0]]) {
  gl.viewport((i * W) / 2, 0, W / 2, H);
  gl.uniform1i(gl.getUniformLocation(prog, 'uAffine'), affine);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
}

// В GLSL ES нет квалификатора noperspective — слово только зарезервировано
const probe = compile(gl.FRAGMENT_SHADER, \`#version 300 es
precision highp float;
noperspective in vec2 vUv;
out vec4 o;
void main() { o = vec4(vUv, 0.0, 1.0); }\`);
console.log('noperspective компилируется:', gl.getShaderParameter(probe, gl.COMPILE_STATUS));
console.log(gl.getShaderInfoLog(probe).trim());
`,
});

// ---------- Задачи ----------

export const barycentric = exercise({
  id: 'rs-barycentric',
  title: 'Барицентрические координаты точки',
  level: 'M',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// barycentric(a, b, c, p) → [la, lb, lc] или null
//   a, b, c, p — точки [x, y]. la — вес вершины a: «площадь треугольника p, b, c», делённая на площадь a, b, c
//   (обе — удвоенные знаковые, то есть функции рёбер). lb — по ребру c → a, lc — по ребру a → b.
//   Точка снаружи — какие-то веса отрицательны (это не ошибка). Вырожденный треугольник (площадь 0) → null.
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function barycentric(a, b, c, p) {
  return [0, 0, 0];
}
`,
  solution: `
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

function barycentric(a, b, c, p) {
  const area = edge(a, b, c);
  if (area === 0) return null;
  return [edge(b, c, p) / area, edge(c, a, p) / area, edge(a, b, p) / area];
}
`,
  demo: SHOW + `
{
  // Каждый пиксель: красный канал — вес a, зелёный — вес b, синий — вес c. Снаружи треугольника — тускло.
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const a = [10, 4], b = [58, 14], c = [20, 33];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const l = barycentric(a, b, c, [x + 0.5, y + 0.5]);
      if (!l) continue;
      const k = l.every((v) => v >= 0) ? 255 : 60;
      frame.data.set([k * l[0], k * l[1], k * l[2], 255], (y * W + x) * 4);
    }
  showFrame(frame);
}
`,
  tests: `
const near = (got, want) => {
  expect(Array.isArray(got) && got.length === 3).toBe(true);
  got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 9));
};
const A = [1, 1], B = [7, 1], C = [1, 5];
it('в вершине вес этой вершины 1, остальных 0', () => {
  near(barycentric(A, B, C, A), [1, 0, 0]);
  near(barycentric(A, B, C, B), [0, 1, 0]);
  near(barycentric(A, B, C, C), [0, 0, 1]);
});
it('центр пикселя (2; 2) из урока: 9/24, 6/24, 9/24', () => {
  near(barycentric(A, B, C, [2.5, 2.5]), [9 / 24, 6 / 24, 9 / 24]);
});
it('обход вершин не меняет вес вершины', () => {
  near(barycentric(A, C, B, [2.5, 2.5]), [9 / 24, 9 / 24, 6 / 24]);
});
it('снаружи — отрицательный вес, сумма всё равно 1', () => {
  near(barycentric(A, B, C, [5.5, 2.5]), [-3 / 24, 18 / 24, 9 / 24]);
});
it('веса восстанавливают точку: la·a + lb·b + lc·c = p', () => {
  const a = [3, 2], b = [20, 5], c = [8, 17];
  for (const p of [[9, 9], [0, 0], [30, 4], [11.5, 3.25]]) {
    const l = barycentric(a, b, c, p);
    expect(l[0] * a[0] + l[1] * b[0] + l[2] * c[0]).toBeCloseTo(p[0], 9);
    expect(l[0] * a[1] + l[1] * b[1] + l[2] * c[1]).toBeCloseTo(p[1], 9);
  }
});
it('вырожденный треугольник — null', () => {
  expect(barycentric([0, 0], [2, 2], [5, 5], [1, 0])).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: 'Площадь целого', text: '`edge(a, b, c)` — удвоенная знаковая площадь треугольника. На неё будем делить. Ноль означает, что вершины на одной прямой и весов нет.', code: `const area = edge(a, b, c);\nif (area === 0) return null;` },
      { title: 'Три доли', text: 'Вес вершины `a` — площадь треугольника, который точка образует с ПРОТИВОПОЛОЖНЫМ ребром `b → c`. Чем ближе p к a, тем этот треугольник больше. Так же для `b` (ребро c → a) и `c` (ребро a → b).', code: `return [edge(b, c, p) / area, edge(c, a, p) / area, edge(a, b, p) / area];` },
      { title: 'Почему знак не мешает', text: 'У треугольника против часовой и площадь, и все три функции рёбер меняют знак — частное остаётся тем же. Переставлять вершины, как при проверке покрытия, не нужно.' },
    ],
    mistakes: [
      'Взять для веса `a` ребро, выходящее из `a` (`edge(a, b, p)`): это вес вершины `c`. Цвета «поедут» по кругу.',
      'Брать `Math.abs` от площадей: снаружи треугольника пропадут отрицательные веса, сумма перестанет быть 1, и по весам нельзя будет понять, внутри ли точка.',
    ],
  },
  hints: ['Вес вершины считают по ребру напротив неё.', '`edge(b, c, p) / edge(a, b, c)` — вес a; остальные два — по кругу.'],
});

export const interpolateColor = exercise({
  id: 'rs-interpolate-color',
  title: 'Цвет по весам: градиент в треугольнике',
  level: 'M',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: RASTER + `
// interpolateColor(colors, l) → [r, g, b, 255]
//   colors — три цвета вершин [[r, g, b], [r, g, b], [r, g, b]], l — веса [la, lb, lc].
//   Каждый канал — смесь по весам, округлённая Math.round.
function interpolateColor(colors, l) {
  return [0, 0, 0, 255];
}

// fillGradient(frame, v0, v1, v2) → frame
//   Вершина: { x, y, color: [r, g, b] }. Закрасить покрытые пиксели смесью цветов вершин (аффинно).
//   Пиксели обходит готовая forEachPixel (выше).
function fillGradient(frame, v0, v1, v2) {
  return frame;
}
`,
  solution: RASTER + `
function interpolateColor(colors, l) {
  const out = [0, 0, 0, 255];
  for (let ch = 0; ch < 3; ch++)
    out[ch] = Math.round(l[0] * colors[0][ch] + l[1] * colors[1][ch] + l[2] * colors[2][ch]);
  return out;
}

function fillGradient(frame, v0, v1, v2) {
  const colors = [v0.color, v1.color, v2.color];
  forEachPixel([v0.x, v0.y], [v1.x, v1.y], [v2.x, v2.y], frame.width, frame.height, (x, y, l) => {
    frame.data.set(interpolateColor(colors, l), (y * frame.width + x) * 4);
  });
  return frame;
}
`,
  demo: SHOW + `
{
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const red = [240, 80, 70], green = [70, 210, 110], blue = [80, 130, 245], yellow = [240, 200, 80];
  const p = { x: 4, y: 4, color: red }, q = { x: 38, y: 2, color: green };
  const r = { x: 14, y: 33, color: blue }, s = { x: 60, y: 28, color: yellow };
  fillGradient(frame, p, q, r);
  fillGradient(frame, q, s, r); // соседний треугольник: на общем ребре цвета совпадают — шва нет
  showFrame(frame);
}
`,
  tests: `
const RGB = [[255, 0, 0], [0, 255, 0], [0, 0, 255]];
const blank = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const px = (f, x, y) => Array.from(f.data.slice((y * f.width + x) * 4, (y * f.width + x) * 4 + 4));
const close = (got, want) => got.forEach((v, i) => expect(Math.abs(v - want[i]) <= 1).toBe(true));
it('вес 1 — цвет этой вершины', () => {
  expect(interpolateColor(RGB, [0, 1, 0])).toEqual([0, 255, 0, 255]);
});
it('смесь из урока 01: (235, 80, 70), (70, 205, 100), (80, 130, 245) с весами 0,401 / 0,504 / 0,096', () => {
  expect(interpolateColor([[235, 80, 70], [70, 205, 100], [80, 130, 245]], [0.401, 0.504, 0.096])).toEqual([137, 148, 102, 255]);
});
it('каналы округляются Math.round', () => {
  expect(interpolateColor([[10, 0, 200], [11, 0, 200], [10, 1, 200]], [0.3, 0.6, 0.1])).toEqual([11, 0, 200, 255]);
});
it('пиксель (2; 2) треугольника из урока', () => {
  const f = fillGradient(blank(10, 8),
    { x: 1, y: 1, color: [240, 0, 0] }, { x: 7, y: 1, color: [0, 240, 0] }, { x: 1, y: 5, color: [0, 0, 240] });
  close(px(f, 2, 2), [90, 60, 90, 255]);
});
it('закрашены ровно покрытые пиксели', () => {
  const white = [255, 255, 255];
  const f = fillGradient(blank(10, 8), { x: 1, y: 1, color: white }, { x: 7, y: 1, color: white }, { x: 1, y: 5, color: white });
  let n = 0;
  for (let i = 3; i < f.data.length; i += 4) if (f.data[i]) n++;
  expect(n).toBe(12);
  expect(px(f, 1, 1)).toEqual([255, 255, 255, 255]);
  expect(px(f, 6, 1)).toEqual([0, 0, 0, 0]);
});
it('обход против часовой даёт ту же картинку', () => {
  const v = [{ x: 1, y: 1, color: [240, 0, 0] }, { x: 28, y: 6, color: [0, 240, 0] }, { x: 9, y: 18, color: [0, 0, 240] }];
  const f = fillGradient(blank(32, 20), v[0], v[1], v[2]);
  const g = fillGradient(blank(32, 20), v[0], v[2], v[1]);
  let worst = 0;
  for (let i = 0; i < f.data.length; i++) worst = Math.max(worst, Math.abs(f.data[i] - g.data[i]));
  expect(worst <= 1).toBe(true);
  close(px(f, 9, 8), px(g, 9, 8));
  expect(px(f, 9, 8)[3]).toBe(255);
});
`,
  walkthrough: {
    steps: [
      { title: 'Один канал', text: 'Смесь по весам — три умножения и два сложения: `la · c0 + lb · c1 + lc · c2`. Так отдельно для R, G и B; альфа здесь всегда 255.', code: `out[ch] = Math.round(l[0] * colors[0][ch] + l[1] * colors[1][ch] + l[2] * colors[2][ch]);` },
      { title: 'Порядок вершин', text: 'Массив цветов собираем в том же порядке, в каком отдаём вершины в `forEachPixel`: тогда `l[i]` относится к `colors[i]`.', code: `const colors = [v0.color, v1.color, v2.color];` },
      { title: 'Заливка', text: 'Индекс байта — `(y · width + x) · 4`, как во всём модуле. Это и есть «фрагментный шейдер»: получил веса, вернул цвет.', code: `forEachPixel(a, b, c, frame.width, frame.height, (x, y, l) => {\n  frame.data.set(interpolateColor(colors, l), (y * frame.width + x) * 4);\n});` },
    ],
    mistakes: [
      'Смешивать «цвет вершины × расстояние до неё»: расстояния не дают в сумме 1, на рёбрах цвета соседних треугольников не совпадут — видны швы.',
      'Забыть альфу: `data.set([r, g, b], i)` оставит четвёртый байт 0, и треугольник будет полностью прозрачным.',
    ],
  },
  hints: ['Внутри `interpolateColor` — цикл по трём каналам.', 'В `fillGradient` передай в `forEachPixel` точки `[v.x, v.y]` и в колбэке запиши четыре байта.'],
});

export const affineBug = exercise({
  id: 'rs-affine-bug',
  title: 'Пол, на котором ломаются клетки',
  level: 'M',
  kind: 'bug',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// interpolateUV(l, verts) → [u, v] — текстурные координаты пикселя.
//   l     — экранные веса [la, lb, lc];
//   verts — три вершины { uv: [u, v], w }, w — расстояние до камеры вдоль взгляда (больше нуля).
// Автор «добавил поправку на перспективу», а клетки на полу всё равно гнутся и ломаются на диагонали.
// Найди и исправь.
function interpolateUV(l, verts) {
  let u = 0, v = 0, w = 0;
  for (let i = 0; i < 3; i++) {
    u += (l[i] * verts[i].uv[0]) / verts[i].w;
    v += (l[i] * verts[i].uv[1]) / verts[i].w;
    w += l[i] * verts[i].w;
  }
  return [u * w, v * w];
}
`,
  solution: `
function interpolateUV(l, verts) {
  let u = 0, v = 0, invW = 0;
  for (let i = 0; i < 3; i++) {
    u += (l[i] * verts[i].uv[0]) / verts[i].w;
    v += (l[i] * verts[i].uv[1]) / verts[i].w;
    invW += l[i] / verts[i].w;
  }
  return [u / invW, v / invW];
}
`,
  demo: SHOW + RASTER + `
{
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const F = [
    { x: 22, y: 4, w: 3, uv: [0, 0] },  // дальний левый
    { x: 42, y: 4, w: 3, uv: [1, 0] },  // дальний правый
    { x: 62, y: 34, w: 1, uv: [1, 1] }, // ближний правый
    { x: 2, y: 34, w: 1, uv: [0, 1] },  // ближний левый
  ];
  for (const tri of [[F[0], F[1], F[2]], [F[0], F[2], F[3]]]) {
    const [a, b, c] = tri.map((t) => [t.x, t.y]);
    forEachPixel(a, b, c, W, H, (x, y, l) => {
      const [u, v] = interpolateUV(l, tri);
      const dark = (Math.floor(u * 6) + Math.floor(v * 6)) % 2;
      frame.data.set(dark ? [60, 66, 84, 255] : [226, 200, 120, 255], (y * W + x) * 4);
    });
  }
  showFrame(frame);
}
`,
  tests: `
const near = (got, want) => {
  expect(got[0]).toBeCloseTo(want[0], 9);
  expect(got[1]).toBeCloseTo(want[1], 9);
};
const V = (u, v, w) => ({ uv: [u, v], w });
it('середина отрезка на экране — четверть пути по поверхности', () => {
  near(interpolateUV([0.5, 0.5, 0], [V(0, 0, 1), V(1, 0, 3), V(0, 1, 1)]), [0.25, 0]);
});
it('пиксель из урока: u = 0,1, v = 0,45', () => {
  near(interpolateUV([0.375, 0.25, 0.375], [V(0, 0, 1), V(1, 0, 3), V(0, 1, 1)]), [0.1, 0.45]);
});
it('все w равны — обычная смесь по весам', () => {
  near(interpolateUV([0.2, 0.3, 0.5], [V(0, 0, 4), V(1, 0, 4), V(0, 1, 4)]), [0.3, 0.5]);
});
it('в вершине — ровно её uv', () => {
  near(interpolateUV([0, 0, 1], [V(0.1, 0.2, 1), V(0.7, 0.3, 5), V(0.4, 0.9, 2)]), [0.4, 0.9]);
});
it('совпадает с настоящей точкой треугольника в 3D', () => {
  const verts = [V(0, 0, 1), V(1, 0.25, 4), V(0.5, 1, 2.5)];
  for (const beta of [[0.2, 0.3, 0.5], [0.7, 0.2, 0.1], [0.1, 0.8, 0.1], [0.4, 0, 0.6]]) {
    // beta — доли точки на самой поверхности; её экранные веса пропорциональны beta · w
    const sum = beta.reduce((s, b, i) => s + b * verts[i].w, 0);
    const l = beta.map((b, i) => (b * verts[i].w) / sum);
    near(interpolateUV(l, verts), [0, 1].map((k) => beta.reduce((s, b, i) => s + b * verts[i].uv[k], 0)));
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Проверить числом', text: 'Две вершины, w = 1 и 3, середина на экране. Правильный ответ u = 0,25. Код даёт: `u / w` = 0,5 · 1/3 ≈ 0,1667, а «w» = 0,5 · 1 + 0,5 · 3 = 2, итого 0,333. Ближе, чем аффинные 0,5, но всё ещё неверно.' },
      { title: 'Что не так', text: 'По экрану линейно меняются `u / w` и `1 / w` — а само `w` НЕ линейно. Смесь `Σ l · w` даёт не то расстояние, что у точки под пикселем: должно быть 1,5, получается 2.' },
      { title: 'Исправление', text: 'Смешивать `1 / w` тем же способом, что и `u / w`, и делить одно на другое.', code: `invW += l[i] / verts[i].w;\n…\nreturn [u / invW, v / invW];` },
      { title: 'Почему клетки ломались на диагонали', text: 'Ошибка внутри каждого треугольника своя, и растёт она от рёбер к середине по-разному у двух половин. На общей диагонали значения совпадают, а направление линий — нет: получается излом.' },
    ],
    mistakes: [
      'Заменить на `l[0]·u0 + l[1]·u1 + …` без деления вовсе — это чистая аффинная интерполяция, клетки гнутся ещё сильнее.',
      'Делить на среднее арифметическое `(w0 + w1 + w2) / 3`: одно число на весь треугольник не может быть расстоянием до каждой его точки.',
    ],
  },
  hints: ['Какие величины меняются по экрану линейно: `w` или `1 / w`?', 'Накапливай `l[i] / verts[i].w` и в конце дели на эту сумму.'],
});

export const perspectiveCorrect = exercise({
  id: 'rs-perspective-correct',
  title: '🔧 Интерполятор атрибутов, как в видеокарте',
  level: 'S',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// createVaryings(verts, modes = {}) → interpolate(l) → { имя: [числа] }
//   verts — три вершины { w, attrs: { color: [r, g, b], uv: [u, v], … } }: имена и длины массивов — любые,
//           у всех трёх вершин одинаковые.
//   modes — как смешивать каждый атрибут:
//             'smooth' (по умолчанию) — с поправкой на перспективу: Σ l·a/w, делённое на Σ l/w;
//             'noperspective'         — экранными весами: Σ l·a;
//             'flat'                  — не смешивать: значение ПОСЛЕДНЕЙ вершины (verts[2]).
//   interpolate(l) вызывается на каждый пиксель с его экранными весами и возвращает НОВЫЙ объект
//   с новыми массивами. Вершины не менять.
// План:
//   1. Один раз, при создании: 1 / w каждой вершины и список имён атрибутов.
//      По желанию — заранее поделить smooth-атрибуты на w (в копиях!).
//   2. На пиксель: invW = Σ l[i] / w[i] — один раз на все атрибуты.
//   3. Для каждого имени и каждого номера числа k в массиве — смесь по правилу своего режима.
function createVaryings(verts, modes = {}) {
  return function interpolate(l) {
    return {};
  };
}
`,
  solution: `
function createVaryings(verts, modes = {}) {
  const invW = verts.map((v) => 1 / v.w);
  const names = Object.keys(verts[0].attrs);
  return function interpolate(l) {
    const q = l.map((li, i) => li * invW[i]);
    const sum = q[0] + q[1] + q[2];
    const out = {};
    for (const name of names) {
      const mode = modes[name] || 'smooth';
      const [a, b, c] = verts.map((v) => v.attrs[name]);
      if (mode === 'flat') out[name] = c.slice();
      else if (mode === 'noperspective') out[name] = a.map((_, k) => l[0] * a[k] + l[1] * b[k] + l[2] * c[k]);
      else out[name] = a.map((_, k) => (q[0] * a[k] + q[1] * b[k] + q[2] * c[k]) / sum);
    }
    return out;
  };
}
`,
  demo: SHOW + RASTER + `
{
  // Один пол дважды: сверху — smooth, снизу — noperspective. Цвет и клетки берутся из одного интерполятора.
  const W = width, H = height;
  const frame = darkFrame(W, H);
  const draw = (top, mode) => {
    const V = (x, y, w, u, v, color) => ({ x, y: top + y, w, attrs: { uv: [u, v], color } });
    const F = [
      V(22, 1, 3, 0, 0, [240, 90, 80]), V(42, 1, 3, 1, 0, [80, 210, 120]),
      V(62, 16, 1, 1, 1, [90, 140, 245]), V(2, 16, 1, 0, 1, [240, 200, 80]),
    ];
    for (const tri of [[F[0], F[1], F[2]], [F[0], F[2], F[3]]]) {
      const at = createVaryings(tri, { uv: mode, color: mode });
      const [a, b, c] = tri.map((t) => [t.x, t.y]);
      forEachPixel(a, b, c, W, H, (x, y, l) => {
        const { uv, color } = at(l);
        if (!uv || !color) return;
        const k = (Math.floor(uv[0] * 6) + Math.floor(uv[1] * 6)) % 2 ? 0.45 : 1;
        frame.data.set([color[0] * k, color[1] * k, color[2] * k, 255], (y * W + x) * 4);
      });
    }
  };
  draw(0, 'smooth');
  draw(18, 'noperspective');
  showFrame(frame);
}
`,
  tests: `
const near = (got, want) => {
  expect(Array.isArray(got) && got.length === want.length).toBe(true);
  want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 9));
};
const make = () => [
  { w: 1, attrs: { uv: [0, 0], color: [240, 0, 0], id: [7] } },
  { w: 3, attrs: { uv: [1, 0], color: [0, 240, 0], id: [8] } },
  { w: 1, attrs: { uv: [0, 1], color: [0, 0, 240], id: [9] } },
];
const L = [0.375, 0.25, 0.375];
it('smooth по умолчанию: uv пикселя из урока — (0,1; 0,45)', () => {
  near(createVaryings(make())(L).uv, [0.1, 0.45]);
});
it('все атрибуты смешиваются одной поправкой', () => {
  const r = createVaryings(make())(L);
  near(r.color, [0.45 * 240, 0.1 * 240, 0.45 * 240]);
  near(r.id, [0.45 * 7 + 0.1 * 8 + 0.45 * 9]);
});
it('noperspective — экранными весами', () => {
  const r = createVaryings(make(), { uv: 'noperspective' })(L);
  near(r.uv, [0.25, 0.375]);
  near(r.color, [108, 24, 108]);
});
it('flat — значение последней вершины в любом пикселе', () => {
  const at = createVaryings(make(), { id: 'flat' });
  expect(at(L).id).toEqual([9]);
  expect(at([1, 0, 0]).id).toEqual([9]);
  near(at(L).uv, [0.1, 0.45]);
});
it('любые имена и длины массивов', () => {
  const verts = [
    { w: 2, attrs: { weights: [1, 0, 0, 0], height: [10] } },
    { w: 2, attrs: { weights: [0, 1, 0, 0], height: [20] } },
    { w: 2, attrs: { weights: [0, 0, 1, 1], height: [40] } },
  ];
  const r = createVaryings(verts)([0.5, 0.25, 0.25]);
  near(r.weights, [0.5, 0.25, 0.25, 0.25]);
  near(r.height, [20]);
  expect(Object.keys(r).sort()).toEqual(['height', 'weights']);
});
it('вершины не меняются, результаты разных пикселей независимы', () => {
  const verts = make();
  const at = createVaryings(verts, { id: 'flat' });
  const first = at(L);
  const second = at([0, 1, 0]);
  near(first.uv, [0.1, 0.45]);
  near(second.uv, [1, 0]);
  first.id[0] = 100;
  first.uv[0] = 100;
  expect(verts).toEqual(make());
  expect(at(L).id).toEqual([9]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Подготовка треугольника', text: 'То, что не зависит от пикселя, считаем один раз: `1 / w` вершин и список имён. Видеокарта делает так же — на этапе настройки треугольника.', code: `const invW = verts.map((v) => 1 / v.w);\nconst names = Object.keys(verts[0].attrs);` },
      { title: 'Веса с поправкой', text: '`q[i] = l[i] / w[i]` и их сумма — общие для всех smooth-атрибутов. Делённые на сумму, `q` — те самые «веса с поправкой на w» из урока 01.', code: `const q = l.map((li, i) => li * invW[i]);\nconst sum = q[0] + q[1] + q[2];` },
      { title: 'Три режима', text: '`flat` — копия массива последней вершины; `noperspective` — смесь по `l`; `smooth` — смесь по `q`, делённая на `sum`. Массив строим новый (`map`, `slice`).', code: `if (mode === 'flat') out[name] = c.slice();` },
      { title: 'Где ещё сэкономить', text: 'Настоящий растеризатор заранее хранит `a / w`, а на пикселе двигает `a / w` и `1 / w` сложениями (они линейны по экрану, как функции рёбер) и один раз делит. И не создаёт объектов на каждый пиксель — этим займёмся в уроке 06.' },
    ],
    mistakes: [
      'Делить массивы атрибутов на w прямо в вершинах: общая вершина двух треугольников поделится дважды, а модель испортится после первого кадра.',
      'Вернуть для `flat` сам массив вершины без копии: код после интерполяции изменит число — и «поедет» вершина.',
      'Смешать все атрибуты, а потом делить и `noperspective`: делить нужно только то, что умножали на `1 / w`.',
    ],
  },
  hints: [
    'Начни только со `smooth`: сумма `q[i] * a[k]`, делённая на сумму `q`.',
    'Режим атрибута: `modes[name] || \'smooth\'`. Копия массива — `c.slice()`.',
  ],
});

// ---------- Квизы и предсказание ----------

export const midpointPredict = predict({
  id: 'rs-persp-midpoint-predict',
  level: 'M',
  code: `// отрезок: ближний конец u = 0, w = 1; дальний u = 1, w = 3
// s — доля пути по ЭКРАНУ
for (const s of [0.25, 0.5, 0.75]) {
  const uOverW = (1 - s) * (0 / 1) + s * (1 / 3);
  const invW = (1 - s) / 1 + s / 3;
  console.log(s, +(uOverW / invW).toFixed(2));
}`,
  expected: ['0.25 0.1', '0.5 0.25', '0.75 0.5'],
});

export const seamQuiz = quiz({
  id: 'rs-affine-seam-quiz',
  level: 'M',
  question: 'Пол из двух треугольников, uv смешиваются экранными весами (аффинно). Почему линии клеток ломаются именно на диагонали?',
  options: [
    { text: 'Каждый треугольник растягивает свой кусок текстуры равномерно по экрану и по-своему; на общем ребре значения совпадают, а наклон линий — нет', correct: true, explain: 'Аффинное отображение задаётся тремя вершинами. У двух треугольников разные тройки — разные отображения, и совпадают они только на общем ребре.' },
    { text: 'На диагонали пиксели рисуются дважды', explain: 'Это про правило ребра (урок 03). Излом клеток виден и при идеальном правиле.' },
    { text: 'У вершин на диагонали разные uv в двух треугольниках', explain: 'Здесь вершины общие и uv у них одни — поэтому на самой диагонали разрыва нет, есть только излом.' },
    { text: 'Текстуре не хватает разрешения', explain: 'Разрешение влияет на резкость краёв клеток, а не на то, прямые ли линии.' },
  ],
});

export const sameQuiz = quiz({
  id: 'rs-persp-same-quiz',
  level: 'M',
  question: 'Когда аффинная интерполяция даёт ровно тот же результат, что и перспективно-корректная?',
  options: [
    { text: 'У всех трёх вершин одинаковое w — треугольник параллелен плоскости экрана', correct: true, explain: '1/w выносится за скобки в числителе и знаменателе и сокращается.' },
    { text: 'Камера ортографическая', correct: true, explain: 'При ортографической проекции w = 1 у всех вершин.' },
    { text: 'Интерфейс из прямоугольников, координаты которых заданы сразу в пикселях (w = 1)', correct: true, explain: 'Тот же случай: w не меняется.' },
    { text: 'Треугольник маленький на экране, любой наклон', explain: 'Ошибка у маленького треугольника мала, но не ноль. «Незаметно» и «то же самое» — разное.' },
  ],
});

export const normalQuiz = quiz({
  id: 'rs-normal-interp-quiz',
  level: 'M',
  question: 'Нормали двух вершин — (0, 0, 1) и (1, 0, 0), обе длины 1. Что получит пиксель посередине (w равны), и что с этим делать перед освещением?',
  options: [
    { text: '(0,5; 0; 0,5), длина ≈ 0,71 — нормализовать во фрагментном шейдере', correct: true, explain: 'Смесь двух разных единичных векторов короче единицы. Без normalize освещение по Ламберту (37/01) было бы темнее на 29 %.' },
    { text: '(0,71; 0; 0,71) — видеокарта нормализует сама', explain: 'Видеокарта смешивает числа и ничего не знает о том, что это направление.' },
    { text: '(1, 0, 1) — векторы складываются', explain: 'Веса дают в сумме 1: это среднее, а не сумма.' },
    { text: '(0,5; 0; 0,5), это уже правильная нормаль', explain: 'Направление верное, а длина нет: dot(N, L) даст заниженную яркость.' },
  ],
});
