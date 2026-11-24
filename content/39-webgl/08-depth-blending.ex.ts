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

/**
 * Рисование плоских прямоугольников прямо в clip space: x, y от −1 до 1, z от −1 (ближе всего) до +1 (дальше всего), w = 1.
 * Цвет — uniform vec4 вместе с прозрачностью. Все задачи и песочницы урока рисуют только так: матрицы (урок 07) тут не нужны.
 */
const QUADS = `
const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec3 aPos;
void main() { gl_Position = vec4(aPos, 1.0); }\`, \`#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 color;
void main() { color = uColor; }\`);
gl.useProgram(program);
const uColor = gl.getUniformLocation(program, 'uColor');
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
gl.enableVertexAttribArray(0);

// rect(x0, y0, x1, y1, z, [r, g, b, a]) — прямоугольник из двух треугольников
function rect(x0, y0, x1, y1, z, c) {
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([x0, y0, z,  x1, y0, z,  x1, y1, z,  x0, y0, z,  x1, y1, z,  x0, y1, z]), gl.DYNAMIC_DRAW);
  gl.uniform4fv(uColor, c);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
}
`;

/** Для тестов: цвет пикселя ≈ ожидаемому (±3 на канал, четыре канала). */
const NEAR = `
const near = (got, want) => want.every((v, i) => Math.abs(got[i] - v) <= 3);
const nearRgb = (got, want) => want.every((v, i) => Math.abs(got[i] - v) <= 3);
`;

// ───────────────────────── песочницы ─────────────────────────

export const blendPlay = playground({
  id: 'webgl-blend-play',
  title: 'Четыре формулы смешивания: одни и те же три полупрозрачных прямоугольника',
  env: 'webgl',
  size: [360, 180],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${QUADS}
// В каждой колонке — один и тот же рисунок: светлая и тёмная полосы (непрозрачные), поверх три прямоугольника
// красный, зелёный и синий с прозрачностью 0.6. Меняется только пара множителей: итог = src · S + dst · D.
const MODES = [
  ['normal: SRC_ALPHA, ONE_MINUS_SRC_ALPHA', () => gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)],
  ['additive: SRC_ALPHA, ONE', () => gl.blendFunc(gl.SRC_ALPHA, gl.ONE)],
  ['multiply: DST_COLOR, ZERO', () => gl.blendFunc(gl.DST_COLOR, gl.ZERO)],
  ['screen: ONE, ONE_MINUS_SRC_COLOR', () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR)],
];
const w = canvas.width / MODES.length;
gl.clearColor(0.1, 0.11, 0.14, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
MODES.forEach(([name, setFunc], i) => {
  gl.viewport(Math.round(i * w), 0, Math.round(w), canvas.height);
  gl.disable(gl.BLEND);                                   // полосы — без смешивания: просто записать
  rect(-1, 0, 1, 1, 0, [0.85, 0.85, 0.8, 1]);
  rect(-1, -1, 1, 0, 0, [0.25, 0.3, 0.4, 1]);
  gl.enable(gl.BLEND);
  setFunc();
  rect(-0.9, -0.2, 0.2, 0.8, 0, [1, 0.2, 0.2, 0.6]);      // красный
  rect(-0.5, -0.8, 0.6, 0.3, 0, [0.2, 1, 0.2, 0.6]);      // зелёный
  rect(-0.2, -0.5, 0.9, 0.5, 0, [0.2, 0.2, 1, 0.6]);      // синий
  console.log('колонка ' + (i + 1) + ' — ' + name);
});
// Попробуй: поменяй порядок rect — в normal картинка изменится, в additive и multiply нет (сложение и умножение
// не зависят от порядка). Добавь gl.blendEquation(gl.FUNC_REVERSE_SUBTRACT) в одну из функций: dst − src.
`,
});

export const zFightPlay = playground({
  id: 'webgl-zfight-play',
  title: 'Мерцание глубины: жёлтая разметка на сером шоссе, тот же кадр с тремя настройками',
  env: 'webgl',
  size: [360, 180],
  code: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${QUADS}
// Камера на высоте 6, смотрит вдаль по шоссе. Шоссе и разметка лежат в ОДНОЙ плоскости (y = 0), но заданы
// разными вершинами, поэтому глубину в пикселях видеокарта считает из разных чисел и округляет по-разному.
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function lookAt(eye, target) {
  const f = norm(sub(target, eye)), s = norm(cross(f, [0, 1, 0])), u = cross(s, f);
  return [s[0], u[0], -f[0], 0,  s[1], u[1], -f[1], 0,  s[2], u[2], -f[2], 0,  -dot(s, eye), -dot(u, eye), dot(f, eye), 1];
}
function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2), nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0,  0, f, 0, 0,  0, 0, (far + near) * nf, -1,  0, 0, 2 * far * near * nf, 0];
}
function multiply(a, b) {
  const out = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return out;
}
// Вершинный шейдер с матрицей: вместо готового clip space (как в rect) — перспектива.
const program3d = createProgram(gl, \`#version 300 es
layout(location = 0) in vec3 aPos;
uniform mat4 uMvp;
void main() { gl_Position = uMvp * vec4(aPos, 1.0); }\`, \`#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 color;
void main() { color = uColor; }\`);
gl.useProgram(program3d);
const uMvp = gl.getUniformLocation(program3d, 'uMvp');
const uColor3 = gl.getUniformLocation(program3d, 'uColor');
const flat = (x0, x1, z0, z1) => new Float32Array([x0, 0, z0,  x1, 0, z0,  x1, 0, z1,  x0, 0, z0,  x1, 0, z1,  x0, 0, z1]);
const view = lookAt([0, 6, 0], [0, 0, -60]);

// Три настройки: ближняя плоскость near, смещение полигонов.
const PANELS = [
  { name: 'near = 0.01, без смещения', near: 0.01, offset: null },
  { name: 'near = 0.1, без смещения', near: 0.1, offset: null },
  { name: 'near = 0.01, polygonOffset(−1, −1)', near: 0.01, offset: [-1, -1] },
];
const w = Math.floor(canvas.width / PANELS.length);
gl.clearColor(0.07, 0.08, 0.1, 1);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
gl.enable(gl.DEPTH_TEST);
PANELS.forEach((p, i) => {
  gl.viewport(i * w, 0, w, canvas.height);
  const mvp = multiply(perspective(0.7, w / canvas.height, p.near, 100), view);
  gl.uniformMatrix4fv(uMvp, false, new Float32Array(mvp));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.bufferData(gl.ARRAY_BUFFER, flat(-8, 8, -2, -99), gl.STATIC_DRAW);       // шоссе
  gl.uniform4fv(uColor3, [0.3, 0.3, 0.35, 1]);
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.bufferData(gl.ARRAY_BUFFER, flat(-3, 3, -4, -95), gl.STATIC_DRAW);       // разметка — та же плоскость
  gl.uniform4fv(uColor3, [1, 0.8, 0.1, 1]);
  if (p.offset) { gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(p.offset[0], p.offset[1]); }
  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.disable(gl.POLYGON_OFFSET_FILL);                                          // смещение — только разметке
  console.log('колонка ' + (i + 1) + ': ' + p.name);
});
console.log('У автора (Chrome, Apple M-серия): в колонках 1 и 2 разметка почти пропала — где глубины совпали, LESS её отбрасывает, у горизонта в колонке 2 видны полосы; в колонке 3 разметка цела. На твоей видеокарте узор будет другим.');
`,
});

