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

/** Один квадрат (две треугольника), смещаемый uniform uOff, красиво закрашенный uniform uColor. */
const SQUARE_PROGRAM = `
const VS = \`#version 300 es
layout(location = 0) in vec2 aPos;
uniform vec2 uOff;
void main() { gl_Position = vec4(aPos + uOff, 0.0, 1.0); }\`;
const FS = \`#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 color;
void main() { color = uColor; }\`;
`;

const NEAR = `
const near = (got, want) => want.every((v, i) => Math.abs(got[i] - v) <= 3);
`;

// ───────────────────────── песочницы ─────────────────────────

export const costPlay = playground({
  id: 'webgl-cost-play',
  title: 'Сколько стоит вызов: обычные вызовы, getError, readPixels, обновление буфера',
  env: 'webgl',
  size: [200, 100],
  code: `
${HELPERS}
// Журнал среды после каждого вызова сам зовёт getError — он испортил бы замер. Поэтому меряем на ОТДЕЛЬНОМ контексте,
// который журнал не видит: свой OffscreenCanvas. А на настоящий холст ниже выводим итог.
const gl = new OffscreenCanvas(64, 64).getContext('webgl2');
const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); gl_PointSize = 1.0; }\`, \`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(1.0); }\`);
gl.useProgram(program);
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
const buffer = gl.createBuffer();
gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0]), gl.DYNAMIC_DRAW);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(0);

// Время — в микросекундах (мкс, миллионная доля секунды) на ОДИН вызов, на стороне JS (ожидание видеокарты не считается,
// кроме строк «с ожиданием»: там после каждой загрузки стоит gl.finish()). performance.now() в воркере округляется,
// поэтому каждый замер — много вызовов подряд.
function mcs(name, calls, run) {
  run(Math.min(calls, 200));                         // прогрев
  const t0 = performance.now();
  run(calls);
  const per = ((performance.now() - t0) * 1000) / calls;
  console.log(name.padEnd(36) + per.toFixed(3).padStart(10) + ' мкс');
}

const bytes = new Uint8Array(4);
console.log('Меряем (на M-серии Apple числа у автора: useProgram 0.01, drawArrays 0.02, getError 36, draw + readPixels 230 мкс)…');
mcs('useProgram (та же программа)', 100000, (n) => { for (let i = 0; i < n; i++) gl.useProgram(program); });
mcs('enable / disable (BLEND)', 100000, (n) => { for (let i = 0; i < n; i++) (i & 1 ? gl.enable(gl.BLEND) : gl.disable(gl.BLEND)); });
mcs('drawArrays (одна точка)', 20000, (n) => { for (let i = 0; i < n; i++) gl.drawArrays(gl.POINTS, 0, 1); });
mcs('getParameter(MAX_TEXTURE_SIZE)', 20000, (n) => { for (let i = 0; i < n; i++) gl.getParameter(gl.MAX_TEXTURE_SIZE); });
mcs('getError', 300, (n) => { for (let i = 0; i < n; i++) gl.getError(); });
mcs('drawArrays + readPixels 1×1', 300, (n) => { for (let i = 0; i < n; i++) { gl.drawArrays(gl.POINTS, 0, 1); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes); } });
for (const kb of [4, 256, 4096]) {
  const data = new Float32Array((kb * 1024) / 4);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  mcs('bufferSubData, ' + kb + ' КБ (с ожиданием)', 300, (n) => { for (let i = 0; i < n; i++) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); gl.finish(); });
  mcs('bufferData (заново), ' + kb + ' КБ (с ожиданием)', 300, (n) => { for (let i = 0; i < n; i++) gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.finish(); });
}
gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes);   // дождаться видеокарты
console.log('Главное: getError и readPixels в сотни–тысячи раз дороже обычного вызова, а обновление буфера стоит по байтам.');

// Настоящий холст: просто заливка, чтобы превью не было пустым.
const view = canvas.getContext('webgl2');
view.clearColor(0.1, 0.2, 0.3, 1);
view.clear(view.COLOR_BUFFER_BIT);
`,
});

export const batchPlay = playground({
  id: 'webgl-batch-play',
  title: 'Порядок отрисовки: 2000 объектов с двумя программами и двумя текстурами',
  env: 'webgl',
  size: [240, 120],
  pixelated: true,
  code: `
${HELPERS}
// build(gl) собирает сцену на контексте gl и возвращает функции рисования. Картинку рисуем на настоящем холсте,
// а ЗАМЕР — на отдельном контексте без журнала (журнал после каждого вызова зовёт getError и испортил бы числа).
function build(gl) {
  const makeProgram = (k) => createProgram(gl, \`#version 300 es
layout(location = 0) in vec2 aPos;
uniform vec2 uOff;
void main() { gl_Position = vec4(aPos * 0.06 + uOff, 0.0, 1.0); }\`, \`#version 300 es
precision highp float;
uniform sampler2D uTex;
out vec4 color;
void main() { color = texture(uTex, vec2(0.5)) * vec4(\${k}.0, 1.0, \${k}.0, 1.0); }\`);
  const programs = [makeProgram(0), makeProgram(1)];
  const textures = [[230, 60, 60, 255], [60, 120, 230, 255]].map((rgba) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(rgba));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    return t;
  });
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 0, 1]), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
  const uOffs = programs.map((p) => gl.getUniformLocation(p, 'uOff'));
  const bytes = new Uint8Array(4);
  return {
    render(list, useCache) {
      let cp = null, ct = null, switches = 0;
      for (const o of list) {
        if (!useCache || cp !== o.k) { gl.useProgram(programs[o.k]); cp = o.k; switches++; }
        if (!useCache || ct !== o.k) { gl.bindTexture(gl.TEXTURE_2D, textures[o.k]); ct = o.k; }
        gl.uniform2f(uOffs[o.k], o.x, o.y);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      return switches;
    },
    sync() { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes); },   // ждём, пока видеокарта всё нарисует
  };
}

// 2000 объектов: у каждого своя программа k и своя текстура k (k = 0 или 1) и свой сдвиг.
const COUNT = 2000;
const objects = Array.from({ length: COUNT }, (_, i) => ({ k: i % 2, x: ((i * 37) % 100) / 50 - 1, y: ((i * 53) % 100) / 50 - 1 }));
const sorted = [...objects].sort((a, b) => a.k - b.k);

const lab = build(new OffscreenCanvas(128, 128).getContext('webgl2'));
function measure(name, list, useCache) {
  lab.render(list, useCache);
  lab.sync();
  const t0 = performance.now();
  let switches = 0;
  for (let r = 0; r < 20; r++) switches = lab.render(list, useCache);
  const cpu = (performance.now() - t0) / 20;
  lab.sync();
  const total = (performance.now() - t0) / 20;
  console.log(name.padEnd(30) + 'смен программы: ' + String(switches).padStart(4) + ' · JS ' + cpu.toFixed(2) + ' мс · до конца ' + total.toFixed(2) + ' мс');
}
console.log('2000 объектов; программа и текстура у чётных — одни, у нечётных — другие (числа зависят от машины)');
measure('1. вперемешку, без кэша', objects, false);
measure('2. вперемешку, с кэшем', objects, true);
measure('3. отсортированы, с кэшем', sorted, true);
measure('4. отсортированы, без кэша', sorted, false);
console.log('Сортировка убирает смены (1 → 3); кэш без сортировки почти не помогает (1 → 2): менять приходится всё равно.');

// Картинка — на настоящем холсте (отсортированные объекты, с кэшем).
const view = canvas.getContext('webgl2', { antialias: false });
const scene = build(view);
view.clearColor(0.08, 0.09, 0.12, 1);
view.clear(view.COLOR_BUFFER_BIT);
scene.render(sorted, true);
`,
});

