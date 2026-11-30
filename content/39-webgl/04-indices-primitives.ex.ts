import { exercise, playground, quiz } from '../../src/data/types';

// ───────────────────────── общие куски кода ─────────────────────────

/** compileShader + createProgram из урока 02 — здесь даются готовыми. */
const HELPERS = `
function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error((type === gl.VERTEX_SHADER ? 'VERTEX_SHADER' : 'FRAGMENT_SHADER') + ': ' + log.trim());
  }
  return shader;
}

function createProgram(gl, vsSource, fsSource) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  let fs;
  try {
    fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  } catch (e) {
    gl.deleteShader(vs);
    throw e;
  }
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error('LINK: ' + log.trim());
  }
  return program;
}
`;

/** Шейдеры «позиция → оранжевый» (0.2 → 51, 0.6 → 153). */
const SHADERS_POS = `
const vsSource = \`#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}\`;

const fsSource = \`#version 300 es
precision highp float;
out vec4 color;
void main() {
  color = vec4(1.0, 0.6, 0.2, 1.0);
}\`;
`;

/** Шейдеры «позиция + цвет вершины». */
const SHADERS_COLOR = `
const vsSource = \`#version 300 es
in vec2 aPosition;
in vec3 aColor;
out vec3 vColor;
void main() {
  vColor = aColor;
  gl_Position = vec4(aPosition, 0.0, 1.0);
  gl_PointSize = 6.0;          // размер точки в пикселях — только для режима POINTS
}\`;

const fsSource = \`#version 300 es
precision highp float;
in vec3 vColor;
out vec4 color;
void main() {
  color = vec4(vColor, 1.0);
}\`;
`;

/** Шейдеры инстансинга: позиция вершины + сдвиг и цвет экземпляра. */
const SHADERS_INSTANCED = `
const vsSource = \`#version 300 es
in vec2 aPosition;           // своя у каждой вершины квадрата
in vec2 aOffset;             // свой у каждого экземпляра (divisor 1)
in vec3 aColor;              // свой у каждого экземпляра (divisor 1)
out vec3 vColor;
void main() {
  vColor = aColor;
  gl_Position = vec4(aPosition + aOffset, 0.0, 1.0);
}\`;

const fsSource = \`#version 300 es
precision highp float;
in vec3 vColor;
out vec4 color;
void main() {
  color = vec4(vColor, 1.0);
}\`;
`;

const ORANGE = '[255, 153, 51, 255]';

// ───────────────────────── песочницы ─────────────────────────


// ───────────────────────── демо для превью задач-функций ─────────────────────────

/**
 * Демо превью для задач, где картинка у заготовки и решения одна и та же (переделка «под капотом»):
 * рамка по краю холста — зелёная, если сделано как надо, красная — если нет; подробности — в консоли.
 */
const FRAME = `
  function showFrame(ok, text) {
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, t = Math.max(1, Math.round(Math.min(w, h) / 16));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.SCISSOR_TEST);
    gl.clearColor(ok ? 0.2 : 0.85, ok ? 0.7 : 0.25, ok ? 0.35 : 0.2, 1);
    for (const [x, y, sw, sh] of [[0, 0, w, t], [0, h - t, w, t], [0, 0, t, h], [w - t, 0, t, h]]) {
      gl.scissor(x, y, sw, sh);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    gl.disable(gl.SCISSOR_TEST);
    if (text) console.log((ok ? '✓ ' : '✗ ') + text);
  }`;

const DEMO_THOUSAND = `
{ // ── демо для превью (тесты его не видят) ──${FRAME}
  const divisor = (loc) => (loc < 0 ? 0 : gl.getVertexAttrib(loc, gl.VERTEX_ATTRIB_ARRAY_DIVISOR));
  const enabled = (loc) => loc >= 0 && gl.getVertexAttrib(loc, gl.VERTEX_ATTRIB_ARRAY_ENABLED);
  console.log('aOffset: буфер включён', enabled(aOffset), '· divisor', divisor(aOffset), '(ждём true · 1)');
  console.log('aColor: буфер включён', enabled(aColor), '· divisor', divisor(aColor), '(ждём true · 1)');
  console.log('сколько draw call в кадре — в строке под холстом');
  showFrame(enabled(aOffset) && enabled(aColor) && divisor(aOffset) === 1 && divisor(aColor) === 1,
    'сдвиг и цвет — из буферов экземпляров (vertexAttribDivisor 1)');
}`;

const DEMO_GRID = `
{ // ── демо для превью (тесты его не видят) ──
  try {
    const mesh = createGrid(4, 3);
    console.log('createGrid(4, 3): вершин', mesh.positions.length / 2, '(ждём 5 × 4 = 20), индексов', mesh.indices.length, '(ждём 4 · 3 · 6 = 72)');
    drawMesh(mesh);
  } catch (e) { console.log('ошибка:', e.message); }
}`;

