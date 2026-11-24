// mini-three (урок 39/12): маленький Three.js на голом WebGL2 — один исходный текст для задач урока,
// песочниц и визуализации MiniThreeViz. Каждый кусок — строка JavaScript (код ученика выполняется как текст).
// Решения задач урока — ровно эти куски: object3dTask = MT_OBJECT3D, geometriesTask = MT_GEOMETRIES,
// programsTask = MT_PROGRAMS, rendererTask = MT_RENDERER. Проверка в Chrome — minithree.test.ts.

/** Матрицы 4×4 по столбцам (элемент «строка r, столбец c» — m[c * 4 + r]), формулы из 37/04–05 и 39/07. */
export const MT_MAT4 = `
const mat4 = {
  identity() {
    return new Float32Array([1, 0, 0, 0,   0, 1, 0, 0,   0, 0, 1, 0,   0, 0, 0, 1]);
  },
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
    return new Float32Array([1, 0, 0, 0,   0, 1, 0, 0,   0, 0, 1, 0,   x, y, z, 1]);
  },
  scaling(x, y, z) {
    return new Float32Array([x, 0, 0, 0,   0, y, 0, 0,   0, 0, z, 0,   0, 0, 0, 1]);
  },
  rotationX(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return new Float32Array([1, 0, 0, 0,   0, c, s, 0,   0, -s, c, 0,   0, 0, 0, 1]);
  },
  rotationY(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return new Float32Array([c, 0, -s, 0,   0, 1, 0, 0,   s, 0, c, 0,   0, 0, 0, 1]);
  },
  rotationZ(rad) {
    const c = Math.cos(rad), s = Math.sin(rad);
    return new Float32Array([c, s, 0, 0,   -s, c, 0, 0,   0, 0, 1, 0,   0, 0, 0, 1]);
  },
  perspective(fovY, aspect, near, far) {    // fovY в радианах; z в NDC: near → −1, far → +1
    const f = 1 / Math.tan(fovY / 2), nf = 1 / (near - far);
    return new Float32Array([f / aspect, 0, 0, 0,   0, f, 0, 0,   0, 0, (far + near) * nf, -1,   0, 0, 2 * far * near * nf, 0]);
  },
  invert(m) {                               // обратная матрица (через алгебраические дополнения)
    const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
    const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11, b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30, b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
    const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    const d = 1 / det;
    return new Float32Array([
      (a11 * b11 - a12 * b10 + a13 * b09) * d, (a02 * b10 - a01 * b11 - a03 * b09) * d,
      (a31 * b05 - a32 * b04 + a33 * b03) * d, (a22 * b04 - a21 * b05 - a23 * b03) * d,
      (a12 * b08 - a10 * b11 - a13 * b07) * d, (a00 * b11 - a02 * b08 + a03 * b07) * d,
      (a32 * b02 - a30 * b05 - a33 * b01) * d, (a20 * b05 - a22 * b02 + a23 * b01) * d,
      (a10 * b10 - a11 * b08 + a13 * b06) * d, (a01 * b08 - a00 * b10 - a03 * b06) * d,
      (a30 * b04 - a31 * b02 + a33 * b00) * d, (a21 * b02 - a20 * b04 - a23 * b00) * d,
      (a11 * b07 - a10 * b09 - a12 * b06) * d, (a00 * b09 - a01 * b07 + a02 * b06) * d,
      (a31 * b01 - a30 * b03 - a32 * b00) * d, (a20 * b03 - a21 * b01 + a22 * b00) * d,
    ]);
  },
};
`;

/** Граф сцены: Object3D с локальной и мировой матрицей (решение задачи object3dTask). */
export const MT_OBJECT3D = `
let nextId = 1;   // общий счётчик id для объектов, геометрий и материалов (как в Three.js)

class Object3D {
  constructor() {
    this.id = nextId++;
    this.name = '';
    this.position = [0, 0, 0];
    this.rotation = [0, 0, 0];             // радианы, порядок XYZ как в Three.js: R = Rx · Ry · Rz
    this.scale = [1, 1, 1];
    this.parent = null;
    this.children = [];
    this.visible = true;
    this.matrix = mat4.identity();         // локальная: T · R · S
    this.matrixWorld = mat4.identity();    // мировая: parent.matrixWorld · matrix
  }
  add(child) {
    if (child.parent) child.parent.remove(child);   // у объекта один родитель
    child.parent = this;
    this.children.push(child);
    return this;
  }
  remove(child) {
    const i = this.children.indexOf(child);
    if (i !== -1) {
      this.children.splice(i, 1);
      child.parent = null;
    }
    return this;
  }
  updateMatrix() {
    const [x, y, z] = this.position, [rx, ry, rz] = this.rotation, [sx, sy, sz] = this.scale;
    const r = mat4.multiply(mat4.rotationX(rx), mat4.multiply(mat4.rotationY(ry), mat4.rotationZ(rz)));
    this.matrix = mat4.multiply(mat4.translation(x, y, z), mat4.multiply(r, mat4.scaling(sx, sy, sz)));
  }
  updateMatrixWorld() {
    this.updateMatrix();
    this.matrixWorld = this.parent ? mat4.multiply(this.parent.matrixWorld, this.matrix) : this.matrix.slice();
    for (const child of this.children) child.updateMatrixWorld();   // дети — после родителя
  }
  traverse(fn) {
    fn(this);
    for (const child of this.children) child.traverse(fn);
  }
}

class Scene extends Object3D {}
class Group extends Object3D {}
`;