export const transparentPlay = playground({
  id: 'webgl-transparent-play',
  title: 'Прозрачные объекты: порядок рисования и запись глубины',
  env: 'webgl',
  size: [360, 180],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${QUADS}
gl.enable(gl.DEPTH_TEST);
gl.enable(gl.BLEND);
gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

// Сцена: синяя непрозрачная стена (z = 0.5, дальше всех), два стекла: красное подальше (z = 0), зелёное поближе (z = −0.4).
const wall = () => rect(-0.7, -0.9, 0.9, 0.2, 0.5, [0.2, 0.3, 0.9, 1]);
const farGlass = () => rect(-0.9, -0.5, 0.3, 0.8, 0, [1, 0.2, 0.2, 0.5]);
const nearGlass = () => rect(-0.3, -0.3, 0.8, 0.9, -0.4, [0.2, 1, 0.2, 0.5]);

const PANELS = [
  ['1: стёкла раньше стены', () => { farGlass(); nearGlass(); wall(); }],
  ['2: стена, потом ближнее и дальнее; запись глубины включена', () => { wall(); nearGlass(); farGlass(); }],
  ['3: стена, дальнее, ближнее; depthMask(false)', () => { wall(); gl.depthMask(false); farGlass(); nearGlass(); }],
  ['4: стена, ближнее, дальнее; depthMask(false)', () => { wall(); gl.depthMask(false); nearGlass(); farGlass(); }],
];
const w = canvas.width / PANELS.length;
gl.clearColor(0.1, 0.11, 0.14, 1);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
PANELS.forEach(([name, draw], i) => {
  gl.viewport(Math.round(i * w), 0, Math.round(w), canvas.height);
  gl.depthMask(true);
  draw();
  console.log(name);
});
// Верна только колонка 3: стена сначала (пишет глубину), прозрачные от дальнего к ближнему и без записи глубины.
// В 1 стену вырезало стекло, во 2 дальнее стекло вырезано ближним, в 4 порядок неверный: красное лежит поверх зелёного.
`,
});

export const stencilPlay = playground({
  id: 'webgl-stencil-play',
  title: 'Трафарет: счётчик перекрытий слева и маска справа',
  env: 'webgl',
  size: [360, 180],
  code: `
const gl = canvas.getContext('webgl2', { stencil: true });      // без этого атрибута буфера трафарета нет вообще
${HELPERS}${QUADS}
console.log('STENCIL_BITS = ' + gl.getParameter(gl.STENCIL_BITS));
gl.clearColor(0.1, 0.11, 0.14, 1);
gl.clearStencil(0);
gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
gl.enable(gl.STENCIL_TEST);
const half = canvas.width / 2;

// ── Слева: счётчик перекрытий. Три квадрата, каждый ПРИБАВЛЯЕТ 1 к трафарету в своих пикселях.
gl.viewport(0, 0, half, canvas.height);
gl.stencilFunc(gl.ALWAYS, 0, 0xff);                // тест всегда проходит
gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);           // (не прошёл трафарет, не прошла глубина, прошло всё) → при успехе +1
gl.colorMask(false, false, false, false);          // цвет не нужен: рисуем только в трафарет
rect(-0.8, -0.6, 0.2, 0.7, 0, [1, 1, 1, 1]);
rect(-0.2, -0.7, 0.8, 0.5, 0, [1, 1, 1, 1]);
rect(-0.5, -0.3, 0.5, 0.9, 0, [1, 1, 1, 1]);
gl.colorMask(true, true, true, true);
// Второй проход: полноэкранный прямоугольник, по одному на каждое значение счётчика.
gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);           // теперь трафарет только читаем
const COLORS = [[0.25, 0.27, 0.32, 1], [0.2, 0.4, 0.95, 1], [0.25, 0.8, 0.3, 1], [0.95, 0.3, 0.25, 1]];
for (let k = 0; k < 4; k++) {
  gl.stencilFunc(gl.EQUAL, k, 0xff);               // пройдут пиксели, где в трафарете ровно k
  rect(-1, -1, 1, 1, 0, COLORS[k]);
}

// ── Справа: маска. Сначала «вырезаем» окно в трафарете, потом рисуем сцену только в окне.
gl.viewport(half, 0, half, canvas.height);
gl.stencilFunc(gl.ALWAYS, 1, 0xff);
gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);        // при успехе записать ref = 1
gl.colorMask(false, false, false, false);
rect(-0.6, -0.6, 0.6, 0.6, 0, [1, 1, 1, 1]);       // окно
gl.colorMask(true, true, true, true);
gl.stencilFunc(gl.EQUAL, 1, 0xff);                 // дальше рисуем только там, где 1
gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
for (let i = 0; i < 8; i++) rect(-1 + i * 0.25, -1, -0.875 + i * 0.25, 1, 0, [0.95, 0.75 - i * 0.07, 0.2 + i * 0.1, 1]);
console.log('слева: 0 — тёмный, 1 — синий, 2 — зелёный, 3 — красный; справа: полосы видны только в окне');
`,
});

export const alphaChannelPlay = playground({
  id: 'webgl-alpha-channel-play',
  title: 'Что лежит в буфере кадра: канал альфа после смешивания на прозрачном холсте',
  env: 'webgl',
  size: [320, 100],
  code: `
const gl = canvas.getContext('webgl2');          // alpha: true и premultipliedAlpha: true — по умолчанию
${HELPERS}${QUADS}
console.log('атрибуты контекста: alpha = ' + gl.getContextAttributes().alpha + ', premultipliedAlpha = ' + gl.getContextAttributes().premultipliedAlpha);
const px = () => { const b = new Uint8Array(4); gl.readPixels(160, 50, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); return Array.from(b); };