export const lossPlay = playground({
  id: 'webgl-loss-play',
  title: 'Потеря и восстановление контекста: вращающийся треугольник переживает «обморок»',
  env: 'webgl',
  size: [240, 120],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}
const loseExt = gl.getExtension('WEBGL_lose_context');   // расширение для тестов: теряет и возвращает контекст по команде

let program, vao, uAngle, rafId = 0, frameNo = 0, lostAt = 0, state = 'работает';
// Всё, что создаёт контекст (программы, буферы, VAO, текстуры), — в одной функции: после восстановления её вызовут снова.
function init() {
  program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec2 aPos;
uniform float uAngle;
void main() {
  float c = cos(uAngle), s = sin(uAngle);
  gl_Position = vec4(mat2(c, s, -s, c) * aPos, 0.0, 1.0);
}\`, \`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(0.95, 0.55, 0.2, 1.0); }\`);
  uAngle = gl.getUniformLocation(program, 'uAngle');
  vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.5, -0.5, 0.5, -0.5, 0, 0.6]), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
}

function frame(time) {
  frameNo++;
  if (!lostAt && time > 400) { lostAt = time; console.log("кадр " + frameNo + ': теряем контекст (loseContext)'); loseExt.loseContext(); }
  if (lostAt && state === 'работает' && time > lostAt + 400) { console.log("кадр " + frameNo + ': возвращаем (restoreContext)'); state = 'возврат'; loseExt.restoreContext(); }
  gl.clearColor(0.1, 0.1, 0.15, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.uniform1f(uAngle, time / 1000);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  rafId = requestAnimationFrame(frame);
}

canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();                  // «я справлюсь»: без этого браузер контекст НЕ вернёт
  cancelAnimationFrame(rafId);             // пока контекста нет, рисовать нечем
  console.log('событие webglcontextlost: isContextLost() = ' + gl.isContextLost() + ', getError = 0x' + gl.getError().toString(16));
});
canvas.addEventListener('webglcontextrestored', () => {
  console.log('событие webglcontextrestored: объекты старого контекста мертвы, создаём заново');
  init();
  state = 'работает';
  rafId = requestAnimationFrame(frame);
});

init();
rafId = requestAnimationFrame(frame);
// Попробуй: закомментируй preventDefault() — после потери треугольник не вернётся. Закомментируй init() в restored — вернётся пустой экран.
`,
});

// ───────────────────────── задачи ─────────────────────────

/** Демо превью: заливка зелёная — работает как надо, красная — нет; подробности — в консоли. */
const SIGNAL = `
  function showResult(ok, text) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(ok ? 0.2 : 0.85, ok ? 0.7 : 0.25, ok ? 0.35 : 0.2, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (text) console.log((ok ? '✓ ' : '✗ ') + text);
  }`;

/** Демо превью, когда картинка у заготовки и решения одна (переделка «под капотом»): рамка по краю — зелёная или красная. */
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

const DEMO_RENDERER = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    const info = rendererInfo(gl) || {};
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const want = ext
      ? { vendor: gl.getParameter(ext.UNMASKED_VENDOR_WEBGL), renderer: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL), masked: false }
      : { vendor: gl.getParameter(gl.VENDOR), renderer: gl.getParameter(gl.RENDERER), masked: true };
    console.log('видеокарта: ' + info.renderer);
    console.log('поставщик: ' + info.vendor + (info.masked ? ' (общее имя: расширения нет)' : ''));
    showResult(info.vendor === want.vendor && info.renderer === want.renderer && info.masked === want.masked,
      ext ? 'настоящие имена из расширения, masked: false' : 'общие имена, masked: true');
  } catch (e) { showResult(false, 'ошибка: ' + e.message); }
}`;

export const rendererInfoTask = exercise({
  id: 'webgl-renderer-info',
  title: 'Какая это видеокарта: rendererInfo(gl)',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_RENDERER,
  starter: `const gl = canvas.getContext('webgl2');

// Вернуть { vendor, renderer, masked }:
//  • если есть расширение 'WEBGL_debug_renderer_info' — настоящие имена: vendor = UNMASKED_VENDOR_WEBGL,
//    renderer = UNMASKED_RENDERER_WEBGL, masked: false;
//  • если расширения нет (getExtension вернул null) — общие имена из gl.VENDOR и gl.RENDERER, masked: true.
// Константы UNMASKED_… лежат НЕ в gl, а в объекте расширения.
function rendererInfo(gl) {
  // TODO
}
`,
  solution: `const gl = canvas.getContext('webgl2');

function rendererInfo(gl) {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  if (!ext) {
    return { vendor: gl.getParameter(gl.VENDOR), renderer: gl.getParameter(gl.RENDERER), masked: true };
  }
  return {
    vendor: gl.getParameter(ext.UNMASKED_VENDOR_WEBGL),
    renderer: gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
    masked: false,
  };
}
`,
  tests: `
it('на настоящем контексте: имена из расширения, masked = false', () => {
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const info = rendererInfo(gl);
  expect(info.masked).toBe(false);
  expect(info.renderer).toBe(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL));
  expect(info.vendor).toBe(gl.getParameter(ext.UNMASKED_VENDOR_WEBGL));
  expect(info.renderer).not.toBe(gl.getParameter(gl.RENDERER));        // не общее «WebKit WebGL»
});
it('есть расширение (подставной контекст): константы берутся из объекта расширения', () => {
  const fake = {
    VENDOR: 1, RENDERER: 2,
    getExtension: (name) => (name === 'WEBGL_debug_renderer_info' ? { UNMASKED_VENDOR_WEBGL: 31, UNMASKED_RENDERER_WEBGL: 32 } : null),
    getParameter: (p) => ({ 1: 'общий поставщик', 2: 'общая карта', 31: 'Настоящий поставщик', 32: 'Настоящая карта' })[p],
  };
  expect(rendererInfo(fake)).toEqual({ vendor: 'Настоящий поставщик', renderer: 'Настоящая карта', masked: false });
});
it('расширения нет (подставной контекст): общие имена и masked = true', () => {
  const fake = {
    VENDOR: 1, RENDERER: 2,
    getExtension: () => null,
    getParameter: (p) => ({ 1: 'WebKit', 2: 'WebKit WebGL' })[p],
  };
  expect(rendererInfo(fake)).toEqual({ vendor: 'WebKit', renderer: 'WebKit WebGL', masked: true });
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это нужно', text: 'Обычно `gl.getParameter(gl.RENDERER)` отвечает общей строкой «WebKit WebGL» — браузер прячет, какая у человека видеокарта. А в отчёте об ошибке «у клиента чёрный экран» нужно знать, какая это карта и какой драйвер (ANGLE на Metal, Direct3D, программный SwiftShader…). Для этого есть расширение `WEBGL_debug_renderer_info`.' },
      { title: 'Расширение — это объект', text: '`gl.getExtension(\'WEBGL_debug_renderer_info\')` возвращает объект с двумя константами `UNMASKED_VENDOR_WEBGL` и `UNMASKED_RENDERER_WEBGL` (или `null`, если браузер расширение не даёт). Константы лежат **в нём**, а не в `gl`: `gl.UNMASKED_RENDERER_WEBGL` — `undefined`, а `getParameter(undefined)` вернёт `null` и запишет ошибку.', code: "const ext = gl.getExtension('WEBGL_debug_renderer_info');\nconst renderer = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);" },
      { title: 'Запасной путь', text: 'Если `ext === null`, возвращаем общие имена (`gl.VENDOR`, `gl.RENDERER`) и `masked: true`: вызывающий код видит, что имя «замаскировано». Проверку `if (!ext)` делаем **до** обращения к константам, иначе на браузере без расширения будет исключение.' },
    ],
    mistakes: [
      'Написать `gl.getParameter(gl.UNMASKED_RENDERER_WEBGL)`: константа в `gl` не существует (`undefined`), результат — `null` и ошибка INVALID_ENUM.',
      'Не проверить `null` у `getExtension`: на браузере без расширения — «Cannot read properties of null».',
      'Зашить имя расширения с опечаткой: `getExtension` молча вернёт `null`, и код всегда пойдёт по запасному пути.',
    ],
  },
  hints: [
    'Сначала получи объект расширения: `gl.getExtension(...)`. Что он вернёт, если расширения нет?',
    'Имена настоящей карты — `gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)`; у `ext`, не у `gl`.',
    'Запасной путь — `gl.getParameter(gl.VENDOR)` и `gl.getParameter(gl.RENDERER)`.',
  ],
});