/** Данные без WebGL: геометрия, материал, меш, камера. Ничего не знают о gl. */
export const MT_CLASSES = `
class Geometry {
  // attributes: { position: { array: Float32Array, size: 3 }, normal: {...}, color: {...} }; index: Uint16Array | Uint32Array | null
  constructor(attributes, index = null) {
    this.id = nextId++;
    this.attributes = attributes;
    this.index = index;
  }
}

class Material {
  // как ShaderMaterial: тексты шейдеров + свои uniform { имя: { value } }
  constructor({ vertexShader, fragmentShader, uniforms = {} }) {
    this.id = nextId++;
    this.vertexShader = vertexShader;
    this.fragmentShader = fragmentShader;
    this.uniforms = uniforms;
  }
}

class Mesh extends Object3D {
  constructor(geometry, material) {
    super();
    this.isMesh = true;
    this.geometry = geometry;
    this.material = material;
  }
}

class PerspectiveCamera extends Object3D {
  constructor(fov = 50, aspect = 1, near = 0.1, far = 100) {   // fov в градусах, как в Three.js
    super();
    this.fov = fov;
    this.aspect = aspect;
    this.near = near;
    this.far = far;
    this.matrixWorldInverse = mat4.identity();                   // view-матрица
    this.updateProjectionMatrix();
  }
  updateProjectionMatrix() {
    this.projectionMatrix = mat4.perspective(this.fov * Math.PI / 180, this.aspect, this.near, this.far);
  }
}
`;

/** Готовая геометрия и материалы для сцен урока. */
export const MT_SHAPES = `
// Куб со стороной size: 24 вершины (у каждой грани свои нормали), 36 индексов.
function boxGeometry(size = 1) {
  const h = size / 2, position = [], normal = [], index = [];
  const faces = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  faces.forEach((n, f) => {
    const axis = n.findIndex((v) => v !== 0);
    const [ua, va] = [0, 1, 2].filter((a) => a !== axis);
    for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const p = [0, 0, 0];
      p[axis] = n[axis] * h; p[ua] = su * h; p[va] = sv * h;
      position.push(...p);
      normal.push(...n);
    }
    index.push(f * 4, f * 4 + 1, f * 4 + 2,   f * 4, f * 4 + 2, f * 4 + 3);
  });
  return new Geometry({
    position: { array: new Float32Array(position), size: 3 },
    normal: { array: new Float32Array(normal), size: 3 },
  }, new Uint16Array(index));
}

// Материал «цвет + простой свет сверху-спереди»: имена матриц — как у встроенных uniform Three.js.
const LIT_VS = \`#version 300 es
in vec3 position;
in vec3 normal;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix;
out vec3 vNormal;
void main() {
  vNormal = mat3(modelMatrix) * normal;          // масштаб равномерный — матрица нормалей не нужна (39/10)
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}\`;
const LIT_FS = \`#version 300 es
precision highp float;
uniform vec3 uColor;
in vec3 vNormal;
out vec4 color;
void main() {
  float light = 0.5 + 0.5 * max(dot(normalize(vNormal), normalize(vec3(0.3, 0.8, 0.6))), 0.0);
  color = vec4(uColor * light, 1.0);
}\`;
function litMaterial(rgb) {
  return new Material({ vertexShader: LIT_VS, fragmentShader: LIT_FS, uniforms: { uColor: { value: rgb } } });
}

// Второй вид материала — «цвет по нормали» (другая программа): удобно видеть смену программы в журнале.
const NORMAL_FS = \`#version 300 es
precision highp float;
in vec3 vNormal;
out vec4 color;
void main() { color = vec4(normalize(vNormal) * 0.5 + 0.5, 1.0); }\`;
function normalMaterial() {
  return new Material({ vertexShader: LIT_VS, fragmentShader: NORMAL_FS });
}
`;

