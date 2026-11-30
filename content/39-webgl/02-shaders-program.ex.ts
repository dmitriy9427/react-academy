import { exercise, playground, quiz } from '../../src/data/types';

// ───────────────────────── общие куски кода ─────────────────────────

/** compileShader + createProgram — то, что ученик пишет в задачах 1–2; дальше даётся готовым. */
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
  gl.deleteShader(vs); // программа держит шейдеры сама: удалятся вместе с ней
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error('LINK: ' + log.trim());
  }
  return program;
}
`;

/** Треугольник без буферов: координаты вершин зашиты в шейдер, номер вершины — gl_VertexID. */
const VS_TRIANGLE = `\`#version 300 es
const vec2 POS[3] = vec2[3](vec2(-0.5, -0.5), vec2(0.5, -0.5), vec2(0.0, 0.5));
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}\``;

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

const DEMO_COMPILE = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  const good = '#version 300 es\\nprecision highp float;\\nout vec4 c;\\nvoid main() { c = vec4(1.0); }';
  const bad = '#version 300 es\\nprecision highp float;\\nout vec4 c;\\nvoid main() { c = vec4(foo); }';
  let goodOk = false, badMessage = 'исключения нет';
  try { goodOk = gl.getShaderParameter(compileShader(gl, gl.FRAGMENT_SHADER, good), gl.COMPILE_STATUS) === true; }
  catch (e) { console.log('правильный шейдер → исключение:', e.message); }
  try { compileShader(gl, gl.FRAGMENT_SHADER, bad); } catch (e) { badMessage = e.message; }
  console.log('правильный шейдер скомпилирован:', goodOk);
  console.log('шейдер с опечаткой →', badMessage);
  showResult(goodOk && /^FRAGMENT_SHADER: ERROR: 0:4/.test(badMessage), 'правильный компилируется, с ошибкой — исключение с логом');
}`;

const DEMO_CREATE_PROGRAM = `
{ // ── демо для превью (тесты его не видят) ──
  // Фон — итог проверок (тёмно-зелёный: всё по требованиям, тёмно-красный: нет), треугольник — рабочая пара.
  const VS = '#version 300 es\\nconst vec2 P[3] = vec2[3](vec2(-0.6, -0.6), vec2(0.6, -0.6), vec2(0.0, 0.6));\\nvoid main() { gl_Position = vec4(P[gl_VertexID], 0.0, 1.0); }';
  const FS = '#version 300 es\\nprecision highp float;\\nout vec4 c;\\nvoid main() { c = vec4(1.0, 0.6, 0.2, 1.0); }';
  const FS_IN4 = '#version 300 es\\nprecision highp float;\\nin vec4 vColor;\\nout vec4 c;\\nvoid main() { c = vColor; }';
  const VS_OUT3 = '#version 300 es\\nout vec3 vColor;\\nvoid main() { vColor = vec3(1.0); gl_Position = vec4(0.0); }';
  let program = null, shadersDeleted = false, linkMessage = 'исключения нет';
  try {
    program = createProgram(gl, VS, FS);
    const attached = gl.getAttachedShaders(program) || [];
    shadersDeleted = attached.length === 2 && attached.every((s) => gl.getShaderParameter(s, gl.DELETE_STATUS));
    console.log('рабочая пара → треугольник; шейдеры помечены на удаление:', shadersDeleted, '(ждём true)');
  } catch (e) { console.log('рабочая пара → исключение:', e.message); }
  try {
    const p = createProgram(gl, VS_OUT3, FS_IN4);
    console.log('vec3 → vec4: исключения нет, LINK_STATUS =', gl.getProgramParameter(p, gl.LINK_STATUS), '(ждём исключение LINK: …)');
  } catch (e) { linkMessage = e.message; console.log('vec3 → vec4 →', e.message); }
  const ok = program !== null && shadersDeleted && /^LINK: /.test(linkMessage);
  console.log((ok ? '✓ ' : '✗ ') + 'программа собрана, шейдеры удалены, ошибка линковки — исключение LINK: …');
  gl.clearColor(ok ? 0.1 : 0.4, ok ? 0.35 : 0.08, ok ? 0.15 : 0.08, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  if (program) { gl.useProgram(program); gl.drawArrays(gl.TRIANGLES, 0, 3); }
}`;

const DEMO_PROGRAM_INFO = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    const p = createProgram(gl,
      '#version 300 es\\nin vec3 aPosition;\\nin vec2 aUv;\\nuniform mat4 uMvp;\\nout vec2 vUv;\\nvoid main() { vUv = aUv; gl_Position = uMvp * vec4(aPosition, 1.0); }',
      '#version 300 es\\nprecision highp float;\\nin vec2 vUv;\\nuniform sampler2D uTex;\\nuniform vec3 uLights[4];\\nout vec4 c;\\nvoid main() { c = texture(uTex, vUv) * vec4(uLights[0] + uLights[3], 1.0); }');
    const info = programInfo(gl, p);
    const attributes = JSON.stringify(info.attributes), uniforms = JSON.stringify(info.uniforms);
    const wantAttributes = JSON.stringify([
      { name: 'aPosition', location: gl.getAttribLocation(p, 'aPosition'), type: 'vec3' },
      { name: 'aUv', location: gl.getAttribLocation(p, 'aUv'), type: 'vec2' },
    ]);
    const wantUniforms = JSON.stringify([
      { name: 'uLights', type: 'vec3', size: 4 }, { name: 'uMvp', type: 'mat4', size: 1 }, { name: 'uTex', type: 'sampler2D', size: 1 },
    ]);
    console.log('attributes:', attributes);
    console.log('   ждём:', wantAttributes);
    console.log('uniforms:', uniforms);
    console.log('   ждём:', wantUniforms);
    showResult(attributes === wantAttributes && uniforms === wantUniforms, 'атрибуты и uniform — как в программе');
  } catch (e) { showResult(false, 'ошибка: ' + e.message); }
}`;

const DEMO_BIND_LOCATIONS = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    const p = linkWithLocations(gl,
      '#version 300 es\\nin vec2 aPosition;\\nin vec3 aColor;\\nout vec3 v;\\nvoid main() { v = aColor; gl_Position = vec4(aPosition, 0.0, 1.0); }',
      '#version 300 es\\nprecision highp float;\\nin vec3 v;\\nout vec4 c;\\nvoid main() { c = vec4(v, 1.0); }',
      { aPosition: 5, aColor: 3 });
    const got = { aPosition: gl.getAttribLocation(p, 'aPosition'), aColor: gl.getAttribLocation(p, 'aColor') };
    console.log('просили { aPosition: 5, aColor: 3 }, получили', JSON.stringify(got));
    showResult(got.aPosition === 5 && got.aColor === 3, 'номера атрибутов — те, что просили');
  } catch (e) { showResult(false, 'исключение: ' + e.message); }
}`;

const DEMO_EXPLAIN_LOG = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  const source = '#version 300 es\\nprecision highp float;\\nout vec4 c;\\nvoid main() {\\n  float k = 1;\\n  c = vec4(colr, k);\\n}';
  const s = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  try {
    const text = String(explainShaderLog(source, gl.getShaderInfoLog(s)));
    console.log(text);
    showResult(/ошибка в строке 5: /.test(text) && text.includes('> 5 |   float k = 1;') && text.includes('> 6 |   c = vec4(colr, k);'),
      'у каждой ошибки — заголовок «ошибка в строке N» и строки исходника с меткой >');
  } catch (e) { showResult(false, 'ошибка: ' + e.message); }
}`

