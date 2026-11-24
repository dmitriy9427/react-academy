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

/**
 * Вершинный шейдер на весь экран без буферов (урок 02) + координаты текстуры:
 * треугольник накрывает экран, а vUv на экране идёт от (0, 0) в левом НИЖНЕМ углу до (1, 1) в правом верхнем.
 */
const VS_UV = `
const vsSource = \`#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);   // (0,0) (2,0) (0,2)
  vUv = p;                                                   // координаты текстуры: на экране — от 0 до 1
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);               // (-1,-1) (3,-1) (-1,3)
}\`;
`;

/** Показать результат демо: зелёная или красная заливка + строка в консоли. */
const SIGNAL = `
  function showResult(ok, text) {
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(ok ? 0.2 : 0.7, ok ? 0.7 : 0.25, ok ? 0.35 : 0.2, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    console.log((ok ? '✓ ' : '✗ ') + text);
  }`;

/** Четыре пикселя RGBA: строка 0 — красный, зелёный; строка 1 — синий, жёлтый. */
const RGBA_2X2 = `new Uint8Array([
  255, 0, 0, 255,      0, 255, 0, 255,       // строка 0: красный, зелёный
  0, 0, 255, 255,      255, 255, 0, 255,     // строка 1: синий, жёлтый
])`;

/** Девять пикселей RGB (по 3 байта, без альфы) — 27 байт. */
const RGB_3X3 = `new Uint8Array([
  255, 0, 0,     0, 255, 0,     0, 0, 255,        // строка 0: красный, зелёный, синий
  255, 255, 0,   0, 255, 255,   255, 0, 255,      // строка 1: жёлтый, голубой, лиловый
  255, 255, 255, 128, 128, 128, 64, 64, 64,       // строка 2: белый, серый, тёмно-серый
])`;

/** Проверка девяти клеток 3×3 на холсте 64×64 (центры клеток; y снизу, строка 0 данных — внизу). */
const CELLS_3X3 = `
const CELLS = [
  [10, 10, [255, 0, 0]],     [32, 10, [0, 255, 0]],     [54, 10, [0, 0, 255]],
  [10, 32, [255, 255, 0]],   [32, 32, [0, 255, 255]],   [54, 32, [255, 0, 255]],
  [10, 54, [255, 255, 255]], [32, 54, [128, 128, 128]], [54, 54, [64, 64, 64]],
];
const cellsNow = () => CELLS.map(([x, y]) => pixel(x, y).slice(0, 3));
const cellsWant = CELLS.map(([, , rgb]) => rgb);
`;

// ───────────────────────── песочницы ─────────────────────────