/** Геометрия → буферы + VAO, лениво и один раз (решение задачи geometriesTask). */
export const MT_GEOMETRIES = `
// Номер атрибута = место имени в списке. Programs вызывает bindAttribLocation по этому же списку,
// поэтому номера одинаковы во всех программах и одному VAO хватает любой программы.
const ATTRIBUTES = ['position', 'normal', 'color', 'uv'];

class Geometries {
  constructor(gl, state) {
    this.gl = gl;
    this.state = state;            // общий кэш состояния рендерера: { program, vao }
    this.map = new Map();          // Geometry → { vao, buffers, count, indexType }
  }
  get(geometry) {
    const cached = this.map.get(geometry);
    if (cached) return cached;     // второй и следующие кадры — ни одного вызова gl
    const gl = this.gl;
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    this.state.vao = vao;          // VAO остался привязан — кэш состояния должен это знать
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
    }
    const position = geometry.attributes.position;
    let count = position.array.length / position.size;
    let indexType = null;
    if (geometry.index) {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer);      // привязка индексов запоминается в VAO
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, geometry.index, gl.STATIC_DRAW);
      buffers.push(buffer);
      count = geometry.index.length;
      indexType = geometry.index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    }
    const entry = { vao, buffers, count, indexType };
    this.map.set(geometry, entry);
    return entry;
  }
}
`;

/** Компиляция шейдера (урок 02) — дана готовой. */
export const MT_COMPILE = `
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
`;

/** Материал → программа: кэш по ключу, список uniform программы (решение задачи programsTask). */
export const MT_PROGRAMS = `
class Programs {
  constructor(gl) {
    this.gl = gl;
    this.byKey = new Map();        // ключ (тексты шейдеров) → { id, key, program, uniforms, usedTimes }
    this.byMaterial = new Map();   // Material → та же запись: ключ строим один раз на материал
  }
  key(material) {
    return material.vertexShader + '\\n// ---- fragment ----\\n' + material.fragmentShader;
  }
  get(material) {
    const known = this.byMaterial.get(material);
    if (known) return known;
    const key = this.key(material);
    let entry = this.byKey.get(key);
    if (!entry) {
      const gl = this.gl;
      const vs = compileShader(gl, gl.VERTEX_SHADER, material.vertexShader);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, material.fragmentShader);
      const program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      ATTRIBUTES.forEach((name, i) => gl.bindAttribLocation(program, i, name));   // ДО linkProgram
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('LINK: ' + gl.getProgramInfoLog(program).trim());
      // Какие uniform есть в программе — спрашиваем у самой программы, а не разбираем текст шейдера
      const uniforms = {};
      const n = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(program, i);
        uniforms[info.name] = { location: gl.getUniformLocation(program, info.name), type: info.type };
      }
      entry = { id: this.byKey.size + 1, key, program, uniforms, usedTimes: 0 };
      this.byKey.set(key, entry);
    }
    entry.usedTimes++;             // сколько материалов пользуются программой
    this.byMaterial.set(material, entry);
    return entry;
  }
}
`;

/** Запись uniform по типу — дана готовой. */
export const MT_SET_UNIFORM = `
// Записать значение в uniform текущей программы по типу из getActiveUniform.
// Имени нет в программе (не объявлено или компилятор выкинул неиспользуемое) — молча пропустить, как Three.js.
function setUniform(gl, entry, name, value) {
  const u = entry.uniforms[name];
  if (!u) return;
  switch (u.type) {
    case gl.FLOAT: gl.uniform1f(u.location, value); break;
    case gl.FLOAT_VEC2: gl.uniform2fv(u.location, value); break;
    case gl.FLOAT_VEC3: gl.uniform3fv(u.location, value); break;
    case gl.FLOAT_VEC4: gl.uniform4fv(u.location, value); break;
    case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.location, false, value); break;
    case gl.INT: case gl.SAMPLER_2D: gl.uniform1i(u.location, value); break;
    default: throw new Error('тип uniform ' + name + ' не поддержан');
  }
}
`;

