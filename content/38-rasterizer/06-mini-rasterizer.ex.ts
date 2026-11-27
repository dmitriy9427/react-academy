import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общий кусок для demo и песочниц: свой кадр { width, height, data } → настоящий холст.
const SHOW = `
function showFrame(frame, x = 0, y = 0) {
  ctx.putImageData(new ImageData(frame.data, frame.width, frame.height), x, y);
}
`;

// Обход покрытых пикселей с барицентрическими весами (38/03 и 38/04). Готовый код: ученик писал его раньше.
const RASTER = `
function edge(a, b, p) {
  return (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
}

// forEachPixel(a, b, c, width, height, fn) — fn(x, y, l) для каждого покрытого пикселя;
// a, b, c — [x, y] в пикселях (ось y вниз), l = [la, lb, lc] — веса в том же порядке, что вершины.
function forEachPixel(a, b, c, width, height, fn) {
  const area = edge(a, b, c);
  if (area === 0) return;
  const E = [[b, c], [c, a], [a, b]];
  const own = E.map(([u, v]) => {
    const [s, e] = area > 0 ? [u, v] : [v, u]; // правило ребра — для приведённого обхода
    return (e[1] === s[1] && e[0] > s[0]) || e[1] < s[1];
  });
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
  const x1 = Math.min(width - 1, Math.floor(Math.max(a[0], b[0], c[0])));
  const y1 = Math.min(height - 1, Math.floor(Math.max(a[1], b[1], c[1])));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const p = [x + 0.5, y + 0.5];
      const l = E.map(([u, v]) => edge(u, v, p) / area); // знак площади сокращается
      if (l.every((li, k) => li > 0 || (li === 0 && own[k]))) fn(x, y, l);
    }
}
`;

// Отсечение по ближней плоскости (38/05). Вершина — плоский массив [x, y, z, w, ...числа varyings].
const CLIP = `
function clipNear(polygon) {
  const dist = (v) => v[2] + v[3];
  const cut = (inside, outside) => {
    const t = dist(inside) / (dist(inside) - dist(outside));
    return inside.map((p, k) => p + (outside[k] - p) * t);
  };
  const out = [];
  for (let i = 0; i < polygon.length; i++) {
    const prev = polygon[(i + polygon.length - 1) % polygon.length];
    const cur = polygon[i];
    const prevIn = dist(prev) >= 0, curIn = dist(cur) >= 0;
    if (prevIn !== curIn) out.push(prevIn ? cut(prev, cur) : cut(cur, prev));
    if (curIn) out.push(cur.slice());
  }
  return out;
}
`;

// Сам растеризатор — решение главной задачи; им же рисуют демо второй задачи и песочницы.
const CORE = `
function createRasterizer(width, height) {
  const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  const depth = new Float32Array(width * height).fill(1);

  function clear(color = [0, 0, 0, 255]) {
    for (let i = 0; i < width * height; i++) frame.data.set(color, i * 4);
    depth.fill(1);
  }

  function draw(mesh, uniforms, vertexShader, fragmentShader, options = {}) {
    const cache = [];  // результат вершинного шейдера по номеру вершины
    let layout = null; // [{ name, size }] — varyings в порядке их записи в плоский массив

    // 1. Вершинная стадия: один запуск на вершину, сколько бы треугольников её ни использовало.
    function shade(index) {
      if (cache[index]) return cache[index];
      const attributes = {};
      for (const name in mesh.attributes) {
        const { size, data } = mesh.attributes[name];
        attributes[name] = Array.from(data.slice(index * size, (index + 1) * size));
      }
      const out = vertexShader(attributes, uniforms);
      if (!layout) {
        layout = Object.keys(out)
          .filter((name) => name !== 'gl_Position')
          .map((name) => ({ name, size: out[name].length }));
      }
      const flat = out.gl_Position.slice();
      for (const { name } of layout) flat.push(...out[name]);
      return (cache[index] = flat);
    }

    // 2. Деление на w, окно просмотра, глубина.
    function project(v) {
      const w = v[3];
      const snap = (s) => Math.round(s * 16) / 16;
      return {
        xy: [snap(((v[0] / w + 1) / 2) * width), snap(((1 - v[1] / w) / 2) * height)],
        z: (v[2] / w + 1) / 2,
        invW: 1 / w,
        v,
      };
    }

    // 3. Пиксели одного треугольника.
    function raster(a, b, c) {
      forEachPixel(a.xy, b.xy, c.xy, width, height, (x, y, l) => {
        const i = y * width + x;
        const z = Math.fround(l[0] * a.z + l[1] * b.z + l[2] * c.z);
        if (!(z < depth[i])) return; // тест глубины ДО фрагментного шейдера
        const qa = l[0] * a.invW, qb = l[1] * b.invW, qc = l[2] * c.invW;
        const sum = qa + qb + qc;
        const varyings = {};
        let k = 4; // первые четыре числа вершины — gl_Position
        for (const { name, size } of layout) {
          const value = new Array(size);
          for (let j = 0; j < size; j++, k++) value[j] = (qa * a.v[k] + qb * b.v[k] + qc * c.v[k]) / sum;
          varyings[name] = value;
        }
        const color = fragmentShader(varyings, uniforms);
        if (!color) return; // discard: ни цвета, ни глубины
        depth[i] = z;
        for (let j = 0; j < 4; j++) frame.data[i * 4 + j] = color[j] * 255;
      });
    }

    let drawn = 0;
    const idx = mesh.indices;
    for (let t = 0; t + 2 < idx.length; t += 3) {
      const poly = clipNear([shade(idx[t]), shade(idx[t + 1]), shade(idx[t + 2])]);
      if (poly.length < 3) continue;
      const points = poly.map(project);
      for (let k = 1; k + 1 < points.length; k++) {
        const a = points[0], b = points[k], c = points[k + 1];
        // ось y вниз: обход «против часовой» (лицевая грань) даёт отрицательную площадь
        if (options.cull && edge(a.xy, b.xy, c.xy) >= 0) continue;
        raster(a, b, c);
        drawn++;
      }
    }
    return drawn;
  }

  return { frame, depth, clear, draw };
}
`;

