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

/** Вершинный шейдер на весь экран без буферов: три вершины по gl_VertexID (урок 02). */
const VS_SCREEN = `
const vsSource = \`#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);   // (0,0) (2,0) (0,2)
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);              // (-1,-1) (3,-1) (-1,3) — треугольник накрывает экран
}\`;
`;

/** Показать результат демо: зелёная или красная заливка + строка в консоли. */
const SIGNAL = `
  function showResult(ok, text) {
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(ok ? 0.2 : 0.85, ok ? 0.7 : 0.25, ok ? 0.35 : 0.2, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    console.log((ok ? '✓ ' : '✗ ') + text);
  }`;

const ORANGE = '[255, 153, 51, 255]';

// ───────────────────────── песочницы ─────────────────────────

export const uniformsPlay = playground({
  id: 'webgl-uniforms-play',
  title: 'Три uniform: размер экрана — один раз, время и цвет — каждый кадр',
  env: 'webgl',
  size: [320, 200],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${VS_SCREEN}
const fsSource = \`#version 300 es
precision highp float;
uniform vec2 uRes;       // размер буфера кадра в пикселях
uniform float uTime;     // секунды с начала анимации
uniform vec3 uColor;     // цвет волн
out vec4 color;
void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;   // центр экрана — (0, 0), высота — от −1 до 1
  float wave = 0.5 + 0.5 * sin(length(p) * 12.0 - uTime * 3.0);
  color = vec4(uColor * wave, 1.0);
}\`;
const program = createProgram(gl, vsSource, fsSource);

// location берём ОДИН раз (getUniformLocation каждый раз возвращает новый объект)
const uRes = gl.getUniformLocation(program, 'uRes');
const uTime = gl.getUniformLocation(program, 'uTime');
const uColor = gl.getUniformLocation(program, 'uColor');

gl.useProgram(program);                              // без этого uniform* дали бы INVALID_OPERATION
gl.uniform2f(uRes, canvas.width, canvas.height);     // размер не меняется — пишем один раз
console.log('uRes =', canvas.width + '×' + canvas.height, '— записан один раз, значение живёт в программе');

function frame(t) {
  gl.uniform1f(uTime, t / 1000);                                         // миллисекунды → секунды
  gl.uniform3f(uColor, 0.35 + 0.3 * Math.sin(t / 900), 0.75, 1.0);       // цвет пульсирует
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const uniformErrorsPlay = playground({
  id: 'webgl-uniform-errors-play',
  title: 'Восемь способов записать uniform неправильно (и два, где ошибки не будет)',
  env: 'webgl',
  size: [160, 100],
  errors: true,
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${VS_SCREEN}
const fsSource = \`#version 300 es
precision highp float;
uniform float uTime;
uniform vec2 uRes;
uniform vec3 uColor;
out vec4 color;
void main() {
  color = vec4(uColor * (0.5 + 0.5 * sin(uTime)) + vec3(uRes, 0.0) * 0.0, 1.0);
}\`;
const A = createProgram(gl, vsSource, fsSource);
const B = createProgram(gl, vsSource, fsSource);          // такая же, но другая программа
const NAMES = { 0x500: 'INVALID_ENUM', 0x501: 'INVALID_VALUE', 0x502: 'INVALID_OPERATION' };

function attempt(title, fn) {
  gl.getError();                                           // сбросить старую ошибку
  fn();
  const e = gl.getError();
  console.log((e ? '✗ ' + (NAMES[e] || e) : '✓ без ошибки') + '  ←  ' + title);
}

const uTimeA = gl.getUniformLocation(A, 'uTime');
const uResA = gl.getUniformLocation(A, 'uRes');
const uColorA = gl.getUniformLocation(A, 'uColor');
const uTimeB = gl.getUniformLocation(B, 'uTime');

attempt('1. uniform1f, пока нет gl.useProgram', () => gl.uniform1f(uTimeA, 1));
gl.useProgram(A);
attempt('2. uniform1f для vec2 (нужен uniform2f)', () => gl.uniform1f(uResA, 160));
attempt('3. uniform2fv: 3 числа для vec2', () => gl.uniform2fv(uResA, [160, 100, 1]));
attempt('4. uniform2fv: 4 числа — не массив', () => gl.uniform2fv(uResA, [160, 100, 1, 2]));
attempt('5. uniform1i для float', () => gl.uniform1i(uTimeA, 1));
attempt('6. location программы B, а в работе A', () => gl.uniform1f(uTimeB, 1));
attempt('7. uniform1f(null, …): опечатка в имени', () => gl.uniform1f(gl.getUniformLocation(A, 'uTim'), 1));
attempt('8. uniformMatrix4fv для vec3', () => gl.uniformMatrix4fv(uColorA, false, new Float32Array(16)));
attempt('9. верно: uniform3f для vec3', () => gl.uniform3f(uColorA, 1, 0.6, 0.2));
attempt('10. верно: uniform2fv с двумя числами', () => gl.uniform2fv(uResA, [160, 100]));
`,
});

