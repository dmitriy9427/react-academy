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

/** Шейдеры «позиция → оранжевый». */
const SHADERS_POS = `
const vsSource = \`#version 300 es
in vec2 aPosition;           // 2 числа на вершину из буфера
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
}\`;

const fsSource = \`#version 300 es
precision highp float;
in vec3 vColor;              // уже интерполирован между вершинами
out vec4 color;
void main() {
  color = vec4(vColor, 1.0);
}\`;
`;

/**
 * Проверка цветного треугольника (-1,-1) красный, (1,-1) зелёный, (-1,1) синий на холсте 64×64.
 * Пиксель (x, y): вес зелёного = (x + 0.5) / 64, синего = (y + 0.5) / 64, красного — остаток.
 */
const COLOR_TRIANGLE_TESTS = `
function expectColor(x, y, want) {
  const got = pixel(x, y);
  const ok = got.every((v, i) => Math.abs(v - want[i]) <= 3);
  expect(ok ? want : got).toEqual(want);
}
it('у вершины (-1, -1) — почти чистый красный', () => {
  expectColor(2, 2, [235, 10, 10, 255]);
});
it('цвет смешан по расстоянию до вершин (интерполяция)', () => {
  expectColor(20, 10, [131, 82, 42, 255]);
  expectColor(10, 40, [52, 42, 161, 255]);
});
it('вне треугольника — фон', () => {
  expect(pixel(50, 50)).toEqual([0, 0, 0, 255]);
});
it('ошибок WebGL нет, один draw call на 3 вершины', () => {
  expect(glErrors()).toEqual([]);
  expect(drawCalls()).toBe(1);
  expect(glCalls('drawArrays').map((c) => c.args)).toEqual(['TRIANGLES, 0, 3']);
});
`;

// ───────────────────────── песочницы ─────────────────────────


// ───────────────────────── демо для превью задач-функций ─────────────────────────

/** Демо превью: зелёная заливка — работает как надо, красная — нет; подробности — в консоли. */
const SIGNAL = `
  function showResult(ok, text) {
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(ok ? 0.2 : 0.85, ok ? 0.7 : 0.25, ok ? 0.35 : 0.2, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    console.log((ok ? '✓ ' : '✗ ') + text);
  }`;

