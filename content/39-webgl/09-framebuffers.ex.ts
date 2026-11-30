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

/** Прямоугольники в clip space: rect(x0, y0, x1, y1, [r, g, b, a], z = 0) рисует в ТЕКУЩИЙ framebuffer. */
const RECTS = `
const rectProgram = createProgram(gl, \`#version 300 es
layout(location = 0) in vec2 aPos;
uniform float uZ;
void main() { gl_Position = vec4(aPos, uZ, 1.0); }\`, \`#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 color;
void main() { color = uColor; }\`);
const uRectColor = gl.getUniformLocation(rectProgram, 'uColor');
const uRectZ = gl.getUniformLocation(rectProgram, 'uZ');
const rectBuffer = gl.createBuffer();
const rectVao = gl.createVertexArray();
gl.bindVertexArray(rectVao);
gl.bindBuffer(gl.ARRAY_BUFFER, rectBuffer);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(0);
gl.bindVertexArray(null);

// rect(x0, y0, x1, y1, [r, g, b, a], z) — прямоугольник в clip space (−1…1) в текущий framebuffer с текущим viewport
function rect(x0, y0, x1, y1, c, z = 0) {
  gl.useProgram(rectProgram);
  gl.bindVertexArray(rectVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, rectBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x0, y0, x1, y0, x1, y1, x0, y0, x1, y1, x0, y1]), gl.DYNAMIC_DRAW);
  gl.uniform4fv(uRectColor, c);
  gl.uniform1f(uRectZ, z);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.bindVertexArray(null);
}
`;

/** Полноэкранный треугольник (урок 42) и программы постобработки. */
const POST = `
// Полноэкранный треугольник без буфера вершин: gl_VertexID 0, 1, 2 → (−1, −1), (3, −1), (−1, 3).
// Он накрывает весь экран, лишнее отрезает видеокарта; vUv — от 0 до 1 на экране.
const FULLSCREEN_VS = \`#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}\`;
// post(body) — программа постобработки: в body уже объявлены uSrc (текстура из юнита 0), vUv и выход color.
function post(body) {
  return createProgram(gl, FULLSCREEN_VS,
    '#version 300 es\\nprecision highp float;\\nuniform sampler2D uSrc;\\nin vec2 vUv;\\nout vec4 color;\\n' + body);
}
const emptyVao = gl.createVertexArray();
// drawFullscreen(program) — один треугольник на весь viewport
function drawFullscreen(program) {
  gl.useProgram(program);
  gl.bindVertexArray(emptyVao);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.bindVertexArray(null);
}
`;

/** Сцена задач: фон, жёлтый и красный прямоугольники. */
const SCENE = `
// drawScene() — тёмно-синий фон (51, 51, 102), жёлтый (255, 204, 0) и красный (204, 51, 51) прямоугольники.
// Рисует в ТЕКУЩИЙ framebuffer с ТЕКУЩИМ viewport.
function drawScene() {
  gl.clearColor(0.2, 0.2, 0.4, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  rect(-0.45, -0.7, 0.3, 0.55, [1, 0.8, 0, 1]);
  rect(0.1, -0.2, 0.8, 0.8, [0.8, 0.2, 0.2, 1]);
}
`;

const BASE = `const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${RECTS}${POST}${SCENE}`;

/** Для тестов: цвет пикселя ≈ ожидаемому (±3 на канал). */
const NEAR = `
const near = (got, want) => want.every((v, i) => Math.abs(got[i] - v) <= 3);
const WANT_BG = [51, 51, 102], WANT_YELLOW = [255, 204, 0], WANT_RED = [204, 51, 51];
`;

// ───────────────────────── песочницы ─────────────────────────

export const rttPlay = playground({
  id: 'webgl-rtt-play',
  title: 'Рендер в маленькую текстуру: слева NEAREST, справа LINEAR',
  env: 'webgl',
  size: [320, 160],
  code: `
${BASE}
const copyProgram = post('void main() { color = texture(uSrc, vUv); }');

// Цель: текстура N×N и framebuffer, к которому она прикреплена. Попробуй N = 8, 32, 160.
const N = 24;
const texture = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);   // память без данных
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);                   // без мипмапов!
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
const framebuffer = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
console.log('статус:', gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE ? 'FRAMEBUFFER_COMPLETE' : 'неполный');

function frame(t) {
  // 1. Проход в текстуру: свой framebuffer и viewport под её размер.
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.viewport(0, 0, N, N);
  gl.clearColor(0.2, 0.2, 0.4, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const s = Math.sin(t / 700) * 0.4;
  rect(-0.6 + s, -0.5, 0.1 + s, 0.4, [1, 0.8, 0, 1]);
  rect(-0.1, -0.2 - s, 0.7, 0.6 - s, [0.8, 0.2, 0.2, 1]);
  // 2. Проход на экран: две половины, одна текстура, разные фильтры увеличения.
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.viewport(0, 0, canvas.width / 2, canvas.height);
  drawFullscreen(copyProgram);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.viewport(canvas.width / 2, 0, canvas.width / 2, canvas.height);
  drawFullscreen(copyProgram);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const postChainPlay = playground({
  id: 'webgl-post-chain-play',
  title: 'Цепочка постобработки: проходы по очереди через две текстуры',
  env: 'webgl',
  size: [320, 200],
  code: `
${BASE}
// Эффекты: каждый — фрагментный шейдер, который читает uSrc и пишет новый цвет.
const EFFECTS = {
  grayscale: post('void main() { vec3 c = texture(uSrc, vUv).rgb; color = vec4(vec3(dot(c, vec3(0.299, 0.587, 0.114))), 1.0); }'),
  invert: post('void main() { color = vec4(1.0 - texture(uSrc, vUv).rgb, 1.0); }'),
  // размытие по горизонтали и по вертикали — два прохода по 9 выборок вместо одного на 81
  blurX: post('void main() { vec2 px = 1.0 / vec2(textureSize(uSrc, 0)); vec4 s = vec4(0.0); for (int i = -4; i <= 4; i++) s += texture(uSrc, vUv + vec2(float(i) * px.x, 0.0)); color = s / 9.0; }'),
  blurY: post('void main() { vec2 px = 1.0 / vec2(textureSize(uSrc, 0)); vec4 s = vec4(0.0); for (int i = -4; i <= 4; i++) s += texture(uSrc, vUv + vec2(0.0, float(i) * px.y)); color = s / 9.0; }'),
  vignette: post('void main() { float d = distance(vUv, vec2(0.5)); color = vec4(texture(uSrc, vUv).rgb * smoothstep(0.75, 0.3, d), 1.0); }'),
};
const copyProgram = post('void main() { color = texture(uSrc, vUv); }');
// Меняй список: порядок важен (сначала размыть, потом виньетка — или наоборот).
const PASSES = ['blurX', 'blurY', 'vignette'];

function makeTarget(w, h) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  return { texture, framebuffer };
}
// Две цели: читаем из одной, пишем в другую, потом меняем ролями (ping-pong)
let read = makeTarget(canvas.width, canvas.height);
let write = makeTarget(canvas.width, canvas.height);
console.log('проходы: сцена → ' + PASSES.join(' → ') + ' → экран; draw call за кадр: ' + (3 + PASSES.length));

function frame(t) {
  gl.viewport(0, 0, canvas.width, canvas.height);     // все цели того же размера, что экран
  gl.bindFramebuffer(gl.FRAMEBUFFER, read.framebuffer);
  gl.clearColor(0.2, 0.2, 0.4, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const s = Math.sin(t / 800) * 0.3;
  rect(-0.7 + s, -0.6, -0.1 + s, 0.5, [1, 0.8, 0, 1]);
  rect(0.0, -0.3, 0.7, 0.7, [0.8, 0.2, 0.2, 1]);
  for (const name of PASSES) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, write.framebuffer);
    gl.bindTexture(gl.TEXTURE_2D, read.texture);
    drawFullscreen(EFFECTS[name]);
    [read, write] = [write, read];                     // результат прохода стал входом следующего
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, read.texture);
  drawFullscreen(copyProgram);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const lifePlay = playground({
  id: 'webgl-life-play',
  title: 'Ping-pong без экрана: игра «Жизнь» целиком на видеокарте',
  env: 'webgl',
  size: [256, 256],
  pixelated: true,
  code: `
${BASE}
// Поле 64×64 живёт в текстуре: красный канал 255 — клетка жива. Один проход = одно поколение:
// шейдер читает старое поле (8 соседей каждой клетки) и пишет новое в ДРУГУЮ текстуру.
const W = 64, H = 64;
const step = post(\`
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  int n = 0;
  for (int dy = -1; dy <= 1; dy++)
    for (int dx = -1; dx <= 1; dx++)
      if (dx != 0 || dy != 0) n += int(texelFetch(uSrc, (p + ivec2(dx, dy) + ivec2(\${W}, \${H})) % ivec2(\${W}, \${H}), 0).r > 0.5);
  bool alive = texelFetch(uSrc, p, 0).r > 0.5;
  bool next = n == 3 || (alive && n == 2);
  color = vec4(next ? 1.0 : 0.0, 0.0, 0.0, 1.0);
}\`);
const show = post('void main() { float a = texture(uSrc, vUv).r; color = vec4(mix(vec3(0.08, 0.09, 0.12), vec3(0.4, 0.95, 0.6), a), 1.0); }');

// Начальное поле: случайные клетки (детерминированный генератор, чтобы картина повторялась)
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const cells = new Uint8Array(W * H * 4);
for (let i = 0; i < W * H; i++) { cells[i * 4] = rnd() < 0.3 ? 255 : 0; cells[i * 4 + 3] = 255; }

function makeTarget(data) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  return { texture, framebuffer };
}
let read = makeTarget(cells);
let write = makeTarget(null);
let generation = 0;

function frame() {
  // поколение: читаем read, пишем write (размер поля — 64×64, не размер экрана)
  gl.bindFramebuffer(gl.FRAMEBUFFER, write.framebuffer);
  gl.viewport(0, 0, W, H);
  gl.bindTexture(gl.TEXTURE_2D, read.texture);
  drawFullscreen(step);
  [read, write] = [write, read];
  generation++;
  // показ: поле растянуто на весь холст
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.bindTexture(gl.TEXTURE_2D, read.texture);
  drawFullscreen(show);
  if (generation % 120 === 0) console.log('поколение ' + generation + ' — процессор не видел ни одной клетки');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const msaaPlay = playground({
  id: 'webgl-msaa-play',
  title: 'Сглаживание в своей цели: обычная текстура против MSAA + blitFramebuffer',
  env: 'webgl',
  size: [320, 160],
  pixelated: true,
  code: `
${BASE}
const copyProgram = post('void main() { color = texture(uSrc, vUv); }');
// Обе цели — 40×40, на экране увеличены в 4 раза: каждый пиксель цели — квадрат 4×4.
const S = 40;
function colorTexture() {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, S, S);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  return t;
}
function fbWithTexture(t) {
  const fb = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return fb;
}
// Слева: обычная текстура. Framebuffer-ы НИКОГДА не сглаживаются сами, даже если antialias холста включён.
const plainTex = colorTexture();
const plainFb = fbWithTexture(plainTex);
// Справа: renderbuffer с 4 выборками на пиксель — рисовать в него можно, читать текстурой нельзя…
const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
const msRb = gl.createRenderbuffer();
gl.bindRenderbuffer(gl.RENDERBUFFER, msRb);
gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, S, S);
const msFb = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msRb);
// …поэтому после рисования выборки «сводятся» (resolve) копией в обычную текстуру.
const resolvedTex = colorTexture();
const resolvedFb = fbWithTexture(resolvedTex);
console.log('MAX_SAMPLES = ' + gl.getParameter(gl.MAX_SAMPLES) + ', берём ' + samples);