export const loopPlay = playground({
  id: 'webgl-loop-play',
  title: 'Шаг на кадр против шага на секунду: «замедли компьютер»',
  env: 'webgl',
  size: [320, 100],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}
const vsSource = \`#version 300 es
uniform vec2 uPos;
void main() {
  gl_Position = vec4(uPos, 0.0, 1.0);
  gl_PointSize = 16.0;
}\`;
const fsSource = \`#version 300 es
precision highp float;
uniform vec3 uColor;
out vec4 color;
void main() { color = vec4(uColor, 1.0); }\`;
const program = createProgram(gl, vsSource, fsSource);
const uPos = gl.getUniformLocation(program, 'uPos');
const uColor = gl.getUniformLocation(program, 'uColor');
gl.useProgram(program);
gl.clearColor(0.08, 0.1, 0.16, 1);

// Оба кружка идут слева направо за 3 секунды: путь 1.8, скорость 0.6 в секунду.
const SPEED = 0.6;
let perFrame = -0.9;      // нижний: прибавляет SPEED / 60 КАЖДЫЙ КАДР
let perSecond = -0.9;     // верхний: прибавляет SPEED · dt, где dt — настоящее время между кадрами
let prev = null;
let phase = -1;

function frame(t) {
  const dt = prev === null ? 0 : Math.min((t - prev) / 1000, 0.1);   // секунды; не больше 0.1 (см. «вкладка уснула»)
  prev = t;

  // Каждые 3 секунды — новый заход; нечётные заходы «компьютер тормозит»: кадр занимает ~45 мс
  const now = Math.floor(t / 3000);
  if (now !== phase) {
    phase = now;
    perFrame = perSecond = -0.9;
    console.log(phase % 2 ? 'заход ' + phase + ': кадр занимает ~45 мс (≈ 20 кадров/с)' : 'заход ' + phase + ': обычные 60 кадров/с');
  }
  if (phase % 2) {
    const end = performance.now() + 45;
    while (performance.now() < end) { /* имитация тяжёлого кадра */ }
  }

  perFrame += SPEED / 60;
  perSecond += SPEED * dt;

  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform3f(uColor, 1.0, 0.6, 0.2);   gl.uniform2f(uPos, perSecond, 0.35);  gl.drawArrays(gl.POINTS, 0, 1);
  gl.uniform3f(uColor, 0.3, 0.7, 1.0);   gl.uniform2f(uPos, perFrame, -0.35);  gl.drawArrays(gl.POINTS, 0, 1);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const uboPlay = playground({
  id: 'webgl-ubo-play',
  title: 'Одно значение — две программы: uniform-буфер Frame',
  env: 'webgl',
  size: [320, 160],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${VS_SCREEN}
// Один и тот же блок в обеих программах. std140 — договорённость о раскладке байт (см. таблицу в уроке)
const BLOCK = \`layout(std140) uniform Frame {
  vec3 uColor;     // смещение 0 (занимает 12 байт, но «место» — 16)
  float uTime;     // смещение 12: float влезает в хвост vec3
};\`;
const fsLeft = \`#version 300 es
precision highp float;
\${BLOCK}
out vec4 color;
void main() { color = vec4(uColor * (0.6 + 0.4 * sin(uTime * 2.0)), 1.0); }\`;
const fsRight = \`#version 300 es
precision highp float;
\${BLOCK}
out vec4 color;
void main() { color = vec4(1.0 - uColor * (0.6 + 0.4 * sin(uTime * 2.0)), 1.0); }\`;
const left = createProgram(gl, vsSource, fsLeft);
const right = createProgram(gl, vsSource, fsRight);

const BINDING = 0;                                   // «гнездо» контекста; одно на все программы
const ubo = gl.createBuffer();
for (const program of [left, right]) {
  const index = gl.getUniformBlockIndex(program, 'Frame');
  gl.uniformBlockBinding(program, index, BINDING);   // блок этой программы → гнездо 0
}
gl.bindBufferBase(gl.UNIFORM_BUFFER, BINDING, ubo);  // буфер → гнездо 0 (bindBase заодно привязывает и к общей цели)

// Раскладку спрашиваем у драйвера, а не считаем в уме
const index = gl.getUniformBlockIndex(left, 'Frame');
const size = gl.getActiveUniformBlockParameter(left, index, gl.UNIFORM_BLOCK_DATA_SIZE);
const [offColor, offTime] = gl.getActiveUniforms(left, gl.getUniformIndices(left, ['uColor', 'uTime']), gl.UNIFORM_OFFSET);
console.log('блок Frame: ' + size + ' байт; uColor с байта ' + offColor + ', uTime с байта ' + offTime);
gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
gl.bufferData(gl.UNIFORM_BUFFER, size, gl.DYNAMIC_DRAW);

const data = new Float32Array(size / 4);              // 4 байта на число
const half = canvas.width / 2;

function frame(t) {
  data.set([0.2, 0.55, 1.0], offColor / 4);           // смещение в байтах → в числах: делим на 4
  data[offTime / 4] = t / 1000;
  gl.bindBuffer(gl.UNIFORM_BUFFER, ubo);
  gl.bufferSubData(gl.UNIFORM_BUFFER, 0, data);       // ОДНА запись видна обеим программам

  gl.viewport(0, 0, half, canvas.height);
  gl.useProgram(left);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.viewport(half, 0, half, canvas.height);
  gl.useProgram(right);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

// ───────────────────────── демо для превью задач-функций ─────────────────────────

const DEMO_CLOCK = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    const clock = createClock({ maxDt: 0.1 });
    const rows = [1000, 1016, 1033, 6033, 6050].map((now) => {
      const { dt, time } = clock.tick(now);
      return now + ' мс → dt ' + dt.toFixed(3) + ' с, time ' + time.toFixed(3) + ' с';
    });
    console.log(rows.join('\\n'));
    console.log('вкладка спала 5 секунд (с 1033 до 6033): dt обрезан до maxDt = 0.1, time не прыгнул');
    const last = clock.tick(6066);
    // 0 + 0.016 + 0.017 + 0.1 (сон обрезан) + 0.017 + 0.016
    showResult(Math.abs(last.time - 0.166) < 1e-6 && Math.abs(last.dt - 0.016) < 1e-6,
      'после 6066 мс ждём dt 0.016 с и time 0.166 с, получили dt ' + last.dt.toFixed(3) + ', time ' + last.time.toFixed(3));
  } catch (e) { showResult(false, 'ошибка: ' + e.message); }
}`;

const DEMO_RESIZE = `
{ // ── демо для превью (тесты его не видят) ──
  // Экран стал плотнее: CSS 48×48 при dpr 2 → буфер 96×96 (на странице холст того же размера, пикселей больше).
  resize(48, 48, 2);
  draw();
  console.log('после resize(48, 48, 2): холст', canvas.width + '×' + canvas.height,
    '· VIEWPORT', Array.from(gl.getParameter(gl.VIEWPORT)).join(', '), '(ждём 0, 0, 96, 96 — квадрат по центру)');
}`;

const DEMO_SETTERS = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    gl.useProgram(program);
    const setters = uniformSetters(gl, program);
    console.log('setters:', Object.keys(setters).sort().join(', '), '(ждём 8 имён, массив — без «[0]»)');
    setUniforms(setters, { uTime: 1.5, uColor: [1, 0.5, 0.25], uLights: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8], uFlag: true, uNope: 42 });
    const read = (name) => { const v = gl.getUniform(program, gl.getUniformLocation(program, name)); return typeof v === 'object' ? Array.from(v) : [v]; };
    console.log('uTime →', read('uTime'), '· uColor →', read('uColor'), '· uLights[1] →', read('uLights[1]'), '· uFlag →', read('uFlag'));
    showResult(read('uTime')[0] === 1.5 && read('uLights[1]')[3] === Math.fround(0.8) && Object.keys(setters).length === 8, 'три uniform записаны одним setUniforms, лишнее имя пропущено');
  } catch (e) { showResult(false, 'ошибка: ' + e.message); }
}`;

// ───────────────────────── задачи ─────────────────────────

export const animatedColor = exercise({
  id: 'webgl-animated-color',
  title: 'Цвет меняется со временем: uTime в каждом кадре',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_SCREEN}
const fsSource = \`#version 300 es
precision highp float;
uniform float uTime;                       // секунды
out vec4 color;
void main() {
  float f = fract(uTime);                  // дробная часть: 0 → 1, потом снова 0
  color = vec4(f, 1.0 - f, 0.2, 1.0);      // красный растёт, зелёный падает
}\`;
const program = createProgram(gl, vsSource, fsSource);
const uTime = gl.getUniformLocation(program, 'uTime');

gl.useProgram(program);
gl.uniform1f(uTime, 0);                    // записали один раз — и цвет застыл

function frame(t) {                        // t — время кадра в миллисекундах
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_SCREEN}
const fsSource = \`#version 300 es
precision highp float;
uniform float uTime;
out vec4 color;
void main() {
  float f = fract(uTime);
  color = vec4(f, 1.0 - f, 0.2, 1.0);
}\`;
const program = createProgram(gl, vsSource, fsSource);
const uTime = gl.getUniformLocation(program, 'uTime');

gl.useProgram(program);
gl.uniform1f(uTime, 0);

function frame(t) {
  gl.uniform1f(uTime, t / 1000);           // миллисекунды → секунды; запись — до draw call
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `
const timeNow = () => gl.getUniform(program, gl.getUniformLocation(program, 'uTime'));
it('uTime равен времени последнего кадра в секундах', async () => {
  const t = await frames(3, 250);
  expect(timeNow()).toBeCloseTo(t / 1000, 4);
  const t2 = await frames(2, 250);
  expect(t2).toBeGreaterThan(t);
  expect(timeNow()).toBeCloseTo(t2 / 1000, 4);
});
it('цвет на экране — по времени', async () => {
  const t = (await frames(1, 130)) / 1000;
  const f = t - Math.floor(t);
  const [r, g, b] = pixel(32, 32);
  expect(Math.abs(r - f * 255)).toBeLessThanOrEqual(1.5);
  expect(Math.abs(g - (1 - f) * 255)).toBeLessThanOrEqual(1.5);
  expect(b).toBe(51);
});
it('одна запись uniform1f на каждый кадр, без ошибок', async () => {
  const before = glCalls('uniform1f').length;
  await frames(4);
  expect(glCalls('uniform1f').length - before).toBe(4);
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему цвет застыл', text: 'uniform хранит последнее записанное значение. Мы записали 0 один раз при настройке, а каждый кадр видеокарта берёт это же значение — картинка не меняется. Чтобы анимировать, значение нужно **писать в каждом кадре**.' },
      { title: 'Откуда время', text: 'В колбэк `requestAnimationFrame` браузер передаёт `t` — время в миллисекундах от старта страницы. Шейдеру удобнее секунды: делим на 1000.', code: 'const seconds = t / 1000;' },
      { title: 'Порядок внутри кадра', text: 'Сначала записываем uniform, потом рисуем: draw call берёт значения, которые стоят **в момент вызова**. Программа уже выбрана (`useProgram` в настройке), поэтому в кадре повторять `useProgram` не нужно.', code: 'gl.uniform1f(uTime, t / 1000);\ngl.drawArrays(gl.TRIANGLES, 0, 3);' },
    ],
    mistakes: [
      'Записать `gl.uniform1f(uTime, t)` без деления: время в миллисекундах, `fract` будет мелькать 1000 раз в секунду.',
      'Вызывать `getUniformLocation` в каждом кадре: он каждый раз возвращает новый объект, лишняя работа. Адрес берут один раз.',
      'Записать uniform после `drawArrays`: кадр нарисуется со значением прошлого кадра.',
    ],
  },
  hints: [
    'Какое значение шейдер читает во время draw call — то, что записано сейчас, или то, что было при настройке?',
    '`t` из `frame(t)` — миллисекунды; для `uTime` нужны секунды.',
  ],
});

