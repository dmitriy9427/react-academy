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
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('LINK: ' + gl.getProgramInfoLog(program).trim());
  return program;
}
`;

/** Мини-библиотека матриц: формулы из 37/04–05, 16 чисел ПО СТОЛБЦАМ (элемент «строка r, столбец c» — m[c * 4 + r]). */
const MAT4 = `
const mat4 = {
  multiply(a, b) {                          // a · b: к вершине сначала применится b, потом a
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
        out[c * 4 + r] = s;
      }
    return out;
  },
  translation(x, y, z) {
    return new Float32Array([1, 0, 0, 0,   0, 1, 0, 0,   0, 0, 1, 0,   x, y, z, 1]);   // перенос — в элементах 12, 13, 14
  },
  rotationY(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return new Float32Array([c, 0, -s, 0,   0, 1, 0, 0,   s, 0, c, 0,   0, 0, 0, 1]);
  },
  rotationX(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return new Float32Array([1, 0, 0, 0,   0, c, s, 0,   0, -s, c, 0,   0, 0, 0, 1]);
  },
  perspective(fovY, aspect, near, far) {    // fovY в радианах; z в NDC: near → −1, far → +1
    const f = 1 / Math.tan(fovY / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0,   0, f, 0, 0,   0, 0, (far + near) * nf, -1,   0, 0, 2 * far * near * nf, 0]);
  },
  lookAt(eye, target, up = [0, 1, 0]) {     // view-матрица: строки — оси камеры, перенос — минус eye по этим осям
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const f = norm(sub(target, eye)), s = norm(cross(f, up)), u = cross(s, f);
    return new Float32Array([s[0], u[0], -f[0], 0,   s[1], u[1], -f[1], 0,   s[2], u[2], -f[2], 0,
                             -dot(s, eye), -dot(u, eye), dot(f, eye), 1]);
  },
};
`;

/** Куб со стороной 2: у каждой грани свой цвет, поэтому вершины не общие — 6 × 4 = 24 вершины и 36 индексов. */
const CUBE = `
function createCube(gl) {
  const faces = [
    // направление грани   цвет
    [[ 1, 0, 0], [1, 0.2, 0.2]],    // +x — красная
    [[-1, 0, 0], [0.2, 1, 1]],      // −x — голубая
    [[ 0, 1, 0], [0.2, 1, 0.2]],    // +y — зелёная
    [[ 0,-1, 0], [1, 0.2, 1]],      // −y — лиловая
    [[ 0, 0, 1], [0.2, 0.2, 1]],    // +z — синяя
    [[ 0, 0,-1], [1, 1, 0.2]],      // −z — жёлтая
  ];
  const data = [], index = [];
  faces.forEach(([n, color], f) => {
    const axis = n.findIndex((v) => v !== 0);
    const [ua, va] = [0, 1, 2].filter((a) => a !== axis);
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0];
      p[axis] = n[axis]; p[ua] = su; p[va] = sv;
      data.push(...p, ...color);                     // 6 float: x, y, z, r, g, b
    }
    index.push(f * 4, f * 4 + 1, f * 4 + 2,   f * 4, f * 4 + 2, f * 4 + 3);
  });
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);    // aPos
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);   // aColor
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  return { vao, count: index.length };
}
`;

/** Шейдеры куба: позиция через три матрицы, цвет грани — как есть. */
const CUBE_SHADERS = `
const vsSource = \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aColor;
uniform mat4 uModel, uView, uProjection;
out vec3 vColor;
void main() {
  vColor = aColor;
  gl_Position = uProjection * uView * uModel * vec4(aPos, 1.0);   // читается справа налево: M, потом V, потом P
}\`;
const fsSource = \`#version 300 es
precision highp float;
in vec3 vColor;
out vec4 color;
void main() { color = vec4(vColor, 1.0); }\`;
`;

/** Показать результат демо: зелёная или красная заливка + строка в консоли. */
const SIGNAL = `
  function showResult(ok, text) {
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(ok ? 0.2 : 0.7, ok ? 0.7 : 0.25, ok ? 0.35 : 0.2, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    console.log((ok ? '✓ ' : '✗ ') + text);
  }`;

/** Для тестов: цвет пикселя ≈ ожидаемому (±3 на канал). */
const NEAR = `
const near = (got, want) => want.every((v, i) => Math.abs(got[i] - v) <= 3);
`;

// ───────────────────────── песочницы ─────────────────────────

export const layoutPlay = playground({
  id: 'webgl-matrix-layout-play',
  title: 'Одна матрица переноса: по столбцам, «как на бумаге» и из DOMMatrix',
  env: 'webgl',
  size: [320, 160],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}
const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec2 aPos;
uniform mat4 uModel;
void main() { gl_Position = uModel * vec4(aPos, 0.0, 1.0); }\`, \`#version 300 es
precision highp float;
uniform vec3 uColor;
out vec4 color;
void main() { color = vec4(uColor, 1.0); }\`);
gl.useProgram(program);
const uModel = gl.getUniformLocation(program, 'uModel');
const uColor = gl.getUniformLocation(program, 'uColor');

const buf = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buf);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.25, -0.2,   0.25, -0.2,   0, 0.3]), gl.STATIC_DRAW);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(0);

// Перенос на (0.5, 0.25, 0). Так его пишут на бумаге — СТРОКАМИ, перенос в правом столбце:
const onPaper = [
  1, 0, 0, 0.5,
  0, 1, 0, 0.25,
  0, 0, 1, 0,
  0, 0, 0, 1,
];
// Так его ждёт WebGL — СТОЛБЦАМИ: сначала первый столбец, потом второй… Перенос — элементы 12, 13, 14.
const columns = new Float32Array([1, 0, 0, 0,   0, 1, 0, 0,   0, 0, 1, 0,   0.5, 0.25, 0, 1]);
// DOMMatrix браузера хранит так же — toFloat32Array() можно отдавать в uniformMatrix4fv как есть:
const dom = new DOMMatrix().translate(0.5, 0.25, 0).toFloat32Array();
console.log('по столбцам: ' + Array.from(columns).join(', '));
console.log('DOMMatrix:   ' + Array.from(dom).join(', '));
console.log('на бумаге:   ' + onPaper.join(', '));

const half = canvas.width / 2;
gl.clearColor(0.1, 0.11, 0.14, 1);
gl.clear(gl.COLOR_BUFFER_BIT);

// Слева: правильно — по столбцам. Треугольник уехал вправо и вверх (серый — где он был до переноса).
gl.viewport(0, 0, half, canvas.height);
gl.uniformMatrix4fv(uModel, false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]));
gl.uniform3f(uColor, 0.3, 0.3, 0.35);
gl.drawArrays(gl.TRIANGLES, 0, 3);
gl.uniformMatrix4fv(uModel, false, dom);
gl.uniform3f(uColor, 0.3, 0.8, 0.45);
gl.drawArrays(gl.TRIANGLES, 0, 3);

// Справа: 🐞 «как на бумаге» с transpose = false. Видеокарта прочла строки как столбцы:
// перенос попал в нижнюю строку и стал частью w → треугольник не сдвинулся, а сжался и перекосился.
gl.viewport(half, 0, half, canvas.height);
gl.uniformMatrix4fv(uModel, false, new Float32Array(onPaper));
gl.uniform3f(uColor, 0.9, 0.35, 0.3);
gl.drawArrays(gl.TRIANGLES, 0, 3);
// Попробуй: transpose = true — в WebGL 2 так можно (в WebGL 1 — INVALID_VALUE), и правая половина станет как левая.
// gl.uniformMatrix4fv(uModel, true, new Float32Array(onPaper));
console.log('слева — по столбцам (зелёный), справа — по строкам без transpose (красный)');
`,
});