// Матрицы по столбцам (как в 39/07), куб, текстура и пара шейдеров.
const SCENE = `
const mat4 = {
  multiply(a, b) {
    const r = new Array(16).fill(0);
    for (let c = 0; c < 4; c++)
      for (let row = 0; row < 4; row++)
        for (let k = 0; k < 4; k++) r[c * 4 + row] += a[k * 4 + row] * b[c * 4 + k];
    return r;
  },
  transform(m, v) {
    return [0, 1, 2, 3].map((row) => m[row] * v[0] + m[4 + row] * v[1] + m[8 + row] * v[2] + m[12 + row] * v[3]);
  },
  perspective(fovY, aspect, near, far) {
    const f = 1 / Math.tan(fovY / 2);
    return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
  },
  translation: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
  rotationX: (a) => [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1],
  rotationY: (a) => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1],
};

// Куб со стороной 2: 6 граней по 4 вершины — у каждой грани свои нормали и uv.
function cubeMesh() {
  const faces = [ // [нормаль, «вправо» по грани, «вверх» по грани]
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  ];
  const position = [], normal = [], uv = [], indices = [];
  faces.forEach(([n, r, t], f) => {
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      position.push(...n.map((v, k) => v + r[k] * i + t[k] * j));
      normal.push(...n);
      uv.push((i + 1) / 2, (1 - j) / 2); // v = 0 — верх картинки
    }
    const o = f * 4;
    indices.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  return {
    attributes: {
      position: { size: 3, data: new Float32Array(position) },
      normal: { size: 3, data: new Float32Array(normal) },
      uv: { size: 2, data: new Float32Array(uv) },
    },
    indices: new Uint16Array(indices),
  };
}

// Текстура 8 × 8: шахматка с тёплой рамкой.
function checkerTexture() {
  const size = 8, data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const border = x === 0 || y === 0 || x === size - 1 || y === size - 1;
      const c = border ? [250, 190, 70, 255] : (x + y) % 2 ? [90, 130, 230, 255] : [225, 232, 250, 255];
      data.set(c, (y * size + x) * 4);
    }
  return { width: size, height: size, data };
}

// Ближайший тексель (38/08), цвет 0…1.
function sample(texture, uv) {
  const x = Math.min(texture.width - 1, Math.max(0, Math.floor(uv[0] * texture.width)));
  const y = Math.min(texture.height - 1, Math.max(0, Math.floor(uv[1] * texture.height)));
  const i = (y * texture.width + x) * 4;
  return [texture.data[i] / 255, texture.data[i + 1] / 255, texture.data[i + 2] / 255];
}

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const normalize = (a) => {
  const len = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
};

function litVertex(a, u) {
  return {
    gl_Position: mat4.transform(u.mvp, [a.position[0], a.position[1], a.position[2], 1]),
    vNormal: mat4.transform(u.model, [a.normal[0], a.normal[1], a.normal[2], 0]).slice(0, 3),
    vUv: a.uv || [0, 0],
  };
}

function litFragment(v, u) {
  const diffuse = Math.max(dot(normalize(v.vNormal), u.lightDir), 0); // Ламберт (37/01)
  const light = 0.25 + 0.75 * diffuse;
  const c = u.texture ? sample(u.texture, v.vUv) : u.color;
  return [c[0] * light, c[1] * light, c[2] * light, 1];
}

function cubeUniforms(width, height, angle, distance = 5) {
  const model = mat4.multiply(mat4.rotationX(0.5), mat4.rotationY(angle));
  const view = mat4.translation(0, 0, -distance);
  const projection = mat4.perspective(Math.PI / 4, width / height, 0.1, 20);
  return {
    mvp: mat4.multiply(projection, mat4.multiply(view, model)),
    model,
    lightDir: normalize([0.4, 0.6, 0.7]), // направление НА свет
    texture: checkerTexture(),
  };
}
`;

const LIB = RASTER + CLIP + CORE + SCENE;

// Быстрый вариант того же растеризатора: для песочницы замеров.
const FAST = `
function createFastRasterizer(width, height) {
  const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  const depth = new Float32Array(width * height).fill(1);
  const pixels32 = new Uint32Array(frame.data.buffer); // один пиксель — одно 32-битное число

  function clear(color = [0, 0, 0, 255]) {
    frame.data.set(color, 0);
    pixels32.fill(pixels32[0]);
    depth.fill(1);
  }

  function draw(mesh, uniforms, vertexShader, fragmentShader, options = {}) {
    const cache = [];
    let names = null, sizes = null, varyings = null, views = null;
    function shade(index) {
      if (cache[index]) return cache[index];
      const attributes = {};
      for (const name in mesh.attributes) {
        const { size, data } = mesh.attributes[name];
        attributes[name] = data.subarray(index * size, (index + 1) * size); // вид без копии
      }
      const out = vertexShader(attributes, uniforms);
      if (!names) {
        names = Object.keys(out).filter((name) => name !== 'gl_Position');
        sizes = names.map((name) => out[name].length);
        // один объект и один буфер на весь вызов: на пиксель ничего не создаётся
        const store = new Float64Array(sizes.reduce((s, n) => s + n, 0));
        varyings = {};
        let at = 0;
        names.forEach((name, n) => (varyings[name] = store.subarray(at, (at += sizes[n]))));
        views = store;
      }
      const flat = out.gl_Position.slice();
      for (const name of names) flat.push(...out[name]);
      return (cache[index] = Float64Array.from(flat));
    }

    const snap = (s) => Math.round(s * 16) / 16;
    function triangle(va, vb, vc) {
      const ax = snap(((va[0] / va[3] + 1) / 2) * width), ay = snap(((1 - va[1] / va[3]) / 2) * height);
      let bx = snap(((vb[0] / vb[3] + 1) / 2) * width), by = snap(((1 - vb[1] / vb[3]) / 2) * height);
      let cx = snap(((vc[0] / vc[3] + 1) / 2) * width), cy = snap(((1 - vc[1] / vc[3]) / 2) * height);
      let area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (options.cull && area >= 0) return 0;
      if (area === 0) return 1;
      if (area < 0) { // приводим обход: меняем местами B и C
        [vb, vc] = [vc, vb];
        [bx, cx] = [cx, bx];
        [by, cy] = [cy, by];
        area = -area;
      }
      const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx)));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(height - 1, Math.floor(Math.max(ay, by, cy)));
      // шаги функций рёбер (38/03): 0 — ребро BC, 1 — CA, 2 — AB
      const dx0 = by - cy, dx1 = cy - ay, dx2 = ay - by;
      const dy0 = cx - bx, dy1 = ax - cx, dy2 = bx - ax;
      const own0 = (cy === by && cx > bx) || cy < by;
      const own1 = (ay === cy && ax > cx) || ay < cy;
      const own2 = (by === ay && bx > ax) || by < ay;
      const px = x0 + 0.5, py = y0 + 0.5;
      let r0 = (cx - bx) * (py - by) - (cy - by) * (px - bx);
      let r1 = (ax - cx) * (py - cy) - (ay - cy) * (px - cx);
      let r2 = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
      const za = (va[2] / va[3] + 1) / 2, zb = (vb[2] / vb[3] + 1) / 2, zc = (vc[2] / vc[3] + 1) / 2;
      const ia = 1 / va[3], ib = 1 / vb[3], ic = 1 / vc[3];
      const count = views.length;
      for (let y = y0; y <= y1; y++) {
        let w0 = r0, w1 = r1, w2 = r2;
        let i = y * width + x0;
        for (let x = x0; x <= x1; x++, i++, w0 += dx0, w1 += dx1, w2 += dx2) {
          if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          if ((w0 === 0 && !own0) || (w1 === 0 && !own1) || (w2 === 0 && !own2)) continue;
          const l0 = w0 / area, l1 = w1 / area, l2 = w2 / area;
          const z = Math.fround(l0 * za + l1 * zb + l2 * zc);
          if (!(z < depth[i])) continue;
          const qa = l0 * ia, qb = l1 * ib, qc = l2 * ic, inv = 1 / (qa + qb + qc);
          for (let k = 0; k < count; k++) views[k] = (qa * va[k + 4] + qb * vb[k + 4] + qc * vc[k + 4]) * inv;
          const color = fragmentShader(varyings, uniforms);
          if (!color) continue;
          depth[i] = z;
          const o = i * 4;
          frame.data[o] = color[0] * 255;
          frame.data[o + 1] = color[1] * 255;
          frame.data[o + 2] = color[2] * 255;
          frame.data[o + 3] = color[3] * 255;
        }
        r0 += dy0; r1 += dy1; r2 += dy2;
      }
      return 1;
    }

    let drawn = 0;
    const idx = mesh.indices;
    for (let t = 0; t + 2 < idx.length; t += 3) {
      const poly = clipNearTyped([shade(idx[t]), shade(idx[t + 1]), shade(idx[t + 2])]);
      for (let k = 1; k + 1 < poly.length; k++) drawn += triangle(poly[0], poly[k], poly[k + 1]);
    }
    return drawn;
  }

  return { frame, depth, clear, draw };
}

// clipNear для Float64Array: если треугольник целиком перед камерой (почти всегда) — без копий.
function clipNearTyped(tri) {
  if (tri.every((v) => v[2] + v[3] >= 0)) return tri;
  return clipNear(tri);
}
`;