export const firstProgram = playground({
  id: 'webgl-first-program',
  title: 'Первая программа: два шейдера, линковка и треугольник без единого буфера',
  env: 'webgl',
  size: [320, 200],
  code: `
const gl = canvas.getContext('webgl2');

// 1. Исходники — обычные строки. #version 300 es — САМАЯ первая строка (сразу после обратной кавычки).
const vsSource = \`#version 300 es
// Координаты трёх вершин прямо в шейдере. gl_VertexID — номер вершины: 0, 1, 2.
const vec2 POS[3] = vec2[3](vec2(-0.6, -0.6), vec2(0.6, -0.6), vec2(0.0, 0.6));
const vec3 COL[3] = vec3[3](vec3(1.0, 0.3, 0.2), vec3(0.2, 0.9, 0.4), vec3(0.2, 0.5, 1.0));
out vec3 vColor;             // выход вершинного = вход фрагментного (имя и тип совпадают)
void main() {
  vColor = COL[gl_VertexID];
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}\`;

const fsSource = \`#version 300 es
precision highp float;     // во фрагментном точность float обязательна
in vec3 vColor;              // уже интерполированный между тремя вершинами
out vec4 outColor;
void main() {
  outColor = vec4(vColor, 1.0);
}\`;

// 2. Шейдер: создать → дать исходник → скомпилировать → СПРОСИТЬ, получилось ли
function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  const ok = gl.getShaderParameter(shader, gl.COMPILE_STATUS);
  console.log(type === gl.VERTEX_SHADER ? 'вершинный' : 'фрагментный', 'COMPILE_STATUS =', ok);
  if (!ok) console.log(gl.getShaderInfoLog(shader));
  return shader;
}
const vs = compile(gl.VERTEX_SHADER, vsSource);
const fs = compile(gl.FRAGMENT_SHADER, fsSource);

// 3. Программа: прикрепить оба → слинковать → спросить
const program = gl.createProgram();
gl.attachShader(program, vs);
gl.attachShader(program, fs);
gl.linkProgram(program);
console.log('LINK_STATUS =', gl.getProgramParameter(program, gl.LINK_STATUS));

// 4. Шейдеры больше не нужны отдельно: программа держит их сама
gl.deleteShader(vs);
gl.deleteShader(fs);

// 5. Рисуем: очистка, выбрать программу, три вершины
gl.clearColor(0.08, 0.1, 0.16, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3); // режим, первая вершина, сколько вершин

// Попробуй: поставь пустую строку перед #version, или 1 вместо 1.0, или vec4 вместо vec3 у in vColor —
// и посмотри, что скажут консоль и журнал.
`,
});

export const brokenShaders = playground({
  id: 'webgl-broken-shaders',
  title: 'Шейдеры с ошибками: исключений нет, есть статус и лог',
  env: 'webgl',
  size: [160, 80],
  errors: true,
  code: `
const gl = canvas.getContext('webgl2');

const fs = gl.createShader(gl.FRAGMENT_SHADER);
gl.shaderSource(fs, \`#version 300 es
precision highp float;
out vec4 color;
void main() {
  float k = 1;              // строка 5: целое в float
  color = vec4(colr, k);    // строка 6: опечатка
}\`);
gl.compileShader(fs);       // ← исключения НЕТ
console.log('COMPILE_STATUS =', gl.getShaderParameter(fs, gl.COMPILE_STATUS));
console.log(gl.getShaderInfoLog(fs));

// Линкуем то, что не скомпилировалось, — тоже без исключения
const program = gl.createProgram();
gl.attachShader(program, fs);
gl.linkProgram(program);
console.log('LINK_STATUS =', gl.getProgramParameter(program, gl.LINK_STATUS));
console.log(gl.getProgramInfoLog(program));

// А вот теперь — настоящая ошибка WebGL: программа не слинкована
gl.useProgram(program);
console.log('getError →', gl.getError(), '(INVALID_OPERATION =', gl.INVALID_OPERATION + ')');
`,
});

export const introspectPlay = playground({
  id: 'webgl-introspect-play',
  title: 'Что знает программа о себе: активные атрибуты и uniform',
  env: 'webgl',
  size: [160, 80],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}
const program = createProgram(gl, \`#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUv;               // объявлен, но main его не читает
uniform mat4 uModel;
uniform mat4 uViewProj;
out vec3 vNormal;
void main() {
  vNormal = mat3(uModel) * aNormal;
  gl_Position = uViewProj * uModel * vec4(aPosition, 1.0);
}\`, \`#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uLightDir;
uniform vec3 uLights[4];     // массив
uniform float uTime;         // объявлен, но не используется
out vec4 color;
void main() {
  float d = max(dot(normalize(vNormal), uLightDir), 0.0);
  color = vec4((uLights[0] + uLights[3]) * d, 1.0);
}\`);

const nAttr = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
console.log('ACTIVE_ATTRIBUTES =', nAttr);
for (let i = 0; i < nAttr; i++) {
  const info = gl.getActiveAttrib(program, i); // { name, type, size }
  console.log('  атрибут', info.name, 'тип 0x' + info.type.toString(16), 'location =', gl.getAttribLocation(program, info.name));
}

const nUni = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
console.log('ACTIVE_UNIFORMS =', nUni);
for (let i = 0; i < nUni; i++) {
  const info = gl.getActiveUniform(program, i);
  console.log('  uniform', info.name, 'тип 0x' + info.type.toString(16), 'size =', info.size);
}

// Неиспользуемые — как будто их нет
console.log('aUv →', gl.getAttribLocation(program, 'aUv'));     // -1
console.log('uTime →', gl.getUniformLocation(program, 'uTime')); // null

// Запись в null — молча ничего (не ошибка!)
gl.useProgram(program);
gl.uniform1f(gl.getUniformLocation(program, 'uTime'), 1.5);
console.log('getError после uniform1f(null) →', gl.getError()); // 0
`,
});