export const uniformOrderBug = exercise({
  id: 'webgl-uniform-order-bug',
  title: 'Две половинки: uniform пишется «не в ту» программу',
  level: 'J',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_SCREEN}
const fsSource = \`#version 300 es
precision highp float;
uniform vec3 uColor;
out vec4 color;
void main() { color = vec4(uColor, 1.0); }\`;

// Нужно: левая половина оранжевая (1, 0.6, 0.2), правая синяя (0.2, 0.4, 1).
// Две программы с одним и тем же кодом: у каждой свой uColor.
const programA = createProgram(gl, vsSource, fsSource);
const programB = createProgram(gl, vsSource, fsSource);
const uColorA = gl.getUniformLocation(programA, 'uColor');
const uColorB = gl.getUniformLocation(programB, 'uColor');

// «Настроим цвета заранее»
gl.uniform3f(uColorA, 1.0, 0.6, 0.2);
gl.uniform3f(uColorB, 0.2, 0.4, 1.0);

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);

gl.viewport(0, 0, 32, 64);
gl.useProgram(programA);
gl.drawArrays(gl.TRIANGLES, 0, 3);

gl.viewport(32, 0, 32, 64);
gl.useProgram(programB);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_SCREEN}
const fsSource = \`#version 300 es
precision highp float;
uniform vec3 uColor;
out vec4 color;
void main() { color = vec4(uColor, 1.0); }\`;

const programA = createProgram(gl, vsSource, fsSource);
const programB = createProgram(gl, vsSource, fsSource);
const uColorA = gl.getUniformLocation(programA, 'uColor');
const uColorB = gl.getUniformLocation(programB, 'uColor');

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);

gl.viewport(0, 0, 32, 64);
gl.useProgram(programA);
gl.uniform3f(uColorA, 1.0, 0.6, 0.2);       // uniform принадлежит программе, которая выбрана СЕЙЧАС
gl.drawArrays(gl.TRIANGLES, 0, 3);

gl.viewport(32, 0, 32, 64);
gl.useProgram(programB);
gl.uniform3f(uColorB, 0.2, 0.4, 1.0);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  tests: `
it('слева оранжевый, справа синий', () => {
  expect(pixel(8, 32)).toEqual(${ORANGE});
  expect(pixel(24, 50)).toEqual(${ORANGE});
  expect(pixel(40, 32)).toEqual([51, 102, 255, 255]);
  expect(pixel(56, 10)).toEqual([51, 102, 255, 255]);
});
it('ни одной ошибки WebGL', () => {
  expect(glErrors()).toEqual([]);
});
it('каждый uniform записан ПОСЛЕ useProgram своей программы', () => {
  const names = glCalls().map((c) => c.name);
  const firstUse = names.indexOf('useProgram');
  const writes = names.map((n, i) => (n === 'uniform3f' ? i : -1)).filter((i) => i >= 0);
  expect(writes.length).toBe(2);
  expect(writes[0]).toBeGreaterThan(firstUse);
  const uses = names.map((n, i) => (n === 'useProgram' ? i : -1)).filter((i) => i >= 0);
  expect(uses.filter((i) => i < writes[1]).length).toBeGreaterThanOrEqual(2);   // к моменту второй записи выбрана уже B
});
`,
  walkthrough: {
    steps: [
      { title: 'Что показал журнал', text: 'В журнале на обеих строках `uniform3f` — `INVALID_OPERATION` с подсказкой про `useProgram`. Картинка при этом чёрная: у слинкованной программы все uniform равны нулю, `vec3(0)` — чёрный цвет.' },
      { title: 'Куда пишет uniform3f', text: 'Вызовы `uniform*` не принимают программу как аргумент: они пишут в **текущую** (последнюю выбранную `useProgram`). Пока ни одна не выбрана — писать некуда, а когда выбрана B, location от A чужой: тоже `INVALID_OPERATION`.' },
      { title: 'Исправление', text: 'Записывать uniform сразу после `useProgram` своей программы, перед её draw call.', code: 'gl.useProgram(programA);\ngl.uniform3f(uColorA, 1.0, 0.6, 0.2);\ngl.drawArrays(gl.TRIANGLES, 0, 3);' },
    ],
    mistakes: [
      'Решить, что uniform «общий для контекста»: у каждой программы свои значения, они хранятся в программе.',
      'Оставить запись в начале и добавить `useProgram` только перед первым draw call: к моменту записи программа всё ещё не выбрана.',
      'Записать оба uniform после `useProgram(programB)`: location от A в B — `INVALID_OPERATION`.',
    ],
  },
  hints: [
    'Загляни в журнал: какая ошибка у `uniform3f` и что в подсказке?',
    'Кому адресована запись `uniform*`, если программа в аргументах не указана?',
  ],
});

export const orbit = exercise({
  id: 'webgl-orbit',
  title: 'Точка бегает по кругу',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
const vsSource = \`#version 300 es
uniform vec2 uCenter;                      // положение точки в clip space (−1…1)
void main() {
  gl_Position = vec4(uCenter, 0.0, 1.0);
  gl_PointSize = 8.0;
}\`;
const fsSource = \`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(1.0, 0.6, 0.2, 1.0); }\`;
const program = createProgram(gl, vsSource, fsSource);
const uCenter = gl.getUniformLocation(program, 'uCenter');

// Нужно: точка идёт по окружности радиуса 0.6 вокруг (0, 0), один оборот за 2000 мс.
// В момент t = 0 она справа: (0.6, 0). Угол — против часовой стрелки.
const RADIUS = 0.6;
const PERIOD = 2000;

gl.useProgram(program);
gl.clearColor(0, 0, 0, 1);

function frame(t) {
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(uCenter, RADIUS, 0);        // пока стоит на месте
  gl.drawArrays(gl.POINTS, 0, 1);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
const vsSource = \`#version 300 es
uniform vec2 uCenter;
void main() {
  gl_Position = vec4(uCenter, 0.0, 1.0);
  gl_PointSize = 8.0;
}\`;
const fsSource = \`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(1.0, 0.6, 0.2, 1.0); }\`;
const program = createProgram(gl, vsSource, fsSource);
const uCenter = gl.getUniformLocation(program, 'uCenter');

const RADIUS = 0.6;
const PERIOD = 2000;

gl.useProgram(program);
gl.clearColor(0, 0, 0, 1);

function frame(t) {
  const angle = (t / PERIOD) * Math.PI * 2;          // доля оборота × 2π
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(uCenter, RADIUS * Math.cos(angle), RADIUS * Math.sin(angle));
  gl.drawArrays(gl.POINTS, 0, 1);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `
// пиксель, где должна быть точка в момент t мс (холст 64×64, clip space −1…1 → 0…64)
function dotAt(t) {
  const a = (t / 2000) * Math.PI * 2;
  return [((Math.cos(a) * 0.6 + 1) / 2) * 64, ((Math.sin(a) * 0.6 + 1) / 2) * 64];
}
function check(t) {
  const [x, y] = dotAt(t);
  expect(pixel(x, y)).toEqual(${ORANGE});
  expect(pixel(64 - x, 64 - y)).toEqual([0, 0, 0, 255]);        // на противоположной стороне пусто
}
it('в нужный момент точка в нужном месте', async () => {
  check(await frames(1, 250));
});
it('и через четверть оборота — уже в другом (кадр очищается)', async () => {
  const before = dotAt(await frames(1, 100));
  const t = await frames(1, 500);                                // 500 мс = четверть оборота
  check(t);
  const [x0, y0] = before;
  expect(pixel(x0, y0)).toEqual([0, 0, 0, 255]);
});
it('радиус ровно 0.6: на оборотах (t кратно 2000) центр точки в пикселе 51.2', async () => {
  const now = await frames(0);
  await frames(1, 2000 - (now % 2000));              // дошли до целого оборота: угол 0
  expect(pixel(54, 32)).toEqual(${ORANGE});          // точка 8×8: 47.2…55.2 по x
  expect(pixel(46, 32)).toEqual([0, 0, 0, 255]);
  expect(pixel(51, 29)).toEqual(${ORANGE});
});
it('программа создаётся один раз, в кадрах — только записи и рисование', async () => {
  await frames(3);
  expect(glCalls('createProgram').length).toBe(1);
  expect(glCalls().filter((c) => c.frame > 0 && /^(create|link|compile|bufferData)/.test(c.name))).toEqual([]);
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Время → угол', text: 'Оборот занимает `PERIOD` = 2000 мс. Доля оборота в момент `t` — `t / PERIOD` (при t = 500 это 0.25, четверть). Полный оборот — 2π радиан, значит `angle = t / PERIOD · 2π`.', code: 'const angle = (t / PERIOD) * Math.PI * 2;' },
      { title: 'Угол → положение', text: 'Точка окружности радиуса R: `x = R · cos(angle)`, `y = R · sin(angle)`. При angle = 0: (R, 0) — справа. При π/2 (t = 500): (0, R) — сверху. Против часовой стрелки, как в математике (в clip space y вверх).', code: 'gl.uniform2f(uCenter, RADIUS * Math.cos(angle), RADIUS * Math.sin(angle));' },
      { title: 'Проверка на числах', text: 'При t = 500: angle = π/2, cos = 0, sin = 1 → центр (0, 0.6) в clip space. В пикселях 64×64: x = (0 + 1)/2 · 64 = 32, y = (0.6 + 1)/2 · 64 = 51.2. Точка 8×8 закрасит пиксели от 47.2 до 55.2 по y.' },
    ],
    mistakes: [
      'Передать в `Math.cos` миллисекунды без перевода в долю оборота: точка заметалась бы в сотни раз быстрее.',
      'Считать угол в градусах: `Math.cos` и `Math.sin` ждут радианы.',
      'Создать программу или буфер внутри `frame`: утечка объектов и сотни лишних вызовов в секунду.',
    ],
  },
  hints: [
    'Сколько оборотов прошло к моменту `t`? А сколько это радиан?',
    'Точка окружности радиуса R под углом a: (R·cos a, R·sin a).',
  ],
});