const DEMO_VERTEX_BUFFER = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    const b = createVertexBuffer(gl, [0.5, -0.5, 1]);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    const size = gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE);
    console.log('createVertexBuffer(gl, [0.5, -0.5, 1]) → BUFFER_SIZE =', size, '(нужно 3 × 4 = 12)');
    showResult(size === 12, 'обычный массив стал 12 байтами float32');
  } catch (e) { showResult(false, 'исключение: ' + e.message); }
}`;

const DEMO_CREATE_VAO = `
{ // ── демо для превью (тесты его не видят) ──
  gl.clearColor(0.08, 0.1, 0.16, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  try {
    const LAYOUT = { aPosition: { itemSize: 2, offset: 0 }, aColor: { itemSize: 3, offset: 2 } };
    const left = createVao(gl, program, { array: new Float32Array([-0.9, -0.7, 1, 0.4, 0.3,  -0.1, -0.7, 1, 0.8, 0.2,  -0.5, 0.7, 0.9, 0.3, 0.6]), stride: 5, attributes: LAYOUT });
    const right = createVao(gl, program, { array: new Float32Array([0.1, -0.7, 0.2, 0.6, 1,  0.9, -0.7, 0.3, 0.9, 0.8,  0.5, 0.7, 0.6, 0.4, 1]), stride: 5, attributes: LAYOUT });
    gl.useProgram(program);
    for (const g of [left, right]) {
      gl.bindVertexArray(g.vao);
      gl.drawArrays(gl.TRIANGLES, 0, g.count);
    }
    gl.bindVertexArray(null);
    console.log('два VAO, count =', left.count, 'и', right.count);
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const bytesPlay = playground({
  id: 'webgl-bytes-play',
  title: 'Числа → байты → буфер: что на самом деле уходит в видеокарту',
  env: 'webgl',
  size: [160, 60],
  code: `
const gl = canvas.getContext('webgl2');

// Три вершины по два числа: x, y
const positions = new Float32Array([-0.5, -0.5,  0.5, -0.5,  0.0, 0.5]);
console.log('чисел:', positions.length, '· байт на число:', positions.BYTES_PER_ELEMENT, '· всего байт:', positions.byteLength);

// Те же 24 байта, увиденные как отдельные байты. Число 0.5 в float32 — 00 00 00 3f,
// младший байт первым (little-endian — так устроены все процессоры, где работают браузеры).
const bytes = new Uint8Array(positions.buffer);
const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'));
for (let v = 0; v < 3; v++) console.log('вершина', v, ':', hex.slice(v * 8, v * 8 + 8).join(' '));

// Буфер: создать → привязать к цели → скопировать байты
const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
console.log('BUFFER_SIZE =', gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE));

// Копия, а не ссылка: менять positions после bufferData бесполезно
positions[0] = 100;
const back = new Float32Array(6);
gl.getBufferSubData(gl.ARRAY_BUFFER, 0, back);   // WebGL 2: прочитать буфер обратно (медленно, только для отладки)
console.log('в буфере осталось:', Array.from(back).join(', '));

// Ловушка: обычный массив вместо типизированного — НЕ ошибка, а буфер нулевого размера
gl.bufferData(gl.ARRAY_BUFFER, [-0.5, -0.5, 0.5, -0.5, 0.0, 0.5], gl.STATIC_DRAW);
console.log('обычный массив → BUFFER_SIZE =', gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE), '· getError =', gl.getError());

// Только размер: выделить 64 байта нулей, заполнить потом bufferSubData
gl.bufferData(gl.ARRAY_BUFFER, 64, gl.DYNAMIC_DRAW);
gl.bufferSubData(gl.ARRAY_BUFFER, 8, new Float32Array([1, 2]));  // с 8-го байта
const head = new Float32Array(4);
gl.getBufferSubData(gl.ARRAY_BUFFER, 0, head);
console.log('64 байта, первые 4 float:', Array.from(head).join(', '));

gl.clearColor(0.08, 0.1, 0.16, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
`,
});

export const bufferTrianglePlay = playground({
  id: 'webgl-buffer-triangle-play',
  title: 'Треугольник из буферов: позиции, цвета и интерполяция',
  env: 'webgl',
  size: [320, 200],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);

// 1. Данные: по вершине на строку
const positions = new Float32Array([
  -0.7, -0.7,   // вершина 0
   0.7, -0.7,   // вершина 1
   0.0,  0.7,   // вершина 2
]);
const colors = new Float32Array([
  1.0, 0.3, 0.2,   // красноватый
  0.2, 0.9, 0.4,   // зелёный
  0.2, 0.5, 1.0,   // синий
]);

// 2. Два буфера — по одному на атрибут
const posBuffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

const colorBuffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);

// 3. Описать атрибуты. vertexAttribPointer запоминает буфер, привязанный к ARRAY_BUFFER В МОМЕНТ ВЫЗОВА
const aPosition = gl.getAttribLocation(program, 'aPosition');
const aColor = gl.getAttribLocation(program, 'aColor');

gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);   // 2 float, плотно, с начала
gl.enableVertexAttribArray(aPosition);

gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 0, 0);      // 3 float
gl.enableVertexAttribArray(aColor);

// 4. Рисуем
gl.clearColor(0.08, 0.1, 0.16, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);

// Попробуй:
//  - закомментируй enableVertexAttribArray(aColor) и добавь gl.vertexAttrib3f(aColor, 1, 0.6, 0.2) —
//    цвет станет одним на все вершины (постоянный атрибут);
//  - поменяй местами вторую пару bindBuffer / vertexAttribPointer — что окажется в aColor?
//  - drawArrays(gl.TRIANGLES, 0, 4) — что скажет журнал?
`,
});

export const vaoPlay = playground({
  id: 'webgl-vao-play',
  title: 'Два VAO: настроить один раз, рисовать одной строкой',
  env: 'webgl',
  size: [320, 200],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');
const aColor = gl.getAttribLocation(program, 'aColor');

// Перемежающиеся данные: x, y, r, g, b — 5 float = 20 байт на вершину
function makeVao(data, usage) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);                       // всё ниже запишется в этот VAO
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, usage);
  gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(aPosition);
  gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 20, 8);
  gl.enableVertexAttribArray(aColor);
  gl.bindVertexArray(null);                      // закрыть, чтобы следующий код его не испортил
  return { vao, buffer };
}

const left = makeVao(new Float32Array([
  -0.9, -0.6,  1.0, 0.4, 0.3,
  -0.1, -0.6,  1.0, 0.8, 0.2,
  -0.5,  0.6,  0.9, 0.3, 0.6,
]), gl.STATIC_DRAW);

const rightData = new Float32Array([
   0.1, -0.6,  0.2, 0.6, 1.0,
   0.9, -0.6,  0.3, 0.9, 0.8,
   0.5,  0.6,  0.6, 0.4, 1.0,
]);
const right = makeVao(rightData, gl.DYNAMIC_DRAW);   // DYNAMIC: будем менять каждый кадр

gl.useProgram(program);
gl.clearColor(0.08, 0.1, 0.16, 1);

function frame(t) {
  // Верхняя вершина правого треугольника качается: меняем 4 байта (её x) — bufferSubData
  rightData[10] = 0.5 + 0.3 * Math.sin(t / 400);
  gl.bindBuffer(gl.ARRAY_BUFFER, right.buffer);
  gl.bufferSubData(gl.ARRAY_BUFFER, 10 * 4, rightData.subarray(10, 11));

  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.bindVertexArray(left.vao);    // одна строка вместо шести
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindVertexArray(right.vao);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const attribErrorsPlay = playground({
  id: 'webgl-attrib-errors-play',
  title: 'Четыре частые ошибки с буферами — и что о них скажет журнал',
  env: 'webgl',
  size: [160, 80],
  errors: true,
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${SHADERS_POS}
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
const aPosition = gl.getAttribLocation(program, 'aPosition');

const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.0, 0.5]), gl.STATIC_DRAW);

// 1. stride и offset «в числах», а не в байтах: 2 не делится на 4 → INVALID_OPERATION
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 2, 0);

// 2. Атрибут включён, но vertexAttribPointer не выполнился — у него нет буфера → drawArrays падает
gl.enableVertexAttribArray(aPosition);
gl.drawArrays(gl.TRIANGLES, 0, 3);

// 3. Исправили — и попросили 6 вершин из буфера на 3: чтение за концом → INVALID_OPERATION
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 8, 0);
gl.drawArrays(gl.TRIANGLES, 0, 6);

// 4. Буфер вершин привязали как буфер индексов: в WebGL нельзя → INVALID_OPERATION
gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);

// А так — работает
gl.drawArrays(gl.TRIANGLES, 0, 3);
console.log('getError в конце:', gl.getError(), '(журнал уже забрал ошибки и подписал каждую)');
`,
});

// ───────────────────────── задачи ─────────────────────────