const ERROR_SCENE = `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SQUARE_PROGRAM}
const program = createProgram(gl, VS, FS);
gl.useProgram(program);
const uOff = gl.getUniformLocation(program, 'uOff');
gl.uniform4f(gl.getUniformLocation(program, 'uColor'), 0.9, 0.5, 0.2, 1);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.05, -0.05, 0.05, -0.05, 0.05, 0.05, -0.05, -0.05, 0.05, 0.05, -0.05, 0.05]), gl.STATIC_DRAW);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(0);

let debug = false;          // режим отладки: включается вручную (в тестах — присваиванием)
let lastGlError = 0;        // последняя найденная ошибка WebGL (0 — нет)

function checkErrors() {
  const e = gl.getError();
  if (e !== gl.NO_ERROR) {
    lastGlError = e;
    console.log('WebGL: ошибка 0x' + e.toString(16));
  }
}
`;

const DEMO_ERROR_EVERY_FRAME = `
{ // ── демо для превью (тесты его не видят) ──${FRAME}
  // Считаем вызовы checkErrors за кадр (debug = false): рамка зелёная, если их нет, красная — если есть.
  let checks = 0, lastLog = -1;
  const realCheck = checkErrors;
  checkErrors = (...args) => { checks++; return realCheck(...args); };
  function watch(time) {
    showFrame(checks === 0);
    if (Math.floor(time / 1000) !== lastLog) {
      lastLog = Math.floor(time / 1000);
      console.log('вызовов checkErrors за кадр: ' + checks + (checks === 0 ? ' ✓' : ' ✗ (ждём 0 при debug = false)'));
    }
    checks = 0;
    requestAnimationFrame(watch);
  }
  requestAnimationFrame(watch);
}`;