export const firstTexturePlay = playground({
  id: 'webgl-first-texture-play',
  title: 'Первая текстура: 2×2 пикселя из 16 байт, растянутые на экран',
  env: 'webgl',
  size: [320, 200],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${VS_UV}
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;      // «сэмплер»: читает текстуру из текстурного юнита, номер юнита — в uniform
in vec2 vUv;
out vec4 color;
void main() { color = texture(uTex, vUv); }   // «возьми цвет текстуры в точке vUv»
\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
gl.uniform1i(gl.getUniformLocation(program, 'uTex'), 0);   // сэмплер читает ЮНИТ 0 (не текстуру, а юнит!)

// 1. Данные: 4 пикселя RGBA = 16 байт. Первый пиксель — левый НИЖНИЙ угол (строка 0 — внизу).
const data = ${RGBA_2X2};

// 2. Создать → выбрать юнит → привязать к юниту → загрузить байты
const texture = gl.createTexture();
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);

// 3. Параметры — ТОЖЕ в текстуре (а не в юните). Пока без них текстура была бы «неполной» и давала чёрный цвет.
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

const half = canvas.width / 2;
function frame() {
  gl.clearColor(0.25, 0.25, 0.28, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  // Левая половина: увеличение «ближайший тексель» — резкие квадраты.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.viewport(0, 0, half, canvas.height);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // Правая половина: тот же texture, но MAG_FILTER = LINEAR — плавные переходы между центрами текселей.
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.viewport(half, 0, half, canvas.height);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
console.log('Слева NEAREST, справа LINEAR: данные одни и те же, различается только параметр текстуры.');
`,
});

export const wrapPlay = playground({
  id: 'webgl-wrap-play',
  title: 'Что делает текстура за пределами 0…1: REPEAT, MIRRORED_REPEAT, CLAMP_TO_EDGE',
  env: 'webgl',
  size: [324, 160],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${VS_UV}
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uScale;
in vec2 vUv;
out vec4 color;
void main() { color = texture(uTex, vUv * uScale); }   // uScale = 3: координаты идут от 0 до 3, а текстура «кончается» на 1
\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
gl.uniform1i(gl.getUniformLocation(program, 'uTex'), 0);
gl.uniform1f(gl.getUniformLocation(program, 'uScale'), 3);

const texture = gl.createTexture();
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, ${RGBA_2X2});
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

const MODES = [['REPEAT', gl.REPEAT], ['MIRRORED_REPEAT', gl.MIRRORED_REPEAT], ['CLAMP_TO_EDGE', gl.CLAMP_TO_EDGE]];
const cell = canvas.width / MODES.length;
function frame() {
  gl.clearColor(0.25, 0.25, 0.28, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);            // viewport на clear не влияет — серый фон останется в щелях между клетками
  MODES.forEach(([name, mode], i) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, mode);   // по горизонтали (координата s = u)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, mode);   // по вертикали (координата t = v)
    gl.viewport(i * cell + 2, 2, cell - 4, canvas.height - 4);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
console.log('слева направо:', MODES.map((m) => m[0]).join(' · '));
`,
});

export const mipPlay = playground({
  id: 'webgl-mip-play',
  title: 'Мерцание при уменьшении: NEAREST, LINEAR, mipmaps и «неполная» текстура',
  env: 'webgl',
  size: [320, 160],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${VS_UV}
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uScale;
in vec2 vUv;
out vec4 color;
void main() { color = texture(uTex, vUv * uScale); }
\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
gl.uniform1i(gl.getUniformLocation(program, 'uTex'), 0);
const uScale = gl.getUniformLocation(program, 'uScale');

// Шахматка 64×64, каждый тексель чередуется чёрный/белый — самая жестокая картинка для уменьшения.
const N = 64;
const pixels = new Uint8Array(N * N * 4);
for (let y = 0; y < N; y++) {
  for (let x = 0; x < N; x++) {
    const v = (x + y) % 2 ? 255 : 0;
    pixels.set([v, v, v, 255], (y * N + x) * 4);
  }
}
function makeTexture(withMipmaps) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  if (withMipmaps) gl.generateMipmap(gl.TEXTURE_2D);   // 64 → 32 → 16 → 8 → 4 → 2 → 1: 7 уровней
  return t;
}
const withMips = makeTexture(true);
const withoutMips = makeTexture(false);     // параметры не трогаем: MIN_FILTER по умолчанию требует mip-уровней

const cell = canvas.width / 4;
function drawCell(i, texture, minFilter) {
  gl.bindTexture(gl.TEXTURE_2D, texture);
  if (minFilter) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, minFilter);
  gl.viewport(i * cell + 2, 2, cell - 4, canvas.height - 4);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
function frame(t) {
  // Масштаб качается от 1 до 6: на 80 пикселей клетки приходится от 64 до 384 текселей — сильное уменьшение.
  gl.uniform1f(uScale, 1 + 2.5 * (1 + Math.sin(t / 1000)));
  gl.clearColor(0.25, 0.25, 0.28, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  drawCell(0, withMips, gl.NEAREST);                  // 1. один тексель на пиксель — мерцает, муар
  drawCell(1, withMips, gl.LINEAR);                   // 2. 4 соседа — лучше, но при сильном уменьшении тоже мерцает
  drawCell(2, withMips, gl.LINEAR_MIPMAP_LINEAR);     // 3. уровень по размеру на экране — спокойный серый
  drawCell(3, withoutMips, null);                     // 4. по умолчанию + нет mip-уровней → «неполная» → чёрный
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
console.log('слева направо: NEAREST · LINEAR · LINEAR_MIPMAP_LINEAR · по умолчанию без generateMipmap (чёрная)');
`,
});

export const imagePlay = playground({
  id: 'webgl-image-play',
  title: 'Картинка из ImageBitmap: почему она вверх ногами и как её перевернуть',
  env: 'webgl',
  size: [330, 160],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${VS_UV}
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;
in vec2 vUv;
out vec4 color;
void main() { color = texture(uTex, vUv); }
\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
gl.uniform1i(gl.getUniformLocation(program, 'uTex'), 0);

// «Картинка», нарисованная кодом (в проекте её берут из файла:
//   fetch(url).then((r) => r.blob()).then(createImageBitmap)  — в песочнице нет сети).
// Оранжевая полоса СВЕРХУ и буква F, которая читается только в правильную сторону.
const art = new OffscreenCanvas(64, 64);
const g = art.getContext('2d');
g.fillStyle = '#2a3f6d';
g.fillRect(0, 0, 64, 64);
g.fillStyle = '#ff9933';
g.fillRect(6, 6, 52, 12);
g.fillStyle = '#ffffff';
g.font = 'bold 34px sans-serif';
g.fillText('F', 22, 56);

function upload(bitmap, flipFlag) {
  const t = gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipFlag);
  // Шесть аргументов: размер берётся из самой картинки, border и ширина с высотой не нужны.
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
}

// createImageBitmap — асинхронный: декодирование идёт «в стороне», результат приходит через Promise.
Promise.all([
  createImageBitmap(art),
  createImageBitmap(art, { imageOrientation: 'flipY' }),     // переворот ПРИ СОЗДАНИИ bitmap
]).then(([plain, flipped]) => {
  const textures = [
    upload(plain, false),     // 1. как есть: первая строка картинки (верх) уходит в v = 0 — то есть вниз экрана
    upload(plain, true),      // 2. флаг UNPACK_FLIP_Y_WEBGL: для ImageBitmap он ИГНОРИРУЕТСЯ (так в спецификации)
    upload(flipped, false),   // 3. imageOrientation: 'flipY' при создании — вот что работает
  ];
  const cell = canvas.width / 3;
  function frame() {
    gl.clearColor(0.25, 0.25, 0.28, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    textures.forEach((t, i) => {
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.viewport(i * cell + 3, 3, cell - 6, canvas.height - 6);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  console.log('1) без флага — вверх ногами · 2) флаг pixelStorei — всё равно вверх ногами · 3) imageOrientation — верно');
});
`,
});

export const textureErrorsPlay = playground({
  id: 'webgl-texture-errors-play',
  title: 'Десять способов испортить текстуру (и два, где ошибки не будет)',
  env: 'webgl',
  size: [160, 100],
  errors: true,
  code: `
const gl = canvas.getContext('webgl2');
const NAMES = { 0x500: 'INVALID_ENUM', 0x501: 'INVALID_VALUE', 0x502: 'INVALID_OPERATION' };

function attempt(title, fn) {
  gl.getError();                                           // сбросить старую ошибку
  fn();
  const e = gl.getError();
  console.log((e ? '✗ ' + (NAMES[e] || e) : '✓ без ошибки') + '  ←  ' + title);
}
const rgba = (w, h, type, data) => () =>
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, type || gl.UNSIGNED_BYTE, data);

attempt('1. texImage2D, пока ничего не привязано к TEXTURE_2D', rgba(2, 2, null, new Uint8Array(16)));

const texture = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, texture);
attempt('2. 2×2 RGBA нужны 16 байт, дали 15', rgba(2, 2, null, new Uint8Array(15)));
attempt('3. RGB 3×3 из 27 байт при UNPACK_ALIGNMENT = 4 (строка 9 байт округляется до 12)', () =>
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 3, 3, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(27)));
attempt('4. внутренний формат RGBA8 с типом FLOAT', rgba(2, 2, gl.FLOAT, new Float32Array(16)));
attempt('5. border = 1 (в WebGL должен быть 0)', () =>
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 2, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(16)));
attempt('6. activeTexture(5) вместо gl.TEXTURE5', () => gl.activeTexture(5));

const fixed = gl.createTexture();
gl.bindTexture(gl.TEXTURE_2D, fixed);
gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 4, 4);
attempt('7. texStorage2D второй раз для той же текстуры', () => gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 4, 4));
attempt('8. texImage2D для текстуры из texStorage2D (размер менять нельзя)', rgba(4, 4, null, new Uint8Array(64)));
attempt('9. texSubImage2D за границей: x = 3, ширина 2 в текстуре шириной 4', () =>
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 3, 3, 2, 2, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(16)));
gl.bindTexture(gl.TEXTURE_2D, null);
attempt('10. generateMipmap, пока ничего не привязано', () => gl.generateMipmap(gl.TEXTURE_2D));

// А вот два случая БЕЗ ошибки — потому они и опасны:
gl.bindTexture(gl.TEXTURE_2D, texture);
attempt('✓ массив ДЛИННЕЕ нужного (20 байт вместо 16): лишнее молча игнорируется', rgba(2, 2, null, new Uint8Array(20)));
attempt('✓ размер не степень двойки (5×3): в WebGL 2 это нормально', rgba(5, 3, null, new Uint8Array(60)));
`,
});

export const subImagePlay = playground({
  id: 'webgl-subimage-play',
  title: '⚒ Живая текстура: texStorage2D один раз, texSubImage2D каждый кадр',
  env: 'webgl',
  size: [320, 120],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${VS_UV}
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;      // текстура 64×1: «история» из 64 чисел, по одному на столбик
uniform float uHead;         // где сейчас пишем (0..1)
in vec2 vUv;
out vec4 color;
void main() {
  float v = texture(uTex, vec2(vUv.x, 0.5)).r;          // высота столбика
  vec3 bar = vUv.y < v ? vec3(1.0, 0.6, 0.2) : vec3(0.12, 0.13, 0.2);
  float head = step(abs(vUv.x - uHead), 0.5 / 64.0);    // белая полоска — столбик, который обновили в этом кадре
  color = vec4(mix(bar, vec3(1.0), head * 0.5), 1.0);
}\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
gl.uniform1i(gl.getUniformLocation(program, 'uTex'), 0);
const uHead = gl.getUniformLocation(program, 'uHead');

const W = 64;
const texture = gl.createTexture();
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);                       // один байт на пиксель — строки не кратны 4
gl.texStorage2D(gl.TEXTURE_2D, 1, gl.R8, W, 1);               // память выделена НАВСЕГДА (размер и формат уже не поменять), внутри нули
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

const cell = new Uint8Array(1);
let n = 0;
function frame(t) {
  const i = n % W;                                            // кольцо: новое значение затирает самое старое
  cell[0] = 128 + 110 * Math.sin(t / 250) * Math.sin(t / 1700);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, i, 0, 1, 1, gl.RED, gl.UNSIGNED_BYTE, cell);   // обновили ОДИН пиксель: 1 байт, не вся картинка
  gl.uniform1f(uHead, (i + 0.5) / W);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  n++;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

// ───────────────────────── демо для превью задач-функций ─────────────────────────

const DEMO_CREATE = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    const t = createTexture2D(gl, {
      width: 3, height: 3, channels: 3, filter: 'nearest',
      data: ${RGB_3X3},
    });
    if (!(t instanceof WebGLTexture)) throw new Error('функция вернула ' + t + ' вместо WebGLTexture');
    showTexture(t);
    console.log('✓ RGB 3×3 из 27 байт: девять клеток (строка 0 — внизу). Ошибок WebGL: ' + gl.getError());
  } catch (e) { console.log('ошибка:', e.message); }
}`;

const DEMO_ATLAS = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    const r = atlasRect(3, 2, 2, 64, 64);
    console.log('кадр 3 атласа 2×2 (64×64 пикселя), отступ полтекселя: [u0, v0, u1, v1] = [' + r.map((v) => +v.toFixed(7)).join(', ') + ']');
    const want = [0.5078125, 0.0078125, 0.9921875, 0.4921875];
    showResult(want.every((v, i) => Math.abs(v - r[i]) < 1e-6), 'правый нижний кадр: ждём [' + want.join(', ') + ']');
  } catch (e) { console.log('ошибка:', e.message); }
}`;

// ───────────────────────── задачи ─────────────────────────

const PROGRAM_TEX = `
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;
in vec2 vUv;
out vec4 color;
void main() { color = texture(uTex, vUv); }\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
gl.uniform1i(gl.getUniformLocation(program, 'uTex'), 0);   // сэмплер uTex читает текстурный юнит 0
`;

export const checkerTexture = exercise({
  id: 'webgl-checker-texture',
  title: 'Шахматка 2×2 из шестнадцати байтов',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_UV}${PROGRAM_TEX}
// Четыре пикселя RGBA, по 4 байта: всего 16 байт.
const DATA = ${RGBA_2X2};

const texture = gl.createTexture();
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, texture);
// TODO 1: загрузи DATA в текстуру как картинку 2×2 формата RGBA (gl.texImage2D, уровень 0).
// TODO 2: поставь фильтры: и при уменьшении (TEXTURE_MIN_FILTER), и при увеличении (TEXTURE_MAG_FILTER)
//         должен быть gl.NEAREST — нужны резкие квадраты, без размытия.

function frame() {
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_UV}${PROGRAM_TEX}
const DATA = ${RGBA_2X2};

const texture = gl.createTexture();
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, DATA);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