export const createVertexBuffer = exercise({
  id: 'webgl-create-vertex-buffer',
  title: 'Буфер вершин из массива чисел',
  level: 'J',
  env: 'webgl',
  size: [8, 8],
  demo: DEMO_VERTEX_BUFFER,
  starter: `
const gl = canvas.getContext('webgl2');

// Создай буфер, положи в него числа как float32 (4 байта на число) и верни буфер.
// numbers — обычный массив JS или Float32Array. usage — gl.STATIC_DRAW.
function createVertexBuffer(gl, numbers) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, numbers, gl.STATIC_DRAW);
  return buffer;
}
`,
  solution: `
const gl = canvas.getContext('webgl2');

function createVertexBuffer(gl, numbers) {
  const data = numbers instanceof Float32Array ? numbers : new Float32Array(numbers);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return buffer;
}
`,
  tests: `
function read(buffer, n) {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  const out = new Float32Array(n);
  gl.getBufferSubData(gl.ARRAY_BUFFER, 0, out);
  return Array.from(out);
}
it('Float32Array: 6 чисел → 24 байта', () => {
  const b = createVertexBuffer(gl, new Float32Array([-0.5, -0.5, 0.5, -0.5, 0, 0.5]));
  expect(gl.isBuffer(b)).toBe(true);
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  expect(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE)).toBe(24);
  expect(read(b, 6)).toEqual([-0.5, -0.5, 0.5, -0.5, 0, 0.5]);
});
it('обычный массив тоже превращается в float32 (а не в буфер из 0 байт)', () => {
  const b = createVertexBuffer(gl, [1, 2, 3]);
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  expect(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE)).toBe(12);
  expect(read(b, 3)).toEqual([1, 2, 3]);
});
it('usage — STATIC_DRAW, ошибок нет', () => {
  const b = createVertexBuffer(gl, [0, 1]);
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  expect(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_USAGE)).toBe(gl.STATIC_DRAW);
  expect(glErrors()).toEqual([]);
});
it('каждый вызов — новый буфер', () => {
  expect(createVertexBuffer(gl, [1])).not.toBe(createVertexBuffer(gl, [1]));
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Видеокарте нужны байты',
        text: 'Массив JS — это объекты в памяти движка JS, видеокарта их не читает. `bufferData` копирует **байты** типизированного массива. `Float32Array` — ровно то, что ждёт `in vec2` с типом `FLOAT`: 4 байта на число, подряд.',
        code: `const data = numbers instanceof Float32Array ? numbers : new Float32Array(numbers);`,
      },
      {
        title: 'Почему обычный массив — тихая беда',
        text: 'У `bufferData` два варианта: «вот данные» и «вот размер в байтах». Обычный массив не подходит под «данные», и браузер превращает его в число: `Number([1, 2, 3])` — `NaN` → 0. Получается буфер **нулевого размера** без единой ошибки, а `[5]` дал бы буфер из 5 байт мусора-нулей.',
      },
      {
        title: 'Создать, привязать, скопировать',
        text: '`bufferData` работает с буфером, **привязанным к цели** сейчас, — поэтому сначала `bindBuffer(ARRAY_BUFFER, buffer)`. Данные копируются: менять массив после вызова бесполезно.',
        code: `const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
return buffer;`,
      },
    ],
    mistakes: [
      'Передать обычный массив: ошибки нет, буфер пустой, потом `drawArrays` даст `INVALID_OPERATION` (чтение за концом буфера), и ищешь баг не там.',
      '`new Float64Array` (или `Array.from`) — 8 байт на число: шейдер с `FLOAT` прочитает половинки чисел-double как мусор.',
      '`bufferData` до `bindBuffer` — `INVALID_OPERATION`: к цели ничего не привязано.',
    ],
  },
  hints: [
    'Проверь, что получилось: `gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE)` — должно быть 4 × количество чисел.',
    '`new Float32Array([1, 2, 3])` превращает обычный массив в 12 байт.',
  ],
});

export const firstBufferTriangle = exercise({
  id: 'webgl-first-buffer-triangle',
  title: 'Первый треугольник из буфера',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_POS}
const program = createProgram(gl, vsSource, fsSource);

// Треугольник (-0.5, -0.5), (0.5, -0.5), (0, 0.5). Сделай так, чтобы aPosition брал координаты из буфера:
//  1) буфер с шестью числами (Float32Array);
//  2) location атрибута aPosition;
//  3) vertexAttribPointer: 2 числа FLOAT на вершину, плотно, с начала;
//  4) включить массив атрибута.

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_POS}
const program = createProgram(gl, vsSource, fsSource);

const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, 0, 0.5]), gl.STATIC_DRAW);

const aPosition = gl.getAttribLocation(program, 'aPosition');
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  tests: `
it('внутри треугольника — оранжевый', () => {
  expect(pixel(32, 24)).toEqual([255, 153, 51, 255]);
  expect(pixel(24, 18)).toEqual([255, 153, 51, 255]);
});
it('снаружи — фон', () => {
  expect(pixel(32, 52)).toEqual([0, 0, 0, 255]);
  expect(pixel(4, 4)).toEqual([0, 0, 0, 255]);
});
it('атрибут читает буфер: включён, 2 компоненты FLOAT', () => {
  const loc = gl.getAttribLocation(program, 'aPosition');
  expect(gl.getVertexAttrib(loc, gl.VERTEX_ATTRIB_ARRAY_ENABLED)).toBe(true);
  expect(gl.getVertexAttrib(loc, gl.VERTEX_ATTRIB_ARRAY_SIZE)).toBe(2);
  expect(gl.getVertexAttrib(loc, gl.VERTEX_ATTRIB_ARRAY_TYPE)).toBe(gl.FLOAT);
  expect(gl.getVertexAttrib(loc, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)).not.toBeNull();
});
it('ошибок WebGL нет', () => {
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему в заготовке ничего не видно',
        text: 'Массив атрибута выключен — шейдер получает **постоянное** значение атрибута, по умолчанию (0, 0, 0, 1). У всех трёх вершин одна точка (0, 0): треугольник нулевой площади, ни одного пикселя. Ошибки нет — это законная ситуация.',
      },
      {
        title: 'Буфер с координатами',
        text: 'Шесть чисел — три вершины по (x, y) в clip space, где холст от −1 до 1 по обеим осям.',
        code: `const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, 0, 0.5]), gl.STATIC_DRAW);`,
      },
      {
        title: 'Описать атрибут и включить',
        text: '`vertexAttribPointer(location, 2, FLOAT, false, 0, 0)`: по 2 float, `stride = 0` — «вершины подряд без промежутков» (шаг 8 байт), `offset = 0` — с первого байта. Запоминается буфер, привязанный к `ARRAY_BUFFER` в этот момент, — поэтому порядок: `bindBuffer`, потом `vertexAttribPointer`. `enableVertexAttribArray` переключает атрибут с постоянного значения на массив.',
        code: `const aPosition = gl.getAttribLocation(program, 'aPosition');
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);`,
      },
    ],
    mistakes: [
      'Забыть `enableVertexAttribArray`: ни ошибки, ни картинки — все вершины в (0, 0).',
      'Включить массив до того, как `vertexAttribPointer` выполнился успешно: атрибут без буфера — `drawArrays` даст `INVALID_OPERATION`.',
      '`drawArrays(gl.TRIANGLES, 0, 6)` — «6 чисел»: count — число **вершин**, а не чисел; 6 вершин из буфера на 3 — `INVALID_OPERATION`.',
    ],
  },
  hints: [
    'Порядок: `createBuffer` → `bindBuffer(ARRAY_BUFFER)` → `bufferData` → `getAttribLocation` → `vertexAttribPointer` → `enableVertexAttribArray`.',
    'Все шаги — до `drawArrays`; `useProgram` для настройки атрибутов не нужен.',
  ],
});