export const parallelPlay = playground({
  id: 'webgl-parallel-play',
  title: '⚒ KHR_parallel_shader_compile: компиляция без замирания страницы',
  env: 'webgl',
  size: [200, 100],
  code: `
const gl = canvas.getContext('webgl2');
const ext = gl.getExtension('KHR_parallel_shader_compile'); // null — расширения нет
console.log('расширение:', ext ? 'есть' : 'нет — статус будет готов сразу');

// 30 разных программ: число в шейдере меняет исходник, кэш драйвера не поможет
const programs = [];
const t0 = performance.now();
for (let i = 0; i < 30; i++) {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, '#version 300 es\\nvoid main() { gl_Position = vec4(0.0, 0.0, 0.0, 1.0); gl_PointSize = ' + (i + 1) + '.0; }');
  gl.compileShader(vs);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, '#version 300 es\\nprecision highp float; out vec4 c;\\nvoid main() { c = vec4(' + (i / 30).toFixed(3) + ', 0.5, 0.8, 1.0); }');
  gl.compileShader(fs);
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);          // НЕ спрашиваем LINK_STATUS сразу — иначе ждём компиляцию здесь
  programs.push(p);
}
console.log('отдали 30 программ за', (performance.now() - t0).toFixed(1), 'мс — компиляция идёт в фоне');

let frame = 0;
function poll() {
  frame++;
  const ready = programs.filter((p) => !ext || gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)).length;
  gl.clearColor(0.1, 0.1 + 0.6 * ready / programs.length, 0.2, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  if (ready < programs.length && frame < 600) {
    requestAnimationFrame(poll); // страница живёт: кадры идут, пока драйвер работает
  } else {
    // Теперь статус спрашивать дёшево: компиляция закончилась
    const ok = programs.every((p) => gl.getProgramParameter(p, gl.LINK_STATUS));
    console.log('готовы все к кадру', frame, '· все слинкованы:', ok);
  }
}
requestAnimationFrame(poll);
`,
});

// ───────────────────────── задачи ─────────────────────────

export const compileShaderEx = exercise({
  id: 'webgl-compile-shader',
  title: 'compileShader: скомпилировать и честно сообщить об ошибке',
  level: 'J',
  env: 'webgl',
  size: [8, 8],
  demo: DEMO_COMPILE,
  starter: `
const gl = canvas.getContext('webgl2');

// Скомпилируй шейдер и верни его. Если не скомпилировался:
//  - удали его (gl.deleteShader) — он никому не нужен;
//  - брось new Error('VERTEX_SHADER: <лог>') или 'FRAGMENT_SHADER: <лог>' — лог без пробелов по краям (trim).
function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}
`,
  solution: `
const gl = canvas.getContext('webgl2');

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    const name = type === gl.VERTEX_SHADER ? 'VERTEX_SHADER' : 'FRAGMENT_SHADER';
    throw new Error(name + ': ' + log.trim());
  }
  return shader;
}
`,
  tests: `
const GOOD_VS = '#version 300 es\\nvoid main() { gl_Position = vec4(0.0, 0.0, 0.0, 1.0); }';
const BAD_FS = '#version 300 es\\nprecision highp float;\\nout vec4 c;\\nvoid main() {\\n  c = vec4(foo, 1.0);\\n}';
const BAD_VS = '#version 300 es\\nvoid main() { float k = 1; gl_Position = vec4(k); }';

it('верный шейдер — возвращается скомпилированным', () => {
  const s = compileShader(gl, gl.VERTEX_SHADER, GOOD_VS);
  expect(s).toBeInstanceOf(WebGLShader);
  expect(gl.getShaderParameter(s, gl.COMPILE_STATUS)).toBe(true);
  expect(gl.getShaderParameter(s, gl.SHADER_TYPE)).toBe(gl.VERTEX_SHADER);
});
it('ошибка во фрагментном — исключение FRAGMENT_SHADER: с логом драйвера', () => {
  expect(() => compileShader(gl, gl.FRAGMENT_SHADER, BAD_FS)).toThrow(/^FRAGMENT_SHADER: ERROR: 0:5: 'foo' : undeclared identifier/);
});
it('ошибка в вершинном — VERTEX_SHADER:', () => {
  expect(() => compileShader(gl, gl.VERTEX_SHADER, BAD_VS)).toThrow(/^VERTEX_SHADER: ERROR: 0:2: '=' : cannot convert/);
});
it('сообщение без перевода строки в конце (trim)', () => {
  let message = '';
  try { compileShader(gl, gl.FRAGMENT_SHADER, BAD_FS); } catch (e) { message = e.message; }
  expect(message.endsWith('\\n')).toBe(false);
});
it('неудачный шейдер удалён', () => {
  const before = glCalls('deleteShader').length;
  try { compileShader(gl, gl.FRAGMENT_SHADER, BAD_FS); } catch {}
  expect(glCalls('deleteShader').length).toBe(before + 1);
});
it('ошибок WebGL нет', () => {
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Компиляция не бросает исключений',
        text: '`compileShader` всегда «успешен» в смысле JavaScript и даже `getError` после него — `NO_ERROR`. Получилось ли, знает только **статус** шейдера: `getShaderParameter(shader, gl.COMPILE_STATUS)` — `true` или `false`. Не спросил — не узнаешь, а программа из такого шейдера просто не слинкуется.',
        code: `if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
  // …
}`,
      },
      {
        title: 'Лог — текст от компилятора',
        text: '`getShaderInfoLog(shader)` возвращает строку вида `ERROR: 0:5: \'foo\' : undeclared identifier\\n` — тип, номер исходника (у WebGL всегда 0), номер строки, слово, сообщение. В конце — перевод строки, поэтому `trim()`.',
      },
      {
        title: 'Удалить и бросить',
        text: 'Неудачный шейдер — мусор в GPU-процессе: удаляем `deleteShader` до исключения (после `throw` код уже не выполнится). Тип в начале сообщения нужен человеку: в логе номера строк, но не сказано, какого шейдера.',
        code: `const log = gl.getShaderInfoLog(shader);
gl.deleteShader(shader);
throw new Error(name + ': ' + log.trim());`,
      },
    ],
    mistakes: [
      'Читать лог **после** `deleteShader`: шейдер помечен к удалению и удалён сразу (он ни к чему не прикреплён) — лог пустой.',
      'Проверять `gl.getError()` вместо `COMPILE_STATUS`: ошибка компиляции — не ошибка WebGL, флаг не поднимается.',
      'Решать «лог не пустой — значит ошибка»: в логе бывают и предупреждения (`WARNING:`) при успешной компиляции. Решает только статус.',
    ],
  },
  hints: [
    '`gl.getShaderParameter(shader, gl.COMPILE_STATUS)` — `false`, если не скомпилировался.',
    'Лог — `gl.getShaderInfoLog(shader)`; прочитай его до `deleteShader`.',
  ],
});