const DEMO_GEOMETRY = `
{ // ── демо для превью (тесты его не видят) ──
  gl.clearColor(0.08, 0.1, 0.16, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  try {
    // квадрат из 4 вершин и 6 индексов, нарисованный 3 раза: смещение и цвет — свои у каждого экземпляра (divisor 1)
    const quad = createGeometry(gl, program, {
      attributes: {
        aPosition: { array: new Float32Array([-0.25, -0.25, 0.25, -0.25, -0.25, 0.25, 0.25, 0.25]), itemSize: 2 },
        aOffset: { array: new Float32Array([-0.6, -0.5, 0, 0.1, 0.6, 0.5]), itemSize: 2, divisor: 1 },
        aColor: { array: new Uint8Array([255, 102, 77, 255, 77, 204, 102, 255, 64, 128, 255, 255]), itemSize: 4, normalized: true, divisor: 1 },
      },
      index: new Uint16Array([0, 1, 2, 2, 1, 3]),
    });
    console.log('count =', quad.count, '· indexType =', quad.indexType === gl.UNSIGNED_SHORT ? 'UNSIGNED_SHORT' : quad.indexType);
    gl.useProgram(program);
    drawGeometry(gl, quad, 3);
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const indexPlay = playground({
  id: 'webgl-index-play',
  title: 'Шестиугольник: 7 вершин и 18 индексов вместо 18 вершин',
  env: 'webgl',
  size: [320, 200],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');
const aColor = gl.getAttribLocation(program, 'aColor');

// 7 уникальных вершин: центр (номер 0) и 6 углов (номера 1–6). x, y, r, g, b
const vertices = [0, 0, 1, 1, 1];
for (let k = 0; k < 6; k++) {
  const a = (k / 6) * Math.PI * 2;
  vertices.push(0.6 * Math.cos(a) * 200 / 320, 0.6 * Math.sin(a), k % 2, 0.4, 1 - (k % 2));
}
// 6 треугольников «центр, угол k, угол k+1» — против часовой стрелки
const indices = [];
for (let k = 1; k <= 6; k++) indices.push(0, k, k === 6 ? 1 : k + 1);
console.log('индексы:', indices.join(' '));

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
const vbo = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 20, 0);
gl.enableVertexAttribArray(aPosition);
gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 20, 8);
gl.enableVertexAttribArray(aColor);
// Буфер индексов привязывается ПРИ привязанном VAO — привязка запоминается в нём
const ibo = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
gl.bindVertexArray(null);

const withIndex = 7 * 20 + 18 * 2;
const withoutIndex = 18 * 20;
console.log('с индексами:', withIndex, 'байт · без индексов:', withoutIndex, 'байт · вершинный шейдер — 7 раз вместо 18');

gl.useProgram(program);
gl.clearColor(0.08, 0.1, 0.16, 1);

function frame(t) {
  // Сколько треугольников рисуем: 1, 2, … 6, по кругу. Индексов — 3 на треугольник.
  const n = 1 + Math.floor(t / 500) % 6;
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindVertexArray(vao);                         // вершины + индексы одной командой
  gl.drawElements(gl.TRIANGLES, n * 3, gl.UNSIGNED_SHORT, 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const modesPlay = playground({
  id: 'webgl-modes-play',
  title: 'Одни и те же 6 вершин в семи режимах рисования',
  env: 'webgl',
  size: [448, 64],
  pixelated: true,
  code: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');
const aColor = gl.getAttribLocation(program, 'aColor');

// Зигзаг из 6 вершин: низ, верх, низ, верх, низ, верх. Цвет — от красного к синему.
const data = new Float32Array([
  -0.8, -0.6,   1.0, 0.2, 0.2,
  -0.5,  0.6,   1.0, 0.6, 0.2,
  -0.1, -0.6,   0.9, 0.9, 0.2,
   0.2,  0.6,   0.3, 0.9, 0.3,
   0.5, -0.6,   0.2, 0.7, 1.0,
   0.8,  0.6,   0.6, 0.3, 1.0,
]);
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 20, 0);
gl.enableVertexAttribArray(aPosition);
gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 20, 8);
gl.enableVertexAttribArray(aColor);

gl.useProgram(program);
gl.clearColor(0.08, 0.1, 0.16, 1);
gl.clear(gl.COLOR_BUFFER_BIT);

// Каждый режим — в своей клетке 64×64: viewport (урок 01) переносит clip space в клетку
const modes = ['POINTS', 'LINES', 'LINE_STRIP', 'LINE_LOOP', 'TRIANGLES', 'TRIANGLE_STRIP', 'TRIANGLE_FAN'];
const n = 6;
const count = {
  POINTS: n + ' точек', LINES: n / 2 + ' отрезка', LINE_STRIP: n - 1 + ' отрезков', LINE_LOOP: n + ' отрезков',
  TRIANGLES: n / 3 + ' треугольника', TRIANGLE_STRIP: n - 2 + ' треугольника', TRIANGLE_FAN: n - 2 + ' треугольника',
};
modes.forEach((mode, i) => {
  gl.viewport(i * 64, 0, 64, 64);
  gl.drawArrays(gl[mode], 0, n);
  console.log((i + 1) + '. ' + mode + ' → ' + count[mode]);
});
`,
});

export const cullPlay = playground({
  id: 'webgl-cull-play',
  title: 'Отсечение граней: какой треугольник выживет',
  env: 'webgl',
  size: [320, 160],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');
const aColor = gl.getAttribLocation(program, 'aColor');

// Слева зелёный: вершины против часовой стрелки (CCW). Справа красный: те же углы по часовой (CW).
const data = new Float32Array([
  -0.9, -0.7,  0.3, 0.9, 0.4,     -0.1, -0.7,  0.3, 0.9, 0.4,    -0.5, 0.7,  0.3, 0.9, 0.4,
   0.1, -0.7,  1.0, 0.3, 0.3,      0.5,  0.7,  1.0, 0.3, 0.3,     0.9, -0.7, 1.0, 0.3, 0.3,
]);
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 20, 0);
gl.enableVertexAttribArray(aPosition);
gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 20, 8);
gl.enableVertexAttribArray(aColor);
gl.useProgram(program);
gl.clearColor(0.08, 0.1, 0.16, 1);

const states = [
  { name: 'отсечение выключено — видны оба', set() { gl.disable(gl.CULL_FACE); } },
  { name: 'CULL_FACE + cullFace(BACK), frontFace(CCW) — по умолчанию: CW-треугольник отсечён', set() { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CCW); } },
  { name: 'cullFace(FRONT) — отсечён лицевой (CCW)', set() { gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.frontFace(gl.CCW); } },
  { name: 'cullFace(BACK), frontFace(CW) — лицевыми стали CW', set() { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); gl.frontFace(gl.CW); } },
  { name: 'cullFace(FRONT_AND_BACK) — не видно ничего', set() { gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT_AND_BACK); gl.frontFace(gl.CCW); } },
];
let shown = -1;
function frame(t) {
  const i = Math.floor(t / 1500) % states.length;
  if (i !== shown) { shown = i; console.log(states[i].name); }
  states[i].set();
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const instancingPlay = playground({
  id: 'webgl-instancing-play',
  title: '5000 квадратов одним draw call',
  env: 'webgl',
  size: [320, 200],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${SHADERS_INSTANCED}
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');
const aOffset = gl.getAttribLocation(program, 'aOffset');
const aColor = gl.getAttribLocation(program, 'aColor');

const N = 5000;
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);

// 1. Квадрат — 4 вершины, 6 индексов: общий для всех экземпляров (divisor 0, по умолчанию)
const s = 0.012;
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-s, -s * 1.6,  s, -s * 1.6,  -s, s * 1.6,  s, s * 1.6]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2, 2, 1, 3]), gl.STATIC_DRAW);

// 2. Сдвиги — по 2 числа на ЭКЗЕМПЛЯР: divisor 1 = «следующий элемент на каждый следующий экземпляр»
const offsets = new Float32Array(N * 2);
const offsetBuffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, offsetBuffer);
gl.bufferData(gl.ARRAY_BUFFER, offsets.byteLength, gl.DYNAMIC_DRAW);   // выделить место, заполним в кадре
gl.vertexAttribPointer(aOffset, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aOffset);
gl.vertexAttribDivisor(aOffset, 1);

// 3. Цвета — 3 байта на экземпляр, normalized: 255 → 1.0
const colors = new Uint8Array(N * 3);
for (let i = 0; i < N; i++) {
  colors[i * 3] = 120 + (i * 37) % 136;
  colors[i * 3 + 1] = 80 + (i * 91) % 120;
  colors[i * 3 + 2] = 200 - (i * 53) % 120;
}
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);
gl.vertexAttribPointer(aColor, 3, gl.UNSIGNED_BYTE, true, 0, 0);
gl.enableVertexAttribArray(aColor);
gl.vertexAttribDivisor(aColor, 1);
gl.bindVertexArray(null);

gl.useProgram(program);
gl.clearColor(0.05, 0.06, 0.1, 1);

function frame(t) {
  // Движение считаем на процессоре и переписываем буфер сдвигов целиком: 5000 × 8 = 40 000 байт за кадр
  for (let i = 0; i < N; i++) {
    const r = 0.1 + 0.85 * ((i * 0.618) % 1);
    const a = i * 2.4 + t * 0.0003 * (1 + (i % 7));
    offsets[i * 2] = r * Math.cos(a) * 0.62;
    offsets[i * 2 + 1] = r * Math.sin(a);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, offsetBuffer);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, offsets);

  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindVertexArray(vao);
  gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, N);   // один вызов на все 5000
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const indexErrorsPlay = playground({
  id: 'webgl-index-errors-play',
  title: 'Шесть ошибок с индексами и инстансингом — что скажет журнал',
  env: 'webgl',
  size: [160, 80],
  errors: true,
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${SHADERS_POS}
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
const aPosition = gl.getAttribLocation(program, 'aPosition');

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5,  0.5, -0.5,  -0.5, 0.5,  0.5, 0.5]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);