export const colorTriangle = exercise({
  id: 'webgl-color-triangle',
  title: 'Цвет у каждой вершины: два буфера, два атрибута',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);

// Вершины: (-1, -1) красная (1, 0, 0), (1, -1) зелёная (0, 1, 0), (-1, 1) синяя (0, 0, 1).
// Позиции и цвета — в ДВУХ отдельных буферах. Позиции уже настроены; добавь цвет.
const positions = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, positions);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1]), gl.STATIC_DRAW);
const aPosition = gl.getAttribLocation(program, 'aPosition');
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);

// TODO: буфер цветов и атрибут aColor

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);

const positions = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, positions);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1]), gl.STATIC_DRAW);
const aPosition = gl.getAttribLocation(program, 'aPosition');
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);

const colors = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, colors);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), gl.STATIC_DRAW);
const aColor = gl.getAttribLocation(program, 'aColor');
gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aColor);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  tests: COLOR_TRIANGLE_TESTS,
  walkthrough: {
    steps: [
      {
        title: 'Второй буфер — так же, как первый',
        text: 'Девять чисел: по три (r, g, b) на вершину, в том же порядке, что и позиции. Вершина 0 берёт из каждого буфера «нулевую порцию», вершина 1 — первую и так далее.',
        code: `const colors = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, colors);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), gl.STATIC_DRAW);`,
      },
      {
        title: 'size = 3 и «тот буфер, что привязан сейчас»',
        text: 'К `ARRAY_BUFFER` теперь привязан буфер цветов — и `vertexAttribPointer(aColor, …)` запомнит именно его. Привязка позиций к этому моменту уже ни на что не влияет: `aPosition` свой буфер запомнил раньше.',
        code: `const aColor = gl.getAttribLocation(program, 'aColor');
gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aColor);`,
      },
      {
        title: 'Откуда градиент',
        text: 'Вершинный шейдер считает `vColor` только в трёх вершинах. Для каждого пикселя внутри растеризатор смешивает три значения с весами — насколько пиксель близок к каждой вершине (барицентрические координаты). Пиксель (20, 10): вес зелёного (20,5 / 64) ≈ 0,32, синего (10,5 / 64) ≈ 0,16, красного — остаток 0,52 → (131, 82, 42).',
      },
    ],
    mistakes: [
      'Вызвать `vertexAttribPointer(aColor, …)`, пока привязан буфер позиций: цвет станет (x, y, следующий x) — ошибки нет, картинка странная.',
      '`size = 4` для цвета из трёх чисел: каждая вершина «съест» 4 числа, сдвинутся все цвета, а последней вершине не хватит данных — `INVALID_OPERATION`.',
    ],
  },
  hints: [
    'Повтори для цвета ровно то, что сделано для позиций: буфер, location, `vertexAttribPointer`, `enableVertexAttribArray`.',
    'У цвета 3 компоненты — `size = 3`.',
  ],
});

export const interleavedTriangle = exercise({
  id: 'webgl-interleaved-triangle',
  title: 'Один буфер на всё: перемежающиеся данные',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);

// Тот же треугольник, что в прошлой задаче, но ОДИН буфер: x, y, r, g, b подряд для каждой вершины.
const data = new Float32Array([
  -1, -1,   1, 0, 0,
   1, -1,   0, 1, 0,
  -1,  1,   0, 0, 1,
]);
const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

const aPosition = gl.getAttribLocation(program, 'aPosition');
const aColor = gl.getAttribLocation(program, 'aColor');
// TODO: vertexAttribPointer и enableVertexAttribArray для обоих атрибутов (stride и offset — в байтах!)

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);

const data = new Float32Array([
  -1, -1,   1, 0, 0,
   1, -1,   0, 1, 0,
  -1,  1,   0, 0, 1,
]);
const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