/** Renderer.render(scene, camera) (решение задачи rendererTask). */
export const MT_RENDERER = `
class Renderer {
  constructor(gl) {
    this.gl = gl;
    this.state = { program: null, vao: null };      // что сейчас привязано (кэш состояния, 39/11)
    this.geometries = new Geometries(gl, this.state);
    this.programs = new Programs(gl);
    this.sortObjects = true;
    this.clearColor = [0.08, 0.09, 0.14, 1];
    this.info = { frame: 0, calls: 0, programs: 0, geometries: 0 };
    gl.enable(gl.DEPTH_TEST);
  }

  render(scene, camera) {
    const gl = this.gl;
    // 1. Матрицы: мир сцены, камера и её обратная (view)
    scene.updateMatrixWorld();
    if (!camera.parent) camera.updateMatrixWorld();
    camera.matrixWorldInverse = mat4.invert(camera.matrixWorld);

    // 2. Список отрисовки: видимые меши (невидимый родитель прячет всё поддерево)
    const list = [];
    const project = (object) => {
      if (!object.visible) return;
      if (object.isMesh) {
        const program = this.programs.get(object.material);
        const mv = mat4.multiply(camera.matrixWorldInverse, object.matrixWorld);
        list.push({ object, program, z: -mv[14] });   // расстояние перед камерой до центра объекта
      }
      for (const child of object.children) project(child);
    };
    project(scene);

    // 3. Сортировка: по программе, потом по материалу, потом ближние раньше (меньше перерисовок пикселей)
    if (this.sortObjects) {
      list.sort((a, b) => a.program.id - b.program.id || a.object.material.id - b.object.material.id || a.z - b.z);
    }

    // 4. Кадр
    gl.clearColor(...this.clearColor);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.info.frame++;
    this.info.calls = 0;
    const holds = new Map();        // программа → материал, чьи значения сейчас лежат в её uniform
    for (const { object, program } of list) {
      if (object.onBeforeRender) object.onBeforeRender(this, scene, camera);
      const material = object.material;
      const geometry = this.geometries.get(object.geometry);
      if (this.state.program !== program) {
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
      }
      setUniform(gl, program, 'modelMatrix', object.matrixWorld);
      if (this.state.vao !== geometry.vao) {
        gl.bindVertexArray(geometry.vao);
        this.state.vao = geometry.vao;
      }
      if (geometry.indexType !== null) gl.drawElements(gl.TRIANGLES, geometry.count, geometry.indexType, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, geometry.count);
      this.info.calls++;
    }
    this.info.programs = this.programs.byKey.size;
    this.info.geometries = this.geometries.map.size;
  }
}
`;

/** Вся библиотека целиком (для песочниц, финальной задачи и визуализации). */
export const MINI_THREE =
  MT_MAT4 + MT_OBJECT3D + MT_CLASSES + MT_SHAPES + MT_COMPILE + MT_SET_UNIFORM + MT_GEOMETRIES + MT_PROGRAMS + MT_RENDERER;

// ───────────────────────── урок 39/13: текстуры, прозрачность, setSize, dispose ─────────────────────────
// Ядро из урока 12 не меняется: новый Renderer — наследник прежнего (в этой сборке тот называется BaseRenderer),
// склады геометрий и программ — наследники Geometries и Programs. Задачи урока 13 — куски ниже:
// texturesTask = MT_TEXTURES, transparentTask = sortLists + setTransparent из MT_RENDERER_13, sizeTask = setPixelRatio /
// setSize / getSize, disposeTask = три release (MT_TEXTURES, MT_MANAGED), leakBug — сцена поверх MINI_THREE_13.

/** Текстура как данные (без gl) и событие dispose у Geometry, Material, Texture. */
export const MT_TEXTURE = `
class Texture {
  // data — Uint8Array RGBA (4 байта на пиксель); ПЕРВАЯ строка — нижняя: так её читает texImage2D без переворота
  constructor(data, width, height, filter = 'linear') {
    this.id = nextId++;
    this.data = data;
    this.width = width;
    this.height = height;
    this.filter = filter;          // 'nearest' | 'linear'
    this.version = 1;              // «поколение» данных: копия в видеопамяти помнит, какое поколение загрузила
  }
  set needsUpdate(value) {
    if (value) this.version++;     // как в Three.js: false ничего не делает
  }
}

// Событие dispose в минимальном виде (в Three.js оно в EventDispatcher у Geometry, Material, Texture):
// склад подписывается при первом показе объекта на GPU, dispose() вызывает подписчиков.
for (const Class of [Geometry, Material, Texture]) {
  Class.prototype.onDispose = function (listener) {
    (this.disposeListeners ??= []).push(listener);
  };
  Class.prototype.dispose = function () {
    const listeners = this.disposeListeners ?? [];
    this.disposeListeners = [];    // подписка одноразовая: если объект снова понадобится, склад подпишется заново
    for (const listener of listeners) listener(this);
  };
}
`;