export const createClock = exercise({
  id: 'webgl-create-clock',
  title: '🔧 createClock: dt и время без скачков',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_CLOCK,
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });

// Часы анимации: createClock({ maxDt = 0.1, scale = 1 }) → { tick(nowMs) → { dt, time } }
// tick зовут в начале каждого кадра с t из requestAnimationFrame.
//  - первый tick: dt = 0, time = 0 (прошлого кадра ещё нет);
//  - иначе raw = (nowMs − прошлый nowMs) / 1000 секунд, но не меньше 0 (время назад — 0);
//  - dt = min(raw, maxDt) · scale — вкладка спала 5 секунд, а кадр делает шаг не больше maxDt;
//  - time = сумма всех dt (а не nowMs): после «сна» и при scale ≠ 1 время идёт «по часам анимации»;
//  - у каждого createClock своё состояние.
function createClock(options = {}) {
  return {
    tick(nowMs) {
      return { dt: 0, time: 0 };
    },
  };
}
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });

function createClock({ maxDt = 0.1, scale = 1 } = {}) {
  let prev = null;
  let time = 0;
  return {
    tick(nowMs) {
      let dt = 0;
      if (prev !== null) {
        const raw = Math.max(0, (nowMs - prev) / 1000);
        dt = Math.min(raw, maxDt) * scale;
      }
      prev = nowMs;
      time += dt;
      return { dt, time };
    },
  };
}
`,
  tests: `