const aPosition = gl.getAttribLocation(program, 'aPosition');
const aColor = gl.getAttribLocation(program, 'aColor');
const F = Float32Array.BYTES_PER_ELEMENT;   // 4
const STRIDE = 5 * F;                       // 20 байт на вершину
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, STRIDE, 0);
gl.enableVertexAttribArray(aPosition);
gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, STRIDE, 2 * F);   // после x, y — с 8-го байта
gl.enableVertexAttribArray(aColor);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  tests: `${COLOR_TRIANGLE_TESTS}
it('один буфер, stride 20 у обоих атрибутов, цвет с 8-го байта', () => {
  expect(glCalls('createBuffer')).toHaveLength(1);
  const p = gl.getAttribLocation(program, 'aPosition');
  const c = gl.getAttribLocation(program, 'aColor');
  expect(gl.getVertexAttrib(p, gl.VERTEX_ATTRIB_ARRAY_STRIDE)).toBe(20);
  expect(gl.getVertexAttrib(c, gl.VERTEX_ATTRIB_ARRAY_STRIDE)).toBe(20);
  expect(gl.getVertexAttribOffset(p, gl.VERTEX_ATTRIB_ARRAY_POINTER)).toBe(0);
  expect(gl.getVertexAttribOffset(c, gl.VERTEX_ATTRIB_ARRAY_POINTER)).toBe(8);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Посчитать раскладку в байтах',
        text: 'Вершина — 5 float по 4 байта = **20 байт**: это `stride`, шаг от начала одной вершины до начала следующей. Позиция — первые 2 float: `offset = 0`. Цвет — после двух float: `offset = 2 · 4 = 8`. Вершина 2 читает позицию с байта 0 + 2 · 20 = 40, цвет — с 8 + 2 · 20 = 48.',
      },
      {
        title: 'Константы вместо магических чисел',
        text: '`Float32Array.BYTES_PER_ELEMENT` = 4. Через него раскладка читается как описание данных, и её легко поменять, добавив поле.',
        code: `const F = Float32Array.BYTES_PER_ELEMENT;   // 4
const STRIDE = 5 * F;                       // 20 байт на вершину
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, STRIDE, 0);
gl.enableVertexAttribArray(aPosition);
gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, STRIDE, 2 * F);
gl.enableVertexAttribArray(aColor);`,
      },
      {
        title: 'Почему stride = 0 здесь не работает',
        text: '0 — это «плотно, только мой атрибут»: шаг = size · 4. Для позиции это 8 байт, и вершина 1 прочитала бы (r, g) первой вершины вместо своих (x, y). Ошибки бы не было — только неправильная фигура.',
      },
    ],
    mistakes: [
      '`stride = 5`, `offset = 2` — «в числах»: 5 и 2 не делятся на 4 → `INVALID_OPERATION`, атрибут не настроен.',
      '`stride = 0` у перемежающихся данных: фигура из мусора, ошибки нет.',
      'Разный `stride` у атрибутов одного перемежающегося буфера — в этой раскладке он у всех один: размер вершины.',
    ],
  },
  hints: [
    'stride — сколько **байт** занимает вся вершина; offset — с какого байта внутри вершины начинается атрибут.',
    'Позиция: stride 20, offset 0. Цвет: stride 20, offset 8.',
  ],
});

export const strideBug = exercise({
  id: 'webgl-stride-bug',
  title: 'Треугольник не рисуется: найди ошибку в раскладке',
  level: 'J',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);

// Коллега написал: «5 чисел на вершину, цвет начинается со 2-го числа». Экран чёрный, в журнале ошибки.
const data = new Float32Array([
  -1, -1,   1, 0, 0,
   1, -1,   0, 1, 0,
  -1,  1,   0, 0, 1,
]);
const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

const aPosition = gl.getAttribLocation(program, 'aPosition');
const aColor = gl.getAttribLocation(program, 'aColor');
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 5, 0);
gl.enableVertexAttribArray(aPosition);
gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 5, 2);
gl.enableVertexAttribArray(aColor);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);

const data = new Float32Array([
  -1, -1,   1, 0, 0,
   1, -1,   0, 1, 0,
  -1,  1,   0, 0, 1,
]);
const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

const aPosition = gl.getAttribLocation(program, 'aPosition');
const aColor = gl.getAttribLocation(program, 'aColor');
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 5 * 4, 0);
gl.enableVertexAttribArray(aPosition);
gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 5 * 4, 2 * 4);
gl.enableVertexAttribArray(aColor);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  tests: COLOR_TRIANGLE_TESTS,
  walkthrough: {
    steps: [
      {
        title: 'Читаем журнал',
        text: 'Первая ошибка — у `vertexAttribPointer(…, 5, 0)`: `INVALID_OPERATION`, подсказка «stride или offset не делятся на размер типа». Вызов с ошибкой **ничего не меняет**, атрибут остался без буфера. Дальше `enableVertexAttribArray` включает его — и `drawArrays` падает: «включённый атрибут не связан с буфером». Чинить надо первую ошибку, остальные — её следствие.',
      },
      {
        title: 'Единицы: байты',
        text: 'Все длины в `vertexAttribPointer` — в байтах: так API одинаково описывает и float (4 байта), и байты цвета, и short (2 байта) в одном буфере. 5 float = 20 байт, 2 float = 8 байт.',
        code: `gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 5 * 4, 0);