function scene(t) {
  gl.clearColor(0.08, 0.09, 0.12, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const a = t / 3000, c = Math.cos(a), s = Math.sin(a);
  // наклонный прямоугольник: два треугольника, края — под углом
  gl.useProgram(rectProgram);
  gl.bindVertexArray(rectVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, rectBuffer);
  const p = [[-0.7, -0.25], [0.7, -0.25], [0.7, 0.25], [-0.7, 0.25]].map(([x, y]) => [x * c - y * s, x * s + y * c]);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]]), gl.DYNAMIC_DRAW);
  gl.uniform4fv(uRectColor, [1, 0.8, 0.2, 1]);
  gl.uniform1f(uRectZ, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.bindVertexArray(null);
}

function frame(t) {
  gl.viewport(0, 0, S, S);
  gl.bindFramebuffer(gl.FRAMEBUFFER, plainFb);
  scene(t);
  gl.bindFramebuffer(gl.FRAMEBUFFER, msFb);
  scene(t);
  // resolve: из multisample-буфера в обычную текстуру, прямоугольник 1:1
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msFb);
  gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, resolvedFb);
  gl.blitFramebuffer(0, 0, S, S, 0, 0, S, S, gl.COLOR_BUFFER_BIT, gl.NEAREST);
  // показ: две половины экрана
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width / 2, canvas.height);
  gl.bindTexture(gl.TEXTURE_2D, plainTex);
  drawFullscreen(copyProgram);
  gl.viewport(canvas.width / 2, 0, canvas.width / 2, canvas.height);
  gl.bindTexture(gl.TEXTURE_2D, resolvedTex);
  drawFullscreen(copyProgram);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const readPixelsPlay = playground({
  id: 'webgl-readpixels-play',
  title: 'Цена readPixels: ждать видеокарту или спросить позже',
  env: 'webgl',
  size: [320, 120],
  code: `
const gl = canvas.getContext('webgl2');
// Замеры — на ОТДЕЛЬНОМ контексте: у gl песочницы журнал вызовов, он сам зовёт getError и портит время.
const g = new OffscreenCanvas(1024, 1024).getContext('webgl2');
const sh = (type, src) => { const s = g.createShader(type); g.shaderSource(s, src); g.compileShader(s); return s; };
const p = g.createProgram();
g.attachShader(p, sh(g.VERTEX_SHADER, \`#version 300 es
void main() { vec2 v = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)); gl_Position = vec4(v * 2.0 - 1.0, 0.0, 1.0); }\`));
// «тяжёлый» кадр: в каждом из миллиона пикселей цикл из 400 синусов
g.attachShader(p, sh(g.FRAGMENT_SHADER, \`#version 300 es
precision highp float;
out vec4 c;
void main() { float s = 0.0; for (float i = 0.0; i < 400.0; i++) s += sin(gl_FragCoord.x * i + s); c = vec4(fract(s), 0.0, 0.0, 1.0); }\`));
g.linkProgram(p);
g.useProgram(p);
const px = new Uint8Array(4);
const ms = (f) => { const t0 = performance.now(); f(); return performance.now() - t0; };
g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);   // разогрев

// 1) Синхронно: drawArrays возвращается сразу (команда в очереди), readPixels ждёт, пока видеокарта дорисует.
const drawMs = ms(() => g.drawArrays(g.TRIANGLES, 0, 3));
const syncMs = ms(() => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px));
const againMs = ms(() => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px));
console.log('drawArrays: ' + drawMs.toFixed(2) + ' мс, readPixels сразу после: ' + syncMs.toFixed(2) + ' мс, ещё раз: ' + againMs.toFixed(2) + ' мс');

// 2) Асинхронно: readPixels в буфер PIXEL_PACK_BUFFER (не ждёт), забор — когда видеокарта отметит «готово».
const pbo = g.createBuffer();
g.bindBuffer(g.PIXEL_PACK_BUFFER, pbo);
g.bufferData(g.PIXEL_PACK_BUFFER, 4, g.STREAM_READ);
const t0 = performance.now();
g.drawArrays(g.TRIANGLES, 0, 3);
g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, 0);         // последний аргумент — смещение в буфере, а не массив
g.bindBuffer(g.PIXEL_PACK_BUFFER, null);
const sync = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0);   // «флажок» в очереди команд
g.flush();
const issueMs = performance.now() - t0;
let polls = 0;
const results = { draw: drawMs, sync: syncMs, issue: issueMs, ready: null };
function poll() {
  polls++;
  if (g.clientWaitSync(sync, 0, 0) === g.TIMEOUT_EXPIRED) { setTimeout(poll, 1); return; }
  g.bindBuffer(g.PIXEL_PACK_BUFFER, pbo);
  g.getBufferSubData(g.PIXEL_PACK_BUFFER, 0, px);
  g.bindBuffer(g.PIXEL_PACK_BUFFER, null);
  results.ready = performance.now() - t0;
  console.log('PBO: поток занят ' + issueMs.toFixed(2) + ' мс, данные готовы через ' + results.ready.toFixed(1) + ' мс (' + polls + ' опросов), пиксель ' + Array.from(px));
}
poll();

// Столбики на холсте песочницы: красный — сколько главный поток стоял, синий — когда пришли данные PBO.
function frame() {
  gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(0.08, 0.09, 0.12, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.SCISSOR_TEST);
  const bar = (row, value, color) => {
    gl.scissor(10, 90 - row * 35, Math.max(2, Math.min(300, value * 25)), 20);
    gl.clearColor(...color, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
  bar(0, results.sync, [0.9, 0.35, 0.3]);
  bar(1, results.issue, [0.35, 0.8, 0.45]);
  if (results.ready !== null) bar(2, results.ready, [0.35, 0.55, 0.95]);
  gl.disable(gl.SCISSOR_TEST);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Строки: 1 — readPixels ждёт; 2 — PBO: поток свободен; 3 — PBO: данные пришли позже. 1 мс = 25 пикселей.
`,
});