it('первый тик: dt = 0 и time = 0, а не время от старта страницы', () => {
  const c = createClock();
  expect(c.tick(123456)).toEqual({ dt: 0, time: 0 });
});
it('dt — в секундах, time — их сумма', () => {
  const c = createClock();
  c.tick(1000);
  const a = c.tick(1016);
  expect(a.dt).toBeCloseTo(0.016, 6);
  expect(a.time).toBeCloseTo(0.016, 6);
  const b = c.tick(1050);
  expect(b.dt).toBeCloseTo(0.034, 6);
  expect(b.time).toBeCloseTo(0.05, 6);
});
it('вкладка спала 5 секунд: dt обрезан до maxDt, time не прыгает', () => {
  const c = createClock();
  c.tick(0);
  c.tick(16);
  const r = c.tick(5016);
  expect(r.dt).toBeCloseTo(0.1, 9);
  expect(r.time).toBeCloseTo(0.116, 9);
});
it('maxDt и scale настраиваются: scale замедляет и dt, и time', () => {
  const c = createClock({ maxDt: 0.05, scale: 0.5 });
  c.tick(0);
  expect(c.tick(20).dt).toBeCloseTo(0.01, 9);       // 0.02 · 0.5
  expect(c.tick(1000).dt).toBeCloseTo(0.025, 9);    // min(0.98, 0.05) · 0.5
  expect(c.tick(1000).time).toBeCloseTo(0.035, 9);
});
it('время не идёт назад, а часы независимы', () => {
  const c = createClock();
  c.tick(500);
  expect(c.tick(400).dt).toBe(0);
  const other = createClock();
  expect(other.tick(900)).toEqual({ dt: 0, time: 0 });
  expect(c.tick(450).dt).toBeCloseTo(0.05, 9);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем dt', text: '«Прибавить 0.01 за кадр» — скорость зависит от частоты кадров: на мониторе 144 Гц объект бежит в 2,4 раза быстрее, чем на 60 Гц, и замедляется вместе с тормозами. «Прибавить скорость · dt», где dt — реальное время между кадрами, даёт одинаковый путь за секунду при любой частоте.' },
      { title: 'Первый кадр и «назад»', text: 'При первом `tick` прошлого кадра нет — `dt = 0`. Иначе `time` сразу стал бы равен времени от старта страницы. `Math.max(0, …)` защищает от отрицательного dt, если время почему-то пошло назад.', code: 'const raw = Math.max(0, (nowMs - prev) / 1000);' },
      { title: 'Ограничение dt', text: 'Когда вкладка в фоне, браузер останавливает `requestAnimationFrame`; при возвращении первый dt — секунды или минуты. Физика с таким шагом «взрывается», объекты телепортируются. Поэтому dt обрезают: `Math.min(raw, maxDt)`. Анимация чуть отстанет от часов, но не сломается.', code: 'dt = Math.min(raw, maxDt) * scale;' },
      { title: 'time — сумма dt', text: 'Если брать `time = nowMs / 1000`, он прыгнет после сна и не подчинится `scale`. Сумма уже обрезанных dt идёт «по часам анимации» — именно её отдают в `uTime`.', code: 'time += dt;' },
    ],
    mistakes: [
      'Хранить «прошлое время» внутри `tick` как глобальную переменную: два счётчика поделят одно состояние.',
      'Умножать на `scale` только `dt`, а `time` брать из `nowMs`: замедление не повлияет на время.',
      'Обрезать `nowMs`, а не `dt`: часы «застрянут» навсегда.',
    ],
  },
  hints: [
    'Нужно помнить прошлый `nowMs` и накопленный `time` — замкнуть их в `createClock`.',
    'Порядок: raw → min с maxDt → умножить на scale → прибавить к time.',
  ],
});