gl.vertexAttribPointer(aColor, 3, gl.FLOAT, false, 5 * 4, 2 * 4);`,
      },
    ],
    mistakes: [
      'Исправить только stride: offset 2 тоже не делится на 4 — цвет так и останется не настроен.',
      'Поставить stride 0 «чтобы ошибка ушла»: ошибки не будет, но позиции прочитаются из цветов.',
    ],
  },
  hints: ['Посмотри на первую ошибку в журнале — у какого вызова и что говорит подсказка.', 'В каких единицах stride и offset?'],
});

export const byteColors = exercise({
  id: 'webgl-byte-colors',
  title: 'Цвет в 4 байтах: UNSIGNED_BYTE и normalized',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);

// Вершина = x, y (2 × float32) + цвет r, g, b, a (4 × uint8, 0–255) = 12 байт.
// 1) packVertices(vertices) → ArrayBuffer: для каждой вершины { x, y, color: [r, g, b, a] } —
//    8 байт координат и 4 байта цвета. Подсказка: два «окна» на один ArrayBuffer — Float32Array и Uint8Array.
// 2) Настрой атрибуты: цвет — 4 компоненты UNSIGNED_BYTE, шейдер должен получить 0…1, а не 0…255.
//    (В шейдере aColor — vec3: четвёртая компонента просто не используется.)
function packVertices(vertices) {
  return new ArrayBuffer(0);
}

const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, packVertices([
  { x: -1, y: -1, color: [255, 0, 0, 255] },
  { x: 1, y: -1, color: [0, 255, 0, 255] },
  { x: -1, y: 1, color: [0, 0, 255, 255] },
]), gl.STATIC_DRAW);

const aPosition = gl.getAttribLocation(program, 'aPosition');
const aColor = gl.getAttribLocation(program, 'aColor');
// TODO: vertexAttribPointer + enableVertexAttribArray

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);

const VERTEX_BYTES = 12;
function packVertices(vertices) {
  const buffer = new ArrayBuffer(vertices.length * VERTEX_BYTES);
  const floats = new Float32Array(buffer);   // индекс в float: байт / 4
  const bytes = new Uint8Array(buffer);      // индекс = байт
  vertices.forEach((v, i) => {
    const at = i * VERTEX_BYTES;
    floats[at / 4] = v.x;
    floats[at / 4 + 1] = v.y;
    bytes.set(v.color, at + 8);
  });
  return buffer;
}

const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, packVertices([
  { x: -1, y: -1, color: [255, 0, 0, 255] },
  { x: 1, y: -1, color: [0, 255, 0, 255] },
  { x: -1, y: 1, color: [0, 0, 255, 255] },
]), gl.STATIC_DRAW);

const aPosition = gl.getAttribLocation(program, 'aPosition');
const aColor = gl.getAttribLocation(program, 'aColor');
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, VERTEX_BYTES, 0);
gl.enableVertexAttribArray(aPosition);
gl.vertexAttribPointer(aColor, 4, gl.UNSIGNED_BYTE, true, VERTEX_BYTES, 8);
gl.enableVertexAttribArray(aColor);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  tests: `${COLOR_TRIANGLE_TESTS}
it('packVertices: 12 байт на вершину, float x/y и байты цвета на своих местах', () => {
  const buf = packVertices([{ x: 0.5, y: -2, color: [1, 2, 3, 4] }, { x: 0, y: 0, color: [250, 0, 0, 255] }]);
  expect(buf.byteLength).toBe(24);
  expect(Array.from(new Float32Array(buf, 0, 2))).toEqual([0.5, -2]);
  expect(Array.from(new Uint8Array(buf, 8, 4))).toEqual([1, 2, 3, 4]);
  expect(Array.from(new Uint8Array(buf, 20, 4))).toEqual([250, 0, 0, 255]);
});
it('в буфере 36 байт, а не 60', () => {
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  expect(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE)).toBe(36);
});
it('цвет: UNSIGNED_BYTE, normalized, stride 12, offset 8', () => {
  const c = gl.getAttribLocation(program, 'aColor');
  expect(gl.getVertexAttrib(c, gl.VERTEX_ATTRIB_ARRAY_TYPE)).toBe(gl.UNSIGNED_BYTE);
  expect(gl.getVertexAttrib(c, gl.VERTEX_ATTRIB_ARRAY_NORMALIZED)).toBe(true);
  expect(gl.getVertexAttrib(c, gl.VERTEX_ATTRIB_ARRAY_STRIDE)).toBe(12);
  expect(gl.getVertexAttribOffset(c, gl.VERTEX_ATTRIB_ARRAY_POINTER)).toBe(8);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем ужимать',
        text: 'Цвет в float — 16 байт на вершину, а точности 0–255 глазу хватает. В байтах — 4. Для меша на миллион вершин это 12 МБ памяти видеокарты разницы, и меньше байт гонять при каждом кадре. Так хранят цвета вершин glTF и многие движки.',
      },
      {
        title: 'Два окна на один ArrayBuffer',
        text: '`ArrayBuffer` — просто байты. `Float32Array` и `Uint8Array` поверх него — два способа смотреть на те же байты. Байт 8 вершины i — это `i · 12 + 8`; в float-окне индекс = байт / 4 (12 делится на 4, поэтому x и y всегда на целых индексах).',
        code: `const floats = new Float32Array(buffer);
const bytes = new Uint8Array(buffer);
floats[at / 4] = v.x;
floats[at / 4 + 1] = v.y;
bytes.set(v.color, at + 8);`,
      },
      {
        title: 'normalized = true',
        text: 'Без нормализации шейдер получит 255.0 — цвет «ярче белого», всё станет белым. С `normalized = true` беззнаковое целое делится на максимум типа: 255 → 1.0, 128 → 0.502. Знаковые (`BYTE`) — в −1…1; так хранят нормали в 3 байтах.',
        code: `gl.vertexAttribPointer(aColor, 4, gl.UNSIGNED_BYTE, true, VERTEX_BYTES, 8);`,
      },
    ],
    mistakes: [
      '`normalized = false` — белый треугольник: шейдер получил 255, а не 1.',
      '`size = 3` с `stride = 12` — тоже работает, но четвёртый байт тогда просто пропускается; не путай size с размером шага.',
      'Отдельный `new Uint8Array(vertices.length * 12)` и потом `new Float32Array(...)` на **другой** памяти — два разных буфера, координаты в результат не попадут.',
    ],
  },
  hints: [
    '`new ArrayBuffer(n * 12)`, а на нём `new Float32Array(buf)` и `new Uint8Array(buf)`.',
    'Цвет: `vertexAttribPointer(aColor, 4, gl.UNSIGNED_BYTE, true, 12, 8)`.',
  ],
});

