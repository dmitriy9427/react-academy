import { exercise, playground, quiz } from '../../src/data/types';
import {
  MINI_THREE,
  MT_CLASSES,
  MT_COMPILE,
  MT_GEOMETRIES,
  MT_MAT4,
  MT_OBJECT3D,
  MT_PROGRAMS,
  MT_RENDERER,
  MT_SET_UNIFORM,
  MT_SHAPES,
} from '../../src/components/viz/webgl/minithree';

// Библиотека mini-three лежит в src/components/viz/webgl/minithree.ts (её же выполняет визуализация MiniThreeViz).
// Решение каждой задачи «собери класс» — ровно соответствующий кусок библиотеки.

const GL = `const gl = canvas.getContext('webgl2', { antialias: false });\n`;

/** Всё, что идёт до Geometries: матрицы, граф сцены, данные, фигуры, компиляция и setUniform. */
const BEFORE_GEOMETRIES = MT_MAT4 + MT_OBJECT3D + MT_CLASSES + MT_SHAPES + MT_COMPILE + MT_SET_UNIFORM;


/** Для тестов: цвет пикселя ≈ ожидаемому (±4 на канал); проекция точки мира в пиксель. */
const TLIB = `
const near = (got, want) => want.every((v, i) => Math.abs(got[i] - v) <= 4);
// lit-материал: на переднюю грань (0, 0, 1) приходится свет 0.5 + 0.5 · 0.5747 = 0.787
const tLit = (rgb, k = 0.7873) => rgb.map((c) => Math.round(c * k * 255));
function tProject(camera, p) {
  const v = mat4.multiply(camera.projectionMatrix, mat4.invert(camera.matrixWorld));
  const x = v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12];
  const y = v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13];
  const w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15];
  return [Math.round((x / w + 1) / 2 * canvas.width - 0.5), Math.round((y / w + 1) / 2 * canvas.height - 0.5)];
}
const tCount = (from, name) => glCalls().slice(from).filter((c) => (name instanceof RegExp ? name.test(c.name) : c.name === name)).length;
`;

// ───────────────────────── песочницы ─────────────────────────