export const mrtPlay = playground({
  id: 'webgl-mrt-play',
  title: 'Один draw call — две картинки: drawBuffers и несколько COLOR_ATTACHMENT',
  env: 'webgl',
  size: [320, 160],
  code: `
${BASE}
const copyProgram = post('void main() { color = texture(uSrc, vUv); }');
// Шейдер с ДВУМЯ выходами: location 0 — цвет, location 1 — «нормаль» (здесь просто направление от центра круга).
const mrtProgram = createProgram(gl, FULLSCREEN_VS, \`#version 300 es
precision highp float;
in vec2 vUv;
layout(location = 0) out vec4 outColor;
layout(location = 1) out vec4 outNormal;
void main() {
  vec2 d = (vUv - 0.5) * 2.0;
  float r = length(d);
  if (r > 0.8) { outColor = vec4(0.1, 0.1, 0.15, 1.0); outNormal = vec4(0.5, 0.5, 1.0, 1.0); return; }
  vec3 n = normalize(vec3(d, sqrt(max(0.0, 0.64 - r * r))));
  outColor = vec4(vec3(0.95, 0.6, 0.2) * (0.3 + 0.7 * max(dot(n, normalize(vec3(-0.5, 0.6, 0.6))), 0.0)), 1.0);
  outNormal = vec4(n * 0.5 + 0.5, 1.0);           // нормаль −1…1 → цвет 0…1
}\`);
const S = 128;
function tex() {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, S, S);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  return t;
}
const colorTex = tex(), normalTex = tex();
const gbuffer = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, gbuffer);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, colorTex, 0);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, normalTex, 0);
// Без этой строки пишется только COLOR_ATTACHMENT0 (по умолчанию DRAW_BUFFER0 = COLOR_ATTACHMENT0, остальные NONE).
gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
console.log('MAX_DRAW_BUFFERS = ' + gl.getParameter(gl.MAX_DRAW_BUFFERS) + ', MAX_COLOR_ATTACHMENTS = ' + gl.getParameter(gl.MAX_COLOR_ATTACHMENTS));

gl.viewport(0, 0, S, S);
drawFullscreen(mrtProgram);                         // ОДИН draw call заполнил обе текстуры
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
gl.viewport(0, 0, canvas.width / 2, canvas.height);
gl.bindTexture(gl.TEXTURE_2D, colorTex);
drawFullscreen(copyProgram);
gl.viewport(canvas.width / 2, 0, canvas.width / 2, canvas.height);
gl.bindTexture(gl.TEXTURE_2D, normalTex);
drawFullscreen(copyProgram);
console.log('слева — цвет (COLOR_ATTACHMENT0), справа — нормали (COLOR_ATTACHMENT1). Так устроен G-buffer отложенного освещения.');
`,
});

// ───────────────────────── задачи ─────────────────────────

export const renderToTexture = exercise({
  id: 'webgl-render-to-texture',
  title: 'Рендер в текстуру 16×16 и показ на весь экран',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  starter: `${BASE}
const copyProgram = post('void main() { color = texture(uSrc, vUv); }');

// Сейчас сцена рисуется прямо на экран 64×64.
// TODO: нарисуй её в текстуру 16×16 и покажи эту текстуру на весь экран — получится «пиксель-арт»
// с квадратами 4×4:
//   1) текстура 16×16 RGBA без данных (texImage2D с null), фильтры MIN и MAG — NEAREST;
//   2) framebuffer, текстура — в COLOR_ATTACHMENT0;
//   3) привязать framebuffer, viewport 16×16, drawScene();
//   4) вернуться на экран (null), viewport 64×64, текстура в юнит 0, drawFullscreen(copyProgram).
drawScene();
`,
  solution: `${BASE}
const copyProgram = post('void main() { color = texture(uSrc, vUv); }');

const texture = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 16, 16, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

const framebuffer = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);

gl.viewport(0, 0, 16, 16);
drawScene();                                   // в текстуру

gl.bindFramebuffer(gl.FRAMEBUFFER, null);      // снова экран
gl.viewport(0, 0, 64, 64);
gl.bindTexture(gl.TEXTURE_2D, texture);
drawFullscreen(copyProgram);
`,
  tests: `${NEAR}
it('пиксели 16 и 17 по x — жёлтые: край прямоугольника «прилип» к квадрату 4×4 (на прямом рисовании они фон)', () => {
  expect(near(pixel(16, 30), WANT_YELLOW)).toBe(true);
  expect(near(pixel(17, 30), WANT_YELLOW)).toBe(true);
  expect(near(pixel(16, 9), WANT_YELLOW)).toBe(true);
});
it('пиксель (36, 24) — красный (в прямом рисовании там жёлтый), (54, 54) — красный, угол (60, 60) — фон', () => {
  expect(near(pixel(36, 24), WANT_RED)).toBe(true);
  expect(near(pixel(54, 54), WANT_RED)).toBe(true);
  expect(near(pixel(60, 60), WANT_BG)).toBe(true);
});
it('один тексель — квадрат 4×4 одинаковых пикселей', () => {
  for (const [x, y] of [[16, 8], [36, 24], [44, 44]]) {
    const p = pixel(x, y);
    for (let dy = 0; dy < 4; dy++) for (let dx = 0; dx < 4; dx++) expect(pixel(x + dx, y + dy)).toEqual(p);
  }
});
it('картинка прошла через framebuffer, в конце привязан экран, ошибок нет', () => {
  expect(glCalls('framebufferTexture2D').length).toBeGreaterThan(0);
  expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBe(null);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое «рендер в текстуру»', text: 'Draw call пишет пиксели туда, куда указывает привязка `FRAMEBUFFER`. По умолчанию это экран (`null`). Свой framebuffer — это набор «гнёзд» (вложений), а память для пикселей даёт текстура, прикреплённая к гнезду `COLOR_ATTACHMENT0`. Привязал свой framebuffer — draw call рисует в текстуру; привязал `null` — снова на экран.' },
      { title: 'Текстура-цель', text: '`texImage2D` с последним аргументом `null` выделяет память 16×16 без данных. Фильтр `MIN_FILTER` обязателен: по умолчанию он `NEAREST_MIPMAP_LINEAR`, а мипмапов у новой текстуры нет — при чтении она «неполная» и даёт чёрный цвет без всякой ошибки. Для пиксель-арта оба фильтра `NEAREST`.', code: "gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 16, 16, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);\ngl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);\ngl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);" },
      { title: 'Framebuffer', text: '`createFramebuffer` → `bindFramebuffer(FRAMEBUFFER, fb)` → `framebufferTexture2D(FRAMEBUFFER, COLOR_ATTACHMENT0, TEXTURE_2D, texture, 0)`. Последний ноль — уровень mip, в который рисуем.', code: "const framebuffer = gl.createFramebuffer();\ngl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);\ngl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);" },
      { title: 'Viewport — отдельно', text: '`viewport` не хранится в framebuffer и при `bindFramebuffer` не меняется. Цель 16×16 — значит `viewport(0, 0, 16, 16)` перед `drawScene()`; без этого сцена растянется на 64×64 и в текстуру попадёт только её левая нижняя четверть.' },
      { title: 'Обратно на экран', text: '`bindFramebuffer(FRAMEBUFFER, null)`, `viewport(0, 0, 64, 64)`, текстура в юнит 0 и полноэкранный треугольник. Тексель 16×16 на экране 64×64 — квадрат 4×4: край жёлтого прямоугольника (x = 17,6 пикселя экрана) теперь лежит на границе квадрата 16–19.' },
    ],
    mistakes: [
      'Не задать `MIN_FILTER`: экран чёрный, ошибок нет — текстура без мипмапов при фильтре по умолчанию считается неполной.',
      'Забыть `viewport(0, 0, 16, 16)`: в текстуру попадает четверть сцены, на экране она растянута.',
      'Забыть вернуть `viewport(0, 0, 64, 64)` на экране: картинка в левом нижнем углу 16×16.',
      'Не привязать `null` перед показом: программа copy читает текстуру, в которую сейчас пишет, — `INVALID_OPERATION` (петля обратной связи).',
    ],
  },
  hints: [
    'Порядок: текстура (texImage2D с null) → framebuffer → framebufferTexture2D → привязать и нарисовать → привязать null и показать.',
    'Если экран чёрный без ошибок — у текстуры фильтр с мипмапами по умолчанию; поставь `TEXTURE_MIN_FILTER` = `NEAREST`.',
    'viewport не переключается вместе с framebuffer: 16×16 для цели, 64×64 для экрана.',
  ],
});

const MINIMAP_SCENE = `${BASE}
const copyProgram = post('void main() { color = texture(uSrc, vUv); }');
`;

export const blackTargetBug = exercise({
  id: 'webgl-black-target-bug',
  title: 'Миникарта чёрная, а ошибок нет',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `${MINIMAP_SCENE}
// Миникарта: сцена рисуется в текстуру 32×32 и показывается в квадрате 20×20 в правом верхнем углу.
// Симптом: квадрат миникарты чёрный. Журнал чистый, checkFramebufferStatus — COMPLETE, сцена в текстуру
// точно рисуется (проверено readPixels). Найди и исправь.
const mapTexture = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, mapTexture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);          // помягче при увеличении
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
const mapFb = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, mapFb);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mapTexture, 0);
console.log('статус миникарты:', gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE ? 'COMPLETE' : 'неполный');