export const createProgramEx = exercise({
  id: 'webgl-create-program',
  title: 'createProgram: слинковать, проверить, убрать за собой',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_CREATE_PROGRAM,
  starter: `
const gl = canvas.getContext('webgl2');

// Готово с прошлой задачи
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

// Собери программу из двух исходников и верни её. Требования:
//  - ошибка линковки → удалить программу и бросить new Error('LINK: <лог программы, trim>');
//  - после линковки (успешной или нет) оба шейдера удалены — deleteShader;
//  - не скомпилировался фрагментный → вершинный тоже удалить, исключение compileShader пробросить дальше.
function createProgram(gl, vsSource, fsSource) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  return program;
}
`,
  solution: `
const gl = canvas.getContext('webgl2');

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
`,
  tests: `
const VS = ${VS_TRIANGLE};
const FS = '#version 300 es\\nprecision highp float;\\nout vec4 c;\\nvoid main() { c = vec4(1.0, 0.6, 0.2, 1.0); }';
const VS_OUT3 = '#version 300 es\\nout vec3 vColor;\\nvoid main() { vColor = vec3(1.0); gl_Position = vec4(0.0); }';
const FS_IN4 = '#version 300 es\\nprecision highp float;\\nin vec4 vColor;\\nout vec4 c;\\nvoid main() { c = vColor; }';
const FS_BAD = '#version 300 es\\nprecision highp float;\\nout vec4 c;\\nvoid main() { c = vec4(foo); }';

it('рабочая пара — слинкованная программа, которая рисует', () => {
  const p = createProgram(gl, VS, FS);
  expect(gl.getProgramParameter(p, gl.LINK_STATUS)).toBe(true);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(p);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  expect(pixel(32, 24)).toEqual([255, 153, 51, 255]);
  expect(glErrors()).toEqual([]);
});
it('шейдеры помечены к удалению сразу после линковки', () => {
  const p = createProgram(gl, VS, FS);
  const attached = gl.getAttachedShaders(p);
  expect(attached).toHaveLength(2);
  expect(attached.every((s) => gl.getShaderParameter(s, gl.DELETE_STATUS))).toBe(true);
});
it('ошибка линковки — исключение LINK: с логом', () => {
  expect(() => createProgram(gl, VS_OUT3, FS_IN4)).toThrow(/^LINK: .*vColor/);
});
it('при ошибке линковки программа и шейдеры удалены', () => {
  const programs = glCalls('deleteProgram').length;
  const shaders = glCalls('deleteShader').length;
  try { createProgram(gl, VS_OUT3, FS_IN4); } catch {}
  expect(glCalls('deleteProgram').length).toBe(programs + 1);
  expect(glCalls('deleteShader').length).toBe(shaders + 2);
});
it('не скомпилировался фрагментный — вершинный не утёк, исключение то же', () => {
  const created = glCalls('createShader').length;
  const deleted = glCalls('deleteShader').length;
  expect(() => createProgram(gl, VS, FS_BAD)).toThrow(/^FRAGMENT_SHADER: /);
  expect(glCalls('createShader').length - created).toBe(2);
  expect(glCalls('deleteShader').length - deleted).toBe(2);
  expect(glCalls('createProgram').length).toBe(4);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Линковка — вторая проверка',
        text: 'Каждый шейдер по отдельности может быть правильным, а пара — нет: выход вершинного `out vec3 vColor` и вход фрагментного `in vec4 vColor` не совпадают по типу. Это видит только `linkProgram`, и, как компиляция, она не бросает исключений: смотрим `LINK_STATUS` и `getProgramInfoLog`.',
        code: `if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
  const log = gl.getProgramInfoLog(program);
  gl.deleteProgram(program);
  throw new Error('LINK: ' + log.trim());
}`,
      },
      {
        title: 'Почему deleteShader сразу после linkProgram',
        text: 'После линковки программа содержит готовый код; отдельные объекты-шейдеры больше не нужны. `deleteShader` на прикреплённом шейдере не удаляет его немедленно, а **помечает** (`DELETE_STATUS = true`): освободится, когда его открепят или удалят программу. Так делает Three.js — и об утечке шейдеров можно не думать.',
      },
      {
        title: 'Не утечь на ошибке',
        text: 'Если фрагментный не скомпилировался, вершинный уже создан — без `try/catch` он останется висеть в GPU-процессе. Ловим, удаляем, пробрасываем то же исключение.',
        code: `try {
  fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
} catch (e) {
  gl.deleteShader(vs);
  throw e;
}`,
      },
    ],
    mistakes: [
      'Удалять шейдеры **до** `linkProgram`: если шейдер ни к чему не прикреплён, он удаляется сразу; прикреплённый — только помечается, так что порядок «attach → delete → link» работает, но читать его труднее. Проще всегда «link → delete».',
      'Проверять `LINK_STATUS` и бросать, но не удалять программу: при горячей перезагрузке шейдеров такие программы копятся.',
      'Вызывать `detachShader` перед `deleteShader` «для чистоты»: в Three.js это закомментировано — на старых iOS приводило к падениям; помеченный шейдер освободится вместе с программой.',
    ],
  },
  hints: [
    'Проверка: `gl.getProgramParameter(program, gl.LINK_STATUS)`, лог — `gl.getProgramInfoLog(program)`.',
    'Компиляцию фрагментного оберни в `try/catch`: в `catch` удали вершинный и сделай `throw e`.',
  ],
});

export const vertexIdTriangle = exercise({
  id: 'webgl-vertex-id-triangle',
  title: 'Треугольник без буферов: gl_VertexID',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2');
${HELPERS}
// Нарисуй треугольник с вершинами (-0.5, -0.5), (0.5, -0.5), (0, 0.5) в clip space.
// Буферов не нужно: возьми координаты из массива по gl_VertexID (номер вершины 0, 1, 2).
const vsSource = \`#version 300 es
void main() {
  gl_Position = vec4(0.0, 0.0, 0.0, 1.0);
}\`;

const fsSource = \`#version 300 es
precision highp float;
out vec4 color;
void main() {
  color = vec4(1.0, 0.6, 0.2, 1.0);
}\`;

const program = createProgram(gl, vsSource, fsSource);
gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
// включи программу и нарисуй 3 вершины
`,
  solution: `
const gl = canvas.getContext('webgl2');
${HELPERS}
const vsSource = \`#version 300 es
const vec2 POS[3] = vec2[3](vec2(-0.5, -0.5), vec2(0.5, -0.5), vec2(0.0, 0.5));
void main() {
  gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);
}\`;

const fsSource = \`#version 300 es
precision highp float;
out vec4 color;
void main() {
  color = vec4(1.0, 0.6, 0.2, 1.0);
}\`;

const program = createProgram(gl, vsSource, fsSource);
gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  tests: `
const ORANGE = [255, 153, 51, 255];
const BLACK = [0, 0, 0, 255];
it('внутри треугольника — оранжевый', () => {
  expect(pixel(32, 24)).toEqual(ORANGE);
  expect(pixel(44, 20)).toEqual(ORANGE);
  expect(pixel(32, 44)).toEqual(ORANGE);
});
it('снаружи — фон: левый верх, правый верх, ниже основания', () => {
  expect(pixel(20, 44)).toEqual(BLACK);
  expect(pixel(44, 44)).toEqual(BLACK);
  expect(pixel(32, 10)).toEqual(BLACK);
});
it('один draw call на 3 вершины, без буферов и без ошибок', () => {
  const draws = glCalls('drawArrays');
  expect(draws).toHaveLength(1);
  expect(draws[0].args).toBe('TRIANGLES, 0, 3');
  expect(glCalls('createBuffer')).toHaveLength(0);
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'gl_VertexID — номер вершины',
        text: '`drawArrays(TRIANGLES, 0, 3)` запускает вершинный шейдер три раза. В WebGL 2 (GLSL ES 3.00) у каждого запуска есть встроенная `gl_VertexID` — номер вершины: 0, 1, 2. Атрибутов нет, буферов нет — данные можно взять из константного массива прямо в шейдере.',
        code: `const vec2 POS[3] = vec2[3](vec2(-0.5, -0.5), vec2(0.5, -0.5), vec2(0.0, 0.5));
gl_Position = vec4(POS[gl_VertexID], 0.0, 1.0);`,
      },
      {
        title: 'Clip space → пиксели',
        text: 'Холст 64×64: x = −1…1 → 0…64 пикселей, значит −0.5 → 16, 0.5 → 48. Треугольник занимает x 16…48 и y 16…48 (y снизу). Точка (32, 24) — внутри, (20, 44) — слева от наклонной стороны.',
      },
      {
        title: 'useProgram и drawArrays',
        text: '`useProgram` — установщик: делает программу текущей. `drawArrays(режим, первая, сколько)` — действие: рисует текущей программой. Без `useProgram` будет `INVALID_OPERATION` в журнале и пустой экран.',
      },
    ],
    mistakes: [
      'Писать `vec2 POS[3] = …` внутри `main` при каждом запуске — работает, но `const` на уровне файла понятнее и дешевле.',
      'В WebGL 1 `gl_VertexID` нет — там нужен буфер даже для полноэкранного треугольника.',
      'Целые координаты `vec2(-1, 0)` в старых драйверах иногда давали ошибку — в GLSL ES 3.00 конструкторы `vec2(int, int)` разрешены, но в выражениях `float x = 1;` — нет. Пиши дробные везде.',
    ],
  },
  hints: [
    'В вершинном шейдере: константный массив `vec2[3](...)` и `POS[gl_VertexID]`.',
    'В конце JS: `gl.useProgram(program)` и `gl.drawArrays(gl.TRIANGLES, 0, 3)`.',
  ],
});