export const errorEveryFrame = exercise({
  id: 'webgl-error-every-frame',
  title: 'Кадр тормозит из-за проверки ошибок',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_ERROR_EVERY_FRAME,
  starter: `${ERROR_SCENE}
// Каждый кадр рисует 40 квадратов. После КАЖДОГО draw стоит проверка checkErrors() — «чтобы сразу видеть, где ошибка».
// Измерение показало: getError — синхронный вопрос к видеокарте, ~36 мкс; 40 штук = 1.4 мс только на проверки.
// TODO: без режима отладки (debug = false) за кадр не должно быть ни одного getError;
//       в режиме отладки (debug = true) — ровно один вызов за кадр, в самом конце, после всех draw.
function frame() {
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  for (let i = 0; i < 40; i++) {
    gl.uniform2f(uOff, (i % 8) * 0.22 - 0.77, Math.floor(i / 8) * 0.3 - 0.6);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
    checkErrors();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `${ERROR_SCENE}
function frame() {
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  for (let i = 0; i < 40; i++) {
    gl.uniform2f(uOff, (i % 8) * 0.22 - 0.77, Math.floor(i / 8) * 0.3 - 0.6);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  if (debug) checkErrors();          // один вопрос за кадр и только в отладке: очередь ошибок хранит все ошибки с прошлого getError
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `
const tCalls = (name) => glCalls(name).length;
it('без отладки за три кадра — ни одного getError', async () => {
  await frames(3);
  expect(tCalls('getError')).toBe(0);
});
it('рисование не пострадало: 40 draw call за кадр', async () => {
  await frames(2);
  const last = Math.max(...glCalls().map((c) => c.frame));
  expect(drawCalls(last)).toBe(40);
});
it('в режиме отладки — один getError за кадр, после последнего draw', async () => {
  debug = true;
  const before = tCalls('getError');
  await frames(1);
  expect(tCalls('getError') - before).toBe(1);
  const names = glCalls().map((c) => c.name);
  expect(names.lastIndexOf('getError')).toBeGreaterThan(names.lastIndexOf('drawArrays'));
  debug = false;
});
it('в режиме отладки ошибка, случившаяся в кадре, находится', async () => {
  debug = true;
  lastGlError = 0;
  gl.enable(12345);                    // заведомо неверный аргумент: INVALID_ENUM
  await frames(1);
  expect(lastGlError).toBe(gl.INVALID_ENUM);
  debug = false;
});
`,
  walkthrough: {
    steps: [
      { title: 'Что происходит', text: 'Обычные вызовы `gl.*` не ждут видеокарту: браузер кладёт команду в очередь и сразу возвращает управление (замер: `drawArrays` — сотые доли микросекунды). `gl.getError()` — другое дело: ответ знает только процесс видеокарты, и JavaScript **ждёт** его (замер: ≈ 36 мкс, в сотни раз дороже обычного вызова). 40 раз за кадр — больше миллисекунды чистого ожидания, а на 1000 объектов — 36 мс, то есть кадр не уложится в 16.7 мс.' },
      { title: 'Почему хватит одного вопроса', text: 'WebGL складывает ошибки в очередь. `getError()` достаёт одну, пока не вернёт `NO_ERROR`. Поэтому проверка раз за кадр найдёт всё, что случилось с прошлой проверки; чтобы узнать **какой именно вызов** ошибся, в отладке включают проверку после каждого вызова (обёртка вокруг `gl`, как делает журнал этой среды), а потом выключают.' },
      { title: 'Переключатель', text: 'Вынеси проверку из цикла и обуслови флагом: в рабочем режиме `getError` вообще не вызывается, в отладке — один раз за кадр.', code: 'for (...) { /* uniform + draw */ }\nif (debug) checkErrors();' },
    ],
    mistakes: [
      'Оставить `checkErrors()` в цикле, но добавить `if (debug)`: в отладке будет 40 вопросов за кадр — тест на «ровно один» это ловит.',
      'Вынести проверку **до** рисования: ошибки самих `draw` она уже не увидит (они придут в следующем кадре).',
      'Убрать проверку совсем: в рабочем режиме ошибки не нужны, а вот возможность включить их флагом — нужна.',
    ],
  },
  hints: [
    '`getError` стоит как сотни обычных вызовов — вопрос «что у нас с ошибками?» нужно задавать реже, чем рисуешь.',
    'Очередь ошибок накапливает все ошибки: хватит одного вызова за кадр, в конце.',
    'Условие `if (debug)` вокруг одного вызова после цикла.',
  ],
});

const STATE_SCENE = `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${SQUARE_PROGRAM}
const makeProgram = (rgb) => createProgram(gl, VS, FS.replace('color = uColor', 'color = vec4(' + rgb + ', 1.0)'));
const redProgram = makeProgram('1.0, 0.0, 0.0');
const greenProgram = makeProgram('0.0, 1.0, 0.0');
const makeVao = (verts) => {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
  return vao;
};
const squareVao = makeVao([-0.3, -0.3, 0.3, -0.3, 0.3, 0.3, -0.3, -0.3, 0.3, 0.3, -0.3, 0.3]);
const triangleVao = makeVao([-0.3, -0.3, 0.3, -0.3, 0, 0.3]);
const makeTexture = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])); return t; };
const texA = makeTexture(), texB = makeTexture(), texC = makeTexture();
`;

const DEMO_CACHE = `
{ // ── демо для превью (тесты его не видят) ──${FRAME}
  // Кэш получает gl со счётчиком: так видно, сколько вызовов дошло до настоящего gl.
  const counts = { useProgram: 0, bindVertexArray: 0, bindTexture: 0, activeTexture: 0 };
  const counting = new Proxy(gl, {
    get(target, prop) {
      const value = target[prop];
      if (typeof value !== 'function') return value;
      return prop in counts ? (...args) => { counts[prop]++; return value.apply(target, args); } : value.bind(target);
    },
  });
  try {
    gl.clearColor(0.1, 0.1, 0.15, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const cache = createStateCache(counting);
    // шесть фигур: красные квадраты, потом зелёные квадраты, потом красный треугольник (программа меняется, VAO тоже)
    const plan = [[redProgram, squareVao, -0.6], [redProgram, squareVao, 0], [greenProgram, squareVao, 0.6], [greenProgram, squareVao, 0.3], [redProgram, triangleVao, -0.3], [redProgram, triangleVao, 0.3]];
    for (const [program, vao, x] of plan) {
      cache.useProgram(program);
      cache.bindVertexArray(vao);
      cache.bindTexture(0, texA);
      gl.uniform2f(gl.getUniformLocation(program, 'uOff'), x, 0);
      gl.drawArrays(gl.TRIANGLES, 0, vao === squareVao ? 6 : 3);
    }
    const total = counts.useProgram + counts.bindVertexArray + counts.bindTexture;
    console.log('шесть draw call: useProgram ' + counts.useProgram + ', bindVertexArray ' + counts.bindVertexArray + ', bindTexture ' + counts.bindTexture + ', activeTexture ' + counts.activeTexture);
    showFrame(counts.useProgram === 3 && counts.bindVertexArray === 2 && counts.bindTexture === 1 && counts.activeTexture <= 1,
      'до gl дошло ' + total + ' вызовов из 18 (ждём 3 + 2 + 1 = 6: повторы пропущены)');
  } catch (e) { showFrame(false, 'ошибка: ' + e.message); }
}`;

export const stateCacheTask = exercise({
  id: 'webgl-state-cache',
  title: '🔧 createStateCache(gl): не повторять то, что уже стоит',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_CACHE,
  starter: `${STATE_SCENE}
// Мини-версия WebGLState из Three.js. createStateCache(gl) возвращает объект с четырьмя методами:
//   useProgram(program)        — вызывает gl.useProgram, ТОЛЬКО если программа отличается от текущей
//   bindVertexArray(vao)       — то же для gl.bindVertexArray
//   bindTexture(unit, texture) — texture на текстурный юнит unit (число 0, 1, 2…), цель TEXTURE_2D.
//                                У каждого юнита своя привязка: если на юните уже эта текстура — ничего не вызывать.
//                                Иначе: gl.activeTexture(gl.TEXTURE0 + unit) — ТОЛЬКО если активен другой юнит — и gl.bindTexture.
//   reset()                    — забыть всё (состояние могли поменять мимо кэша): следующие вызовы дойдут до gl.
// Каждый из трёх первых методов возвращает true, если обратился к gl, и false, если пропустил.
// Сразу после создания кэш НИЧЕГО не знает: первый вызов всегда доходит до gl (даже bindVertexArray(null)).
function createStateCache(gl) {
  // TODO
}
`,
  solution: `${STATE_SCENE}
function createStateCache(gl) {
  let program, vao, activeUnit;                 // undefined = «не знаю»: null — настоящее значение (нет программы, нет VAO)
  const bound = [];
  return {
    useProgram(p) {
      if (p === program) return false;
      gl.useProgram(p);
      program = p;
      return true;
    },
    bindVertexArray(v) {
      if (v === vao) return false;
      gl.bindVertexArray(v);
      vao = v;
      return true;
    },
    bindTexture(unit, texture) {
      if (bound[unit] === texture) return false;
      if (activeUnit !== unit) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        activeUnit = unit;
      }
      gl.bindTexture(gl.TEXTURE_2D, texture);
      bound[unit] = texture;
      return true;
    },
    reset() {
      program = undefined;
      vao = undefined;
      activeUnit = undefined;
      bound.length = 0;
    },
  };
}
`,
  tests: `${NEAR}
const tCount = (name) => glCalls(name).length;
it('useProgram: повтор той же программы не доходит до gl', () => {
  const c = createStateCache(gl);
  const before = tCount('useProgram');
  expect(c.useProgram(redProgram)).toBe(true);
  expect(c.useProgram(redProgram)).toBe(false);
  expect(c.useProgram(redProgram)).toBe(false);
  expect(tCount('useProgram') - before).toBe(1);
});
it('useProgram: красная, зелёная, красная — три вызова', () => {
  const c = createStateCache(gl);
  const before = tCount('useProgram');
  c.useProgram(redProgram); c.useProgram(greenProgram); c.useProgram(redProgram);
  expect(tCount('useProgram') - before).toBe(3);
});
it('bindVertexArray: первый вызов с null доходит до gl, повторный — нет', () => {
  const c = createStateCache(gl);
  const before = tCount('bindVertexArray');
  expect(c.bindVertexArray(null)).toBe(true);
  expect(c.bindVertexArray(null)).toBe(false);
  expect(c.bindVertexArray(squareVao)).toBe(true);
  expect(c.bindVertexArray(squareVao)).toBe(false);
  expect(tCount('bindVertexArray') - before).toBe(2);
});
it('bindTexture: у каждого юнита своя привязка, activeTexture — только при смене юнита', () => {
  const c = createStateCache(gl);
  const act = tCount('activeTexture'), bind = tCount('bindTexture');
  c.bindTexture(0, texA);      // activeTexture(0) + bindTexture
  c.bindTexture(0, texA);      // ничего
  c.bindTexture(1, texB);      // activeTexture(1) + bindTexture
  c.bindTexture(1, texC);      // только bindTexture: юнит 1 уже активен
  c.bindTexture(0, texA);      // ничего: на юните 0 по-прежнему texA
  expect(tCount('activeTexture') - act).toBe(2);
  expect(tCount('bindTexture') - bind).toBe(3);
  expect(glCalls('activeTexture').slice(-1)[0].args).toBe('TEXTURE1');
});
it('bindTexture: одна и та же текстура на двух юнитах — оба раза привязывается', () => {
  const c = createStateCache(gl);
  const bind = tCount('bindTexture');
  c.bindTexture(0, texA);
  c.bindTexture(1, texA);
  expect(tCount('bindTexture') - bind).toBe(2);
});
it('reset: после сброса те же значения снова доходят до gl', () => {
  const c = createStateCache(gl);
  c.useProgram(redProgram); c.bindVertexArray(squareVao); c.bindTexture(2, texA);
  c.reset();
  const p = tCount('useProgram'), v = tCount('bindVertexArray'), t = tCount('bindTexture');
  expect(c.useProgram(redProgram)).toBe(true);
  expect(c.bindVertexArray(squareVao)).toBe(true);
  expect(c.bindTexture(2, texA)).toBe(true);
  expect(tCount('useProgram') - p).toBe(1);
  expect(tCount('bindVertexArray') - v).toBe(1);
  expect(tCount('bindTexture') - t).toBe(1);
});
it('кэш ничего не ломает: два квадрата разных цветов нарисованы', () => {
  const c = createStateCache(gl);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  c.bindVertexArray(squareVao);
  c.useProgram(redProgram);
  gl.uniform2f(gl.getUniformLocation(redProgram, 'uOff'), -0.5, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  c.useProgram(greenProgram);
  gl.uniform2f(gl.getUniformLocation(greenProgram, 'uOff'), 0.5, 0);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  expect(near(pixel(16, 32), [255, 0, 0, 255])).toBe(true);
  expect(near(pixel(48, 32), [0, 255, 0, 255])).toBe(true);
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем кэш', text: 'Вызов `gl.useProgram(p)` с той программой, что уже стоит, ничего не меняет, но браузер всё равно проверяет аргументы и кладёт команду в очередь. Cотни объектов с одним материалом — сотни пустых вызовов. Кэш помнит «что стоит сейчас» в обычной переменной JavaScript и сравнивает за наносекунды. Three.js делает ровно так в `WebGLState` (`currentProgram`, `currentBoundTextures`, `currentTextureSlot`).' },
      { title: 'Два вида «не знаю»', text: 'После создания кэш ничего не знает о настоящем состоянии. Значение `null` — настоящее («нет VAO»), поэтому «не знаю» нужно обозначать **другим** значением: `undefined`. Тогда первый вызов `bindVertexArray(null)` честно дойдёт до `gl`, а повторный — нет.', code: 'let program, vao, activeUnit;   // undefined: не знаю\nconst bound = [];                // bound[unit] — что на юните' },
      { title: 'Текстуры: два уровня', text: 'Привязка текстуры — это два состояния: **какой юнит активен** (`activeTexture`) и **что привязано к каждому юниту** (`bindTexture` действует на активный). Кэшируем оба: `bound[unit]` отвечает «нужно ли вообще вызывать», `activeUnit` — «нужно ли перед этим переключать юнит». Если на юните 0 уже `texA`, вызов `bindTexture(0, texA)` пропускается полностью, даже если активен юнит 1.' },
      { title: 'Порядок записи', text: 'В кэш пишем **после** вызова `gl`: если вызов бросил исключение, кэш не должен считать, что состояние уже изменилось. `reset()` нужен, когда состояние меняли мимо кэша (сторонний код, потеря контекста): Three.js для этого даёт `renderer.resetState()`.' },
    ],
    mistakes: [
      'Одна переменная `texture` на все юниты: смена юнита выглядит «той же текстурой», и привязка пропускается — шейдер видит не ту текстуру.',
      'Начать с `program = null`: первый `useProgram(null)` пропустится, хотя настоящее состояние кэш не знает.',
      'Вызывать `activeTexture` при каждом `bindTexture`: лишний вызов, тест на счёт ловит его.',
      'Записывать в кэш до вызова `gl`: после исключения кэш врёт.',
    ],
  },
  hints: [
    'Нужны переменные: текущая программа, текущий VAO, активный юнит и массив «что на каком юните». Чем обозначить «ещё не знаю»?',
    'Для `useProgram` и `bindVertexArray` хватит одного сравнения: `if (p === program) return false;`.',
    'У `bindTexture` два вопроса: «стоит ли уже эта текстура на этом юните?» и «активен ли этот юнит?».',
  ],
});

export const sortDrawListTask = exercise({
  id: 'webgl-sort-draw-list',
  title: 'sortDrawList: порядок отрисовки',
  level: 'M',
  starter: `// Список объектов сцены: { id, program, texture, z, transparent }.
//   program, texture — числа (номера объектов WebGL); z — расстояние до камеры (больше — дальше).
// Вернуть НОВЫЙ массив (входной не менять) в порядке отрисовки:
//  1. Сначала все непрозрачные, потом прозрачные.
//  2. Непрозрачные: по program, внутри — по texture, внутри — по z от меньшего к большему (ближние первыми:
//     дальние за ними отсечёт тест глубины). Так смен программы и текстуры меньше всего.
//  3. Прозрачные: по z от большего к меньшему (дальние первыми — иначе смешивание даст неверный цвет),
//     program и texture тут не учитываются: порядок важнее экономии смен.
//  4. Равные по всем признакам — по id, чтобы результат был одинаковым при любом порядке на входе.
function sortDrawList(items) {
  return items;
}
`,
  solution: `function sortDrawList(items) {
  const opaque = items.filter((o) => !o.transparent);
  const transparent = items.filter((o) => o.transparent);
  opaque.sort((a, b) => a.program - b.program || a.texture - b.texture || a.z - b.z || a.id - b.id);
  transparent.sort((a, b) => b.z - a.z || a.id - b.id);
  return [...opaque, ...transparent];
}
`,
  tests: `
const o = (id, program, texture, z, transparent = false) => ({ id, program, texture, z, transparent });
const ids = (list) => list.map((x) => x.id);
const tSwitches = (list, key) => list.reduce((n, x, i) => n + (i === 0 || x[key] !== list[i - 1][key] ? 1 : 0), 0);

it('пример из урока: порядок целиком', () => {
  const list = [o(1, 2, 1, 5), o(2, 1, 2, 9), o(3, 2, 1, 3), o(4, 1, 1, 7, true), o(5, 1, 1, 2), o(6, 2, 2, 1, true), o(7, 1, 2, 4)];
  // непрозрачные: программа 1: (текстура 1: id 5), (текстура 2: z 4 → id 7, z 9 → id 2); программа 2: (текстура 1: z 3 → id 3, z 5 → id 1);
  // прозрачные: z 7 (id 4), затем z 1 (id 6)
  expect(ids(sortDrawList(list))).toEqual([5, 7, 2, 3, 1, 4, 6]);
});
it('входной массив не меняется', () => {
  const list = [o(1, 2, 1, 5), o(2, 1, 1, 3), o(3, 1, 1, 1, true)];
  const copy = JSON.stringify(list);
  const result = sortDrawList(list);
  expect(JSON.stringify(list)).toBe(copy);
  expect(result).not.toBe(list);
});
it('непрозрачные раньше прозрачных, какой бы ни была программа', () => {
  const r = sortDrawList([o(1, 1, 1, 1, true), o(2, 9, 9, 99), o(3, 1, 1, 5, true), o(4, 0, 0, 50)]);
  expect(r.map((x) => x.transparent)).toEqual([false, false, true, true]);
});
it('смен программы — столько, сколько разных программ', () => {
  const list = Array.from({ length: 40 }, (_, i) => o(i, (i * 7) % 3, (i * 5) % 2, (i * 13) % 17));
  const r = sortDrawList(list);
  expect(tSwitches(r, 'program')).toBe(3);
});
it('внутри одной программы смен текстуры — по числу текстур', () => {
  const list = Array.from({ length: 30 }, (_, i) => o(i, 1, (i * 7) % 4, i));
  expect(tSwitches(sortDrawList(list), 'texture')).toBe(4);
});
it('при равных программе и текстуре ближние рисуются первыми', () => {
  expect(ids(sortDrawList([o(1, 1, 1, 9), o(2, 1, 1, 2), o(3, 1, 1, 5)]))).toEqual([2, 3, 1]);
});
it('прозрачные: дальние первыми, программа и текстура не важны', () => {
  expect(ids(sortDrawList([o(1, 1, 1, 2, true), o(2, 9, 9, 8, true), o(3, 5, 0, 5, true)]))).toEqual([2, 3, 1]);
});
it('равные по всему — по id, при любом порядке на входе', () => {
  const a = [o(3, 1, 1, 4), o(1, 1, 1, 4), o(2, 1, 1, 4)];
  expect(ids(sortDrawList(a))).toEqual([1, 2, 3]);
  const b = [o(3, 1, 1, 4, true), o(1, 1, 1, 4, true), o(2, 1, 1, 4, true)];
  expect(ids(sortDrawList(b))).toEqual([1, 2, 3]);
});
it('пустой список и один объект', () => {
  expect(sortDrawList([])).toEqual([]);
  expect(ids(sortDrawList([o(1, 1, 1, 1)]))).toEqual([1]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Две корзины', text: 'Непрозрачные и прозрачные нужно рисовать по разным правилам (урок 08), поэтому первым делом разделяем список на две части и сортируем каждую по-своему, а в конце склеиваем: сначала непрозрачные. Так делает `WebGLRenderLists` в Three.js: списки `opaque`, `transmissive`, `transparent`.' },
      { title: 'Непрозрачные: ключ из трёх частей', text: 'Дорогое — смена программы, поэтому она главная в ключе; потом смена текстуры; потом `z` по возрастанию (ближние первыми: фрагменты дальних, попавшие за уже нарисованное, видеокарта отбрасывает до работы шейдера). В `sort` это цепочка `||`: `a.program - b.program || a.texture - b.texture || a.z - b.z || a.id - b.id` — следующее сравнение выполняется, только если предыдущее дало 0.', code: 'opaque.sort((a, b) => a.program - b.program || a.texture - b.texture || a.z - b.z || a.id - b.id);' },
      { title: 'Прозрачные: порядок важнее экономии', text: 'Смешивание не коммутативно (урок 08): дальнее стекло должно лечь в буфер раньше ближнего. Поэтому ключ один — `z` по убыванию: `b.z - a.z`. Менять программу ради порядка приходится: цвет важнее скорости.' },
      { title: 'Не менять вход', text: '`items.filter(...)` уже создаёт новые массивы, а `sort` меняет только их. Если написать `items.sort(...)`, изменится массив вызывающего кода — тест «входной массив не меняется» это ловит.' },
    ],
    mistakes: [
      'Отсортировать `items.sort(...)` на месте: вызывающий код получает свой список переставленным.',
      'Смешать прозрачные и непрозрачные в одном ключе: непрозрачное окажется после стекла, и стена за стеклом пропадёт.',
      'Сортировать прозрачные по программе: порядок смешивания разрушается, цвета неверные.',
      'Забыть `a.id - b.id`: у сортировки при равных ключах нет гарантий порядка в старых движках, и кадры «дрожат».',
    ],
  },
  hints: [
    'Раздели список на две части функцией `filter`, отсортируй каждую отдельно и склей.',
    'Ключ из нескольких частей — цепочка `a.x - b.x || a.y - b.y || …`: следующее сравнение работает, только если предыдущее равно нулю.',
    'Для прозрачных ключ один: `b.z - a.z` (дальние первыми), затем `a.id - b.id`.',
  ],
});

const DEMO_DYNAMIC = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    const buf = createDynamicBuffer(gl, 1000);          // 1000 чисел = 4000 байт
    const sent = [];
    sent.push(buf.flush());
    console.log('flush без изменений: ' + sent[0] + ' байт (ждём 0)');
    buf.set(10, [1, 2, 3]);
    buf.set(500, [4, 5]);
    sent.push(buf.flush());
    console.log('после двух set (10…12 и 500…501): flush отправил ' + sent[1] + ' байт (ждём диапазон 10…501: 492 числа = 1968 байт)');
    buf.set(0, [7]);
    sent.push(buf.flush());
    console.log('после set(0, [7]): flush отправил ' + sent[2] + ' байт (ждём 4)');
    sent.push(buf.flush());
    console.log('повторный flush: ' + sent[3] + ' байт (ждём 0)');
    showResult(sent.join() === '0,1968,4,0', 'flush шлёт только изменённый участок');
  } catch (e) { showResult(false, 'ошибка: ' + e.message); }
}`;

export const dynamicBufferTask = exercise({
  id: 'webgl-dynamic-buffer',
  title: '🔧 createDynamicBuffer: слать только изменённый кусок',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_DYNAMIC,
  starter: `const gl = canvas.getContext('webgl2');

// Буфер с копией данных на JS и «грязным диапазоном» — как updateRanges у BufferAttribute в Three.js.
// createDynamicBuffer(gl, floatCount) возвращает { buffer, data, set(index, values), flush() }:
//   • buffer — WebGLBuffer: создан здесь, размер floatCount * 4 байт выделен ОДНИМ вызовом gl.bufferData(..., DYNAMIC_DRAW)
//     (число байт, а не массив: память выделяется без загрузки данных);
//   • data — Float32Array на floatCount чисел: копия данных на стороне JS;
//   • set(index, values) — записать числа values (массив) в data начиная с индекса index; запомнить границы изменённого
//     участка (минимальный и максимальный индекс за всё время с прошлого flush). Индекс или конец за пределами data —
//     RangeError, и data не меняется;
//   • flush() — если ничего не менялось, НЕ вызывать gl вообще и вернуть 0. Иначе привязать буфер и ОДНИМ вызовом
//     gl.bufferSubData отправить участок от минимального до максимального изменённого индекса (data.subarray(от, до)),
//     сбросить границы и вернуть число отправленных байт.
function createDynamicBuffer(gl, floatCount) {
  // TODO
}
`,
  solution: `const gl = canvas.getContext('webgl2');

function createDynamicBuffer(gl, floatCount) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, floatCount * 4, gl.DYNAMIC_DRAW);
  const data = new Float32Array(floatCount);
  let from = Infinity, to = -Infinity;                 // грязный диапазон [from, to); пустой, если from > to
  return {
    buffer,
    data,
    set(index, values) {
      if (!Number.isInteger(index) || index < 0 || index + values.length > floatCount) {
        throw new RangeError('выход за пределы буфера: ' + index + '…' + (index + values.length));
      }
      if (values.length === 0) return;
      data.set(values, index);
      from = Math.min(from, index);
      to = Math.max(to, index + values.length);
    },
    flush() {
      if (from >= to) return 0;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      const part = data.subarray(from, to);
      gl.bufferSubData(gl.ARRAY_BUFFER, from * 4, part);
      from = Infinity;
      to = -Infinity;
      return part.byteLength;
    },
  };
}
`,
  tests: `