// 1. Миникарта: сцена в текстуру
gl.viewport(0, 0, 32, 32);
drawScene();
// 2. Экран: сцена целиком и поверх — миникарта в квадрате (40, 40, 20, 20)
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
gl.viewport(0, 0, 64, 64);
drawScene();
gl.viewport(40, 40, 20, 20);
gl.bindTexture(gl.TEXTURE_2D, mapTexture);
drawFullscreen(copyProgram);
gl.viewport(0, 0, 64, 64);
`,
  solution: `${MINIMAP_SCENE}
const mapTexture = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, mapTexture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);          // ← без мипмапов: текстура «полная»
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
const mapFb = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, mapFb);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, mapTexture, 0);

gl.viewport(0, 0, 32, 32);
drawScene();
gl.bindFramebuffer(gl.FRAMEBUFFER, null);
gl.viewport(0, 0, 64, 64);
drawScene();
gl.viewport(40, 40, 20, 20);
gl.bindTexture(gl.TEXTURE_2D, mapTexture);
drawFullscreen(copyProgram);
gl.viewport(0, 0, 64, 64);
`,
  tests: `${NEAR}
it('в миникарте видна сцена: жёлтое в (48, 49), красное в (54, 54)', () => {
  expect(near(pixel(48, 49), WANT_YELLOW)).toBe(true);
  expect(near(pixel(54, 54), WANT_RED)).toBe(true);
});
it('вне миникарты — сама сцена: фон в (10, 10), жёлтое в (27, 30)', () => {
  expect(near(pixel(10, 10), WANT_BG)).toBe(true);
  expect(near(pixel(27, 30), WANT_YELLOW)).toBe(true);
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Сузить круг', text: 'Ошибок нет, framebuffer полный, в текстуре картинка есть — значит, ломается **чтение** текстуры. Сэмплер вернул чёрный `(0, 0, 0, 1)`: так WebGL отвечает на чтение **неполной** текстуры.' },
      { title: 'Почему текстура неполная', text: 'Фильтр уменьшения по умолчанию — `NEAREST_MIPMAP_LINEAR`: он читает mip-уровни. У новой текстуры есть только уровень 0, мипмапов никто не строил. Неполная текстура не вызывает ошибку — ни при `drawArrays`, ни при `checkFramebufferStatus` (для записи в уровень 0 мипмапы не нужны).' },
      { title: 'Исправление', text: 'Для цели рендера почти всегда ставят `MIN_FILTER = LINEAR` (так делает Three.js: у `WebGLRenderTarget` `minFilter: LinearFilter`, `generateMipmaps: false`). Другой путь — `generateMipmap` после каждого рендера в текстуру: дороже, но нужен, если цель показывают сильно уменьшенной.', code: 'gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);' },
    ],
    mistakes: [
      'Искать ошибку в framebuffer: он полный, запись работает — ломается чтение.',
      'Поставить только `MAG_FILTER`: он действует при увеличении, а «полнота» текстуры решается по `MIN_FILTER`.',
      'Вызвать `generateMipmap` один раз при создании: мипмапы построятся из пустой текстуры, и после каждого рендера их надо строить заново.',
    ],
  },
  hints: [
    'Сломана не запись в текстуру, а чтение из неё: что сэмплер возвращает, когда текстура «неполная»?',
    'Какой `TEXTURE_MIN_FILTER` у новой текстуры по умолчанию и есть ли у неё mip-уровни?',
  ],
});

const HALFRES_HEAD = `${BASE}
const copyProgram = post('void main() { color = texture(uSrc, vUv); }');
// Сцена рисуется в половинном разрешении (32×32 — в 4 раза меньше пикселей) и растягивается на экран 64×64.
const lowTexture = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, lowTexture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
const lowFb = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, lowFb);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, lowTexture, 0);
`;