export const perspInterpPlay = playground({
  id: 'webgl-perspective-interp-play',
  title: 'Почему делить на w должна видеокарта: шахматный пол с делением и без',
  env: 'webgl',
  size: [320, 160],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${MAT4}
const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec2 aUv;
uniform mat4 uViewProjection;
uniform bool uDivideInShader;
out vec2 vUv;
void main() {
  vUv = aUv;
  vec4 clip = uViewProjection * vec4(aPos, 1.0);
  // Деление «своими руками»: x, y, z уже поделены, w = 1 → видеокарте больше нечего учитывать при интерполяции.
  gl_Position = uDivideInShader ? vec4(clip.xyz / clip.w, 1.0) : clip;
}\`, \`#version 300 es
precision highp float;
in vec2 vUv;
out vec4 color;
void main() {
  vec2 cell = floor(vUv * 8.0);                              // 8 × 8 клеток
  float c = mod(cell.x + cell.y, 2.0);
  color = vec4(mix(vec3(0.15), vec3(0.9, 0.85, 0.7), c), 1.0);
}\`);
gl.useProgram(program);

// Пол: квадрат 4 × 12 на y = 0, от z = 2 (близко) до z = −10 (далеко). uv от 0 до 1.
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
//  x    y   z     u  v
   -2,  0,  2,    0, 0,
    2,  0,  2,    1, 0,
    2,  0, -10,   1, 1,
   -2,  0,  2,    0, 0,
    2,  0, -10,   1, 1,
   -2,  0, -10,   0, 1,
]), gl.STATIC_DRAW);
gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
gl.enableVertexAttribArray(0);
gl.enableVertexAttribArray(1);

const half = canvas.width / 2;
const vp = mat4.multiply(
  mat4.perspective(Math.PI / 3, half / canvas.height, 0.1, 50),
  mat4.lookAt([0, 1.2, 3], [0, 0, -2]),
);
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uViewProjection'), false, vp);
const uDivide = gl.getUniformLocation(program, 'uDivideInShader');

gl.clearColor(0.35, 0.5, 0.7, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
// Слева: gl_Position = clip, делит видеокарта — клетки к горизонту сжимаются, линии прямые.
gl.viewport(0, 0, half, canvas.height);
gl.uniform1i(uDivide, 0);
gl.drawArrays(gl.TRIANGLES, 0, 6);
// Справа: поделили в шейдере — те же вершины на тех же местах, но клетки «поплыли» и диагональ квадрата видна изломом.
gl.viewport(half, 0, half, canvas.height);
gl.uniform1i(uDivide, 1);
gl.drawArrays(gl.TRIANGLES, 0, 6);
console.log('слева: делит видеокарта (перспективно-правильная интерполяция), справа: делим сами (линейная по экрану)');
`,
});

export const depthPlay = playground({
  id: 'webgl-depth-play',
  title: 'Тест глубины: порядок рисования против z',
  env: 'webgl',
  size: [320, 160],
  pixelated: true,
  code: `
const gl = canvas.getContext('webgl2');      // { depth: true } — по умолчанию буфер глубины ЕСТЬ
${HELPERS}
const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec3 aPos;          // сразу clip space с w = 1: z от −1 (ближе) до +1 (дальше)
void main() { gl_Position = vec4(aPos, 1.0); }\`, \`#version 300 es
precision highp float;
uniform vec3 uColor;
out vec4 color;
void main() { color = vec4(uColor, 1.0); }\`);
gl.useProgram(program);
const uColor = gl.getUniformLocation(program, 'uColor');

// Три квадрата внахлёст. z: красный −0.5 (ближе всех), зелёный 0, синий 0.5 (дальше всех).
const quad = (x, y, z) => [x - 0.45, y - 0.45, z,  x + 0.45, y - 0.45, z,  x + 0.45, y + 0.45, z,
                           x - 0.45, y - 0.45, z,  x + 0.45, y + 0.45, z,  x - 0.45, y + 0.45, z];
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
  ...quad(-0.3, 0.2, -0.5), ...quad(0, -0.05, 0), ...quad(0.3, -0.3, 0.5),
]), gl.STATIC_DRAW);
gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(0);
const COLORS = [[0.9, 0.3, 0.3], [0.3, 0.85, 0.4], [0.3, 0.45, 0.95]];

// Что стоит по умолчанию:
const names = { [gl.LESS]: 'LESS', [gl.LEQUAL]: 'LEQUAL', [gl.GREATER]: 'GREATER', [gl.ALWAYS]: 'ALWAYS' };
console.log('буфер глубины: ' + gl.getParameter(gl.DEPTH_BITS) + ' бита, DEPTH_TEST включён: ' + gl.isEnabled(gl.DEPTH_TEST) +
  ', depthFunc: ' + names[gl.getParameter(gl.DEPTH_FUNC)] + ', clearDepth: ' + gl.getParameter(gl.DEPTH_CLEAR_VALUE));

// Попробуй: FUNC = gl.GREATER (выигрывает дальний — но при clearDepth 1 не пройдёт никто: поставь CLEAR_DEPTH = 0).
const FUNC = gl.LESS;
const CLEAR_DEPTH = 1;

function drawAll() {
  for (let i = 0; i < 3; i++) {                // порядок: красный, зелёный, синий — ближний первым
    gl.uniform3fv(uColor, COLORS[i]);
    gl.drawArrays(gl.TRIANGLES, i * 6, 6);
  }
}
const half = canvas.width / 2;
gl.clearColor(0.1, 0.11, 0.14, 1);
gl.clearDepth(CLEAR_DEPTH);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

// Слева: тест выключен — «алгоритм художника»: кто нарисован позже, тот и сверху. Синий (дальний) закрыл всех.
gl.viewport(0, 0, half, canvas.height);
gl.disable(gl.DEPTH_TEST);
drawAll();
// Справа: тест включён — пиксель пишется, только если его z меньше записанного. Красный сверху, порядок не важен.
gl.viewport(half, 0, half, canvas.height);
gl.enable(gl.DEPTH_TEST);
gl.depthFunc(FUNC);
drawAll();
console.log('слева DEPTH_TEST выключен, справа включён');
`,
});