export const resizeBug = exercise({
  id: 'webgl-resize-bug',
  title: 'После изменения размера квадрат стал прямоугольником',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_RESIZE,
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
const vsSource = \`#version 300 es
in vec2 aPosition;
uniform float uAspect;                      // ширина / высота буфера кадра
void main() {
  gl_Position = vec4(aPosition.x / uAspect, aPosition.y, 0.0, 1.0);   // сжимаем по x — квадрат остаётся квадратом
}\`;
const fsSource = \`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(1.0, 0.6, 0.2, 1.0); }\`;
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');
const uAspect = gl.getUniformLocation(program, 'uAspect');

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5,  0.5, -0.5,  -0.5, 0.5,  0.5, 0.5]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);

gl.useProgram(program);
gl.uniform1f(uAspect, canvas.width / canvas.height);

// Размер на экране изменился (CSS-пиксели и devicePixelRatio): подгони буфер кадра и всё, что от него зависит.
function resize(cssWidth, cssHeight, dpr) {
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
}

function draw() {
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
draw();
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
const vsSource = \`#version 300 es
in vec2 aPosition;
uniform float uAspect;
void main() {
  gl_Position = vec4(aPosition.x / uAspect, aPosition.y, 0.0, 1.0);
}\`;
const fsSource = \`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(1.0, 0.6, 0.2, 1.0); }\`;
const program = createProgram(gl, vsSource, fsSource);
const aPosition = gl.getAttribLocation(program, 'aPosition');
const uAspect = gl.getUniformLocation(program, 'uAspect');

const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5,  0.5, -0.5,  -0.5, 0.5,  0.5, 0.5]), gl.STATIC_DRAW);
gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(aPosition);

gl.useProgram(program);
gl.uniform1f(uAspect, canvas.width / canvas.height);

function resize(cssWidth, cssHeight, dpr) {
  const width = Math.round(cssWidth * dpr);
  const height = Math.round(cssHeight * dpr);
  if (canvas.width !== width || canvas.height !== height) {   // присваивание пересоздаёт буфер — только при изменении
    canvas.width = width;
    canvas.height = height;
  }
  gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);   // viewport сам не меняется
  gl.useProgram(program);                                            // uniform пишется в текущую программу
  gl.uniform1f(uAspect, gl.drawingBufferWidth / gl.drawingBufferHeight);
}

function draw() {
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
draw();
`,
  tests: `
it('буфер 128×64 при CSS 128×64 и dpr 1: квадрат 32×32 по центру', () => {
  resize(128, 64, 1);
  draw();
  expect([canvas.width, canvas.height]).toEqual([128, 64]);
  expect(pixel(64, 32)).toEqual(${ORANGE});
  expect(pixel(49, 32)).toEqual(${ORANGE});     // левый край квадрата — 48
  expect(pixel(46, 32)).toEqual([0, 0, 0, 255]);
  expect(pixel(78, 32)).toEqual(${ORANGE});
  expect(pixel(82, 32)).toEqual([0, 0, 0, 255]);
  expect(pixel(64, 17)).toEqual(${ORANGE});     // верх и низ — 16 и 48
  expect(pixel(64, 13)).toEqual([0, 0, 0, 255]);
});
it('viewport занимает весь новый буфер', () => {
  resize(128, 64, 1);
  expect(Array.from(gl.getParameter(gl.VIEWPORT))).toEqual([0, 0, 128, 64]);
});
it('dpr учитывается: CSS 40×20 при dpr 2 → буфер 80×40, квадрат 20×20', () => {
  resize(40, 20, 2);
  draw();
  expect([canvas.width, canvas.height]).toEqual([80, 40]);
  expect(pixel(31, 20)).toEqual(${ORANGE});     // 30…50 по x, 10…30 по y
  expect(pixel(28, 20)).toEqual([0, 0, 0, 255]);
  expect(pixel(40, 11)).toEqual(${ORANGE});
  expect(pixel(40, 7)).toEqual([0, 0, 0, 255]);
});
it('вернули узкий буфер — снова квадрат; ошибок нет; новых программ нет', () => {
  resize(32, 64, 1);
  draw();
  expect(pixel(16, 32)).toEqual(${ORANGE});
  expect(pixel(16, 49)).toEqual([0, 0, 0, 255]);   // aspect 0.5: по x квадрат растянут до ±1 — полоса на всю ширину, по y 16…48
  expect(glCalls('createProgram').length).toBe(1);
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что сломалось', text: 'Присваивание `canvas.width` пересоздаёт буфер кадра, а вот состояние контекста — viewport и uniform программы — **само не меняется**. `viewport` остаётся 64×64 из старых времён: картинка рисуется в левом нижнем углу. А `uAspect` хранит старое отношение сторон, поэтому по x квадрат не сжимается.' },
      { title: 'Исправить viewport', text: 'Размер берём из `gl.drawingBufferWidth` и `gl.drawingBufferHeight` — это реальный размер буфера (браузер мог выдать меньше, чем попросили).', code: 'gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);' },
      { title: 'Обновить uniform', text: 'Всё, что зависит от размера (отношение сторон, `uResolution`, матрица проекции), пересчитывается при ресайзе. Помни урок про порядок: `uniform1f` пишет в текущую программу — перед записью `useProgram(program)`, ведь в реальном приложении между ресайзом и прошлой записью могла быть выбрана другая.', code: 'gl.useProgram(program);\ngl.uniform1f(uAspect, gl.drawingBufferWidth / gl.drawingBufferHeight);' },
      { title: 'Чего НЕ пересоздавать', text: 'Программа, буферы и VAO от размера не зависят — они живут дальше. Пересоздаются только вещи, чей размер привязан к экрану (текстуры и framebuffer в постобработке — уроки 06 и 40/09).' },
    ],
    mistakes: [
      'Забыть `gl.viewport`: картинка в углу или обрезана, ошибок нет.',
      'Брать размер из `canvas.clientWidth` без dpr: буфер меньше экрана, картинка мыльная.',
      'Пересоздавать программу при каждом `resize`: дорогая компиляция в событии, которое летит десятки раз за перетаскивание окна.',
    ],
  },
  hints: [
    'Что из состояния контекста автоматически следует за размером холста — а что нет?',
    'Нужны два изменения: `viewport` и uniform с отношением сторон. Для uniform сначала `useProgram`.',
  ],
});

export const uniformSetters = exercise({
  id: 'webgl-uniform-setters',
  title: '🔧 uniformSetters: «имя → функция записи» по интроспекции, как WebGLUniforms',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_SETTERS,
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
const vsSource = \`#version 300 es
uniform float uTime;
uniform vec2 uRes;
uniform vec3 uColor;
uniform vec4 uLights[2];
uniform mat4 uM;
uniform int uMode;
uniform bool uFlag;
out vec4 vColor;
void main() {
  vec4 l = uLights[0] + uLights[1];
  vColor = vec4(uColor * uTime, uFlag ? 1.0 : 0.0) + l * float(uMode) + vec4(uRes, 0.0, 0.0);
  gl_Position = uM * vec4(0.0, 0.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}\`;
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;
in vec4 vColor;
out vec4 color;
void main() { color = vColor + texture(uTex, vec2(0.5)); }\`;
const program = createProgram(gl, vsSource, fsSource);

// uniformSetters(gl, program) → { имя: (значение) => void }.
// Обойти активные uniform: gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) и gl.getActiveUniform(program, i)
// (name, size, type). Для каждого — getUniformLocation(program, info.name); null (uniform из блока) пропустить.
//  - имя массива приходит как «uLights[0]»: ключ — «uLights» (без «[0]»); массив — когда name заканчивается на «[0]»;
//  - FLOAT → uniform1f (массив: uniform1fv); FLOAT_VEC2/3/4 → uniform2fv/3fv/4fv(location, значение);
//    INT, BOOL, SAMPLER_2D → uniform1i (массив: uniform1iv); FLOAT_MAT3/MAT4 → uniformMatrix3fv/4fv(location, false, значение);
//    другие типы — пропустить (setter не создаётся);
//  - значение — число, boolean, массив или Float32Array;
//  - если значение такое же, как в прошлый раз у этого setter, вызов gl пропускается (так делает Three.js);
//  - useProgram setter НЕ вызывает: программа к этому моменту уже выбрана.
// setUniforms(setters, values) — вызвать setter для каждого имени из values; имена без setter молча пропустить
// (компилятор выкинул неиспользуемый uniform — не ошибка, как в уроке 02).
function uniformSetters(gl, program) {
  return {};
}

function setUniforms(setters, values) {
}
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
const vsSource = \`#version 300 es
uniform float uTime;
uniform vec2 uRes;
uniform vec3 uColor;
uniform vec4 uLights[2];
uniform mat4 uM;
uniform int uMode;
uniform bool uFlag;
out vec4 vColor;
void main() {
  vec4 l = uLights[0] + uLights[1];
  vColor = vec4(uColor * uTime, uFlag ? 1.0 : 0.0) + l * float(uMode) + vec4(uRes, 0.0, 0.0);
  gl_Position = uM * vec4(0.0, 0.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}\`;
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;
in vec4 vColor;
out vec4 color;
void main() { color = vColor + texture(uTex, vec2(0.5)); }\`;
const program = createProgram(gl, vsSource, fsSource);

function writerFor(gl, type, isArray, loc) {
  switch (type) {
    case gl.FLOAT: return isArray ? (v) => gl.uniform1fv(loc, v) : (v) => gl.uniform1f(loc, v);
    case gl.FLOAT_VEC2: return (v) => gl.uniform2fv(loc, v);
    case gl.FLOAT_VEC3: return (v) => gl.uniform3fv(loc, v);
    case gl.FLOAT_VEC4: return (v) => gl.uniform4fv(loc, v);
    case gl.INT:
    case gl.BOOL:
    case gl.SAMPLER_2D: return isArray ? (v) => gl.uniform1iv(loc, v) : (v) => gl.uniform1i(loc, v);
    case gl.FLOAT_MAT3: return (v) => gl.uniformMatrix3fv(loc, false, v);
    case gl.FLOAT_MAT4: return (v) => gl.uniformMatrix4fv(loc, false, v);
    default: return null;
  }
}

function toList(v) {
  return typeof v === 'object' ? Array.from(v) : [Number(v)];
}

function withCache(write) {
  let last = null;
  return (v) => {
    const list = toList(v);
    if (last && last.length === list.length && last.every((x, i) => x === list[i])) return;
    write(v);
    last = list;
  };
}

function uniformSetters(gl, program) {
  const setters = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    const loc = gl.getUniformLocation(program, info.name);
    if (loc === null) continue;                              // uniform из блока: адреса нет
    const isArray = info.name.endsWith('[0]');
    const write = writerFor(gl, info.type, isArray, loc);
    if (write) setters[info.name.replace(/\\[0\\]$/, '')] = withCache(write);
  }
  return setters;
}

function setUniforms(setters, values) {
  for (const name of Object.keys(values)) {
    if (setters[name]) setters[name](values[name]);
  }
}
`,
  tests: `
const read = (name) => {
  const v = gl.getUniform(program, gl.getUniformLocation(program, name));
  return typeof v === 'object' ? Array.from(v) : [v];
};
it('ключи — имена активных uniform, массив без «[0]»', () => {
  gl.useProgram(program);
  const s = uniformSetters(gl, program);
  expect(Object.keys(s).sort()).toEqual(['uColor', 'uFlag', 'uLights', 'uM', 'uMode', 'uRes', 'uTex', 'uTime']);
  expect(typeof s.uTime).toBe('function');
});
it('float, vec2, vec3 (обычный массив и Float32Array), int, bool', () => {
  gl.useProgram(program);
  const s = uniformSetters(gl, program);
  s.uTime(0.5);
  s.uRes([64, 32]);
  s.uColor([1, 0.5, 0.25]);
  s.uMode(3);
  s.uFlag(true);
  expect(read('uTime')).toEqual([0.5]);
  expect(read('uRes')).toEqual([64, 32]);
  expect(read('uColor')).toEqual([1, 0.5, 0.25]);
  expect(read('uMode')).toEqual([3]);
  expect(read('uFlag')).toEqual([true]);
  s.uColor(new Float32Array([0, 0.25, 0.5]));
  expect(read('uColor')).toEqual([0, 0.25, 0.5]);
  expect(glErrors()).toEqual([]);
});
it('массив vec4 одним вызовом, матрица без transpose, sampler — номер юнита', () => {
  gl.useProgram(program);
  const s = uniformSetters(gl, program);
  s.uLights([1, 2, 3, 4, 5, 6, 7, 8]);
  expect(read('uLights[0]')).toEqual([1, 2, 3, 4]);
  expect(read('uLights[1]')).toEqual([5, 6, 7, 8]);
  const m = new Float32Array(16);
  m[0] = 2; m[5] = 3; m[10] = 4; m[12] = 7; m[15] = 1;      // столбцовый порядок: m[12] — сдвиг по x
  s.uM(m);
  expect(read('uM')).toEqual(Array.from(m));
  s.uTex(2);
  expect(read('uTex')).toEqual([2]);
  expect(glErrors()).toEqual([]);
});
it('setUniforms: пишет нужные, лишние имена молча пропускает', () => {
  gl.useProgram(program);
  const s = uniformSetters(gl, program);
  setUniforms(s, { uTime: 2.5, uColor: [0.5, 0.5, 1], uMissing: 42 });
  expect(read('uTime')).toEqual([2.5]);
  expect(read('uColor')).toEqual([0.5, 0.5, 1]);
  expect(glErrors()).toEqual([]);
});
it('то же значение — без вызова gl, новое — с вызовом', () => {
  gl.useProgram(program);
  const s = uniformSetters(gl, program);
  const f0 = glCalls('uniform1f').length;
  s.uTime(0.75);
  s.uTime(0.75);
  expect(glCalls('uniform1f').length - f0).toBe(1);
  s.uTime(0.5);
  expect(glCalls('uniform1f').length - f0).toBe(2);
  const v0 = glCalls('uniform3fv').length;
  s.uColor([1, 0.5, 0.25]);
  s.uColor(new Float32Array([1, 0.5, 0.25]));
  expect(glCalls('uniform3fv').length - v0).toBe(1);
  s.uColor([1, 0.5, 0.5]);
  expect(glCalls('uniform3fv').length - v0).toBe(2);
});
it('два набора setters не делят кэш; программа не меняется', () => {
  gl.useProgram(program);
  const a = uniformSetters(gl, program);
  const b = uniformSetters(gl, program);
  a.uTime(9);
  const f0 = glCalls('uniform1f').length;
  b.uTime(9);
  expect(glCalls('uniform1f').length - f0).toBe(1);
  expect(glCalls('useProgram').length).toBeLessThanOrEqual(7);
});
`,
  walkthrough: {
    steps: [
      { title: 'Интроспекция: что есть в программе', text: 'После линковки драйвер знает все **активные** uniform (использованные в шейдерах). `getProgramParameter(program, ACTIVE_UNIFORMS)` — сколько их, `getActiveUniform(program, i)` — `name`, `size` (длина массива, у обычного 1) и `type` (константа вроде `FLOAT_VEC3`). Это те же сведения, что в уроке 02.' },
      { title: 'Имя и адрес', text: 'Массив `uniform vec4 uLights[2]` приходит одной записью с именем `uLights[0]` и `size` 2. Адрес — `getUniformLocation(program, info.name)` (с `[0]`): запись по нему охватывает весь массив. Ключ для пользователя — без `[0]`. Если адрес `null` — uniform из блока (UBO): через `uniform*` его не записать.', code: 'const isArray = info.name.endsWith(\'[0]\');\nconst key = info.name.replace(/\\[0\\]$/, \'\');' },
      { title: 'Тип → вызов', text: 'Вызов выбирается по `type`. Для векторов и массивов удобна `*fv` (значение — массив или `Float32Array`): `uniform3fv(loc, [r, g, b])`. Матрицы — `uniformMatrix4fv(loc, false, m)`. `BOOL` и `SAMPLER_2D` пишутся как целое: `uniform1i`. Замыкание `(v) => gl.uniform3fv(loc, v)` запоминает location, поэтому `getUniformLocation` вызывается один раз.', code: 'case gl.FLOAT_VEC3: return (v) => gl.uniform3fv(loc, v);' },
      { title: 'Кэш', text: 'Запись в uniform — вызов в драйвер, а значения чаще всего не меняются (цвет материала, матрица неподвижного объекта). Каждый setter помнит последний записанный список чисел и пропускает вызов, если новый такой же. Сравнивать нужно **содержимое**: `[1, 0.5]` и `Float32Array [1, 0.5]` — одно значение.', code: 'if (last && last.length === list.length && last.every((x, i) => x === list[i])) return;' },
      { title: 'setUniforms', text: 'Материал отдаёт набор значений по именам; если в программе какого-то uniform нет (компилятор выкинул), `setters[name]` — `undefined`. Это не ошибка, поэтому пропускаем молча — иначе смена шейдера ломала бы код.' },
    ],
    mistakes: [
      'Придумать имя адреса самому: берите именно `info.name` из `getActiveUniform` (у массива оно с `[0]`) — так адрес гарантированно найдётся.',
      'Записывать матрицу с `transpose = true`: у нас column-major (урок 07), `false` всегда.',
      'Сравнивать значения через `===` для массивов: `[1] === [1]` — `false`, кэш никогда не сработает.',
      'Вызывать `getUniformLocation` внутри setter: каждый раз новый объект и лишняя работа.',
    ],
  },
  hints: [
    'Для каждого i от 0 до ACTIVE_UNIFORMS − 1: `getActiveUniform` → name, type; `getUniformLocation(program, name)` → loc.',
    'Выбор вызова по `info.type`: сравнивай с `gl.FLOAT`, `gl.FLOAT_VEC3`, `gl.FLOAT_MAT4`, `gl.SAMPLER_2D`…',
    'Кэш — замыкание: `let last = null;` и сравнение элементов двух списков.',
  ],
});