function frame() {
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `
it('четыре цвета на своих местах: строка 0 данных — НИЖНЯЯ строка экрана', async () => {
  await frames(2);
  expect(pixel(16, 16)).toEqual([255, 0, 0, 255]);     // нижний левый — первый пиксель данных
  expect(pixel(48, 16)).toEqual([0, 255, 0, 255]);     // нижний правый
  expect(pixel(16, 48)).toEqual([0, 0, 255, 255]);     // верхний левый — первый пиксель строки 1
  expect(pixel(48, 48)).toEqual([255, 255, 0, 255]);   // верхний правый
});
it('NEAREST: граница резкая, без размытия между квадратами', async () => {
  await frames(1);
  expect(pixel(31, 16)).toEqual([255, 0, 0, 255]);
  expect(pixel(32, 16)).toEqual([0, 255, 0, 255]);
  expect(pixel(16, 31)).toEqual([255, 0, 0, 255]);
  expect(pixel(16, 32)).toEqual([0, 0, 255, 255]);
});
it('ошибок WebGL нет', async () => {
  await frames(2);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему чёрный экран', text: 'Текстура создана и привязана, но в ней ничего нет, а параметры — по умолчанию. По умолчанию уменьшающий фильтр требует mip-уровней (уменьшенных копий), которых нет: такая текстура называется **неполной**, и сэмплер возвращает чёрный цвет без всякой ошибки.' },
      { title: 'Загрузка байтов', text: '`texImage2D(цель, уровень, внутренний формат, ширина, высота, 0, формат данных, тип данных, данные)`: уровень 0 — сама картинка, внутренний формат `RGBA` — как хранит видеокарта, формат данных `RGBA` + тип `UNSIGNED_BYTE` — как лежат наши байты. Данных нужно ровно 2·2·4 = 16 байт.', code: 'gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, DATA);' },
      { title: 'Фильтры', text: '`NEAREST` берёт цвет ближайшего пикселя картинки (текселя). Ставим и для уменьшения (`MIN`), и для увеличения (`MAG`): у `MAG` по умолчанию `LINEAR`, он размывал бы границы квадратов. Заодно `NEAREST` в `MIN` убирает требование mip-уровней — текстура становится полной.', code: 'gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);\ngl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);' },
      { title: 'Почему красный внизу', text: 'Первый байт данных — левый нижний угол картинки: координата текстуры `v = 0` лежит внизу. Поэтому строка 0 данных (красный, зелёный) окажется внизу экрана. Для картинок из файлов это «вверх ногами», о чём — ниже в уроке.' },
    ],
    mistakes: [
      'Загрузить данные, но не поставить `TEXTURE_MIN_FILTER`: текстура неполная, на экране чёрный — и ни одной ошибки в журнале.',
      'Поставить фильтр только для `MIN`: при увеличении (а на экране 64 пикселя на 2 текселя — это увеличение) работает `MAG`, по умолчанию `LINEAR` — границы размыты.',
      'Дать данных меньше 16 байт: `INVALID_OPERATION` на `texImage2D`. Больше — ошибки нет, лишнее молча игнорируется.',
    ],
  },
  hints: [
    'Загрузка — `gl.texImage2D` с девятью аргументами: цель, уровень 0, внутренний формат `gl.RGBA`, ширина 2, высота 2, граница 0, формат `gl.RGBA`, тип `gl.UNSIGNED_BYTE`, данные.',
    'Фильтры ставит `gl.texParameteri(gl.TEXTURE_2D, имя, значение)` — два вызова: `TEXTURE_MIN_FILTER` и `TEXTURE_MAG_FILTER`.',
    'Какой фильтр нужен для «пиксельных» квадратов — `gl.NEAREST` или `gl.LINEAR`?',
  ],
});

export const rowAlignBug = exercise({
  id: 'webgl-row-align-bug',
  title: 'Девять клеток без альфы: текстура пустая, хотя байты на месте',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_UV}${PROGRAM_TEX}
// Должна получиться таблица 3×3 из девяти цветов (строка 0 — внизу).
// Пиксели без альфы: RGB, три байта на пиксель, 3 × 3 × 3 = 27 байт.
const DATA = ${RGB_3X3};

const texture = gl.createTexture();
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 3, 3, 0, gl.RGB, gl.UNSIGNED_BYTE, DATA);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

function frame() {
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_UV}${PROGRAM_TEX}
const DATA = ${RGB_3X3};

const texture = gl.createTexture();
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);          // строки лежат подряд, без добивки до 4 байт
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 3, 3, 0, gl.RGB, gl.UNSIGNED_BYTE, DATA);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

function frame() {
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `${CELLS_3X3}
it('девять клеток нужных цветов', async () => {
  await frames(2);
  expect(cellsNow()).toEqual(cellsWant);
});
it('в журнале нет ошибок WebGL', async () => {
  await frames(2);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'Экран чёрный, а в журнале вызовов у `texImage2D` пометка `INVALID_OPERATION`. Текстуре не удалось загрузить картинку, она осталась пустой и сэмплер отдаёт чёрный.' },
      { title: 'Откуда ошибка', text: 'По умолчанию WebGL считает, что каждая **строка** картинки в памяти начинается с адреса, кратного 4 (`UNPACK_ALIGNMENT = 4`). Строка нашей картинки — 3 пикселя × 3 байта = 9 байт; видеокарта ждёт, что до начала следующей строки лежит добивка до 12 байт. Нужно 12 + 12 + 9 = 33 байта, а у нас 27 — «данных меньше, чем нужно».' },
      { title: 'Исправление', text: 'Сказать WebGL, что строки идут подряд: выравнивание 1 байт. Это состояние (`pixelStorei`) — ставится **до** `texImage2D`.', code: 'gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);' },
      { title: 'Почему не заметили раньше', text: 'Картинка шириной 2 или 4 в RGBA — строка 8 или 16 байт, кратна 4: ошибки нет. RGB и особенно одноканальные текстуры (`R8`) при «неудобной» ширине (3, 5, 7) падают. Поэтому многие загрузчики всегда ставят `UNPACK_ALIGNMENT = 1` — как Three.js ставит `texture.unpackAlignment`, по умолчанию 4.' },
    ],
    mistakes: [
      'Дописать к данным нули до 12 байт в каждой строке «вручную» — работает, но это ровно то, что сделал бы `UNPACK_ALIGNMENT`; проще и надёжнее сказать выравнивание.',
      'Поставить `pixelStorei` после `texImage2D`: настройка действует на следующие загрузки, а эта уже упала.',
      'Поменять RGB на RGBA «чтобы заработало» без изменения данных: 36 байт данных нужны под 3×3 RGBA, а лежат 27 — ошибка останется.',
    ],
  },
  hints: [
    'Открой журнал вызовов: у какого вызова стоит ошибка и какая?',
    'Строка картинки — 9 байт. По умолчанию WebGL ожидает, что строка начинается с адреса, кратного скольки байтам?',
    'Настройка `gl.pixelStorei(gl.UNPACK_ALIGNMENT, …)` действует на все следующие загрузки.',
  ],
});