/** Фигуры и материалы урока 13: куб и плоскость с uv, материал с картой, стекло, шашечки. */
export const MT_SHAPES_13 = `
// Куб с uv: на каждой грани текстура целиком. Вершины грани идут как (−1,−1), (1,−1), (1,1), (−1,1) → uv (0,0), (1,0), (1,1), (0,1).
function texturedBoxGeometry(size = 1) {
  const geometry = boxGeometry(size);
  const uv = [];
  for (let face = 0; face < 6; face++) uv.push(0, 0,  1, 0,  1, 1,  0, 1);
  geometry.attributes.uv = { array: new Float32Array(uv), size: 2 };
  return geometry;
}

// Плоскость width × height в плоскости z = 0, лицом к +z; uv — вся текстура
function planeGeometry(width = 1, height = 1) {
  const w = width / 2, h = height / 2;
  return new Geometry({
    position: { array: new Float32Array([-w, -h, 0,  w, -h, 0,  w, h, 0,  -w, h, 0]), size: 3 },
    normal: { array: new Float32Array([0, 0, 1,  0, 0, 1,  0, 0, 1,  0, 0, 1]), size: 3 },
    uv: { array: new Float32Array([0, 0,  1, 0,  1, 1,  0, 1]), size: 2 },
  }, new Uint16Array([0, 1, 2,  0, 2, 3]));
}

// Шашечки cells × cells клеток, клетка px × px пикселей, цвета a и b — [r, g, b] в байтах
function checkerTexture(cells = 4, px = 4, a = [255, 200, 60], b = [40, 60, 140], filter = 'nearest') {
  const size = cells * px, data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = (Math.floor(x / px) + Math.floor(y / px)) % 2 ? b : a;
      data.set([c[0], c[1], c[2], 255], (y * size + x) * 4);
    }
  }
  return new Texture(data, size, size, filter);
}

// Материал с картой: цвет пикселя текстуры × тот же простой свет, что у litMaterial
const TEX_VS = \`#version 300 es
in vec3 position;
in vec3 normal;
in vec2 uv;
uniform mat4 projectionMatrix, viewMatrix, modelMatrix;
out vec3 vNormal;
out vec2 vUv;
void main() {
  vNormal = mat3(modelMatrix) * normal;
  vUv = uv;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}\`;
const TEX_FS = \`#version 300 es
precision highp float;
uniform sampler2D uMap;
in vec3 vNormal;
in vec2 vUv;
out vec4 color;
void main() {
  float light = 0.5 + 0.5 * max(dot(normalize(vNormal), normalize(vec3(0.3, 0.8, 0.6))), 0.0);
  color = vec4(texture(uMap, vUv).rgb * light, 1.0);
}\`;
function texturedMaterial(texture) {
  return new Material({ vertexShader: TEX_VS, fragmentShader: TEX_FS, uniforms: { uMap: { value: texture } } });
}

// Стекло: плоский цвет с прозрачностью; transparent = true отправляет объект во второй список рендерера
const GLASS_FS = \`#version 300 es
precision highp float;
uniform vec3 uColor;
uniform float uOpacity;
out vec4 color;
void main() { color = vec4(uColor, uOpacity); }\`;
function glassMaterial(rgb, opacity = 0.5) {
  const material = new Material({
    vertexShader: LIT_VS,
    fragmentShader: GLASS_FS,
    uniforms: { uColor: { value: rgb }, uOpacity: { value: opacity } },
  });
  material.transparent = true;
  return material;
}
`;