// ───────────────────────── квизы ─────────────────────────

export const uniformCallQuiz = quiz({
  id: 'webgl-uniform-call-quiz',
  level: 'J',
  question: 'В шейдере объявлено uniform vec2 uSize[2]; (массив из двух vec2). Какой вызов запишет оба значения: (10, 20) и (30, 40)?',
  options: [
    { text: 'gl.uniform2fv(gl.getUniformLocation(program, \'uSize\'), [10, 20, 30, 40])', correct: true, explain: 'Адрес массива — адрес его нулевого элемента; `uniform2fv` читает пары чисел и записывает столько элементов, сколько влезло: 4 числа = 2 vec2.' },
    { text: 'gl.uniform2f(loc, 10, 20) и ещё раз gl.uniform2f(loc, 30, 40)', explain: 'Оба вызова пишут в один и тот же нулевой элемент: второй затрёт первый, элемент 1 останется нулевым.' },
    { text: 'gl.uniform4fv(loc, [10, 20, 30, 40])', explain: 'Тип вызова не совпадает с объявлением (vec4 вместо vec2): `INVALID_OPERATION`.' },
    { text: 'gl.uniform1fv(loc, [10, 20, 30, 40])', explain: '`uniform1fv` — для float, не для vec2: `INVALID_OPERATION`.' },
  ],
});