export const createVao = exercise({
  id: 'webgl-create-vao',
  title: '🔧 createVao: геометрия как в Three.js — один вызов на всё',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_CREATE_VAO,
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);

// Раскладка — как у InterleavedBuffer в Three.js: stride и offset в ЧИСЛАХ (float), а не в байтах.
//   createVao(gl, program, {
//     array: Float32Array,                       // все вершины подряд
//     stride: 5,                                 // чисел на вершину
//     attributes: { aPosition: { itemSize: 2, offset: 0 }, aColor: { itemSize: 3, offset: 2 } },
//   }) → { vao, count }                          // count — сколько вершин
// Требования:
//  - один буфер на вызов, все настройки — внутри своего VAO;
//  - после вызова никакой VAO не привязан (иначе следующий код испортит этот);
//  - атрибута нет в программе (getAttribLocation → -1) — пропустить без ошибок.
function createVao(gl, program, layout) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, layout.array, gl.STATIC_DRAW);
  for (const name in layout.attributes) {
    const a = layout.attributes[name];
    const loc = gl.getAttribLocation(program, name);
    gl.vertexAttribPointer(loc, a.itemSize, gl.FLOAT, false, layout.stride, a.offset);
    gl.enableVertexAttribArray(loc);
  }
  return { vao: null, count: 3 };
}
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SHADERS_COLOR}
const program = createProgram(gl, vsSource, fsSource);

function createVao(gl, program, layout) {
  const BYTES = layout.array.BYTES_PER_ELEMENT;     // 4 для Float32Array
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);                          // всё ниже запишется в этот VAO
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, layout.array, gl.STATIC_DRAW);
  for (const name of Object.keys(layout.attributes)) {
    const loc = gl.getAttribLocation(program, name);
    if (loc === -1) continue;                       // нет в программе — нечего настраивать
    const a = layout.attributes[name];
    gl.vertexAttribPointer(loc, a.itemSize, gl.FLOAT, false, layout.stride * BYTES, a.offset * BYTES);
    gl.enableVertexAttribArray(loc);
  }
  gl.bindVertexArray(null);
  return { vao, count: layout.array.length / layout.stride };
}
`,
  tests: `
const LAYOUT = { aPosition: { itemSize: 2, offset: 0 }, aColor: { itemSize: 3, offset: 2 } };
const leftRed = new Float32Array([-1, -1, 1, 0, 0,  0, -1, 1, 0, 0,  -1, 1, 1, 0, 0]);
const rightBlue = new Float32Array([0, -1, 0, 0, 1,  1, -1, 0, 0, 1,  1, 1, 0, 0, 1]);
function draw(geo) {
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.bindVertexArray(geo.vao);
  gl.drawArrays(gl.TRIANGLES, 0, geo.count);
  gl.bindVertexArray(null);
}
it('рисует геометрию одним bindVertexArray', () => {
  const a = createVao(gl, program, { array: leftRed, stride: 5, attributes: LAYOUT });
  expect(a.count).toBe(3);
  draw(a);
  expect(pixel(4, 4)).toEqual([255, 0, 0, 255]);
  expect(pixel(60, 4)).toEqual([0, 0, 0, 255]);
  expect(glErrors()).toEqual([]);
});
it('второй VAO не портит первый', () => {
  const a = createVao(gl, program, { array: leftRed, stride: 5, attributes: LAYOUT });
  const b = createVao(gl, program, { array: rightBlue, stride: 5, attributes: LAYOUT });
  draw(b);
  expect(pixel(60, 4)).toEqual([0, 0, 255, 255]);
  draw(a);
  expect(pixel(4, 4)).toEqual([255, 0, 0, 255]);
  expect(pixel(60, 4)).toEqual([0, 0, 0, 255]);
});
it('после вызова VAO не привязан, VAO по умолчанию не тронут', () => {
  createVao(gl, program, { array: leftRed, stride: 5, attributes: LAYOUT });
  expect(gl.getParameter(gl.VERTEX_ARRAY_BINDING)).toBeNull();
  const loc = gl.getAttribLocation(program, 'aPosition');
  expect(gl.getVertexAttrib(loc, gl.VERTEX_ATTRIB_ARRAY_ENABLED)).toBe(false);
});
it('атрибута нет в программе — пропущен без ошибок; без aColor берётся постоянный цвет', () => {
  const before = glErrors().length;
  const g = createVao(gl, program, {
    array: new Float32Array([-1, -1, 7, 7,  1, -1, 7, 7,  -1, 1, 7, 7]),
    stride: 4,
    attributes: { aPosition: { itemSize: 2, offset: 0 }, aUv: { itemSize: 2, offset: 2 } },
  });
  expect(glErrors().length).toBe(before);
  gl.vertexAttrib3f(gl.getAttribLocation(program, 'aColor'), 0, 1, 0);
  draw(g);
  expect(pixel(4, 4)).toEqual([0, 255, 0, 255]);
});
it('один буфер на геометрию', () => {
  const n = glCalls('createBuffer').length;
  createVao(gl, program, { array: leftRed, stride: 5, attributes: LAYOUT });
  expect(glCalls('createBuffer').length - n).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что такое VAO',
        text: 'Vertex Array Object — «пульт» с настройками атрибутов: для каждого номера атрибута — включён ли, какой буфер, size, type, normalized, stride, offset; плюс привязанный буфер индексов. Всё, что делают `vertexAttribPointer` и `enableVertexAttribArray`, пишется в **текущий** VAO. Потом `bindVertexArray(vao)` возвращает всё одной командой.',
        code: `const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
// …bindBuffer, bufferData, vertexAttribPointer, enableVertexAttribArray…
gl.bindVertexArray(null);`,
      },
      {
        title: 'Числа → байты',
        text: 'Раскладка дана в числах, как в Three.js (`new InterleavedBuffer(array, 5)`, `new InterleavedBufferAttribute(buf, 3, 2)`). WebGL хочет байты — умножаем на `BYTES_PER_ELEMENT`: 5 → 20, 2 → 8.',
        code: `const BYTES = layout.array.BYTES_PER_ELEMENT;
gl.vertexAttribPointer(loc, a.itemSize, gl.FLOAT, false, layout.stride * BYTES, a.offset * BYTES);`,
      },
      {
        title: 'Пропуск −1 и закрытие VAO',
        text: 'У программы может не быть атрибута из геометрии (`aUv` у материала без текстуры): `getAttribLocation` → −1, и `enableVertexAttribArray(-1)` — `INVALID_VALUE`. Пропускаем. В конце `bindVertexArray(null)`: иначе любой следующий `vertexAttribPointer` (например, при создании другой геометрии без VAO) молча перепишет этот.',
      },
      {
        title: 'Почему без aColor треугольник зелёный',
        text: 'Во втором VAO массив `aColor` выключен, и шейдер получает **постоянное значение** атрибута. Оно — часть контекста, а не VAO: `vertexAttrib3f(aColor, 0, 1, 0)` действует для всех VAO, где этот атрибут выключен.',
      },
    ],
    mistakes: [
      'Создать VAO, но привязать его **после** `vertexAttribPointer`: настройки ушли в VAO по умолчанию, а новый VAO пустой.',
      'Не отвязать VAO в конце: следующий код настроит атрибуты поверх.',
      'Считать, что VAO хранит привязку `ARRAY_BUFFER`. Не хранит: буфер запоминает каждый атрибут в момент `vertexAttribPointer`. А вот `ELEMENT_ARRAY_BUFFER` — хранит (урок 04).',
    ],
  },
  hints: [
    'Порядок: `createVertexArray` → `bindVertexArray(vao)` → буфер и атрибуты → `bindVertexArray(null)`.',
    'stride и offset в байтах — умножь на `layout.array.BYTES_PER_ELEMENT`.',
    'count = длина массива / stride.',
  ],
});