/** Склад текстур: Texture → WebGLTexture (решение texturesTask; release — в disposeTask). */
export const MT_TEXTURES = `
class Textures {
  constructor(gl) {
    this.gl = gl;
    this.map = new Map();          // Texture → { glTexture, version }
    this.units = [];               // что привязано к слотам: units[3] — WebGLTexture в слоте TEXTURE3 (кэш, как в Three.js)
  }
  entry(texture) {                 // запись склада; текстуру на GPU создаём при первом показе, один раз
    let entry = this.map.get(texture);
    if (!entry) {
      entry = { glTexture: this.gl.createTexture(), version: 0 };   // 0 — «ничего не загружено»: у Texture version начинается с 1
      this.map.set(texture, entry);
      texture.onDispose(() => this.release(texture));
    }
    return entry;
  }
  bind(texture, unit) {
    const gl = this.gl;
    const entry = this.entry(texture);
    const stale = entry.version !== texture.version;               // новая или помечена needsUpdate
    if (stale || this.units[unit] !== entry.glTexture) {           // в слоте уже она — не трогаем контекст
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, entry.glTexture);
      this.units[unit] = entry.glTexture;
    }
    if (stale) {
      const filter = texture.filter === 'nearest' ? gl.NEAREST : gl.LINEAR;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, texture.width, texture.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, texture.data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);   // без mipmap-фильтра: иначе текстура «неполная» и чёрная
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      entry.version = texture.version;
    }
  }
  release(texture) {
    const entry = this.map.get(texture);
    if (!entry) return;            // уже освобождена или не была на GPU
    this.gl.deleteTexture(entry.glTexture);
    this.map.delete(texture);
    for (let i = 0; i < this.units.length; i++) if (this.units[i] === entry.glTexture) this.units[i] = null;   // кэш слотов не должен помнить удалённую
  }
}
`;

/** Склады геометрий и программ с освобождением: наследники Geometries и Programs (release — решение disposeTask). */
export const MT_MANAGED = `
class ManagedGeometries extends Geometries {
  get(geometry) {
    const known = this.map.has(geometry);
    const entry = super.get(geometry);
    if (!known) geometry.onDispose(() => this.release(geometry));
    return entry;
  }
  release(geometry) {
    const entry = this.map.get(geometry);
    if (!entry) return;
    this.gl.deleteVertexArray(entry.vao);
    for (const buffer of entry.buffers) this.gl.deleteBuffer(buffer);
    this.map.delete(geometry);
    if (this.state.vao === entry.vao) this.state.vao = null;   // кэш привязок не должен помнить удалённый VAO
  }
}

class ManagedPrograms extends Programs {
  constructor(gl) {
    super(gl);
    this.lastId = 0;               // id программ выдаём по счётчику: «byKey.size + 1» после release дал бы двойников
  }
  get(material) {
    const known = this.byMaterial.has(material);
    const before = this.byKey.size;
    const entry = super.get(material);
    if (!known) {
      if (this.byKey.size > before) entry.id = ++this.lastId;
      material.onDispose(() => this.release(material));
    }
    return entry;
  }
  release(material) {
    const entry = this.byMaterial.get(material);
    if (!entry) return;
    this.byMaterial.delete(material);
    if (--entry.usedTimes === 0) {   // последний материал программы — удаляем и её
      this.gl.deleteProgram(entry.program);
      this.byKey.delete(entry.key);
    }
  }
}
`;