const tCount = (name) => glCalls(name).length;
const tOffset = () => Number(glCalls('bufferSubData').slice(-1)[0].args.split(', ')[1]);   // args — строка «ARRAY_BUFFER, 40, Float32Array(3) […]»
const tRead = (buf, n) => { const out = new Float32Array(n); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.getBufferSubData(gl.ARRAY_BUFFER, 0, out); return Array.from(out); };
it('создание: один bufferData на размер в байтах, ни одного bufferSubData', () => {
  const before = tCount('bufferData'), sub = tCount('bufferSubData');
  const b = createDynamicBuffer(gl, 100);
  expect(tCount('bufferData') - before).toBe(1);
  expect(tCount('bufferSubData') - sub).toBe(0);
  gl.bindBuffer(gl.ARRAY_BUFFER, b.buffer);
  expect(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE)).toBe(400);
  expect(b.data).toBeInstanceOf(Float32Array);
  expect(b.data.length).toBe(100);
});
it('flush без изменений: 0 байт и ни одного вызова gl', () => {
  const b = createDynamicBuffer(gl, 100);
  const before = glCalls().length;
  expect(b.flush()).toBe(0);
  expect(glCalls().length).toBe(before);
});
it('один set: одна отправка со смещением в байтах', () => {
  const b = createDynamicBuffer(gl, 100);
  const sub = tCount('bufferSubData');
  b.set(10, [1, 2, 3]);
  expect(b.flush()).toBe(12);
  expect(tCount('bufferSubData') - sub).toBe(1);
  expect(tOffset()).toBe(40);
  expect(tRead(b.buffer, 14).slice(9)).toEqual([0, 1, 2, 3, 0]);
});
it('два set далеко друг от друга — один вызов на весь диапазон между ними', () => {
  const b = createDynamicBuffer(gl, 1000);
  const sub = tCount('bufferSubData');
  b.set(10, [1, 2, 3]);
  b.set(500, [4, 5]);
  expect(b.flush()).toBe((502 - 10) * 4);
  expect(tCount('bufferSubData') - sub).toBe(1);
  const r = tRead(b.buffer, 1000);
  expect(r.slice(10, 13)).toEqual([1, 2, 3]);
  expect(r.slice(500, 502)).toEqual([4, 5]);
});
it('границы считаются независимо от порядка set', () => {
  const b = createDynamicBuffer(gl, 100);
  b.set(50, [1]);
  b.set(20, [2, 3]);
  expect(b.flush()).toBe((51 - 20) * 4);
  expect(tOffset()).toBe(80);
});
it('после flush диапазон сброшен: повторный flush пуст, новый set шлёт только новое', () => {
  const b = createDynamicBuffer(gl, 100);
  b.set(10, [1, 2, 3]);
  b.flush();
  const before = glCalls().length;
  expect(b.flush()).toBe(0);
  expect(glCalls().length).toBe(before);
  b.set(0, [9]);
  expect(b.flush()).toBe(4);
  expect(tRead(b.buffer, 14).slice(0, 14)).toEqual([9, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 0]);
});
it('за пределами — RangeError, данные и диапазон не тронуты', () => {
  const b = createDynamicBuffer(gl, 10);
  expect(() => b.set(9, [1, 2])).toThrow(RangeError);
  expect(() => b.set(-1, [1])).toThrow(RangeError);
  expect(Array.from(b.data)).toEqual(new Array(10).fill(0));
  expect(b.flush()).toBe(0);
});
it('bufferData при flush не вызывается (память не выделяется заново)', () => {
  const b = createDynamicBuffer(gl, 100);
  const before = tCount('bufferData');
  b.set(1, [1]); b.flush(); b.set(2, [1]); b.flush();
  expect(tCount('bufferData')).toBe(before);
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Стоимость загрузки в буфер растёт с **числом байт** (замер в Chrome с ожиданием видеокарты: 256 КБ ≈ 6 мкс, 4 МБ ≈ 110 мкс), и не важно, `bufferSubData` это или `bufferData`. Поэтому главная экономия — не слать то, что не менялось. Если из 1000 чисел изменились три, отправлять нужно три, а не 1000.' },
      { title: 'Копия данных и граница', text: 'Храним копию данных на JS (`Float32Array`) и два числа — первый и последний тронутый индекс (`from`, `to`). `set` пишет в копию и расширяет границы: `from = min(from, index)`, `to = max(to, index + values.length)`. Пустой диапазон — `from >= to` (начальные значения `Infinity` и `-Infinity`).' },
      { title: 'Один вызов на весь диапазон', text: 'Два участка далеко друг от друга можно слать двумя вызовами, а можно одним на весь промежуток. Мы выбираем один: лишний вызов дороже, чем лишние несколько килобайт. Так делает и Three.js: `WebGLAttributes.updateBuffer` собирает `updateRanges` и склеивает близкие. Смещение в `bufferSubData` — в **байтах** (`from * 4`), а не в числах.', code: 'gl.bufferSubData(gl.ARRAY_BUFFER, from * 4, data.subarray(from, to));' },
      { title: 'Выделение один раз', text: '`gl.bufferData(target, число, usage)` с числом (а не массивом) выделяет память без загрузки данных. Делаем один раз при создании; `flush` вызывает только `bufferSubData` — память не выделяется заново.' },
    ],
    mistakes: [
      'Смещение в числах, а не в байтах: `bufferSubData(…, from, …)` запишет данные в четыре раза раньше нужного места.',
      'Слать `data` целиком: тест «один set шлёт 12 байт» это ловит.',
      'Не сбросить границы после `flush`: повторный flush снова отправит тот же диапазон.',
      '`flush` без проверки на пустой диапазон: лишний вызов `bufferSubData` с нулевой длиной.',
    ],
  },
  hints: [
    'Храни копию на JS и две границы изменённого участка; пустой участок — когда нижняя граница не меньше верхней.',
    '`data.subarray(from, to)` — это вид на часть массива без копирования; его размер в байтах — `byteLength`.',
    'Смещение у `bufferSubData` — в байтах: индекс числа умножь на 4.',
  ],
});