export const miniThreePlay = playground({
  id: 'webgl-mini-three-play',
  title: 'mini-three целиком: девять кубов, два материала, одна геометрия',
  env: 'webgl',
  size: [320, 200],
  code: `${GL}${MINI_THREE}
// ─── сцена ─── (вся библиотека выше; меняй сцену и смотри журнал: кадр 0 — подготовка, кадры 1–2 — обычные)
const scene = new Scene();
const camera = new PerspectiveCamera(45, canvas.width / canvas.height, 0.1, 50);
camera.position = [0, 2.5, 7];
camera.rotation = [-0.33, 0, 0];

const box = boxGeometry(0.8);                    // одна геометрия на все кубы → один VAO
const colors = [[1, 0.35, 0.3], [0.3, 0.6, 1], [1, 0.8, 0.25]];
const grid = new Group();                        // группа: повернёшь её — повернутся все кубы
scene.add(grid);
for (let i = 0; i < 9; i++) {
  const material = i === 4 ? normalMaterial() : litMaterial(colors[i % 3]);
  const cube = new Mesh(box, material);
  cube.name = 'cube' + i;
  cube.position = [(i % 3 - 1) * 1.6, 0, (Math.floor(i / 3) - 1) * 1.6];
  grid.add(cube);
}

const renderer = new Renderer(gl);
// renderer.sortObjects = false;                 // попробуй: смен программы станет больше (журнал, useProgram)

function frame(t) {
  grid.rotation[1] = t / 2000;
  grid.children.forEach((cube, i) => (cube.rotation = [t / 900 + i, t / 1300, 0]));
  renderer.render(scene, camera);
  if (renderer.info.frame <= 2) {
    console.log('кадр ' + renderer.info.frame + ': draw call ' + renderer.info.calls + ', программ ' + renderer.info.programs +
      ', геометрий ' + renderer.info.geometries);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const sceneGraphPlay = playground({
  id: 'webgl-scene-graph-play',
  title: 'Граф сцены: солнце, планета и луна — вложенные повороты',
  env: 'webgl',
  size: [320, 200],
  code: `${GL}${MINI_THREE}
// ─── сцена ───
const scene = new Scene();
const camera = new PerspectiveCamera(45, canvas.width / canvas.height, 0.1, 50);
camera.position = [0, 6, 6];
camera.rotation = [-Math.PI / 4, 0, 0];

const sun = new Mesh(boxGeometry(1), litMaterial([1, 0.8, 0.2]));
const orbit = new Group();                        // пустой узел: только поворот — вокруг солнца
const planet = new Mesh(boxGeometry(0.5), litMaterial([0.3, 0.55, 1]));
planet.position = [2.4, 0, 0];                    // локально: 2.4 от центра орбиты
const moon = new Mesh(boxGeometry(0.22), normalMaterial());
moon.position = [0.8, 0, 0];                      // локально: 0.8 от центра ПЛАНЕТЫ
scene.add(sun);
scene.add(orbit);
orbit.add(planet);
planet.add(moon);

const renderer = new Renderer(gl);
let logged = false;

function frame(t) {
  sun.rotation[1] = t / 1500;
  orbit.rotation[1] = t / 2500;                   // год планеты
  planet.rotation[1] = t / 600;                   // её сутки — и заодно месяц луны: луна — ребёнок планеты
  renderer.render(scene, camera);
  if (!logged) {
    logged = true;
    const p = (o) => '(' + Array.from(o.matrixWorld.slice(12, 15)).map((v) => v.toFixed(2)).join(', ') + ')';
    console.log('мировые позиции в первом кадре: планета ' + p(planet) + ', луна ' + p(moon));
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

// ───────────────────────── задачи ─────────────────────────

export const object3dTask = exercise({
  id: 'webgl-mini-three-object3d',
  title: '🔧 Object3D: граф сцены и мировые матрицы',
  level: 'M',
  starter: `${MT_MAT4}
// mat4 выше — готовые матрицы 4×4 по столбцам (как в 39/07): identity, multiply(a, b) = a · b, translation,
// scaling, rotationX/Y/Z. Напиши Object3D — узел графа сцены, как в Three.js:
//   поля: id (из счётчика nextId, начиная с 1), name = '', position [0,0,0], rotation [0,0,0] (радианы),
//         scale [1,1,1], parent = null, children = [], visible = true, matrix и matrixWorld — единичные;
//   add(child)      — у объекта один родитель: если child уже где-то лежит, сначала убрать его оттуда;
//                     вернуть this (чтобы писать a.add(b).add(c));
//   remove(child)   — убрать из children, parent = null; вернуть this;
//   updateMatrix()  — matrix = T · R · S, где R = Rx · Ry · Rz (порядок Эйлера 'XYZ', как в Three.js);
//   updateMatrixWorld() — пересчитать matrix, потом matrixWorld = parent.matrixWorld · matrix (корень — копия matrix),
//                     потом то же для всех детей;
//   traverse(fn)    — fn(this), потом traverse у каждого ребёнка (сначала родитель, дети — по порядку).
// Scene и Group — просто наследники Object3D без нового поведения.
let nextId = 1;

class Object3D {
  constructor() {
    // TODO
  }
}

class Scene extends Object3D {}
class Group extends Object3D {}
`,
  solution: MT_MAT4 + MT_OBJECT3D,
  tests: `
const tPos = (o) => Array.from(o.matrixWorld.slice(12, 15)).map((v) => +v.toFixed(4) + 0);
const tClose = (a, b) => a.length === b.length && Array.from(a).every((v, i) => Math.abs(v - b[i]) < 1e-5);

it('поля нового объекта и разные id', () => {
  const a = new Object3D(), b = new Group();
  expect(a.position).toEqual([0, 0, 0]);
  expect(a.rotation).toEqual([0, 0, 0]);
  expect(a.scale).toEqual([1, 1, 1]);
  expect([a.parent, a.children, a.visible, a.name]).toEqual([null, [], true, '']);
  expect(tClose(a.matrixWorld, mat4.identity())).toBe(true);
  expect(b.id).toBeGreaterThan(a.id);
});

it('add / remove: один родитель, возвращают this', () => {
  const a = new Object3D(), b = new Object3D(), c = new Object3D();
  expect(a.add(c)).toBe(a);
  b.add(c);                                        // переложили в b
  expect([a.children.length, b.children[0] === c, c.parent === b]).toEqual([0, true, true]);
  expect(b.remove(c)).toBe(b);
  expect([b.children.length, c.parent]).toEqual([0, null]);
  b.remove(c);                                     // повторно — ничего не ломает
  expect(b.children.length).toBe(0);
});

it('updateMatrix: T · Rx · Ry · Rz · S', () => {
  const o = new Object3D();
  o.position = [1, 2, 3];
  o.rotation = [0.3, 0.5, 0.7];
  o.scale = [2, 1, 0.5];
  o.updateMatrix();
  const r = mat4.multiply(mat4.rotationX(0.3), mat4.multiply(mat4.rotationY(0.5), mat4.rotationZ(0.7)));
  const want = mat4.multiply(mat4.translation(1, 2, 3), mat4.multiply(r, mat4.scaling(2, 1, 0.5)));
  expect(tClose(o.matrix, want)).toBe(true);
});

it('порядок поворотов как в Three.js: Euler(0.3, 0.5, 0.7) — числа из Three.js r187', () => {
  const o = new Object3D();
  o.rotation = [0.3, 0.5, 0.7];
  o.updateMatrix();
  // new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.3, 0.5, 0.7)).elements, округлено
  const three = [0.6712, 0.7238, -0.1599, 0, -0.5654, 0.6394, 0.5211, 0, 0.4794, -0.2593, 0.8384, 0, 0, 0, 0, 1];
  expect(Array.from(o.matrix).map((v) => +v.toFixed(4) + 0)).toEqual(three);
});

it('updateMatrixWorld: планета на орбите поворачивается вместе с родителем', () => {
  const sun = new Object3D(), planet = new Object3D();
  sun.rotation = [0, Math.PI / 2, 0];
  planet.position = [3, 0, 0];
  sun.add(planet);
  sun.updateMatrixWorld();
  expect(tPos(planet)).toEqual([0, 0, -3]);       // parent · local; local · parent дал бы (3, 0, 0)
});

it('updateMatrixWorld: три уровня, масштаб родителя действует на детей', () => {
  const a = new Object3D(), b = new Object3D(), c = new Object3D();
  a.position = [10, 0, 0];
  a.scale = [2, 2, 2];
  b.position = [1, 0, 0];
  b.rotation = [0, 0, Math.PI / 2];
  c.position = [1, 0, 0];
  a.add(b);
  b.add(c);
  a.updateMatrixWorld();
  expect(tPos(b)).toEqual([12, 0, 0]);
  expect(tPos(c)).toEqual([12, 2, 0]);
  expect(tClose(c.matrixWorld, mat4.multiply(b.matrixWorld, c.matrix))).toBe(true);
});

it('matrixWorld корня — копия, а не та же матрица', () => {
  const a = new Object3D();
  a.position = [1, 0, 0];
  a.updateMatrixWorld();
  expect(a.matrixWorld).not.toBe(a.matrix);
  expect(tClose(a.matrixWorld, a.matrix)).toBe(true);
});

it('изменение после updateMatrixWorld видно только после следующего вызова', () => {
  const a = new Object3D(), b = new Object3D();
  a.add(b);
  b.position = [0, 1, 0];
  a.updateMatrixWorld();
  a.position = [5, 0, 0];
  expect(tPos(b)).toEqual([0, 1, 0]);
  a.updateMatrixWorld();
  expect(tPos(b)).toEqual([5, 1, 0]);
});

it('traverse: сначала родитель, потом дети по порядку', () => {
  const s = new Scene(), a = new Group(), b = new Object3D(), c = new Object3D();
  s.name = 's'; a.name = 'a'; b.name = 'b'; c.name = 'c';
  s.add(a).add(c);
  a.add(b);
  const order = [];
  s.traverse((o) => order.push(o.name));
  expect(order).toEqual(['s', 'a', 'b', 'c']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Поля',
        text: 'Всё, что задаёт пользователь, — три массива: `position`, `rotation`, `scale`. Матрицы — вычисляемые, их пересчитывает `updateMatrix`. `id` берём из общего счётчика: рендереру он нужен для сортировки и ключей.',
        code: `constructor() {
  this.id = nextId++;
  this.name = '';
  this.position = [0, 0, 0];
  this.rotation = [0, 0, 0];
  this.scale = [1, 1, 1];
  this.parent = null;
  this.children = [];
  this.visible = true;
  this.matrix = mat4.identity();
  this.matrixWorld = mat4.identity();
}`,
      },
      {
        title: 'Один родитель',
        text: 'Узел — это дерево, а не граф с общими детьми: у ребёнка ровно одна мировая матрица. Поэтому `add` сначала вынимает объект из старого родителя. `remove` ищет индекс и вырезает `splice`.',
        code: `add(child) {
  if (child.parent) child.parent.remove(child);
  child.parent = this;
  this.children.push(child);
  return this;
}
remove(child) {
  const i = this.children.indexOf(child);
  if (i !== -1) { this.children.splice(i, 1); child.parent = null; }
  return this;
}`,
      },
      {
        title: 'Локальная матрица',
        text: 'Сначала масштаб, потом поворот, потом перенос: в записи справа налево `T · R · S`. Поворот Эйлера «XYZ» в Three.js — это матрица `Rx · Ry · Rz`.',
        code: `updateMatrix() {
  const [x, y, z] = this.position, [rx, ry, rz] = this.rotation, [sx, sy, sz] = this.scale;
  const r = mat4.multiply(mat4.rotationX(rx), mat4.multiply(mat4.rotationY(ry), mat4.rotationZ(rz)));
  this.matrix = mat4.multiply(mat4.translation(x, y, z), mat4.multiply(r, mat4.scaling(sx, sy, sz)));
}`,
      },
      {
        title: 'Мировая матрица — сверху вниз',
        text: 'Мир ребёнка = мир родителя · локальная ребёнка: вершина сначала переходит в систему родителя, потом в мир. Родителя считаем раньше детей, поэтому рекурсия идёт от корня. Корню — копия, чтобы правка `matrix` не задела `matrixWorld` по ссылке.',
        code: `updateMatrixWorld() {
  this.updateMatrix();
  this.matrixWorld = this.parent ? mat4.multiply(this.parent.matrixWorld, this.matrix) : this.matrix.slice();
  for (const child of this.children) child.updateMatrixWorld();
}
traverse(fn) {
  fn(this);
  for (const child of this.children) child.traverse(fn);
}`,
      },
    ],
    mistakes: [
      '`mat4.multiply(this.matrix, parent.matrixWorld)` — обратный порядок: у повёрнутого родителя ребёнок вращается на месте, а не по орбите.',
      'Считать `matrixWorld` детей до родителя (или не спускаться к детям) — ребёнок отстаёт от родителя на кадр.',
      '`add` без удаления из старого родителя — объект оказывается в двух `children` и рисуется дважды.',
    ],
  },
  hints: [
    'Порядок в `updateMatrix`: `translation · (rotation · scaling)`, а rotation = `rotationX · (rotationY · rotationZ)`.',
    'Корень: `this.matrix.slice()` — `Float32Array.slice` делает копию.',
  ],
});

const DEMO_GEOMETRIES = `
{ // ── демо для превью (тесты его не видят) ──
  try {
    // программа «вручную»: номера атрибутов — по списку ATTRIBUTES, как будет делать Programs
    const program = gl.createProgram();
    gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, LIT_VS));
    gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, NORMAL_FS));
    ATTRIBUTES.forEach((name, i) => gl.bindAttribLocation(program, i, name));
    gl.linkProgram(program);
    gl.useProgram(program);
    const u = (n) => gl.getUniformLocation(program, n);
    gl.uniformMatrix4fv(u('projectionMatrix'), false, mat4.perspective(0.8, 1, 0.1, 20));
    gl.uniformMatrix4fv(u('viewMatrix'), false, mat4.translation(0, 0, -4));
    gl.uniformMatrix4fv(u('modelMatrix'), false, mat4.multiply(mat4.rotationX(0.5), mat4.rotationY(0.7)));
    const geometries = new Geometries(gl, { program: null, vao: null });
    const box = boxGeometry(1.6);
    const g = geometries.get(box);
    geometries.get(box);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.08, 0.09, 0.14, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(g.vao);
    if (g.indexType !== null) gl.drawElements(gl.TRIANGLES, g.count, g.indexType, 0);
    console.log('count = ' + g.count + ', буферов ' + g.buffers.length + ', второй get — тот же объект: ' + (geometries.get(box) === g));
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const geometriesTask = exercise({
  id: 'webgl-mini-three-geometries',
  title: '🔧 Geometries: геометрия → буферы и VAO, лениво и один раз',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_GEOMETRIES,
  starter: `${GL}${BEFORE_GEOMETRIES}
// Выше готово: mat4, Object3D, Geometry / Material / Mesh / PerspectiveCamera, boxGeometry, шейдеры LIT_VS / NORMAL_FS,
// compileShader, setUniform. Geometry — только данные: { attributes: { имя: { array: Float32Array, size } }, index }.
//
// Напиши Geometries — «склад» видеопамяти геометрий (как WebGLObjects + WebGLAttributes + WebGLBindingStates в Three.js).
// get(geometry):
//   — геометрию уже видели → вернуть ту же запись, НИ ОДНОГО вызова gl;
//   — иначе: VAO (createVertexArray + bindVertexArray, и записать его в this.state.vao — VAO остаётся привязанным);
//     для каждого атрибута: номер = ATTRIBUTES.indexOf(имя) (нет в списке → throw new Error), буфер ARRAY_BUFFER,
//     bufferData(STATIC_DRAW), vertexAttribPointer(номер, size, FLOAT, false, 0, 0), enableVertexAttribArray(номер);
//     если есть index — буфер ELEMENT_ARRAY_BUFFER (привязать, пока привязан VAO!);
//   — запись { vao, buffers (все созданные буферы), count, indexType }:
//     count — число индексов, а без индексов — число вершин (длина position / size);
//     indexType — UNSIGNED_SHORT для Uint16Array, UNSIGNED_INT для Uint32Array, null без индексов.
const ATTRIBUTES = ['position', 'normal', 'color', 'uv'];

class Geometries {
  constructor(gl, state) {
    this.gl = gl;
    this.state = state;            // { program, vao } — общий кэш состояния рендерера
    this.map = new Map();          // Geometry → запись
  }
  get(geometry) {
    // TODO
  }
}
`,
  solution: GL + BEFORE_GEOMETRIES + MT_GEOMETRIES,
  tests: `${TLIB}
const tTriangle = (index = null) => new Geometry({
  position: { array: new Float32Array([-1, -1, 0,  1, -1, 0,  0, 1, 0]), size: 3 },
  color: { array: new Float32Array([1, 0, 0,  0, 1, 0,  0, 0, 1]), size: 3 },
}, index);

it('куб: VAO, три буфера, 36 индексов UNSIGNED_SHORT', () => {
  const geometries = new Geometries(gl, { program: null, vao: null });
  const g = geometries.get(boxGeometry(1));
  expect(g.vao).toBeTruthy();
  expect([g.buffers.length, g.count, g.indexType]).toEqual([3, 36, gl.UNSIGNED_SHORT]);
  expect(gl.getParameter(gl.VERTEX_ARRAY_BINDING)).toBe(g.vao);
});

it('второй get той же геометрии: та же запись и ни одного вызова gl', () => {
  const geometries = new Geometries(gl, { program: null, vao: null });
  const box = boxGeometry(1);
  const g = geometries.get(box);
  const from = glCalls().length;
  expect(geometries.get(box)).toBe(g);
  expect(glCalls().length - from).toBe(0);
  expect(geometries.get(boxGeometry(1))).not.toBe(g);   // другая геометрия — свои буферы
});

it('атрибуты записаны в VAO под номерами из ATTRIBUTES', () => {
  const geometries = new Geometries(gl, { program: null, vao: null });
  const g = geometries.get(tTriangle());
  gl.bindVertexArray(null);
  gl.bindVertexArray(g.vao);
  const at = (i, p) => gl.getVertexAttrib(i, p);
  expect([at(0, gl.VERTEX_ATTRIB_ARRAY_ENABLED), at(0, gl.VERTEX_ATTRIB_ARRAY_SIZE), at(0, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)])
    .toEqual([true, 3, g.buffers[0]]);
  expect(at(1, gl.VERTEX_ATTRIB_ARRAY_ENABLED)).toBe(false);          // normal нет
  expect([at(2, gl.VERTEX_ATTRIB_ARRAY_ENABLED), at(2, gl.VERTEX_ATTRIB_ARRAY_BUFFER_BINDING)]).toEqual([true, g.buffers[1]]);
  gl.bindVertexArray(null);
});

it('без индексов: count = число вершин, indexType null', () => {
  const geometries = new Geometries(gl, { program: null, vao: null });
  const g = geometries.get(tTriangle());
  expect([g.count, g.indexType, g.buffers.length]).toEqual([3, null, 2]);
});

it('Uint32Array → UNSIGNED_INT; индексы запомнены в VAO', () => {
  const geometries = new Geometries(gl, { program: null, vao: null });
  const g = geometries.get(tTriangle(new Uint32Array([0, 1, 2])));
  expect([g.count, g.indexType]).toEqual([3, gl.UNSIGNED_INT]);
  gl.bindVertexArray(null);
  gl.bindVertexArray(g.vao);
  expect(gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING)).toBe(g.buffers[2]);
  gl.bindVertexArray(null);
});

it('кэш состояния знает про привязанный VAO', () => {
  const state = { program: null, vao: null };
  const g = new Geometries(gl, state).get(boxGeometry(1));
  expect(state.vao).toBe(g.vao);
});

it('неизвестный атрибут — ошибка', () => {
  const geometries = new Geometries(gl, { program: null, vao: null });
  const bad = new Geometry({ position: { array: new Float32Array(9), size: 3 }, tangent: { array: new Float32Array(12), size: 4 } });
  expect(() => geometries.get(bad)).toThrow();
});

it('рисуется: треугольник с цветами вершин через VAO', () => {
  const program = gl.createProgram();
  gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, '#version 300 es\\nin vec3 position;\\nin vec3 color;\\nout vec3 vColor;\\nvoid main() { vColor = color; gl_Position = vec4(position, 1.0); }'));
  gl.attachShader(program, compileShader(gl, gl.FRAGMENT_SHADER, '#version 300 es\\nprecision highp float;\\nin vec3 vColor;\\nout vec4 o;\\nvoid main() { o = vec4(vColor, 1.0); }'));
  ATTRIBUTES.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  const g = new Geometries(gl, { program: null, vao: null }).get(tTriangle());
  gl.disable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(program);
  gl.bindVertexArray(g.vao);
  gl.drawArrays(gl.TRIANGLES, 0, g.count);
  gl.bindVertexArray(null);
  const c = pixel(32, 20);
  expect(c[0] > 40 && c[1] > 40 && c[2] > 40).toBe(true);           // смесь трёх цветов вершин
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сначала кэш',
        text: 'Рендерер зовёт `get` для каждого меша в каждом кадре. Первый вызов создаёт объекты видеокарты, все следующие должны стоить один поиск в `Map`.',
        code: `const cached = this.map.get(geometry);
if (cached) return cached;`,
      },
      {
        title: 'VAO и атрибуты',
        text: 'Пока VAO привязан, `vertexAttribPointer` и `enableVertexAttribArray` записываются в него (39/03). Номер атрибута берём из общего списка `ATTRIBUTES`: программы получат те же номера через `bindAttribLocation`, поэтому один VAO подходит к любой программе. VAO остаётся привязанным — сообщаем об этом кэшу состояния.',
        code: `const gl = this.gl;
const vao = gl.createVertexArray();
gl.bindVertexArray(vao);
this.state.vao = vao;
const buffers = [];
for (const [name, attribute] of Object.entries(geometry.attributes)) {
  const location = ATTRIBUTES.indexOf(name);
  if (location === -1) throw new Error('неизвестный атрибут ' + name);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, attribute.array, gl.STATIC_DRAW);
  gl.vertexAttribPointer(location, attribute.size, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(location);
  buffers.push(buffer);
}`,
      },
      {
        title: 'Индексы и запись',
        text: 'Привязка `ELEMENT_ARRAY_BUFFER` — часть состояния VAO, поэтому буфер индексов создаём, пока наш VAO привязан. Тип индекса — по типу массива.',
        code: `const position = geometry.attributes.position;
let count = position.array.length / position.size;
let indexType = null;
if (geometry.index) {
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.index, gl.STATIC_DRAW);
  buffers.push(buffer);
  count = geometry.index.length;
  indexType = geometry.index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
}
const entry = { vao, buffers, count, indexType };
this.map.set(geometry, entry);
return entry;`,
      },
    ],
    mistakes: [
      'Создавать буферы при каждом `get` — каждый кадр загрузка в видеопамять и утечка (буферы никто не удаляет).',
      'Привязать `ELEMENT_ARRAY_BUFFER` до `bindVertexArray(vao)` — индексы запишутся в прошлый VAO, `drawElements` у нового даст `INVALID_OPERATION`.',
      'Отвязать VAO в конце (`bindVertexArray(null)`) и не сказать кэшу состояния: рендерер решит, что VAO ещё привязан, и нарисует без него.',
    ],
  },
  hints: [
    'Порядок номеров атрибутов — индекс имени в `ATTRIBUTES`.',
    '`count` без индексов: `position.array.length / position.size`.',
  ],
});

const DEMO_PROGRAMS = `
{ // ── демо для превью (тесты его не видят) ──
  try {
    const programs = new Programs(gl);
    const geometries = new Geometries(gl, { program: null, vao: null });
    const box = geometries.get(boxGeometry(0.9));
    const mats = [litMaterial([1, 0.35, 0.3]), litMaterial([0.3, 0.6, 1]), normalMaterial()];
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.08, 0.09, 0.14, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(box.vao);
    mats.forEach((m, i) => {
      const p = programs.get(m);
      gl.useProgram(p.program);
      setUniform(gl, p, 'projectionMatrix', mat4.perspective(0.9, 1, 0.1, 20));
      setUniform(gl, p, 'viewMatrix', mat4.translation(0, 0, -4));
      setUniform(gl, p, 'modelMatrix', mat4.multiply(mat4.translation((i - 1) * 1.15, 0, 0), mat4.rotationY(0.6)));
      for (const [name, u] of Object.entries(m.uniforms)) setUniform(gl, p, name, u.value);
      gl.drawElements(gl.TRIANGLES, box.count, box.indexType, 0);
    });
    console.log('материалов 3, программ ' + programs.byKey.size + ', usedTimes: ' + [...programs.byKey.values()].map((p) => p.usedTimes).join(', '));
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const programsTask = exercise({
  id: 'webgl-mini-three-programs',
  title: '🔧 Programs: материал → программа, кэш по ключу',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_PROGRAMS,
  starter: `${GL}${BEFORE_GEOMETRIES}${MT_GEOMETRIES}
// Выше готово: всё до Geometries включительно, compileShader(gl, type, source) и setUniform(gl, entry, name, value).
//
// Напиши Programs (как WebGLPrograms в Three.js). get(material) возвращает запись
//   { id, key, program, uniforms, usedTimes }:
//   — материал уже видели → его запись, ни одного вызова gl и без пересчёта ключа;
//   — иначе ключ key(material) = vertexShader + '\\n// ---- fragment ----\\n' + fragmentShader;
//     запись с таким ключом есть → взять её (новый материал с теми же шейдерами — та же программа);
//     нет → скомпилировать оба шейдера, createProgram, attachShader × 2, bindAttribLocation(program, i, ATTRIBUTES[i])
//     для всех имён ДО linkProgram, deleteShader × 2, LINK_STATUS false → throw new Error с логом;
//     uniforms: по ACTIVE_UNIFORMS — getActiveUniform(program, i) → uniforms[info.name] = { location, type: info.type };
//     id = порядковый номер программы (1, 2, …); usedTimes = 0;
//   — usedTimes + 1 за каждый НОВЫЙ материал, получивший запись; запомнить материал → запись.
class Programs {
  constructor(gl) {
    this.gl = gl;
    this.byKey = new Map();        // ключ → запись
    this.byMaterial = new Map();   // Material → запись
  }
  key(material) {
    // TODO
  }
  get(material) {
    // TODO
  }
}
`,
  solution: GL + BEFORE_GEOMETRIES + MT_GEOMETRIES + MT_PROGRAMS,
  tests: `${TLIB}
const tOnlyNormal = new Material({
  vertexShader: '#version 300 es\\nin vec3 normal;\\nvoid main() { gl_Position = vec4(normal, 1.0); }',
  fragmentShader: '#version 300 es\\nprecision highp float;\\nuniform float uUnused;\\nout vec4 o;\\nvoid main() { o = vec4(1.0); }',
});

it('lit-материал: программа связана, uniform с типами', () => {
  const programs = new Programs(gl);
  const p = programs.get(litMaterial([1, 0, 0]));
  expect(gl.getProgramParameter(p.program, gl.LINK_STATUS)).toBe(true);
  expect(Object.keys(p.uniforms).sort()).toEqual(['modelMatrix', 'projectionMatrix', 'uColor', 'viewMatrix']);
  expect(p.uniforms.uColor.type).toBe(gl.FLOAT_VEC3);
  expect(p.uniforms.modelMatrix.type).toBe(gl.FLOAT_MAT4);
  expect(p.uniforms.uColor.location).toBeTruthy();
  expect([p.id, p.usedTimes]).toEqual([1, 1]);
});

it('два материала с одинаковыми шейдерами — одна программа, usedTimes 2, одна компиляция', () => {
  const programs = new Programs(gl);
  const from = glCalls().length;
  const a = programs.get(litMaterial([1, 0, 0]));
  const b = programs.get(litMaterial([0, 0, 1]));
  expect(b).toBe(a);
  expect(a.usedTimes).toBe(2);
  expect([tCount(from, 'createProgram'), tCount(from, 'compileShader')]).toEqual([1, 2]);
  expect(programs.byKey.size).toBe(1);
});

it('тот же материал повторно: ни одного вызова gl, usedTimes не растёт', () => {
  const programs = new Programs(gl);
  const m = litMaterial([1, 0, 0]);
  const p = programs.get(m);
  const from = glCalls().length;
  let keys = 0;
  const key = programs.key.bind(programs);
  programs.key = (x) => { keys++; return key(x); };
  expect(programs.get(m)).toBe(p);
  expect([glCalls().length - from, p.usedTimes, keys]).toEqual([0, 1, 0]);
});

it('другие шейдеры — новая программа с id 2', () => {
  const programs = new Programs(gl);
  programs.get(litMaterial([1, 0, 0]));
  const n = programs.get(normalMaterial());
  expect(n.id).toBe(2);
  expect(Object.keys(n.uniforms)).not.toContain('uColor');      // в NORMAL_FS нет uColor
  expect(n.key).toBe(LIT_VS + '\\n// ---- fragment ----\\n' + NORMAL_FS);
});

it('bindAttribLocation до линковки: normal — номер 1, даже если это единственный атрибут', () => {
  const p = new Programs(gl).get(tOnlyNormal);
  expect(gl.getAttribLocation(p.program, 'normal')).toBe(1);
  expect(p.uniforms.uUnused).toBe(undefined);                    // не используется — компилятор выкинул
});

it('ошибка линковки — исключение', () => {
  const bad = new Material({
    vertexShader: '#version 300 es\\nout vec3 vA;\\nvoid main() { vA = vec3(1.0); gl_Position = vec4(0.0); }',
    fragmentShader: '#version 300 es\\nprecision highp float;\\nin vec4 vA;\\nout vec4 o;\\nvoid main() { o = vA; }',
  });
  expect(() => new Programs(gl).get(bad)).toThrow();
});

it('шейдеры удалены после линковки', () => {
  const from = glCalls().length;
  new Programs(gl).get(normalMaterial());
  expect(tCount(from, 'deleteShader')).toBe(2);
  expect(tCount(from, 'bindAttribLocation')).toBe(4);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Два уровня кэша',
        text: 'Ключ — это длинная строка с текстом обоих шейдеров; строить её для каждого меша каждый кадр дорого. Поэтому сначала ищем по самому материалу, и только новый материал платит за ключ.',
        code: `key(material) {
  return material.vertexShader + '\\n// ---- fragment ----\\n' + material.fragmentShader;
}
get(material) {
  const known = this.byMaterial.get(material);
  if (known) return known;
  const key = this.key(material);
  let entry = this.byKey.get(key);`,
      },
      {
        title: 'Компиляция и номера атрибутов',
        text: '`bindAttribLocation` действует только на следующую линковку, поэтому стоит между `attachShader` и `linkProgram`. После линковки шейдеры не нужны — программа уже содержит машинный код.',
        code: `if (!entry) {
  const gl = this.gl;
  const vs = compileShader(gl, gl.VERTEX_SHADER, material.vertexShader);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, material.fragmentShader);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  ATTRIBUTES.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('LINK: ' + gl.getProgramInfoLog(program).trim());`,
      },
      {
        title: 'Список uniform у программы',
        text: 'Какие uniform на самом деле есть, знает только связанная программа: неиспользуемые компилятор выкидывает. `getActiveUniform` даёт имя и тип — по типу `setUniform` выберет `uniform3fv` или `uniformMatrix4fv`.',
        code: `  const uniforms = {};
  const n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(program, i);
    uniforms[info.name] = { location: gl.getUniformLocation(program, info.name), type: info.type };
  }
  entry = { id: this.byKey.size + 1, key, program, uniforms, usedTimes: 0 };
  this.byKey.set(key, entry);
}
entry.usedTimes++;
this.byMaterial.set(material, entry);
return entry;`,
      },
    ],
    mistakes: [
      'Ключ — `material.id`: каждый материал компилирует свою копию одинаковой программы, 100 кубов разных цветов — 100 программ и секунды компиляции.',
      '`bindAttribLocation` после `linkProgram` — ничего не меняет до следующей линковки, номера атрибутов выберет драйвер.',
      'Ключ без фрагментного шейдера — два материала с разными фрагментными шейдерами получат одну программу.',
    ],
  },
  hints: [
    'Сначала `byMaterial`, потом `key` и `byKey`.',
    '`id`: `this.byKey.size + 1` до того, как положить запись в `byKey`.',
  ],
});

const RENDERER_SCENE = `
// ─── сцена задачи ───
const scene = new Scene();
const camera = new PerspectiveCamera(50, 1, 0.1, 50);
camera.position = [0, 0, 6];
const box = boxGeometry(1);
const red = new Mesh(box, litMaterial([1, 0.2, 0.2]));
red.position = [-1.3, 0, 0];
const blue = new Mesh(box, litMaterial([0.2, 0.4, 1]));
blue.position = [1.3, 0, 0];
const pivot = new Group();                     // группа над центром; её ребёнок сдвинут вправо на 1
pivot.position = [0, 1.3, 0];
const tilted = new Mesh(box, normalMaterial());
tilted.position = [1, 0, 0];
pivot.add(tilted);
scene.add(red);
scene.add(blue);
scene.add(pivot);
`;

const DEMO_RENDERER = `
{ // ── демо для превью (тесты его не видят) ──
  try {
    const renderer = new Renderer(gl);
    const loop = (t) => {
      pivot.rotation = [t / 900, t / 700, 0];
      renderer.render(scene, camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const rendererTask = exercise({
  id: 'webgl-mini-three-renderer',
  title: '🔧 Renderer.render(scene, camera): обход, список, сортировка, uniform',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_RENDERER,
  starter: `${GL}${BEFORE_GEOMETRIES}${MT_GEOMETRIES}${MT_PROGRAMS}
// Выше готово всё, кроме рендерера. Напиши render(scene, camera) — по плану из урока:
//  1. scene.updateMatrixWorld(); камеру без родителя — тоже; camera.matrixWorldInverse = mat4.invert(camera.matrixWorld).
//  2. Список: обойти граф от scene; невидимый объект (visible = false) пропускает и себя, и всё поддерево;
//     у меша (isMesh) — запись { object, program: this.programs.get(object.material), z },
//     z = −(view · matrixWorld)[14] — расстояние от камеры до центра объекта.
//  3. Если this.sortObjects: по program.id, потом по material.id, потом по z (ближние раньше).
//  4. clearColor(this.clearColor) + clear(COLOR | DEPTH); info.frame + 1, info.calls = 0.
//  5. Для каждой записи по порядку:
//     — object.onBeforeRender?.(this, scene, camera) — крючок, как в Three.js;
//     — geometry = this.geometries.get(object.geometry);
//     — useProgram, только если в this.state.program другая программа (и запомнить);
//     — projectionMatrix и viewMatrix — один раз за кадр на КАЖДУЮ программу (uniform хранятся в программе);
//     — uniform материала (material.uniforms: { имя: { value } }) — когда в программе лежат значения другого
//       материала (или ещё ничьи в этом кадре);
//     — modelMatrix = object.matrixWorld — для каждого объекта;
//     — bindVertexArray, только если в this.state.vao другой VAO;
//     — drawElements(TRIANGLES, count, indexType, 0) или drawArrays(TRIANGLES, 0, count); info.calls + 1.
//  6. info.programs = this.programs.byKey.size; info.geometries = this.geometries.map.size.
// Запись uniform — setUniform(gl, programEntry, имя, значение): имени нет в программе — молча пропустит.
class Renderer {
  constructor(gl) {
    this.gl = gl;
    this.state = { program: null, vao: null };
    this.geometries = new Geometries(gl, this.state);
    this.programs = new Programs(gl);
    this.sortObjects = true;
    this.clearColor = [0.08, 0.09, 0.14, 1];
    this.info = { frame: 0, calls: 0, programs: 0, geometries: 0 };
    gl.enable(gl.DEPTH_TEST);
  }

  render(scene, camera) {
    // TODO
  }
}
${RENDERER_SCENE}`,
  solution: GL + BEFORE_GEOMETRIES + MT_GEOMETRIES + MT_PROGRAMS + MT_RENDERER + RENDERER_SCENE,
  tests: `${TLIB}
const WANT_RED = tLit([1, 0.2, 0.2]), WANT_BLUE = tLit([0.2, 0.4, 1]), WANT_BG = [20, 23, 36];

it('кадр: красный слева, синий справа, фон', () => {
  const r = new Renderer(gl);
  r.render(scene, camera);
  expect(near(pixel(...tProject(camera, [-1.3, 0, 0.5])), WANT_RED)).toBe(true);
  expect(near(pixel(...tProject(camera, [1.3, 0, 0.5])), WANT_BLUE)).toBe(true);
  expect(near(pixel(2, 2), WANT_BG)).toBe(true);
  expect([r.info.frame, r.info.calls, r.info.programs, r.info.geometries]).toEqual([1, 3, 2, 1]);
  expect(glErrors()).toEqual([]);
});

it('мировая матрица ребёнка группы: поворот группы уносит ребёнка по кругу', () => {
  const r = new Renderer(gl);
  pivot.rotation = [0, 0, 0];
  r.render(scene, camera);                     // ребёнок в мире (1, 1.3, 0); передняя грань — цвет нормали (0, 0, 1)
  expect(near(pixel(...tProject(camera, [1, 1.3, 0.5])), [128, 128, 255])).toBe(true);
  pivot.rotation = [0, Math.PI / 2, 0];        // группа повёрнута на 90° вокруг y: ребёнок уехал в (0, 1.3, −1)
  r.render(scene, camera);
  expect(near(pixel(...tProject(camera, [1, 1.3, 0.5])), WANT_BG)).toBe(true);
  expect(near(pixel(...tProject(camera, [0, 1.3, -0.5])), [128, 128, 255])).toBe(true);
  pivot.rotation = [0, 0, 0];
});

it('невидимый родитель прячет поддерево; невидимый меш — себя', () => {
  const r = new Renderer(gl);
  pivot.visible = false;
  blue.visible = false;
  r.render(scene, camera);
  expect(r.info.calls).toBe(1);
  expect(near(pixel(...tProject(camera, [1, 1.3, 0.5])), WANT_BG)).toBe(true);
  expect(near(pixel(...tProject(camera, [1.3, 0, 0.5])), WANT_BG)).toBe(true);
  pivot.visible = true;
  blue.visible = true;
});

it('второй кадр: никаких create*/compile, useProgram — по разу на программу', () => {
  const r = new Renderer(gl);
  r.render(scene, camera);
  const from = glCalls().length;
  r.render(scene, camera);
  expect(tCount(from, /^(create|compile|link|bufferData)/)).toBe(0);
  expect(tCount(from, 'useProgram')).toBeLessThanOrEqual(2);
  expect(tCount(from, 'bindVertexArray')).toBe(0);           // геометрия одна, VAO уже привязан с прошлого кадра
  expect(tCount(from, /^draw/)).toBe(3);
});

it('сортировка: меши A B A B — useProgram 2 раза; без сортировки — 4', () => {
  const s = new Scene();
  const mats = [litMaterial([1, 0, 0]), normalMaterial(), litMaterial([0, 1, 0]), normalMaterial()];
  mats.forEach((m, i) => { const o = new Mesh(box, m); o.position = [i - 1.5, -1.5, 0]; s.add(o); });
  const r = new Renderer(gl);
  r.render(s, camera);
  let from = glCalls().length;
  r.render(s, camera);
  expect(tCount(from, 'useProgram')).toBe(2);
  r.sortObjects = false;
  from = glCalls().length;
  r.render(s, camera);
  expect(tCount(from, 'useProgram')).toBe(4);
});

it('камера — один раз на программу за кадр, modelMatrix — на каждый объект, цвет — при смене материала', () => {
  const r = new Renderer(gl);
  r.render(scene, camera);
  const from = glCalls().length;
  r.render(scene, camera);
  const calls = glCalls().slice(from);
  const n = (u) => calls.filter((c) => c.args.startsWith('uniform ' + u + ',')).length;
  expect([n('projectionMatrix'), n('viewMatrix'), n('modelMatrix'), n('uColor')]).toEqual([2, 2, 3, 2]);
});

it('три меша с ОДНИМ материалом: цвет записан один раз за кадр', () => {
  const s = new Scene();
  const m = litMaterial([0.2, 0.9, 0.3]);
  [-1.5, 0, 1.5].forEach((x) => { const o = new Mesh(box, m); o.position = [x, -1.5, 0]; s.add(o); });
  const r = new Renderer(gl);
  r.render(s, camera);
  const from = glCalls().length;
  r.render(s, camera);
  const calls = glCalls().slice(from);
  expect(calls.filter((c) => c.args.startsWith('uniform uColor,')).length).toBe(1);
  expect(calls.filter((c) => c.args.startsWith('uniform modelMatrix,')).length).toBe(3);
});

it('камера сдвинулась между кадрами — картинка сдвинулась (при одной программе тоже)', () => {
  const s = new Scene();
  const cube = new Mesh(box, litMaterial([1, 0.2, 0.2]));
  s.add(cube);
  const cam = new PerspectiveCamera(50, 1, 0.1, 50);
  cam.position = [0, 0, 6];
  const r = new Renderer(gl);
  r.render(s, cam);
  expect(near(pixel(32, 32), WANT_RED)).toBe(true);
  cam.position = [2.5, 0, 6];                  // куб уехал влево
  r.render(s, cam);
  expect(near(pixel(32, 32), WANT_BG)).toBe(true);
  expect(near(pixel(...tProject(cam, [0, 0, 0.5])), WANT_RED)).toBe(true);
});

it('ближние объекты одной программы и материала рисуются раньше дальних', () => {
  const s = new Scene();
  const m = litMaterial([1, 1, 1]);
  const far = new Mesh(box, m), close = new Mesh(box, m);
  far.position = [0, 0, -5]; close.position = [0, 0, 2];
  far.name = 'far'; close.name = 'close';
  s.add(far); s.add(close);
  const order = [];
  far.onBeforeRender = () => order.push('far');
  close.onBeforeRender = () => order.push('close');
  new Renderer(gl).render(s, camera);
  expect(order).toEqual(['close', 'far']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Матрицы',
        text: 'Сначала мир: родители раньше детей, это делает `updateMatrixWorld` корня. Камера часто не лежит в сцене — её считаем отдельно. View — обратная к мировой матрице камеры (39/07).',
        code: `const gl = this.gl;
scene.updateMatrixWorld();
if (!camera.parent) camera.updateMatrixWorld();
camera.matrixWorldInverse = mat4.invert(camera.matrixWorld);`,
      },
      {
        title: 'Список',
        text: 'Обход в глубину: невидимый узел возвращается сразу — и дети не посещаются. Для меша сразу берём программу: сортировать нужно по ней. `z` — координата центра в пространстве камеры с обратным знаком: камера смотрит вдоль −z.',
        code: `const list = [];
const project = (object) => {
  if (!object.visible) return;
  if (object.isMesh) {
    const program = this.programs.get(object.material);
    const mv = mat4.multiply(camera.matrixWorldInverse, object.matrixWorld);
    list.push({ object, program, z: -mv[14] });
  }
  for (const child of object.children) project(child);
};
project(scene);
if (this.sortObjects) {
  list.sort((a, b) => a.program.id - b.program.id || a.object.material.id - b.object.material.id || a.z - b.z);
}`,
      },
      {
        title: 'Что и когда писать в uniform',
        text: 'Значения uniform хранятся в программе (39/05). Поэтому камеру нужно отдать каждой программе один раз за кадр, а цвет материала — когда в программе лежат значения другого материала. `holds` помнит, чей материал сейчас в программе.',
        code: `gl.clearColor(...this.clearColor);
gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
this.info.frame++;
this.info.calls = 0;
const holds = new Map();
for (const { object, program } of list) {
  if (object.onBeforeRender) object.onBeforeRender(this, scene, camera);
  const material = object.material;
  const geometry = this.geometries.get(object.geometry);
  if (this.state.program !== program) {
    gl.useProgram(program.program);
    this.state.program = program;
  }
  if (!holds.has(program)) {
    setUniform(gl, program, 'projectionMatrix', camera.projectionMatrix);
    setUniform(gl, program, 'viewMatrix', camera.matrixWorldInverse);
  }
  if (holds.get(program) !== material) {
    for (const [name, u] of Object.entries(material.uniforms)) setUniform(gl, program, name, u.value);
    holds.set(program, material);
  }`,
      },
      {
        title: 'Матрица объекта, VAO, draw call',
        text: '`modelMatrix` у каждого объекта своя. VAO меняем, только если он другой, — кэш состояния уже знает о VAO, который оставил `Geometries.get`.',
        code: `  setUniform(gl, program, 'modelMatrix', object.matrixWorld);
  if (this.state.vao !== geometry.vao) {
    gl.bindVertexArray(geometry.vao);
    this.state.vao = geometry.vao;
  }
  if (geometry.indexType !== null) gl.drawElements(gl.TRIANGLES, geometry.count, geometry.indexType, 0);
  else gl.drawArrays(gl.TRIANGLES, 0, geometry.count);
  this.info.calls++;
}
this.info.programs = this.programs.byKey.size;
this.info.geometries = this.geometries.map.size;`,
      },
    ],
    mistakes: [
      'Камеру и цвет писать только при `useProgram` — с одной программой на сцену камера «замерзает» после первого кадра, а все меши получают цвет первого (задача с багом ниже).',
      'Камеру писать один раз за кадр на весь рендер — вторая программа остаётся с матрицами прошлого кадра или с нулями.',
      '`visible = false` проверять только у мешей — дети невидимой группы всё равно рисуются.',
      'Сортировать по `z` по убыванию для непрозрачных — дальние рисуются первыми, ближние их перекрывают: картинка та же, но фрагментный шейдер работает лишний раз (overdraw).',
    ],
  },
  hints: [
    '`holds` — `Map` программа → материал, новая в каждом кадре.',
    'Расстояние до объекта: `-mat4.multiply(view, object.matrixWorld)[14]`.',
  ],
});

const BUG_SCENE = `
// ─── сцена ─── два куба с ОДНИМ видом материала (одна программа): красный слева, синий справа;
// камера плавно качается влево-вправо.
const scene = new Scene();
const camera = new PerspectiveCamera(50, 1, 0.1, 50);
camera.position = [0, 0, 6];
const box = boxGeometry(1);
const left = new Mesh(box, litMaterial([1, 0.2, 0.2]));
left.position = [-1.3, 0, 0];
const right = new Mesh(box, litMaterial([0.2, 0.4, 1]));
right.position = [1.3, 0, 0];
scene.add(left);
scene.add(right);
const renderer = new Renderer(gl);

function frame(t) {
  camera.position[0] = Math.sin(t / 800) * 1.5;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`;

const BUGGY_RENDERER = MT_RENDERER.replace(
  `      if (this.state.program !== program) {
        gl.useProgram(program.program);
        this.state.program = program;
      }
      if (!holds.has(program)) {    // камера — один раз на программу за кадр: uniform живут в программе
        setUniform(gl, program, 'projectionMatrix', camera.projectionMatrix);
        setUniform(gl, program, 'viewMatrix', camera.matrixWorldInverse);
      }
      if (holds.get(program) !== material) {
        for (const [name, u] of Object.entries(material.uniforms)) setUniform(gl, program, name, u.value);
        holds.set(program, material);
      }`,
  `      if (this.state.program !== program) {
        // программа сменилась — заодно отдаём ей камеру и параметры материала: меньше вызовов gl
        gl.useProgram(program.program);
        this.state.program = program;
        setUniform(gl, program, 'projectionMatrix', camera.projectionMatrix);
        setUniform(gl, program, 'viewMatrix', camera.matrixWorldInverse);
        for (const [name, u] of Object.entries(material.uniforms)) setUniform(gl, program, name, u.value);
      }`,
);
if (BUGGY_RENDERER === MT_RENDERER) throw new Error('12-mini-three-core: замена в BUGGY_RENDERER не сработала');

export const uniformCacheBug = exercise({
  id: 'webgl-mini-three-uniform-cache-bug',
  title: '🐞 Оба куба красные, а камера не двигается',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `${GL}${BEFORE_GEOMETRIES}${MT_GEOMETRIES}${MT_PROGRAMS}
// Баг-репорт: «Правый куб должен быть синим, а он красный. И камера качается (camera.position[0] меняется каждый
// кадр — проверили console.log), а картинка стоит на месте. Добавили на сцену куб с normalMaterial() — камера ожила!»
// Найди и исправь ошибку в Renderer. Сцена внизу верная.
${BUGGY_RENDERER.replace('const holds = new Map();        // программа → материал, чьи значения сейчас лежат в её uniform\n', '')}${BUG_SCENE}`,
  solution: GL + BEFORE_GEOMETRIES + MT_GEOMETRIES + MT_PROGRAMS + MT_RENDERER + BUG_SCENE,
  tests: `${TLIB}
const WANT_RED = tLit([1, 0.2, 0.2]), WANT_BLUE = tLit([0.2, 0.4, 1]);

it('правый куб синий, левый красный', () => {
  camera.position = [0, 0, 6];
  renderer.render(scene, camera);
  expect(near(pixel(...tProject(camera, [-1.3, 0, 0.5])), WANT_RED)).toBe(true);
  expect(near(pixel(...tProject(camera, [1.3, 0, 0.5])), WANT_BLUE)).toBe(true);
});

it('во втором кадре цвета те же', () => {
  camera.position = [0, 0, 6];
  renderer.render(scene, camera);
  renderer.render(scene, camera);
  expect(near(pixel(...tProject(camera, [1.3, 0, 0.5])), WANT_BLUE)).toBe(true);
  expect(near(pixel(...tProject(camera, [-1.3, 0, 0.5])), WANT_RED)).toBe(true);
});

it('камера сдвинулась — кубы на экране сдвинулись', () => {
  camera.position = [0, 0, 6];
  renderer.render(scene, camera);
  camera.position = [1.3, 0, 6];               // теперь синий куб — ровно по центру
  renderer.render(scene, camera);
  expect(near(pixel(32, 32), WANT_BLUE)).toBe(true);
});

it('анимация: через кадры камера на месте из формулы', async () => {
  const t = await frames(3, 200);
  expect(camera.position[0]).toBeCloseTo(Math.sin(t / 800) * 1.5, 5);
  expect(near(pixel(...tProject(camera, [1.3, 0, 0.5])), WANT_BLUE)).toBe(true);
  expect(near(pixel(...tProject(camera, [-1.3, 0, 0.5])), WANT_RED)).toBe(true);
});

it('лишних записей нет: камера — раз на программу за кадр, цвет — раз на материал', () => {
  renderer.render(scene, camera);
  const from = glCalls().length;
  renderer.render(scene, camera);
  const calls = glCalls().slice(from);
  const n = (u) => calls.filter((c) => c.args.startsWith('uniform ' + u + ',')).length;
  expect([n('viewMatrix'), n('uColor'), n('modelMatrix')]).toEqual([1, 2, 2]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Два симптома — одна причина',
        text: 'Всё, что записано в uniform, лежит в программе и живёт, пока его не перезапишут. Код пишет камеру и цвет только при смене программы. У обоих кубов программа одна: второй куб её не меняет — и рисуется с красным. А в следующем кадре `state.program` всё ещё та же программа (с прошлого кадра) — `useProgram` не вызывается, камера не записывается вовсе.',
      },
      {
        title: 'Почему третий куб «лечит» камеру',
        text: 'С `normalMaterial()` в сцене две программы, в каждом кадре программа меняется — ветка с камерой срабатывает. Баг прячется, пока в сцене больше одной программы: типичный «у меня не воспроизводится».',
      },
      {
        title: 'Исправление',
        text: 'Отделить три решения: менять ли программу (кэш состояния), отдавать ли камеру (один раз за кадр на программу), писать ли параметры материала (если в программе значения другого материала).',
        code: `const holds = new Map();
for (const { object, program } of list) {
  // …
  if (this.state.program !== program) {
    gl.useProgram(program.program);
    this.state.program = program;
  }
  if (!holds.has(program)) {
    setUniform(gl, program, 'projectionMatrix', camera.projectionMatrix);
    setUniform(gl, program, 'viewMatrix', camera.matrixWorldInverse);
  }
  if (holds.get(program) !== material) {
    for (const [name, u] of Object.entries(material.uniforms)) setUniform(gl, program, name, u.value);
    holds.set(program, material);
  }`,
      },
    ],
    mistakes: [
      'Писать камеру и цвет для каждого объекта — картинка верная, но лишние вызовы (в Three.js это решают `_currentCamera` и `_currentMaterialId`).',
      'Сбрасывать `state.program = null` в начале кадра — камера оживёт, но второй куб останется красным.',
    ],
  },
  hints: [
    'Сколько программ в сцене? Меняется ли программа между кубами? А между кадрами?',
    'Уберите запись камеры и материала из ветки `useProgram` — у них свои условия.',
  ],
});

const SOLAR_HEAD = `${GL}${MINI_THREE}
// ─── библиотека mini-three выше; твоя часть ниже ───
`;

export const solarSystemTask = exercise({
  id: 'webgl-mini-three-solar',
  title: 'Солнечная система на mini-three: планета на орбите и луна',
  level: 'J',
  env: 'webgl',
  size: [96, 96],
  starter: `${SOLAR_HEAD}
const scene = new Scene();
const camera = new PerspectiveCamera(50, 1, 0.1, 50);
camera.position = [0, 7, 0];
camera.rotation = [-Math.PI / 2, 0, 0];           // смотрим сверху вниз: x — вправо, −z — вверх по экрану

const sun = new Mesh(boxGeometry(1.2), litMaterial([1, 0.8, 0.2]));
const planet = new Mesh(boxGeometry(0.6), litMaterial([0.3, 0.55, 1]));
const moon = new Mesh(boxGeometry(0.3), normalMaterial());
scene.add(sun);
// TODO 1: группа orbit (new Group()) в сцене; планета — в orbit, локально в 2.2 по x.
// TODO 2: луна — ребёнок планеты, локально в 0.9 по x.
// Сейчас планета и луна стоят в центре сцены, внутри солнца.
scene.add(planet);
scene.add(moon);

const renderer = new Renderer(gl);
function frame(t) {
  // TODO 3: orbit.rotation[1] = t / 1000 (год); planet.rotation[1] = t / 300 (сутки планеты = месяц луны).
  // Двигать позиции через sin/cos не нужно: повороты родителей сделают это сами.
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  solution: `${SOLAR_HEAD}
const scene = new Scene();
const camera = new PerspectiveCamera(50, 1, 0.1, 50);
camera.position = [0, 7, 0];
camera.rotation = [-Math.PI / 2, 0, 0];

const sun = new Mesh(boxGeometry(1.2), litMaterial([1, 0.8, 0.2]));
const planet = new Mesh(boxGeometry(0.6), litMaterial([0.3, 0.55, 1]));
const moon = new Mesh(boxGeometry(0.3), normalMaterial());
scene.add(sun);
const orbit = new Group();
scene.add(orbit);
orbit.add(planet);
planet.position = [2.2, 0, 0];
planet.add(moon);
moon.position = [0.9, 0, 0];

const renderer = new Renderer(gl);
function frame(t) {
  orbit.rotation[1] = t / 1000;
  planet.rotation[1] = t / 300;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `${TLIB}
const tWorld = (o) => Array.from(o.matrixWorld.slice(12, 15));
const tClose3 = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-3);

it('граф: scene → orbit (группа) → planet → moon; локальные позиции 2.2 и 0.9', () => {
  expect(planet.parent).not.toBe(scene);
  expect(planet.parent.parent).toBe(scene);
  expect(planet.parent.isMesh).not.toBe(true);
  expect(moon.parent).toBe(planet);
  expect(planet.position).toEqual([2.2, 0, 0]);
  expect(moon.position).toEqual([0.9, 0, 0]);
});

it('через кадры: планета на орбите радиуса 2.2 под углом t / 1000', async () => {
  const t = await frames(4, 250);
  const a = t / 1000;
  expect(tClose3(tWorld(planet), [2.2 * Math.cos(a), 0, -2.2 * Math.sin(a)])).toBe(true);
});

it('луна: в 0.9 от планеты под углом t / 1000 + t / 300', async () => {
  const t = await frames(3, 170);
  const a = t / 1000 + t / 300, p = tWorld(planet);
  expect(tClose3(tWorld(moon), [p[0] + 0.9 * Math.cos(a), 0, p[2] - 0.9 * Math.sin(a)])).toBe(true);
});

it('на экране: солнце в центре, планета там, где её мировая позиция', async () => {
  await frames(2, 300);
  expect(near(pixel(48, 48), tLit([1, 0.8, 0.2], 0.5 + 0.5 * 0.8 / Math.hypot(0.3, 0.8, 0.6)))).toBe(true);
  const top = tLit([0.3, 0.55, 1], 0.5 + 0.5 * 0.8 / Math.hypot(0.3, 0.8, 0.6));
  expect(near(pixel(...tProject(camera, tWorld(planet).map((v, i) => (i === 1 ? 0.3 : v)))), top)).toBe(true);
  expect(renderer.info.calls).toBe(3);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Орбита — пустой узел',
        text: 'Поворот группы вокруг её центра (совпадает с солнцем) уносит всех детей по кругу. Планета внутри группы стоит на месте в 2.2 по x — по орбите её везёт родитель.',
        code: `const orbit = new Group();
scene.add(orbit);
orbit.add(planet);
planet.position = [2.2, 0, 0];`,
      },
      {
        title: 'Луна — ребёнок планеты',
        text: 'Мировая матрица луны = мир планеты · локальная луны. Планета и вращается (сутки), и летит по орбите — луна получает и то, и другое.',
        code: `planet.add(moon);
moon.position = [0.9, 0, 0];`,
      },
      {
        title: 'Анимация — только углы',
        text: 'Каждый кадр меняем два угла; `render` сам пересчитает `matrixWorld` сверху вниз.',
        code: `orbit.rotation[1] = t / 1000;
planet.rotation[1] = t / 300;`,
      },
    ],
    mistakes: [
      'Повернуть само солнце вместо отдельной группы — планета полетит, но вместе с ней закрутится и солнце; а если солнцу задать масштаб, растянется и орбита.',
      'Считать позицию планеты через `Math.cos` / `Math.sin` — работает, но луну тогда тоже придётся считать вручную, с суммой углов.',
    ],
  },
  hints: ['`new Group()` → `scene.add(orbit)` → `orbit.add(planet)`.', 'Позиции детей — локальные, относительно родителя.'],
});

// ───────────────────────── квизы ─────────────────────────

export const worldOrderQuiz = quiz({
  id: 'webgl-mini-three-world-order-quiz',
  level: 'M',
  question: 'Родитель повёрнут на 90° вокруг y, ребёнок локально в (3, 0, 0). updateMatrixWorld написан с перепутанным порядком. Где окажется ребёнок?',
  code: `child.matrixWorld = mat4.multiply(child.matrix, parent.matrixWorld);   // а надо parent · child`,
  options: [
    { text: 'В (3, 0, 0): ребёнок только повернётся вокруг своей оси и останется на месте — орбиты не будет', correct: true, explain: '`local · parent` применяет к вершине сначала поворот родителя, потом перенос ребёнка. Перенос «не видит» поворот, поэтому ребёнок вращается на месте. Правильно `parent · local` даёт (0, 0, −3) — проверено в Node против Three.js.' },
    { text: 'В (0, 0, −3) — порядок умножения не важен', explain: 'Умножение матриц не коммутативно (37/04): перенос и поворот дают разное в разном порядке.' },
    { text: 'В (0, 0, 3): поворот в другую сторону', explain: 'Направление поворота не меняется — пропадает перенос по орбите.' },
  ],
});

export const programKeyQuiz = quiz({
  id: 'webgl-mini-three-program-key-quiz',
  level: 'M',
  question: 'В mini-three (и в Three.js) какие изменения приводят к компиляции новой программы? Выбери все.',
  options: [
    { text: 'Новый материал с теми же текстами шейдеров, но другим цветом uColor', explain: 'Ключ — тексты шейдеров, цвет — значение uniform. Новый материал получит ту же программу, `usedTimes` станет на 1 больше.' },
    { text: 'В фрагментный шейдер добавили строку #define USE_FOG', correct: true, explain: 'Текст изменился — изменился ключ. Так Three.js и устроен: параметры материала (туман, карта, число ламп) превращаются в #define и в ключ программы.' },
    { text: 'Тот же материал, но mesh.position изменили', explain: 'Позиция идёт в uniform modelMatrix — значение, а не код.' },
    { text: 'material.uniforms.uColor.value = [0, 1, 0] на ходу', explain: 'Это только новое значение для `uniform3fv`. Перекомпиляция в Three.js случается при `material.needsUpdate = true` и изменении того, что входит в ключ.' },
  ],
});

export const uniformLifetimeQuiz = quiz({
  id: 'webgl-mini-three-uniform-lifetime-quiz',
  level: 'S',
  question: 'В сцене две программы A и B, порядок отрисовки A, B, A. Почему рендерер отдаёт камеру «один раз на программу за кадр», а не «один раз за кадр»?',
  options: [
    { text: 'Значения uniform хранятся в каждой программе отдельно: записав камеру в A, мы ничего не записали в B', correct: true, explain: '`uniform*` пишет в программу из `useProgram` (39/05). У B своя таблица значений — без записи там матрицы прошлого кадра (или нули в первом).' },
    { text: 'После useProgram(B) значения в A стираются, и при возврате к A камеру надо отдать снова', explain: 'Не стираются: при возврате к A её uniform на месте — поэтому третий объект (снова A) камеру не получает, только свою modelMatrix.' },
    { text: 'Потому что видеокарта кэширует только последнюю матрицу', explain: 'Никакого общего кэша: значения живут в объекте программы, пока их не перезапишут или не перелинкуют программу.' },
  ],
});