// Рисуем красное с прозрачностью 0.5 на ПРОЗРАЧНЫЙ холст (0, 0, 0, 0) разными формулами. Смотрим на байты буфера.
function trial(name, setBlend, color) {
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND);
  setBlend();
  rect(-1, -1, 1, 1, 0, color);
  const p = px();
  // Страница складывает пиксель буфера с фоном формулой «premultiplied over»: итог = цвет + фон · (1 − альфа). Фон — белый.
  const onWhite = [0, 1, 2].map((i) => Math.min(255, Math.round(p[i] + 255 * (1 - p[3] / 255))));
  console.log(name + '\\n    буфер (' + p.join(', ') + ')  →  на белой странице (' + onWhite.join(', ') + ')');
}
// Цвет — розово-красный (1, 0.4, 0.4) с прозрачностью 0.5; на белой странице должен получиться (255, 178, 178).
trial('SRC_ALPHA, ONE_MINUS_SRC_ALPHA (одна пара на все каналы)', () => gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA), [1, 0.4, 0.4, 0.5]);
trial('blendFuncSeparate: цвет как выше, альфа ONE, ONE_MINUS_SRC_ALPHA', () => gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA), [1, 0.4, 0.4, 0.5]);
trial('цвет уже умножен на альфу: ONE, ONE_MINUS_SRC_ALPHA', () => gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA), [0.5, 0.2, 0.2, 0.5]);
trial('без смешивания: цвет (1, 0.4, 0.4) с альфой 0.5 как есть', () => gl.disable(gl.BLEND), [1, 0.4, 0.4, 0.5]);
console.log('Правильный итог на белой — (255, 178, 178). Верна не каждая строка.');
gl.clearColor(0.15, 0.16, 0.2, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
`,
});

// ───────────────────────── задачи ─────────────────────────

const GLASS_SCENE = `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${QUADS}
gl.clearColor(0, 0, 1, 1);                       // синий фон
gl.clear(gl.COLOR_BUFFER_BIT);
`;

export const glassOver = exercise({
  id: 'webgl-glass-over',
  title: 'Полупрозрачное стекло: включить смешивание',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  starter: `${GLASS_SCENE}
// Два «стекла» поверх синего фона: красное (прозрачность 0.5) слева и зелёное (прозрачность 0.25) справа.
// Сейчас они непрозрачны — альфа в цвете ни на что не влияет.
// TODO: включить смешивание и выбрать формулу «обычная прозрачность»: итог = src · α + dst · (1 − α)
rect(-0.9, -0.5, -0.1, 0.5, 0, [1, 0, 0, 0.5]);
rect(0.1, -0.5, 0.9, 0.5, 0, [0, 1, 0, 0.25]);
`,
  solution: `${GLASS_SCENE}
gl.enable(gl.BLEND);
gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
rect(-0.9, -0.5, -0.1, 0.5, 0, [1, 0, 0, 0.5]);
rect(0.1, -0.5, 0.9, 0.5, 0, [0, 1, 0, 0.25]);
`,
  tests: `${NEAR}
it('красное стекло (α = 0.5) над синим: (128, 0, 128)', () => {
  expect(nearRgb(pixel(16, 32), [128, 0, 128])).toBe(true);
});
it('зелёное стекло (α = 0.25) над синим: (0, 64, 191)', () => {
  expect(nearRgb(pixel(48, 32), [0, 64, 191])).toBe(true);
});
it('вне стёкол остаётся чистый синий фон', () => {
  expect(nearRgb(pixel(32, 5), [0, 0, 255])).toBe(true);
});
it('смешивание включено, ошибок WebGL нет', () => {
  expect(gl.isEnabled(gl.BLEND)).toBe(true);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает видеокарта без смешивания', text: 'Фрагмент шейдера возвращает цвет `(1, 0, 0, 0.5)`. Если смешивание выключено (так по умолчанию), видеокарта просто **записывает** его в буфер кадра, а канал альфа остаётся просто четвёртым числом. Красное стекло получилось сплошным красным.' },
      { title: 'Формула', text: 'Включённое смешивание считает для каждого канала: `итог = src · S + dst · D`. `src` — цвет из шейдера, `dst` — то, что уже лежит в буфере (синий фон), `S` и `D` — множители, которые выбираешь ты. Для обычной прозрачности `S = α` (альфа источника), `D = 1 − α`. Красное над синим: `(1, 0, 0) · 0.5 + (0, 0, 1) · 0.5 = (0.5, 0, 0.5)` — это байты (128, 0, 128).' },
      { title: 'Два вызова', text: '`gl.enable(gl.BLEND)` включает смешивание (по умолчанию оно выключено, `isEnabled(BLEND)` — false), а `gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)` выбирает множители. Оба вызова — до `rect`: смешивание считается в момент записи пикселя.', code: 'gl.enable(gl.BLEND);\ngl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);' },
      { title: 'Проверка на числах', text: 'Зелёное с α = 0.25: `(0, 1, 0) · 0.25 + (0, 0, 1) · 0.75 = (0, 0.25, 0.75)` — байты (0, 64, 191). Если у стекла получился сплошной цвет — не вызван `enable`; если оно стало белёсым или чёрным — перепутаны множители.' },
    ],
    mistakes: [
      'Вызвать `blendFunc`, но забыть `enable(BLEND)`: множители запомнены, а смешивание не идёт — картинка не меняется и ошибки нет.',
      'Написать `blendFunc(gl.SRC_ALPHA, gl.ONE)`: это сложение (свет), стекло станет ярче фона, а не прозрачным.',
      'Включить смешивание после `rect`: смешивание применяется в момент записи пикселя, уже нарисованное не переделать.',
    ],
  },
  hints: [
    'Смешивание по умолчанию выключено — его нужно включить отдельным вызовом, не `blendFunc`.',
    'Формула «обычной прозрачности»: src · α + dst · (1 − α). Какие это два множителя?',
    'Множитель «α источника» — `gl.SRC_ALPHA`, «единица минус α источника» — `gl.ONE_MINUS_SRC_ALPHA`.',
  ],
});

const ORDER_SCENE = `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${QUADS}
gl.enable(gl.DEPTH_TEST);
gl.enable(gl.BLEND);
gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

// Стекло: красное, прозрачность 0.5, z = −0.5 (ближе, чем стена, но дальше, чем столб).
const glass = () => rect(-0.7, -0.3, 0.3, 0.7, -0.5, [1, 0, 0, 0.5]);
// Стена: синяя, непрозрачная, z = 0.5 (дальше всех).
const wall = () => rect(-0.3, -0.7, 0.7, 0.3, 0.5, [0, 0, 1, 1]);
// Столб: жёлтый, непрозрачный, z = −0.9 (ближе всех), стоит перед стеклом.
const post = () => rect(-0.5, 0.3, -0.1, 0.6, -0.9, [1, 1, 0, 1]);
`;