const DEMO_CONTEXT_LOSS = `
{ // ── демо для превью (тесты его не видят) ──${FRAME}
  // Каждые 2 секунды: на 0,3 с теряем контекст (WEBGL_lose_context), на 0,6 с просим вернуть.
  // Полоска внизу бежит, пока контекст жив; рамка зелёная — контекст уже возвращался. Потерянный контекст не рисует
  // ничего: на экране застывает последний кадр (у браузера — пустой холст).
  const loseExt = gl.getExtension('WEBGL_lose_context');
  let phase = 'работает', restored = false;
  function cycle(time) {
    const t = time % 2000;
    if (phase === 'работает' && t >= 300 && t < 600) {
      phase = 'потерян';
      console.log('теряем контекст (loseContext)');
      loseExt.loseContext();
    } else if (phase === 'потерян' && t >= 600) {
      phase = 'возврат';
      console.log('просим вернуть (restoreContext): ' + (gl.isContextLost() ? 'ждём событие webglcontextrestored' : ''));
      try { loseExt.restoreContext(); } catch (e) { console.log('restoreContext: ' + e.message); }
    } else if (phase === 'возврат' && t < 300) {
      restored = restored || !gl.isContextLost();
      console.log(gl.isContextLost() ? '✗ контекст так и не вернулся: preventDefault в webglcontextlost не вызван' : '✓ контекст вернулся');
      phase = gl.isContextLost() ? 'потерян навсегда' : 'работает';
    }
    if (phase !== 'потерян навсегда') requestAnimationFrame(cycle);
  }
  requestAnimationFrame(cycle);
  // Полоску и рамку рисуем сразу после кадра сцены: оборачиваем frame (его зовут по имени в requestAnimationFrame).
  const sceneFrame = frame;
  frame = (time) => {
    sceneFrame(time);
    if (gl.isContextLost()) return;
    const w = gl.drawingBufferWidth;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.floor((time / 1000) * w) % w, 6, 8, 3);
    gl.clearColor(1, 1, 1, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.SCISSOR_TEST);
    if (restored) showFrame(true);
  };
}`