export const twoUnits = exercise({
  id: 'webgl-two-units',
  title: 'Картинка и маска: две текстуры в двух юнитах',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_UV}
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uBase;     // цветная картинка
uniform sampler2D uMask;     // маска: 1 — показать, 0 — спрятать
in vec2 vUv;
out vec4 color;
void main() {
  color = vec4(texture(uBase, vUv).rgb * texture(uMask, vUv).r, 1.0);
}\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
const uBase = gl.getUniformLocation(program, 'uBase');
const uMask = gl.getUniformLocation(program, 'uMask');

// Создаёт текстуру в ТЕКУЩЕМ юните: привязывает её, загружает данные, ставит NEAREST и CLAMP_TO_EDGE. Готово, не меняй.
function makeTexture(width, height, internalFormat, format, data) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

// Нужно: левая и третья «полоски» шириной 16 пикселей — цветная картинка 2×2, вторая и четвёртая — чёрные.
const base = makeTexture(2, 2, gl.RGBA8, gl.RGBA, ${RGBA_2X2});
const mask = makeTexture(4, 1, gl.R8, gl.RED, new Uint8Array([255, 0, 255, 0]));   // 4 пикселя, один байт на каждый

// TODO: сейчас обе текстуры привязаны к юниту 0 (вторая вытеснила первую), оба сэмплера читают юнит 0.
// Разведи по юнитам: base — юнит 0, mask — юнит 1 (и привяжи mask заново к юниту 1).
gl.uniform1i(uBase, 0);
gl.uniform1i(uMask, 0);

function frame() {
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_UV}
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uBase;
uniform sampler2D uMask;
in vec2 vUv;
out vec4 color;
void main() {
  color = vec4(texture(uBase, vUv).rgb * texture(uMask, vUv).r, 1.0);
}\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
const uBase = gl.getUniformLocation(program, 'uBase');
const uMask = gl.getUniformLocation(program, 'uMask');

function makeTexture(width, height, internalFormat, format, data) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, format, gl.UNSIGNED_BYTE, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return texture;
}

gl.activeTexture(gl.TEXTURE0);                    // юнит 0 — для картинки
const base = makeTexture(2, 2, gl.RGBA8, gl.RGBA, ${RGBA_2X2});
gl.activeTexture(gl.TEXTURE1);                    // юнит 1 — для маски
const mask = makeTexture(4, 1, gl.R8, gl.RED, new Uint8Array([255, 0, 255, 0]));

gl.uniform1i(uBase, 0);                           // номер юнита, а не gl.TEXTURE0 (это 33984)
gl.uniform1i(uMask, 1);