export const viewportBug = exercise({
  id: 'webgl-viewport-bug',
  title: 'Картинка в левом нижнем углу',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `${HALFRES_HEAD}
// Симптом: на экране только левая нижняя четверть, остальное пусто. Ошибок нет. Почини так, чтобы
// и первый, и все следующие кадры были правильными.
gl.viewport(0, 0, 32, 32);                       // размер цели

function frame() {
  gl.bindFramebuffer(gl.FRAMEBUFFER, lowFb);
  drawScene();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, lowTexture);
  drawFullscreen(copyProgram);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `${HALFRES_HEAD}
function frame() {
  gl.bindFramebuffer(gl.FRAMEBUFFER, lowFb);
  gl.viewport(0, 0, 32, 32);                     // viewport — при КАЖДОЙ смене цели
  drawScene();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.bindTexture(gl.TEXTURE_2D, lowTexture);
  drawFullscreen(copyProgram);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `${NEAR}
it('первый кадр: сцена на весь экран — жёлтое (27, 30), красное (46, 46), фон (5, 60) и (60, 60)', async () => {
  await frames(1);
  expect(near(pixel(27, 30), WANT_YELLOW)).toBe(true);
  expect(near(pixel(46, 46), WANT_RED)).toBe(true);
  expect(near(pixel(5, 60), WANT_BG)).toBe(true);
  expect(near(pixel(60, 60), WANT_BG)).toBe(true);
});
it('третий кадр — так же (viewport цели не «утёк» в следующие кадры)', async () => {
  await frames(2);
  expect(near(pixel(27, 30), WANT_YELLOW)).toBe(true);
  expect(near(pixel(46, 46), WANT_RED)).toBe(true);
  expect(near(pixel(60, 60), WANT_BG)).toBe(true);
  expect(near(pixel(5, 5), WANT_BG)).toBe(true);
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'Четверть экрана 32×32 — это ровно размер цели. Draw call на экран рисует в прямоугольник `viewport`, а он остался от цели.' },
      { title: 'Почему так', text: '`viewport` — отдельная часть состояния контекста, не framebuffer: `bindFramebuffer` его не трогает. Один `viewport(0, 0, 32, 32)` при подготовке действует на все проходы всех кадров.' },
      { title: 'Ловушка «первого кадра»', text: 'Если вернуть `viewport(0, 0, 64, 64)` только перед показом, первый кадр станет верным, а со второго цель будет рисоваться с viewport 64×64: в текстуру 32×32 попадёт четверть сцены, растянутая вдвое. Правило: **после каждого `bindFramebuffer` — свой `viewport`**. Так делает Three.js: `setRenderTarget` сразу ставит `renderTarget.viewport` или viewport экрана.', code: 'gl.bindFramebuffer(gl.FRAMEBUFFER, lowFb);\ngl.viewport(0, 0, 32, 32);\n// ...\ngl.bindFramebuffer(gl.FRAMEBUFFER, null);\ngl.viewport(0, 0, canvas.width, canvas.height);' },
    ],
    mistakes: [
      'Поставить viewport экрана один раз после подготовки: со второго кадра цель рисуется с чужим viewport.',
      'Думать, что `clear` ограничен viewport: он чистит всю цель (ограничивают только ножницы).',
    ],
  },
  hints: [
    'Размер пустой области подсказывает, какой viewport действует при показе на экран.',
    'Меняет ли `bindFramebuffer` viewport? Где его надо выставлять, чтобы каждый кадр был одинаковым?',
  ],
});

const TRAIL_HEAD = `${BASE}
const copyProgram = post('void main() { color = texture(uSrc, vUv); }');
// Шлейф: каждый кадр прошлая картинка тускнеет (× FADE), а поверх рисуется новая точка.
const FADE = 0.8;
const fadeProgram = post('uniform float uFade;\\nvoid main() { color = vec4(texture(uSrc, vUv).rgb * uFade, 1.0); }');
const uFade = gl.getUniformLocation(fadeProgram, 'uFade');
gl.useProgram(fadeProgram);
gl.uniform1f(uFade, FADE);

function makeTarget() {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  return { texture, framebuffer };
}
// Точка в кадре k: левый край x = dotX(k), ширина 0.15, по высоте −0.1…0.1. Центр — пиксель 4 + 8k по x, 32 по y.
const dotX = (k) => -0.95 + 0.25 * k;
let frameNo = 0;
`;

export const feedbackLoopBug = exercise({
  id: 'webgl-feedback-loop-bug',
  title: 'Шлейф не тускнеет: петля обратной связи',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `${TRAIL_HEAD}
// Симптом: точки остаются яркими навсегда, шлейф не гаснет. В журнале — красная строка у drawArrays.
const trail = makeTarget();

function frame() {
  frameNo++;
  gl.bindFramebuffer(gl.FRAMEBUFFER, trail.framebuffer);
  gl.bindTexture(gl.TEXTURE_2D, trail.texture);
  drawFullscreen(fadeProgram);                           // прошлый кадр × 0.8
  rect(dotX(frameNo), -0.1, dotX(frameNo) + 0.15, 0.1, [1, 1, 1, 1]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  drawFullscreen(copyProgram);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `${TRAIL_HEAD}
let read = makeTarget();
let write = makeTarget();

function frame() {
  frameNo++;
  gl.bindFramebuffer(gl.FRAMEBUFFER, write.framebuffer);   // пишем в одну…
  gl.bindTexture(gl.TEXTURE_2D, read.texture);             // …читаем другую
  drawFullscreen(fadeProgram);
  rect(dotX(frameNo), -0.1, dotX(frameNo) + 0.15, 0.1, [1, 1, 1, 1]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, write.texture);            // показываем то, что только что нарисовали
  drawFullscreen(copyProgram);
  [read, write] = [write, read];                           // следующий кадр читает этот
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `
it('после 4 кадров: точка 4 — 255, точка 3 — ≈204, точка 2 — ≈163, точка 1 — ≈130', async () => {
  await frames(4);
  const v = (k) => pixel(4 + 8 * k, 32)[0];
  expect(v(4)).toBeGreaterThan(250);
  expect(Math.abs(v(3) - 204)).toBeLessThanOrEqual(2);
  expect(Math.abs(v(2) - 163)).toBeLessThanOrEqual(2);
  expect(Math.abs(v(1) - 130)).toBeLessThanOrEqual(2);
});
it('фон между точками остаётся чёрным', () => {
  expect(pixel(8, 32).slice(0, 3)).toEqual([0, 0, 0]);
  expect(pixel(40, 50).slice(0, 3)).toEqual([0, 0, 0]);
});
it('ошибок WebGL нет (нет петли обратной связи)', async () => {
  await frames(2);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Читаем журнал', text: '`drawArrays` → `INVALID_OPERATION`. Программа fade читает сэмплером текстуру `trail.texture` (юнит 0), а привязанный framebuffer пишет в неё же. Это петля обратной связи (feedback loop): WebGL отказывается рисовать, ничего не меняет — поэтому старые точки не тускнеют.' },
      { title: 'Почему запрещено', text: 'Видеокарта обрабатывает тысячи пикселей параллельно и читает текстуры через кэш. Пиксель, который фрагмент читает, сосед мог уже перезаписать — или не успеть. Результат зависел бы от видеокарты и драйвера, поэтому WebGL проверяет это при каждом draw call и возвращает ошибку.' },
      { title: 'Ping-pong', text: 'Две цели: из `read` читаем, в `write` пишем, после кадра меняем их ролями. Новая картинка лежит в `write` — её и показываем, а следующий кадр уже читает её как `read`.', code: 'let read = makeTarget();\nlet write = makeTarget();\n// ...\n[read, write] = [write, read];' },
      { title: 'Числа', text: 'Каждый кадр яркость × 0.8: 255 → 204 → 163 → 130 (байты округляются на каждой записи). Так в Three.js работает `AfterimagePass` и вообще любой эффект «с памятью»: две цели `textureComp` / `textureOld` и обмен.' },
    ],
    mistakes: [
      'Создавать новую текстуру каждый кадр: работает, но течёт память видеокарты и тратится время на выделение.',
      'Поменять цели местами, но показывать `read`: на экране будет картинка прошлого кадра (отставание на кадр).',
      'Привязать к юниту 0 «пустую» текстуру перед fade, чтобы обойти ошибку: петли нет, но и шлейфа нет — читать надо прошлый кадр.',
    ],
  },
  hints: [
    'Что одновременно читает программа fade и во что пишет привязанный framebuffer?',
    'Нужны две цели: из одной читаем, в другую пишем, после кадра меняем ролями.',
    'Показывать на экране надо ту, в которую только что писали.',
  ],
});

const INVERT_HEAD = `${BASE}
`;

export const invertPass = exercise({
  id: 'webgl-invert-pass',
  title: 'Негатив вторым проходом',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  starter: `${INVERT_HEAD}
// TODO: показывай сцену в негативе вторым проходом:
//   — один раз: текстура 64×64 (MIN_FILTER без мипмапов) и framebuffer с ней;
//   — программа invertProgram через post(...): цвет = 1 − цвет текстуры по r, g, b, альфа 1;
//   — каждый кадр: сцена в текстуру, потом на экран полноэкранным треугольником с invertProgram.
// Цели и программы создавать ОДИН раз, а не в каждом кадре.
function frame() {
  drawScene();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `${INVERT_HEAD}
const invertProgram = post('void main() { color = vec4(1.0 - texture(uSrc, vUv).rgb, 1.0); }');

const sceneTexture = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, sceneTexture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
const sceneFb = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFb);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTexture, 0);

function frame() {
  gl.bindFramebuffer(gl.FRAMEBUFFER, sceneFb);   // проход 1: сцена в текстуру
  drawScene();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);      // проход 2: текстура → экран через эффект
  gl.bindTexture(gl.TEXTURE_2D, sceneTexture);
  drawFullscreen(invertProgram);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `${NEAR}
const inv = (c) => c.map((v) => 255 - v);
it('негатив: фон (204, 204, 153), жёлтое (0, 51, 255), красное (51, 204, 204)', async () => {
  await frames(1);
  expect(near(pixel(5, 60), inv(WANT_BG))).toBe(true);
  expect(near(pixel(27, 30), inv(WANT_YELLOW))).toBe(true);
  expect(near(pixel(46, 46), inv(WANT_RED))).toBe(true);
  expect(pixel(27, 30)[3]).toBe(255);                     // альфа 1: страница не просвечивает
});
it('картинка прошла через свой framebuffer', () => {
  expect(glCalls('framebufferTexture2D').length).toBeGreaterThan(0);
  expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBe(null);
});
it('через 3 кадра: framebuffer и текстура созданы один раз, в кадре есть проход на экран', async () => {
  const fbs = glCalls('createFramebuffer').length;
  const texs = glCalls('createTexture').length;
  await frames(3);
  expect(glCalls('createFramebuffer').length).toBe(fbs);
  expect(glCalls('createTexture').length).toBe(texs);
  expect(fbs).toBeGreaterThan(0);
  expect(drawCalls(glCalls().at(-1).frame)).toBeGreaterThanOrEqual(3);   // за кадр: два прямоугольника сцены + полноэкранный треугольник
  expect(near(pixel(27, 30), inv(WANT_YELLOW))).toBe(true);
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Два прохода', text: 'Постобработка — это всегда «сначала картинка, потом эффект над картинкой целиком». Проход 1 рисует сцену в текстуру, проход 2 — один полноэкранный треугольник, фрагментный шейдер которого читает эту текстуру в том же пикселе и меняет цвет.' },
      { title: 'Шейдер эффекта', text: '`post(body)` уже даёт `uSrc`, `vUv` и `color`. Негатив — `1.0 - rgb`; альфу оставляем 1, иначе прозрачный холст смешается со страницей.', code: "const invertProgram = post('void main() { color = vec4(1.0 - texture(uSrc, vUv).rgb, 1.0); }');" },
      { title: 'Что создавать один раз', text: 'Текстура, framebuffer и программа — подготовка, их создают вне цикла кадра. В кадре только привязки и draw call. Создание объектов каждый кадр — частая утечка памяти видеокарты (в Three.js аналог — `new WebGLRenderTarget` внутри `useFrame`).' },
      { title: 'Проверка на числах', text: 'Жёлтый (255, 204, 0) → (0, 51, 255) — синий; красный (204, 51, 51) → (51, 204, 204) — бирюзовый; фон (51, 51, 102) → (204, 204, 153).' },
    ],
    mistakes: [
      'Забыть `MIN_FILTER`: текстура неполная, на экране негатив чёрного — белый экран.',
      'Создавать текстуру и framebuffer в `frame()`: тест считает вызовы `createFramebuffer` — их должно быть столько же, сколько до кадров.',
      'Оставить привязанным свой framebuffer во втором проходе: программа читает и пишет одну текстуру — `INVALID_OPERATION`.',
    ],
  },
  hints: [
    'Подготовка (вне frame): текстура 64×64 c `MIN_FILTER` LINEAR или NEAREST, framebuffer, `framebufferTexture2D`.',
    'Шейдер: `post(\'void main() { color = vec4(1.0 - texture(uSrc, vUv).rgb, 1.0); }\')`.',
    'В кадре: свой framebuffer → `drawScene()` → `null` → `bindTexture` → `drawFullscreen(invertProgram)`.',
  ],
});

const PICK_HEAD = `${BASE}
// Три объекта с номерами (id). Второй перекрывает первый.
const OBJECTS = [
  { id: 7, rect: [-0.9, -0.9, -0.2, 0.2], color: [0.9, 0.3, 0.3, 1] },
  { id: 300, rect: [-0.4, -0.3, 0.5, 0.6], color: [0.3, 0.8, 0.4, 1] },
  { id: 70000, rect: [0.3, -0.8, 0.9, 0.9], color: [0.3, 0.5, 0.9, 1] },
];
// drawObjects(colorOf) — рисует объекты по порядку, цвет каждого — colorOf(объект)
function drawObjects(colorOf) {
  for (const o of OBJECTS) rect(o.rect[0], o.rect[1], o.rect[2], o.rect[3], colorOf(o));
}
// Экран: обычная картинка
gl.clearColor(0.1, 0.1, 0.12, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
drawObjects((o) => o.color);
`;

const DEMO_PICK = `
{ // ── демо для превью (тесты его не видят) ──
  // В каждой точке «клика» — метка 5×5: зелёная, если pick вернул верный номер, красная — если нет.
  const points = [[9, 54, 7], [22, 31, 300], [54, 9, 70000], [9, 9, 0]];
  const got = [];
  gl.enable(gl.SCISSOR_TEST);
  for (const [x, y, want] of points) {
    let id;
    try { id = pick(x, y); } catch (e) { id = 'ошибка: ' + e.message; }
    got.push('pick(' + x + ', ' + y + ') = ' + id + (id === want ? ' ✓' : ' ✗ ждём ' + want));
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.scissor(x - 2, 64 - 1 - y - 2, 5, 5);   // y мыши сверху, scissor — снизу
    gl.clearColor(id === want ? 0.2 : 1, id === want ? 0.9 : 0.15, id === want ? 0.35 : 0.15, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }
  gl.disable(gl.SCISSOR_TEST);
  console.log(got.join('\\n'));
}`

export const pickByColor = exercise({
  id: 'webgl-pick-by-color',
  title: 'Выбор объекта мышью: id в цвет, readPixels одного пикселя',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_PICK,
  starter: `${PICK_HEAD}
// TODO: pick(x, y) — номер объекта под точкой (x, y) в координатах МЫШИ: x слева, y СВЕРХУ (как offsetX/offsetY).
// Фон — 0. Идея: нарисовать те же объекты в невидимый framebuffer 64×64, но цветом = номер:
//   r = id & 255, g = (id >> 8) & 255, b = (id >> 16) & 255 (байты → делить на 255), фон — clear в (0, 0, 0, 0);
// прочитать ОДИН пиксель readPixels и собрать номер обратно. Экран при этом не должен измениться,
// в конце привязан экран (null). Framebuffer и текстуру создать один раз, не в каждом pick.
function pick(x, y) {
  return 0;
}
`,
  solution: `${PICK_HEAD}
const pickTexture = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, pickTexture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 64, 64, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
const pickFb = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, pickFb);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, pickTexture, 0);
gl.bindFramebuffer(gl.FRAMEBUFFER, null);

const idColor = (o) => [(o.id & 255) / 255, ((o.id >> 8) & 255) / 255, ((o.id >> 16) & 255) / 255, 1];
const pixelData = new Uint8Array(4);

function pick(x, y) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, pickFb);
  gl.viewport(0, 0, 64, 64);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  drawObjects(idColor);
  // мышь считает y сверху, readPixels — снизу
  gl.readPixels(x, 64 - 1 - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixelData);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  return pixelData[0] + (pixelData[1] << 8) + (pixelData[2] << 16);
}
`,
  tests: `
it('левый нижний объект: pick(9, 54) = 7', () => {
  expect(pick(9, 54)).toBe(7);
});
it('там, где второй объект перекрыл первый: pick(22, 31) = 300 (нужен и зелёный канал)', () => {
  expect(pick(22, 31)).toBe(300);
});
it('pick(54, 9) = 70000 (три канала), фон pick(9, 9) = 0', () => {
  expect(pick(54, 9)).toBe(70000);
  expect(pick(9, 9)).toBe(0);
});
it('экран не изменился, в конце привязан экран', () => {
  const before = [pixel(9, 9), pixel(22, 32), pixel(54, 54)];
  pick(22, 31);
  expect([pixel(9, 9), pixel(22, 32), pixel(54, 54)]).toEqual(before);
  expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBe(null);
});
it('readPixels читает один пиксель, framebuffer не создаётся заново при каждом pick', () => {
  const fbs = glCalls('createFramebuffer').length;
  pick(1, 1); pick(2, 2); pick(3, 3);
  expect(glCalls('createFramebuffer').length).toBe(fbs);
  const last = glCalls('readPixels').at(-1);
  expect(last.args.split(', ').slice(2, 4)).toEqual(['1', '1']);
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Видеокарта уже решает, какой объект ближе в каждом пикселе. Значит, достаточно нарисовать сцену ещё раз в невидимую цель, где «цвет» каждого объекта — его номер, и спросить один пиксель. Так работает выбор мышью в редакторах (GPU picking); Three.js по умолчанию делает иначе — `Raycaster` считает пересечения на процессоре.' },
      { title: 'Номер в цвет', text: 'RGBA8 — 4 байта на пиксель: в r, g, b помещается 24 бита, до 16 777 215. 300 = 1·256 + 44 → (44, 1, 0); 70000 = 1·65536 + 17·256 + 112 → (112, 17, 1). Делим на 255: байт 44 записывается как 44/255 и читается точно 44 — при условии, что ничего не смешивает цвета (смешивание выключено, сглаживания в своём framebuffer нет).', code: 'const idColor = (o) => [(o.id & 255) / 255, ((o.id >> 8) & 255) / 255, ((o.id >> 16) & 255) / 255, 1];' },
      { title: 'Один пиксель и переворот y', text: '`readPixels(x, y, 1, 1, …)` читает из **привязанного** framebuffer, y — снизу. У мыши y сверху: `64 − 1 − y`. Читать весь экран ради одного пикселя — лишние мегабайты копирования.', code: 'gl.readPixels(x, 64 - 1 - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixelData);' },
      { title: 'Цена', text: '`readPixels` синхронный: процессор ждёт, пока видеокарта дорисует всё, что стоит в очереди (у автора — 6–8 мс на тяжёлом кадре). Для выбора по щелчку это незаметно; для «подсветки под мышью» каждый кадр — заметно: тогда читают асинхронно (PBO + `fenceSync`, раздел про цену `readPixels`).' },
    ],
    mistakes: [
      'Забыть перевернуть y: попадёшь в зеркальную точку, тест `pick(9, 54)` получит фон.',
      'Собрать номер только из красного канала: 300 превратится в 44.',
      'Очистить цель не нулём: фон станет «объектом» с ненулевым номером.',
      'Рисовать номера на экране и читать оттуда: картинка испорчена, а сглаживание холста смешает номера на краях.',
    ],
  },
  hints: [
    'Подготовка один раз: текстура 64×64 + framebuffer. В pick: привязать, очистить нулём, `drawObjects(idColor)`, readPixels, привязать null.',
    'Номер в цвет: `[(id & 255) / 255, ((id >> 8) & 255) / 255, ((id >> 16) & 255) / 255, 1]`; обратно — `r + (g << 8) + (b << 16)`.',
    'y мыши сверху, а readPixels считает снизу: `canvas.height − 1 − y`.',
  ],
});

const DEMO_TARGET = `
{ // ── демо для превью (тесты его не видят) ──
  try {
    const rt = createRenderTarget(gl, 16, 16);
    rt.bind();
    drawScene();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, rt.texture);
    drawFullscreen(post('void main() { color = texture(uSrc, vUv); }'));
    console.log('цель ' + rt.width + '×' + rt.height + ', глубина: ' + (rt.depthBuffer ? 'есть' : 'нет'));
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const createRenderTargetTask = exercise({
  id: 'webgl-create-render-target',
  title: '🔧 createRenderTarget: своя WebGLRenderTarget',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_TARGET,
  starter: `${BASE}
// Мини-версия WebGLRenderTarget из Three.js. createRenderTarget(gl, width, height, { depth = true } = {}) возвращает:
//   { framebuffer, texture, depthBuffer, width, height, bind(), resize(w, h), dispose() }
// — texture: RGBA8 width×height через texImage2D (чтобы resize мог её пересоздать), MIN и MAG — LINEAR,
//   WRAP — CLAMP_TO_EDGE; прикреплена к COLOR_ATTACHMENT0;
// — depthBuffer: renderbuffer DEPTH_COMPONENT24 в DEPTH_ATTACHMENT, если depth; иначе null;
// — после создания проверить checkFramebufferStatus: не COMPLETE — throw new Error с именем статуса
//   (например 'FRAMEBUFFER_INCOMPLETE_ATTACHMENT'); в конце привязать экран (null);
// — bind(): привязать framebuffer и выставить viewport (0, 0, width, height);
// — resize(w, h): те же объекты, новая память текстуре и renderbuffer; тот же размер — ни одного вызова gl;
// — dispose(): удалить framebuffer, текстуру и renderbuffer.
function createRenderTarget(gl, width, height, options = {}) {
  // TODO
}
`,
  solution: `${BASE}
const STATUS_NAMES = ['FRAMEBUFFER_COMPLETE', 'FRAMEBUFFER_INCOMPLETE_ATTACHMENT', 'FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT',
  'FRAMEBUFFER_INCOMPLETE_DIMENSIONS', 'FRAMEBUFFER_UNSUPPORTED', 'FRAMEBUFFER_INCOMPLETE_MULTISAMPLE'];
const statusName = (s) => STATUS_NAMES.find((n) => gl[n] === s) ?? 'status ' + s;

function createRenderTarget(gl, width, height, options = {}) {
  const depth = options.depth ?? true;
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const depthBuffer = depth ? gl.createRenderbuffer() : null;

  const allocate = (w, h) => {
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    if (depthBuffer) {
      gl.bindRenderbuffer(gl.RENDERBUFFER, depthBuffer);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    }
  };
  allocate(width, height);

  const framebuffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  if (depthBuffer) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthBuffer);
  const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error('цель рендера неполная: ' + statusName(status));

  const target = {
    framebuffer, texture, depthBuffer, width, height,
    bind() {
      gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
      gl.viewport(0, 0, target.width, target.height);
    },
    resize(w, h) {
      if (w === target.width && h === target.height) return;
      allocate(w, h);
      target.width = w;
      target.height = h;
    },
    dispose() {
      gl.deleteFramebuffer(framebuffer);
      gl.deleteTexture(texture);
      if (depthBuffer) gl.deleteRenderbuffer(depthBuffer);
    },
  };
  return target;
}
`,
  tests: `
const tRead = (x, y) => { const d = new Uint8Array(4).fill(7); gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); return Array.from(d); };
it('цель 16×12: полная, текстура в COLOR_ATTACHMENT0, после создания привязан экран', () => {
  const rt = createRenderTarget(gl, 16, 12);
  expect([rt.width, rt.height]).toEqual([16, 12]);
  expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBe(null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, rt.framebuffer);
  expect(gl.checkFramebufferStatus(gl.FRAMEBUFFER)).toBe(gl.FRAMEBUFFER_COMPLETE);
  expect(gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME)).toBe(rt.texture);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
});
it('текстура: LINEAR без мипмапов, CLAMP_TO_EDGE', () => {
  const rt = createRenderTarget(gl, 8, 8);
  gl.bindTexture(gl.TEXTURE_2D, rt.texture);
  expect(gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER)).toBe(gl.LINEAR);
  expect(gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER)).toBe(gl.LINEAR);
  expect(gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S)).toBe(gl.CLAMP_TO_EDGE);
  expect(gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T)).toBe(gl.CLAMP_TO_EDGE);
});
it('bind() привязывает цель и ставит viewport под её размер', () => {
  const rt = createRenderTarget(gl, 16, 12);
  rt.bind();
  expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBe(rt.framebuffer);
  expect(Array.from(gl.getParameter(gl.VIEWPORT))).toEqual([0, 0, 16, 12]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
});
it('глубина работает: ближний красный нарисован первым, дальний синий его не перекрыл', () => {
  const rt = createRenderTarget(gl, 8, 8);
  expect(rt.depthBuffer).not.toBe(null);
  gl.bindRenderbuffer(gl.RENDERBUFFER, rt.depthBuffer);
  expect(gl.getRenderbufferParameter(gl.RENDERBUFFER, gl.RENDERBUFFER_INTERNAL_FORMAT)).toBe(gl.DEPTH_COMPONENT24);
  gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  rt.bind();
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  rect(-1, -1, 1, 1, [1, 0, 0, 1], -0.5);
  rect(-1, -1, 1, 1, [0, 0, 1, 1], 0.5);
  expect(tRead(4, 4)).toEqual([255, 0, 0, 255]);
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
});
it('{ depth: false }: без renderbuffer, рисует последний', () => {
  const rt = createRenderTarget(gl, 8, 8, { depth: false });
  expect(rt.depthBuffer).toBe(null);
  rt.bind();
  expect(gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)).toBe(gl.NONE);
  gl.enable(gl.DEPTH_TEST);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  rect(-1, -1, 1, 1, [1, 0, 0, 1], -0.5);
  rect(-1, -1, 1, 1, [0, 0, 1, 1], 0.5);
  expect(tRead(4, 4)).toEqual([0, 0, 255, 255]);
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
});
it('resize(32, 8): тот же framebuffer, новая память цвета и глубины', () => {
  const rt = createRenderTarget(gl, 8, 8);
  const fb = rt.framebuffer;
  rt.resize(32, 8);
  expect(rt.framebuffer).toBe(fb);
  expect([rt.width, rt.height]).toEqual([32, 8]);
  rt.bind();
  expect(gl.checkFramebufferStatus(gl.FRAMEBUFFER)).toBe(gl.FRAMEBUFFER_COMPLETE);
  expect(Array.from(gl.getParameter(gl.VIEWPORT))).toEqual([0, 0, 32, 8]);
  gl.clearColor(0, 1, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  expect(tRead(31, 7)).toEqual([0, 255, 0, 255]);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
});
it('resize в тот же размер — ни одного вызова gl', () => {
  const rt = createRenderTarget(gl, 8, 8);
  const n = glCalls().length;
  rt.resize(8, 8);
  expect(glCalls().length).toBe(n);
});
it('нулевой размер — исключение с именем статуса', () => {
  expect(() => createRenderTarget(gl, 0, 8)).toThrow(/FRAMEBUFFER_INCOMPLETE_ATTACHMENT/);
  expect(gl.getParameter(gl.FRAMEBUFFER_BINDING)).toBe(null);
});
it('dispose() удаляет все три объекта', () => {
  const rt = createRenderTarget(gl, 8, 8);
  rt.dispose();
  expect(gl.isFramebuffer(rt.framebuffer)).toBe(false);
  expect(gl.isTexture(rt.texture)).toBe(false);
  expect(gl.isRenderbuffer(rt.depthBuffer)).toBe(false);
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что собираем', text: 'Цель рендера — три объекта WebGL: framebuffer (таблица вложений), текстура (память цвета, её потом читают шейдером) и renderbuffer глубины (память, которую читать текстурой не нужно). Three.js прячет их в `WebGLRenderTarget`, а создаёт лениво при первом `setRenderTarget` (`WebGLTextures.setupRenderTarget`).' },
      { title: 'Почему глубина — renderbuffer', text: 'Renderbuffer — память только для записи и теста: её нельзя привязать к сэмплеру. Видеокарте так проще хранить глубину в своём формате (сжатие, плитки). Если глубину нужно читать (тени, SSAO) — вместо renderbuffer прикрепляют текстуру `DEPTH_COMPONENT24` (в Three.js — `renderTarget.depthTexture`).', code: 'gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);\ngl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthBuffer);' },
      { title: 'Одна функция выделения памяти', text: '`allocate(w, h)` вызывает `texImage2D` и `renderbufferStorage` — её зовут и при создании, и в `resize`. Вложения при этом не меняются: framebuffer держит ссылки на объекты и видит их новый размер. Если пересоздать только цвет, а глубину забыть, статус станет `INCOMPLETE_DIMENSIONS` (в WebGL все вложения одного размера). `texStorage2D` здесь не годится: такую текстуру переразмерить нельзя (`INVALID_OPERATION`).' },
      { title: 'Статус и имя', text: '`checkFramebufferStatus` возвращает число. Имена — константы контекста: перебираем `FRAMEBUFFER_INCOMPLETE_*` и сравниваем `gl[name] === status`. Нулевой размер даёт `FRAMEBUFFER_INCOMPLETE_ATTACHMENT`: вложение есть, но рисовать в него некуда.' },
      { title: 'bind, resize, dispose', text: '`bind` — framebuffer и viewport вместе, так их нельзя разъединить (урок задачи `viewportBug`). `resize` с тем же размером — сразу `return`: его зовут из обработчика ресайза на каждое событие. `dispose` — три `delete*`; без него память видеокарты течёт (в Three.js — `renderTarget.dispose()`).' },
    ],
    mistakes: [
      'В `resize` пересоздавать framebuffer: старые ссылки (`rt.framebuffer` у вызывающего кода) станут удалёнными объектами.',
      'Забыть renderbuffer в `resize`: размеры вложений разные — `FRAMEBUFFER_INCOMPLETE_DIMENSIONS`.',
      'Оставить свой framebuffer привязанным после создания: следующий код нарисует не на экран.',
      'Не ставить `MIN_FILTER`: цель полная, но при чтении текстура неполная — чёрная.',
    ],
  },
  hints: [
    'Порядок: текстура и её параметры → renderbuffer (если depth) → выделить память обоим → framebuffer и два вложения → статус → привязать null.',
    'Вынеси `texImage2D` и `renderbufferStorage` в одну функцию `allocate(w, h)` — пригодится в `resize`.',
    'Имя статуса: `[\'FRAMEBUFFER_INCOMPLETE_ATTACHMENT\', …].find((n) => gl[n] === status)`.',
    'В `bind` пиши `target.width`, а не `width` из аргументов: после `resize` размер другой.',
  ],
});

// ───────────────────────── квизы ─────────────────────────

export const fbStatusQuiz = quiz({
  id: 'webgl-fb-status-quiz',
  level: 'M',
  question: 'Что вернёт последняя строка?',
  code: `const texture = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, texture);
const fb = gl.createFramebuffer();
gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
gl.checkFramebufferStatus(gl.FRAMEBUFFER);`,
  options: [
    { text: 'FRAMEBUFFER_COMPLETE', explain: 'Вложение есть, но у текстуры нет памяти: texImage2D или texStorage2D не вызывали — рисовать некуда.' },
    { text: 'FRAMEBUFFER_INCOMPLETE_ATTACHMENT', correct: true, explain: 'Да: вложение есть, но непригодно для рисования — у текстуры нулевой размер. Так же отвечают на формат, в который рисовать нельзя (RGBA32F без EXT_color_buffer_float).' },
    { text: 'FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT', explain: 'Это если не прикреплено ничего. Здесь текстура прикреплена — framebufferTexture2D прошёл без ошибки.' },
    { text: 'framebufferTexture2D даст INVALID_OPERATION, статус не важен', explain: 'Прикрепить текстуру без памяти можно — ошибка была бы, если бы к FRAMEBUFFER был привязан экран (null).' },
  ],
});

export const viewportQuiz = quiz({
  id: 'webgl-fb-viewport-quiz',
  level: 'J',
  question: 'Холст 800×600. Что вернёт последняя строка?',
  code: `gl.bindFramebuffer(gl.FRAMEBUFFER, shadowMapFb); // цель 1024×1024
gl.getParameter(gl.VIEWPORT);`,
  options: [
    { text: '[0, 0, 800, 600]', correct: true, explain: 'viewport — отдельная часть состояния контекста, bindFramebuffer его не меняет. Рисовать в цель 1024×1024 с таким viewport — значит заполнить только её угол 800×600.' },
    { text: '[0, 0, 1024, 1024]', explain: 'Так было бы удобно, но WebGL этого не делает: viewport выставляют сами после каждого bindFramebuffer (Three.js делает это в setRenderTarget).' },
    { text: '[0, 0, 0, 0]', explain: 'viewport не сбрасывается при смене цели — он остаётся последним выставленным.' },
  ],
});

export const readPixelsQuiz = quiz({
  id: 'webgl-readpixels-quiz',
  level: 'M',
  question: 'Подсветка объекта под мышью: каждый кадр после рендера — GPU picking и readPixels одного пикселя. FPS упал с 60 до 45. Почему?',
  options: [
    { text: 'readPixels копирует весь буфер кадра, даже если просили один пиксель', explain: 'Нет: копируется только запрошенный прямоугольник — 4 байта.' },
    { text: 'readPixels заставляет процессор ждать, пока видеокарта выполнит всю очередь команд кадра', correct: true, explain: 'Да: команды WebGL копятся в очереди и выполняются видеокартой позже. Чтобы отдать пиксель, браузер должен дождаться конца рисования — главный поток простаивает (у автора 6–8 мс на тяжёлом кадре). Лечится асинхронным чтением: readPixels в PIXEL_PACK_BUFFER + fenceSync и забор данных в следующих кадрах (Three.js: readRenderTargetPixelsAsync).' },
    { text: 'Второй проход рисования (с номерами объектов) вдвое дороже первого', explain: 'Проход с плоскими цветами дешевле основного, и его можно рисовать в маленькую цель или только в пикселе под мышью (scissor 1×1).' },
    { text: 'Uint8Array для readPixels создаётся каждый кадр', explain: 'Это 4 байта — мелочь по сравнению с ожиданием видеокарты (хотя массив всё равно лучше создать один раз).' },
  ],
});

export const msaaQuiz = quiz({
  id: 'webgl-msaa-quiz',
  level: 'S',
  question: 'Сцена рисуется в framebuffer с renderbufferStorageMultisample(…, 4, RGBA8, …). Как получить сглаженную картинку в текстуре для постобработки?',
  options: [
    { text: 'Привязать renderbuffer как текстуру и читать texture(uSrc, uv)', explain: 'Renderbuffer нельзя привязать к сэмплеру — это память только для рисования. Текстур с выборками в WebGL2 нет (texStorage2DMultisample — только в OpenGL ES 3.1).' },
    { text: 'blitFramebuffer из multisample-framebuffer (READ) в framebuffer с обычной текстурой (DRAW), прямоугольник 1:1', correct: true, explain: 'Да: blit «сводит» 4 выборки каждого пикселя в один цвет (resolve). На диагональном крае получаются промежуточные значения — 128 там, где край делит пиксель пополам. Three.js делает это в updateMultisampleRenderTarget после рендера в цель с samples > 0.' },
    { text: 'readPixels из multisample-framebuffer, потом texImage2D', explain: 'readPixels из multisample-буфера — INVALID_OPERATION; и копировать через процессор было бы медленно.' },
    { text: 'Ничего: сглаживание включается атрибутом antialias: true при getContext', explain: 'antialias действует только на холст (framebuffer по умолчанию). Свои framebuffer всегда без сглаживания, пока не сделаешь multisample-renderbuffer.' },
  ],
});