// ---------- Песочницы ----------

export const cubeDemo = playground({
  id: 'rs-mini-cube-demo',
  title: 'Вращающийся куб без WebGL',
  env: 'game',
  size: [160, 90],
  pixelated: true,
  code: LIB + SHOW + `
// ─── сцена ─── (всё выше — растеризатор из уроков 01–05; меняй то, что ниже)
const CULL = true;      // false — рисовать и задние грани: картинка та же, работы больше
const TEXTURE = true;   // false — одноцветный куб
const r = createRasterizer(width, height);
const cube = cubeMesh();
let angle = 0.6, shown = 0, calls = 0;

function frame(now) {
  angle = mouse.down ? (mouse.x / width) * Math.PI * 2 : angle + 0.012;
  const uniforms = cubeUniforms(width, height, angle);
  if (!TEXTURE) { uniforms.texture = null; uniforms.color = [0.95, 0.55, 0.35]; }
  calls = 0;
  r.clear([16, 19, 26, 255]);
  const drawn = r.draw(cube, uniforms, litVertex, (v, u) => (calls++, litFragment(v, u)), { cull: CULL });
  showFrame(r.frame);
  if (now - shown > 2000) {
    shown = now;
    console.log('треугольников: ' + drawn + ' из 12, запусков фрагментного шейдера: ' + calls + ' из ' + width * height + ' пикселей');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const speedDemo = playground({
  id: 'rs-mini-speed-demo',
  title: 'Замер: простой и быстрый растеризатор на двух размерах кадра',
  env: 'game',
  size: [320, 180],
  pixelated: true,
  code: LIB + FAST + SHOW + `
// ─── замер ─── Один и тот же куб, одни и те же шейдеры. Date.now() — настоящее время:
// requestAnimationFrame и performance.now() в этой песочнице идут по виртуальным часам.
const cube = cubeMesh();
const flatColor = () => [1, 0.6, 0.3, 1]; // самый дешёвый фрагментный шейдер

function measure(create, W, H, fragment) {
  const r = create(W, H);
  const uniforms = cubeUniforms(W, H, 0.6, 4);
  const start = Date.now();
  let frames = 0;
  while (Date.now() - start < 150) {
    r.clear([16, 19, 26, 255]);
    r.draw(cube, uniforms, litVertex, fragment, { cull: true });
    frames++;
  }
  return { ms: (Date.now() - start) / frames, frame: r.frame };
}

for (const [W, H] of [[64, 36], [320, 180]]) {
  for (const [label, fragment] of [['цвет-константа', flatColor], ['свет и текстура', litFragment]]) {
    const slow = measure(createRasterizer, W, H, fragment);
    const fast = measure(createFastRasterizer, W, H, fragment);
    let differ = 0;
    for (let i = 0; i < slow.frame.data.length; i++) if (Math.abs(slow.frame.data[i] - fast.frame.data[i]) > 1) differ++;
    console.log(W + ' × ' + H + ', ' + label + ': простой ' + slow.ms.toFixed(2) + ' мс, быстрый ' + fast.ms.toFixed(2) +
      ' мс, расхождений в кадре: ' + differ);
    if (W === 320 && fragment === litFragment) showFrame(fast.frame);
  }
}
`,
});

// ---------- Задачи ----------

const MESH_NOTE = `
//   mesh = { attributes: { имя: { size, data } }, indices } — как BufferGeometry в three:
//          data — плоский массив (обычный или типизированный), size чисел на вершину;
//          indices — по три номера вершин на треугольник.
`;

// Эталонный конвейер тестов — написан отдельно от решения.
const REF = `
const blank = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const px = (f, x, y) => Array.from(f.data.slice((y * f.width + x) * 4, (y * f.width + x) * 4 + 4));
const SAME = { count: 0, first: null };
// сравнение кадров с допуском 1 на канал (округление зависит от порядка вычислений)
function almost(a, b) {
  let count = 0, first = null;
  for (let p = 0; p < a.width * a.height; p++) {
    let bad = false;
    for (let k = 0; k < 4; k++) if (Math.abs(a.data[p * 4 + k] - b.data[p * 4 + k]) > 1) bad = true;
    if (bad) { if (!count) first = [p % a.width, Math.floor(p / a.width)]; count++; }
  }
  return { count, first };
}
function refDraw(target, mesh, uniforms, vs, fs, cull = false) {
  const { frame, depth } = target;
  const W = frame.width, H = frame.height;
  const vertex = (i) => {
    const attrs = {};
    for (const [name, a] of Object.entries(mesh.attributes)) attrs[name] = Array.from(a.data).slice(i * a.size, (i + 1) * a.size);
    const { gl_Position, ...rest } = vs(attrs, uniforms);
    return { p: gl_Position, rest };
  };
  const mix = (a, b, t) => {
    const rest = {};
    for (const name in a.rest) rest[name] = a.rest[name].map((v, k) => v + (b.rest[name][k] - v) * t);
    return { p: a.p.map((v, k) => v + (b.p[k] - v) * t), rest };
  };
  for (let n = 0; n < mesh.indices.length; n += 3) {
    const tri = [0, 1, 2].map((k) => vertex(mesh.indices[n + k]));
    const poly = [];
    tri.forEach((cur, i) => {
      const prev = tri[(i + 2) % 3];
      const dp = prev.p[2] + prev.p[3], dc = cur.p[2] + cur.p[3];
      if (dp >= 0 && dc < 0) poly.push(mix(prev, cur, dp / (dp - dc)));
      if (dp < 0 && dc >= 0) poly.push(mix(cur, prev, dc / (dc - dp)));
      if (dc >= 0) poly.push(cur);
    });
    const sc = poly.map((v) => ({
      x: Math.round(((v.p[0] / v.p[3] + 1) / 2) * W * 16) / 16,
      y: Math.round(((1 - v.p[1] / v.p[3]) / 2) * H * 16) / 16,
      z: (v.p[2] / v.p[3] + 1) / 2,
      v,
    }));
    for (let k = 1; k + 1 < sc.length; k++) {
      const t = [sc[0], sc[k], sc[k + 1]];
      const e = (u, v, x, y) => (v.x - u.x) * (y - u.y) - (v.y - u.y) * (x - u.x);
      const area = e(t[0], t[1], t[2].x, t[2].y);
      if (area === 0 || (cull && area > 0)) continue;
      const sides = [[t[1], t[2]], [t[2], t[0]], [t[0], t[1]]];
      for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
          const l = sides.map(([u, v]) => e(u, v, x + 0.5, y + 0.5) / area);
          const inside = l.every((li, j) => {
            if (li !== 0) return li > 0;
            const [s, end] = area > 0 ? sides[j] : [sides[j][1], sides[j][0]];
            return (end.y === s.y && end.x > s.x) || end.y < s.y;
          });
          if (!inside) continue;
          const i = y * W + x;
          const z = Math.fround(l[0] * t[0].z + l[1] * t[1].z + l[2] * t[2].z);
          if (!(z < depth[i])) continue;
          const q = l.map((li, j) => li / t[j].v.p[3]);
          const sum = q[0] + q[1] + q[2];
          const varyings = {};
          for (const name in t[0].v.rest)
            varyings[name] = t[0].v.rest[name].map((_, m) => (q[0] * t[0].v.rest[name][m] + q[1] * t[1].v.rest[name][m] + q[2] * t[2].v.rest[name][m]) / sum);
          const color = fs(varyings, uniforms);
          if (!color) continue;
          depth[i] = z;
          for (let m = 0; m < 4; m++) frame.data[i * 4 + m] = color[m] * 255;
        }
    }
  }
}
function refTarget(w, h, color = [0, 0, 0, 255]) {
  const frame = blank(w, h);
  for (let i = 0; i < w * h; i++) frame.data.set(color, i * 4);
  return { frame, depth: new Float32Array(w * h).fill(1) };
}

// ─── сцены тестов ───
const W = 8, H = 6;
// вершина в пикселе (x, y) на расстоянии w, глубина z01 (0…1)
const at = (x, y, z01 = 0.5, w = 1) => [((x / W) * 2 - 1) * w, (1 - (y / H) * 2) * w, (z01 * 2 - 1) * w, w];
const flatMesh = (list, indices) => ({
  attributes: {
    clip: { size: 4, data: list.flatMap((v) => v.p) },
    tint: { size: 3, data: new Float32Array(list.flatMap((v) => v.c || [0, 0, 0])) },
  },
  indices,
});
const passVertex = (a) => ({ gl_Position: a.clip, vTint: a.tint });
const tintFragment = (v) => [v.vTint[0], v.vTint[1], v.vTint[2], 1];
const RED = [1, 0, 0], GREEN = [0, 1, 0];
const tri = (pts, c, z = 0.5) => flatMesh(pts.map(([x, y]) => ({ p: at(x, y, z), c })), [0, 1, 2]);
`;

export const rasterizerTask = exercise({
  id: 'rs-create-rasterizer',
  title: '🔧 createRasterizer: весь конвейер в одной функции',
  level: 'S',
  env: 'game',
  size: [160, 90],
  pixelated: true,
  starter: RASTER + CLIP + `
// edge, forEachPixel и clipNear выше — готовые (уроки 03–05). Напиши createRasterizer.
//
// createRasterizer(width, height) → { frame, depth, clear, draw }
//   frame — { width, height, data: Uint8ClampedArray } (RGBA), в начале всё по нулям;
//   depth — Float32Array на width · height, в начале заполнен единицами;
//   clear(color = [0, 0, 0, 255]) — залить кадр цветом (байты) и заполнить depth единицами;
//   draw(mesh, uniforms, vertexShader, fragmentShader, options = {}) → сколько треугольников растеризовано.
` + MESH_NOTE + `
//
// Шейдеры — как в GLSL, но функциями:
//   vertexShader(attributes, uniforms) → { gl_Position: [x, y, z, w], имяVarying: [числа], … }
//        attributes — { имя: массив из size чисел } для одной вершины;
//        запускается ОДИН раз на каждую вершину, встреченную в indices (в пределах вызова draw);
//   fragmentShader(varyings, uniforms) → [r, g, b, a] в долях 0…1, или null — «выбросить пиксель» (discard).
//
// Конвейер на каждый треугольник:
//   1. три вершины → плоские массивы [x, y, z, w, ...все числа varyings по порядку];
//   2. clipNear → 0, 3 или 4 вершины → веер треугольников (0, k, k + 1);
//   3. экран: x = (x/w + 1)/2 · width, y = (1 − y/w)/2 · height — оба прилепить к сетке 1/16 пикселя;
//      глубина z = (z/w + 1)/2;
//   4. options.cull === true → пропустить треугольник, если edge(a, b, c) >= 0 (задняя грань или нулевая площадь);
//   5. по пикселям forEachPixel: глубина = Math.fround(Σ l·z) — экранными весами; тест «меньше» ДО шейдера;
//   6. varyings — с поправкой на перспективу: Σ l·a/w, делённое на Σ l/w;
//   7. шейдер вернул null — ничего не писать; иначе записать глубину и цвет: data[…] = color[k] * 255
//      (Uint8ClampedArray сам зажмёт и округлит).
//   Результат draw — число треугольников после отсечения и отбраковки.
//
// draw НЕ очищает кадр и глубину: несколько вызовов рисуют одну сцену.
function createRasterizer(width, height) {
  const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  const depth = new Float32Array(width * height).fill(1);

  function clear(color = [0, 0, 0, 255]) {}

  function draw(mesh, uniforms, vertexShader, fragmentShader, options = {}) {
    return 0;
  }

  return { frame, depth, clear, draw };
}
`,
  solution: RASTER + CLIP + CORE,
  demo: `
{` + SCENE + SHOW + `
  // Куб, снятый один раз: свет по Ламберту и текстура 8 × 8.
  const r = createRasterizer(width, height);
  r.clear([16, 19, 26, 255]);
  r.draw(cubeMesh(), cubeUniforms(width, height, 0.6, 4.5), litVertex, litFragment, { cull: true });
  showFrame(r.frame);
}
`,
  tests: `
{` + SCENE + REF + `
it('новый растеризатор: пустой кадр, глубина из единиц; clear заливает цветом и сбрасывает глубину', () => {
  const r = createRasterizer(4, 3);
  expect([r.frame.width, r.frame.height, r.frame.data.length, r.depth.length]).toEqual([4, 3, 48, 12]);
  expect(diffImage(r.frame, blank(4, 3))).toEqual(SAME);
  expect(Array.from(r.depth)).toEqual(Array(12).fill(1));
  r.depth[5] = 0.1;
  r.clear([10, 20, 30, 255]);
  expect([px(r.frame, 3, 2), r.depth[5]]).toEqual([[10, 20, 30, 255], 1]);
  r.clear();
  expect(px(r.frame, 0, 0)).toEqual([0, 0, 0, 255]);
});
it('один треугольник: те же пиксели, что у эталона, ответ 1', () => {
  const r = createRasterizer(W, H);
  const mesh = tri([[1, 1], [7, 1], [1, 5]], RED);
  expect(r.draw(mesh, {}, passVertex, tintFragment)).toBe(1);
  const t = refTarget(W, H, [0, 0, 0, 0]);
  refDraw(t, mesh, {}, passVertex, tintFragment);
  expect(diffImage(r.frame, t.frame)).toEqual(SAME);
});
it('вершинный шейдер — один раз на вершину; uniforms получают оба шейдера', () => {
  const mesh = flatMesh([[1, 1], [7, 1], [7, 5], [1, 5]].map(([x, y]) => ({ p: at(x, y) })), [0, 1, 2, 0, 2, 3]);
  const uniforms = { green: 1 };
  const seen = [];
  let fragments = 0;
  const r = createRasterizer(W, H);
  r.draw(mesh, uniforms, (a, u) => { seen.push([a.clip.length, a.tint.length, u.green]); return passVertex(a); },
    (v, u) => { fragments++; return [0, u.green, 0, 1]; });
  expect(seen).toEqual(Array(4).fill([4, 3, 1]));
  expect(fragments).toBe(24);
  expect(px(r.frame, 3, 2)).toEqual([0, 255, 0, 255]);
});
it('varyings — с поправкой на перспективу (числа урока 04: u, v = 0,1; 0,45)', () => {
  const mesh = {
    attributes: { clip: { size: 4, data: [...at(1, 1, 0.5, 1), ...at(7, 1, 0.5, 3), ...at(1, 5, 0.5, 1)] }, uv: { size: 2, data: [0, 0, 1, 0, 0, 1] } },
    indices: [0, 1, 2],
  };
  const r = createRasterizer(W, H);
  r.draw(mesh, {}, (a) => ({ gl_Position: a.clip, vUv: a.uv }), (v) => [v.vUv[0], v.vUv[1], 0, 1]);
  const [red, green] = px(r.frame, 2, 2);
  expect(Math.abs(red - 26) <= 1 && Math.abs(green - 115) <= 1).toBe(true);
});
it('несколько varyings разной длины не перемешиваются', () => {
  const r = createRasterizer(W, H);
  const got = [];
  r.draw(tri([[1, 1], [7, 1], [1, 5]], RED), {},
    (a) => ({ gl_Position: a.clip, one: [7], three: a.tint, two: [3, 4] }),
    (v) => { got.push(v); return [0, 0, 0, 1]; });
  expect(got.length > 0).toBe(true);
  const round = (list) => Array.from(list, (n) => Math.round(n * 1e6) / 1e6);
  expect([round(got[0].one), round(got[0].three), round(got[0].two)]).toEqual([[7], [1, 0, 0], [3, 4]]);
});
it('тест глубины: пересекающиеся треугольники дают один кадр в любом порядке', () => {
  const a = flatMesh([{ p: at(0, 0, 0.1), c: RED }, { p: at(8, 3, 0.9), c: RED }, { p: at(0, 6, 0.1), c: RED }], [0, 1, 2]);
  const b = flatMesh([{ p: at(8, 0, 0.2), c: GREEN }, { p: at(8, 6, 0.2), c: GREEN }, { p: at(0, 3, 0.8), c: GREEN }], [0, 1, 2]);
  const t = refTarget(W, H);
  refDraw(t, a, {}, passVertex, tintFragment);
  refDraw(t, b, {}, passVertex, tintFragment);
  for (const order of [[a, b], [b, a]]) {
    const r = createRasterizer(W, H);
    r.clear();
    for (const mesh of order) r.draw(mesh, {}, passVertex, tintFragment);
    expect(diffImage(r.frame, t.frame)).toEqual(SAME);
  }
});
it('глубина пикселя — смесь экранными весами, без поправки на w', () => {
  const mesh = flatMesh([{ p: at(1, 1, 0.2, 1) }, { p: at(7, 1, 0.8, 3) }, { p: at(1, 5, 0.2, 1) }], [0, 1, 2]);
  const r = createRasterizer(W, H);
  r.draw(mesh, {}, passVertex, tintFragment);
  // в пикселе (2, 2) вес вершины B равен 0,25: 0,2 + 0,25 · 0,6
  expect(Math.abs(r.depth[2 * W + 2] - 0.35) < 1e-6).toBe(true);
});
it('дальний треугольник после ближнего: фрагментный шейдер не запускается', () => {
  const r = createRasterizer(W, H);
  r.draw(tri([[1, 1], [7, 1], [1, 5]], RED, 0.3), {}, passVertex, tintFragment);
  let calls = 0;
  r.draw(tri([[1, 1], [7, 1], [1, 5]], GREEN, 0.7), {}, passVertex, (v) => { calls++; return tintFragment(v); });
  expect(calls).toBe(0);
  r.draw(tri([[1, 1], [7, 1], [1, 5]], GREEN, 0.3), {}, passVertex, tintFragment);
  expect(px(r.frame, 2, 2)).toEqual([255, 0, 0, 255]); // «меньше», а не «меньше или равно»
});
it('null из фрагментного шейдера: ни цвета, ни глубины', () => {
  const r = createRasterizer(W, H);
  r.clear();
  r.draw(tri([[1, 1], [7, 1], [1, 5]], RED, 0.3), {}, passVertex, () => null);
  expect([px(r.frame, 2, 2), r.depth[2 * W + 2]]).toEqual([[0, 0, 0, 255], 1]);
  r.draw(tri([[1, 1], [7, 1], [1, 5]], GREEN, 0.7), {}, passVertex, tintFragment);
  expect(px(r.frame, 2, 2)).toEqual([0, 255, 0, 255]);
});
it('вершина за камерой: два треугольника, цвета обрезаны вместе с координатами', () => {
  const clip = (x, y, d) => [x, y, 2 * d - 3, d]; // ближняя плоскость 1, дальняя 3
  const mesh = flatMesh([
    { p: clip(-1, -1, 2), c: RED }, { p: clip(1, -1, 2), c: GREEN }, { p: clip(0, 1, -1), c: [0, 0, 1] },
  ], [0, 1, 2]);
  const r = createRasterizer(24, 24);
  expect(r.draw(mesh, {}, passVertex, tintFragment)).toBe(2);
  const t = refTarget(24, 24, [0, 0, 0, 0]);
  refDraw(t, mesh, {}, passVertex, tintFragment);
  expect(almost(r.frame, t.frame)).toEqual(SAME);
  const behind = flatMesh([{ p: clip(0, 0, -1) }, { p: clip(1, 0, -2) }, { p: clip(0, 1, -1) }], [0, 1, 2]);
  expect(createRasterizer(24, 24).draw(behind, {}, passVertex, tintFragment)).toBe(0);
});
it('cull: задняя грань отбрасывается только по просьбе', () => {
  const front = tri([[1, 1], [1, 5], [7, 1]], RED); // на экране против часовой
  const back = tri([[1, 1], [7, 1], [1, 5]], RED);  // по часовой
  const r = createRasterizer(W, H);
  expect([r.draw(back, {}, passVertex, tintFragment, { cull: true }), px(r.frame, 2, 2)]).toEqual([0, [0, 0, 0, 0]]);
  expect([r.draw(front, {}, passVertex, tintFragment, { cull: true }), px(r.frame, 2, 2)]).toEqual([1, [255, 0, 0, 255]]);
  expect(createRasterizer(W, H).draw(back, {}, passVertex, tintFragment)).toBe(1);
});
it('вершины прилипают к сетке 1/16 пикселя', () => {
  let s = 5;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 150; n++) {
    const mesh = tri([0, 1, 2].map(() => [rnd() * W, rnd() * H]), RED);
    const r = createRasterizer(W, H);
    r.draw(mesh, {}, passVertex, tintFragment);
    const t = refTarget(W, H, [0, 0, 0, 0]);
    refDraw(t, mesh, {}, passVertex, tintFragment);
    expect(diffImage(r.frame, t.frame)).toEqual(SAME);
  }
});
for (const angle of [0.6, 2.4, 4.1]) {
  it('кадр куба со светом и текстурой совпадает с эталоном (угол ' + angle + ')', () => {
    const uniforms = cubeUniforms(64, 36, angle, 4);
    const r = createRasterizer(64, 36);
    r.clear([16, 19, 26, 255]);
    r.draw(cubeMesh(), uniforms, litVertex, litFragment, { cull: true });
    const t = refTarget(64, 36, [16, 19, 26, 255]);
    refDraw(t, cubeMesh(), uniforms, litVertex, litFragment, true);
    expect(almost(r.frame, t.frame)).toEqual(SAME);
  });
}
}
`,
  walkthrough: {
    steps: [
      { title: 'Состояние', text: 'Растеризатор — это два буфера и функции над ними. `clear` — единственное место, где они сбрасываются: `draw` только дорисовывает.', code: `function clear(color = [0, 0, 0, 255]) {\n  for (let i = 0; i < width * height; i++) frame.data.set(color, i * 4);\n  depth.fill(1);\n}` },
      { title: 'Вершины с кэшем', text: 'Вершинный шейдер вызывается через функцию с кэшем по номеру вершины. Объект `attributes` собирается из плоских массивов: `size` чисел, начиная с `index * size`.', code: `if (cache[index]) return cache[index];\nfor (const name in mesh.attributes) {\n  const { size, data } = mesh.attributes[name];\n  attributes[name] = Array.from(data.slice(index * size, (index + 1) * size));\n}` },
      { title: 'Всё в один плоский массив', text: 'Отсечению безразлично, что означают числа: оно режет все подряд одной долей `t`. Поэтому `gl_Position` и varyings складываются в один массив, а порядок и длины имён запоминаются один раз.', code: `layout = Object.keys(out)\n  .filter((name) => name !== 'gl_Position')\n  .map((name) => ({ name, size: out[name].length }));\nconst flat = out.gl_Position.slice();\nfor (const { name } of layout) flat.push(...out[name]);` },
      { title: 'Отсечь, разделить, веер', text: 'Порядок из урока 05: сначала `clipNear` в clip space, только потом деление на `w`. Из четырёх вершин получаются два треугольника с общей первой.', code: `const poly = clipNear([shade(idx[t]), shade(idx[t + 1]), shade(idx[t + 2])]);\nif (poly.length < 3) continue;\nconst points = poly.map(project);\nfor (let k = 1; k + 1 < points.length; k++) { … }` },
      { title: 'Отбраковка', text: 'Знак площади считается по **экранным** точкам. Ось y перевёрнута, поэтому лицевая грань (против часовой на экране) имеет отрицательную площадь.', code: `if (options.cull && edge(a.xy, b.xy, c.xy) >= 0) continue;` },
      { title: 'Глубина раньше шейдера', text: 'Тест глубины дешёвый, шейдер дорогой — поэтому сначала тест. Глубину смешиваем экранными весами: `z/w` на экране и так линейна.', code: `const z = Math.fround(l[0] * a.z + l[1] * b.z + l[2] * c.z);\nif (!(z < depth[i])) return;` },
      { title: 'Varyings с поправкой', text: 'Веса делятся на `w` своих вершин, их сумма — знаменатель (урок 04). Числа читаются из плоского массива начиная с четвёртого.', code: `const qa = l[0] * a.invW, qb = l[1] * b.invW, qc = l[2] * c.invW;\nconst sum = qa + qb + qc;\nvalue[j] = (qa * a.v[k] + qb * b.v[k] + qc * c.v[k]) / sum;` },
      { title: 'Запись — в самом конце', text: 'Глубину пишем **после** шейдера: выброшенный пиксель не должен ничего заслонять.', code: `const color = fragmentShader(varyings, uniforms);\nif (!color) return;\ndepth[i] = z;\nfor (let j = 0; j < 4; j++) frame.data[i * 4 + j] = color[j] * 255;` },
    ],
    mistakes: [
      'Вызывать вершинный шейдер на каждый индекс: картинка верна, но у куба 36 запусков вместо 24, а у плотной сетки — почти в шесть раз больше нужного.',
      'Хранить кэш вершин в растеризаторе, а не в `draw`: следующий вызов с другими `uniforms` получит старые позиции.',
      'Записать глубину до фрагментного шейдера: выброшенный пиксель оставляет «невидимую стену», за которой ничего не рисуется.',
      'Смешать varyings экранными весами: на повёрнутой грани текстура ломается по диагонали.',
      'Смешать и глубину с поправкой на `w`: порядок ближних и дальних часто не меняется, но на пересечениях граница проходит не там.',
      'Очищать буферы внутри `draw`: виден только последний вызов.',
    ],
  },
  hints: [
    'Начни с `clear`, затем один треугольник без отсечения и без varyings — и добавляй стадии по одной, глядя, какие тесты зеленеют.',
    'Удобная форма вершины после шейдера: `[x, y, z, w, ...varyings]` — её без изменений принимает `clipNear`.',
    'Чтобы восстановить имена после смешивания, запомни при первом запуске шейдера список имён и длину каждого.',
  ],
});

// Мешы для задачи про нормали.
const SHAPES = `
// Шар из восьмигранника: каждую грань делим на 4, новые вершины выносим на сферу радиуса 1.
function sphereMesh(depth = 1) {
  const p = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  let faces = [[0, 2, 4], [4, 2, 1], [1, 2, 5], [5, 2, 0], [4, 3, 0], [1, 3, 4], [5, 3, 1], [0, 3, 5]];
  for (let d = 0; d < depth; d++) {
    const middle = new Map();
    const mid = (i, j) => {
      const key = Math.min(i, j) + '_' + Math.max(i, j);
      if (!middle.has(key)) {
        const m = p[i].map((v, k) => v + p[j][k]);
        const len = Math.hypot(...m);
        middle.set(key, p.push(m.map((v) => v / len)) - 1);
      }
      return middle.get(key);
    };
    faces = faces.flatMap(([a, b, c]) => {
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
      return [[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]];
    });
  }
  return { attributes: { position: { size: 3, data: new Float32Array(p.flat()) } }, indices: new Uint16Array(faces.flat()) };
}
`;

export const normalsTask = exercise({
  id: 'rs-flat-vs-smooth',
  title: 'Нормали вершин: плоское и гладкое затенение',
  level: 'M',
  env: 'game',
  size: [160, 90],
  pixelated: true,
  starter: `