// 1. Буфера индексов в этом VAO ещё нет → INVALID_OPERATION
gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);

const ibo = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2,  2, 1, 3,  0, 1, 9]), gl.STATIC_DRAW);

// 2. offset — в БАЙТАХ и кратен размеру индекса: «второй треугольник» — это 3 · 2 = 6, а не 3 → INVALID_OPERATION
gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 3);

// 3. Индекс 9, а вершин в буфере 4 → INVALID_OPERATION (Chrome проверяет каждый индекс)
gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_SHORT, 12);

// 4. Тип не совпал с массивом: Uint16Array прочитан как UNSIGNED_INT → индексы 65536, 131074… → INVALID_OPERATION
gl.drawElements(gl.TRIANGLES, 3, gl.UNSIGNED_INT, 0);

// 5. FLOAT индексом быть не может → INVALID_ENUM
gl.drawElements(gl.TRIANGLES, 6, gl.FLOAT, 0);

// 6. У атрибута делитель 1, а данных в буфере — на 4 экземпляра; просим 10 → INVALID_OPERATION
gl.vertexAttribDivisor(aPosition, 1);
gl.drawArraysInstanced(gl.TRIANGLES, 0, 3, 10);
gl.vertexAttribDivisor(aPosition, 0);

// А так — работает
gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
`,
});

// ───────────────────────── задачи ─────────────────────────

export const indexedQuad = exercise({
  id: 'webgl-indexed-quad',
  title: 'Квадрат из 4 вершин и 6 индексов',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_POS}
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
//   2 ──── 3        вершины пронумерованы, как лежат в буфере
//   │      │
//   0 ──── 1
const vbo = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5,  0.5, -0.5,  -0.5, 0.5,  0.5, 0.5]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);

// Создай буфер индексов: два треугольника 0-1-2 и 2-1-3 (оба против часовой), тип — Uint16Array.
// Привяжи его, пока привязан vao.

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
// Нарисуй оба треугольника одним drawElements.
gl.drawArrays(gl.TRIANGLES, 0, 4);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_POS}
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
const vbo = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5,  0.5, -0.5,  -0.5, 0.5,  0.5, 0.5]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);

const ibo = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2,  2, 1, 3]), gl.STATIC_DRAW);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
`,
  tests: `
it('закрашен весь квадрат — оба треугольника', () => {
  expect(pixel(20, 20)).toEqual(${ORANGE});   // нижний левый — треугольник 0-1-2
  expect(pixel(44, 44)).toEqual(${ORANGE});   // верхний правый — треугольник 2-1-3
  expect(pixel(44, 20)).toEqual(${ORANGE});
  expect(pixel(20, 44)).toEqual(${ORANGE});
});
it('вне квадрата — фон', () => {
  expect(pixel(4, 4)).toEqual([0, 0, 0, 255]);
  expect(pixel(60, 60)).toEqual([0, 0, 0, 255]);
});
it('один drawElements на 6 индексов типа UNSIGNED_SHORT', () => {
  expect(drawCalls()).toBe(1);
  expect(glCalls('drawElements').map((c) => c.args)).toEqual(['TRIANGLES, 6, UNSIGNED_SHORT, 0']);
  expect(glErrors()).toEqual([]);
});
it('буфер индексов — 12 байт и записан в VAO', () => {
  gl.bindVertexArray(vao);
  const ibo = gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING);
  expect(ibo).not.toBeNull();
  expect(gl.getBufferParameter(gl.ELEMENT_ARRAY_BUFFER, gl.BUFFER_SIZE)).toBe(12);
  gl.bindVertexArray(null);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Индексы — номера вершин',
        text: 'Квадрат — два треугольника, у них две общие вершины (1 и 2). Без индексов пришлось бы положить в буфер 6 вершин, две из них — копии. С индексами вершины лежат один раз, а треугольники перечислены номерами: 0-1-2 и 2-1-3.',
      },
      {
        title: 'Буфер индексов',
        text: 'Цель — `ELEMENT_ARRAY_BUFFER`, данные — `Uint16Array` (2 байта на номер, 6 номеров = 12 байт). Привязка этой цели хранится в **текущем VAO**, поэтому привязываем, пока `vao` привязан.',
        code: `const ibo = gl.createBuffer();
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2,  2, 1, 3]), gl.STATIC_DRAW);`,
      },
      {
        title: 'drawElements',
        text: 'Аргументы: режим, **сколько индексов** (6, а не 4 вершины и не 2 треугольника), тип индексов (`UNSIGNED_SHORT` — как у `Uint16Array`), смещение в байтах внутри буфера индексов.',
        code: `gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);`,
      },
    ],
    mistakes: [
      'Передать в `count` число вершин (4): нарисуется один треугольник и ещё один индекс — без ошибки, но с дырой.',
      'Написать `gl.UNSIGNED_INT` при `Uint16Array`: два соседних номера склеятся в одно 32-битное число (65536…), Chrome ответит `INVALID_OPERATION`.',
      'Оставить `drawArrays(TRIANGLES, 0, 4)`: он берёт вершины подряд — 0-1-2, а четвёртая вершина лишняя и молча отбрасывается.',
    ],
  },
  hints: [
    'Буфер индексов создаётся так же, как буфер вершин, но цель — `gl.ELEMENT_ARRAY_BUFFER`.',
    '`drawElements(режим, сколько индексов, тип индексов, смещение в байтах)`.',
  ],
});

export const pointSizeBug = exercise({
  id: 'webgl-point-size-bug',
  title: 'Точки не видны: ни одной ошибки, а экран пуст',
  level: 'J',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
// Нужно: 4 точки-квадратика размером 8×8 пикселей в углах квадрата ±0.5.
const vsSource = \`#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}\`;
const fsSource = \`#version 300 es
precision highp float;
out vec4 color;
void main() {
  color = vec4(1.0, 0.6, 0.2, 1.0);
}\`;
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');

const vbo = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5,  0.5, -0.5,  0.5, 0.5,  -0.5, 0.5]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.POINTS, 0, 4);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
const vsSource = \`#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
  gl_PointSize = 8.0;          // без него размер точки не определён — в Chrome точек просто нет
}\`;
const fsSource = \`#version 300 es
precision highp float;
out vec4 color;
void main() {
  color = vec4(1.0, 0.6, 0.2, 1.0);
}\`;
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');

const vbo = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5,  0.5, -0.5,  0.5, 0.5,  -0.5, 0.5]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.POINTS, 0, 4);
`,
  tests: `
it('в каждом углу — точка', () => {
  expect(pixel(16, 16)).toEqual(${ORANGE});
  expect(pixel(47, 16)).toEqual(${ORANGE});
  expect(pixel(47, 47)).toEqual(${ORANGE});
  expect(pixel(16, 47)).toEqual(${ORANGE});
});
it('точка ровно 8×8 пикселей: с 12-го по 19-й', () => {
  // центр точки (-0.5, -0.5) → пиксельная координата 16; 16 − 4 = 12, 16 + 4 = 20 (не включая)
  expect(pixel(12, 12)).toEqual(${ORANGE});
  expect(pixel(19, 19)).toEqual(${ORANGE});
  expect(pixel(11, 16)).toEqual([0, 0, 0, 255]);
  expect(pixel(20, 16)).toEqual([0, 0, 0, 255]);
  expect(pixel(16, 20)).toEqual([0, 0, 0, 255]);
});
it('между точками пусто, режим POINTS, ошибок нет', () => {
  expect(pixel(32, 32)).toEqual([0, 0, 0, 255]);
  expect(pixel(32, 16)).toEqual([0, 0, 0, 255]);
  expect(glCalls('drawArrays').map((c) => c.args)).toEqual(['POINTS, 0, 4']);
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Ошибок нет — значит, вызовы верные',
        text: 'Журнал чист, вершины на месте, программа слинкована. Значит, точки растеризуются, но получают нулевую площадь. За размер точки отвечает **только** вершинный шейдер — встроенная переменная `gl_PointSize`.',
      },
      {
        title: 'gl_PointSize',
        text: 'Размер — диаметр квадрата в пикселях буфера кадра. Если шейдер её не записал, спецификация называет размер **неопределённым**: Chrome не рисует ничего, другой драйвер может нарисовать точку в 1 пиксель. Поэтому записывать всегда.',
        code: `gl_PointSize = 8.0;`,
      },
      {
        title: 'Проверка на числах',
        text: 'Центр (−0.5, −0.5) → пиксель (−0.5 + 1) / 2 · 64 = 16. Квадрат 8×8 вокруг центра: от 16 − 4 = 12 до 16 + 4 = 20, то есть пиксели 12…19 (их центры 12.5…19.5 внутри).',
      },
    ],
    mistakes: [
      'Искать проблему в буфере или `drawArrays`: они верны, режим `POINTS` и 4 вершины.',
      'Писать `gl_PointSize = 8;` — в GLSL ES 3.00 нет неявного перевода `int` → `float`, шейдер не скомпилируется.',
    ],
  },
  hints: [
    'Кто решает, какого размера точка: JavaScript или шейдер?',
    'Встроенная переменная вершинного шейдера `gl_PointSize`.',
  ],
});

export const cullBug = exercise({
  id: 'webgl-cull-bug',
  title: 'Домик без крыши: отсечение граней',
  level: 'J',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_POS}
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');

//        4            домик: квадрат 0-1-2-3 и крыша 2-3-4
//      /   \\
//     2 ─── 3
//     │     │
//     0 ─── 1
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
  -0.5, -0.8,   0.5, -0.8,   -0.5, 0.2,   0.5, 0.2,   0.0, 0.8,
]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([
  0, 1, 2,
  2, 1, 3,
  2, 4, 3,
]), gl.STATIC_DRAW);

// Отсекаем задние грани — как Three.js с side: FrontSide. Это оставить.
gl.enable(gl.CULL_FACE);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawElements(gl.TRIANGLES, 9, gl.UNSIGNED_SHORT, 0);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_POS}
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
  -0.5, -0.8,   0.5, -0.8,   -0.5, 0.2,   0.5, 0.2,   0.0, 0.8,
]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([
  0, 1, 2,
  2, 1, 3,
  2, 3, 4,          // против часовой: левый низ → правый низ → верх
]), gl.STATIC_DRAW);

gl.enable(gl.CULL_FACE);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawElements(gl.TRIANGLES, 9, gl.UNSIGNED_SHORT, 0);
`,
  tests: `
it('крыша на месте', () => {
  expect(pixel(32, 46)).toEqual(${ORANGE});
  expect(pixel(32, 40)).toEqual(${ORANGE});
});
it('стены на месте, вокруг — фон', () => {
  expect(pixel(24, 12)).toEqual(${ORANGE});
  expect(pixel(40, 30)).toEqual(${ORANGE});
  expect(pixel(4, 60)).toEqual([0, 0, 0, 255]);
  expect(pixel(60, 4)).toEqual([0, 0, 0, 255]);
});
it('отсечение осталось включённым и настроенным по умолчанию', () => {
  expect(gl.isEnabled(gl.CULL_FACE)).toBe(true);
  expect(gl.getParameter(gl.CULL_FACE_MODE)).toBe(gl.BACK);
  expect(gl.getParameter(gl.FRONT_FACE)).toBe(gl.CCW);
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Какие треугольники отсекаются',
        text: 'С `gl.enable(gl.CULL_FACE)` и настройками по умолчанию (`cullFace(BACK)`, `frontFace(CCW)`) видеокарта выбрасывает треугольники, чьи вершины **на экране** идут по часовой стрелке: такие считаются «задней стороной».',
      },
      {
        title: 'Считаем обход крыши',
        text: 'Крыша 2-4-3: (−0.5, 0.2) → (0, 0.8) → (0.5, 0.2). Векторы от первой вершины: a = (0.5, 0.6), b = (1, 0). Знак «площади» a.x · b.y − a.y · b.x = 0.5 · 0 − 0.6 · 1 = −0.6 < 0 — по часовой. Стены: 0-1-2 даёт +1, 2-1-3 даёт +1 — против часовой.',
      },
      {
        title: 'Чиним данные, а не состояние',
        text: 'Переставляем две вершины крыши: 2-3-4. Теперь a = (1, 0), b = (0.5, 0.6): 1 · 0.6 − 0 · 0.5 = +0.6 — против часовой. `disable(CULL_FACE)` или `frontFace(CW)` тут не лечат, а прячут: в 3D отсечение экономит половину работы, а `frontFace(CW)` выбросит уже стены.',
        code: `2, 3, 4,`,
      },
    ],
    mistakes: [
      'Выключить `CULL_FACE`: крыша появится, но в настоящей сцене пропадёт экономия и появятся видимые изнанки.',
      'Перевернуть все треугольники или `frontFace(gl.CW)`: тогда отсекутся стены.',
      'Определять обход по рисунку в голове, а не по знаку: ось y в clip space смотрит **вверх**, как в математике, а не вниз, как в CSS.',
    ],
  },
  hints: [
    'Посчитай для каждого треугольника знак a.x · b.y − a.y · b.x, где a и b — векторы от первой вершины ко второй и третьей.',
    'По умолчанию лицевая сторона — против часовой стрелки (CCW).',
  ],
});

export const createGrid = exercise({
  id: 'webgl-create-grid',
  title: 'Сетка cols × rows: вершины и индексы',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_GRID,
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_POS}
const program = createProgram(gl, vsSource, fsSource);

// Сетка на весь экран (−1…1): cols клеток по x, rows по y.
// Вершины — построчно снизу вверх: номер вершины в столбце c и строке r = r * (cols + 1) + c,
// её координаты x = −1 + 2c / cols, y = −1 + 2r / rows.
// Каждая клетка — 2 треугольника, ОБА против часовой стрелки (отсечение будет включено).
// Вернуть { positions: Float32Array (по 2 числа на вершину), indices: Uint16Array }.
function createGrid(cols, rows) {
  return { positions: new Float32Array(0), indices: new Uint16Array(0) };
}

// Готово: рисует сетку с включённым отсечением граней. Менять не нужно.
function drawMesh(mesh) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'aPosition');
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(loc);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  gl.enable(gl.CULL_FACE);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
  gl.bindVertexArray(null);
}
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_POS}
const program = createProgram(gl, vsSource, fsSource);

function createGrid(cols, rows) {
  const positions = new Float32Array((cols + 1) * (rows + 1) * 2);
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const i = r * (cols + 1) + c;
      positions[i * 2] = -1 + (2 * c) / cols;
      positions[i * 2 + 1] = -1 + (2 * r) / rows;
    }
  }
  const indices = new Uint16Array(cols * rows * 6);
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;      // левый нижний угол клетки
      const b = a + 1;                   // правый нижний
      const d = a + cols + 1;            // левый верхний
      const e = d + 1;                   // правый верхний
      indices.set([a, b, d,  d, b, e], k);
      k += 6;
    }
  }
  return { positions, indices };
}

function drawMesh(mesh) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(program, 'aPosition');
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(loc);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.indices, gl.STATIC_DRAW);
  gl.enable(gl.CULL_FACE);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.drawElements(gl.TRIANGLES, mesh.indices.length, gl.UNSIGNED_SHORT, 0);
  gl.bindVertexArray(null);
}
`,
  tests: `
function area2(p, i, j, k) {   // удвоенная площадь со знаком: > 0 — против часовой
  const ax = p[j * 2] - p[i * 2], ay = p[j * 2 + 1] - p[i * 2 + 1];
  const bx = p[k * 2] - p[i * 2], by = p[k * 2 + 1] - p[i * 2 + 1];
  return ax * by - ay * bx;
}
it('createGrid(3, 2): 12 вершин и 36 индексов нужных типов', () => {
  const g = createGrid(3, 2);
  expect(g.positions instanceof Float32Array).toBe(true);
  expect(g.indices instanceof Uint16Array).toBe(true);
  expect(g.positions.length).toBe(4 * 3 * 2);
  expect(g.indices.length).toBe(3 * 2 * 6);
});
it('вершины — построчно снизу вверх', () => {
  const p = createGrid(3, 2).positions;
  expect([p[0], p[1]]).toEqual([-1, -1]);       // вершина 0
  expect([p[6], p[7]]).toEqual([1, -1]);        // вершина 3: конец нижней строки
  expect([p[8], p[9]]).toEqual([-1, 0]);        // вершина 4: начало второй строки
  expect([p[22], p[23]]).toEqual([1, 1]);       // вершина 11: правый верхний угол
});
it('все треугольники против часовой и вместе покрывают квадрат площадью 4', () => {
  const g = createGrid(5, 3);
  let total = 0;
  for (let t = 0; t < g.indices.length; t += 3) {
    const [i, j, k] = [g.indices[t], g.indices[t + 1], g.indices[t + 2]];
    expect(Math.max(i, j, k)).toBeLessThan(6 * 4);
    const s = area2(g.positions, i, j, k);
    expect(s).toBeGreaterThan(0);
    total += s / 2;
  }
  expect(Math.round(total * 1000) / 1000).toBe(4);
});
it('с включённым отсечением закрашен каждый пиксель', () => {
  drawMesh(createGrid(4, 4));
  let holes = 0;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (pixel(x, y)[0] !== 255) holes++;
  expect(holes).toBe(0);
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Вершин — (cols + 1) · (rows + 1)',
        text: 'У сетки 3 × 2 клеток 4 столбца вершин и 3 строки: 12 вершин. Номер вершины в строке r и столбце c: r · (cols + 1) + c — как индекс в двумерном массиве, развёрнутом в одномерный. Координата шагает на 2 / cols (вся ширина clip space — 2).',
        code: `positions[i * 2] = -1 + (2 * c) / cols;