export const std140Quiz = quiz({
  id: 'webgl-std140-quiz',
  level: 'M',
  question: 'Блок layout(std140) uniform B { vec3 a; float b; vec3 c; mat4 m; }; С какого байта лежит c и сколько байт займёт весь блок?',
  options: [
    { text: 'c — с байта 16, блок — 96 байт', correct: true, explain: 'a занимает байты 0–11, `float b` встаёт в «хвост» vec3 (байт 12), потому что выравнивание float — 4. Следующий vec3 выравнивается на 16: байт 16. После c (16–27) до границы 32 — пустое место, mat4 (4 столбца по 16 байт) идёт с байта 32 до 96. В Chrome драйвер так и ответил.' },
    { text: 'c — с байта 16, блок — 80 байт', explain: 'mat4 — это 4 столбца по 16 байт = 64, а начинается она с байта 32: 32 + 64 = 96.' },
    { text: 'c — с байта 12: 3 + 1 = 4 числа подряд', explain: 'vec3 в std140 выравнивается на 16 байт. Сплошной упаковки «числа подряд» в std140 нет.' },
    { text: 'c — с байта 20, блок — 100 байт', explain: 'Адрес vec3 обязан делиться на 16, а 20 не делится.' },
  ],
});

export const relinkQuiz = quiz({
  id: 'webgl-relink-quiz',
  level: 'M',
  question: 'Программа слинкована, записано gl.uniform1f(uTime, 7). Затем вызван gl.linkProgram(program) ещё раз (тот же исходный код). Что с uTime?',
  options: [
    { text: 'Значение сброшено в 0, а старый location uTime недействителен — нужно запросить заново', correct: true, explain: 'Повторная линковка создаёт программу заново: все uniform обнуляются, а прежние `WebGLUniformLocation` перестают работать (запись по ним — `INVALID_OPERATION`). Опыт в Chrome.' },
    { text: 'Значение 7 сохранилось, location тот же', explain: 'Нет: линковка начинается с чистого листа.' },
    { text: 'Значение сохранилось, но location надо запросить заново', explain: 'Значения обнуляются вместе с адресами.' },
    { text: 'Значение 0, а старый location работает', explain: 'Старые адреса недействительны: запись по ним даёт `INVALID_OPERATION`.' },
  ],
});