export const cubePlay = playground({
  id: 'webgl-cubes-play',
  title: 'Три вращающихся куба: своя модельная матрица у каждого, общая камера',
  env: 'webgl',
  size: [320, 200],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${MAT4}${CUBE}${CUBE_SHADERS}
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
const loc = {
  model: gl.getUniformLocation(program, 'uModel'),
  view: gl.getUniformLocation(program, 'uView'),
  projection: gl.getUniformLocation(program, 'uProjection'),
};
const cube = createCube(gl);
gl.enable(gl.DEPTH_TEST);                       // без этого дальние грани рисуются поверх ближних

// Камера общая: её матрицы считаются раз в кадр (а проекция — только при смене размера).
const projection = mat4.perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 100);
const view = mat4.lookAt([0, 2.5, 9], [0, 0, 0]);
gl.uniformMatrix4fv(loc.projection, false, projection);
gl.uniformMatrix4fv(loc.view, false, view);

const objects = [
  { x: -3, speed: 1.0, size: 0.8 },
  { x: 0, speed: -0.6, size: 1.0 },
  { x: 3, speed: 1.7, size: 0.6 },
];

function frame(time) {
  const t = time / 1000;
  gl.clearColor(0.08, 0.09, 0.12, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);   // глубину чистим КАЖДЫЙ кадр, вместе с цветом
  gl.bindVertexArray(cube.vao);
  for (const o of objects) {
    const s = o.size;
    const scale = new Float32Array([s, 0, 0, 0,  0, s, 0, 0,  0, 0, s, 0,  0, 0, 0, 1]);
    // M = T · Ry · Rx · S: сначала масштаб, потом повороты, потом перенос на место
    const model = mat4.multiply(mat4.translation(o.x, 0, 0),
      mat4.multiply(mat4.rotationY(t * o.speed), mat4.multiply(mat4.rotationX(t * o.speed * 0.7), scale)));
    gl.uniformMatrix4fv(loc.model, false, model);       // меняется только модельная — один uniform на объект
    gl.drawElements(gl.TRIANGLES, cube.count, gl.UNSIGNED_SHORT, 0);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Одна вершина среднего куба в кадре 0 — те же шаги, что в визуализации урока:
const v = [1, 1, 1, 1];
const mul = (m, p) => [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * p[3]);
const clip = mul(projection, mul(view, v));
const fmt = (a) => a.map((n) => +n.toFixed(3)).join(', ');
console.log('clip = (' + fmt(clip) + '), NDC = (' + fmt(clip.slice(0, 3).map((n) => n / clip[3])) + ')');
`,
});

// ───────────────────────── задачи ─────────────────────────

const DEMO_MULTIPLY = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    const T = new Float32Array([1, 0, 0, 0,  0, 1, 0, 0,  0, 0, 1, 0,  1, 0, 0, 1]);    // перенос на (1, 0, 0)
    const R = new Float32Array([0, 0, -1, 0,  0, 1, 0, 0,  1, 0, 0, 0,  0, 0, 0, 1]);   // поворот на 90° вокруг y
    const m = Array.from(multiply(T, R));
    console.log('T · Ry(90°) = [' + m.map((v) => +v.toFixed(4)).join(', ') + ']');
    const want = [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1];
    showResult(want.every((v, i) => Math.abs(v - m[i]) < 1e-6), 'ждём [' + want.join(', ') + '] — пример из урока');
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const mat4Multiply = exercise({
  id: 'webgl-mat4-multiply',
  title: 'multiply: произведение матриц 4×4, хранящихся по столбцам',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_MULTIPLY,
  starter: `
const gl = canvas.getContext('webgl2');

// a, b — матрицы 4×4: Float32Array из 16 чисел ПО СТОЛБЦАМ.
// Элемент «строка r, столбец c» лежит в m[c * 4 + r].
// Вернуть НОВЫЙ Float32Array(16) — произведение a · b (к вершине сначала применится b, потом a).
// Элемент (r, c) результата = строка r матрицы a, умноженная на столбец c матрицы b:
//   сумма по k от 0 до 3:  a(r, k) · b(k, c)
function multiply(a, b) {
  const out = new Float32Array(16);
  // TODO
  return out;
}
`,
  solution: `
const gl = canvas.getContext('webgl2');

function multiply(a, b) {
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) {
    for (let r = 0; r < 4; r++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k];   // a(r, k) · b(k, c)
      out[c * 4 + r] = sum;
    }
  }
  return out;
}
`,
  tests: `
const I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const T = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 2, 3, 1]);        // перенос (1, 2, 3)
const S = new Float32Array([2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 0, 0, 0, 1]);        // масштаб (2, 3, 4)
const R = new Float32Array([0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1]);      // поворот 90° вокруг y
const apply = (m, p) => [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * p[3]);
const close = (got, want) => expect(Array.from(got).map((v) => +v.toFixed(5))).toEqual(want);

it('возвращает новый Float32Array из 16 чисел и не меняет аргументы', () => {
  const a = new Float32Array(T), b = new Float32Array(S);
  const m = multiply(a, b);
  expect(m).toBeInstanceOf(Float32Array);
  expect(m.length).toBe(16);
  expect(m).not.toBe(a);
  expect(m).not.toBe(b);
  expect(Array.from(a)).toEqual(Array.from(T));
  expect(Array.from(b)).toEqual(Array.from(S));
});
it('I · M = M · I = M', () => {
  close(multiply(I, T), Array.from(T));
  close(multiply(T, I), Array.from(T));
});
it('T · S: сначала масштаб, потом перенос — перенос остаётся в элементах 12, 13, 14', () => {
  close(multiply(T, S), [2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 1, 2, 3, 1]);
});
it('S · T: перенос тоже масштабируется — (2, 6, 12)', () => {
  close(multiply(S, T), [2, 0, 0, 0, 0, 3, 0, 0, 0, 0, 4, 0, 2, 6, 12, 1]);
});
it('пример урока: T(1,0,0) · Ry(90°) переводит (1, 1, 1) в (2, 1, −1)', () => {
  const T1 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 1]);
  const m = multiply(T1, R);
  close(m, [0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1]);
  expect(apply(m, [1, 1, 1, 1]).map((v) => +v.toFixed(5))).toEqual([2, 1, -1, 1]);
});
it('произвольные матрицы: (a · b) · v = a · (b · v)', () => {
  const a = new Float32Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
  const b = new Float32Array([2, 0, 1, 0, 0, 1, 0, 3, 1, 0, 2, 0, 0, 4, 0, 1]);
  const v = [1, -2, 3, 1];
  expect(apply(multiply(a, b), v)).toEqual(apply(a, apply(b, v)));
  expect(apply(multiply(b, a), v)).not.toEqual(apply(multiply(a, b), v));
});
`,
  walkthrough: {
    steps: [
      { title: 'Где элемент', text: 'Матрица хранится **по столбцам**: первые четыре числа — столбец 0, следующие четыре — столбец 1. Значит, элемент «строка r, столбец c» лежит в `m[c * 4 + r]`. Перенос (правый столбец на бумаге) — элементы 12, 13, 14.' },
      { title: 'Формула', text: 'Элемент (r, c) произведения — «строка r левой матрицы, умноженная на столбец c правой»: сумма `a(r, k) · b(k, c)` по k от 0 до 3. Переводим в индексы: `a(r, k)` → `a[k * 4 + r]`, `b(k, c)` → `b[c * 4 + k]`.' },
      { title: 'Три цикла', text: 'Внешние циклы — по столбцу и строке результата, внутренний — сумма. 4 × 4 × 4 = 64 умножения.', code: `for (let c = 0; c < 4; c++)\n  for (let r = 0; r < 4; r++) {\n    let sum = 0;\n    for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k];\n    out[c * 4 + r] = sum;\n  }` },
      { title: 'Порядок', text: '`multiply(T, S)` — «сначала масштаб, потом перенос»: при умножении на вершину справа первой работает правая матрица. Поэтому в шейдере `uProjection * uView * uModel * pos` модельная стоит ближе всех к вершине.' },
    ],
    mistakes: [
      'Перепутать индексы и взять `a[r * 4 + k]` — это формула для хранения по строкам: получится `aᵀ · bᵀ` в другом порядке, и перенос окажется не там.',
      'Писать результат в `a` прямо в цикле: следующие элементы прочитают уже испорченные числа. Нужен отдельный `out` (или копия входа — как в 🔧-задаче этого урока).',
      'Считать, что `multiply(a, b)` = `multiply(b, a)`: матрицы не коммутируют, тест «S · T» это ловит.',
    ],
  },
  hints: [
    'Сначала выпиши, где лежит элемент (r, c): `m[c * 4 + r]`.',
    'out(r, c) = a(r, 0)·b(0, c) + a(r, 1)·b(1, c) + a(r, 2)·b(2, c) + a(r, 3)·b(3, c).',
    'Три вложенных цикла: c, r — по результату, k — сумма.',
  ],
});

const ROW_SCENE = `
const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec2 aPos;
uniform mat4 uModel;
void main() { gl_Position = uModel * vec4(aPos, 0.0, 1.0); }\`, \`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(1.0, 0.6, 0.2, 1.0); }\`);
gl.useProgram(program);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.25, -0.2,   0.25, -0.2,   0, 0.3]), gl.STATIC_DRAW);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(0);
`;