positions[i * 2 + 1] = -1 + (2 * r) / rows;`,
      },
      {
        title: 'Четыре угла клетки',
        text: 'Для клетки (c, r): a — левый нижний = r · (cols + 1) + c, b = a + 1 — правый нижний, d = a + cols + 1 — левый верхний (та же колонка, следующая строка), e = d + 1. Для cols = 3, клетка (0, 0): a = 0, b = 1, d = 4, e = 5.',
      },
      {
        title: 'Два треугольника против часовой',
        text: 'a-b-d: вправо, потом вверх-влево — против часовой (как 0-1-2 в квадрате). d-b-e: из левого верхнего вниз-вправо, потом вверх — тоже против часовой. Проверка знаком: для клетки 1 × 1 с a = (0, 0): a-b-d → 1 · 1 − 0 · 0 = 1 > 0.',
        code: `indices.set([a, b, d,  d, b, e], k);`,
      },
      {
        title: 'Сколько это в байтах',
        text: 'Сетка 100 × 100: 101² = 10 201 вершина · 8 байт = 81 608 байт и 60 000 индексов · 2 = 120 000 байт. Без индексов было бы 60 000 вершин · 8 = 480 000 байт. Но 10 201 — уже рядом с пределом `Uint16Array` (65 535): сетка 256 × 256 потребует `Uint32Array` и `UNSIGNED_INT`.',
      },
    ],
    mistakes: [
      'Шаг номера строки `cols` вместо `cols + 1`: вершин в строке на одну больше, чем клеток — треугольники перекосятся.',
      'Второй треугольник `b, d, e` — он по часовой стрелке и отсечётся: в сетке будут «зубцы».',
      'Цикл по вершинам до `< cols` вместо `<= cols`: пропадёт правый столбец вершин.',
    ],
  },
  hints: [
    'Сначала два вложенных цикла по вершинам (r от 0 до rows включительно), потом — по клеткам (до rows не включая).',
    'Углы клетки: a = r·(cols+1)+c, b = a+1, d = a+cols+1, e = d+1.',
    'Треугольники: a, b, d и d, b, e.',
  ],
});

export const thousandQuads = exercise({
  id: 'webgl-thousand-quads',
  title: '1000 квадратов одним draw call',
  level: 'M',
  env: 'webgl',
  size: [80, 50],
  demo: DEMO_THOUSAND,
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_INSTANCED}
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');
const aOffset = gl.getAttribLocation(program, 'aOffset');
const aColor = gl.getAttribLocation(program, 'aColor');

// Сетка 40 × 25 клеток = 1000 квадратов. Данные экземпляров готовы:
const N = 1000;
const offsets = new Float32Array(N * 2);   // сдвиг квадрата i: x, y
const colors = new Uint8Array(N * 3);      // цвет квадрата i: r, g, b в байтах 0–255
for (let i = 0; i < N; i++) {
  offsets[i * 2] = -1 + (i % 40) * 0.05;
  offsets[i * 2 + 1] = -1 + Math.floor(i / 40) * 0.08;
  colors[i * 3] = 40 + (i * 37) % 200;
  colors[i * 3 + 1] = 40 + (i * 91) % 200;
  colors[i * 3 + 2] = 40 + (i * 53) % 200;
}

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
// Один квадрат-клетка: 0.05 × 0.08 в clip space = 2 × 2 пикселя
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0,  0.05, 0,  0, 0.08,  0.05, 0.08]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2,  2, 1, 3]), gl.STATIC_DRAW);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);

// Работает, но это 1000 draw call: сдвиг и цвет — постоянными значениями атрибутов (урок 03).
// Переделай: offsets и colors — в буферы с vertexAttribDivisor 1, и один drawElementsInstanced.
for (let i = 0; i < N; i++) {
  gl.vertexAttrib2f(aOffset, offsets[i * 2], offsets[i * 2 + 1]);
  gl.vertexAttrib3f(aColor, colors[i * 3] / 255, colors[i * 3 + 1] / 255, colors[i * 3 + 2] / 255);
  gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
}
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_INSTANCED}
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');
const aOffset = gl.getAttribLocation(program, 'aOffset');
const aColor = gl.getAttribLocation(program, 'aColor');

const N = 1000;
const offsets = new Float32Array(N * 2);
const colors = new Uint8Array(N * 3);
for (let i = 0; i < N; i++) {
  offsets[i * 2] = -1 + (i % 40) * 0.05;
  offsets[i * 2 + 1] = -1 + Math.floor(i / 40) * 0.08;
  colors[i * 3] = 40 + (i * 37) % 200;
  colors[i * 3 + 1] = 40 + (i * 91) % 200;
  colors[i * 3 + 2] = 40 + (i * 53) % 200;
}

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0,  0.05, 0,  0, 0.08,  0.05, 0.08]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array([0, 1, 2,  2, 1, 3]), gl.STATIC_DRAW);

// Сдвиги: 2 float на экземпляр
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, offsets, gl.STATIC_DRAW);
gl.vertexAttribPointer(aOffset, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aOffset);
gl.vertexAttribDivisor(aOffset, 1);

// Цвета: 3 байта на экземпляр, normalized → 0..1
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);
gl.vertexAttribPointer(aColor, 3, gl.UNSIGNED_BYTE, true, 0, 0);
gl.enableVertexAttribArray(aColor);
gl.vertexAttribDivisor(aColor, 1);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, N);
`,
  tests: `
function colorOf(i) {
  return [40 + (i * 37) % 200, 40 + (i * 91) % 200, 40 + (i * 53) % 200, 255];
}
function cell(i) {               // левый нижний пиксель клетки i
  return [(i % 40) * 2, Math.floor(i / 40) * 2];
}
it('каждый квадрат — своего цвета на своём месте', () => {
  for (const i of [0, 1, 39, 40, 517, 960, 999]) {
    const [x, y] = cell(i);
    expect([i, ...pixel(x, y)]).toEqual([i, ...colorOf(i)]);
    expect([i, ...pixel(x + 1, y + 1)]).toEqual([i, ...colorOf(i)]);
  }
});
it('один draw call на 1000 экземпляров', () => {
  expect(drawCalls()).toBe(1);
  expect(glCalls('drawElementsInstanced').map((c) => c.args)).toEqual(['TRIANGLES, 6, UNSIGNED_SHORT, 0, 1000']);
  expect(glErrors()).toEqual([]);
});
it('делители записаны в VAO: позиция 0, сдвиг и цвет 1', () => {
  gl.bindVertexArray(vao);
  expect(gl.getVertexAttrib(aPosition, gl.VERTEX_ATTRIB_ARRAY_DIVISOR)).toBe(0);
  expect(gl.getVertexAttrib(aOffset, gl.VERTEX_ATTRIB_ARRAY_DIVISOR)).toBe(1);
  expect(gl.getVertexAttrib(aColor, gl.VERTEX_ATTRIB_ARRAY_DIVISOR)).toBe(1);
  gl.bindVertexArray(null);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему 1000 вызовов — плохо',
        text: 'Каждый draw call браузер проверяет (буферы, программу, атрибуты), сериализует и отправляет в GPU-процесс, а драйвер готовит команду видеокарте. Это работа **процессора** — порядка микросекунд на вызов. Видеокарте 1000 квадратов — ничто, а процессор тратит на 1000 вызовов заметную долю кадра.',
      },
      {
        title: 'Данные экземпляра — в буфер с делителем',
        text: '`vertexAttribDivisor(loc, 1)`: атрибут переходит к следующему элементу не на каждую вершину, а на каждый **экземпляр**. Все 4 вершины экземпляра 517 получат `offsets[1034], offsets[1035]`. Делитель хранится в VAO — ставим, пока он привязан.',
        code: `gl.vertexAttribPointer(aOffset, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aOffset);