// withNormals(mesh, mode) → НОВЫЙ меш с атрибутом normal { size: 3 }. Вход не менять.
` + MESH_NOTE + `
// Нормаль грани (треугольника i0, i1, i2): cross(p1 − p0, p2 − p0) — смотрит наружу при обходе против часовой.
// Длина этого вектора равна удвоенной площади треугольника.
//
//   mode = 'flat'   — у каждой грани СВОИ вершины: новых вершин столько, сколько индексов; копируются ВСЕ
//                     атрибуты; indices = 0, 1, 2, …; у трёх вершин грани одна нормаль — нормаль грани длины 1.
//   mode = 'smooth' — вершины и indices те же; нормаль вершины = сумма cross всех граней, в которые она входит
//                     (НЕ нормируя каждый: большая грань весит больше), и только сумму привести к длине 1.
//                     Вершине без граней оставить [0, 0, 0].
//   Все data результата — Float32Array, indices — обычный массив или типизированный.
function withNormals(mesh, mode) {
  return mesh;
}
`,
  solution: `
function withNormals(mesh, mode) {
  const index = Array.from(mesh.indices);
  const attributes = {};
  for (const name in mesh.attributes) {
    const { size, data } = mesh.attributes[name];
    const list = mode === 'flat' ? index.flatMap((i) => Array.from(data.slice(i * size, (i + 1) * size))) : data;
    attributes[name] = { size, data: new Float32Array(list) };
  }
  const indices = mode === 'flat' ? index.map((_, i) => i) : index;
  const position = attributes.position.data;
  const normal = new Float32Array(position.length);
  const sum = new Array(position.length).fill(0);
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => indices[t + k] * 3);
    const u = [0, 1, 2].map((k) => position[b + k] - position[a + k]);
    const v = [0, 1, 2].map((k) => position[c + k] - position[a + k]);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const start of [a, b, c]) for (let k = 0; k < 3; k++) sum[start + k] += n[k];
  }
  for (let i = 0; i < sum.length; i += 3) {
    const len = Math.hypot(sum[i], sum[i + 1], sum[i + 2]) || 1;
    for (let k = 0; k < 3; k++) normal[i + k] = sum[i + k] / len;
  }
  attributes.normal = { size: 3, data: normal };
  return { attributes, indices };
}
`,
  demo: `
{` + LIB + SHAPES + SHOW + `
  // Один и тот же шар из 32 треугольников: слева плоские нормали, справа гладкие. Силуэт одинаковый.
  const r = createRasterizer(width, height);
  r.clear([16, 19, 26, 255]);
  for (const [mode, x] of [['flat', -1.25], ['smooth', 1.25]]) {
    const model = mat4.multiply(mat4.translation(x, 0, 0), mat4.rotationY(0.35));
    const view = mat4.translation(0, 0, -4);
    const uniforms = {
      model,
      mvp: mat4.multiply(mat4.perspective(Math.PI / 4, width / height, 0.1, 20), mat4.multiply(view, model)),
      lightDir: normalize([0.5, 0.6, 0.6]),
      color: [0.95, 0.65, 0.35],
    };
    const mesh = withNormals(sphereMesh(1), mode);
    if (mesh.attributes.normal) r.draw(mesh, uniforms, litVertex, litFragment, { cull: true });
  }
  showFrame(r.frame);
}
`,
  tests: `
{
const mesh = (p, indices, extra = {}) => ({ attributes: { position: { size: 3, data: new Float32Array(p.flat()) }, ...extra }, indices });
const list = (m, name) => Array.from(m.attributes[name].data, (v) => Math.round(v * 1e4) / 1e4 + 0);
const triple = (m, i) => list(m, 'normal').slice(i * 3, i * 3 + 3);
// «крыша»: маленькая грань смотрит на +z, вдвое большая — на +x; рёбро 0–1 общее
const roof = () => mesh([[0, 0, 0], [0, 1, 0], [-1, 0, 0], [0, 0, -2]], [1, 2, 0, 0, 3, 1]);
it('flat: вершин столько, сколько индексов, indices по порядку', () => {
  const out = withNormals(roof(), 'flat');
  expect(out.attributes.position.data.length).toBe(18);
  expect(Array.from(out.indices)).toEqual([0, 1, 2, 3, 4, 5]);
  expect(list(out, 'position').slice(0, 9)).toEqual([0, 1, 0, -1, 0, 0, 0, 0, 0]);
});
it('flat: одна нормаль на грань, длины 1, наружу', () => {
  const out = withNormals(roof(), 'flat');
  expect([0, 1, 2].map((i) => triple(out, i))).toEqual(Array(3).fill([0, 0, 1]));
  expect([3, 4, 5].map((i) => triple(out, i))).toEqual(Array(3).fill([1, 0, 0]));
});
it('flat копирует все атрибуты вместе с вершинами', () => {
  const source = mesh([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [0, 1, 2, 0, 2, 3],
    { uv: { size: 2, data: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]) } });
  const out = withNormals(source, 'flat');
  expect(list(out, 'uv')).toEqual([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
  expect(out.attributes.uv.size).toBe(2);
});
it('smooth: вершины и indices прежние', () => {
  const out = withNormals(roof(), 'smooth');
  expect(Array.from(out.indices)).toEqual([1, 2, 0, 0, 3, 1]);
  expect(list(out, 'position')).toEqual(list(roof(), 'position'));
});
it('smooth: общие вершины усредняют грани с весом по площади', () => {
  const out = withNormals(roof(), 'smooth');
  const k = Math.round((2 / Math.sqrt(5)) * 1e4) / 1e4, s = Math.round((1 / Math.sqrt(5)) * 1e4) / 1e4;
  expect([triple(out, 0), triple(out, 1)]).toEqual([[k, 0, s], [k, 0, s]]);
  expect([triple(out, 2), triple(out, 3)]).toEqual([[0, 0, 1], [1, 0, 0]]);
});
it('вершина без граней — нулевая нормаль, без NaN', () => {
  const out = withNormals(mesh([[0, 0, 0], [1, 0, 0], [0, 1, 0], [5, 5, 5]], [0, 1, 2]), 'smooth');
  expect(triple(out, 3)).toEqual([0, 0, 0]);
});
it('входной меш не изменён', () => {
  const source = roof();
  withNormals(source, 'flat');
  withNormals(source, 'smooth');
  expect(Object.keys(source.attributes)).toEqual(['position']);
  expect(Array.from(source.indices)).toEqual([1, 2, 0, 0, 3, 1]);
});
it('результат — Float32Array', () => {
  for (const mode of ['flat', 'smooth']) {
    const out = withNormals(roof(), mode);
    expect([out.attributes.position.data instanceof Float32Array, out.attributes.normal.data instanceof Float32Array, out.attributes.normal.size]).toEqual([true, true, 3]);
  }
});
}
`,
  walkthrough: {
    steps: [
      { title: 'Разница — в вершинах', text: 'Затенение задаётся не режимом растеризатора, а данными: одна общая вершина с одной нормалью даёт плавный переход, три копии с разными нормалями — резкое ребро.' },
      { title: 'Копии для flat', text: 'Для каждого индекса берём все атрибуты вершины. Новые номера идут подряд.', code: `const list = mode === 'flat'\n  ? index.flatMap((i) => Array.from(data.slice(i * size, (i + 1) * size)))\n  : data;\nconst indices = mode === 'flat' ? index.map((_, i) => i) : index;` },
      { title: 'Нормаль грани', text: 'Векторное произведение двух сторон. Не нормируем сразу: длина — это удвоенная площадь, то есть готовый вес.', code: `const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];\nfor (const start of [a, b, c]) for (let k = 0; k < 3; k++) sum[start + k] += n[k];` },
      { title: 'Один код на оба режима', text: 'В режиме flat каждая вершина входит ровно в одну грань, поэтому «сумма по граням» даёт нормаль этой грани — отдельной ветки не нужно.' },
      { title: 'Нормировать в конце', text: 'У нулевой суммы длина 0 — `|| 1` защищает от деления на ноль.', code: `const len = Math.hypot(sum[i], sum[i + 1], sum[i + 2]) || 1;` },
    ],
    mistakes: [
      'Перепутать порядок в `cross`: нормали смотрят внутрь, и освещённая сторона оказывается тёмной.',
      'Нормировать нормаль каждой грани до суммы: крошечная грань влияет так же сильно, как огромная.',
      'Для `flat` скопировать только позиции: `uv` и цвета остаются старой длины и читаются не из тех вершин.',
      'Копить сумму прямо во входном массиве или дописать `normal` во входной меш.',
    ],
  },
  hints: [
    'Сначала разверни атрибуты (только для flat), потом считай нормали одним общим циклом по треугольникам.',
    'Сумму копи в обычном массиве чисел, а в `Float32Array` пиши уже нормированный результат.',
  ],
});

// ---------- Квизы и предсказание ----------

export const callsPredict = predict({
  id: 'rs-mini-order-predict',
  level: 'M',
  code: `// Четыре пикселя, три квадрата во весь кадр на разной глубине.