export const rowMajorBug = exercise({
  id: 'webgl-row-major-bug',
  title: 'Перенос не сработал: треугольник остался в центре и перекосился',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${ROW_SCENE}
// Треугольник у центра надо сдвинуть на (0.5, 0.25): вправо и вверх.
// Матрица переноса записана так, как её учили писать в учебнике.
const model = new Float32Array([
  1, 0, 0, 0.5,
  0, 1, 0, 0.25,
  0, 0, 1, 0,
  0, 0, 0, 1,
]);
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uModel'), false, model);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${ROW_SCENE}
// WebGL читает 16 чисел ПО СТОЛБЦАМ: первые четыре — первый столбец. Перенос — в элементах 12, 13, 14.
const model = new Float32Array([
  1, 0, 0, 0,        // столбец 0
  0, 1, 0, 0,        // столбец 1
  0, 0, 1, 0,        // столбец 2
  0.5, 0.25, 0, 1,   // столбец 3: перенос
]);
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uModel'), false, model);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  tests: `
const lit = (x, y) => pixel(x, y)[0] > 128;
it('треугольник сдвинут вправо и вверх: его середина — около пикселя (48, 36)', () => {
  expect(lit(48, 36)).toBe(true);
  expect(lit(44, 36)).toBe(true);
  expect(lit(52, 36)).toBe(true);
});
it('в центре холста треугольника больше нет', () => {
  expect(lit(32, 32)).toBe(false);
  expect(lit(30, 30)).toBe(false);
});
it('форма не искажена: у основания (строка 34) ширина около 15 пикселей', () => {
  let n = 0;
  for (let x = 0; x < 64; x++) if (lit(x, 34)) n++;
  expect(Math.abs(n - 15)).toBeLessThanOrEqual(2);
});
it('без ошибок WebGL', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'Треугольник остался в центре, а вершины съехали к середине неодинаково — фигура перекошена. Ошибок в журнале нет: 16 чисел — правильная длина, видеокарта честно их приняла.' },
      { title: 'Как видеокарта прочла числа', text: 'WebGL считает, что первые четыре числа — **столбец** 0. Значит, «0.5» и «0.25» попали в нижнюю строку матрицы, а правый столбец стал `(0, 0, 0, 1)`. Нижняя строка отвечает за w: `w′ = 0.5·x + 0.25·y + 1`. Переноса нет, зато каждая вершина поделилась на своё w — отсюда перекос.' },
      { title: 'Исправление 1: записать по столбцам', text: 'Перенос — в элементах 12, 13, 14, как в `DOMMatrix.toFloat32Array()`, gl-matrix и `Matrix4.elements` Three.js.', code: 'const model = new Float32Array([1, 0, 0, 0,  0, 1, 0, 0,  0, 0, 1, 0,  0.5, 0.25, 0, 1]);' },
      { title: 'Исправление 2: transpose = true', text: 'В WebGL 2 третий аргумент `uniformMatrix4fv` может быть `true` — видеокарта сама транспонирует. В WebGL 1 это `INVALID_VALUE`, поэтому библиотеки по привычке хранят по столбцам и всегда передают `false`.', code: "gl.uniformMatrix4fv(loc, true, model);   // только WebGL 2" },
    ],
    mistakes: [
      'Переставить множители в шейдере на `vec4(...) * uModel` — сработает (вектор-строка на матрицу = транспонированная матрица на вектор), но теперь шейдер читается не так, как все остальные, а следующая матрица в цепочке сломается.',
      'Положить перенос в элементы 3, 7, 11 «потому что это последний столбец» — это последний столбец только при хранении по строкам.',
    ],
  },
  hints: [
    'В каком порядке WebGL читает 16 чисел матрицы — по строкам или по столбцам?',
    'Посмотри на матрицу так, как её видит видеокарта: первые 4 числа — это столбец. Куда попали 0.5 и 0.25?',
    'Перенос в матрице «по столбцам» лежит в элементах 12, 13, 14.',
  ],
});