export const contextGuardTask = exercise({
  id: 'webgl-context-guard',
  title: 'Контекст потерян — рисунок не вернулся',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_CONTEXT_LOSS,
  starter: `const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
let program, rafId = 0, framesDrawn = 0;

// Всё, что создаёт контекст (программа, буфер, VAO), — в init(): после восстановления его нужно вызвать снова.
function init() {
  program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }\`, \`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(1.0, 0.0, 0.0, 1.0); }\`);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.6, -0.6, 0.6, -0.6, 0, 0.6]), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
}

function frame() {
  framesDrawn++;
  gl.clearColor(0, 0, 0.3, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  rafId = requestAnimationFrame(frame);
}

init();
rafId = requestAnimationFrame(frame);

// Контекст может пропасть (сбой драйвера, сброс видеокарты, слишком много контекстов на странице), а потом вернуться.
// Сейчас после возврата холст остаётся пустым. TODO: обработать события холста 'webglcontextlost' и 'webglcontextrestored':
//   • при потере — разрешить восстановление и остановить цикл кадров;
//   • при возврате — создать ресурсы заново и запустить цикл.
`,
  solution: `const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
let program, rafId = 0, framesDrawn = 0;

function init() {
  program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }\`, \`#version 300 es
precision highp float;
out vec4 color;
void main() { color = vec4(1.0, 0.0, 0.0, 1.0); }\`);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-0.6, -0.6, 0.6, -0.6, 0, 0.6]), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(0);
}

function frame() {
  framesDrawn++;
  gl.clearColor(0, 0, 0.3, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  rafId = requestAnimationFrame(frame);
}

init();
rafId = requestAnimationFrame(frame);

canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();               // без этого браузер контекст не вернёт
  cancelAnimationFrame(rafId);
});
canvas.addEventListener('webglcontextrestored', () => {
  init();                               // старые объекты мертвы: программа, буфер, VAO — заново
  rafId = requestAnimationFrame(frame);
});
`,
  tests: `${NEAR}
const tWait = (ms) => new Promise((r) => setTimeout(r, ms));
const ext = gl.getExtension('WEBGL_lose_context');
it('до потери: красный треугольник по центру', async () => {
  await frames(2);
  expect(near(pixel(32, 32), [255, 0, 0, 255])).toBe(true);
});
it('контекст потерян: цикл кадров остановлен (новых вызовов gl нет)', async () => {
  ext.loseContext();
  await tWait(60);
  expect(gl.isContextLost()).toBe(true);
  const before = glCalls().length;
  await frames(3);
  expect(glCalls().length).toBe(before);
});
it('браузер вернул контекст: разрешение на восстановление (preventDefault) дано', async () => {
  ext.restoreContext();
  await tWait(150);
  expect(gl.isContextLost()).toBe(false);
});
it('после возврата ресурсы пересозданы и треугольник снова на экране', async () => {
  const frameBefore = framesDrawn;
  await frames(3);
  expect(framesDrawn).toBeGreaterThan(frameBefore);
  expect(near(pixel(32, 32), [255, 0, 0, 255])).toBe(true);
  expect(near(pixel(2, 2), [0, 0, 77, 255])).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что случилось', text: 'Видеокарта и браузер — отдельный процесс; он может упасть, драйвер — сброситься, а страница, открывшая слишком много контекстов (лимит порядка 16), лишится самого старого. Тогда браузер «теряет» контекст: все объекты WebGL (буферы, текстуры, программы) умирают, вызовы `gl.*` становятся пустыми, `getError` один раз вернёт `CONTEXT_LOST_WEBGL` (0x9242), а `getParameter` — `null`. Холст остаётся пустым.' },
      { title: 'Разрешить восстановление', text: 'Событие `webglcontextlost` по умолчанию означает «контекст потерян навсегда». Вызов `event.preventDefault()` говорит браузеру «я готов к возвращению». Без него `webglcontextrestored` не придёт никогда. В обработчике ещё стоит остановить цикл: рисовать пока нечем.', code: "canvas.addEventListener('webglcontextlost', (event) => {\n  event.preventDefault();\n  cancelAnimationFrame(rafId);\n});" },
      { title: 'Создать всё заново', text: 'Событие `webglcontextrestored` приходит, когда контекст снова жив — но **пустой**: состояние сброшено к умолчаниям, а все старые объекты мертвы (`gl.isBuffer(старый)` → false). Поэтому код, создающий ресурсы, держат в одной функции `init()` и вызывают её снова, а потом запускают цикл кадров.', code: "canvas.addEventListener('webglcontextrestored', () => {\n  init();\n  rafId = requestAnimationFrame(frame);\n});" },
    ],
    mistakes: [
      'Забыть `preventDefault()`: события `restored` не будет, холст пустой навсегда.',
      'Не остановить цикл при потере: каждый кадр вызывает мёртвый контекст (тихо, но впустую; в консоль валятся сообщения).',
      'Создать ресурсы в верхнем уровне скрипта, а не в функции: нечем «создать заново».',
      'Повесить обработчики на `gl`, а не на `canvas`: события приходят на холст.',
    ],
  },
  hints: [
    'События приходят на холст: `canvas.addEventListener(\'webglcontextlost\', …)`. Что нужно сказать браузеру в первом из них?',
    '`event.preventDefault()` в обработчике потери — условие того, что браузер вообще пришлёт `webglcontextrestored`.',
    'После возврата все старые объекты мертвы: ресурсы создаёт `init()`, цикл запускается снова.',
  ],
});