function frame() {
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `
it('картинка видна через маску: полоски 1 и 3 цветные, 2 и 4 чёрные', async () => {
  await frames(2);
  expect(pixel(8, 16)).toEqual([255, 0, 0, 255]);      // полоска 1, низ левой половины картинки — красный
  expect(pixel(8, 48)).toEqual([0, 0, 255, 255]);      // полоска 1, верх — синий
  expect(pixel(24, 16)).toEqual([0, 0, 0, 255]);       // полоска 2 спрятана
  expect(pixel(24, 48)).toEqual([0, 0, 0, 255]);
  expect(pixel(40, 16)).toEqual([0, 255, 0, 255]);     // полоска 3, низ правой половины — зелёный
  expect(pixel(40, 48)).toEqual([255, 255, 0, 255]);   // верх — жёлтый
  expect(pixel(56, 16)).toEqual([0, 0, 0, 255]);       // полоска 4 спрятана
});
it('сэмплеры указывают на разные юниты, и в каждом из них лежит своя текстура', () => {
  const unit = (name) => gl.getUniform(program, gl.getUniformLocation(program, name));
  const at = (u) => {
    gl.activeTexture(gl.TEXTURE0 + u);
    return gl.getParameter(gl.TEXTURE_BINDING_2D);
  };
  const a = unit('uBase');
  const b = unit('uMask');
  expect(a).not.toBe(b);
  const ta = at(a);
  const tb = at(b);
  gl.activeTexture(gl.TEXTURE0);
  expect(ta).not.toBe(null);
  expect(tb).not.toBe(null);
  expect(ta).not.toBe(tb);
});
it('ошибок WebGL нет', async () => {
  await frames(1);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Юнит — «гнездо»', text: 'Шейдер не получает текстуры напрямую: он читает **текстурные юниты** (гнёзда, их 32 в этом браузере), а в юнит видеокарта кладёт текстуру. В каждом юните одновременно лежит не больше одной текстуры 2D. `bindTexture` кладёт текстуру в **текущий** юнит — тот, что выбран `activeTexture`.' },
      { title: 'Что было', text: 'Обе текстуры созданы при юните 0: вторая `bindTexture` вытеснила первую. Оба сэмплера указывали на юнит 0 — оба читали маску, поэтому картинки нет.' },
      { title: 'Разводим по гнёздам', text: 'Перед созданием второй текстуры выбираем юнит 1: `gl.activeTexture(gl.TEXTURE1)`. Её `bindTexture` теперь идёт в гнездо 1, а гнездо 0 не тронуто.', code: 'gl.activeTexture(gl.TEXTURE0);\nconst base = makeTexture(...);\ngl.activeTexture(gl.TEXTURE1);\nconst mask = makeTexture(...);' },
      { title: 'Сказать шейдеру, откуда читать', text: 'Сэмплер — это `uniform` с **номером юнита** (целое число). `gl.uniform1i(uMask, 1)`: «читай гнездо 1». Не `gl.TEXTURE1` — это константа 33985, которая не влезет в число юнитов.', code: 'gl.uniform1i(uBase, 0);\ngl.uniform1i(uMask, 1);' },
    ],
    mistakes: [
      'Написать `gl.uniform1i(uMask, gl.TEXTURE1)`: константа (33985) больше числа юнитов, `INVALID_VALUE`. В uniform идёт номер: 1.',
      'Забыть `activeTexture` перед второй текстурой: она заменит первую в том же юните.',
      'Поменять только `activeTexture`, а `uniform1i` оставить нулевым: сэмплер читает юнит 0, а маска лежит в 1.',
    ],
  },
  hints: [
    'Сколько текстур 2D помещается в один юнит?',
    '`gl.activeTexture(gl.TEXTURE1)` выбирает юнит; следующий `bindTexture` и `makeTexture` работают с ним.',
    'В `gl.uniform1i` для сэмплера — число 0, 1, 2…, а не константа `gl.TEXTURE1`.',
  ],
});

export const mirrorTile = exercise({
  id: 'webgl-mirror-tile',
  title: 'Пиксель-арт плиткой: резкие пиксели и зеркальный повтор',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_UV}
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;
in vec2 vUv;
out vec4 color;
void main() { color = texture(uTex, vUv * 2.0); }   // координаты от 0 до 2: картинка выйдет за край текстуры
\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
gl.uniform1i(gl.getUniformLocation(program, 'uTex'), 0);

const texture = gl.createTexture();
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, ${RGBA_2X2});
gl.generateMipmap(gl.TEXTURE_2D);       // уменьшенные копии есть — текстура «полная», рисуется, но с настройками по умолчанию

// TODO: сейчас пиксели размыты (при увеличении по умолчанию LINEAR), а картинка повторяется «как есть» (REPEAT).
// Нужно: резкие пиксели (NEAREST — для увеличения и для уменьшения) и ЗЕРКАЛЬНЫЙ повтор по обеим осям.

function frame() {
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_UV}
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;
in vec2 vUv;
out vec4 color;
void main() { color = texture(uTex, vUv * 2.0); }
\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
gl.uniform1i(gl.getUniformLocation(program, 'uTex'), 0);

const texture = gl.createTexture();
gl.activeTexture(gl.TEXTURE0);
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, ${RGBA_2X2});
gl.generateMipmap(gl.TEXTURE_2D);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);

function frame() {
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `
const TEXELS = [[255, 0, 0], [0, 255, 0], [0, 0, 255], [255, 255, 0]];   // строка 0: красный, зелёный; строка 1: синий, жёлтый
// Что должно быть в пикселе экрана при NEAREST + MIRRORED_REPEAT: координата u = 2·(x + 0.5)/64, дальше «складываем» её в 0…1.
function want(x, y) {
  const fold = (t) => { const f = t - 2 * Math.floor(t / 2); return f <= 1 ? f : 2 - f; };
  const u = fold(2 * (x + 0.5) / 64);
  const v = fold(2 * (y + 0.5) / 64);
  const tx = Math.min(1, Math.floor(u * 2));
  const ty = Math.min(1, Math.floor(v * 2));
  return [...TEXELS[ty * 2 + tx], 255];
}
const GRID = [4, 15, 16, 28, 31, 32, 35, 47, 48, 60];      // пары (15, 16), (31, 32), (47, 48) — по обе стороны границ текселей
it('зеркальный повтор: каждая вторая плитка перевёрнута', async () => {
  await frames(2);
  expect(pixel(8, 8)).toEqual([255, 0, 0, 255]);        // первая плитка снизу слева — как в данных
  expect(pixel(56, 8)).toEqual([255, 0, 0, 255]);       // вторая плитка отражена по горизонтали: красный снова у правого края
  expect(pixel(40, 8)).toEqual([0, 255, 0, 255]);       // зелёный стоит рядом с зелёным — стык зеркала
});
it('резкие пиксели: границы текселей без размытия', async () => {
  await frames(1);
  for (const y of GRID) {
    for (const x of GRID) expect(pixel(x, y)).toEqual(want(x, y));
  }
});
it('ошибок WebGL нет', async () => {
  await frames(1);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что показывает заготовка', text: 'Текстура 2×2 растянута: по умолчанию при увеличении работает `LINEAR` — цвет смешивается между центрами текселей, квадраты расплываются. А за краем (`u > 1`) режим `REPEAT` просто начинает картинку заново.' },
      { title: 'Фильтры', text: 'Для пиксель-арта нужен `NEAREST`: берётся один ближайший тексель, переходов нет. Ставим и `MAG` (увеличение), и `MIN` (уменьшение): две независимые настройки.' },
      { title: 'Что такое wrap', text: 'Что делать с координатой за пределами 0…1: `REPEAT` — «начни заново», `MIRRORED_REPEAT` — «иди обратно», `CLAMP_TO_EDGE` — «держи крайний пиксель». У двух осей настройки отдельные: `TEXTURE_WRAP_S` для горизонтали и `TEXTURE_WRAP_T` для вертикали.', code: 'gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);\ngl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);' },
      { title: 'Как работает зеркало', text: 'Координата `u` от 0 до 2 «складывается»: 0…1 идёт как есть, а 1…2 идёт назад (`2 − u`). Поэтому вторая плитка перевёрнута, а на стыке два одинаковых тексела стоят рядом.' },
    ],
    mistakes: [
      'Поставить только `WRAP_S`: по вертикали плитки останутся повторяющимися, а не зеркальными — оси настраиваются отдельно.',
      'Поставить `NEAREST` только в `MAG_FILTER`: при уменьшении `MIN_FILTER` останется со значением по умолчанию.',
      'Убрать `generateMipmap` вместе с остальным и не поставить `MIN_FILTER`: текстура станет неполной — чёрный экран без ошибок.',
    ],
  },
  hints: [
    'Четыре вызова `gl.texParameteri`: `MIN_FILTER`, `MAG_FILTER`, `WRAP_S`, `WRAP_T`.',
    'Нужные значения: `gl.NEAREST` для обоих фильтров и `gl.MIRRORED_REPEAT` для обеих осей.',
    'Когда не уверен, как выглядит режим, — открой песочницу `wrapPlay` выше: там видны все три.',
  ],
});

