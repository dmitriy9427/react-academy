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

/** Матрицы из урока 07 (по столбцам) + масштаб, поворот вокруг z и ортографическая проекция. */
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
  translation(x, y, z) { return new Float32Array([1, 0, 0, 0,   0, 1, 0, 0,   0, 0, 1, 0,   x, y, z, 1]); },
  scaling(x, y, z) { return new Float32Array([x, 0, 0, 0,   0, y, 0, 0,   0, 0, z, 0,   0, 0, 0, 1]); },
  rotationX(rad) { const c = Math.cos(rad), s = Math.sin(rad); return new Float32Array([1, 0, 0, 0,   0, c, s, 0,   0, -s, c, 0,   0, 0, 0, 1]); },
  rotationY(rad) { const c = Math.cos(rad), s = Math.sin(rad); return new Float32Array([c, 0, -s, 0,   0, 1, 0, 0,   s, 0, c, 0,   0, 0, 0, 1]); },
  rotationZ(rad) { const c = Math.cos(rad), s = Math.sin(rad); return new Float32Array([c, s, 0, 0,   -s, c, 0, 0,   0, 0, 1, 0,   0, 0, 0, 1]); },
  perspective(fovY, aspect, near, far) {
    const f = 1 / Math.tan(fovY / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0,   0, f, 0, 0,   0, 0, (far + near) * nf, -1,   0, 0, 2 * far * near * nf, 0]);
  },
  ortho(l, r, b, t, n, f) {                 // «коробка» l…r, b…t, n…f превращается в куб −1…1
    return new Float32Array([2 / (r - l), 0, 0, 0,   0, 2 / (t - b), 0, 0,   0, 0, -2 / (f - n), 0,
                             -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1]);
  },
  lookAt(eye, target, up = [0, 1, 0]) {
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

/** Матрица нормалей: решение задачи normalMatrix, здесь дано готовым. */
const NORMAL_MATRIX = `
// Матрица нормалей = обратная транспонированная от левого верхнего 3×3 куска модельной матрицы.
// Столбцы результата = векторные произведения двух других столбцов, делённые на определитель (вывод — в уроке).
function normalMatrix(m) {
  const c0 = [m[0], m[1], m[2]], c1 = [m[4], m[5], m[6]], c2 = [m[8], m[9], m[10]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const r0 = cross(c1, c2), r1 = cross(c2, c0), r2 = cross(c0, c1);
  const det = c0[0] * r0[0] + c0[1] * r0[1] + c0[2] * r0[2];      // c0 · (c1 × c2)
  return new Float32Array([...r0, ...r1, ...r2].map((v) => v / det));
}
`;

/** Шар радиуса 1: позиция и нормаль — одно и то же. Решение задачи lightedSphere, здесь дано готовым. */
const SPHERE = `
function createSphere(gl, rings, segments) {
  const data = [], index = [];
  for (let i = 0; i <= rings; i++) {
    const theta = Math.PI * i / rings;                       // 0 — северный полюс (y = 1), π — южный (y = −1)
    for (let j = 0; j <= segments; j++) {
      const phi = 2 * Math.PI * j / segments;
      const x = Math.sin(theta) * Math.cos(phi), y = Math.cos(theta), z = Math.sin(theta) * Math.sin(phi);
      data.push(x, y, z,  x, y, z);                           // позиция и нормаль (у шара радиуса 1 они совпадают)
    }
  }
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < segments; j++) {
      const a = i * (segments + 1) + j, b = a + segments + 1;
      index.push(a, b, a + 1,   b, b + 1, a + 1);
    }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  return { vao, count: index.length };
}
`;

/** Шейдеры шара: нормаль через uNormalMatrix, свет Ламберта во фрагментном шейдере. */
const SPHERE_SHADERS = `
const vsSource = \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uModel, uView, uProjection;
uniform mat3 uNormalMatrix;
out vec3 vNormal;
void main() {
  vNormal = uNormalMatrix * aNormal;
  gl_Position = uProjection * uView * uModel * vec4(aPos, 1.0);
}\`;
const fsSource = \`#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uLightDir, uBase;
out vec4 color;
void main() {
  vec3 N = normalize(vNormal);
  float d = max(dot(N, uLightDir), 0.0);
  color = vec4(uBase * (0.1 + 0.9 * d), 1.0);
}\`;
`;

/** Для тестов: цвет пикселя ≈ ожидаемому, и свет Ламберта (0.1 + 0.9 · max(N·L, 0)) на цвет (1, 0.6, 0.2). */
const TLIB = `
const tDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const tUnit = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
const T_BASE = [1, 0.6, 0.2];
const tShade = (n, L) => T_BASE.map((c) => Math.round(255 * c * (0.1 + 0.9 * Math.max(0, tDot(tUnit(n), L)))));
const closeTo = (got, want, tol = 4) => want.every((v, i) => Math.abs(got[i] - v) <= tol);
const rnd = (v) => +v.toFixed(5) + 0;
`;

// ───────────────────────── песочницы ─────────────────────────

export const normalsPlay = playground({
  id: 'webgl-lighting-normals-play',
  title: 'Нормали куба: 24 вершины против 8, и нормаль как цвет',
  env: 'webgl',
  size: [450, 150],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${MAT4}
// Три панели: (1) куб из 24 вершин — у каждой грани свои нормали, (2) куб из 8 общих вершин — нормаль вершины = направление
// из центра (общая для трёх граней), (3) куб из 24 вершин, нормаль нарисована ЦВЕТОМ: (N + 1) / 2 — красный = x, зелёный = y, синий = z.
const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uModel, uViewProj;
out vec3 vNormal;
void main() {
  vNormal = mat3(uModel) * aNormal;       // только поворот, масштаба нет — матрица нормалей совпадает с mat3(uModel)
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
}\`, \`#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uLightDir;
uniform int uMode;                          // 0 — свет, 1 — нормаль как цвет
out vec4 color;
void main() {
  vec3 N = normalize(vNormal);
  if (uMode == 1) { color = vec4(N * 0.5 + 0.5, 1.0); return; }
  float d = max(dot(N, uLightDir), 0.0);
  color = vec4(vec3(1.0, 0.6, 0.2) * (0.1 + 0.9 * d), 1.0);
}\`);
gl.useProgram(program);
const loc = (n) => gl.getUniformLocation(program, n);

function makeMesh(data, index) {
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  return { vao, count: index.length };
}
function cube24() {
  const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const data = [], index = [];
  dirs.forEach((n, f) => {
    const axis = n.findIndex((v) => v !== 0);
    const [ua, va] = [0, 1, 2].filter((a) => a !== axis);
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0];
      p[axis] = n[axis]; p[ua] = su; p[va] = sv;
      data.push(...p, ...n);                  // нормаль — направление грани, одна на все четыре вершины
    }
    index.push(f * 4, f * 4 + 1, f * 4 + 2,  f * 4, f * 4 + 2, f * 4 + 3);
  });
  return makeMesh(data, index);
}
function cube8() {
  const data = [], index = [];
  for (let i = 0; i < 8; i++) {
    const p = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1];
    const l = Math.hypot(...p);
    data.push(...p, p[0] / l, p[1] / l, p[2] / l);     // нормаль вершины — от центра к углу
  }
  const quads = [[1, 3, 7, 5], [0, 4, 6, 2], [2, 6, 7, 3], [0, 1, 5, 4], [4, 5, 7, 6], [0, 2, 3, 1]];
  for (const [a, b, c, d] of quads) index.push(a, b, c, a, c, d);
  return makeMesh(data, index);
}
const meshes = [cube24(), cube8(), cube24()];
const L = [0.3, 0.8, 0.5].map((v) => v / Math.hypot(0.3, 0.8, 0.5));
gl.uniform3fv(loc('uLightDir'), L);
const viewProj = mat4.multiply(mat4.perspective(Math.PI / 4, 1, 0.1, 20), mat4.lookAt([0, 1.8, 6], [0, 0, 0]));
gl.uniformMatrix4fv(loc('uViewProj'), false, viewProj);
gl.enable(gl.DEPTH_TEST);
gl.clearColor(0.1, 0.11, 0.14, 1);

function frame(time) {
  gl.disable(gl.SCISSOR_TEST);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const model = mat4.multiply(mat4.rotationX(0.5), mat4.rotationY(time / 1500));
  gl.uniformMatrix4fv(loc('uModel'), false, model);
  const w = canvas.width / 3;
  meshes.forEach((m, i) => {
    gl.viewport(Math.round(i * w), 0, Math.round(w), canvas.height);
    gl.uniform1i(loc('uMode'), i === 2 ? 1 : 0);
    gl.bindVertexArray(m.vao);
    gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const shadingPlay = playground({
  id: 'webgl-lighting-shading-play',
  title: 'Свет в вершинном и во фрагментном шейдере: один и тот же шар 8 × 6 с бликом Блинна — Фонга',
  env: 'webgl',
  size: [360, 180],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${MAT4}${SPHERE}
// Слева свет считается в ВЕРШИННОМ шейдере (цвет вершины, дальше он просто интерполируется), справа — во ФРАГМЕНТНОМ
// (интерполируется нормаль, свет считается в каждом пикселе). Шар крутится вокруг оси y: сетка (8 колец × 6 сегментов)
// движется под неподвижным светом, и слева блик то вспыхивает у вершины, то пропадает, а справа он гладкий.
const LIGHT = \`
const vec3 L = normalize(vec3(0.5, 0.6, 0.7));
const vec3 V = vec3(0.0, 0.0, 1.0);        // камера смотрит вдоль −z, поэтому «к камере» — всегда +z
vec3 shade(vec3 N) {
  N = normalize(N);
  vec3 H = normalize(L + V);                // половинный вектор (урок 42/13)
  float diff = max(dot(N, L), 0.0);
  float spec = diff > 0.0 ? pow(max(dot(N, H), 0.0), 60.0) : 0.0;
  return vec3(0.9, 0.5, 0.2) * (0.1 + 0.9 * diff) + vec3(0.9 * spec);
}\`;
const vertexLit = createProgram(gl, \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uModel, uViewProj;
uniform mat3 uNormalMatrix;
out vec3 vColor;
\${LIGHT}
void main() {
  vColor = shade(uNormalMatrix * aNormal);   // свет — тут, три числа на вершину
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
}\`, \`#version 300 es
precision highp float;
in vec3 vColor;
out vec4 color;
void main() { color = vec4(vColor, 1.0); }\`);
const fragmentLit = createProgram(gl, \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uModel, uViewProj;
uniform mat3 uNormalMatrix;
out vec3 vNormal;
void main() {
  vNormal = uNormalMatrix * aNormal;         // тут только нормаль, свет — во фрагментном шейдере
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
}\`, \`#version 300 es
precision highp float;
in vec3 vNormal;
out vec4 color;
\${LIGHT}
void main() { color = vec4(shade(vNormal), 1.0); }\`);
const sphere = createSphere(gl, 6, 8);
const viewProj = mat4.ortho(-1.2, 1.2, -1.2, 1.2, 0.1, 10);
gl.enable(gl.DEPTH_TEST);
gl.clearColor(0.1, 0.11, 0.14, 1);

function frame(time) {
  gl.disable(gl.SCISSOR_TEST);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const model = mat4.rotationY(time / 2500);
  const nm = new Float32Array([model[0], model[1], model[2], model[4], model[5], model[6], model[8], model[9], model[10]]);   // поворот: M⁻ᵀ = M
  gl.bindVertexArray(sphere.vao);
  [vertexLit, fragmentLit].forEach((program, i) => {
    gl.useProgram(program);
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uModel'), false, model);
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uViewProj'), false, mat4.multiply(viewProj, mat4.translation(0, 0, -3)));
    gl.uniformMatrix3fv(gl.getUniformLocation(program, 'uNormalMatrix'), false, nm);
    gl.viewport(i * canvas.width / 2, 0, canvas.width / 2, canvas.height);
    gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_SHORT, 0);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const stretchPlay = playground({
  id: 'webgl-lighting-stretch-play',
  title: 'Растянутый шар: нормаль через mat3(uModel) (слева) и через матрицу нормалей (справа)',
  env: 'webgl',
  size: [360, 180],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${MAT4}${NORMAL_MATRIX}${SPHERE}
// Шар растягивается по x от 1 до 2 раз и поворачивается. Свет — слева-сверху-спереди. Слева нормаль считается как mat3(uModel) · n
// (так «кажется очевидным»), справа — матрицей нормалей. Справа поверхность выглядит как гладкий эллипсоид, слева — как будто
// свет «прилип» не к тому месту.
const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uModel, uViewProj;
uniform mat3 uNormalMatrix;
out vec3 vNormal;
void main() {
  vNormal = uNormalMatrix * aNormal;
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
}\`, \`#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uLightDir;
out vec4 color;
void main() {
  float d = max(dot(normalize(vNormal), uLightDir), 0.0);
  color = vec4(vec3(1.0, 0.6, 0.2) * (0.1 + 0.9 * d), 1.0);
}\`);
gl.useProgram(program);
const loc = (n) => gl.getUniformLocation(program, n);
const sphere = createSphere(gl, 32, 64);
gl.bindVertexArray(sphere.vao);
gl.uniform3fv(loc('uLightDir'), [-0.55, 0.45, 0.7].map((v) => v / Math.hypot(-0.55, 0.45, 0.7)));
gl.uniformMatrix4fv(loc('uViewProj'), false, mat4.ortho(-2.2, 2.2, -2.2, 2.2, -5, 5));
gl.enable(gl.DEPTH_TEST);
gl.clearColor(0.1, 0.11, 0.14, 1);

function frame(time) {
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const sx = 1.5 + 0.5 * Math.sin(time / 900);
  const model = mat4.multiply(mat4.rotationZ(0.5), mat4.scaling(sx, 1, 1));
  gl.uniformMatrix4fv(loc('uModel'), false, model);
  const wrong = new Float32Array([model[0], model[1], model[2], model[4], model[5], model[6], model[8], model[9], model[10]]);
  [wrong, normalMatrix(model)].forEach((nm, i) => {
    gl.viewport(i * canvas.width / 2, 0, canvas.width / 2, canvas.height);
    gl.uniformMatrix3fv(loc('uNormalMatrix'), false, nm);
    gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_SHORT, 0);
  });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const lightsPlay = playground({
  id: 'webgl-lighting-lights-play',
  title: 'Три источника uniform-массивом: красный, зелёный и синий свет кружат вокруг шара',
  env: 'webgl',
  size: [320, 200],
  code: `
const gl = canvas.getContext('webgl2');
${HELPERS}${MAT4}${SPHERE}
// Массивы в шейдере: uniform vec3 uLightDir[3]; uniform vec3 uLightColor[3]. Из JS их заполняет ОДИН вызов uniform3fv на массив
// (9 чисел подряд) — не нужно искать «uLightDir[1]» и «uLightDir[2]» отдельно. Число источников — тоже uniform: цикл идёт до него.
const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uViewProj;
out vec3 vNormal;
void main() {
  vNormal = aNormal;                          // шар не двигается: нормаль матрицей преобразовывать не нужно
  gl_Position = uViewProj * vec4(aPos, 1.0);
}\`, \`#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uLightDir[3];
uniform vec3 uLightColor[3];
uniform int uLightCount;
out vec4 color;
void main() {
  vec3 N = normalize(vNormal);
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    if (i >= uLightCount) break;
    sum += uLightColor[i] * max(dot(N, uLightDir[i]), 0.0);     // свет складывается: у каждого источника свой вклад
  }
  color = vec4(min(vec3(0.9) * (0.08 + sum), vec3(1.0)), 1.0);
}\`);
gl.useProgram(program);
const loc = (n) => gl.getUniformLocation(program, n);
const sphere = createSphere(gl, 32, 64);
gl.bindVertexArray(sphere.vao);
gl.uniformMatrix4fv(loc('uViewProj'), false, mat4.ortho(-1.3, 1.3, -1.3, 1.3, -5, 5));
gl.uniform3fv(loc('uLightColor'), [1, 0.15, 0.15,  0.15, 1, 0.15,  0.2, 0.3, 1]);
gl.uniform1i(loc('uLightCount'), 3);
gl.enable(gl.DEPTH_TEST);
gl.clearColor(0.1, 0.11, 0.14, 1);

function frame(time) {
  const dirs = [];
  [0, 2.1, 4.2].forEach((phase, i) => {
    const a = time / (1200 + 400 * i) + phase;
    const v = [Math.cos(a), Math.sin(a * 0.8), 0.55];
    const l = Math.hypot(...v);
    dirs.push(v[0] / l, v[1] / l, v[2] / l);
  });
  gl.uniform3fv(loc('uLightDir'), new Float32Array(dirs));
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_SHORT, 0);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

// ───────────────────────── задача 1: нормали куба ─────────────────────────

const CUBE_SCENE_HEAD = `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}
const vsSource = \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uViewProj;
out vec3 vNormal;
void main() {
  vNormal = aNormal;                          // куб не двигается: нормаль в мировом пространстве = нормаль из буфера
  gl_Position = uViewProj * vec4(aPos, 1.0);
}\`;
const fsSource = \`#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uLightDir, uBase;
out vec4 color;
void main() {
  float d = max(dot(normalize(vNormal), uLightDir), 0.0);
  color = vec4(uBase * (0.1 + 0.9 * d), 1.0);   // 10% «рассеянного» света + Ламберт
}\`;
`;

const CUBE_SCENE_TAIL = `
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
const cube = createCube(gl);
const L = [0.3, 0.8, 0.5].map((v) => v / Math.hypot(0.3, 0.8, 0.5));      // направление НА источник света, длина 1
gl.uniform3fv(gl.getUniformLocation(program, 'uLightDir'), L);
gl.uniform3fv(gl.getUniformLocation(program, 'uBase'), [1, 0.6, 0.2]);
const viewProj = mat4.multiply(mat4.perspective(Math.PI / 4, 1, 0.1, 20), mat4.lookAt([2.5, 2.2, 4], [0, 0, 0]));
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uViewProj'), false, viewProj);
gl.enable(gl.DEPTH_TEST);
gl.clearColor(0.1, 0.11, 0.14, 1);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
gl.bindVertexArray(cube.vao);
gl.drawElements(gl.TRIANGLES, cube.count, gl.UNSIGNED_SHORT, 0);
`;

export const cubeNormals = exercise({
  id: 'webgl-cube-normals',
  title: 'Нормали куба: у каждой грани своя',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  starter: `${CUBE_SCENE_HEAD}
// Куб из 24 вершин (6 граней × 4 угла: углы у граней не общие). Сейчас в буфере только позиции — 3 числа на вершину,
// поэтому атрибут aNormal (location 1) не подключён, и все грани освещены одинаково (вернее, никак).
// TODO: положить в КАЖДУЮ вершину ещё и нормаль её грани — вектор n из массива faces, он уже есть в цикле:
//   • в данные после позиции добавить 3 числа нормали (на вершину теперь 6 float = 24 байта);
//   • stride обоих атрибутов — 24; нормаль (location 1) начинается со смещения 12; не забудь enableVertexAttribArray(1).
function createCube(gl) {
  const faces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];     // направления граней = нормали
  const data = [], index = [];
  faces.forEach((n, f) => {
    const axis = n.findIndex((v) => v !== 0);
    const [ua, va] = [0, 1, 2].filter((a) => a !== axis);
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0];
      p[axis] = n[axis]; p[ua] = su; p[va] = sv;
      data.push(...p);
    }
    index.push(f * 4, f * 4 + 1, f * 4 + 2,   f * 4, f * 4 + 2, f * 4 + 3);
  });
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
  gl.enableVertexAttribArray(0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  return { vao, count: index.length };
}
${CUBE_SCENE_TAIL}`,
  solution: `${CUBE_SCENE_HEAD}
function createCube(gl) {
  const faces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const data = [], index = [];
  faces.forEach((n, f) => {
    const axis = n.findIndex((v) => v !== 0);
    const [ua, va] = [0, 1, 2].filter((a) => a !== axis);
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0];
      p[axis] = n[axis]; p[ua] = su; p[va] = sv;
      data.push(...p, ...n);
    }
    index.push(f * 4, f * 4 + 1, f * 4 + 2,   f * 4, f * 4 + 2, f * 4 + 3);
  });
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
  return { vao, count: index.length };
}
${CUBE_SCENE_TAIL}`,
  tests: `${TLIB}
// Камера (2.5, 2.2, 4) смотрит в начало координат, поэтому видны три грани: верхняя (+y), передняя (+z), правая (+x).
// Центры граней на экране 64 × 64 (y снизу): +y — (32, 46), +z — (23, 26), +x — (46, 28).
const LD = tUnit([0.3, 0.8, 0.5]);
it('верхняя грань (нормаль +y): яркая — 0.1 + 0.9 · 0.81', () => {
  expect(closeTo(pixel(32, 46), tShade([0, 1, 0], LD))).toBe(true);
});
it('передняя грань (нормаль +z): темнее — 0.1 + 0.9 · 0.50', () => {
  expect(closeTo(pixel(23, 26), tShade([0, 0, 1], LD))).toBe(true);
});
it('правая грань (нормаль +x): самая тёмная — 0.1 + 0.9 · 0.30', () => {
  expect(closeTo(pixel(46, 28), tShade([1, 0, 0], LD))).toBe(true);
});
it('в буфере 24 вершины по 6 float (576 байт), нормаль — атрибут 1 со смещением 12, stride 24', () => {
  expect(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE)).toBe(576);
  expect(gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_ENABLED)).toBe(true);
  expect(gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_STRIDE)).toBe(24);
  expect(gl.getVertexAttribOffset(1, gl.VERTEX_ATTRIB_ARRAY_POINTER)).toBe(12);
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видит шейдер без нормали', text: 'Фрагментный шейдер считает `dot(N, L)`. Атрибут `aNormal` не подключён, и значение берётся из «текущего значения атрибута» — по умолчанию `(0, 0, 0, 1)`. Нормаль нулевая, `normalize` от неё не определён, свет — мусор: у всех граней одинаковая заливка, никакого объёма.' },
      { title: 'Почему вершин 24, а не 8', text: 'У куба 8 углов, но у каждого угла сходятся **три** грани с тремя разными нормалями. Нормаль — атрибут вершины, а у одной вершины значение только одно. Поэтому каждый угол заводится три раза — по разу на грань: 6 граней × 4 угла = 24 вершины. Позиции у них повторяются, нормали — нет.' },
      { title: 'Что положить в буфер', text: 'Для каждой вершины сначала три числа позиции, потом три числа нормали грани (она уже лежит в переменной `n`): `data.push(...p, ...n)`. Теперь одна вершина — 6 float по 4 байта = **24 байта**. Всего 24 вершины × 24 байта = 576 байт.', code: 'data.push(...p, ...n);' },
      { title: 'Подключить атрибуты', text: 'Оба атрибута читают один буфер, поэтому `stride` у обоих — 24 (шаг от вершины к вершине). Позиция начинается с байта 0, нормаль — с байта 12 (после трёх float позиции). И включить: `enableVertexAttribArray(1)` — иначе атрибут 1 так и останется со значением по умолчанию.', code: 'gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);\ngl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);\ngl.enableVertexAttribArray(1);' },
      { title: 'Проверка на числах', text: 'Свет направлен «на источник» вдоль `L ≈ (0.30, 0.81, 0.50)`. Верх: `N·L = 0.81`, яркость `0.1 + 0.9 · 0.81 = 0.83`. Перед: `0.1 + 0.9 · 0.50 = 0.55`. Правая: `0.1 + 0.9 · 0.30 = 0.37`. Три грани — три разные яркости.' },
    ],
    mistakes: [
      'Поменять `stride` у позиции на 24, а у нормали оставить 12 (или наоборот): обе должны перешагивать целую вершину — 24 байта.',
      'Смещение нормали 3 вместо 12: смещение в **байтах**, а не в числах.',
      'Забыть `enableVertexAttribArray(1)`: ошибки нет, нормаль по-прежнему `(0, 0, 0)`.',
    ],
  },
  hints: [
    'Одна вершина теперь — 3 числа позиции и 3 числа нормали. Сколько это байт?',
    'Нормаль грани уже лежит в `n`: в цикле `data.push(...p)` дополни её.',
    'Оба `vertexAttribPointer` должны получить stride 24; у нормали смещение — 12 байт (после позиции).',
  ],
});

// ───────────────────────── задача 2: 🐞 нормаль без normalize ─────────────────────────

const NORMALIZE_SCENE = (line: string) => `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}
// Полоса на весь холст: левые вершины с нормалью (−0.8, 0, 0.6), правые — (0.8, 0, 0.6). Обе нормали длиной 1.
// Так выглядит «выгнутая» поверхность вроде цилиндра: слева она смотрит чуть влево, справа — чуть вправо, посередине — прямо на нас.
// Свет падает прямо на нас: L = (0, 0, 1), поэтому яркость = z-компонента нормали.
const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec2 aPos;
layout(location = 1) in vec3 aNormal;
out vec3 vNormal;
void main() {
  vNormal = aNormal;
  gl_Position = vec4(aPos, 0.0, 1.0);
}\`, \`#version 300 es
precision highp float;
in vec3 vNormal;
out vec4 color;
const vec3 L = vec3(0.0, 0.0, 1.0);
void main() {
${line}
  float d = max(dot(N, L), 0.0);
  color = vec4(vec3(d), 1.0);
}\`);
gl.useProgram(program);
const data = new Float32Array([
  -1, -1,  -0.8, 0, 0.6,
   1, -1,   0.8, 0, 0.6,
   1,  1,   0.8, 0, 0.6,
  -1, -1,  -0.8, 0, 0.6,
   1,  1,   0.8, 0, 0.6,
  -1,  1,  -0.8, 0, 0.6,
]);
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0);
gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);
gl.enableVertexAttribArray(0);
gl.enableVertexAttribArray(1);
gl.clearColor(0, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.drawArrays(gl.TRIANGLES, 0, 6);
`;

export const normalizeBug = exercise({
  id: 'webgl-normalize-bug',
  title: '🐞 Тусклая середина: нормаль после интерполяции',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: NORMALIZE_SCENE(`  vec3 N = vNormal;                     // БАГ: нормаль пришла из интерполяции — а длина осталась 1?
  // По нашим расчётам в центре яркость должна быть 1.0 (белый), а на краях — 0.6. Сейчас вся полоса одного тусклого серого.`),
  solution: NORMALIZE_SCENE(`  vec3 N = normalize(vNormal);`),
  tests: `
// Полоса — линейное смешение двух нормалей. Нормаль в пикселе x: (−0.8 + 1.6 · t, 0, 0.6), t = (x + 0.5) / 64; после normalize
// её z-компонента = яркость: в центре ≈ 1.0 (255), на четверти ширины 0.84 (214).
const tt = (x) => (x + 0.5) / 64;
const want = (x) => { const nx = -0.8 + 1.6 * tt(x); return Math.round(255 * 0.6 / Math.hypot(nx, 0.6)); };
it('центр полосы белый: нормаль длиной 1 направлена прямо на свет', () => {
  expect(Math.abs(pixel(32, 32)[0] - want(32))).toBeLessThanOrEqual(3);
  expect(pixel(32, 32)[0]).toBeGreaterThanOrEqual(250);
});
it('на четверти ширины яркость 0.84 (≈ 214), а не 0.6 (153)', () => {
  expect(Math.abs(pixel(16, 32)[0] - want(16))).toBeLessThanOrEqual(3);
  expect(Math.abs(pixel(48, 32)[0] - want(48))).toBeLessThanOrEqual(3);
});
it('яркость плавно растёт от края к центру и симметрична', () => {
  const v = [4, 12, 20, 28].map((x) => pixel(x, 32)[0]);
  expect(v[0] < v[1] && v[1] < v[2] && v[2] < v[3]).toBe(true);
  expect(Math.abs(pixel(8, 32)[0] - pixel(55, 32)[0])).toBeLessThanOrEqual(3);
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что нарисовано сейчас', text: 'Две вершины слева имеют нормаль `(−0.8, 0, 0.6)`, справа — `(0.8, 0, 0.6)`. Обе длиной `√(0.64 + 0.36) = 1`. Между ними видеокарта интерполирует (смешивает) **каждое число отдельно**: в середине получится `((−0.8 + 0.8)/2, 0, 0.6) = (0, 0, 0.6)`.' },
      { title: 'Длина после интерполяции', text: 'Длина полученной нормали — `0.6`, а не 1: смесь двух единичных векторов, смотрящих в разные стороны, короче каждого из них. `dot(N, L)` с `L = (0, 0, 1)` даёт 0.6, и полоса везде серая 0.6 → 153. Сам вектор «смотрит» правильно (прямо на нас) — испорчена только длина, а `dot` с единичным `L` равен длине, умноженной на косинус.' },
      { title: 'Исправление', text: 'Нормализовать во **фрагментном** шейдере: `vec3 N = normalize(vNormal);`. Тогда в центре `(0, 0, 0.6)` превратится в `(0, 0, 1)` и яркость станет 1.0 (255); на четверти ширины `(−0.39, 0, 0.6)` — длина `0.714`, после деления z = `0.6 / 0.714 = 0.84` (214).', code: 'vec3 N = normalize(vNormal);' },
      { title: 'Почему не в вершинном', text: '`normalize` в вершинном шейдере ничего не изменит: нормали в вершинах и так единичные, а ломает длину интерполяция уже **после** вершинного шейдера. Единственное место, где можно починить, — фрагментный шейдер, после интерполяции.' },
    ],
    mistakes: [
      'Добавить `normalize(aNormal)` в вершинный шейдер: нормали в вершинах уже единичные, интерполяция всё равно сократит длину.',
      'Нормализовать `L`, а не `N`: свет и так единичный, дело в нормали.',
      'Умножить результат на константу, чтобы «осветлить»: края потеряют правильные значения и картина станет неверной.',
    ],
  },
  hints: [
    'Посчитай нормаль в середине полосы: среднее двух нормалей `(−0.8, 0, 0.6)` и `(0.8, 0, 0.6)`. Какова её длина?',
    'Где в конвейере меняется длина вектора — до вершинного шейдера, в нём или после?',
    'Исправление — одна строка во фрагментном шейдере: `normalize(...)`.',
  ],
});

// ───────────────────────── задача 3: 🔧 normalMatrix ─────────────────────────

const NORMAL_MATRIX_DEMO = `
{ // ── демо для превью (тесты его не видят): верхний ряд — mat3(model) · n, нижний — ВАШ normalMatrix(model) ──
  try {
    ${HELPERS}${MAT4}${SPHERE}
    const program = createProgram(gl, \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uModel, uViewProj;
uniform mat3 uNormalMatrix;
out vec3 vNormal;
void main() {
  vNormal = uNormalMatrix * aNormal;
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
}\`, \`#version 300 es
precision highp float;
in vec3 vNormal;
out vec4 color;
void main() {
  float d = max(dot(normalize(vNormal), normalize(vec3(-0.55, 0.45, 0.7))), 0.0);
  color = vec4(vec3(1.0, 0.6, 0.2) * (0.1 + 0.9 * d), 1.0);
}\`);
    gl.useProgram(program);
    const sphere = createSphere(gl, 24, 48);
    gl.bindVertexArray(sphere.vao);
    const model = mat4.multiply(mat4.rotationZ(0.5), mat4.scaling(1.6, 1, 1));
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uModel'), false, model);
    gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uViewProj'), false, mat4.ortho(-2.2, 2.2, -1.1, 1.1, -5, 5));
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.1, 0.11, 0.14, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const wrong = new Float32Array([model[0], model[1], model[2], model[4], model[5], model[6], model[8], model[9], model[10]]);
    const mine = normalMatrix(model);
    [[wrong, 0.5], [mine, 0]].forEach(([nm, y0]) => {
      gl.viewport(0, canvas.height * y0, canvas.width, canvas.height / 2);
      gl.uniformMatrix3fv(gl.getUniformLocation(program, 'uNormalMatrix'), false, nm);
      gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_SHORT, 0);
    });
    console.log('normalMatrix(масштаб 1.6 по x, поворот 0.5 рад) =', Array.from(mine).map((v) => +v.toFixed(3)));
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const normalMatrixTask = exercise({
  id: 'webgl-normal-matrix',
  title: '🔧 normalMatrix(model): матрица для нормалей',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: NORMAL_MATRIX_DEMO,
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });

// Матрица нормалей: превращает нормаль из пространства объекта в мировое так, чтобы она осталась ПЕРПЕНДИКУЛЯРНОЙ поверхности,
// даже если объект растянут по одной оси сильнее, чем по другой.
//   вход:  model — 16 чисел (mat4 по столбцам: элемент «строка r, столбец c» лежит в model[c * 4 + r]); перенос (12–14) не нужен
//   выход: Float32Array из 9 чисел — mat3 по столбцам (для uniformMatrix3fv), равная ОБРАТНОЙ ТРАНСПОНИРОВАННОЙ от левого верхнего 3×3
// Подсказка по вычислению (вывод в уроке): пусть c0, c1, c2 — три столбца 3×3-куска, det = c0 · (c1 × c2). Тогда столбцы ответа:
//   c1 × c2,   c2 × c0,   c0 × c1   — каждый делится на det.
// Входную матрицу не менять.
function normalMatrix(model) {
  return new Float32Array([1, 0, 0,  0, 1, 0,  0, 0, 1]);   // TODO: сейчас единичная — как будто объект не растянут
}
`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });

function normalMatrix(model) {
  const c0 = [model[0], model[1], model[2]], c1 = [model[4], model[5], model[6]], c2 = [model[8], model[9], model[10]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const r0 = cross(c1, c2), r1 = cross(c2, c0), r2 = cross(c0, c1);
  const det = c0[0] * r0[0] + c0[1] * r0[1] + c0[2] * r0[2];
  return new Float32Array([...r0, ...r1, ...r2].map((v) => v / det));
}
`,
  tests: `${TLIB}${MAT4}
const flat = (m) => Array.from(m, rnd);
const mulV = (m, v) => [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2]);      // mat4 · вектор (без переноса)
const mulN = (n, v) => [0, 1, 2].map((r) => n[r] * v[0] + n[3 + r] * v[1] + n[6 + r] * v[2]);      // mat3 · вектор
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

it('единичная матрица → единичная 3×3, длина 9 и Float32Array', () => {
  const r = normalMatrix(mat4.multiply(mat4.translation(0, 0, 0), mat4.scaling(1, 1, 1)));
  expect(r).toBeInstanceOf(Float32Array);
  expect(r.length).toBe(9);
  expect(flat(r)).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
});
it('масштаб (2, 1, 1) → диагональ (0.5, 1, 1): растянутое направление нормали сжимается', () => {
  expect(flat(normalMatrix(mat4.scaling(2, 1, 1)))).toEqual([0.5, 0, 0, 0, 1, 0, 0, 0, 1]);
});
it('масштаб (2, 4, 5) → диагональ (1/2, 1/4, 1/5)', () => {
  expect(flat(normalMatrix(mat4.scaling(2, 4, 5)))).toEqual([0.5, 0, 0, 0, 0.25, 0, 0, 0, 0.2]);
});
it('перенос на нормали не влияет', () => {
  expect(flat(normalMatrix(mat4.translation(5, 6, 7)))).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
});
it('чистый поворот: обратная транспонированная = сама матрица поворота (3×3)', () => {
  const m = mat4.multiply(mat4.rotationY(0.7), mat4.rotationX(0.3));
  const want = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
  expect(flat(normalMatrix(m))).toEqual(want.map(rnd));
});
it('сдвиг (shear): x' + "'" + ' = x + y → столбцы (1, −1, 0), (0, 1, 0), (0, 0, 1) — порядок по столбцам', () => {
  const shear = new Float32Array([1, 0, 0, 0,   1, 1, 0, 0,   0, 0, 1, 0,   0, 0, 0, 1]);
  expect(flat(normalMatrix(shear))).toEqual([1, -1, 0, 0, 1, 0, 0, 0, 1]);
});
it('главное свойство: нормаль остаётся перпендикулярной поверхности после масштаба + поворота + сдвига', () => {
  const models = [
    mat4.multiply(mat4.rotationZ(0.5), mat4.scaling(1.6, 1, 1)),
    mat4.multiply(mat4.rotationY(1.1), mat4.multiply(mat4.scaling(3, 0.5, 2), mat4.rotationX(0.4))),
    new Float32Array([1, 0, 0, 0,   1, 1, 0, 0,   0.5, 0, 2, 0,   9, 9, 9, 1]),
  ];
  const tangents = [[[1, 0, 0], [0, 1, 0]], [[1, 2, -1], [0, 1, 3]], [[0.3, -1, 2], [2, 0.5, 1]]];
  for (const m of models) {
    const nm = normalMatrix(m);
    for (const [t1, t2] of tangents) {
      const n = cross3(t1, t2);                                 // нормаль плоскости, натянутой на t1 и t2
      const n2 = mulN(nm, n);                                   // её после матрицы нормалей
      const e1 = mulV(m, t1), e2 = mulV(m, t2);                 // касательные после модельной матрицы
      const len = Math.hypot(...n2) * Math.max(Math.hypot(...e1), Math.hypot(...e2));
      expect(Math.abs(tDot(n2, e1)) / len).toBeLessThan(1e-4);
      expect(Math.abs(tDot(n2, e2)) / len).toBeLessThan(1e-4);
    }
  }
});
it('входная матрица не меняется', () => {
  const m = mat4.multiply(mat4.rotationZ(0.5), mat4.scaling(1.6, 2, 1));
  const copy = Array.from(m);
  normalMatrix(m);
  expect(Array.from(m)).toEqual(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это нужно', text: 'Растянем объект по x в 2 раза. Поверхность-линия от `(0, 1)` до `(1, 0)` имеет направление `t = (1, −1)` и нормаль `n = (1, 1)` (`t·n = 0`). После растяжения `M = diag(2, 1)`: `t′ = (2, −1)`, а если и нормаль растянуть той же матрицей — `n′ = (2, 1)`. Проверка: `t′·n′ = 4 − 1 = 3 ≠ 0` — нормаль перестала быть перпендикулярной. Нужна другая матрица `G` для нормалей.' },
      { title: 'Вывод G', text: 'Условие: `(G·n)·(M·t) = 0` для любых `t`, `n` с `n·t = 0`. Запишем скалярное произведение как `nᵀ·Gᵀ·M·t`. Оно равно `nᵀ·t` (то есть нулю), когда `Gᵀ·M = единичная`, то есть `Gᵀ = M⁻¹` и `G = (M⁻¹)ᵀ` — **обратная транспонированная**. Для `diag(2, 1)`: `G = diag(0.5, 1)`, `n′ = (0.5, 1)`, `t′·n′ = 2·0.5 − 1 = 0` ✓.' },
      { title: 'Как посчитать без общей функции обращения', text: 'У матрицы 3×3 со столбцами `c0, c1, c2` обратная имеет **строки** `c1×c2`, `c2×c0`, `c0×c1`, делённые на `det = c0·(c1×c2)`. А в обратной *транспонированной* строки становятся столбцами — значит, столбцы ответа сразу `c1×c2`, `c2×c0`, `c0×c1`, делённые на `det`. Проверка на масштабе `(2, 1, 1)`: `c1×c2 = (0,1,0)×(0,0,1) = (1, 0, 0)`, `det = 2` → первый столбец `(0.5, 0, 0)` ✓.' },
      { title: 'Код', text: 'Достать три столбца из `model` (в нём столбцы идут подряд по 4 числа: 0–2, 4–6, 8–10; четвёртое число каждого столбца и перенос не нужны), посчитать три векторных произведения, `det`, разделить, вернуть в порядке столбцов.', code: 'const r0 = cross(c1, c2), r1 = cross(c2, c0), r2 = cross(c0, c1);\nconst det = dot(c0, r0);\nreturn new Float32Array([...r0, ...r1, ...r2].map((v) => v / det));' },
    ],
    mistakes: [
      'Вернуть левый верхний 3×3 кусок `model` как есть: для поворота это верно, для растяжения — нет (нормаль перестанет быть перпендикулярной).',
      'Забыть поделить на `det`: форма матрицы верная, но масштаб нормали неверный (потом `normalize` частично прячет баг, а при растяжении 1.6 — нет).',
      'Перепутать порядок — вернуть **по строкам**: на симметричных матрицах (масштаб) незаметно, на сдвиге и повороте — ошибка. `uniformMatrix3fv` ждёт столбцы.',
    ],
  },
  hints: [
    'Нужна обратная транспонированная от левого верхнего 3×3. Столбцы этого куска — `model[0..2]`, `model[4..6]`, `model[8..10]`.',
    'Не нужно писать общее обращение матриц: у 3×3 столбцы обратной транспонированной — это векторные произведения двух других столбцов, делённые на определитель.',
    '`det = c0 · (c1 × c2)`; ответ — `[c1×c2, c2×c0, c0×c1]`, каждое число разделить на `det`.',
  ],
});

// ───────────────────────── задача 4: освещённая сфера ─────────────────────────

const SPHERE_SCENE_TAIL = `
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
const loc = (n) => gl.getUniformLocation(program, n);
const sphere = createSphere(gl, 32, 64);
gl.uniformMatrix4fv(loc('uModel'), false, mat4.translation(0, 0, 0));
gl.uniformMatrix4fv(loc('uView'), false, mat4.lookAt([0, 0, 5], [0, 0, 0]));
gl.uniformMatrix4fv(loc('uProjection'), false, mat4.ortho(-1.25, 1.25, -1.25, 1.25, 0.1, 10));
gl.uniformMatrix3fv(loc('uNormalMatrix'), false, [1, 0, 0, 0, 1, 0, 0, 0, 1]);
const L = [0.5, 0.5, 0.7].map((v) => v / Math.hypot(0.5, 0.5, 0.7));
gl.uniform3fv(loc('uLightDir'), L);
gl.uniform3fv(loc('uBase'), [1, 0.6, 0.2]);
gl.enable(gl.DEPTH_TEST);
gl.clearColor(0.1, 0.11, 0.14, 1);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
gl.bindVertexArray(sphere.vao);
gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_SHORT, 0);
`;

export const lightedSphere = exercise({
  id: 'webgl-lit-sphere',
  title: 'Освещённая сфера: сетка, нормали, индексы',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}${SPHERE_SHADERS}
// createSphere(gl, rings, segments) — шар радиуса 1 с центром в начале координат из сетки «широта × долгота».
//   rings — число колец (по широте), segments — число сегментов (по долготе); вершин (rings + 1) · (segments + 1):
//   на каждом кольце лишняя вершина — копия первой, шов (так проще с индексами и текстурными координатами).
//   вершина (i, j): θ = π · i / rings (0 — северный полюс, y = 1), φ = 2π · j / segments;
//     x = sin θ · cos φ,   y = cos θ,   z = sin θ · sin φ
//   нормаль у шара радиуса 1 равна самой позиции; в буфере на вершину 6 float: позиция, потом нормаль (stride 24, нормаль со смещения 12)
//   индексы (Uint16Array): для клетки (i, j) с a = i · (segments + 1) + j и b = a + segments + 1 — два треугольника (a, b, a + 1) и (b, b + 1, a + 1)
//   возвращает { vao, count } — VAO остаётся привязанным, count — число индексов (6 · rings · segments)
function createSphere(gl, rings, segments) {
  // TODO
  return { vao: gl.createVertexArray(), count: 0 };
}
${SPHERE_SCENE_TAIL}`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}${SPHERE_SHADERS}
${SPHERE}
${SPHERE_SCENE_TAIL}`,
  tests: `${TLIB}
// Ортографическая камера −1.25…1.25 на 64 пикселя: пиксель (x, y) ↔ точка шара (X, Y, z = √(1 − X² − Y²)); нормаль = эта точка.
const LS = tUnit([0.5, 0.5, 0.7]);
const sphereN = (px, py) => { const X = (px + 0.5) / 64 * 2.5 - 1.25, Y = (py + 0.5) / 64 * 2.5 - 1.25; return [X, Y, Math.sqrt(1 - X * X - Y * Y)]; };
it('центр шара: нормаль ≈ (0, 0, 1)', () => {
  expect(closeTo(pixel(32, 32), tShade(sphereN(32, 32), LS), 5)).toBe(true);
});
it('освещённая сторона (вверху справа) ярче, теневая (внизу слева) почти ambient', () => {
  expect(closeTo(pixel(44, 46), tShade(sphereN(44, 46), LS), 5)).toBe(true);
  expect(closeTo(pixel(18, 16), tShade(sphereN(18, 16), LS), 5)).toBe(true);
  expect(pixel(44, 46)[0]).toBeGreaterThan(pixel(18, 16)[0] + 100);
});
it('вне шара — фон', () => {
  expect(closeTo(pixel(2, 2), [26, 28, 36], 2)).toBe(true);
});
it('createSphere(gl, 4, 8): 45 вершин по 24 байта и 192 индекса Uint16', () => {
  const s = createSphere(gl, 4, 8);
  expect(s.count).toBe(6 * 4 * 8);
  expect(gl.getBufferParameter(gl.ARRAY_BUFFER, gl.BUFFER_SIZE)).toBe(45 * 24);
  expect(gl.getBufferParameter(gl.ELEMENT_ARRAY_BUFFER, gl.BUFFER_SIZE)).toBe(192 * 2);
});
it('нормаль — атрибут 1 со смещением 12, stride 24; ошибок WebGL нет', () => {
  createSphere(gl, 4, 8);
  expect(gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_ENABLED)).toBe(true);
  expect(gl.getVertexAttrib(1, gl.VERTEX_ATTRIB_ARRAY_STRIDE)).toBe(24);
  expect(gl.getVertexAttribOffset(1, gl.VERTEX_ATTRIB_ARRAY_POINTER)).toBe(12);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое сетка «широта × долгота»', text: 'Шар разрезаем на `rings` горизонтальных поясов и `segments` долек, как глобус. Вершины — пересечения линий: `(rings + 1) · (segments + 1)` штук. На каждом кольце вершин на одну больше, чем сегментов: последняя повторяет первую (шов), так индексы получаются одинаковыми для всех клеток.' },
      { title: 'Позиция и нормаль', text: 'Для широты `θ = π·i/rings` (от 0 на северном полюсе до π на южном) и долготы `φ = 2π·j/segments`: `x = sin θ · cos φ`, `y = cos θ`, `z = sin θ · sin φ`. Для шара радиуса 1 из центра нормаль к поверхности смотрит **по радиусу**, то есть совпадает с позицией — второй раз считать не нужно, просто положить те же три числа.', code: 'data.push(x, y, z,  x, y, z);' },
      { title: 'Индексы клетки', text: 'Клетка между кольцами `i` и `i+1` и долготами `j` и `j+1` — четыре вершины: `a = i·(segments+1) + j` (верхняя левая), `a+1` (верхняя правая), `b = a + segments + 1` (нижняя левая), `b+1` (нижняя правая). Два треугольника: `(a, b, a+1)` и `(b, b+1, a+1)` — 6 индексов, всего `6 · rings · segments`.', code: 'index.push(a, b, a + 1,   b, b + 1, a + 1);' },
      { title: 'Буфер и атрибуты', text: 'Оба атрибута читают один буфер из 6 float на вершину: позиция (смещение 0) и нормаль (смещение 12), stride 24. Индексы — `Uint16Array` (65 535 вершин хватит с запасом). VAO привязать **до** настройки атрибутов, `ELEMENT_ARRAY_BUFFER` привязать, пока VAO активен: привязка индексов запоминается в VAO.' },
    ],
    mistakes: [
      'Забыть повторную вершину на шве (`j` до `segments - 1` вместо `segments`): между последним и первым сегментом остаётся щель.',
      'Писать нормаль как `(x, y, z)` для растянутого объекта: для шара радиуса 1 всё верно, но матрица нормалей для растяжения нужна всё равно (следующая задача).',
      'Привязать `ELEMENT_ARRAY_BUFFER` до `bindVertexArray`: привязка индексов хранится в VAO — буфер окажется привязанным не к тому VAO.',
    ],
  },
  hints: [
    'Двойной цикл: внешний по `i = 0…rings` (включительно!), внутренний по `j = 0…segments` (тоже включительно).',
    'Позиция по формулам из условия, нормаль — те же три числа. Индексы — отдельный двойной цикл до `rings − 1` и `segments − 1`.',
    'Не забудь `vertexAttribPointer(1, 3, FLOAT, false, 24, 12)` и `enableVertexAttribArray(1)`.',
  ],
});

// ───────────────────────── задача 5: 🐞 растянутый шар ─────────────────────────

const STRETCH_HEAD = `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}${NORMAL_MATRIX}${SPHERE}
`;

const STRETCH_TAIL = (nmUpload: string) => `
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
const loc = (n) => gl.getUniformLocation(program, n);
const sphere = createSphere(gl, 32, 64);
// Шар растянут по x в 1.6 раза и повёрнут на 0.5 рад вокруг z: получился наклонный эллипсоид.
const model = mat4.multiply(mat4.rotationZ(0.5), mat4.scaling(1.6, 1, 1));
gl.uniformMatrix4fv(loc('uModel'), false, model);
gl.uniformMatrix4fv(loc('uView'), false, mat4.lookAt([0, 0, 5], [0, 0, 0]));
gl.uniformMatrix4fv(loc('uProjection'), false, mat4.ortho(-2, 2, -2, 2, 0.1, 10));
${nmUpload}
gl.uniform3fv(loc('uLightDir'), [0.7, 0.3, 0.65].map((v) => v / Math.hypot(0.7, 0.3, 0.65)));
gl.uniform3fv(loc('uBase'), [1, 0.6, 0.2]);
gl.enable(gl.DEPTH_TEST);
gl.clearColor(0.1, 0.11, 0.14, 1);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
gl.bindVertexArray(sphere.vao);
gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_SHORT, 0);
`;

export const stretchBug = exercise({
  id: 'webgl-stretch-bug',
  title: '🐞 Растянутый шар светится «не там»',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `${STRETCH_HEAD}
// Наклонный эллипсоид (шар 1.6 × 1 × 1, повёрнутый на 0.5 рад). Освещение выглядит неправдоподобно: яркие и тёмные зоны
// лежат не там, где должны (ожидаем гладкий эллипсоид с тенью на левом нижнем краю).
// Функция normalMatrix(model) выше уже написана (решение предыдущей задачи).
const vsSource = \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uModel, uView, uProjection;
out vec3 vNormal;
void main() {
  vNormal = mat3(uModel) * aNormal;           // «очевидно»: нормаль поворачиваем так же, как позицию
  gl_Position = uProjection * uView * uModel * vec4(aPos, 1.0);
}\`;
const fsSource = \`#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uLightDir, uBase;
out vec4 color;
void main() {
  float d = max(dot(normalize(vNormal), uLightDir), 0.0);
  color = vec4(uBase * (0.1 + 0.9 * d), 1.0);
}\`;
${STRETCH_TAIL('// TODO: нормалям нужна своя матрица')}`,
  solution: `${STRETCH_HEAD}
const vsSource = \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uModel, uView, uProjection;
uniform mat3 uNormalMatrix;
out vec3 vNormal;
void main() {
  vNormal = uNormalMatrix * aNormal;
  gl_Position = uProjection * uView * uModel * vec4(aPos, 1.0);
}\`;
const fsSource = \`#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uLightDir, uBase;
out vec4 color;
void main() {
  float d = max(dot(normalize(vNormal), uLightDir), 0.0);
  color = vec4(uBase * (0.1 + 0.9 * d), 1.0);
}\`;
${STRETCH_TAIL("gl.uniformMatrix3fv(loc('uNormalMatrix'), false, normalMatrix(model));")}`,
  tests: `${TLIB}
// Эллипсоид M = Rz(0.5) · diag(1.6, 1, 1). Пиксель → точка на нём: s = M⁻¹ · (X, Y, z) лежит на единичном шаре, нормаль = M⁻ᵀ · s.
const TH = 0.5, A = 1.6, CS = Math.cos(TH), SN = Math.sin(TH);
const LE = tUnit([0.7, 0.3, 0.65]);
const ellipsoidN = (px, py) => {
  const X = (px + 0.5) / 64 * 4 - 2, Y = (py + 0.5) / 64 * 4 - 2;
  const sx = (CS * X + SN * Y) / A, sy = -SN * X + CS * Y;
  const z = Math.sqrt(1 - sx * sx - sy * sy);
  const v = [sx / A, sy, z];                                // M⁻ᵀ · s = Rz · diag(1/1.6, 1, 1) · s
  return [CS * v[0] - SN * v[1], SN * v[0] + CS * v[1], v[2]];
};
it('справа от центра (44, 36): нормаль эллипсоида, а не растянутая нормаль шара', () => {
  expect(closeTo(pixel(44, 36), tShade(ellipsoidN(44, 36), LE), 5)).toBe(true);
});
it('в тени слева (20, 28) и (16, 34)', () => {
  expect(closeTo(pixel(20, 28), tShade(ellipsoidN(20, 28), LE), 5)).toBe(true);
  expect(closeTo(pixel(16, 34), tShade(ellipsoidN(16, 34), LE), 5)).toBe(true);
});
it('снизу и сверху: (36, 44), (28, 20)', () => {
  expect(closeTo(pixel(36, 44), tShade(ellipsoidN(36, 44), LE), 5)).toBe(true);
  expect(closeTo(pixel(28, 20), tShade(ellipsoidN(28, 20), LE), 5)).toBe(true);
});
it('ошибок WebGL нет', () => {
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что сломано', text: 'В вершинном шейдере нормаль поворачивается и **растягивается** тем же `mat3(uModel)`, что и позиция. Для поворота это верно, но у эллипсоида из-за растяжения по x нормаль перестаёт быть перпендикулярной поверхности — склонена в сторону растяжения. Свет лёг по склонённым нормалям и «поехал».' },
      { title: 'Чем заменить', text: 'Для нормалей нужна обратная транспонированная матрица (`normalMatrix` из прошлой задачи: у растяжения она сжимает, а не растягивает, у поворота совпадает с поворотом). В шейдере — новый `uniform mat3 uNormalMatrix`, и `vNormal = uNormalMatrix * aNormal`.', code: 'uniform mat3 uNormalMatrix;\n// ...\nvNormal = uNormalMatrix * aNormal;' },
      { title: 'Передать из JS', text: '`uniformMatrix3fv(location, false, normalMatrix(model))`: 9 чисел по столбцам (`transpose` — `false`; `normalMatrix` уже вернул столбцы). Если выставить `true`, матрица будет транспонирована ещё раз — то есть получится **обратная**, не обратная транспонированная: для масштаба без поворота не заметишь, для наклонного эллипсоида — снова неверно.', code: "gl.uniformMatrix3fv(loc('uNormalMatrix'), false, normalMatrix(model));" },
      { title: 'Проверка на числах', text: 'В пикселе (44, 36) точка шара до растяжения — примерно `s = (0.58, 0.09, 0.81)`; правильная нормаль эллипсоида после матрицы нормалей даёт яркость ≈ 227, а «растянутая нормаль шара» — ≈ 254, пересвечено. Разница в 27 уровней видна и тесту, и глазу.' },
    ],
    mistakes: [
      'Оставить `mat3(uModel)` в шейдере и «починить» `normalize` в другом месте: длина тут ни при чём, неверно **направление**.',
      'Передать `uniformMatrix3fv(..., true, normalMatrix(model))`: `transpose = true` уместен для данных по строкам; здесь они по столбцам.',
      'Передать 16 чисел `model` в `uniformMatrix3fv`: нужно ровно 9 — иначе `INVALID_VALUE`.',
    ],
  },
  hints: [
    'Сравни: что делает `mat3(uModel)` с нормалью при растяжении — сжимает или растягивает? А что нужно?',
    'Функция `normalMatrix(model)` уже есть выше — осталось дойти до шейдера: объяви `uniform mat3` и положи в неё результат.',
    'Для 9 чисел — `gl.uniformMatrix3fv(loc, false, ...)`: вторым аргументом `false`, данные по столбцам.',
  ],
});

// ───────────────────────── задача 6: несколько источников ─────────────────────────

const LIGHTS_SHADERS = `
const vsSource = \`#version 300 es
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNormal;
uniform mat4 uViewProj;
out vec3 vNormal;
void main() {
  vNormal = aNormal;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}\`;
const fsSource = \`#version 300 es
precision highp float;
in vec3 vNormal;
uniform vec3 uLightDir[3];
uniform vec3 uLightColor[3];
uniform int uLightCount;
out vec4 color;
void main() {
  vec3 N = normalize(vNormal);
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    if (i >= uLightCount) break;
    sum += uLightColor[i] * max(dot(N, uLightDir[i]), 0.0);
  }
  color = vec4(min(vec3(0.1) + sum, vec3(1.0)), 1.0);
}\`;
`;

const LIGHTS_TAIL = `
const program = createProgram(gl, vsSource, fsSource);
gl.useProgram(program);
const sphere = createSphere(gl, 32, 64);
gl.uniformMatrix4fv(gl.getUniformLocation(program, 'uViewProj'), false, mat4.ortho(-1.25, 1.25, -1.25, 1.25, -5, 5));
gl.enable(gl.DEPTH_TEST);
gl.clearColor(0, 0, 0, 1);

function drawScene(lights) {
  setLights(gl, program, lights);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.bindVertexArray(sphere.vao);
  gl.drawElements(gl.TRIANGLES, sphere.count, gl.UNSIGNED_SHORT, 0);
}

drawScene([
  { dir: [1, 0, 0], color: [1, 0, 0] },      // красный справа
  { dir: [-1, 0, 0], color: [0, 1, 0] },     // зелёный слева
  { dir: [0, 0, 1], color: [0, 0, 1] },      // синий спереди
]);
`;

export const setLights = exercise({
  id: 'webgl-set-lights',
  title: 'Несколько источников: uniform-массивы',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}${SPHERE}${LIGHTS_SHADERS}
// В шейдере три «слота» для источников: uniform vec3 uLightDir[3] (направление НА источник), uLightColor[3] (цвет и сила)
// и uniform int uLightCount — сколько слотов занято (остальные игнорируются).
// setLights(gl, program, lights) получает массив из 0…3 источников { dir: [x, y, z], color: [r, g, b] } и загружает их в uniforms.
//   • dir может быть любой длины — нормализовать надо здесь, шейдер этого не делает (длину считает JS);
//   • одним вызовом uniform3fv на массив — не по одному элементу; незанятые слоты оставь нулями;
//   • uLightCount = число источников; если их больше трёх — берутся первые три.
function setLights(gl, program, lights) {
  const first = lights[0];
  if (first) {
    gl.uniform3fv(gl.getUniformLocation(program, 'uLightDir[0]'), first.dir);       // TODO: так загружается только первый
    gl.uniform3fv(gl.getUniformLocation(program, 'uLightColor[0]'), first.color);
  }
  gl.uniform1i(gl.getUniformLocation(program, 'uLightCount'), lights.length ? 1 : 0);
}
${LIGHTS_TAIL}`,
  solution: `
const gl = canvas.getContext('webgl2', { antialias: false });
${HELPERS}${MAT4}${SPHERE}${LIGHTS_SHADERS}
function setLights(gl, program, lights) {
  const used = lights.slice(0, 3);
  const dirs = new Float32Array(9), colors = new Float32Array(9);
  used.forEach((l, i) => {
    const len = Math.hypot(l.dir[0], l.dir[1], l.dir[2]);
    dirs.set([l.dir[0] / len, l.dir[1] / len, l.dir[2] / len], i * 3);
    colors.set(l.color, i * 3);
  });
  gl.uniform3fv(gl.getUniformLocation(program, 'uLightDir'), dirs);
  gl.uniform3fv(gl.getUniformLocation(program, 'uLightColor'), colors);
  gl.uniform1i(gl.getUniformLocation(program, 'uLightCount'), used.length);
}
${LIGHTS_TAIL}`,
  tests: `${TLIB}
// Ортографическая камера −1.25…1.25 на 64 пикселя: нормаль в пикселе = точка шара. Базовый цвет белый, фон чёрный.
const sphereN = (px, py) => { const X = (px + 0.5) / 64 * 2.5 - 1.25, Y = (py + 0.5) / 64 * 2.5 - 1.25; return [X, Y, Math.sqrt(1 - X * X - Y * Y)]; };
const expectRgb = (lights, px, py) => {
  const n = sphereN(px, py);
  const sum = [0, 0, 0];
  lights.slice(0, 3).forEach((l) => { const d = Math.max(0, tDot(n, tUnit(l.dir))); for (let k = 0; k < 3; k++) sum[k] += l.color[k] * d; });
  return sum.map((s) => Math.round(255 * Math.min(1, 0.1 + s)));
};
const THREE_LIGHTS = [
  { dir: [1, 0, 0], color: [1, 0, 0] },
  { dir: [-1, 0, 0], color: [0, 1, 0] },
  { dir: [0, 0, 1], color: [0, 0, 1] },
];
it('три источника: красный справа, зелёный слева, синий спереди', () => {
  drawScene(THREE_LIGHTS);
  for (const [x, y] of [[32, 32], [50, 32], [14, 32], [40, 46]])
    expect(closeTo(pixel(x, y), expectRgb(THREE_LIGHTS, x, y), 5)).toBe(true);
});
it('направление может быть любой длины: [2, 0, 0] — то же, что [1, 0, 0]', () => {
  const lights = [{ dir: [2, 0, 0], color: [1, 0, 0] }, { dir: [0, 3, 0], color: [0, 1, 0] }];
  drawScene(lights);
  for (const [x, y] of [[32, 32], [50, 32], [32, 52]])
    expect(closeTo(pixel(x, y), expectRgb(lights, x, y), 5)).toBe(true);
});
it('два источника: третий слот не светит; один источник: два остальных не светят', () => {
  const two = THREE_LIGHTS.slice(0, 2);
  drawScene(two);
  expect(closeTo(pixel(32, 32), expectRgb(two, 32, 32), 5)).toBe(true);
  expect(gl.getUniform(program, gl.getUniformLocation(program, 'uLightCount'))).toBe(2);
  const one = [THREE_LIGHTS[2]];
  drawScene(one);
  expect(closeTo(pixel(50, 32), expectRgb(one, 50, 32), 5)).toBe(true);
  expect(closeTo(pixel(14, 32), expectRgb(one, 14, 32), 5)).toBe(true);
});
it('без источников — только 10% рассеянного света', () => {
  drawScene([]);
  expect(closeTo(pixel(32, 32), [26, 26, 26], 2)).toBe(true);
  expect(gl.getUniform(program, gl.getUniformLocation(program, 'uLightCount'))).toBe(0);
});
it('лишние источники игнорируются: четвёртый не попадает в шейдер', () => {
  const four = [...THREE_LIGHTS, { dir: [0, 1, 0], color: [1, 1, 1] }];
  drawScene(four);
  expect(closeTo(pixel(32, 52), expectRgb(THREE_LIGHTS, 32, 52), 5)).toBe(true);
  expect(gl.getUniform(program, gl.getUniformLocation(program, 'uLightCount'))).toBe(3);
});
it('в массиве uniform лежат нормализованные направления; ошибок WebGL нет', () => {
  drawScene([{ dir: [0, 4, 0], color: [1, 1, 1] }, { dir: [0, 0, -2], color: [0, 1, 0] }]);
  expect(Array.from(gl.getUniform(program, gl.getUniformLocation(program, 'uLightDir[0]')))).toEqual([0, 1, 0]);
  expect(Array.from(gl.getUniform(program, gl.getUniformLocation(program, 'uLightDir[1]')))).toEqual([0, 0, -1]);
  expect(glErrors().map((e) => e.name + ': ' + e.error)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Как устроены uniform-массивы', text: '`uniform vec3 uLightDir[3]` — три `vec3` подряд, девять чисел. WebGL даёт им одно имя; по имени `uLightDir` (то же, что `uLightDir[0]`) `getUniformLocation` возвращает адрес **первого** элемента, а `uniform3fv(location, массив из 9 чисел)` заполняет сразу все три. Отдельно искать `uLightDir[1]` и `uLightDir[2]` не нужно (хотя можно).' },
      { title: 'Что делает `uniform3fv`', text: 'Суффикс `3fv` — «по три float, массивом (v — vector)». Длина массива должна делиться на 3 (иначе `INVALID_VALUE`); длиннее массива, чем нужно, — лишнее игнорируется; короче — заполнятся только первые элементы, остальные сохранят прежние значения. Поэтому незанятые слоты надо **явно обнулять** (`new Float32Array(9)` — нули по умолчанию) и сообщать шейдеру `uLightCount`.' },
      { title: 'Нормализация', text: 'Шейдер не нормализует `uLightDir` — это лишнее вычисление в каждом пикселе для значения, которое не меняется от пикселя к пикселю. Сделаем один раз на JS: `dir / длина`. Для `[2, 0, 0]` длина 2, нормализованное `[1, 0, 0]`.' },
      { title: 'Собрать вместе', text: 'Берём `lights.slice(0, 3)`, заполняем два `Float32Array(9)` (`.set([x, y, z], i * 3)` кладёт тройку в слот `i`), загружаем двумя `uniform3fv` и `uniform1i(uLightCount, число занятых)`. `uniform1i`, а не `uniform1f`: переменная в шейдере `int`, а несовпадение типа — `INVALID_OPERATION`.', code: "gl.uniform3fv(gl.getUniformLocation(program, 'uLightDir'), dirs);\ngl.uniform3fv(gl.getUniformLocation(program, 'uLightColor'), colors);\ngl.uniform1i(gl.getUniformLocation(program, 'uLightCount'), used.length);" },
    ],
    mistakes: [
      '`uniform1f` для `int`-переменной: `INVALID_OPERATION`, значение не загрузится.',
      'Забыть обнулить слот при смене числа источников: от прошлого кадра остался чужой цвет (защита — `uLightCount` и нули в массиве).',
      'Вызвать `uniform3fv` с массивом из 4 или 10 чисел: длина не кратна 3 — `INVALID_VALUE`.',
    ],
  },
  hints: [
    'Одного вызова `uniform3fv` с массивом из 9 чисел хватает на весь `uLightDir[3]`: загрузи сразу все три.',
    'Нормализуй направление на JS: `[x / len, y / len, z / len]`, `len = Math.hypot(x, y, z)`.',
    'Число занятых слотов — `uniform1i(uLightCount, n)`, где `n ≤ 3`; для `Float32Array` пригодится метод `.set(массив, смещение)`.',
  ],
});

// ───────────────────────── квизы ─────────────────────────

export const normalMatrixQuiz = quiz({
  id: 'webgl-normal-matrix-quiz',
  level: 'M',
  question: 'Объект растянут по x в два раза (`scale(2, 1, 1)`) и больше ничего с ним не делали. Какой матрицей нужно умножить нормаль, чтобы она осталась перпендикулярной поверхности?',
  options: [
    { text: '`diag(0.5, 1, 1)` — обратная транспонированная от `diag(2, 1, 1)`', correct: true, explain: 'Нормаль к растянутой поверхности «сжимается» по тому же направлению, где поверхность растянулась: нормаль плоскости x = 1 остаётся вдоль x, но касательные, лежащие в плоскости, удлиняются, так что для сохранения угла 90° нормаль переписывается обратной величиной (пример на числах — в тексте урока).' },
    { text: '`diag(2, 1, 1)` — той же матрицей, что и позицию', explain: 'Так получится нормаль, склонённая к направлению растяжения: на примере из урока `t′·n′ = 3`, а должно быть 0. Для поворота и сдвига такой путь работает, для растяжения — нет.' },
    { text: 'Единичной: нормали масштабом не трогают', explain: 'Единичная не повернёт нормаль вместе с объектом при повороте, а при растяжении оставит нормали неизменными, хотя наклон поверхности изменился. Верно только для переноса.' },
    { text: 'Транспонированной от `diag(2, 1, 1)`', explain: 'Транспонирование диагональной матрицы её не меняет — получится снова `diag(2, 1, 1)`, то есть тот же неверный ответ. Нужно именно **обращение** (обратная), а транспонирование понадобится, если матрица не диагональная.' },
  ],
});

export const gouraudQuiz = quiz({
  id: 'webgl-gouraud-quiz',
  level: 'M',
  question: 'Блик Блинна — Фонга считается в вершинном шейдере на сфере из 6 колец × 8 сегментов. Сфера вращается, пятно блика то вспыхивает, то пропадает. Почему?',
  options: [
    { text: 'Цвет считается только в вершинах, а между ними интерполируется: если пик блика попадает внутрь клетки, а не на вершину, он теряется — внутри клетки яркость не может быть больше, чем в её вершинах', correct: true, explain: 'Интерполяция даёт значения между минимумом и максимумом вершинных, пик «между» вершин пропадает. Блик же — узкий пик (`pow(cos, 60)`), и сетка 6 × 8 слишком редка. Решение: считать свет во фрагментном шейдере (интерполировать нормаль, а не цвет) или сгустить сетку.' },
    { text: 'Нормали вершин меняются при вращении, и они неверные', explain: 'Нормали в вершинах считаются верно (нормаль поворачивается вместе со сферой). Проблема не в них, а в том, что цвет считается лишь в вершинах.' },
    { text: 'В вершинном шейдере нельзя использовать `pow`', explain: '`pow` доступен в любом шейдере. Дело в том, где вычисляется свет: в вершине — три числа на вершину и интерполяция, в пикселе — своё значение для каждого пикселя.' },
    { text: 'Не хватает точности `float` в вершинном шейдере', explain: 'У вершинного шейдера в WebGL по умолчанию `highp`, этого достаточно. Мерцание объясняется редкостью сетки, а не точностью.' },
  ],
});

export const uniformArrayQuiz = quiz({
  id: 'webgl-uniform-array-quiz',
  level: 'M',
  question: 'В шейдере `uniform vec3 uLightDir[3]`. Из JS вызвали `gl.uniform3fv(gl.getUniformLocation(program, \'uLightDir\'), new Float32Array(9))`. Что произойдёт?',
  options: [
    { text: 'Все три элемента массива получат значения из девяти чисел (по три на элемент)', correct: true, explain: 'Имя без индекса — то же, что `uLightDir[0]`: адрес первого элемента. `uniform3fv` берёт столько троек, сколько влезает в массив uniform, и заполняет их подряд. Проверено в Chrome: чтение `uLightDir[0..2]` вернуло все три тройки.' },
    { text: 'Заполнится только `uLightDir[0]`: для остальных нужны отдельные вызовы', explain: 'Нет: `uniform3fv` с «v» (vector) записывает подряд столько элементов, сколько есть в массиве и в данных; отдельные вызовы нужны только если обновлять часть.' },
    { text: '`INVALID_OPERATION`: массивы нельзя загружать по имени без индекса', explain: 'Можно: WebGL принимает имя массива без `[0]` и даже с `[0]`; имя без индекса для **массива структур** (`uLights`) — действительно `null`, тогда нужны `uLights[0].dir` и т. п.' },
    { text: '`INVALID_VALUE`: 9 чисел — слишком много для `vec3`', explain: 'Для массива из трёх `vec3` нужно ровно 9 (или любое число, кратное 3). `INVALID_VALUE` будет только при длине, не делящейся на 3.' },
  ],
});