// ───────────────────────── квизы ─────────────────────────

export const syncCostQuiz = quiz({
  id: 'webgl-sync-cost-quiz',
  level: 'M',
  question: 'В кадре 500 объектов, после каждого `drawArrays` стоит `gl.getError()`. Замер автора в Chrome: `getError` ≈ 36 мкс, `drawArrays` ≈ 0.02 мкс. Что вы скажете об этой проверке?',
  options: [
    { text: 'Только проверки — около 18 мс за кадр: больше бюджета в 16.7 мс; оставить `getError` в режиме отладки, в рабочем — не звать', correct: true, explain: '500 × 36 мкс = 18 000 мкс = 18 мс — кадр на 60 к/с не уложится даже без рисования. Очередь ошибок хранит все ошибки, поэтому один вызов за кадр (в отладке) находит всё; точный вызов-виновник ищут обёрткой вокруг `gl` только в отладке.' },
    { text: 'Около 0.018 мс: незаметно', explain: 'Это 500 × 0.036 мкс — перепутаны единицы. 36 мкс — это 0.036 **мс** на вызов, умножаем на 500 и получаем 18 мс.' },
    { text: 'Около 1.8 мс: терпимо', explain: 'Это 50 вызовов, а не 500. Проверьте умножение: 500 × 36 мкс = 18 000 мкс.' },
    { text: 'Проверка бесплатна: `getError` просто читает флаг', explain: 'В Chrome ответ знает процесс видеокарты, JavaScript ждёт его — «синхронный вопрос». Поэтому он в тысячи раз дороже обычного вызова, который лишь кладёт команду в очередь.' },
  ],
});

export const sortOrderQuiz = quiz({
  id: 'webgl-sort-order-quiz',
  level: 'M',
  question: 'Какой порядок отрисовки правильный для сцены из непрозрачных предметов двух материалов и двух полупрозрачных стёкол?',
  options: [
    { text: 'Непрозрачные по материалу (внутри — ближние первыми), затем стёкла от дальнего к ближнему', correct: true, explain: 'Материал — самая дорогая смена (программа и текстуры), её группируют. Ближние непрозрачные первыми — чтобы тест глубины отсёк дальние до шейдера. Стёкла — после и по убыванию расстояния: смешивание не коммутативно (урок 08).' },
    { text: 'Всё по материалу, стёкла вперемешку с непрозрачными', explain: 'Стекло, нарисованное раньше стены за ним, запишет глубину и отсечёт стену (стена «исчезнет»): прозрачные — после непрозрачных.' },
    { text: 'Стёкла первыми: они дальше всего от камеры', explain: 'Расстояние здесь ни при чём: стеклу нужно смешаться с тем, что за ним, а оно ещё не нарисовано.' },
    { text: 'Строго от дальнего к ближнему для всех — «алгоритм художника»', explain: 'Для непрозрачных это худший порядок: дальние рисуются, потом перекрываются ближними — впустую, и материалы чередуются. От дальнего к ближнему — только для прозрачных.' },
  ],
});

export const bufferUpdateQuiz = quiz({
  id: 'webgl-buffer-update-quiz',
  level: 'M',
  question: 'Система из 100 000 частиц по 16 байт (1.6 МБ) обновляется на JS каждый кадр целиком. Что быстрее: `bufferSubData` или `bufferData` (заново выделить)? И что делать, чтобы стало быстрее по-настоящему?',
  options: [
    { text: 'В Chrome на замере — одинаково (4 МБ ≈ 110 мкс любым способом): время растёт с числом байт; экономить — слать только изменившееся или считать движение в шейдере по времени', correct: true, explain: 'Замер автора (с ожиданием видеокарты после каждой загрузки): 4 КБ ≈ 0.3–1 мкс, 256 КБ ≈ 6 мкс, 4 МБ ≈ 110 мкс; `bufferSubData` и `bufferData` заново — в пределах шума. Цена — копирование байт: 1.6 МБ ≈ 45 мкс = 0.045 мс из 16.7. Если частицы двигаются по формуле, положение можно считать в вершинном шейдере из времени и вообще не загружать; а настоящее узкое место обычно — JavaScript, который эти 1.6 МБ считает.' },
    { text: '`bufferSubData` всегда быстрее: он не выделяет память', explain: 'Так принято считать из-за драйверов, где `bufferData` заставляет ждать видеокарту, пока она дочитает старые данные. Но в Chrome на замере разницы нет: он сам сглаживает. Правило — мерить на своих целевых устройствах.' },
    { text: '`bufferData` быстрее: старый буфер можно выбросить', explain: 'Выбросить можно, но выделение новой памяти тоже стоит; на замере — то же время. Выигрыш был бы только на драйверах, где видеокарта ещё читает старые данные.' },
    { text: 'Сколько ни делай — 1.6 МБ в кадр не выдержит ни один способ', explain: 'Выдерживает: ≈ 0.05 мс из 16.7. Узким местом обычно становится JavaScript, который эти 1.6 МБ считает.' },
  ],
});