export const createTexture2D = exercise({
  id: 'webgl-create-texture-2d',
  title: '🔧 createTexture2D: загрузчик текстур с форматами, mipmaps и возвратом состояния',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_CREATE,
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_UV}
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uScale;
in vec2 vUv;
out vec4 color;
void main() { color = texture(uTex, vUv * uScale); }
\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
gl.uniform1i(gl.getUniformLocation(program, 'uTex'), 0);
const uScale = gl.getUniformLocation(program, 'uScale');

/** Нарисовать текстуру на весь холст (юнит 0). Готово — для демо и тестов. */
function showTexture(texture, scale = 1) {
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.uniform1f(uScale, scale);
  gl.clearColor(0.3, 0.3, 0.3, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

/**
 * createTexture2D(gl, options) → WebGLTexture
 * options:
 *   width, height   — размер в пикселях
 *   channels        — 1, 3 или 4 байта на пиксель: 1 → R8 (формат RED), 3 → RGB8 (RGB), 4 → RGBA8 (RGBA)
 *   data            — Uint8Array, строки подряд БЕЗ добивки (ширина 3 в RGB — строка ровно 9 байт)
 *   filter          — 'nearest' | 'linear' (по умолчанию 'linear'), для MAG и для MIN
 *   wrap            — 'clamp' | 'repeat' | 'mirror' (по умолчанию 'clamp'), для обеих осей
 *   mipmaps         — true: сделать mip-уровни; MIN_FILTER тогда 'linear' → LINEAR_MIPMAP_LINEAR, 'nearest' → NEAREST_MIPMAP_NEAREST
 *   flipY           — true: перевернуть картинку по вертикали при загрузке (UNPACK_FLIP_Y_WEBGL), по умолчанию false
 * Неизвестное число каналов — бросить Error.
 * После вызова привязка TEXTURE_2D в ТЕКУЩЕМ юните, UNPACK_ALIGNMENT и UNPACK_FLIP_Y_WEBGL — такие же, как были до вызова
 * (и текущий юнит тот же): функция не должна ломать чужой код.
 */
function createTexture2D(gl, options) {
  return null;
}
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${VS_UV}
const fsSource = \`#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform float uScale;
in vec2 vUv;
out vec4 color;
void main() { color = texture(uTex, vUv * uScale); }
\`;
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
gl.uniform1i(gl.getUniformLocation(program, 'uTex'), 0);
const uScale = gl.getUniformLocation(program, 'uScale');

function showTexture(texture, scale = 1) {
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.uniform1f(uScale, scale);
  gl.clearColor(0.3, 0.3, 0.3, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function createTexture2D(gl, { width, height, channels, data, filter = 'linear', wrap = 'clamp', mipmaps = false, flipY = false }) {
  const FORMATS = { 1: [gl.R8, gl.RED], 3: [gl.RGB8, gl.RGB], 4: [gl.RGBA8, gl.RGBA] };
  const WRAPS = { clamp: gl.CLAMP_TO_EDGE, repeat: gl.REPEAT, mirror: gl.MIRRORED_REPEAT };
  const format = FORMATS[channels];
  if (!format) throw new Error('channels должно быть 1, 3 или 4, получено ' + channels);
  const [internalFormat, dataFormat] = format;

  // запомнить то, что собираемся менять
  const prevTexture = gl.getParameter(gl.TEXTURE_BINDING_2D);
  const prevAlignment = gl.getParameter(gl.UNPACK_ALIGNMENT);
  const prevFlip = gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flipY);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, width, height, 0, dataFormat, gl.UNSIGNED_BYTE, data);

  const nearest = filter === 'nearest';
  let min = nearest ? gl.NEAREST : gl.LINEAR;
  if (mipmaps) {
    gl.generateMipmap(gl.TEXTURE_2D);
    min = nearest ? gl.NEAREST_MIPMAP_NEAREST : gl.LINEAR_MIPMAP_LINEAR;
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, WRAPS[wrap]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, WRAPS[wrap]);

  // вернуть как было
  gl.bindTexture(gl.TEXTURE_2D, prevTexture);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, prevAlignment);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, prevFlip);
  return texture;
}
`,
  tests: `${CELLS_3X3}
const RGB27 = ${RGB_3X3};
const RGBA4 = ${RGBA_2X2};
const WHITE_8 = new Uint8Array(8 * 8 * 4).fill(255);
const param = (texture, name) => {
  const prev = gl.getParameter(gl.TEXTURE_BINDING_2D);
  gl.bindTexture(gl.TEXTURE_2D, texture);
  const v = gl.getTexParameter(gl.TEXTURE_2D, name);
  gl.bindTexture(gl.TEXTURE_2D, prev);
  return v;
};
const noErrors = () => glErrors().map((e) => e.name + ': ' + e.error);

it('RGB 3×3: ширина 3 (строка 9 байт) загружается без ошибки выравнивания', () => {
  const t = createTexture2D(gl, { width: 3, height: 3, channels: 3, data: RGB27, filter: 'nearest' });
  expect(t).toBeInstanceOf(WebGLTexture);
  showTexture(t);
  expect(cellsNow()).toEqual(cellsWant);
  expect(noErrors()).toEqual([]);
});
it('один канал: R8 шириной 3, значения — в красном канале', () => {
  const t = createTexture2D(gl, { width: 3, height: 2, channels: 1, data: new Uint8Array([0, 100, 200, 50, 150, 250]), filter: 'nearest' });
  showTexture(t);
  expect([10, 32, 54].map((x) => pixel(x, 16)[0])).toEqual([0, 100, 200]);     // строка 0 — внизу
  expect([10, 32, 54].map((x) => pixel(x, 48)[0])).toEqual([50, 150, 250]);
  expect(pixel(32, 16)[1]).toBe(0);                                             // G и B у R8 — нули
  expect(noErrors()).toEqual([]);
});
it('RGBA 2×2: четыре цвета, flipY меняет строки местами', () => {
  showTexture(createTexture2D(gl, { width: 2, height: 2, channels: 4, data: RGBA4, filter: 'nearest' }));
  expect([pixel(16, 16), pixel(48, 16), pixel(16, 48), pixel(48, 48)]).toEqual([[255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255], [255, 255, 0, 255]]);
  showTexture(createTexture2D(gl, { width: 2, height: 2, channels: 4, data: RGBA4, filter: 'nearest', flipY: true }));
  expect([pixel(16, 16), pixel(48, 16), pixel(16, 48), pixel(48, 48)]).toEqual([[0, 0, 255, 255], [255, 255, 0, 255], [255, 0, 0, 255], [0, 255, 0, 255]]);
});
it('фильтры: с mipmaps и без, nearest и linear', () => {
  const make = (filter, mipmaps) => createTexture2D(gl, { width: 8, height: 8, channels: 4, data: WHITE_8, filter, mipmaps });
  expect(param(make('linear', false), gl.TEXTURE_MIN_FILTER)).toBe(gl.LINEAR);
  expect(param(make('nearest', false), gl.TEXTURE_MIN_FILTER)).toBe(gl.NEAREST);
  expect(param(make('linear', true), gl.TEXTURE_MIN_FILTER)).toBe(gl.LINEAR_MIPMAP_LINEAR);
  expect(param(make('nearest', true), gl.TEXTURE_MIN_FILTER)).toBe(gl.NEAREST_MIPMAP_NEAREST);
  expect(param(make('linear', true), gl.TEXTURE_MAG_FILTER)).toBe(gl.LINEAR);
  expect(param(make('nearest', true), gl.TEXTURE_MAG_FILTER)).toBe(gl.NEAREST);
});
it('текстура с mipmaps «полная»: белая 8×8 действительно белая, а не чёрная', () => {
  showTexture(createTexture2D(gl, { width: 8, height: 8, channels: 4, data: WHITE_8, filter: 'linear', mipmaps: true }));
  expect(pixel(32, 32)).toEqual([255, 255, 255, 255]);
  showTexture(createTexture2D(gl, { width: 8, height: 8, channels: 4, data: WHITE_8, filter: 'nearest' }));
  expect(pixel(32, 32)).toEqual([255, 255, 255, 255]);
  expect(noErrors()).toEqual([]);
});
it('wrap: repeat, mirror и clamp по обеим осям; по умолчанию clamp', () => {
  const R = '255,0,0', G = '0,255,0', B = '0,0,255';
  const look = (wrap) => {
    showTexture(createTexture2D(gl, { width: 2, height: 2, channels: 4, data: RGBA4, filter: 'nearest', wrap }), 2);
    return {
      row: [8, 24, 40, 56].map((x) => pixel(x, 8).slice(0, 3).join()),       // нижняя строка слева направо (ось u)
      col: [8, 24, 40, 56].map((y) => pixel(8, y).slice(0, 3).join()),       // левый столбец снизу вверх (ось v)
    };
  };
  expect(look('repeat')).toEqual({ row: [R, G, R, G], col: [R, B, R, B] });
  expect(look('mirror')).toEqual({ row: [R, G, G, R], col: [R, B, B, R] });
  expect(look('clamp')).toEqual({ row: [R, G, G, G], col: [R, B, B, B] });
  expect(look(undefined)).toEqual({ row: [R, G, G, G], col: [R, B, B, B] });
});
it('число каналов не 1, 3, 4 — ошибка', () => {
  expect(() => createTexture2D(gl, { width: 1, height: 1, channels: 2, data: new Uint8Array(2) })).toThrow();
});
it('чужое состояние возвращено: юнит, привязка, UNPACK_ALIGNMENT, UNPACK_FLIP_Y_WEBGL', () => {
  const other = gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);
  gl.bindTexture(gl.TEXTURE_2D, other);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 2);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  const t = createTexture2D(gl, { width: 3, height: 3, channels: 3, data: RGB27, flipY: false });
  const state = [
    gl.getParameter(gl.ACTIVE_TEXTURE) === gl.TEXTURE3,
    gl.getParameter(gl.TEXTURE_BINDING_2D) === other,
    gl.getParameter(gl.UNPACK_ALIGNMENT),
    gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL),
  ];
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.activeTexture(gl.TEXTURE0);
  expect(t).toBeInstanceOf(WebGLTexture);
  expect(state).toEqual([true, true, 2, true]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Таблица форматов', text: 'Три числа каналов — три пары «как хранит видеокарта / как лежат наши байты»: 1 → `R8` + `RED`, 3 → `RGB8` + `RGB`, 4 → `RGBA8` + `RGBA`. Тип данных всегда `UNSIGNED_BYTE`. Для неизвестного числа каналов — `throw new Error(...)`.', code: 'const FORMATS = { 1: [gl.R8, gl.RED], 3: [gl.RGB8, gl.RGB], 4: [gl.RGBA8, gl.RGBA] };' },
      { title: 'Запомнить, чтобы вернуть', text: 'Функция меняет три куска глобального состояния: что привязано к `TEXTURE_2D` в текущем юните, `UNPACK_ALIGNMENT` и `UNPACK_FLIP_Y_WEBGL`. Их читают `getParameter` до работы и возвращают в конце. Так делает любой библиотечный код: не ломает чужое состояние (Three.js идёт ещё дальше — грузит в последний юнит, которого обычно не занимают).', code: 'const prevTexture = gl.getParameter(gl.TEXTURE_BINDING_2D);\nconst prevAlignment = gl.getParameter(gl.UNPACK_ALIGNMENT);' },
      { title: 'Загрузка', text: 'Привязать новую текстуру, поставить `UNPACK_ALIGNMENT = 1` (строки подряд, любой ширины), `UNPACK_FLIP_Y_WEBGL` из параметра, `texImage2D` с найденным форматом. `flipY` берём из параметров, а не «как было»: пользователь функции просит именно это.' },
      { title: 'Фильтры и mip-уровни', text: 'Без mipmaps `MIN` равен `MAG`: `LINEAR` или `NEAREST`. С mipmaps — `generateMipmap` и `MIN_FILTER` из пары «с mip-уровнями»: `LINEAR_MIPMAP_LINEAR` (плавно между уровнями) или `NEAREST_MIPMAP_NEAREST` (резко). `generateMipmap` вызывают **после** загрузки данных. `MAG` mip-уровней не знает: его два значения — `LINEAR` и `NEAREST`.' },
      { title: 'Wrap и возврат', text: 'Обе оси получают одно значение из таблицы `{ clamp, repeat, mirror }`. В конце — три «вернуть»: привязку, выравнивание и флаг переворота.' },
    ],
    mistakes: [
      'Вызвать `generateMipmap` до `texImage2D`: нечего уменьшать (`INVALID_OPERATION`) или уровни построятся из пустоты.',
      '`MIN_FILTER = LINEAR_MIPMAP_LINEAR` без `generateMipmap`: текстура неполная, на экране чёрный без ошибок.',
      'Поставить `MAG_FILTER = LINEAR_MIPMAP_LINEAR`: `INVALID_ENUM`, у увеличения mip-уровней нет.',
      'Не вернуть `UNPACK_ALIGNMENT`: следующая загрузка в другом месте программы молча поведёт себя иначе — самая подлая ошибка этой задачи.',
    ],
  },
  hints: [
    'Начни с таблицы: для каналов 1, 3, 4 — какие `internalFormat` и `format`. Подсказка по именам: `gl.R8`/`gl.RED`, `gl.RGB8`/`gl.RGB`, `gl.RGBA8`/`gl.RGBA`.',
    '`gl.getParameter(gl.TEXTURE_BINDING_2D)` отдаёт то, что привязано сейчас; `gl.getParameter(gl.UNPACK_ALIGNMENT)` — число. Верни их в конце: `bindTexture(gl.TEXTURE_2D, prev)`, `pixelStorei(…, prev)`.',
    'При `mipmaps` нужно вызвать `gl.generateMipmap(gl.TEXTURE_2D)` после `texImage2D` и выбрать `MIN_FILTER` из пары `*_MIPMAP_*`.',
    'Чтобы строки любой ширины ложились без добивки, перед `texImage2D` нужен `gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)`.',
  ],
});

export const atlasRect = exercise({
  id: 'webgl-atlas-rect',
  title: 'Атлас: прямоугольник кадра в координатах текстуры',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_ATLAS,
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });

/**
 * atlasRect(index, cols, rows, texW, texH, inset = 0.5) → [u0, v0, u1, v1]
 *
 * Атлас — одна картинка texW × texH пикселей, разбитая на сетку cols × rows одинаковых кадров.
 * Кадры нумеруются как слова на странице: слева направо, сверху вниз; кадр 0 — левый ВЕРХНИЙ.
 * Картинка загружена с gl.UNPACK_FLIP_Y_WEBGL = true, поэтому верх картинки — это v = 1.
 *
 * Вернуть прямоугольник кадра в координатах текстуры (u: 0…1 вправо, v: 0…1 вверх):
 *   u0, u1 — левый и правый края, v0 — нижний, v1 — верхний.
 * inset — отступ внутрь кадра с каждой стороны в ТЕКСЕЛЯХ (пикселях атласа): 0.5 — полтекселя,
 * чтобы линейный фильтр на краю кадра не захватывал соседний кадр. inset = 0 — точные границы.
 * Номера кадра нет в атласе (меньше 0 или не меньше cols·rows) — бросить RangeError.
 */
function atlasRect(index, cols, rows, texW, texH, inset = 0.5) {
  return [0, 0, 1, 1];
}
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });

function atlasRect(index, cols, rows, texW, texH, inset = 0.5) {
  if (!(index >= 0 && index < cols * rows)) throw new RangeError('кадра ' + index + ' нет в атласе ' + cols + '×' + rows);
  const col = index % cols;
  const row = Math.floor(index / cols);               // 0 — верхняя строка
  const du = inset / texW;                            // отступ в координатах текстуры: тексели → доли ширины
  const dv = inset / texH;
  return [
    col / cols + du,                                  // u0
    1 - (row + 1) / rows + dv,                        // v0 — нижний край кадра (v растёт вверх)
    (col + 1) / cols - du,                            // u1
    1 - row / rows - dv,                              // v1 — верхний край
  ];
}
`,
  tests: `
const near = (got, want) => {
  expect(got).toHaveLength(4);
  want.forEach((w, i) => expect(got[i]).toBeCloseTo(w, 6));
};
it('кадр 0 в атласе 2×2 — левый верхний, внутрь на полтекселя', () => {
  near(atlasRect(0, 2, 2, 64, 64), [0.0078125, 0.5078125, 0.4921875, 0.9921875]);
});
it('кадр 3 — правый нижний', () => {
  near(atlasRect(3, 2, 2, 64, 64), [0.5078125, 0.0078125, 0.9921875, 0.4921875]);
});
it('кадры 1 и 2: порядок — слева направо, сверху вниз', () => {
  near(atlasRect(1, 2, 2, 64, 64), [0.5078125, 0.5078125, 0.9921875, 0.9921875]);
  near(atlasRect(2, 2, 2, 64, 64), [0.0078125, 0.0078125, 0.4921875, 0.4921875]);
});
it('inset = 0 — точные границы; атлас 4×2, кадр 5 — вторая строка, второй столбец', () => {
  near(atlasRect(5, 4, 2, 128, 64, 0), [0.25, 0, 0.5, 0.5]);
  near(atlasRect(0, 4, 2, 128, 64, 0), [0, 0.5, 0.25, 1]);
});
it('inset считается в текселях и зависит от размера картинки по каждой оси', () => {
  near(atlasRect(0, 4, 2, 128, 64, 1), [1 / 128, 0.5 + 1 / 64, 0.25 - 1 / 128, 1 - 1 / 64]);
});
it('кадра с таким номером нет — RangeError', () => {
  expect(() => atlasRect(4, 2, 2, 64, 64)).toThrow(RangeError);
  expect(() => atlasRect(-1, 2, 2, 64, 64)).toThrow(RangeError);
  expect(() => atlasRect(NaN, 2, 2, 64, 64)).toThrow(RangeError);
});
`,
  walkthrough: {
    steps: [
      { title: 'Кадр → столбец и строка', text: 'Нумерация как у слов на странице: столбец — остаток от деления на число столбцов, строка — целая часть. В атласе 2×2 кадр 3 — столбец `3 % 2 = 1`, строка `floor(3 / 2) = 1`.', code: 'const col = index % cols;\nconst row = Math.floor(index / cols);' },
      { title: 'Столбец → u', text: 'Столбец `col` занимает долю ширины от `col / cols` до `(col + 1) / cols`. Для столбца 1 из 2: от 0.5 до 1.' },
      { title: 'Строка → v (ось перевёрнута)', text: 'Строки считают сверху, а `v` растёт вверх (картинка загружена с `flipY`). Верх кадра в строке `row` — `1 − row / rows`, низ — `1 − (row + 1) / rows`. Для строки 1 из 2: верх 0.5, низ 0. Поэтому в ответе `v0` (нижний) меньше `v1` (верхнего).' },
      { title: 'Отступ внутрь', text: '`inset` — в текселях: сколько это в долях ширины, зависит от размера атласа: `inset / texW` по горизонтали, `inset / texH` по вертикали. Для `texW = 64` и `inset = 0.5` это 0.5 / 64 = 0.0078125. К левому и нижнему краю отступ прибавляем, из правого и верхнего вычитаем.' },
      { title: 'Проверка номера', text: 'Условие пишем «в положительной форме» — `index >= 0 && index < cols * rows` — и отрицаем: так `NaN` тоже не пройдёт (любое сравнение с `NaN` ложно).', code: 'if (!(index >= 0 && index < cols * rows)) throw new RangeError(...);' },
    ],
    mistakes: [
      'Поделить `inset` на размер кадра вместо размера всей текстуры: отступ должен быть в долях ВСЕЙ текстуры.',
      'Считать `v0 = row / rows`: так получится зеркальное отражение по вертикали (забыли, что `v` идёт вверх).',
      'Проверить `index > cols * rows` вместо `>=`: кадр с номером ровно `cols · rows` не существует.',
    ],
  },
  hints: [
    'Столбец — `index % cols`, строка — `Math.floor(index / cols)`.',
    'Для кадра 3 в атласе 2×2 без отступа ждём `[0.5, 0, 1, 0.5]`: `u0 = col / cols`, `v1 = 1 − row / rows`.',
    '`inset / texW` — отступ по горизонтали в долях; для `texW = 64` и `inset = 0.5` это 0.0078125.',
  ],
});