/** Renderer урока 13: наследник BaseRenderer (рендерера из урока 12) с текстурами, двумя списками, setSize и dispose. */
export const MT_RENDERER_13 = `
class Renderer extends BaseRenderer {
  constructor(gl) {
    super(gl);
    this.geometries = new ManagedGeometries(gl, this.state);
    this.programs = new ManagedPrograms(gl);
    this.textures = new Textures(gl);
    this.canvas = gl.canvas;
    this.pixelRatio = 1;
    this.width = this.canvas.width;      // логический размер, в CSS-пикселях; буфер рисования = размер × pixelRatio
    this.height = this.canvas.height;
    this.info.textures = 0;
  }

  setPixelRatio(ratio) {
    this.pixelRatio = ratio;
    this.setSize(this.width, this.height, false);
  }
  setSize(width, height, updateStyle = true) {
    this.width = width;
    this.height = height;
    const canvas = this.canvas;
    canvas.width = Math.floor(width * this.pixelRatio);
    canvas.height = Math.floor(height * this.pixelRatio);
    if (updateStyle && canvas.style) {
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
    }
    this.gl.viewport(0, 0, canvas.width, canvas.height);   // сам viewport при смене размера буфера не меняется
  }
  getSize() {
    return { width: this.width, height: this.height };
  }

  // Два списка: непрозрачные — по программе, материалу и «ближние раньше»; прозрачные — только «дальние раньше»
  sortLists(list) {
    const opaque = list.filter((entry) => !entry.object.material.transparent);
    const transparent = list.filter((entry) => entry.object.material.transparent);
    if (this.sortObjects) {
      opaque.sort((a, b) => a.program.id - b.program.id || a.object.material.id - b.object.material.id || a.z - b.z);
      transparent.sort((a, b) => b.z - a.z);
    }
    return { opaque, transparent };
  }
  // Режим прозрачного прохода: смешивание «src · α + dst · (1 − α)», глубину не пишем (но проверяем).
  // Альфа экрана считается отдельно (ONE, ONE_MINUS_SRC_ALPHA): она остаётся 1 — страница не просвечивает сквозь холст (39/08)
  setTransparent(on) {
    const gl = this.gl;
    if (on) {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
    } else {
      gl.disable(gl.BLEND);
      gl.depthMask(true);
    }
  }

  renderList(list, scene, camera, holds) {
    const gl = this.gl;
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
        let unit = 0;                                    // в uniform sampler2D пишем НОМЕР слота, а не текстуру
        for (const [name, u] of Object.entries(material.uniforms)) {
          setUniform(gl, program, name, u.value instanceof Texture ? unit++ : u.value);
        }
        holds.set(program, material);
      }
      let unit = 0;                                      // слоты общие для всех программ: привязываем перед каждым объектом,
      for (const u of Object.values(material.uniforms)) {  // кэш внутри Textures пропустит уже привязанное
        if (u.value instanceof Texture) this.textures.bind(u.value, unit++);
      }
      setUniform(gl, program, 'modelMatrix', object.matrixWorld);
      if (this.state.vao !== geometry.vao) {
        gl.bindVertexArray(geometry.vao);
        this.state.vao = geometry.vao;
      }
      if (geometry.indexType !== null) gl.drawElements(gl.TRIANGLES, geometry.count, geometry.indexType, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, geometry.count);
      this.info.calls++;
    }
  }

  render(scene, camera) {
    const gl = this.gl;
    scene.updateMatrixWorld();
    if (!camera.parent) camera.updateMatrixWorld();
    camera.matrixWorldInverse = mat4.invert(camera.matrixWorld);

    const list = [];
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
    const { opaque, transparent } = this.sortLists(list);

    gl.clearColor(...this.clearColor);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.info.frame++;
    this.info.calls = 0;
    const holds = new Map();
    this.renderList(opaque, scene, camera, holds);
    if (transparent.length > 0) {
      this.setTransparent(true);
      this.renderList(transparent, scene, camera, holds);
      this.setTransparent(false);
    }
    this.info.programs = this.programs.byKey.size;
    this.info.geometries = this.geometries.map.size;
    this.info.textures = this.textures.map.size;
  }
}
`;

/** Ядро урока 12 с переименованным рендерером — чтобы Renderer урока 13 мог его наследовать. */
export const MT_BASE_12 = MINI_THREE.replace('class Renderer {', 'class BaseRenderer {');
if (MT_BASE_12 === MINI_THREE) throw new Error('minithree: замена Renderer → BaseRenderer не сработала');

/** Вся библиотека урока 13 (для песочниц и задач). Задачи подставляют вместо куска свой starter. */
export const MINI_THREE_13 = MT_BASE_12 + MT_TEXTURE + MT_SHAPES_13 + MT_TEXTURES + MT_MANAGED + MT_RENDERER_13;

// ───────────────────────── визуализация MiniThreeViz ─────────────────────────

export interface DemoOptions {
  /** renderer.sortObjects */
  sort: boolean;
  /** Кэш программ по тексту шейдеров; выключен — ключ = id материала (своя программа у каждого). */
  programCache: boolean;
  /** Кэш привязок (useProgram / bindVertexArray); выключен — привязываем перед каждым объектом. */
  stateCache: boolean;
  /** Имена невидимых узлов. */
  hidden: string[];
  /** Угол орбиты, радианы. */
  angle: number;
}

/** Строки кода, которыми визуализация меняет готовую библиотеку (показываются рядом). */
export const DEMO_PATCHES = {
  sort: 'renderer.sortObjects = false;',
  programCache: "renderer.programs.key = (m) => 'material ' + m.id;   // ключ — материал, а не шейдеры",
  stateCache:
    "for (const k of ['program', 'vao']) Object.defineProperty(renderer.state, k, { get: () => null, set() {} });   // «ничего не привязано»",
};