export const uniformTypo = exercise({
  id: 'webgl-uniform-typo',
  title: 'Треугольник невидим: ни одной ошибки в журнале',
  level: 'J',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2');
${HELPERS}
// Треугольник должен быть зелёным (0.2, 0.8, 0.4). Он не виден, а журнал чистый. Найди и исправь.
const program = createProgram(gl, ${VS_TRIANGLE}, \`#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 color;
void main() {
  color = uColor;
}\`);

const colorLoc = gl.getUniformLocation(program, 'uColour');

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.uniform4f(colorLoc, 0.2, 0.8, 0.4, 1.0);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  solution: `
const gl = canvas.getContext('webgl2');
${HELPERS}
const program = createProgram(gl, ${VS_TRIANGLE}, \`#version 300 es
precision highp float;
uniform vec4 uColor;
out vec4 color;
void main() {
  color = uColor;
}\`);

const colorLoc = gl.getUniformLocation(program, 'uColor');

gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.useProgram(program);
gl.uniform4f(colorLoc, 0.2, 0.8, 0.4, 1.0);
gl.drawArrays(gl.TRIANGLES, 0, 3);
`,
  tests: `
it('треугольник зелёный', () => {
  expect(pixel(32, 24)).toEqual([51, 204, 102, 255]);
});
it('location найден (не null)', () => {
  expect(glCalls('getUniformLocation')[0].result).not.toBe('null');
});
it('ошибок WebGL нет', () => {
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему журнал чистый',
        text: '`getUniformLocation` с несуществующим именем возвращает `null` — не ошибку. А `uniform4f(null, …)` по спецификации **молча ничего не делает**: так задумано, чтобы код не ломался, когда компилятор выкинул неиспользуемый uniform. Цена — опечатка в имени тоже молчит.',
      },
      {
        title: 'Почему треугольник «невидим», а не чёрный',
        text: 'Uniform, в который ничего не записали, равен нулю: `uColor = (0, 0, 0, 0)` — прозрачный чёрный на чёрном фоне. В журнале видно, что `getUniformLocation(Program 1, "uColour")` вернул `null` — это и есть след.',
        code: `const colorLoc = gl.getUniformLocation(program, 'uColor'); // имя как в шейдере`,
      },
    ],
    mistakes: [
      'Искать ошибку в шейдере: он скомпилировался и слинковался, проблема в JS-строке с именем.',
      'Лечить проверкой `if (!colorLoc) throw …` везде: uniform может законно исчезнуть, если его перестали использовать. Лучше брать имена из интроспекции (`getActiveUniform`) — задача `programInfo` ниже.',
    ],
  },
  hints: ['Посмотри в журнале, что вернул `getUniformLocation`.', 'Сравни имя в JS с объявлением `uniform vec4 …` в шейдере.'],
});