gl.vertexAttribDivisor(aOffset, 1);`,
      },
      {
        title: 'Цвет — 3 байта',
        text: 'Как в уроке 03: `UNSIGNED_BYTE` + `normalized = true` → шейдер получает v / 255. 1000 экземпляров · 3 байта = 3000 байт вместо 12 000 во float.',
        code: `gl.vertexAttribPointer(aColor, 3, gl.UNSIGNED_BYTE, true, 0, 0);`,
      },
      {
        title: 'Один вызов',
        text: '`drawElementsInstanced` — как `drawElements` плюс число экземпляров. Вершинный шейдер выполнится 4 · 1000 = 4000 раз (индексы переиспользуют вершины внутри экземпляра), треугольников — 2000.',
        code: `gl.drawElementsInstanced(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0, N);`,
      },
    ],
    mistakes: [
      'Забыть `vertexAttribDivisor`: сдвиг пойдёт по вершинам — 4 вершины квадрата возьмут 4 разных сдвига, а всё остальное — те же первые 4. Получится одна мешанина вместо сетки.',
      'Поставить делитель позиции квадрата: все 4 вершины экземпляра возьмут одну точку — треугольники нулевой площади, экран пуст.',
      'Передать в последнем аргументе число треугольников или вершин, а не экземпляров.',
    ],
  },
  hints: [
    'Два новых буфера: `offsets` и `colors`. Настройка атрибута — как в уроке 03, плюс одна строка.',
    '`gl.vertexAttribDivisor(loc, 1)` — «один элемент на экземпляр».',
    '`gl.drawElementsInstanced(режим, count, тип, offset, экземпляров)`.',
  ],
});

export const createGeometry = exercise({
  id: 'webgl-create-geometry',
  title: '🔧 createGeometry + drawGeometry: индексы и инстансинг, как в Three.js',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_GEOMETRY,
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
const vsSource = \`#version 300 es
in vec2 aPosition;
in vec2 aOffset;            // если не задан — постоянное значение (0, 0)
in vec4 aColor;
out vec4 vColor;
void main() {
  vColor = aColor;
  gl_Position = vec4(aPosition + aOffset, 0.0, 1.0);
}\`;
const fsSource = \`#version 300 es
precision highp float;
in vec4 vColor;
out vec4 color;
void main() { color = vColor; }\`;
const program = createProgram(gl, vsSource, fsSource);

// Геометрия как BufferGeometry в Three.js: у каждого атрибута СВОЙ буфер.
//   createGeometry(gl, program, {
//     attributes: {
//       aPosition: { array: Float32Array, itemSize: 2 },
//       aColor:    { array: Uint8Array, itemSize: 4, normalized: true },
//       aOffset:   { array: Float32Array, itemSize: 2, divisor: 1 },   // данные экземпляра
//     },
//     index: Uint16Array | Uint32Array | Uint8Array,                   // необязательно
//   }) → { vao, count, indexType }
// Требования:
//  - type атрибута — по типу массива: Float32Array → FLOAT, Uint8Array → UNSIGNED_BYTE,
//    Int8Array → BYTE, Uint16Array → UNSIGNED_SHORT, Int16Array → SHORT;
//  - divisor — если указан; атрибута нет в программе (-1) — пропустить;
//  - index — в ELEMENT_ARRAY_BUFFER внутри VAO; indexType — UNSIGNED_BYTE / UNSIGNED_SHORT /
//    UNSIGNED_INT по типу массива, без index — null;
//  - count — число индексов, а без index — число вершин aPosition;
//  - после вызова никакой VAO не привязан.
// drawGeometry(gl, geo, instances) — привязать VAO, нарисовать TRIANGLES: drawElements или drawArrays,
// а если instances задан — их Instanced-версии; в конце отвязать VAO.
function createGeometry(gl, program, desc) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  for (const name of Object.keys(desc.attributes)) {
    const a = desc.attributes[name];
    const loc = gl.getAttribLocation(program, name);
    if (loc === -1) continue;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, a.array, gl.STATIC_DRAW);
    gl.vertexAttribPointer(loc, a.itemSize, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(loc);
  }
  gl.bindVertexArray(null);
  const p = desc.attributes.aPosition;
  return { vao, count: p.array.length / p.itemSize, indexType: null };
}

function drawGeometry(gl, geo, instances) {
  gl.bindVertexArray(geo.vao);
  gl.drawArrays(gl.TRIANGLES, 0, geo.count);
  gl.bindVertexArray(null);
}
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
const vsSource = \`#version 300 es
in vec2 aPosition;
in vec2 aOffset;
in vec4 aColor;
out vec4 vColor;
void main() {
  vColor = aColor;
  gl_Position = vec4(aPosition + aOffset, 0.0, 1.0);
}\`;
const fsSource = \`#version 300 es
precision highp float;
in vec4 vColor;
out vec4 color;
void main() { color = vColor; }\`;
const program = createProgram(gl, vsSource, fsSource);

function glType(gl, array) {
  if (array instanceof Float32Array) return gl.FLOAT;
  if (array instanceof Uint8Array) return gl.UNSIGNED_BYTE;
  if (array instanceof Int8Array) return gl.BYTE;
  if (array instanceof Uint16Array) return gl.UNSIGNED_SHORT;
  if (array instanceof Int16Array) return gl.SHORT;
  if (array instanceof Uint32Array) return gl.UNSIGNED_INT;
  throw new Error('Неподдерживаемый массив: ' + array.constructor.name);
}

function createGeometry(gl, program, desc) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  for (const name of Object.keys(desc.attributes)) {
    const a = desc.attributes[name];
    const loc = gl.getAttribLocation(program, name);
    if (loc === -1) continue;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, a.array, gl.STATIC_DRAW);
    gl.vertexAttribPointer(loc, a.itemSize, glType(gl, a.array), !!a.normalized, 0, 0);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribDivisor(loc, a.divisor || 0);
  }
  let indexType = null;
  if (desc.index) {
    indexType = glType(gl, desc.index);              // UNSIGNED_BYTE / _SHORT / _INT
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());   // при привязанном VAO → запомнится в нём
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, desc.index, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  const p = desc.attributes.aPosition;
  const count = desc.index ? desc.index.length : p.array.length / p.itemSize;
  return { vao, count, indexType };
}

function drawGeometry(gl, geo, instances) {
  gl.bindVertexArray(geo.vao);
  if (geo.indexType !== null) {
    if (instances === undefined) gl.drawElements(gl.TRIANGLES, geo.count, geo.indexType, 0);
    else gl.drawElementsInstanced(gl.TRIANGLES, geo.count, geo.indexType, 0, instances);
  } else {
    if (instances === undefined) gl.drawArrays(gl.TRIANGLES, 0, geo.count);
    else gl.drawArraysInstanced(gl.TRIANGLES, 0, geo.count, instances);
  }
  gl.bindVertexArray(null);
}
`,
  tests: `
const QUAD = new Float32Array([-0.5, -0.5,  0.5, -0.5,  -0.5, 0.5,  0.5, 0.5]);
const RED4 = new Uint8Array([255, 0, 0, 255,  255, 0, 0, 255,  255, 0, 0, 255,  255, 0, 0, 255]);
function clear() {
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
}
it('без индексов: треугольник, цвет в нормализованных байтах', () => {
  const geo = createGeometry(gl, program, { attributes: {
    aPosition: { array: new Float32Array([-1, -1,  1, -1,  -1, 1]), itemSize: 2 },
    aColor: { array: new Uint8Array([0, 153, 0, 255,  0, 153, 0, 255,  0, 153, 0, 255]), itemSize: 4, normalized: true },
  } });
  expect([geo.count, geo.indexType]).toEqual([3, null]);
  clear();
  drawGeometry(gl, geo);
  expect(pixel(4, 4)).toEqual([0, 153, 0, 255]);   // без normalized было бы 153.0 → 255
  expect(pixel(60, 60)).toEqual([0, 0, 0, 255]);
  expect(glErrors()).toEqual([]);
});
it('Uint16Array-индексы: квадрат через drawElements', () => {
  const geo = createGeometry(gl, program, {
    attributes: { aPosition: { array: QUAD, itemSize: 2 }, aColor: { array: RED4, itemSize: 4, normalized: true } },
    index: new Uint16Array([0, 1, 2, 2, 1, 3]),
  });
  expect([geo.count, geo.indexType]).toEqual([6, gl.UNSIGNED_SHORT]);
  clear();
  const n = glCalls('drawElements').length;
  drawGeometry(gl, geo);
  expect(glCalls('drawElements').slice(n).map((c) => c.args)).toEqual(['TRIANGLES, 6, UNSIGNED_SHORT, 0']);
  expect(pixel(20, 20)).toEqual([255, 0, 0, 255]);
  expect(pixel(44, 44)).toEqual([255, 0, 0, 255]);
  expect(glErrors()).toEqual([]);
});
it('Uint32Array-индексы → UNSIGNED_INT', () => {
  const geo = createGeometry(gl, program, {
    attributes: { aPosition: { array: QUAD, itemSize: 2 }, aColor: { array: RED4, itemSize: 4, normalized: true } },
    index: new Uint32Array([0, 1, 2, 2, 1, 3]),
  });
  expect(geo.indexType).toBe(gl.UNSIGNED_INT);
  clear();
  drawGeometry(gl, geo);
  expect(pixel(44, 44)).toEqual([255, 0, 0, 255]);
  expect(glErrors()).toEqual([]);
});
it('инстансинг: два квадрата по сдвигам с divisor 1', () => {
  const small = new Float32Array([0, 0,  0.25, 0,  0, 0.25,  0.25, 0.25]);
  const geo = createGeometry(gl, program, {
    attributes: {
      aPosition: { array: small, itemSize: 2 },
      aColor: { array: new Uint8Array([0, 0, 255, 255,  255, 255, 0, 255]), itemSize: 4, normalized: true, divisor: 1 },
      aOffset: { array: new Float32Array([-1, -1,  0.5, 0.5]), itemSize: 2, divisor: 1 },
    },
    index: new Uint8Array([0, 1, 2, 2, 1, 3]),
  });
  expect(geo.indexType).toBe(gl.UNSIGNED_BYTE);
  clear();
  const n = glCalls('drawElementsInstanced').length;
  drawGeometry(gl, geo, 2);
  expect(glCalls('drawElementsInstanced').slice(n).map((c) => c.args)).toEqual(['TRIANGLES, 6, UNSIGNED_BYTE, 0, 2']);
  expect(pixel(3, 3)).toEqual([0, 0, 255, 255]);
  expect(pixel(52, 52)).toEqual([255, 255, 0, 255]);
  expect(pixel(32, 32)).toEqual([0, 0, 0, 255]);
  expect(glErrors()).toEqual([]);
});
it('буфер индексов живёт в VAO: вторая геометрия не портит первую, VAO по умолчанию чист', () => {
  const a = createGeometry(gl, program, {
    attributes: { aPosition: { array: QUAD, itemSize: 2 }, aColor: { array: RED4, itemSize: 4, normalized: true } },
    index: new Uint16Array([0, 1, 2]),
  });
  createGeometry(gl, program, {
    attributes: { aPosition: { array: QUAD, itemSize: 2 } },
    index: new Uint16Array([3, 2, 1]),
  });
  expect(gl.getParameter(gl.VERTEX_ARRAY_BINDING)).toBeNull();
  expect(gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING)).toBeNull();
  clear();
  drawGeometry(gl, a);
  expect(pixel(20, 20)).toEqual([255, 0, 0, 255]);   // треугольник 0-1-2 — нижний левый
  expect(pixel(44, 44)).toEqual([0, 0, 0, 255]);
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Тип — из массива',
        text: 'Three.js не спрашивает тип у пользователя: `BufferAttribute` хранит типизированный массив, и `WebGLAttributes` выбирает `FLOAT` для `Float32Array`, `UNSIGNED_BYTE` для `Uint8Array` и т. д. Мы делаем то же через `instanceof`. Этот же помощник годится и для индексов.',
        code: `function glType(gl, array) {
  if (array instanceof Float32Array) return gl.FLOAT;
  if (array instanceof Uint8Array) return gl.UNSIGNED_BYTE;
  // … BYTE, UNSIGNED_SHORT, SHORT, UNSIGNED_INT
}`,
      },
      {
        title: 'Делитель и normalized',
        text: '`normalized` — из описания (`!!a.normalized`: undefined → false). Делитель ставим всегда: `a.divisor || 0`. Явный 0 важен, если VAO когда-то переиспользуют.',
        code: `gl.vertexAttribPointer(loc, a.itemSize, glType(gl, a.array), !!a.normalized, 0, 0);