const depth = [1, 1, 1, 1];
let calls = 0;
function drawQuad(z) {
  for (let i = 0; i < 4; i++) {
    if (!(z < depth[i])) continue; // тест глубины до шейдера
    calls++;                       // запуск фрагментного шейдера
    depth[i] = z;
  }
}
[0.2, 0.5, 0.8].forEach(drawQuad);
console.log(calls);

depth.fill(1);
calls = 0;
[0.8, 0.5, 0.2].forEach(drawQuad);
console.log(calls);`,
  expected: ['4', '12'],
});

export const vertexQuiz = quiz({
  id: 'rs-mini-cube-vertices-quiz',
  level: 'M',
  question: 'У куба 8 углов. Почему в `cubeMesh` 24 вершины и 36 индексов, и что из этого верно?',
  options: [
    { text: 'В каждом углу сходятся три грани с разными нормалями и uv, а у вершины каждого атрибута ровно по одному значению.', correct: true, explain: 'Да: вершина — это весь набор атрибутов. Разные нормали или uv — разные вершины, даже в одной точке пространства.' },
    { text: 'Индексы позволяют посчитать вершинный шейдер 24 раза вместо 36.', correct: true, explain: 'Да: два треугольника грани делят две вершины, и их результат берётся из кэша.' },
    { text: 'Растеризатор не умеет рисовать грани с общими вершинами.', explain: 'Умеет: общие вершины и рёбра — обычное дело, правило верхнего левого ребра затем и нужно.' },
    { text: 'С 8 вершинами куб нарисовался бы с дырками.', explain: 'Покрытие было бы тем же. Испортилось бы освещение (нормали усреднились бы по трём граням) и текстура.' },
  ],
});

export const bottleneckQuiz = quiz({
  id: 'rs-mini-bottleneck-quiz',
  level: 'S',
  question: 'Сцена из двадцати кубов в кадре 320 × 180 считается в разы дольше, чем в 64 × 36. Какие изменения заметно ускорят большой кадр?',
  options: [
    { text: 'Упростить фрагментный шейдер.', correct: true, explain: 'Он выполняется тысячи раз за кадр — здесь основное время.' },
    { text: 'Рисовать ближние объекты раньше дальних.', correct: true, explain: 'Перекрытые пиксели отсеет тест глубины до шейдера.' },
    { text: 'Заменить в вершинном шейдере умножение трёх матриц на одну готовую MVP.', explain: 'Правильная привычка, но у куба 24 вершины: на фоне тысяч пикселей это незаметно.' },
    { text: 'Убрать дубли вершин, чтобы куб занимал 8 вершин.', explain: 'Выигрыш в 16 запусков вершинного шейдера не виден, а нормали и uv сломаются.' },
  ],
});

export const discardQuiz = quiz({
  id: 'rs-mini-discard-quiz',
  level: 'S',
  question: 'Почему растеризатор записывает глубину только после фрагментного шейдера, хотя проверяет её до него?',
  options: [
    { text: 'Шейдер может выбросить пиксель, и тогда в буфере глубины не должно остаться следа.', correct: true, explain: 'Иначе сквозь дырку в листве не было бы видно то, что позади.' },
    { text: 'Потому что глубину вычисляет фрагментный шейдер.', explain: 'У нас глубина посчитана из вершин. В GLSL её можно переписать через `gl_FragDepth`, и тогда проверять раньше шейдера уже нельзя.' },
    { text: 'Так быстрее: запись после шейдера не требует чтения буфера.', explain: 'Чтение происходит в тесте до шейдера, порядок записи на скорость не влияет.' },
    { text: 'Иначе два треугольника с общим ребром закрасят пиксель дважды.', explain: 'Это решает правило верхнего левого ребра, глубина здесь ни при чём.' },
  ],
});