export const programInfoEx = exercise({
  id: 'webgl-program-info',
  title: 'programInfo: спросить программу, что в ней есть',
  level: 'M',
  env: 'webgl',
  size: [8, 8],
  demo: DEMO_PROGRAM_INFO,
  starter: `
const gl = canvas.getContext('webgl2');
${HELPERS}
// Коды типов → как они пишутся в GLSL
const TYPES = {
  [gl.FLOAT]: 'float', [gl.FLOAT_VEC2]: 'vec2', [gl.FLOAT_VEC3]: 'vec3', [gl.FLOAT_VEC4]: 'vec4',
  [gl.INT]: 'int', [gl.BOOL]: 'bool', [gl.FLOAT_MAT3]: 'mat3', [gl.FLOAT_MAT4]: 'mat4',
  [gl.SAMPLER_2D]: 'sampler2D', [gl.SAMPLER_CUBE]: 'samplerCube',
};

// Верни { attributes, uniforms } — оба массива отсортированы по имени (localeCompare):
//  attributes: [{ name, location, type }]   location — из getAttribLocation, type — строка из TYPES
//  uniforms:   [{ name, type, size }]       у массивов имя без '[0]' (uLights[0] → uLights), size — длина
function programInfo(gl, program) {
  return { attributes: [], uniforms: [] };
}
`,
  solution: `
const gl = canvas.getContext('webgl2');
${HELPERS}
const TYPES = {
  [gl.FLOAT]: 'float', [gl.FLOAT_VEC2]: 'vec2', [gl.FLOAT_VEC3]: 'vec3', [gl.FLOAT_VEC4]: 'vec4',
  [gl.INT]: 'int', [gl.BOOL]: 'bool', [gl.FLOAT_MAT3]: 'mat3', [gl.FLOAT_MAT4]: 'mat4',
  [gl.SAMPLER_2D]: 'sampler2D', [gl.SAMPLER_CUBE]: 'samplerCube',
};

function programInfo(gl, program) {
  const attributes = [];
  const nAttr = gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES);
  for (let i = 0; i < nAttr; i++) {
    const info = gl.getActiveAttrib(program, i);
    attributes.push({ name: info.name, location: gl.getAttribLocation(program, info.name), type: TYPES[info.type] });
  }
  const uniforms = [];
  const nUni = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < nUni; i++) {
    const info = gl.getActiveUniform(program, i);
    uniforms.push({ name: info.name.replace(/\\[0\\]$/, ''), type: TYPES[info.type], size: info.size });
  }
  const byName = (a, b) => a.name.localeCompare(b.name);
  return { attributes: attributes.sort(byName), uniforms: uniforms.sort(byName) };
}
`,
  tests: `
const program = createProgram(gl, \`#version 300 es
in vec3 aPosition;
in vec3 aNormal;
in vec2 aUv;
uniform mat4 uMvp;
out vec3 vNormal;
void main() {
  vNormal = aNormal;
  gl_Position = uMvp * vec4(aPosition, 1.0);
}\`, \`#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uLights[4];
uniform sampler2D uTex;
uniform float uUnused;
out vec4 color;
void main() {
  color = texture(uTex, vNormal.xy) * vec4(uLights[0] + uLights[3], 1.0);
}\`);

it('атрибуты: только используемые, с location и типом', () => {
  const { attributes } = programInfo(gl, program);
  expect(attributes).toEqual([
    { name: 'aNormal', location: gl.getAttribLocation(program, 'aNormal'), type: 'vec3' },
    { name: 'aPosition', location: gl.getAttribLocation(program, 'aPosition'), type: 'vec3' },
  ]);
});
it('uniform: массив без [0] и с размером, неиспользуемого нет', () => {
  expect(programInfo(gl, program).uniforms).toEqual([
    { name: 'uLights', type: 'vec3', size: 4 },
    { name: 'uMvp', type: 'mat4', size: 1 },
    { name: 'uTex', type: 'sampler2D', size: 1 },
  ]);
});
it('другая программа — другой ответ', () => {
  const p2 = createProgram(gl, '#version 300 es\\nin vec4 aPos;\\nuniform float uTime;\\nvoid main() { gl_Position = aPos * uTime; }',
    '#version 300 es\\nprecision highp float;\\nout vec4 c;\\nvoid main() { c = vec4(1.0); }');
  expect(programInfo(gl, p2)).toEqual({
    attributes: [{ name: 'aPos', location: 0, type: 'vec4' }],
    uniforms: [{ name: 'uTime', type: 'float', size: 1 }],
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сколько активных',
        text: '`getProgramParameter(program, ACTIVE_ATTRIBUTES)` и `ACTIVE_UNIFORMS` — число **активных** переменных: тех, что влияют на результат. Объявленные, но не используемые (`aUv`, `uUnused`) компилятор выкинул — их нет в списке.',
      },
      {
        title: 'getActiveAttrib / getActiveUniform по номеру',
        text: 'Возвращают `WebGLActiveInfo { name, type, size }`. Номер `i` здесь — **не location**, а просто порядковый номер в списке. Location атрибута спрашиваем отдельно по имени.',
        code: `const info = gl.getActiveAttrib(program, i);
gl.getAttribLocation(program, info.name);`,
      },
      {
        title: 'Массивы uniform',
        text: 'Массив виден одной записью с именем первого элемента `uLights[0]` и `size` = длина (сколько элементов реально используется до последнего). Убираем `[0]` регуляркой `/\\[0\\]$/`.',
      },
    ],
    mistakes: [
      'Считать `i` из цикла location-ом: порядок в списке не связан с номерами атрибутов (у `aNormal` может быть location 1 при `i = 0`).',
      'Сортировать `sort()` без функции: сравнит объекты как строки `[object Object]`.',
    ],
  },
  hints: [
    'Циклы до `gl.getProgramParameter(program, gl.ACTIVE_ATTRIBUTES)` и `gl.ACTIVE_UNIFORMS`.',
    'Имя массива: `info.name.replace(/\\[0\\]$/, \'\')`.',
  ],
});