// ───────────────────────── квизы ─────────────────────────

export const unitQuiz = quiz({
  id: 'webgl-texture-unit-quiz',
  level: 'J',
  question: 'Текстура создана и привязана так, как в коде ниже. Какое число нужно записать в uniform сэмплера, чтобы шейдер читал эту текстуру?',
  code: `gl.activeTexture(gl.TEXTURE3);
gl.bindTexture(gl.TEXTURE_2D, texture);
gl.uniform1i(uTex, ???);`,
  options: [
    { text: '3', correct: true, explain: 'Сэмплер хранит номер юнита (гнезда): `TEXTURE3` — это гнездо с номером 3.' },
    { text: 'gl.TEXTURE3', explain: 'Это константа 33987, а не номер юнита; юнитов всего 32, будет `INVALID_VALUE`.' },
    { text: '0', explain: '0 — это юнит 0; там лежит другая текстура (или нет ничего — тогда чёрный).' },
    { text: 'сам объект texture', explain: '`uniform1i` принимает целое число; текстуру в шейдер передают только через юнит.' },
  ],
});

export const alignQuiz = quiz({
  id: 'webgl-align-quiz',
  level: 'M',
  question: 'RGB-картинка 5×2 пикселя (3 байта на пиксель) загружается при UNPACK_ALIGNMENT = 4. Какой минимальный размер массива принимает texImage2D без ошибки?',
  options: [
    { text: '31 байт', correct: true, explain: 'Строка 5 × 3 = 15 байт, округляем до кратного 4: 16. Первая строка занимает 16, вторая (последняя) — только свои 15, добивка после неё не нужна: 16 + 15 = 31.' },
    { text: '30 байт (5 × 2 × 3)', explain: 'Это размер без добивки; при выравнивании 4 одной строки не хватит: `INVALID_OPERATION`.' },
    { text: '32 байта', explain: 'Тоже подойдёт, но это не минимум: добивка после последней строки не читается.' },
    { text: '24 байта', explain: 'Это 5 × 2 × 3 = 30 минус что-то: слишком мало даже без добивки.' },
  ],
});