const DEMO_ORTHO = `
{ // ── демо для превью (тесты его не видят) ──
  try {
    const W = canvas.width, H = canvas.height;
    const prog = createProgram(gl, \`#version 300 es
layout(location = 0) in vec2 aPos;
uniform mat4 uProjection;
void main() { gl_Position = uProjection * vec4(aPos, 0.0, 1.0); }\`, \`#version 300 es
precision highp float;
uniform vec3 uColor;
out vec4 color;
void main() { color = vec4(uColor, 1.0); }\`);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uProjection'), false, ortho(0, W, 0, H, -1, 1));
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    const rect = (x, y, w, h) => [x, y, x + w, y, x + w, y + h, x, y, x + w, y + h, x, y + h];
    // прямоугольники в ПИКСЕЛЯХ: (8, 8) 16×32, (32, 40) 24×16, полоса во всю ширину на y = 0..4
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...rect(8, 8, 16, 32), ...rect(32, 40, 24, 16), ...rect(0, 0, W, 4)]), gl.STATIC_DRAW);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);
    gl.clearColor(0.1, 0.11, 0.14, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const colors = [[0.95, 0.6, 0.2], [0.3, 0.7, 0.95], [0.4, 0.85, 0.4]];
    colors.forEach((c, i) => { gl.uniform3fv(gl.getUniformLocation(prog, 'uColor'), c); gl.drawArrays(gl.TRIANGLES, i * 6, 6); });
    console.log('три прямоугольника в пикселях: (8, 8) 16×32, (32, 40) 24×16 и полоса 4 пикселя внизу');
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const orthoMatrix = exercise({
  id: 'webgl-ortho-matrix',
  title: 'ortho: рисовать в пикселях через ортографическую проекцию',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_ORTHO,
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
// Ортографическая проекция: коробка [left, right] × [bottom, top] × [−near, −far] (камера смотрит вдоль −z)
// превращается в куб NDC [−1, 1]³. Перспективы нет: w остаётся 1.
//   x: left → −1, right → +1         y: bottom → −1, top → +1
//   z: −near → −1, −far → +1         (как у perspective: ближняя плоскость — минус единица)
// Вернуть Float32Array(16) ПО СТОЛБЦАМ (перенос — в элементах 12, 13, 14).
function ortho(left, right, bottom, top, near, far) {
  // TODO
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
function ortho(left, right, bottom, top, near, far) {
  const sx = 2 / (right - left);
  const sy = 2 / (top - bottom);
  const sz = -2 / (far - near);               // минус: z = −near → −1, z = −far → +1
  return new Float32Array([
    sx, 0, 0, 0,
    0, sy, 0, 0,
    0, 0, sz, 0,
    -(right + left) / (right - left), -(top + bottom) / (top - bottom), -(far + near) / (far - near), 1,
  ]);
}
`,
  tests: `
const apply = (m, p) => [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * p[3]);
const round = (a) => a.map((v) => +v.toFixed(5) + 0);   // + 0 превращает −0 в 0
it('возвращает Float32Array из 16 чисел', () => {
  const m = ortho(0, 64, 0, 64, -1, 1);
  expect(m).toBeInstanceOf(Float32Array);
  expect(m.length).toBe(16);
});
it('ortho(0, 64, 0, 64, −1, 1): масштаб 2/64, перенос −1 в элементах 12 и 13', () => {
  expect(round(Array.from(ortho(0, 64, 0, 64, -1, 1)))).toEqual([0.03125, 0, 0, 0, 0, 0.03125, 0, 0, 0, 0, -1, 0, -1, -1, 0, 1]);
});
it('углы коробки переходят в углы куба NDC, w = 1', () => {
  const m = ortho(-4, 6, 10, 30, 1, 11);
  expect(round(apply(m, [-4, 10, -1, 1]))).toEqual([-1, -1, -1, 1]);
  expect(round(apply(m, [6, 30, -11, 1]))).toEqual([1, 1, 1, 1]);
  expect(round(apply(m, [1, 20, -6, 1]))).toEqual([0, 0, 0, 1]);
});
it('на видеокарте: прямоугольник 8..24 × 8..40 в пикселях закрашивает ровно эти пиксели', () => {
  const prog = createProgram(gl, \`#version 300 es
layout(location = 0) in vec2 aPos;
uniform mat4 uProjection;
void main() { gl_Position = uProjection * vec4(aPos, 0.0, 1.0); }\`, \`#version 300 es
precision highp float; out vec4 c; void main() { c = vec4(1.0); }\`);
  gl.useProgram(prog);
  gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uProjection'), false, ortho(0, 64, 0, 64, -1, 1));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([8, 8, 24, 8, 24, 40, 8, 8, 24, 40, 8, 40]), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  const on = (x, y) => pixel(x, y)[0] === 255;
  expect([on(8, 8), on(23, 8), on(8, 39), on(23, 39), on(16, 20)]).toEqual([true, true, true, true, true]);
  expect([on(7, 20), on(24, 20), on(16, 7), on(16, 40)]).toEqual([false, false, false, false]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Одна ось', text: 'Нужна функция вида `x′ = a·x + b`, где `left → −1`, `right → +1`. Длина отрезка `right − left` должна стать 2: `a = 2 / (right − left)`. Середина `(left + right) / 2` должна стать 0: `b = −(right + left) / (right − left)`. Проверка на 0..64: `a = 1/32`, `b = −1`; x = 64 → 2 − 1 = 1.' },
      { title: 'Ось z с минусом', text: 'Камера смотрит вдоль −z, видимое лежит при z от −near до −far. Хотим `−near → −1`, `−far → +1`: коэффициент `−2 / (far − near)` (знак переворачивает ось), сдвиг `−(far + near) / (far − near)`.' },
      { title: 'В матрицу', text: 'Коэффициенты — на диагональ, сдвиги — в правый столбец, то есть в элементы 12, 13, 14. Нижняя строка `(0, 0, 0, 1)`: w = 1, делить нечего — вот почему размер не зависит от расстояния.', code: 'return new Float32Array([sx, 0, 0, 0,  0, sy, 0, 0,  0, 0, sz, 0,  tx, ty, tz, 1]);' },
      { title: 'Зачем на практике', text: '`ortho(0, width, 0, height, −1, 1)` — «рисовать в пикселях»: интерфейс поверх 3D, 2D-игры, текст. Ещё — камера теней от солнца, изометрия, виды «сверху/спереди» в редакторах. В Three.js — `OrthographicCamera` и `Matrix4.makeOrthographic`.' },
    ],
    mistakes: [
      'Забыть минус у z: ближняя плоскость окажется на +1, и тест глубины будет выигрывать дальний.',
      'Положить сдвиги в элементы 3, 7, 11 — это нижняя строка, она уйдёт в w.',
      'Ждать, что y пикселей идёт сверху вниз, как в CSS: в WebGL y = 0 — низ холста (как в `readPixels`). Для «как в CSS» поменяй местами bottom и top: `ortho(0, W, H, 0, …)`.',
    ],
  },
  hints: [
    'Для каждой оси найди a и b в `x′ = a·x + b` из двух условий: left → −1 и right → +1.',
    'z: видимое — от −near до −far. Значит, коэффициент отрицательный.',
    'Диагональ — 2/(r−l), 2/(t−b), −2/(f−n); сдвиги — в элементы 12, 13, 14.',
  ],
});

const ASPECT_SCENE = `
const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec3 aPos;
uniform mat4 uViewProjection;
void main() { gl_Position = uViewProjection * vec4(aPos, 1.0); }\`, \`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(0.3, 0.8, 0.5, 1.0); }\`);
gl.useProgram(program);
// Квадрат 2 × 2 в плоскости z = 0
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 0,  1, -1, 0,  1, 1, 0,  -1, -1, 0,  1, 1, 0,  -1, 1, 0]), gl.STATIC_DRAW);
gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(0);
const view = mat4.lookAt([0, 0, 4], [0, 0, 0]);
`;

export const aspectBug = exercise({
  id: 'webgl-aspect-bug',
  title: 'Квадрат на широком холсте вышел прямоугольником',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [96, 48],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}${ASPECT_SCENE}
// Холст 96 × 48. Квадрат 2 × 2 перед камерой должен быть квадратным и на экране.
const projection = mat4.perspective(Math.PI / 4, 1, 0.1, 100);
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uViewProjection'), false, mat4.multiply(projection, view));

gl.clearColor(0.1, 0.11, 0.14, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.drawArrays(gl.TRIANGLES, 0, 6);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}${ASPECT_SCENE}
// aspect — отношение сторон буфера кадра, в который рисуем (а он совпадает с viewport): 96 / 48 = 2.
const aspect = gl.drawingBufferWidth / gl.drawingBufferHeight;
const projection = mat4.perspective(Math.PI / 4, aspect, 0.1, 100);
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uViewProjection'), false, mat4.multiply(projection, view));

gl.clearColor(0.1, 0.11, 0.14, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.drawArrays(gl.TRIANGLES, 0, 6);
`,
  tests: `
const lit = (x, y) => pixel(x, y)[1] > 150;
const widthAt = (y) => { let n = 0; for (let x = 0; x < 96; x++) if (lit(x, y)) n++; return n; };
const heightAt = (x) => { let n = 0; for (let y = 0; y < 48; y++) if (lit(x, y)) n++; return n; };
it('квадрат по центру', () => {
  expect(lit(48, 24)).toBe(true);
  expect(lit(2, 24)).toBe(false);
});
it('высота — около 29 пикселей: tan(22.5°) у fov 45° на расстоянии 4', () => {
  expect(Math.abs(heightAt(48) - 29)).toBeLessThanOrEqual(1);
});
it('ширина равна высоте — квадрат остался квадратом', () => {
  expect(Math.abs(widthAt(24) - heightAt(48))).toBeLessThanOrEqual(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'Высота квадрата правильная (около 29 пикселей), а ширина вдвое больше — 58. Холст вдвое шире, чем выше.' },
      { title: 'Откуда', text: 'NDC — квадрат [−1, 1] × [−1, 1], а растягивается он на прямоугольник 96 × 48: единица по x — 48 пикселей, по y — 24. Чтобы квадрат остался квадратом, x надо заранее сжать в `aspect = 96 / 48 = 2` раза. Это и делает элемент `[0] = f / aspect` матрицы перспективы, но мы передали `aspect = 1`.' },
      { title: 'Исправление', text: 'Брать отношение сторон того, куда рисуем: буфера кадра (или текущего viewport). В браузере при ресайзе — пересчитывать проекцию вместе с `viewport` (урок 05).', code: 'const aspect = gl.drawingBufferWidth / gl.drawingBufferHeight;' },
      { title: 'Где это в Three.js', text: 'Тот же баг: поменяли размер окна, но не сделали `camera.aspect = w / h; camera.updateProjectionMatrix()`. R3F делает это сам при ресайзе холста.' },
    ],
    mistakes: [
      'Брать `canvas.clientWidth / clientHeight` для буфера, у которого другой размер, или считать aspect один раз при старте — после ресайза картинка поплывёт.',
      'Чинить, растягивая модель по y: квадрат станет квадратным только в этом окне.',
    ],
  },
  hints: [
    'Измерь: какая сторона неправильная — ширина или высота?',
    'Какой аргумент `perspective` отвечает за отношение сторон экрана?',
    'Размер буфера кадра — `gl.drawingBufferWidth` и `gl.drawingBufferHeight`.',
  ],
});