export const bindLocations = exercise({
  id: 'webgl-bind-locations',
  title: 'Одинаковые номера атрибутов у разных программ',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [8, 8],
  demo: DEMO_BIND_LOCATIONS,
  starter: `
const gl = canvas.getContext('webgl2');
${HELPERS}
// linkWithLocations должна дать атрибутам номера из locations, например { aPosition: 0, aColor: 1 },
// чтобы один и тот же VAO подходил к нескольким программам. Номера получаются не те. Почему?
function linkWithLocations(gl, vsSource, fsSource, locations) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  for (const [name, location] of Object.entries(locations)) {
    gl.bindAttribLocation(program, location, name);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program);
    gl.deleteProgram(program);
    throw new Error('LINK: ' + log.trim());
  }
  return program;
}
`,
  solution: `
const gl = canvas.getContext('webgl2');
${HELPERS}
function linkWithLocations(gl, vsSource, fsSource, locations) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSource);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSource);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  for (const [name, location] of Object.entries(locations)) {
    gl.bindAttribLocation(program, location, name); // ДО линковки: номера раздаёт linkProgram
  }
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
`,
  tests: `
const FS = '#version 300 es\\nprecision highp float;\\nin vec3 vColor;\\nout vec4 c;\\nvoid main() { c = vec4(vColor, 1.0); }';
const VS_A = \`#version 300 es
in vec3 aColor;
in vec2 aPosition;
out vec3 vColor;
void main() { vColor = aColor; gl_Position = vec4(aPosition, 0.0, 1.0); }\`;
const VS_B = \`#version 300 es
in vec2 aUv;
in vec3 aColor;
in vec2 aPosition;
out vec3 vColor;
void main() { vColor = aColor + vec3(aUv, 0.0); gl_Position = vec4(aPosition, 0.0, 1.0); }\`;

it('программа A: aPosition = 0, aColor = 1', () => {
  const p = linkWithLocations(gl, VS_A, FS, { aPosition: 0, aColor: 1 });
  expect(gl.getAttribLocation(p, 'aPosition')).toBe(0);
  expect(gl.getAttribLocation(p, 'aColor')).toBe(1);
});
it('программа B с тремя атрибутами — те же номера', () => {
  const p = linkWithLocations(gl, VS_B, FS, { aPosition: 0, aColor: 1, aUv: 2 });
  expect([gl.getAttribLocation(p, 'aPosition'), gl.getAttribLocation(p, 'aColor'), gl.getAttribLocation(p, 'aUv')]).toEqual([0, 1, 2]);
});
it('номер для имени, которого нет в шейдере, — не ошибка', () => {
  const p = linkWithLocations(gl, VS_A, FS, { aPosition: 5, aNormal: 3, aColor: 7 });
  expect(gl.getAttribLocation(p, 'aPosition')).toBe(5);
  expect(gl.getAttribLocation(p, 'aColor')).toBe(7);
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Номера раздаёт линковка',
        text: 'Location атрибута — номер «входа» вершинного шейдера, к которому `vertexAttribPointer` (урок 03) подключит буфер. Если номера не заданы, их выбирает `linkProgram` — как захочет драйвер. `bindAttribLocation` — **просьба к будущей линковке**: она записывается в программу и срабатывает только при следующем `linkProgram`.',
      },
      {
        title: 'Порядок: attach → bind → link',
        text: 'В заготовке `bindAttribLocation` после линковки: просьба записана, но линковка уже прошла — номера остались драйверные. Перенеси цикл перед `linkProgram`.',
        code: `for (const [name, location] of Object.entries(locations)) {
  gl.bindAttribLocation(program, location, name);
}
gl.linkProgram(program);`,
      },
      {
        title: 'Второй способ — в самом шейдере',
        text: 'В GLSL ES 3.00 номер можно написать прямо в объявлении: `layout(location = 0) in vec2 aPosition;`. Тогда он не зависит от JS. Если указаны оба, побеждает `layout`. Three.js делает `bindAttribLocation(program, 0, \'position\')`: атрибут 0 у всех программ — позиция (выключенный атрибут 0 на некоторых платформах замедлял рисование).',
      },
    ],
    mistakes: [
      'Считать, что номера идут по порядку объявления в шейдере: в программе A `aColor` объявлен первым, но драйвер не обещает ему 0.',
      'Звать `bindAttribLocation` для имени с префиксом `gl_` — `INVALID_OPERATION`.',
    ],
  },
  hints: [
    'Когда `bindAttribLocation` влияет на номера — до или после `linkProgram`?',
    'Перенеси цикл с `bindAttribLocation` между `attachShader` и `linkProgram`.',
  ],
});