gl.vertexAttribDivisor(loc, a.divisor || 0);`,
      },
      {
        title: 'Индексы — внутри VAO',
        text: 'Привязка `ELEMENT_ARRAY_BUFFER` — часть VAO. Создаём и привязываем буфер индексов **до** `bindVertexArray(null)`. Тогда `drawGeometry` достаточно привязать VAO — индексы приедут с ним. Если привязать после — индексы попадут в VAO по умолчанию, а у `geo.vao` их не будет (`INVALID_OPERATION` в `drawElements`).',
        code: `indexType = glType(gl, desc.index);
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, desc.index, gl.STATIC_DRAW);`,
      },
      {
        title: 'Четыре вида рисования',
        text: 'Как `WebGLRenderer.renderBufferDirect` в Three.js: есть индекс — `drawElements`, нет — `drawArrays`; есть число экземпляров — их `Instanced`-версии. count у `drawElements` — индексы, у `drawArrays` — вершины.',
      },
    ],
    mistakes: [
      'Привязать `ELEMENT_ARRAY_BUFFER` после `bindVertexArray(null)`: буфер индексов окажется в VAO по умолчанию.',
      'Жёстко писать `gl.FLOAT` для всех атрибутов: байты цвета прочитаются как float — мусор вместо цвета.',
      'Не ставить делитель 0 явно и переиспользовать VAO от инстансинга — атрибут останется «по экземплярам».',
      'Передать в `drawElements` тип `UNSIGNED_SHORT` для `Uint32Array`: индексы прочитаются половинками.',
    ],
  },
  hints: [
    'Сделай помощник `glType(gl, array)` через `instanceof` — он нужен и для атрибутов, и для индексов.',
    'Буфер индексов привязывается, пока привязан `vao`.',
    'В `drawGeometry` четыре ветки: индекс есть/нет × instances задан/нет.',
  ],
});

// ───────────────────────── квизы ─────────────────────────

export const indexBytesQuiz = quiz({
  id: 'webgl-index-bytes-quiz',
  level: 'J',
  question:
    'Куб с острыми рёбрами: 24 уникальные вершины (у каждой грани свои 4 — свои нормали), 12 треугольников. Вершина — позиция, нормаль и uv во float, 32 байта. Сколько байт займут данные с индексами Uint16 и без индексов?',
  options: [
    { text: 'С индексами 840 (768 + 72), без индексов 1152', correct: true, explain: '24 · 32 = 768 байт вершин + 36 индексов · 2 = 72. Без индексов — 36 вершин · 32 = 1152. Экономия треть, и вершинный шейдер — 24 раза вместо 36.' },
    { text: 'С индексами 768, без индексов 1152', explain: 'Индексы тоже занимают место: 36 · 2 = 72 байта.' },
    { text: 'С индексами 328 (256 + 72): вершин у куба 8', explain: 'У куба 8 углов, но в каждом углу сходятся 3 грани с разными нормалями — для острых рёбер нужны 3 разные вершины.' },
    { text: 'Одинаково: видеокарта всё равно обработает 36 вершин', explain: 'Нет: с индексами вершинный шейдер не запускается повторно для одного номера, пока результат в кэше вершин.' },
  ],
});

export const modeCountQuiz = quiz({
  id: 'webgl-mode-count-quiz',
  level: 'J',
  question: 'Буфер на 6 вершин, drawArrays(mode, 0, 6). Сколько получится фигур в каждом режиме?',
  options: [
    { text: 'TRIANGLES — 2, TRIANGLE_STRIP — 4, TRIANGLE_FAN — 4, LINES — 3, LINE_STRIP — 5, LINE_LOOP — 6', correct: true, explain: 'Полоса и веер: каждая вершина после второй добавляет треугольник (n − 2). Ломаная — n − 1 отрезков, замкнутая — n.' },
    { text: 'TRIANGLES — 2, TRIANGLE_STRIP — 2, TRIANGLE_FAN — 2, LINES — 3, LINE_STRIP — 3, LINE_LOOP — 3', explain: 'Это ответ для «каждые 3 / 2 вершины — новая фигура»; полосы и веера переиспользуют вершины.' },
    { text: 'TRIANGLES — 2, TRIANGLE_STRIP — 6, TRIANGLE_FAN — 5, LINES — 3, LINE_STRIP — 6, LINE_LOOP — 6', explain: 'Первым двум вершинам полосы не хватает третьей — треугольников n − 2, не n.' },
  ],
});

export const divisorQuiz = quiz({
  id: 'webgl-divisor-quiz',
  level: 'M',
  question: 'drawArraysInstanced(TRIANGLES, 0, 3, 6). У aColor делитель 2, буфер цветов: [красный, зелёный, синий]. Какой цвет у экземпляра номер 5 (с нуля)?',
  options: [
    { text: 'Синий: элемент ⌊5 / 2⌋ = 2', correct: true, explain: 'С делителем d экземпляр i читает элемент ⌊i / d⌋: экземпляры 0–1 — красный, 2–3 — зелёный, 4–5 — синий. Элементов нужно ⌈6 / 2⌉ = 3 — ровно сколько есть.' },
    { text: 'Красный: 5 · 2 = 10, по кругу — 10 mod 3 = 1… нет, 0', explain: 'Делитель делит, а не умножает, и по кругу WebGL не ходит: чтение за концом — INVALID_OPERATION.' },
    { text: 'Зелёный: делитель 2 — каждый второй экземпляр', explain: '«Каждый второй» — верно, но про переход на следующий элемент: после 0–1 (красный) и 2–3 (зелёный) идут 4–5 — синий.' },
    { text: 'Ошибка: экземпляров 6, а цветов 3', explain: 'С делителем 2 цветов нужно 3 — их хватает. Ошибка была бы при делителе 1.' },
  ],
});