// ───────────────────────── квизы ─────────────────────────

export const plainArrayQuiz = quiz({
  id: 'webgl-plain-array-quiz',
  level: 'J',
  question: 'Что произойдёт?',
  code: `gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, [-0.5, -0.5, 0.5, -0.5, 0, 0.5], gl.STATIC_DRAW);
// …атрибут настроен правильно: 2 × FLOAT…
gl.drawArrays(gl.TRIANGLES, 0, 3);`,
  options: [
    {
      text: 'bufferData — без ошибки, буфер размером 0 байт; drawArrays — INVALID_OPERATION, ничего не нарисовано',
      correct: true,
      explain: 'Обычный массив не подходит под «данные» и превращается в размер: `Number([...])` → NaN → 0. Буфер пуст, а draw call просит 3 вершины — чтение за концом буфера.',
    },
    { text: 'Треугольник нарисуется: браузер сам переведёт массив во float32', explain: 'Нет: WebGL принимает только типизированные массивы, `ArrayBuffer` или DataView.' },
    { text: 'bufferData бросит TypeError', explain: 'Не бросит: есть вариант `bufferData(target, size, usage)`, и массив молча становится числом.' },
    { text: 'bufferData даст INVALID_VALUE', explain: 'Размер 0 законен, ошибки нет — поэтому баг и трудно найти.' },
  ],
});

export const strideOffsetQuiz = quiz({
  id: 'webgl-stride-offset-quiz',
  level: 'J',
  question: 'Вершина: позиция vec3, нормаль vec3, uv vec2 — всё float, подряд в одном буфере. Какие stride и offset у uv?',
  options: [
    { text: 'stride 32, offset 24', correct: true, explain: '(3 + 3 + 2) · 4 = 32 байта на вершину; uv после 6 float: 6 · 4 = 24.' },
    { text: 'stride 8, offset 6', explain: 'Это в числах, а не в байтах: 8 не годится (вершина — 8 float = 32 байта), 6 не делится на 4 → INVALID_OPERATION.' },
    { text: 'stride 0, offset 24', explain: 'stride 0 — «плотно, только uv»: шаг 8 байт. Вершина 1 прочитает байты позиции вершины 0.' },
    { text: 'stride 8, offset 24', explain: 'stride — размер всей вершины, а не самого атрибута.' },
  ],
});

export const vaoStateQuiz = quiz({
  id: 'webgl-vao-state-quiz',
  level: 'M',
  question: 'Что из этого хранит VAO (восстанавливается при bindVertexArray)?',
  options: [
    { text: 'Для каждого атрибута: буфер, size, type, normalized, stride, offset', correct: true, explain: 'Это и есть содержимое VAO: всё, что записал vertexAttribPointer.' },
    { text: 'Включён ли массив атрибута (enableVertexAttribArray)', correct: true, explain: 'Да, флаг включения — часть VAO.' },
    { text: 'Привязанный ELEMENT_ARRAY_BUFFER', correct: true, explain: 'Да: буфер индексов — часть VAO (урок 04). Поэтому его привязывают при привязанном VAO.' },
    { text: 'Привязанный ARRAY_BUFFER', explain: 'Нет: это общая привязка контекста. Атрибут запоминает буфер в момент vertexAttribPointer, а сама привязка после bindVertexArray остаётся прежней.' },
    { text: 'Постоянное значение атрибута (vertexAttrib4f)', explain: 'Нет: оно — часть контекста и действует во всех VAO, где массив атрибута выключен.' },
    { text: 'Текущую программу (useProgram)', explain: 'Нет: программа — отдельная часть состояния; один VAO можно рисовать разными программами с теми же номерами атрибутов.' },
  ],
});