export const explainShaderLog = exercise({
  id: 'webgl-explain-shader-log',
  title: '🔧 explainShaderLog: лог с кусками исходника, как в Three.js',
  level: 'S',
  env: 'webgl',
  size: [8, 8],
  demo: DEMO_EXPLAIN_LOG,
  starter: `
const gl = canvas.getContext('webgl2');

// Преврати лог компилятора в текст, где у каждой ошибки виден кусок исходника.
// Строка лога с номером:  ERROR: 0:5: 'foo' : undeclared identifier   (или WARNING: …)
// Блок для неё:
//   ошибка в строке 5: 'foo' : undeclared identifier        (WARNING → «предупреждение в строке N: …»)
//     4 | void main() {
//   > 5 |   c = vec4(foo, 1.0);
//     6 | }
// Контекст — строка до и после (если есть). Метка: '> ' у строки с ошибкой, '  ' у остальных.
// Номера выровнены вправо по ширине самого большого номера в блоке: ' 9', '10'.
// Несколько ошибок подряд на ОДНОЙ строке — заголовки подряд, контекст один раз.
// Строки лога без номера (логи линковки) — блок из самой строки (trim). Пустые строки лога пропустить.
// Блоки соединить пустой строкой. Пустой лог → ''.
function explainShaderLog(source, log) {
  return log;
}
`,
  solution: `
const gl = canvas.getContext('webgl2');

function explainShaderLog(source, log) {
  const lines = source.split('\\n');
  const blocks = [];
  let current = null; // { line, headers }
  const flush = () => {
    if (!current) return;
    const from = Math.max(1, current.line - 1);
    const to = Math.min(lines.length, current.line + 1);
    const width = String(to).length;
    const context = [];
    for (let n = from; n <= to; n++) {
      context.push((n === current.line ? '> ' : '  ') + String(n).padStart(width) + ' | ' + lines[n - 1]);
    }
    blocks.push(current.headers.concat(context).join('\\n'));
    current = null;
  };
  for (const raw of (log || '').split('\\n')) {
    const text = raw.trim();
    if (!text) continue;
    const m = /^(ERROR|WARNING): \\d+:(\\d+): (.*)$/.exec(text);
    if (!m) {
      flush();
      blocks.push(text);
      continue;
    }
    const line = Number(m[2]);
    const header = (m[1] === 'ERROR' ? 'ошибка' : 'предупреждение') + ' в строке ' + line + ': ' + m[3];
    if (current && current.line === line) {
      current.headers.push(header);
    } else {
      flush();
      current = { line, headers: [header] };
    }
  }
  flush();
  return blocks.join('\\n\\n');
}
`,
  tests: `
const SRC = ['#version 300 es', 'precision highp float;', 'out vec4 c;', 'void main() {', '  c = vec4(foo, 1.0);', '}'].join('\\n');

it('одна ошибка: заголовок и три строки контекста', () => {
  expect(explainShaderLog(SRC, "ERROR: 0:5: 'foo' : undeclared identifier\\n")).toBe(
    ["ошибка в строке 5: 'foo' : undeclared identifier", '  4 | void main() {', '> 5 |   c = vec4(foo, 1.0);', '  6 | }'].join('\\n'),
  );
});
it('первая и последняя строки — контекст только с одной стороны', () => {
  expect(explainShaderLog(SRC, "ERROR: 0:1: '' : bad\\nWARNING: 0:6: '}' : odd")).toBe(
    [
      "ошибка в строке 1: '' : bad", '> 1 | #version 300 es', '  2 | precision highp float;',
      '',
      "предупреждение в строке 6: '}' : odd", '  5 |   c = vec4(foo, 1.0);', '> 6 | }',
    ].join('\\n'),
  );
});
it('выравнивание номеров: 9, 10, 11', () => {
  const src = Array.from({ length: 12 }, (_, i) => 'line' + (i + 1)).join('\\n');
  expect(explainShaderLog(src, "ERROR: 0:10: 'x' : boom")).toBe(
    ["ошибка в строке 10: 'x' : boom", '   9 | line9', '> 10 | line10', '  11 | line11'].join('\\n'),
  );
});
it('две ошибки на одной строке — контекст один раз', () => {
  expect(explainShaderLog(SRC, "ERROR: 0:5: 'foo' : undeclared identifier\\nERROR: 0:5: 'constructor' : not enough data")).toBe(
    [
      "ошибка в строке 5: 'foo' : undeclared identifier",
      "ошибка в строке 5: 'constructor' : not enough data",
      '  4 | void main() {', '> 5 |   c = vec4(foo, 1.0);', '  6 | }',
    ].join('\\n'),
  );
});
it('лог линковки без номеров — как есть; пустой — пустая строка', () => {
  expect(explainShaderLog(SRC, 'Types of varying differ.\\nFRAGMENT varying vColor does not match any VERTEX varying\\n')).toBe(
    'Types of varying differ.\\n\\nFRAGMENT varying vColor does not match any VERTEX varying',
  );
  expect(explainShaderLog(SRC, '')).toBe('');
});
it('настоящий лог Chrome', () => {
  const src = '#version 300 es\\nprecision highp float;\\nout vec4 c;\\nvoid main() {\\n  float k = 1;\\n  c = vec4(k);\\n}';
  const s = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  const text = explainShaderLog(src, gl.getShaderInfoLog(s));
  expect(text).toMatch(/^ошибка в строке 5: '=' : cannot convert/);
  expect(text).toContain('> 5 |   float k = 1;');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Разобрать строку лога',
        text: 'Формат ANGLE (Chrome, Edge, Safari) и Firefox одинаковый: `ТИП: исходник:строка: остальное`. Регулярка берёт тип и номер строки, «остальное» уходит в заголовок как есть.',
        code: `const m = /^(ERROR|WARNING): \\d+:(\\d+): (.*)$/.exec(text);`,
      },
      {
        title: 'Копить ошибки одной строки',
        text: 'Одна опечатка часто даёт две-три ошибки на одной строке. Держим «текущий блок» `{ line, headers }`: та же строка — добавляем заголовок, другая — печатаем накопленный блок (`flush`) и начинаем новый.',
      },
      {
        title: 'Контекст и выравнивание',
        text: 'Строки `line − 1 … line + 1`, обрезанные границами исходника (номера с 1). Ширина — длина **последнего** номера в блоке: он самый большой. `padStart` выравнивает вправо.',
        code: `const width = String(to).length;
(n === current.line ? '> ' : '  ') + String(n).padStart(width) + ' | ' + lines[n - 1]`,
      },
    ],
    mistakes: [
      'Номер строки лога — с 1, а индекс массива строк — с 0: `lines[n - 1]`.',
      'Забыть последний `flush()` после цикла — последний блок пропадёт.',
      'Считать строки от начала JS-файла: номера в логе — от начала **строки исходника**, где `#version` — строка 1. Поэтому так важно, чтобы `#version` стоял сразу после обратной кавычки.',
    ],
  },
  hints: [
    'Держи переменную «текущий блок» `{ line, headers }` и функцию `flush()`, которая превращает его в текст.',
    'Ширина номеров: `String(последний номер в блоке).length`, выравнивание — `padStart`.',
  ],
});

// ───────────────────────── квизы ─────────────────────────

export const unusedAttribQuiz = quiz({
  id: 'webgl-unused-attrib-quiz',
  level: 'M',
  question: 'Программа слинкована без ошибок. Что вернёт gl.getAttribLocation(program, "aNormal")?',
  code: `#version 300 es
in vec3 aPosition;
in vec3 aNormal;
out vec3 vNormal;
void main() {
  vNormal = vec3(0.0, 0.0, 1.0);   // aNormal не читается
  gl_Position = vec4(aPosition, 1.0);
}`,
  options: [
    { text: '−1', correct: true, explain: 'aNormal не влияет на результат, компилятор выкинул его: атрибут не активный. getAttribLocation для такого имени возвращает −1, как для опечатки. Потом enableVertexAttribArray(−1) даст INVALID_VALUE — частая загадка «атрибут же объявлен!».' },
    { text: '1 — второй по порядку объявления', explain: 'Номер получают только активные атрибуты, и порядок объявления ничего не гарантирует.' },
    { text: 'Ошибку компиляции: объявлен и не используется', explain: 'Неиспользуемые переменные в GLSL — не ошибка и даже не предупреждение; они просто исчезают из программы.' },
  ],
});

export const linkStageQuiz = quiz({
  id: 'webgl-link-stage-quiz',
  level: 'M',
  question: 'Вершинный шейдер объявляет out vec3 vColor, фрагментный — in vec4 vColor. Где это обнаружится?',
  options: [
    { text: 'linkProgram: LINK_STATUS = false, в getProgramInfoLog — про типы vColor', correct: true, explain: 'Каждый шейдер по отдельности правильный: фрагментный не знает, какой вершинный будет с ним в паре. Несовпадение выходов и входов видно только при линковке. Лог линковки без номеров строк.' },
    { text: 'compileShader фрагментного: COMPILE_STATUS = false', explain: 'Компиляция проверяет один шейдер. Про вершинный она ничего не знает.' },
    { text: 'drawArrays: INVALID_OPERATION', explain: 'До рисования дело не дойдёт: программа не слинкуется. INVALID_OPERATION будет раньше — на useProgram неслинкованной программы.' },
  ],
});

export const deleteShaderQuiz = quiz({
  id: 'webgl-delete-shader-quiz',
  level: 'J',
  question: 'Сразу после успешного linkProgram вызвали deleteShader для обоих шейдеров. Что будет с программой?',
  options: [
    { text: 'Работает как прежде: шейдеры только помечены к удалению и освободятся вместе с программой', correct: true, explain: 'Прикреплённый шейдер не удаляется немедленно: DELETE_STATUS = true, а память освобождается, когда его открепят (detachShader) или удалят программу. Готовый код уже внутри программы. Так делает Three.js.' },
    { text: 'Перестанет рисовать: код шейдеров удалён', explain: 'После линковки программе исходники и объекты-шейдеры не нужны — код в ней уже есть.' },
    { text: 'INVALID_OPERATION: нельзя удалить прикреплённый шейдер', explain: 'Можно: удаление прикреплённого объекта откладывается, ошибки нет.' },
  ],
});