export const mipQuiz = quiz({
  id: 'webgl-mip-quiz',
  level: 'M',
  question: 'Загрузили картинку 8×8 через texImage2D, больше ни одного вызова с текстурой не делали. Сэмплер возвращает чёрный цвет, ошибок в журнале нет. Почему?',
  code: `gl.bindTexture(gl.TEXTURE_2D, texture);
gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 8, 8, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
// … drawArrays …`,
  options: [
    { text: 'MIN_FILTER по умолчанию — NEAREST_MIPMAP_LINEAR: он требует mip-уровней, которых нет, поэтому текстура «неполная»', correct: true, explain: 'Неполная текстура — не ошибка WebGL; сэмплер отдаёт (0, 0, 0, 1). Лечится `generateMipmap` или `MIN_FILTER = NEAREST/LINEAR`.' },
    { text: 'Размер 8×8 не степень двойки', explain: 'Восемь — степень двойки (2³), и в WebGL 2 размеры любые.' },
    { text: 'Не хватает `gl.activeTexture`', explain: 'По умолчанию активен юнит 0, и сэмплер без `uniform1i` читает юнит 0: этого достаточно.' },
    { text: 'texImage2D не загрузил данные — его ошибка в журнале просто не показана', explain: 'Ошибки журнал показывает; загрузка прошла. Дело в параметрах текстуры.' },
  ],
});

export const flipQuiz = quiz({
  id: 'webgl-flip-quiz',
  level: 'M',
  question: 'Картинка загружена из ImageBitmap и выглядит вверх ногами. Вы добавили gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true) перед texImage2D, и ничего не изменилось. Почему?',
  options: [
    { text: 'Для ImageBitmap этот флаг игнорируется: переворот задаётся при создании — createImageBitmap(src, { imageOrientation: \'flipY\' })', correct: true, explain: 'Так сказано в спецификации WebGL; в Chrome проверено опытом. Для массивов, `ImageData`, `<canvas>` и `<img>` флаг работает.' },
    { text: 'Флаг надо ставить после texImage2D', explain: 'Наоборот: `pixelStorei` действует на следующие загрузки, поэтому ставится до.' },
    { text: 'UNPACK_FLIP_Y_WEBGL работает только в WebGL 1', explain: 'Работает и в WebGL 2.' },
    { text: 'Нужно ещё включить gl.enable(gl.FLIP_Y)', explain: 'Такой возможности в WebGL нет.' },
  ],
});