export const transparentOrderBug = exercise({
  id: 'webgl-transparent-order-bug',
  title: 'Стена за стеклом исчезла',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `${ORDER_SCENE}
// Сцена: стена позади стекла, столб перед стеклом. Тест глубины включён, смешивание тоже.
// Ожидаем: сквозь стекло видна стена (красное с синим), столб закрывает стекло (жёлтый), стекло над чёрным фоном — тёмно-красное.
// Сейчас в той части, где стекло перекрывает стену, стена пропала.
glass();
post();
wall();
`,
  solution: `${ORDER_SCENE}
// Непрозрачное — первым: оно записывает глубину. Прозрачное — после всех непрозрачных: стена и столб уже в буфере,
// и стекло смешивается с тем, что за ним, а тест глубины отсекает его там, где ближе стоит столб.
post();
wall();
gl.depthMask(false);        // стекло не должно прятать за собой то, что нарисуют после него
glass();
gl.depthMask(true);
`,
  tests: `${NEAR}
it('стекло над стеной: (128, 0, 128) — красное с синим', () => {
  expect(nearRgb(pixel(32, 32), [128, 0, 128])).toBe(true);
});
it('стена вне стекла остаётся синей', () => {
  expect(nearRgb(pixel(48, 16), [0, 0, 255])).toBe(true);
});
it('стекло над чёрным фоном: (128, 0, 0)', () => {
  expect(nearRgb(pixel(12, 48), [128, 0, 0])).toBe(true);
  expect(nearRgb(pixel(12, 26), [128, 0, 0])).toBe(true);
});
it('столб ближе стекла: остаётся жёлтым, стекло его не закрашивает', () => {
  expect(nearRgb(pixel(22, 46), [255, 255, 0])).toBe(true);
});
it('тест глубины и смешивание включены, ошибок нет', () => {
  expect(gl.isEnabled(gl.DEPTH_TEST)).toBe(true);
  expect(gl.isEnabled(gl.BLEND)).toBe(true);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'В месте, где стекло лежит перед стеной, стена пропала: вместо красно-синего — красное над чёрным фоном. Столб и остальное — как надо. Ошибок WebGL нет.' },
      { title: 'Что произошло', text: 'Стекло нарисовано первым. Оно прошло тест глубины и **записало** свою глубину (−0.5) — как любой объект. Потом рисуется стена с глубиной 0.5, то есть дальше записанной. Тест `LESS` её отбрасывает: стена «за стеклом». Но смешивать стеклу было не с чем — в тот момент под ним лежал чёрный фон. Смешивание знает только то, что **уже** в буфере кадра.' },
      { title: 'Правило порядка', text: 'Сначала непрозрачные: они записывают цвет и глубину. Потом прозрачные: тест глубины отсекает их там, где ближе стоит непрозрачное, а смешивание берёт цвет того, что уже нарисовано за ними.' },
      { title: 'Исправление', text: 'Меняем порядок вызовов: `post()`, `wall()`, затем `glass()`. Дополнительно `depthMask(false)` на время прозрачных (и `depthMask(true)` после): стекло проверяет глубину, но не пишет её — так два стекла не закроют друг друга. Про сортировку самих стёкол — в тексте урока.', code: 'post();\nwall();\ngl.depthMask(false);\nglass();\ngl.depthMask(true);' },
    ],
    mistakes: [
      'Выключить тест глубины («тогда всё видно»): стекло закроет столб, который стоит перед ним.',
      'Поменять местами `wall()` и `post()` и оставить стекло первым: порядок непрозрачных не важен, важно, чтобы они все были до прозрачных.',
      'Поставить `depthMask(false)` и забыть вернуть `true`: следующий `clear(DEPTH_BUFFER_BIT)` ничего не очистит (урок 07).',
    ],
  },
  hints: [
    'В какой момент стекло записывает свою глубину в буфер? Что тогда случится со стеной, которая рисуется позже?',
    'Смешивать можно только с тем, что уже нарисовано. Что нужно нарисовать до прозрачных?',
    'Порядок: все непрозрачные, потом прозрачные. Для прозрачных удобно `gl.depthMask(false)`.',
  ],
});

const BLEND_MODES_HEAD = `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${QUADS}
`;

const DEMO_BLENDING = `
{ // ── демо для превью (тесты его не видят) ──
  try {
    gl.clearColor(0.1, 0.11, 0.14, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const modes = ['none', 'normal', 'premultiplied', 'additive', 'multiply'];
    const stripes = () => { setBlending(gl, 'none'); for (let i = 0; i < 8; i++) rect(-1, -1 + i * 0.25, 1, -0.75 + i * 0.25, 0, i % 2 ? [0.85, 0.85, 0.8, 1] : [0.25, 0.3, 0.4, 1]); };
    modes.forEach((mode, i) => {
      gl.viewport(Math.round(i * canvas.width / modes.length), 0, Math.round(canvas.width / modes.length), canvas.height);
      stripes();
      setBlending(gl, mode);
      rect(-0.6, -0.6, 0.6, 0.6, 0, mode === 'premultiplied' ? [0.4, 0.1, 0.1, 0.5] : [0.8, 0.2, 0.2, 0.5]);
    });
    console.log('режимы по порядку: ' + modes.join(', '));
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const setBlendingTask = exercise({
  id: 'webgl-set-blending',
  title: '🔧 setBlending(gl, mode): режимы смешивания и кэш состояния',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_BLENDING,
  starter: `${BLEND_MODES_HEAD}
// Мини-версия того, что делает WebGLState.setBlending в Three.js: по имени режима выставляет смешивание.
//   'none'          смешивание ВЫКЛЮЧЕНО (gl.disable(BLEND))
//   'normal'        src · α + dst · (1 − α); для канала альфа — src.a + dst.a · (1 − src.a)
//   'premultiplied' цвет из шейдера уже умножен на α: src + dst · (1 − α) (для альфы так же)
//   'additive'      свет: src · α + dst; альфа остаётся как есть (src.a + dst.a)
//   'multiply'      цвет · цвет фона: src · dst; альфа фона не меняется
// Неизвестный режим — throw new Error(...).
// Кэш: если режим тот же, что в прошлый вызов, НЕ вызывать gl.enable / disable / blend* вообще (в новом контексте
// смешивание выключено — это режим 'none'). Для normal/premultiplied/additive/multiply используй blendFuncSeparate
// (отдельно для цвета и альфы) — так в Three.js.
let current = 'none';

function setBlending(gl, mode) {
  // TODO
}
`,
  solution: `${BLEND_MODES_HEAD}
const FACTORS = {
  normal: ['SRC_ALPHA', 'ONE_MINUS_SRC_ALPHA', 'ONE', 'ONE_MINUS_SRC_ALPHA'],
  premultiplied: ['ONE', 'ONE_MINUS_SRC_ALPHA', 'ONE', 'ONE_MINUS_SRC_ALPHA'],
  additive: ['SRC_ALPHA', 'ONE', 'ONE', 'ONE'],
  multiply: ['DST_COLOR', 'ZERO', 'ZERO', 'ONE'],
};
let current = 'none';

function setBlending(gl, mode) {
  if (mode === current) return;                               // кэш: состояние уже такое — ни одного вызова gl
  if (mode !== 'none' && !FACTORS[mode]) throw new Error('неизвестный режим смешивания: ' + mode);
  if (mode === 'none') {
    gl.disable(gl.BLEND);
  } else {
    if (current === 'none') gl.enable(gl.BLEND);              // включаем только при переходе из «выключено»
    gl.blendFuncSeparate(...FACTORS[mode].map((name) => gl[name]));
  }
  current = mode;
}
`,
  tests: `${NEAR}
// Каждый режим: заливаем фон bg, рисуем на весь холст цвет src, читаем центр.
const over = (mode, bg, src) => {
  gl.clearColor(bg[0], bg[1], bg[2], bg[3]);
  gl.clear(gl.COLOR_BUFFER_BIT);
  setBlending(gl, mode);
  rect(-1, -1, 1, 1, 0, src);
  return pixel(32, 32);
};
it("'normal': красное α = 0.5 над синим → (128, 0, 128), альфа буфера 255", () => {
  const p = over('normal', [0, 0, 1, 1], [1, 0, 0, 0.5]);
  expect(nearRgb(p, [128, 0, 128])).toBe(true);
  expect(p[3]).toBeGreaterThan(250);
});
it("'premultiplied': цвет (0.5, 0, 0) уже умножен на α = 0.5 → (128, 0, 128)", () => {
  expect(nearRgb(over('premultiplied', [0, 0, 1, 1], [0.5, 0, 0, 0.5]), [128, 0, 128])).toBe(true);
});
it("'additive': красное α = 0.5 прибавляется к синему → (128, 0, 255)", () => {
  expect(nearRgb(over('additive', [0, 0, 1, 1], [1, 0, 0, 0.5]), [128, 0, 255])).toBe(true);
});
it("'multiply': (0.5, 0.5, 1) · фон (0.8, 0.4, 1) → (102, 51, 255), альфа фона цела", () => {
  const p = over('multiply', [0.8, 0.4, 1, 1], [0.5, 0.5, 1, 1]);
  expect(nearRgb(p, [102, 51, 255])).toBe(true);
  expect(p[3]).toBeGreaterThan(250);
});
it("'none': цвет просто записывается → (255, 0, 0)", () => {
  expect(nearRgb(over('none', [0, 0, 1, 1], [1, 0, 0, 0.5]), [255, 0, 0])).toBe(true);
  expect(gl.isEnabled(gl.BLEND)).toBe(false);
});
it('режимы переключаются в любом порядке', () => {
  expect(nearRgb(over('additive', [0, 0, 1, 1], [1, 0, 0, 0.5]), [128, 0, 255])).toBe(true);
  expect(nearRgb(over('normal', [0, 0, 1, 1], [1, 0, 0, 0.5]), [128, 0, 128])).toBe(true);
  expect(gl.isEnabled(gl.BLEND)).toBe(true);
});
it('тот же режим два раза подряд — ни одного вызова enable, disable, blendFunc*', () => {
  setBlending(gl, 'additive');
  const count = () => glCalls().filter((c) => ['enable', 'disable', 'blendFunc', 'blendFuncSeparate', 'blendEquation', 'blendEquationSeparate'].includes(c.name)).length;
  const before = count();
  setBlending(gl, 'additive');
  setBlending(gl, 'additive');
  expect(count()).toBe(before);
});
it('при смене режима включённое смешивание не включают второй раз', () => {
  setBlending(gl, 'normal');
  const enables = () => glCalls('enable').filter((c) => c.args.includes('BLEND')).length;
  const before = enables();
  setBlending(gl, 'multiply');
  setBlending(gl, 'premultiplied');
  expect(enables()).toBe(before);
});
it('неизвестный режим — исключение, состояние не испорчено', () => {
  setBlending(gl, 'normal');
  expect(() => setBlending(gl, 'plasma')).toThrow();
  expect(nearRgb(over('normal', [0, 0, 1, 1], [1, 0, 0, 0.5]), [128, 0, 128])).toBe(true);
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем кэш', text: 'Каждый вызов `gl.*` проходит через слой валидации браузера и дальше — в процесс видеокарты. Сто объектов с одним материалом не должны сто раз выставлять одни и те же множители. Three.js (`WebGLState`) хранит `currentBlending`, `currentBlendSrc`… и вызывает `gl` только при отличии. Здесь кэш — одна переменная `current` с именем режима.' },
      { title: 'Таблица режимов', text: 'Каждый режим — четвёрка множителей `blendFuncSeparate(srcRGB, dstRGB, srcA, dstA)`: отдельно для цвета и для альфы. `normal` — `SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ONE, ONE_MINUS_SRC_ALPHA`; `premultiplied` — `ONE, ONE_MINUS_SRC_ALPHA` для обоих; `additive` — `SRC_ALPHA, ONE`; `multiply` — `DST_COLOR, ZERO`. Таблицу удобно держать объектом, а вызов — один.', code: "const FACTORS = {\n  normal: ['SRC_ALPHA', 'ONE_MINUS_SRC_ALPHA', 'ONE', 'ONE_MINUS_SRC_ALPHA'],\n  // ...\n};" },
      { title: 'Включение и выключение', text: '`enable(BLEND)` нужен только при переходе из `none`; из `normal` в `additive` смешивание остаётся включённым — достаточно сменить множители. `none` — это `disable(BLEND)`, множители при этом не трогаем (они не действуют). Неизвестное имя проверяем **до** любых вызовов, чтобы исключение не оставило состояние наполовину изменённым.' },
      { title: 'Запись в current', text: '`current = mode` — в самом конце, когда все вызовы прошли. Если порядок перепутать, после исключения кэш скажет «режим уже стоит», а на самом деле он не выставлен.' },
    ],
    mistakes: [
      'Проверять кэш после вызовов `gl`: смысл кэша — не вызывать `gl` вообще.',
      'Вызывать `enable(BLEND)` при каждой смене режима: лишний вызов, а тест на счёт вызовов это ловит.',
      'Использовать `blendFunc` для `normal` и `premultiplied`: канал альфа считается теми же множителями, и на прозрачном холсте альфа получится α² (см. раздел про `premultipliedAlpha` и задачу `alphaChannelBug`).',
    ],
  },
  hints: [
    'Нужны две вещи: таблица множителей по режимам и переменная `current`. Что делать, если `mode === current`?',
    '`gl.blendFuncSeparate(srcRGB, dstRGB, srcAlpha, dstAlpha)` принимает четыре числа-константы: удобно хранить имена и брать `gl[name]`.',
    '`enable` нужен только при переходе `none → любой другой`; `disable` — при переходе в `none`. Что записать в `current` и когда?',
  ],
});

const DECAL_SCENE = `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${QUADS}
gl.enable(gl.DEPTH_TEST);                         // depthFunc по умолчанию LESS
gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

const ROAD = [0.3, 0.3, 0.35, 1], MARK = [1, 0.8, 0, 1], POLE = [0.2, 0.8, 0.2, 1], FAR = [0.2, 0.2, 1, 1];
`;

export const polygonOffsetBug = exercise({
  id: 'webgl-polygon-offset-bug',
  title: 'Разметка на шоссе не видна',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `${DECAL_SCENE}
// Шоссе (серое) и разметка (жёлтая полоса) лежат в одной плоскости: у обоих z = 0.3.
rect(-0.9, -0.9, 0.9, 0.9, 0.3, ROAD);
rect(-0.5, 0.3, 0.5, 0.6, 0, POLE);                 // столб СТОИТ ПЕРЕД дорогой (z = 0, ближе) и перекрывает часть полосы
rect(-0.1, -0.9, 0.1, 0.9, 0.3, MARK);              // разметка — должна быть видна, но её нет
rect(-0.3, -0.7, 0.3, -0.4, 0.6, FAR);              // а этот синий прямоугольник уходит ЗА дорогу (z = 0.6): его видно быть не должно
// Починить через polygonOffset: разметка должна «выиграть» у дороги, но проиграть столбу и выиграть у дальнего.
// depthFunc не менять и тест глубины не выключать.
`,
  solution: `${DECAL_SCENE}
rect(-0.9, -0.9, 0.9, 0.9, 0.3, ROAD);
rect(-0.5, 0.3, 0.5, 0.6, 0, POLE);
gl.enable(gl.POLYGON_OFFSET_FILL);                  // по умолчанию выключено, и без этого polygonOffset ничего не делает
gl.polygonOffset(-1, -1);                           // factor и units отрицательные: сдвиг ближе к камере
rect(-0.1, -0.9, 0.1, 0.9, 0.3, MARK);
gl.disable(gl.POLYGON_OFFSET_FILL);                 // сдвиг — только разметке
rect(-0.3, -0.7, 0.3, -0.4, 0.6, FAR);
`,
  tests: `${NEAR}
const WANT_MARK = [255, 204, 0], WANT_ROAD = [77, 77, 89], WANT_POLE = [51, 204, 51];
it('разметка видна на шоссе', () => {
  expect(nearRgb(pixel(32, 25), WANT_MARK)).toBe(true);
  expect(nearRgb(pixel(32, 56), WANT_MARK)).toBe(true);
});
it('шоссе вокруг разметки осталось серым', () => {
  expect(nearRgb(pixel(10, 32), WANT_ROAD)).toBe(true);
  expect(nearRgb(pixel(48, 20), WANT_ROAD)).toBe(true);
});
it('столб перед дорогой закрывает разметку', () => {
  expect(nearRgb(pixel(32, 47), WANT_POLE)).toBe(true);
});
it('прямоугольник за дорогой закрыт разметкой (смещение — крошечное, не «поверх всего»)', () => {
  expect(nearRgb(pixel(32, 14), WANT_MARK)).toBe(true);
});
it('использован polygonOffset вместе с POLYGON_OFFSET_FILL, depthFunc не менялся', () => {
  expect(glCalls('polygonOffset').length).toBeGreaterThan(0);
  expect(glCalls('enable').some((c) => c.args.includes('POLYGON_OFFSET_FILL'))).toBe(true);
  expect(gl.getParameter(gl.DEPTH_FUNC)).toBe(gl.LESS);
  expect(gl.isEnabled(gl.DEPTH_TEST)).toBe(true);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'Разметка нарисована, ошибок нет, а на экране — только серое шоссе. Разметка и шоссе лежат в одной плоскости: у всех вершин `z = 0.3`.' },
      { title: 'Почему разметка проигрывает', text: 'Шоссе уже записало в буфер глубины значение для `z = 0.3`. Фрагмент разметки приносит **то же** значение. Тест `LESS` пропускает только «строго меньше» — «равно» не проходит, фрагмент отброшен. При `LEQUAL` равные проходили бы, но у разных вершин глубина после округления до 24 бит «шумит»: где-то на единицу меньше, где-то больше — разметка мерцала бы полосами (песочница с шоссе).' },
      { title: 'polygonOffset', text: '`gl.polygonOffset(factor, units)` добавляет к глубине каждого фрагмента `factor · (наклон полигона) + units · (наименьший шаг буфера глубины)`; отрицательные числа — ближе к камере. Так разметка приподнимается на «одну ступеньку» глубины и выигрывает у шоссе, но столб (глубина 0 вместо 0.3) остаётся выигрывающим, а далёкий синий прямоугольник (0.6) всё так же проигрывает.' },
      { title: 'Два вызова и один сброс', text: 'Смещение включается **отдельно**: `gl.enable(gl.POLYGON_OFFSET_FILL)` (по умолчанию выключено, `polygonOffset` без него ничего не делает). Включаем перед разметкой и выключаем сразу после: если смещение оставить для всех, шоссе тоже сдвинется на то же число — и равенство вернётся.', code: 'gl.enable(gl.POLYGON_OFFSET_FILL);\ngl.polygonOffset(-1, -1);\nrect(/* разметка */);\ngl.disable(gl.POLYGON_OFFSET_FILL);' },
    ],
    mistakes: [
      'Поставить `gl.depthFunc(gl.ALWAYS)` или выключить тест глубины: разметка появится, но синий прямоугольник тоже окажется поверх дороги, а столб — под разметкой.',
      'Вызвать `polygonOffset(-1, -1)`, но не `enable(POLYGON_OFFSET_FILL)`: ничего не меняется.',
      'Включить смещение и для шоссе: оба фрагмента сдвигаются одинаково и снова равны.',
      'Поставить положительное смещение: разметка уедет **дальше** шоссе и проиграет ещё надёжнее.',
    ],
  },
  hints: [
    'Что делает тест `LESS`, когда глубина фрагмента РАВНА записанной?',
    'У `gl.polygonOffset(factor, units)` отрицательные значения двигают ближе к камере. Нужен ещё один вызов, который включает действие смещения.',
    'Включи `POLYGON_OFFSET_FILL` только на время рисования разметки.',
  ],
});

const OUTLINE_SCENE = `
const gl = canvas.getContext('webgl2', { antialias: false, stencil: true });   // буфер трафарета: без этого атрибута его нет
${HELPERS}${QUADS}
const BLUE = [0, 0, 1, 1], RED = [1, 0, 0, 1];

// Квадрат со стороной 0.8 · scale вокруг центра холста.
function shape(scale, color) {
  rect(-0.4 * scale, -0.4 * scale, 0.4 * scale, 0.4 * scale, 0, color);
}

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
`;

export const stencilOutline = exercise({
  id: 'webgl-stencil-outline',
  title: 'Обводка предмета трафаретом',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  starter: `${OUTLINE_SCENE}
// Нужна красная обводка вокруг синего квадрата — кольцо шириной в «0.12» сверху, снизу и по бокам.
// Приём: 1) нарисовать предмет и записать в трафарет единицы в его пикселях;
//        2) нарисовать тот же предмет крупнее (scale = 1.3) красным, пропуская пиксели, где в трафарете уже единица.
// TODO: включить трафарет и настроить stencilFunc / stencilOp для обоих проходов.
shape(1, BLUE);
`,
  solution: `${OUTLINE_SCENE}
gl.enable(gl.STENCIL_TEST);
// Проход 1: тест всегда проходит, при успехе в трафарет пишется ref = 1.
gl.stencilFunc(gl.ALWAYS, 1, 0xff);
gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
shape(1, BLUE);
// Проход 2: пройдут только пиксели, где в трафарете НЕ единица — то есть вне предмета. Операция KEEP: трафарет не меняется.
gl.stencilFunc(gl.NOTEQUAL, 1, 0xff);
shape(1.3, RED);
gl.disable(gl.STENCIL_TEST);
`,
  tests: `${NEAR}
it('предмет синий, обводка не закрасила его середину и углы', () => {
  expect(nearRgb(pixel(32, 32), [0, 0, 255])).toBe(true);
  expect(nearRgb(pixel(22, 22), [0, 0, 255])).toBe(true);
  expect(nearRgb(pixel(42, 42), [0, 0, 255])).toBe(true);
});
it('вокруг предмета красное кольцо: сбоку, сверху и в углу', () => {
  expect(nearRgb(pixel(47, 32), [255, 0, 0])).toBe(true);
  expect(nearRgb(pixel(17, 32), [255, 0, 0])).toBe(true);
  expect(nearRgb(pixel(32, 47), [255, 0, 0])).toBe(true);
  expect(nearRgb(pixel(47, 47), [255, 0, 0])).toBe(true);
});
it('за кольцом — чёрный фон', () => {
  expect(nearRgb(pixel(52, 32), [0, 0, 0])).toBe(true);
  expect(nearRgb(pixel(5, 5), [0, 0, 0])).toBe(true);
});
it('использован трафарет, ошибок WebGL нет', () => {
  expect(glCalls('enable').some((c) => c.args.includes('STENCIL_TEST'))).toBe(true);
  expect(glCalls('stencilFunc').length).toBeGreaterThan(0);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Буфер трафарета — ещё один «слой» буфера кадра: на каждый пиксель одно целое число (у нас 8 бит: 0…255). Тест трафарета сравнивает число пикселя с эталоном `ref` и решает, рисовать ли фрагмент. Обводка — классический пример: предмет записывает единицы «где он есть», а увеличенная копия рисуется только там, где единиц нет.' },
      { title: 'Включение', text: 'Буфер трафарета есть только у контекста, созданного с `{ stencil: true }` (в заготовке это уже сделано), а сам тест по умолчанию выключен: `gl.enable(gl.STENCIL_TEST)`.' },
      { title: 'Проход 1: записать', text: '`stencilFunc(ALWAYS, 1, 0xff)` — тест всегда проходит; `stencilOp(KEEP, KEEP, REPLACE)` — три действия: если не прошёл трафарет → оставить, если не прошла глубина → оставить, если прошло всё → **заменить на `ref`** (1). Цвет пишется как обычно: предмет синий.', code: 'gl.stencilFunc(gl.ALWAYS, 1, 0xff);\ngl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);' },
      { title: 'Проход 2: пропустить занятое', text: '`stencilFunc(NOTEQUAL, 1, 0xff)` — фрагмент проходит, если число в трафарете **не равно** 1. Внутри предмета там 1 — красное не рисуется; вокруг там 0 — рисуется кольцо. Операции остаются `KEEP`: трафарет во втором проходе не меняется, поэтому `stencilMask(0)` не нужен.', code: 'gl.stencilFunc(gl.NOTEQUAL, 1, 0xff);\nshape(1.3, RED);' },
    ],
    mistakes: [
      'Создать контекст без `{ stencil: true }`: `STENCIL_BITS` = 0, `enable(STENCIL_TEST)` проходит без ошибки, а тест трафарета **всегда успешен** — обводка закрасит предмет.',
      'Забыть `gl.clear(... | gl.STENCIL_BUFFER_BIT)` в начале кадра: единицы прошлого кадра останутся (как с забытой очисткой глубины).',
      'Нарисовать обводку **первой** и предмет поверх: картинка получится, но это обход, а не трафарет, и он ломается у прозрачных или пустых внутри предметов.',
    ],
  },
  hints: [
    'Первый проход должен записать в трафарет «единицу» там, где нарисован предмет. Какая операция в `stencilOp` записывает значение `ref`?',
    'Второй проход должен пропустить пиксели, где в трафарете единица. Какая функция сравнения подходит?',
    'Трафарет по умолчанию выключен: нужен `gl.enable(gl.STENCIL_TEST)`.',
  ],
});

const ALPHA_SCENE = `
const gl = canvas.getContext('webgl2', { antialias: false });           // alpha: true, premultipliedAlpha: true — по умолчанию
${HELPERS}${QUADS}
gl.clearColor(0, 0, 0, 0);                                              // прозрачный холст: страница видна сквозь него
gl.clear(gl.COLOR_BUFFER_BIT);
gl.enable(gl.BLEND);
`;

export const alphaChannelBug = exercise({
  id: 'webgl-alpha-channel-bug',
  title: 'Полупрозрачный спрайт на странице бледнеет',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `${ALPHA_SCENE}
gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
// Два красных стекла с прозрачностью 0.5 на прозрачном холсте. Левое — одно, в середине они перекрываются.
// Страница под холстом белая. Ожидаем в буфере: левое (128, 0, 0, 128), в перекрытии (191, 0, 0, 191).
rect(-0.9, -0.5, 0.2, 0.5, 0, [1, 0, 0, 0.5]);
rect(-0.2, -0.5, 0.9, 0.5, 0, [1, 0, 0, 0.5]);
`,
  solution: `${ALPHA_SCENE}
// Для цвета — обычная прозрачность, для канала альфа — «накопить непрозрачность»: src.a + dst.a · (1 − src.a).
gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
rect(-0.9, -0.5, 0.2, 0.5, 0, [1, 0, 0, 0.5]);
rect(-0.2, -0.5, 0.9, 0.5, 0, [1, 0, 0, 0.5]);
`,
  tests: `${NEAR}
it('одно стекло: в буфере (128, 0, 0, 128)', () => {
  expect(near(pixel(8, 32), [128, 0, 0, 128])).toBe(true);
  expect(near(pixel(56, 32), [128, 0, 0, 128])).toBe(true);
});
it('перекрытие: (191, 0, 0, 191) — непрозрачность накапливается: 0.5 + 0.5 · 0.5 = 0.75', () => {
  expect(near(pixel(32, 32), [191, 0, 0, 191])).toBe(true);
});
it('на белой странице левое стекло — светло-красное (255, 127, 127)', () => {
  const p = pixel(8, 32);
  const onWhite = [0, 1, 2].map((i) => p[i] + (255 - p[3]));
  expect(near(onWhite, [255, 127, 127])).toBe(true);
});
it('вне стёкол холст остаётся прозрачным (0, 0, 0, 0)', () => {
  expect(near(pixel(32, 5), [0, 0, 0, 0])).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'Прозрачный холст, на нём полупрозрачные спрайты. Цвета в буфере правильные, а на странице спрайты бледные и светлее, чем должны. Ошибок нет.' },
      { title: 'Что лежит в буфере', text: 'Страница складывает холст с фоном формулой «источник + фон · (1 − альфа холста)» — холст считается **уже умноженным на альфу** (`premultipliedAlpha: true`). Значит, в канале альфа буфера должна быть честная итоговая непрозрачность. `blendFunc(SRC_ALPHA, ONE_MINUS_SRC_ALPHA)` применяет **одну пару множителей ко всем четырём каналам**, и к альфе тоже: `0.5 · 0.5 + 0 · 0.5 = 0.25`, а должно быть 0.5. Пиксель (128, 0, 0, 64): на белом `(128 + 191, 191, 191)` → (255, 191, 191) вместо (255, 127, 127).' },
      { title: 'Исправление 1: раздельные множители', text: '`blendFuncSeparate(srcRGB, dstRGB, srcA, dstA)`: для цвета оставляем `SRC_ALPHA, ONE_MINUS_SRC_ALPHA`, для альфы берём `ONE, ONE_MINUS_SRC_ALPHA` — `src.a · 1 + dst.a · (1 − src.a)`. Первое стекло: 0.5 + 0 = 0.5; перекрытие: 0.5 + 0.5 · 0.5 = 0.75 (байт 191). Так делает и Three.js.', code: 'gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA,\n                     gl.ONE, gl.ONE_MINUS_SRC_ALPHA);' },
      { title: 'Исправление 2: предумноженный цвет', text: 'Второй путь: шейдер возвращает цвет уже умноженным на альфу — `(0.5, 0, 0, 0.5)` — и тогда одна пара `blendFunc(ONE, ONE_MINUS_SRC_ALPHA)` верна для всех каналов. Это формат `premultipliedAlpha` в Three.js и «правильный» формат для текстур с альфой (раздел про предумноженную альфу).' },
    ],
    mistakes: [
      'Чинить, создав контекст с `{ alpha: false }`: холст станет непрозрачным (под ним чёрный, а не страница), баг скрыт, но не исправлен.',
      'Ставить `premultipliedAlpha: false` в `getContext`: страница начнёт считать иначе, но буфер останется неверным — результат зависит от браузера и фона.',
      'Проверять результат на тёмном фоне: при чёрной странице ошибка в альфе почти незаметна — баг виден на светлых страницах.',
    ],
  },
  hints: [
    'Смотри на **четвёртое** число пикселя (канал альфа). Какая формула смешивания к нему применяется сейчас?',
    '`blendFunc` задаёт одну пару множителей для всех каналов. Есть вызов с четырьмя аргументами, где цвет и альфа отдельно.',
    'Для альфы хочется «накопить непрозрачность»: src.a · 1 + dst.a · (1 − src.a). Какие это множители?',
  ],
});

// ───────────────────────── квизы ─────────────────────────

export const depthPrecisionQuiz = quiz({
  id: 'webgl-depth-precision-quiz',
  level: 'M',
  question: 'Дальний горизонт мерцает: два слоя на расстоянии 90 м, между ними 1 см, а матрица проекции построена с near = 0.01, far = 100. Что поможет сильнее всего?',
  options: [
    { text: 'Поднять near до 0.1 или 1, если сцена вблизи это позволяет', correct: true, explain: 'Точность глубины определяется отношением far / near, а не far: у near = 0.01 шаг глубины на 90 м — около 5 см, у near = 0.1 — около 5 мм, у near = 1 — около 0.5 мм (24 бита; расчёт в тексте урока). Больше всего шагов буфера у ближней плоскости — далёкие слои делят остатки.' },
    { text: 'Уменьшить far с 100 до 50', explain: 'far почти ничего не даёт: в формуле шага стоит (far − near) / far, а при near много меньше far оно почти равно 1. Главный рычаг — near.' },
    { text: 'Включить `LEQUAL` вместо `LESS`', explain: '`LEQUAL` решает только случай точно равной глубины. Слои в 1 см получают разные, но слишком близкие значения — после округления до 24 бит они совпадают или меняются местами случайно.' },
    { text: 'Попросить у холста 32-битный буфер глубины', explain: 'У холста формат выбирает браузер: атрибут контекста `depth` — только «есть или нет» (Chrome: `DEPTH_BITS` = 24). Свой формат (`DEPTH_COMPONENT32F`) можно взять только у renderbuffer в своём framebuffer (урок 09).' },
  ],
});

export const blendOrderQuiz = quiz({
  id: 'webgl-blend-order-quiz',
  level: 'M',
  question: 'Чёрный холст. Красное (1, 0, 0) с α = 0.5 рисуют первым, зелёное (0, 1, 0) с α = 0.5 — вторым, формула `SRC_ALPHA, ONE_MINUS_SRC_ALPHA`. Какой цвет в пикселе, где они перекрылись?',
  options: [
    { text: '(0.25, 0.5, 0), байты (64, 128, 0): зелёное сверху', correct: true, explain: 'После красного: (0.5, 0, 0). Зелёное: `(0, 1, 0) · 0.5 + (0.5, 0, 0) · 0.5 = (0.25, 0.5, 0)`. Поменяй порядок — получится (0.5, 0.25, 0): сверху красное. Проверено в Chrome: (64, 128, 0) и (128, 64, 0).' },
    { text: '(0.5, 0.5, 0), байты (128, 128, 0): порядок не важен', explain: 'Порядок важен: формула «обычной прозрачности» не коммутативна — то, что нарисовано позже, весит больше (α против 1 − α). Не зависит от порядка только сложение (`ONE, ONE`) и умножение.' },
    { text: '(1, 1, 0): цвета складываются', explain: 'Складываются только при `blendFunc(ONE, ONE)`. У `SRC_ALPHA, ONE_MINUS_SRC_ALPHA` уже накопленное ослабляется на (1 − α).' },
  ],
});

export const stencilCountQuiz = quiz({
  id: 'webgl-stencil-count-quiz',
  level: 'M',
  question: 'Трафарет очищен нулём. Три полностью перекрывающихся квадрата рисуют с `stencilFunc(ALWAYS, 0, 0xff)` и `stencilOp(KEEP, KEEP, INCR)`; тест глубины выключен. Что в трафарете в общем пикселе?',
  options: [
    { text: '3: каждый квадрат при успехе прибавляет единицу', correct: true, explain: 'Третий аргумент `stencilOp` — действие при прохождении всех тестов. `INCR` прибавляет 1 (с насыщением на 255; `INCR_WRAP` по кругу). Проверено в Chrome: три слоя — 3, 256 слоёв — `INCR` остаётся 255, `INCR_WRAP` — 0.' },
    { text: '0: `ref` равен 0, и трафарет не меняется', explain: '`ref` участвует в сравнении (`ALWAYS` его игнорирует) и в операции `REPLACE`; `INCR` его не использует — просто прибавляет 1 к тому, что в буфере.' },
    { text: '1: трафарет записывает только факт «нарисовано»', explain: 'Так работает `REPLACE` с ref = 1. `INCR` считает, сколько раз рисовали — на этом основан подсчёт перекрытий и теней в стенсил-алгоритмах.' },
  ],
});

export const premultQuiz = quiz({
  id: 'webgl-premult-quiz',
  level: 'S',
  question: 'Контекст с `premultipliedAlpha: true` (по умолчанию). В буфере пиксель (128, 0, 0, 128). Страница белая. Какого цвета пиксель на экране?',
  options: [
    { text: 'Светло-красный (255, 127, 127)', correct: true, explain: 'Предумноженная формула: итог = цвет + фон · (1 − α) = (128, 0, 0) + (255, 255, 255) · 0.5 = (255, 127.5, 127.5). Цвет в буфере уже «ослаблен» на α, поэтому его не умножают второй раз. Проверено в Chrome (`drawImage` холста на белое).' },
    { text: 'Тёмно-красный (128, 0, 0)', explain: 'Так выглядел бы буфер на чёрной странице: (128, 0, 0) + (0, 0, 0) · 0.5.' },
    { text: 'Бледно-розовый (191, 127, 127)', explain: 'Это результат формулы `цвет · α + фон · (1 − α)`, которую применяют при `premultipliedAlpha: false`: (128 · 0.5 + 127.5, …). Проверено в Chrome: у непредумноженного холста пиксель (128, 0, 0, 128) даёт (191, 127, 127).' },
  ],
});