const CUBE_SCENE_HEAD = `
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
const cube = createCube(gl);
`;

export const depthCube = exercise({
  id: 'webgl-depth-cube',
  title: 'Куб: три матрицы в шейдер и тест глубины',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}${CUBE}
const vsSource = \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aColor;
uniform mat4 uModel, uView, uProjection;
out vec3 vColor;
void main() {
  vColor = aColor;
  gl_Position = vec4(aPos, 1.0);      // TODO 1: провести вершину через три матрицы
}\`;
const fsSource = \`#version 300 es
precision highp float;
in vec3 vColor;
out vec4 color;
void main() { color = vec4(vColor, 1.0); }\`;
${CUBE_SCENE_HEAD}
// Куб повёрнут на 0.5 рад вокруг y и на 0.4 рад вокруг x; камера в (0, 0, 5) смотрит в центр.
const model = mat4.multiply(mat4.rotationY(0.5), mat4.rotationX(0.4));
const view = mat4.lookAt([0, 0, 5], [0, 0, 0]);
const projection = mat4.perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 100);
// TODO 2: отдать model, view, projection в uniform uModel, uView, uProjection

// TODO 3: включить тест глубины

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);         // TODO 4: чистить и глубину
gl.drawElements(gl.TRIANGLES, cube.count, gl.UNSIGNED_SHORT, 0);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}${CUBE}${CUBE_SHADERS}${CUBE_SCENE_HEAD}
const model = mat4.multiply(mat4.rotationY(0.5), mat4.rotationX(0.4));
const view = mat4.lookAt([0, 0, 5], [0, 0, 0]);
const projection = mat4.perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 100);
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uModel'), false, model);
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uView'), false, view);
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uProjection'), false, projection);

gl.enable(gl.DEPTH_TEST);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
gl.drawElements(gl.TRIANGLES, cube.count, gl.UNSIGNED_SHORT, 0);
`,
  tests: `${NEAR}
const BLUE = [51, 51, 255], GREEN = [51, 255, 51], CYAN = [51, 255, 255], BLACK = [0, 0, 0];
it('куб в центре и не во весь экран: углы холста чёрные', () => {
  expect(near(pixel(1, 1), BLACK)).toBe(true);
  expect(near(pixel(62, 62), BLACK)).toBe(true);
  expect(near(pixel(32, 32), BLACK)).toBe(false);
});
it('видны три ближние грани: синяя (+z) в середине, зелёная (+y) сверху, голубая (−x) слева', () => {
  expect(near(pixel(36, 30), BLUE)).toBe(true);
  expect(near(pixel(36, 47), GREEN)).toBe(true);
  expect(near(pixel(18, 30), CYAN)).toBe(true);
});
it('матрицы — через uniformMatrix4fv, тест глубины включён, глубина очищена', () => {
  expect(glCalls('uniformMatrix4fv').length).toBeGreaterThanOrEqual(3);
  expect(gl.isEnabled(gl.DEPTH_TEST)).toBe(true);
  expect(glCalls('clear').some((c) => c.args.includes('DEPTH_BUFFER_BIT'))).toBe(true);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Шейдер', text: 'Вершина умножается справа налево: сначала модельная (куб — в мир), потом видовая (мир — к камере), потом проекция. Порядок множителей в GLSL — тот же, что на бумаге.', code: 'gl_Position = uProjection * uView * uModel * vec4(aPos, 1.0);' },
      { title: 'Матрицы', text: '`uniformMatrix4fv(location, false, Float32Array(16))`: `false` — «не транспонировать», данные уже по столбцам. Uniform пишется в текущую программу (урок 05), поэтому — после `useProgram`.', code: "gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uModel'), false, model);" },
      { title: 'Глубина', text: 'Без теста грани рисуются в порядке индексов: последней идёт −z (жёлтая, задняя) и закрывает переднюю. `enable(DEPTH_TEST)` — пиксель пишется, только если его глубина меньше уже записанной. Буфер глубины есть по умолчанию (`depth: true`), но тест по умолчанию выключен.', code: 'gl.enable(gl.DEPTH_TEST);' },
      { title: 'Очистка', text: 'В буфере глубины нужна «бесконечность» — 1.0 (`clearDepth` по умолчанию). Её кладёт `clear` с битом `DEPTH_BUFFER_BIT`.', code: 'gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);' },
    ],
    mistakes: [
      'Написать `uModel * uView * uProjection * pos` — порядок «как читается слева направо» превращает вершину в мусор: проекция применится первой.',
      'Включить тест, но не очистить глубину: в первом кадре после создания контекста буфер чистый, а со второго кадра — нет (следующая задача).',
      'Создать контекст с `{ depth: false }` и удивляться, что тест не работает: буфера нет, `DEPTH_BITS` = 0, `enable` проходит без ошибки и ничего не делает.',
    ],
  },
  hints: [
    'В шейдере: матрицы слева от вектора, порядок P · V · M.',
    'Три вызова `gl.uniformMatrix4fv(location, false, матрица)`.',
    '`gl.enable(gl.DEPTH_TEST)` и `gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)`.',
  ],
});

const SPIN_SCENE = `
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
const cube = createCube(gl);
const uModel = gl.getUniformLocation(program, 'uModel');
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uView'), false, mat4.lookAt([0, 0, 5], [0, 0, 0]));
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uProjection'), false,
  mat4.perspective(Math.PI / 4, canvas.width / canvas.height, 0.1, 100));
gl.enable(gl.DEPTH_TEST);
gl.clearColor(0, 0, 0, 1);
`;

export const depthClearBug = exercise({
  id: 'webgl-depth-clear-bug',
  title: 'Вращающийся куб тает после первого кадра',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}${CUBE}${CUBE_SHADERS}${SPIN_SCENE}
function frame(time) {
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniformMatrix4fv(uModel, false, mat4.multiply(mat4.rotationY(time / 700), mat4.rotationX(0.4)));
  gl.drawElements(gl.TRIANGLES, cube.count, gl.UNSIGNED_SHORT, 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}${CUBE}${CUBE_SHADERS}${SPIN_SCENE}
function frame(time) {
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);   // глубина — как и цвет — каждый кадр с чистого листа
  gl.uniformMatrix4fv(uModel, false, mat4.multiply(mat4.rotationY(time / 700), mat4.rotationX(0.4)));
  gl.drawElements(gl.TRIANGLES, cube.count, gl.UNSIGNED_SHORT, 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `
const isBlack = (p) => p[0] + p[1] + p[2] < 20;
it('кадр за кадром середина куба закрашена', async () => {
  for (let i = 0; i < 6; i++) {
    await frames(5);
    expect(isBlack(pixel(32, 32))).toBe(false);
    expect(isBlack(pixel(32, 36))).toBe(false);
  }
});
it('глубина очищается в каждом кадре', async () => {
  await frames(3);
  const last = glCalls('clear').filter((c) => c.frame === 3);
  expect(last.some((c) => c.args.includes('DEPTH_BUFFER_BIT'))).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'Первый кадр правильный, а потом куб «тает»: остаются куски, которые с каждым кадром меньше. Ошибок нет.' },
      { title: 'Почему', text: 'Цвет очищается, а глубина — нет. В буфере глубины остались значения прошлых кадров. Новый пиксель проходит тест `LESS`, только если он **ближе** всего, что было в этом месте когда-либо. Куб вращается, его поверхность в этой точке отодвигается — и пиксель отбрасывается, хотя цвет там уже стёрт.' },
      { title: 'Исправление', text: 'Очищать глубину вместе с цветом — одним вызовом, это дешевле двух.', code: 'gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);' },
      { title: 'Родственник бага', text: 'Если перед `clear` осталась `depthMask(false)` (её ставят для прозрачных объектов), очистка глубины **тоже** ничего не сделает: маска действует и на `clear`. Three.js поэтому в `renderer.clear()` сначала возвращает `depthMask(true)`.' },
    ],
    mistakes: [
      'Чинить через `depthFunc(gl.ALWAYS)`: исчезновение пропадёт вместе со смыслом теста — задние грани снова полезут вперёд.',
      'Поставить `depthFunc(gl.LEQUAL)`: статичная сцена «починится» (равные глубины проходят), а вращающийся куб всё равно тает. У Three.js по умолчанию как раз `LessEqualDepth` — поэтому забытая очистка там видна только в движении.',
      'Очищать глубину только при старте: первый кадр правильный, поэтому баг легко пропустить.',
    ],
  },
  hints: [
    'Что из буфера кадра очищается в начале каждого кадра, а что — нет?',
    'Тест `LESS` сравнивает с тем, что лежит в буфере глубины. Что там лежит во втором кадре?',
    '`gl.clear` принимает несколько битов через `|`.',
  ],
});

const DEMO_LIB = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    const m = create();
    translate(m, m, [1, 2, 3]);
    rotateY(m, m, Math.PI / 2);
    scale(m, m, [2, 2, 2]);
    const got = Array.from(m).map((v) => +v.toFixed(4) + 0);
    console.log('create → translate(1,2,3) → rotateY(90°) → scale(2) = [' + got.join(', ') + ']');
    const want = [0, 0, -2, 0, 0, 2, 0, 0, 2, 0, 0, 0, 1, 2, 3, 1];
    showResult(want.every((v, i) => Math.abs(v - got[i]) < 1e-4), 'ждём T · R · S = [' + want.join(', ') + ']');
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const mat4Lib = exercise({
  id: 'webgl-mat4-lib',
  title: '🔧 Мини-gl-matrix: умножение «в out» без выделений и с совпадающими аргументами',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_LIB,
  starter: `
const gl = canvas.getContext('webgl2');

// Мини-библиотека в стиле gl-matrix. Все матрицы — Float32Array(16) ПО СТОЛБЦАМ.
// Каждая функция пишет результат в out и возвращает out. out МОЖЕТ совпадать с a или b:
// multiply(m, m, b) — «m = m · b» — обычный вызов в цикле кадра.
// Внутри функций не создавать новых Float32Array: их вызывают тысячи раз в секунду.

// новая единичная матрица (единственная функция, которая выделяет память)
function create() {
  // TODO
}

// out = a · b
function multiply(out, a, b) {
  // TODO
  return out;
}

// out = a · T(v): сначала перенос на v = [x, y, z], потом a
function translate(out, a, v) {
  // TODO
  return out;
}

// out = a · Ry(rad): сначала поворот вокруг y, потом a
function rotateY(out, a, rad) {
  // TODO
  return out;
}

// out = a · S(v): сначала масштаб по осям v = [x, y, z], потом a
function scale(out, a, v) {
  // TODO
  return out;
}
`,
  solution: `
const gl = canvas.getContext('webgl2');

function create() {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

function multiply(out, a, b) {
  // Сначала читаем ВСЁ из a и b в локальные числа — тогда запись в out (даже если out === a) ничего не испортит.
  const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
  const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
  const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
  const a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
  // aCR: столбец C, строка R. Столбец c результата = a · (столбец c матрицы b).
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
    out[c * 4] = a00 * b0 + a10 * b1 + a20 * b2 + a30 * b3;
    out[c * 4 + 1] = a01 * b0 + a11 * b1 + a21 * b2 + a31 * b3;
    out[c * 4 + 2] = a02 * b0 + a12 * b1 + a22 * b2 + a32 * b3;
    out[c * 4 + 3] = a03 * b0 + a13 * b1 + a23 * b2 + a33 * b3;
  }
  // Столбец c читается из b только перед записью столбца c в out, а следующие столбцы b — другие элементы:
  // если out === b, мы портим только уже прочитанные столбцы.
  return out;
}

function translate(out, a, v) {
  const [x, y, z] = v;
  if (out !== a) for (let i = 0; i < 12; i++) out[i] = a[i];   // столбцы 0–2 не меняются
  // Новый столбец 3 = a · (x, y, z, 1)
  for (let r = 0; r < 4; r++) out[12 + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r];
  return out;
}

function rotateY(out, a, rad) {
  const c = Math.cos(rad), s = Math.sin(rad);
  // Ry меняет только столбцы 0 и 2: new0 = c·a0 − s·a2, new2 = s·a0 + c·a2
  for (let r = 0; r < 4; r++) {
    const a0 = a[r], a2 = a[8 + r];
    out[r] = c * a0 - s * a2;
    out[8 + r] = s * a0 + c * a2;
  }
  if (out !== a) for (let r = 0; r < 4; r++) { out[4 + r] = a[4 + r]; out[12 + r] = a[12 + r]; }
  return out;
}

function scale(out, a, v) {
  for (let r = 0; r < 4; r++) {
    out[r] = a[r] * v[0];
    out[4 + r] = a[4 + r] * v[1];
    out[8 + r] = a[8 + r] * v[2];
    out[12 + r] = a[12 + r];
  }
  return out;
}
`,
  tests: `
// эталон — простое умножение «как на бумаге»
const ref = {
  mul(a, b) { const o = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; },
  T: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  Ry: (t) => [Math.cos(t), 0, -Math.sin(t), 0, 0, 1, 0, 0, Math.sin(t), 0, Math.cos(t), 0, 0, 0, 0, 1],
  S: (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
};
const A = [1, 2, 3, 0.5, -1, 0, 2, 1, 0.5, 1, -2, 0, 3, -1, 4, 1];
const B = [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 2, 3, -1, 1];
const close = (got, want) => expect(Array.from(got).map((v) => +v.toFixed(4) + 0)).toEqual(want.map((v) => +v.toFixed(4) + 0));
const f32 = (a) => new Float32Array(a);

it('create — единичная Float32Array(16), каждый раз новая', () => {
  const a = create(), b = create();
  expect(a).toBeInstanceOf(Float32Array);
  close(a, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  expect(a).not.toBe(b);
});
it('multiply в отдельный out и возвращает out', () => {
  const out = new Float32Array(16);
  expect(multiply(out, f32(A), f32(B))).toBe(out);
  close(out, ref.mul(A, B));
});
it('multiply(a, a, b) — out совпадает с левым', () => {
  const a = f32(A);
  multiply(a, a, f32(B));
  close(a, ref.mul(A, B));
});
it('multiply(b, a, b) — out совпадает с правым', () => {
  const b = f32(B);
  multiply(b, f32(A), b);
  close(b, ref.mul(A, B));
});
it('multiply(m, m, m) — квадрат матрицы', () => {
  const m = f32(A);
  multiply(m, m, m);
  close(m, ref.mul(A, A));
});
it('translate, rotateY, scale = a · T, a · Ry, a · S — и в отдельный out, и на месте', () => {
  const cases = [
    [(o, a) => translate(o, a, [1, -2, 0.5]), ref.T(1, -2, 0.5)],
    [(o, a) => rotateY(o, a, 0.7), ref.Ry(0.7)],
    [(o, a) => scale(o, a, [2, 3, -1]), ref.S(2, 3, -1)],
  ];
  for (const [fn, m] of cases) {
    const want = ref.mul(A, m);
    const out = new Float32Array(16);
    expect(fn(out, f32(A))).toBe(out);
    close(out, want);
    const a = f32(A);
    expect(fn(a, a)).toBe(a);
    close(a, want);
  }
});
it('цепочка translate → rotateY → scale собирает T · R · S, как модельная матрица', () => {
  const m = create();
  translate(m, m, [1, 2, 3]);
  rotateY(m, m, Math.PI / 2);
  scale(m, m, [2, 2, 2]);
  close(m, ref.mul(ref.mul(ref.T(1, 2, 3), ref.Ry(Math.PI / 2)), ref.S(2, 2, 2)));
});
it('не создаёт Float32Array внутри multiply, translate, rotateY, scale', () => {
  const Orig = globalThis.Float32Array;
  let made = 0;
  const out = new Orig(16), a = new Orig(A), b = new Orig(B);
  globalThis.Float32Array = new Proxy(Orig, { construct(t, args) { made++; return new t(...args); } });
  try {
    for (let i = 0; i < 10; i++) {
      multiply(out, a, b);
      translate(out, out, [1, 2, 3]);
      rotateY(out, out, 0.1);
      scale(out, out, [1, 1, 1]);
    }
  } finally {
    globalThis.Float32Array = Orig;
  }
  expect(made).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем «в out»', text: 'В цикле кадра на каждый объект считается 2–3 матрицы. Если `multiply` возвращает новый `Float32Array`, при 1000 объектах и 60 кадрах это 120–180 тысяч объектов в секунду — сборщик мусора будет останавливать кадр. Поэтому gl-matrix и Three.js (`matrix.multiplyMatrices(a, b)`) пишут результат в готовый массив.' },
      { title: 'Ловушка совпадения', text: 'Вызов `multiply(m, m, b)` — «m = m · b». Если считать элемент за элементом и сразу писать в `out`, следующие элементы прочитают уже изменённое `a`. Решение gl-matrix: **сначала** прочитать все 16 чисел `a` в локальные переменные, потом писать.', code: 'const a00 = a[0], a01 = a[1], … a33 = a[15];\n// дальше читаем только a00…a33' },
      { title: 'Совпадение с b', text: 'Столбец c результата зависит только от столбца c матрицы b. Если читать столбец b в четыре переменные прямо перед записью столбца c, то `out === b` тоже безопасно: портится уже прочитанный столбец.' },
      { title: 'translate без умножения', text: '`a · T(v)` меняет только правый столбец: он становится `a · (x, y, z, 1)` — 16 умножений вместо 64. Столбцы 0–2 копируются, если `out ≠ a`.' },
      { title: 'rotateY и scale', text: '`a · Ry` меняет столбцы 0 и 2 (смесь «c·a0 − s·a2» и «s·a0 + c·a2»); `a · S` умножает столбец 0 на x, 1 — на y, 2 — на z. Оба читают старые значения **до** записи в каждой строке.' },
    ],
    mistakes: [
      'Внутри `multiply` сделать `const tmp = new Float32Array(16)` — совпадение решено, но выделение на каждый вызов осталось (тест это ловит). Локальные числа в JIT-движке живут в регистрах и ничего не стоят.',
      'В `rotateY` записать новый столбец 0 и потом читать «старый» `a[r]` для столбца 2, когда `out === a`: он уже перезаписан.',
      'Перепутать порядок: `translate(out, a, v)` — это `a · T`, а не `T · a`. Так цепочка translate → rotate → scale даёт привычную модельную матрицу T · R · S.',
    ],
  },
  hints: [
    'Сначала сделай `multiply` для случая, когда out — отдельный массив. Потом подумай, что сломается при `out === a`.',
    'Прочитай все 16 чисел a в локальные константы до первой записи в out.',
    '`translate`: изменится только столбец 3 — это a, умноженная на (x, y, z, 1).',
    '`rotateY`: в каждой строке r сначала запомни a[r] и a[8 + r], потом пиши.',
  ],
});

// ───────────────────────── квизы ─────────────────────────

export const glslOrderQuiz = quiz({
  id: 'webgl-glsl-order-quiz',
  level: 'M',
  question: 'В uniform uM лежит перенос на (2, 3, 4), записанный по столбцам и отданный с transpose = false. Что окажется в r?',
  code: `uniform mat4 uM;
// ...
vec4 v = vec4(1.0, 0.0, 0.0, 1.0);
vec4 r = v * uM;          // вектор СЛЕВА`,
  options: [
    { text: '(1, 0, 0, 3): вектор слева — это умножение на транспонированную матрицу, перенос ушёл в w', correct: true, explain: '`v * M` в GLSL = `transpose(M) * v`. Компонента j — это v, умноженный на столбец j: столбцы 0–2 дают 1, 0, 0, а столбец 3 (2, 3, 4, 1) · (1, 0, 0, 1) = 3. Проверено в Chrome: пиксель (32, 0, 0, 96) при делении на 8.' },
    { text: '(3, 3, 4, 1): GLSL сам понимает, что надо умножить на вектор-столбец', explain: 'Это результат `uM * v`. Порядок множителей в GLSL важен так же, как на бумаге.' },
    { text: 'Ошибка компиляции: вектор нельзя умножать на матрицу слева', explain: 'Можно: GLSL считает такой вектор строкой. Ошибки нет — поэтому баг тихий.' },
  ],
});