/** Сцена визуализации: солнце, орбита с планетой и луной, камень со своей геометрией. */
export const DEMO_SCENE = `
function buildDemo(gl, opts) {
  const scene = new Scene();
  scene.name = 'scene';
  const camera = new PerspectiveCamera(45, 1, 0.1, 50);
  camera.position = [0, 4.2, 6.2];
  camera.rotation = [-0.6, 0, 0];
  const box = boxGeometry(1);
  const sun = new Mesh(box, litMaterial([1, 0.8, 0.2]));
  sun.name = 'sun';
  const orbit = new Group();
  orbit.name = 'orbit';
  orbit.rotation = [0, opts.angle, 0];
  const planet = new Mesh(box, litMaterial([0.3, 0.55, 1]));
  planet.name = 'planet';
  planet.position = [2.3, 0, 0];
  planet.scale = [0.55, 0.55, 0.55];
  const moon = new Mesh(box, normalMaterial());
  moon.name = 'moon';
  moon.position = [1.5, 0, 0];
  moon.scale = [0.45, 0.45, 0.45];
  const rock = new Mesh(boxGeometry(0.6), litMaterial([0.9, 0.35, 0.3]));
  rock.name = 'rock';
  rock.position = [-2.3, 0, 0.8];
  const comet = new Mesh(box, normalMaterial());   // второй материал с теми же шейдерами, что у луны
  comet.name = 'comet';
  comet.position = [0.4, 0.2, 2.2];
  comet.scale = [0.35, 0.35, 0.35];
  scene.add(sun);
  scene.add(orbit);
  orbit.add(planet);
  planet.add(moon);
  scene.add(rock);
  scene.add(comet);
  const renderer = new Renderer(gl);
  if (!opts.sort) ${DEMO_PATCHES.sort}
  if (!opts.programCache) ${DEMO_PATCHES.programCache}
  if (!opts.stateCache) ${DEMO_PATCHES.stateCache}
  scene.traverse((o) => { if (opts.hidden.includes(o.name)) o.visible = false; });
  return { scene, camera, renderer };
}
`;

/** Узлы сцены визуализации (порядок обхода графа). */
export const DEMO_TREE: { name: string; depth: number; kind: string; note: string }[] = [
  { name: 'scene', depth: 0, kind: 'Scene', note: '' },
  { name: 'sun', depth: 1, kind: 'Mesh', note: 'box · lit жёлтый' },
  { name: 'orbit', depth: 1, kind: 'Group', note: 'только поворот' },
  { name: 'planet', depth: 2, kind: 'Mesh', note: 'box · lit синий' },
  { name: 'moon', depth: 3, kind: 'Mesh', note: 'box · normal' },
  { name: 'rock', depth: 1, kind: 'Mesh', note: 'своя геометрия · lit красный' },
  { name: 'comet', depth: 1, kind: 'Mesh', note: 'box · normal (второй материал)' },
];

/** Запись журнала: имя метода и аргументы (как GlCall из src/engine/webgl.ts). */
export interface LoggedCall {
  name: string;
  args: string;
  error?: string;
}

export interface CallGroup {
  /** 'list' — сбор списка (programs.get), 'frame' — начало кадра, иначе имя объекта. */
  id: string;
  title: string;
  calls: LoggedCall[];
}

export interface FrameStats {
  total: number;
  prepare: number;
  useProgram: number;
  bindVertexArray: number;
  uniform: number;
  draw: number;
}

const PREPARE = /^(create|compile|link|attach|bindAttribLocation|shaderSource|getShaderParameter|getProgramParameter|getActiveUniform|getUniformLocation|deleteShader|bufferData|bindBuffer|vertexAttribPointer|enableVertexAttribArray)/;

export function frameStats(calls: LoggedCall[]): FrameStats {
  const n = (re: RegExp) => calls.filter((c) => re.test(c.name)).length;
  return {
    total: calls.length,
    prepare: n(PREPARE),
    useProgram: n(/^useProgram$/),
    bindVertexArray: n(/^bindVertexArray$/),
    uniform: n(/^uniform/),
    draw: n(/^draw/),
  };
}

/**
 * Разбить вызовы одного render() на группы: до первого объекта — «сбор списка» (компиляция программ в programs.get)
 * и «начало кадра» (clearColor, clear); дальше — по объектам, по меткам onBeforeRender (индекс в calls).
 */
export function groupCalls(calls: LoggedCall[], marks: { at: number; name: string }[]): CallGroup[] {
  const groups: CallGroup[] = [];
  const firstMark = marks.length ? marks[0].at : calls.length;
  const head = calls.slice(0, firstMark);
  const clearAt = head.findIndex((c) => c.name === 'clearColor');
  const list = clearAt === -1 ? head : head.slice(0, clearAt);
  const frame = clearAt === -1 ? [] : head.slice(clearAt);
  if (list.length) groups.push({ id: 'list', title: 'Сбор списка: programs.get(material) компилирует новые программы', calls: list });
  groups.push({ id: 'frame', title: 'Начало кадра: очистка', calls: frame });
  marks.forEach((m, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].at : calls.length;
    groups.push({ id: m.name, title: m.name, calls: calls.slice(m.at, end) });
  });
  return groups;
}