export const wDivideQuiz = quiz({
  id: 'webgl-w-divide-quiz',
  level: 'S',
  question: 'Почему вершинный шейдер возвращает gl_Position в clip space, а не делит на w сам? Выбери все верные причины.',
  options: [
    { text: 'Отсечение по пирамиде видимости делается до деления: у вершины за камерой w < 0, и после деления она перепрыгнула бы на другую сторону экрана', correct: true, explain: 'Видеокарта отсекает треугольник по плоскостям −w ≤ x, y, z ≤ w и только потом делит (37/05).' },
    { text: 'Для перспективно-правильной интерполяции varying видеокарте нужно w каждой вершины', correct: true, explain: 'Значения между вершинами смешиваются с весами, поделёнными на w. Если поделить в шейдере и вернуть w = 1, интерполяция станет линейной по экрану: в середине пола u = 0.5 вместо 0.2 (опыт в песочнице `perspInterpPlay`).' },
    { text: 'Деление в шейдере запрещено: компилятор выдаст ошибку', explain: 'Не запрещено — шейдер скомпилируется, просто картинка станет неправильной.' },
    { text: 'Деление в шейдере медленнее, чем у видеокарты', explain: 'Дело не в скорости: три деления на вершину ничего не стоят. Ломаются отсечение и интерполяция.' },
  ],
});

export const depthMaskQuiz = quiz({
  id: 'webgl-depth-mask-quiz',
  level: 'M',
  question: 'Тест глубины включён. В конце кадра рисовали прозрачные объекты с depthMask(false) и не вернули маску. Что будет в следующем кадре?',
  code: `// начало кадра
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
drawOpaque();             // непрозрачные: тест и запись глубины
gl.depthMask(false);
drawTransparent();        // прозрачные: тест есть, записи нет
// depthMask(true) забыли`,
  options: [
    { text: 'Глубина не очистится: маска запрещает запись и для clear. Непрозрачные объекты начнут «таять», как в задаче про забытую очистку', correct: true, explain: 'Маски (`depthMask`, `colorMask`, `stencilMask`) действуют и на `clear`. Проверено в Chrome: после `depthMask(false)` + `clear(DEPTH_BUFFER_BIT)` в буфере осталось старое значение. Three.js в `renderer.clear()` поэтому сначала ставит `depthMask(true)`.' },
    { text: 'Ничего: clear всегда очищает всё, что попросили', explain: 'Не всегда: clear подчиняется маскам записи и ножницам (урок 01).' },
    { text: 'Ошибка INVALID_OPERATION у clear', explain: 'Ошибки нет — поэтому баг так трудно найти.' },
  ],
});
