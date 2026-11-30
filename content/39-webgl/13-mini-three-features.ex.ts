import { exercise, playground, quiz } from '../../src/data/types';
import {
  MINI_THREE_13,
  MT_BASE_12,
  MT_MANAGED,
  MT_RENDERER_13,
  MT_SHAPES_13,
  MT_TEXTURE,
  MT_TEXTURES,
} from '../../src/components/viz/webgl/minithree';

// Библиотека лежит в src/components/viz/webgl/minithree.ts (урок 12 — ядро, 13 — наследники и новые склады).
// Решение каждой задачи «собери кусок» — ровно соответствующий кусок библиотеки; заготовка — та же библиотека, где
// нужный кусок заменён пустым методом. Если регулярное выражение ничего не нашло, файл бросает ошибку при импорте.

const GL = `const gl = canvas.getContext('webgl2', { antialias: false });\n`;

function stub(text: string, pattern: RegExp, replacement: string, label: string): string {
  const out = text.replace(pattern, () => replacement);
  if (out === text) throw new Error(`13-mini-three-features: замена «${label}» не сработала`);
  return out;
}

/** Для тестов: цвет пикселя ≈ ожидаемому (±4 на канал), свет lit-материала, проекция точки мира в пиксель, счёт вызовов. */
const TLIB = `
const near = (got, want) => want.every((v, i) => Math.abs(got[i] - v) <= 4);
// на переднюю грань (0, 0, 1) приходится свет 0.5 + 0.5 · 0.5747 = 0.787
const tLit = (rgb, k = 0.7873) => rgb.map((c) => Math.round(c * k * 255));
function tProject(camera, p) {
  const v = mat4.multiply(camera.projectionMatrix, mat4.invert(camera.matrixWorld));
  const x = v[0] * p[0] + v[4] * p[1] + v[8] * p[2] + v[12];
  const y = v[1] * p[0] + v[5] * p[1] + v[9] * p[2] + v[13];
  const w = v[3] * p[0] + v[7] * p[1] + v[11] * p[2] + v[15];
  return [Math.round((x / w + 1) / 2 * canvas.width - 0.5), Math.round((y / w + 1) / 2 * canvas.height - 0.5)];
}
const tCount = (from, name) => glCalls().slice(from).filter((c) => (name instanceof RegExp ? name.test(c.name) : c.name === name)).length;
// сколько объектов данного вида сейчас живёт на GPU: созданных минус удалённых
const tAlive = (what) => glCalls('create' + what).length - glCalls('delete' + what).length;
`;

// ───────────────────────── задача 1: Textures ─────────────────────────

const TEXTURES_STARTER = stub(
  MT_TEXTURES,
  /  bind\(texture, unit\) \{[\s\S]*?\n  \}\n(?=  release)/,
  `  bind(texture, unit) {
    // TODO
  }
`,
  'Textures.bind',
).replace(/  release\(texture\) \{[\s\S]*?\n  \}\n/, `  release(texture) {
    // освобождение — в задаче про dispose ниже; пока пусто
  }
`);

const DEMO_TEXTURES = `
{ // ── демо для превью (тесты его не видят) ──
  try {
    // 2 × 2 пикселя: нижняя строка — красный, зелёный; верхняя — синий, жёлтый
    const texture = new Texture(new Uint8Array([255, 0, 0, 255,  0, 255, 0, 255,  0, 0, 255, 255,  255, 255, 0, 255]), 2, 2, 'nearest');
    const entry = new Programs(gl).get(texturedMaterial(texture));
    const quad = new Geometries(gl, { program: null, vao: null }).get(planeGeometry(1.8, 1.8));
    const textures = new Textures(gl);
    gl.clearColor(0.08, 0.09, 0.14, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(entry.program);
    for (const name of ['projectionMatrix', 'viewMatrix', 'modelMatrix']) setUniform(gl, entry, name, mat4.identity());
    textures.bind(texture, 0);
    setUniform(gl, entry, 'uMap', 0);
    gl.bindVertexArray(quad.vao);
    gl.drawElements(gl.TRIANGLES, quad.count, quad.indexType, 0);
    console.log('текстур на GPU: ' + textures.map.size + ', версия в видеопамяти: ' + textures.map.get(texture).version);
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const texturesTask = exercise({
  id: 'webgl-mini-three-textures',
  title: '🔧 Textures: текстура на GPU — один раз, в нужном слоте, заново только по needsUpdate',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_TEXTURES,
  starter: `${GL}${MT_BASE_12}${MT_TEXTURE}${MT_SHAPES_13}
// Выше готово: ядро mini-three (урок 12), Texture (data — байты RGBA, ПЕРВАЯ строка — нижняя; version; needsUpdate),
// фигуры и материалы (texturedMaterial, planeGeometry, checkerTexture). Напиши Textures.bind(texture, unit):
//  — запись склада: this.entry(texture) (уже готова: создаёт WebGLTexture при первом обращении и подписывается на dispose);
//  — «устарела» = версия в видеопамяти (entry.version) не равна texture.version: текстура новая или помечена needsUpdate;
//  — если устарела ИЛИ в слоте unit лежит другая текстура (this.units[unit] !== entry.glTexture):
//    activeTexture(TEXTURE0 + unit), bindTexture(TEXTURE_2D, …), записать this.units[unit];
//  — если устарела: texImage2D(TEXTURE_2D, 0, RGBA8, width, height, 0, RGBA, UNSIGNED_BYTE, data), затем
//    MIN и MAG фильтр (NEAREST для filter 'nearest', иначе LINEAR; MIN_FILTER по умолчанию требует mipmap — текстура будет
//    чёрной!), WRAP_S и WRAP_T = CLAMP_TO_EDGE, и запомнить entry.version = texture.version.
// Тот же слот и та же текстура — ни одного вызова gl.
${TEXTURES_STARTER}`,
  solution: GL + MT_BASE_12 + MT_TEXTURE + MT_SHAPES_13 + MT_TEXTURES,
  tests: `${TLIB}
const tPrograms = new Programs(gl);
const tGeometries = new Geometries(gl, { program: null, vao: null });
const tQuad = planeGeometry(2, 2);                  // при единичных матрицах — весь экран
const tMaterial = texturedMaterial(null);
function tDraw(textures, texture, unit = 0) {
  const entry = tPrograms.get(tMaterial);
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.useProgram(entry.program);
  for (const name of ['projectionMatrix', 'viewMatrix', 'modelMatrix']) setUniform(gl, entry, name, mat4.identity());
  textures.bind(texture, unit);
  setUniform(gl, entry, 'uMap', unit);
  const g = tGeometries.get(tQuad);
  gl.bindVertexArray(g.vao);
  gl.drawElements(gl.TRIANGLES, g.count, g.indexType, 0);
}
// нижняя строка: красный, зелёный; верхняя: синий, жёлтый
const tTex = () => new Texture(new Uint8Array([255, 0, 0, 255,  0, 255, 0, 255,  0, 0, 255, 255,  255, 255, 0, 255]), 2, 2, 'nearest');

it('первый bind: одна текстура, одна загрузка, слот 0', () => {
  const textures = new Textures(gl), tex = tTex();
  const from = glCalls().length;
  textures.bind(tex, 0);
  expect(tCount(from, 'createTexture')).toBe(1);
  expect(tCount(from, 'texImage2D')).toBe(1);
  expect(gl.getParameter(gl.ACTIVE_TEXTURE)).toBe(gl.TEXTURE0);
  expect(gl.getParameter(gl.TEXTURE_BINDING_2D)).toBe(textures.map.get(tex).glTexture);
  expect(glErrors()).toEqual([]);
});

it('ориентация: первая строка данных — нижняя (красный слева внизу, жёлтый справа вверху)', () => {
  const textures = new Textures(gl), tex = tTex();
  tDraw(textures, tex);
  expect(near(pixel(16, 16), tLit([1, 0, 0]))).toBe(true);
  expect(near(pixel(48, 16), tLit([0, 1, 0]))).toBe(true);
  expect(near(pixel(16, 48), tLit([0, 0, 1]))).toBe(true);
  expect(near(pixel(48, 48), tLit([1, 1, 0]))).toBe(true);
});

it('фильтры: nearest → NEAREST, linear → LINEAR; текстура не чёрная (mipmap-фильтр не остался)', () => {
  const textures = new Textures(gl);
  const a = tTex();
  textures.bind(a, 0);
  const par = (p) => gl.getTexParameter(gl.TEXTURE_2D, p);
  expect([par(gl.TEXTURE_MIN_FILTER), par(gl.TEXTURE_MAG_FILTER)]).toEqual([gl.NEAREST, gl.NEAREST]);
  expect([par(gl.TEXTURE_WRAP_S), par(gl.TEXTURE_WRAP_T)]).toEqual([gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE]);
  const white = checkerTexture(2, 8, [255, 255, 255], [255, 255, 255], 'linear');
  tDraw(textures, white);
  expect([par(gl.TEXTURE_MIN_FILTER), par(gl.TEXTURE_MAG_FILTER)]).toEqual([gl.LINEAR, gl.LINEAR]);
  expect(near(pixel(32, 32), tLit([1, 1, 1]))).toBe(true);
});

it('повторный bind той же текстуры в тот же слот — ни одного вызова gl', () => {
  const textures = new Textures(gl), tex = tTex();
  textures.bind(tex, 0);
  const from = glCalls().length;
  textures.bind(tex, 0);
  textures.bind(tex, 0);
  expect(glCalls().length - from).toBe(0);
});

it('та же текстура в другой слот: только привязка, без новой загрузки; activeTexture = слот', () => {
  const textures = new Textures(gl), tex = tTex();
  textures.bind(tex, 0);
  const from = glCalls().length;
  textures.bind(tex, 3);
  expect([tCount(from, 'createTexture'), tCount(from, 'texImage2D'), tCount(from, 'bindTexture')]).toEqual([0, 0, 1]);
  expect(gl.getParameter(gl.ACTIVE_TEXTURE)).toBe(gl.TEXTURE3);
  tDraw(textures, tex, 3);
  expect(near(pixel(16, 16), tLit([1, 0, 0]))).toBe(true);
});

it('needsUpdate: данные заново в ту же текстуру; без needsUpdate (и при false) — ничего', () => {
  const textures = new Textures(gl), tex = tTex();
  tDraw(textures, tex);
  tex.data.set([255, 255, 255, 255], 0);               // красный пиксель стал белым
  let from = glCalls().length;
  tex.needsUpdate = false;
  textures.bind(tex, 0);
  expect(glCalls().length - from).toBe(0);
  tex.needsUpdate = true;
  from = glCalls().length;
  textures.bind(tex, 0);
  expect([tCount(from, 'createTexture'), tCount(from, 'texImage2D')]).toEqual([0, 1]);
  tDraw(textures, tex);
  expect(near(pixel(16, 16), tLit([1, 1, 1]))).toBe(true);
  expect(near(pixel(48, 16), tLit([0, 1, 0]))).toBe(true);
});

it('needsUpdate у текстуры из неактивного слота: данные уходят в неё, а не в чужую', () => {
  const textures = new Textures(gl), a = tTex(), b = checkerTexture(2, 4, [255, 255, 255], [0, 0, 255]);
  textures.bind(a, 0);
  textures.bind(b, 3);                                  // активным стал слот 3
  a.data.set([255, 255, 255, 255], 0);
  a.needsUpdate = true;
  textures.bind(a, 0);                                  // a по-прежнему в слоте 0 по кэшу, но загрузка идёт в АКТИВНЫЙ слот
  tDraw(textures, a, 0);
  expect(near(pixel(16, 16), tLit([1, 1, 1]))).toBe(true);
  expect(near(pixel(48, 16), tLit([0, 1, 0]))).toBe(true);
  tDraw(textures, b, 3);
  expect(near(pixel(16, 16), tLit([1, 1, 1]))).toBe(true);   // шашечки b не испорчены чужой загрузкой
  expect(near(pixel(48, 16), tLit([0, 0, 1]))).toBe(true);
});

it('слот занят другой текстурой: привязка заново, загрузки нет', () => {
  const textures = new Textures(gl), a = tTex(), b = checkerTexture(2, 4);
  textures.bind(a, 0);
  let from = glCalls().length;
  textures.bind(b, 0);
  expect([tCount(from, 'createTexture'), tCount(from, 'texImage2D'), tCount(from, 'bindTexture')]).toEqual([1, 1, 1]);
  from = glCalls().length;
  textures.bind(a, 0);
  expect([tCount(from, 'createTexture'), tCount(from, 'texImage2D'), tCount(from, 'bindTexture')]).toEqual([0, 0, 1]);
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Две версии — и «устарела» ли копия',
        text: 'У `Texture` есть `version` (поколение данных, начинается с 1), у записи склада — `entry.version` (какое поколение загружено, сначала 0). Не равны — значит, текстуру показывают впервые или кто-то поставил `needsUpdate = true`. Так же устроен Three.js: `textureProperties.__version !== texture.version`.',
        code: `const gl = this.gl;
const entry = this.entry(texture);
const stale = entry.version !== texture.version;`,
      },
      {
        title: 'Слот: привязывать, только если надо',
        text: 'Слоты (`TEXTURE0`, `TEXTURE1`, …) — состояние контекста, а не программы. Запись `units[unit]` помнит, что лежит в слоте: та же текстура — ни одного вызова. Если нужна загрузка, привязывать надо в любом случае: `texImage2D` пишет в то, что привязано к активному слоту.',
        code: `if (stale || this.units[unit] !== entry.glTexture) {
  gl.activeTexture(gl.TEXTURE0 + unit);
  gl.bindTexture(gl.TEXTURE_2D, entry.glTexture);
  this.units[unit] = entry.glTexture;
}`,
      },
      {
        title: 'Загрузка и параметры',
        text: 'Пиксели — один `texImage2D` (RGBA8, байты как есть). Затем фильтры: по умолчанию `TEXTURE_MIN_FILTER` — `NEAREST_MIPMAP_LINEAR`, а mipmap-уровней у нас нет; такая текстура «неполная», и шейдер читает из неё чёрный цвет (39/06). Поэтому `MIN_FILTER` ставим явно. В конце запоминаем поколение.',
        code: `if (stale) {
  const filter = texture.filter === 'nearest' ? gl.NEAREST : gl.LINEAR;
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, texture.width, texture.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, texture.data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  entry.version = texture.version;
}`,
      },
    ],
    mistakes: [
      'Не поставить `TEXTURE_MIN_FILTER`: фильтр по умолчанию требует mipmap, текстура «неполная» — вместо картинки чёрный квадрат и ни одной ошибки в журнале.',
      'Привязывать и загружать текстуру при каждом `bind`: в каждом кадре `texImage2D` с мегабайтами данных — кадры падают в разы.',
      'Условие `stale` без привязки: `texImage2D` загрузит данные в ту текстуру, которая привязана к слоту сейчас, — чужую.',
      '`texture.needsUpdate = true` без повторной загрузки в `bind`: правки данных в JS не доезжают до видеокарты.',
    ],
  },
  hints: [
    '`stale` считается один раз и нужен в двух `if`: перед привязкой и перед загрузкой.',
    '`gl.TEXTURE0 + unit` — константы слотов идут подряд.',
    'Если `stale` ложно и слот тот же — функция не должна вызывать вообще ничего из `gl`.',
  ],
});

// ───────────────────────── задача 2: два списка ─────────────────────────

const TRANSPARENT_STARTER_RENDERER = stub(
  MT_RENDERER_13,
  /  \/\/ Два списка:[\s\S]*?(?=  renderList\()/,
  `  // sortLists(list) → { opaque, transparent }. list — записи { object, program, z } (z — расстояние до камеры).
  //   opaque     — меши, у которых material.transparent не true; при this.sortObjects: по program.id, потом по
  //                material.id, потом ближние раньше (z по возрастанию);
  //   transparent — остальные; при this.sortObjects: ТОЛЬКО по z, дальние раньше (z по убыванию).
  //   sortObjects = false — порядок не трогать, но на два списка разделить всё равно.
  sortLists(list) {
    // TODO
    return { opaque: list, transparent: [] };
  }
  // setTransparent(on) — режим прозрачного прохода.
  //   on = true:  включить BLEND, blendFuncSeparate(SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ONE, ONE_MINUS_SRC_ALPHA)
  //               (цвет — по формуле «src · α + dst · (1 − α)», альфа экрана остаётся 1), запретить запись глубины (depthMask false);
  //   on = false: вернуть как было — BLEND выключен, depthMask(true). Иначе со следующего кадра не очистится глубина!
  setTransparent(on) {
    // TODO
  }

`,
  'Renderer.sortLists / setTransparent',
);

const TRANSPARENT_SCENE = `
// ─── сцена задачи ─── белая стена сзади и два стекла: зелёное большое (дальше) и красное маленькое (ближе)
const scene = new Scene();
const camera = new PerspectiveCamera(50, 1, 0.1, 50);
camera.position = [0, 0, 6];
const wall = new Mesh(planeGeometry(8, 8), litMaterial([1, 1, 1]));
wall.position = [0, 0, -1];
const farGlass = new Mesh(planeGeometry(4, 4), glassMaterial([0, 1, 0], 0.5));
farGlass.position = [0, 0, 1];
const nearGlass = new Mesh(planeGeometry(2, 2), glassMaterial([1, 0, 0], 0.5));
nearGlass.position = [0, 0, 2];
scene.add(nearGlass);                                  // порядок добавления нарочно «неправильный»: ближнее стекло первым
scene.add(farGlass);
scene.add(wall);
`;

const DEMO_TRANSPARENT = `
{ // ── демо для превью (тесты его не видят) ──
  try {
    const renderer = new Renderer(gl);
    const loop = (t) => {
      nearGlass.position[0] = Math.sin(t / 700) * 1.2;
      renderer.render(scene, camera);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  } catch (e) { console.log('ошибка:', e.message); }
}`;

export const transparentTask = exercise({
  id: 'webgl-mini-three-transparent',
  title: '🔧 Прозрачные объекты: два списка, порядок и режим смешивания',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_TRANSPARENT,
  starter: `${GL}${MT_BASE_12}${MT_TEXTURE}${MT_SHAPES_13}${MT_TEXTURES}${MT_MANAGED}${TRANSPARENT_STARTER_RENDERER}${TRANSPARENT_SCENE}`,
  solution: GL + MINI_THREE_13 + TRANSPARENT_SCENE,
  tests: `${TLIB}
const tBlend = (src, a, dst) => src.map((c, i) => Math.round(c * a + dst[i] * (1 - a)));
const WANT_WALL = tLit([1, 1, 1]);                                   // белая стена при свете: (201, 201, 201)
const WANT_FAR = tBlend([0, 255, 0], 0.5, WANT_WALL);                // зелёное стекло поверх стены
const WANT_BOTH = tBlend([255, 0, 0], 0.5, WANT_FAR);                // красное стекло поверх зелёного: ближнее рисуется ПОСЛЕДНИМ
const WANT_WRONG = tBlend([0, 255, 0], 0.5, tBlend([255, 0, 0], 0.5, WANT_WALL));   // обратный порядок — другой цвет
const P_WALL = [2, 2], P_FAR = [8, 32], P_BOTH = [32, 32];

it('стекло смешивается со стеной: цвета в трёх областях', () => {
  new Renderer(gl).render(scene, camera);
  expect(near(pixel(...P_WALL), WANT_WALL)).toBe(true);
  expect(near(pixel(...P_FAR), WANT_FAR)).toBe(true);
  expect(near(pixel(...P_BOTH), WANT_BOTH)).toBe(true);
  expect(near(WANT_BOTH, WANT_WRONG)).toBe(false);
  expect(pixel(...P_BOTH)[3]).toBe(255);                             // альфа экрана — отдельным множителем, остаётся 1
  expect(glErrors()).toEqual([]);
});

it('в прозрачном проходе запись глубины выключена, в непрозрачном — включена', () => {
  const seen = [];
  const mark = (name) => () => seen.push(name + ':' + gl.getParameter(gl.DEPTH_WRITEMASK));
  wall.onBeforeRender = mark('wall');
  farGlass.onBeforeRender = mark('far');
  nearGlass.onBeforeRender = mark('near');
  new Renderer(gl).render(scene, camera);
  wall.onBeforeRender = farGlass.onBeforeRender = nearGlass.onBeforeRender = undefined;
  expect(seen).toEqual(['wall:true', 'far:false', 'near:false']);
});

it('порядок добавления не важен: дальнее стекло всегда раньше ближнего', () => {
  scene.children.reverse();                                          // теперь far, near и wall в другом порядке
  new Renderer(gl).render(scene, camera);
  scene.children.reverse();
  expect(near(pixel(...P_BOTH), WANT_BOTH)).toBe(true);
});

it('без сортировки порядок — как добавили (ближнее первым): другой цвет; списки всё равно разделены', () => {
  const r = new Renderer(gl);
  r.sortObjects = false;
  r.render(scene, camera);
  expect(near(pixel(...P_WALL), WANT_WALL)).toBe(true);              // стена — непрозрачная, рисуется до стёкол
  expect(near(pixel(...P_BOTH), WANT_WRONG)).toBe(true);
});

it('второй кадр такой же: состояние возвращено (BLEND выключен, запись глубины включена)', () => {
  const r = new Renderer(gl);
  r.render(scene, camera);
  r.render(scene, camera);
  expect(near(pixel(...P_WALL), WANT_WALL)).toBe(true);              // без depthMask(true) глубина не очищается — стена пропала бы
  expect(near(pixel(...P_BOTH), WANT_BOTH)).toBe(true);
  expect(gl.getParameter(gl.BLEND)).toBe(false);
  expect(gl.getParameter(gl.DEPTH_WRITEMASK)).toBe(true);
});

it('прозрачный проход — между enable(BLEND) и disable(BLEND) ровно два draw call, стена — до них', () => {
  const r = new Renderer(gl);
  r.render(scene, camera);
  const from = glCalls().length;
  r.render(scene, camera);
  const calls = glCalls().slice(from);
  const on = calls.findIndex((c) => c.name === 'enable' && c.args.includes('BLEND'));
  const off = calls.findIndex((c) => c.name === 'disable' && c.args.includes('BLEND'));
  const draws = (a, b) => calls.slice(a, b).filter((c) => /^draw/.test(c.name)).length;
  expect(on).toBeGreaterThan(-1);
  expect(off).toBeGreaterThan(on);
  expect([draws(0, on), draws(on, off), draws(off)]).toEqual([1, 2, 0]);
});

it('непрозрачный куб перед стёклами закрывает их (проверка глубины в прозрачном проходе работает)', () => {
  const cube = new Mesh(boxGeometry(0.6), litMaterial([0.9, 0.3, 0.1]));
  cube.position = [1.2, 0, 2.5];
  scene.add(cube);
  new Renderer(gl).render(scene, camera);
  scene.remove(cube);
  expect(near(pixel(...tProject(camera, [1.2, 0, 2.8])), tLit([0.9, 0.3, 0.1]))).toBe(true);
});

it('sortLists: два списка, непрозрачные по программе → материалу → расстоянию; прозрачные только от дальних к ближним', () => {
  const entry = (name, program, material, z, transparent = false) => ({ object: { name, material: { id: material, transparent } }, program: { id: program }, z });
  const list = [
    entry('b', 2, 5, 1), entry('g1', 1, 7, 9, true), entry('c', 1, 6, 4), entry('a', 1, 6, 2),
    entry('g2', 3, 8, 3, true), entry('d', 1, 4, 8), entry('g3', 2, 9, 6, true),
  ];
  const r = new Renderer(gl);
  const sorted = r.sortLists(list);
  expect(sorted.opaque.map((e) => e.object.name)).toEqual(['d', 'a', 'c', 'b']);
  expect(sorted.transparent.map((e) => e.object.name)).toEqual(['g1', 'g3', 'g2']);
  r.sortObjects = false;
  const plain = r.sortLists(list);
  expect(plain.opaque.map((e) => e.object.name)).toEqual(['b', 'c', 'a', 'd']);
  expect(plain.transparent.map((e) => e.object.name)).toEqual(['g1', 'g2', 'g3']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем два списка',
        text: 'Смешивание «src · α + dst · (1 − α)» берёт то, что уже лежит на экране (`dst`). Поэтому прозрачное рисуют после всего непрозрачного, иначе смешивать будет не с чем. А между собой прозрачные должны идти от дальних к ближним: каждое следующее смешивается с накопленным результатом.',
        code: `sortLists(list) {
  const opaque = list.filter((entry) => !entry.object.material.transparent);
  const transparent = list.filter((entry) => entry.object.material.transparent);`,
      },
      {
        title: 'Два разных порядка',
        text: 'Непрозрачные сортируем ради скорости: меньше смен программы и материала, ближние раньше (дальние потом отсекаются проверкой глубины). Прозрачные — ради правильного цвета, только по расстоянию: у них порядок меняет картинку. Так же в Three.js: `painterSortStable` и `reversePainterSortStable`.',
        code: `  if (this.sortObjects) {
    opaque.sort((a, b) => a.program.id - b.program.id || a.object.material.id - b.object.material.id || a.z - b.z);
    transparent.sort((a, b) => b.z - a.z);
  }
  return { opaque, transparent };
}`,
      },
      {
        title: 'Режим прозрачного прохода — и обратно',
        text: 'Включаем смешивание (цвет и альфа — разными множителями, чтобы альфа экрана осталась 1) и запрещаем запись глубины: глубину проверяем, но стекло её не занимает. После прохода всё возвращаем: незакрытый `depthMask(false)` в следующем кадре не даст очистить буфер глубины.',
        code: `setTransparent(on) {
  const gl = this.gl;
  if (on) {
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
  } else {
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }
}`,
      },
    ],
    mistakes: [
      'Сортировать прозрачные «как непрозрачные» (ближние раньше): ближнее стекло рисуется первым и смешивается с фоном, дальнее — поверх него, цвета в пересечении меняются местами.',
      'Забыть `depthMask(true)` после прохода: со второго кадра `clear` не очищает глубину, и вся сцена пропадает.',
      'Рисовать прозрачные до непрозрачных: стена, нарисованная позже, затирает стекло — смешивать было не с чем.',
      'Оставить `blendFunc` без `Separate`: альфа экрана становится меньше 1, и страница просвечивает сквозь холст.',
    ],
  },
  hints: [
    'Разделить список — два `filter` по `entry.object.material.transparent`.',
    'Дальние раньше — это `b.z - a.z` (по убыванию), ближние раньше — `a.z - b.z`.',
    'У `setTransparent(false)` две строки: `disable(BLEND)` и `depthMask(true)`.',
  ],
});

// ───────────────────────── задача 3: setSize ─────────────────────────

const SIZE_STARTER_RENDERER = stub(
  MT_RENDERER_13,
  /  setPixelRatio\(ratio\) \{[\s\S]*?(?=  \/\/ Два списка:)/,
  `  // Поля уже есть: this.canvas, this.pixelRatio (сначала 1), this.width и this.height — ЛОГИЧЕСКИЙ размер в CSS-пикселях.
  //  setPixelRatio(ratio) — запомнить ratio и применить его к тому же логическому размеру (стиль холста не трогать);
  //  setSize(width, height, updateStyle = true):
  //    — запомнить логический размер;
  //    — буфер рисования: canvas.width = floor(width · pixelRatio), canvas.height — так же;
  //    — если updateStyle и у холста есть style: style.width = width + 'px', style.height — так же;
  //    — viewport(0, 0, canvas.width, canvas.height): сам viewport при смене размера буфера НЕ меняется;
  //  getSize() → { width, height } — логический размер, без pixelRatio.
  setPixelRatio(ratio) {
    // TODO
  }
  setSize(width, height, updateStyle = true) {
    // TODO
  }
  getSize() {
    // TODO
  }

`,
  'Renderer.setPixelRatio / setSize / getSize',
);

const SIZE_SCENE = `
// ─── сцена задачи ───
const scene = new Scene();
const camera = new PerspectiveCamera(50, 1, 0.1, 50);
camera.position = [0, 0, 6];
const cube = new Mesh(boxGeometry(1), litMaterial([1, 0.35, 0.2]));
scene.add(cube);

// как в приложении: размер окна изменился → буфер, viewport и форма кадра (aspect) пересчитываются вместе
function onResize(renderer, width, height) {
  renderer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
`;

/** Демо превью, когда картинка у заготовки и решения одна: рамка по краю — зелёная (как надо) или красная. */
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

const DEMO_SIZE = `
{ // ── демо для превью (тесты его не видят) ──${FRAME}
  try {
    const renderer = new Renderer(gl);
    renderer.setPixelRatio(2);
    onResize(renderer, 40, 30);                         // логические 40 × 30 → буфер 80 × 60
    const size = JSON.stringify(renderer.getSize());
    const viewport = Array.from(gl.getParameter(gl.VIEWPORT)).join(', ');
    console.log('буфер ' + canvas.width + ' × ' + canvas.height + ' (ждём 80 × 60), логический размер ' + size +
      ' (ждём {"width":40,"height":30}), VIEWPORT ' + viewport + ' (ждём 0, 0, 80, 60)');
    const ok = canvas.width === 80 && canvas.height === 60 && size === '{"width":40,"height":30}' && viewport === '0, 0, 80, 60';
    console.log((ok ? '✓ ' : '✗ ') + 'буфер = логический размер × pixelRatio, viewport на весь буфер');
    const loop = (t) => {
      cube.rotation = [t / 900, t / 700, 0];
      renderer.render(scene, camera);
      showFrame(ok);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  } catch (e) { showFrame(false, 'ошибка: ' + e.message); }
}`;

export const sizeTask = exercise({
  id: 'webgl-mini-three-size',
  title: '🔧 setSize и pixelRatio: логические пиксели, буфер рисования и viewport',
  level: 'J',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_SIZE,
  starter: `${GL}${MT_BASE_12}${MT_TEXTURE}${MT_SHAPES_13}${MT_TEXTURES}${MT_MANAGED}${SIZE_STARTER_RENDERER}${SIZE_SCENE}`,
  solution: GL + MINI_THREE_13 + SIZE_SCENE,
  tests: `${TLIB}
const tViewport = () => Array.from(gl.getParameter(gl.VIEWPORT));

it('setSize(32, 24) при pixelRatio 1: буфер 32 × 24, viewport на весь буфер', () => {
  const r = new Renderer(gl);
  r.setSize(32, 24);
  expect([canvas.width, canvas.height]).toEqual([32, 24]);
  expect(tViewport()).toEqual([0, 0, 32, 24]);
  expect(r.getSize()).toEqual({ width: 32, height: 24 });
});

it('pixelRatio 2: буфер вдвое больше логического размера, getSize отдаёт логический', () => {
  const r = new Renderer(gl);
  r.setPixelRatio(2);
  r.setSize(30, 20);
  expect([canvas.width, canvas.height]).toEqual([60, 40]);
  expect(tViewport()).toEqual([0, 0, 60, 40]);
  expect(r.getSize()).toEqual({ width: 30, height: 20 });
});

it('дробный pixelRatio: размер буфера — целое, округление вниз (1.5 × 33 = 49.5 → 49)', () => {
  const r = new Renderer(gl);
  r.setPixelRatio(1.5);
  r.setSize(33, 21);
  expect([canvas.width, canvas.height]).toEqual([49, 31]);
  expect(tViewport()).toEqual([0, 0, 49, 31]);
});

it('setPixelRatio после setSize пересчитывает буфер для того же логического размера', () => {
  const r = new Renderer(gl);
  r.setSize(32, 24);
  r.setPixelRatio(2);
  expect([canvas.width, canvas.height]).toEqual([64, 48]);
  expect(tViewport()).toEqual([0, 0, 64, 48]);
  expect(r.getSize()).toEqual({ width: 32, height: 24 });
});

it('стиль холста: setSize пишет CSS-размер, updateStyle = false и setPixelRatio его не трогают', () => {
  const r = new Renderer(gl);
  r.canvas = { width: 0, height: 0, style: {} };       // «холст страницы» — у OffscreenCanvas стиля нет
  r.setSize(32, 24, false);
  expect(r.canvas.style).toEqual({});
  r.setSize(32, 24);
  expect([r.canvas.style.width, r.canvas.style.height]).toEqual(['32px', '24px']);
  r.canvas.style.width = '50%';                         // страница задала свой CSS-размер
  r.setPixelRatio(2);
  expect([r.canvas.width, r.canvas.height]).toEqual([64, 48]);
  expect([r.canvas.style.width, r.canvas.style.height]).toEqual(['50%', '24px']);
  const bare = new Renderer(gl);
  bare.canvas = { width: 0, height: 0 };               // без style — не падать
  bare.setSize(10, 10);
  expect(bare.canvas.width).toBe(10);
});

it('после ресайза кадр занимает весь новый буфер: куб справа от центра там, где его считает проекция', () => {
  const r = new Renderer(gl);
  onResize(r, 128, 32);
  cube.position = [6, 0, 0];
  r.render(scene, camera);
  cube.position = [0, 0, 0];
  expect(near(pixel(...tProject(camera, [6, 0, 0.5])), tLit([1, 0.35, 0.2]))).toBe(true);
  expect(near(pixel(120, 16), [20, 23, 36])).toBe(true);   // за кубом — фон
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Две единицы измерения',
        text: 'Логический размер (CSS-пиксели) — то, сколько места холст занимает на странице. Буфер рисования — сколько реальных пикселей мы красим. На экране с `pixelRatio` 2 каждый CSS-пиксель — 2 × 2 физических, и буфер должен быть вдвое больше по каждой стороне, иначе картинка размыта. Логический размер храним в `width` и `height`.',
        code: `setPixelRatio(ratio) {
  this.pixelRatio = ratio;
  this.setSize(this.width, this.height, false);   // тот же логический размер, стиль не трогаем
}`,
      },
      {
        title: 'setSize: буфер, стиль, viewport',
        text: 'Буфер: логический размер × `pixelRatio`, округлённый вниз (размер — целое число пикселей). Стиль холста: логический размер в CSS-пикселях, если холст из страницы (у `OffscreenCanvas` стиля нет). И главное — `viewport`: при смене размера буфера WebGL сам его не обновляет (проверено в Chrome: остаётся прежним), и кадр рисуется в старом прямоугольнике.',
        code: `setSize(width, height, updateStyle = true) {
  this.width = width;
  this.height = height;
  const canvas = this.canvas;
  canvas.width = Math.floor(width * this.pixelRatio);
  canvas.height = Math.floor(height * this.pixelRatio);
  if (updateStyle && canvas.style) {
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
  }
  this.gl.viewport(0, 0, canvas.width, canvas.height);
}`,
      },
      {
        title: 'getSize',
        text: 'Размер, который просили у рендерера, — логический: `{ width, height }` без `pixelRatio`. Так же отвечает `renderer.getSize` в Three.js.',
        code: `getSize() {
  return { width: this.width, height: this.height };
}`,
      },
    ],
    mistakes: [
      'Не вызвать `viewport` после смены размера: буфер вырос, а кадр занимает прежний прямоугольник в углу (остальное — только цвет очистки).',
      'Считать буфер без `pixelRatio` (или с ним, но стиль выставить в буферные пиксели): на retina-экране картинка либо мыльная, либо вдвое больше страницы.',
      'Не обновить `camera.aspect` и `updateProjectionMatrix()`: размер буфера верный, но картинка растянута.',
      'Вызвать `setSize` с `updateStyle = true` из `setPixelRatio`: стиль перезаписывается тем же значением — безвредно, но Three.js так не делает, а на холсте с CSS `width: 100%` ломает вёрстку.',
    ],
  },
  hints: [
    '`setPixelRatio` — две строки: запомнить и вызвать `setSize` с текущим логическим размером и `false`.',
    'Размер буфера: `Math.floor(width * this.pixelRatio)`.',
    '`viewport` берёт размер из `canvas.width` и `canvas.height` — уже в буферных пикселях.',
  ],
});

// ───────────────────────── задача 4: dispose ─────────────────────────

const DISPOSE_STARTER_TEXTURES = stub(
  MT_TEXTURES,
  /  release\(texture\) \{[\s\S]*?\n  \}\n/,
  `  // release(texture) — освободить текстуру (вызывается при texture.dispose()):
  //  — записи нет в this.map — выйти (повторный dispose и текстура, которую ни разу не показывали, ничего не делают);
  //  — deleteTexture, убрать запись из this.map;
  //  — кэш слотов не должен помнить удалённую: везде, где this.units[i] — её WebGLTexture, записать null.
  release(texture) {
    // TODO
  }
`,
  'Textures.release',
);

const DISPOSE_STARTER_MANAGED = stub(
  stub(
    MT_MANAGED,
    /  release\(geometry\) \{[\s\S]*?\n  \}\n/,
    `  // release(geometry) — освободить геометрию (вызывается при geometry.dispose()):
  //  — записи нет в this.map — выйти;
  //  — deleteVertexArray и deleteBuffer для КАЖДОГО буфера записи; убрать запись из this.map;
  //  — если this.state.vao — этот VAO, записать null (кэш привязок не должен помнить удалённый).
  release(geometry) {
    // TODO
  }
`,
    'ManagedGeometries.release',
  ),
  /  release\(material\) \{[\s\S]*?\n  \}\n/,
  `  // release(material) — отпустить программу материала (вызывается при material.dispose()):
  //  — у материала нет записи в this.byMaterial — выйти;
  //  — убрать материал из this.byMaterial; entry.usedTimes уменьшить на 1;
  //  — если больше никто программой не пользуется (usedTimes стал 0): deleteProgram и убрать запись из this.byKey по entry.key.
  release(material) {
    // TODO
  }
`,
  'ManagedPrograms.release',
);

const DISPOSE_SCENE = `
// ─── сцена задачи ───
const scene = new Scene();
const camera = new PerspectiveCamera(50, 1, 0.1, 50);
camera.position = [0, 0, 6];
`;

const DEMO_DISPOSE = `
{ // ── демо для превью (тесты его не видят) ──${FRAME}
  try {
    const renderer = new Renderer(gl);
    const crate = new Mesh(texturedBoxGeometry(1.2), texturedMaterial(checkerTexture(2, 8)));
    const cube = new Mesh(boxGeometry(0.8), litMaterial([0.3, 0.6, 1]));
    crate.position = [-1, 0, 0];
    cube.position = [1, 0, 0];
    scene.add(crate);
    scene.add(cube);
    let step = 0, verdict = null;
    const loop = (t) => {
      step++;
      crate.rotation = [t / 900, t / 700, 0];
      cube.rotation = [t / 800, t / 600, 0];
      if (step === 40) {                                  // через 40 кадров ящик «выбрасываем»: сначала из сцены, потом из видеопамяти
        scene.remove(crate);
        crate.geometry.dispose();
        crate.material.dispose();
        crate.material.uniforms.uMap.value.dispose();
        const counts = [renderer.geometries.map.size, renderer.programs.byKey.size, renderer.textures.map.size];
        verdict = counts.join() === '1,1,0';
        console.log('после dispose: геометрий ' + counts[0] + ', программ ' + counts[1] + ', текстур ' + counts[2] + ' (ждём 1, 1, 0)');
        console.log((verdict ? '✓ ' : '✗ ') + 'от ящика в видеопамяти ничего не осталось');
      }
      renderer.render(scene, camera);
      if (verdict !== null) showFrame(verdict);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  } catch (e) { showFrame(false, 'ошибка: ' + e.message); }
}`;

export const disposeTask = exercise({
  id: 'webgl-mini-three-dispose',
  title: '🔧 dispose: освободить буферы, VAO, программу и текстуру',
  level: 'S',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_DISPOSE,
  starter: `${GL}${MT_BASE_12}${MT_TEXTURE}${MT_SHAPES_13}${DISPOSE_STARTER_TEXTURES}${DISPOSE_STARTER_MANAGED}${MT_RENDERER_13}${DISPOSE_SCENE}`,
  solution: GL + MINI_THREE_13 + DISPOSE_SCENE,
  tests: `${TLIB}
const tMesh = (size = 1) => new Mesh(boxGeometry(size), litMaterial([1, 0.3, 0.2]));
const tFirstTexture = () => new Texture(new Uint8Array([255, 255, 255, 255,  255, 255, 255, 255,  255, 255, 255, 255,  255, 255, 255, 255]), 2, 2, 'nearest');

it('geometry.dispose(): удалены VAO и все три буфера куба, запись склада и кэш привязок очищены', () => {
  const r = new Renderer(gl), mesh = tMesh();
  scene.add(mesh);
  r.render(scene, camera);
  const entry = r.geometries.map.get(mesh.geometry);
  expect(r.state.vao).toBe(entry.vao);
  const from = glCalls().length;
  mesh.geometry.dispose();
  expect([tCount(from, 'deleteVertexArray'), tCount(from, 'deleteBuffer')]).toEqual([1, 3]);
  expect(r.geometries.map.size).toBe(0);
  expect(r.state.vao).toBe(null);
  scene.remove(mesh);
});

it('повторный dispose и dispose геометрии, которую ни разу не рисовали, — ни одного вызова gl', () => {
  const r = new Renderer(gl), mesh = tMesh(), unused = boxGeometry(1);
  scene.add(mesh);
  r.render(scene, camera);
  mesh.geometry.dispose();
  const from = glCalls().length;
  mesh.geometry.dispose();
  r.geometries.release(mesh.geometry);
  unused.dispose();
  expect(glCalls().length - from).toBe(0);
  scene.remove(mesh);
});

it('после dispose геометрию можно показать снова: создаётся заново, картинка верная', () => {
  const r = new Renderer(gl), mesh = tMesh();
  scene.add(mesh);
  r.render(scene, camera);
  mesh.geometry.dispose();
  const from = glCalls().length;
  r.render(scene, camera);
  expect([tCount(from, 'createVertexArray'), tCount(from, 'createBuffer')]).toEqual([1, 3]);
  expect(near(pixel(...tProject(camera, [0, 0, 0.5])), tLit([1, 0.3, 0.2]))).toBe(true);
  expect(glErrors()).toEqual([]);
  scene.remove(mesh);
});

it('dispose одной геометрии не трогает остальные', () => {
  const r = new Renderer(gl), a = tMesh(), b = new Mesh(boxGeometry(0.5), litMaterial([0.2, 0.9, 0.3]));
  b.position = [1.5, 0, 0];
  scene.add(a);
  scene.add(b);
  r.render(scene, camera);
  a.geometry.dispose();
  expect(r.geometries.map.size).toBe(1);
  expect(r.geometries.map.has(b.geometry)).toBe(true);
  r.render(scene, camera);                              // a создастся заново, b не пересоздаётся
  expect(near(pixel(...tProject(camera, [1.5, 0, 0.25])), tLit([0.2, 0.9, 0.3]))).toBe(true);
  scene.remove(a);
  scene.remove(b);
});

it('texture.dispose(): deleteTexture, запись склада и слот в кэше очищены; снова показать — новая текстура', () => {
  const r = new Renderer(gl), tex = tFirstTexture();
  const mesh = new Mesh(planeGeometry(2, 2), texturedMaterial(tex));
  scene.add(mesh);
  r.render(scene, camera);
  const first = r.textures.map.get(tex).glTexture;
  expect(r.textures.units[0]).toBe(first);
  const from = glCalls().length;
  tex.dispose();
  expect(tCount(from, 'deleteTexture')).toBe(1);
  expect(r.textures.map.size).toBe(0);
  expect(r.textures.units.includes(first)).toBe(false);
  tex.dispose();
  expect(tCount(from, 'deleteTexture')).toBe(1);
  r.render(scene, camera);
  expect(r.textures.map.get(tex).glTexture).not.toBe(first);
  expect(glErrors()).toEqual([]);
  scene.remove(mesh);
});

it('общая программа: material.dispose() удаляет её только вместе с последним материалом', () => {
  const r = new Renderer(gl), a = tMesh(), b = tMesh();
  b.position = [1.5, 0, 0];
  scene.add(a);
  scene.add(b);
  r.render(scene, camera);
  const entry = r.programs.byMaterial.get(a.material);
  expect([r.programs.byKey.size, entry.usedTimes]).toEqual([1, 2]);
  let from = glCalls().length;
  a.material.dispose();
  expect(tCount(from, 'deleteProgram')).toBe(0);
  expect([r.programs.byKey.size, entry.usedTimes]).toEqual([1, 1]);
  r.programs.release(a.material);                       // повторное освобождение того же материала не должно уменьшать счётчик
  expect(entry.usedTimes).toBe(1);
  from = glCalls().length;
  b.material.dispose();
  expect(tCount(from, 'deleteProgram')).toBe(1);
  expect(r.programs.byKey.size).toBe(0);
  scene.remove(a);
  scene.remove(b);
});

it('dispose материала с другой программой удаляет только её; после dispose материал компилируется заново', () => {
  const r = new Renderer(gl), a = tMesh(), c = new Mesh(boxGeometry(0.6), normalMaterial());
  c.position = [1.5, 0, 0];
  scene.add(a);
  scene.add(c);
  r.render(scene, camera);
  expect(r.programs.byKey.size).toBe(2);
  let from = glCalls().length;
  c.material.dispose();
  expect([tCount(from, 'deleteProgram'), r.programs.byKey.size]).toEqual([1, 1]);
  from = glCalls().length;
  r.render(scene, camera);
  expect([tCount(from, 'createProgram'), r.programs.byKey.size]).toEqual([1, 2]);
  expect(near(pixel(...tProject(camera, [1.5, 0, 0.3])), [128, 128, 255])).toBe(true);
  expect(glErrors()).toEqual([]);
  scene.remove(a);
  scene.remove(c);
});

it('цикл «создать → показать → dispose» 20 раз: на GPU остаётся не больше одной геометрии', () => {
  const r = new Renderer(gl), mesh = tMesh();
  scene.add(mesh);
  r.render(scene, camera);
  const buffers = tAlive('Buffer'), arrays = tAlive('VertexArray');
  for (let i = 0; i < 20; i++) {
    const old = mesh.geometry;
    mesh.geometry = boxGeometry(0.5 + i * 0.05);
    old.dispose();
    r.render(scene, camera);
  }
  expect(r.info.geometries).toBe(1);
  expect([tAlive('Buffer'), tAlive('VertexArray')]).toEqual([buffers, arrays]);
  scene.remove(mesh);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что принадлежит геометрии',
        text: 'В записи склада лежат VAO и список буферов — это всё, что `Geometries.get` создала для геометрии. Удаляем все: `deleteVertexArray` и `deleteBuffer` на каждый. Запись из `map` убираем — иначе следующий `get` вернёт удалённый VAO. И кэш привязок: если рендерер считает, что привязан этот VAO, при следующей смене он «пропустит» нужный `bindVertexArray`.',
        code: `release(geometry) {
  const entry = this.map.get(geometry);
  if (!entry) return;
  this.gl.deleteVertexArray(entry.vao);
  for (const buffer of entry.buffers) this.gl.deleteBuffer(buffer);
  this.map.delete(geometry);
  if (this.state.vao === entry.vao) this.state.vao = null;
}`,
      },
      {
        title: 'Программа — по счётчику',
        text: 'Одну программу делят все материалы с одинаковыми шейдерами (`usedTimes`, 39/12). `dispose` одного материала программу не трогает; удаляем её, когда счётчик дошёл до нуля. Запись из `byMaterial` убираем, чтобы повторный `dispose` не уменьшил счётчик ещё раз.',
        code: `release(material) {
  const entry = this.byMaterial.get(material);
  if (!entry) return;
  this.byMaterial.delete(material);
  if (--entry.usedTimes === 0) {
    this.gl.deleteProgram(entry.program);
    this.byKey.delete(entry.key);
  }
}`,
      },
      {
        title: 'Текстура и кэш слотов',
        text: '`deleteTexture` + убрать запись. Кэш слотов (`units`) не должен хранить удалённый `WebGLTexture`: пока он там лежит, JavaScript его не отпустит, а рендерер «помнит» слот как занятый.',
        code: `release(texture) {
  const entry = this.map.get(texture);
  if (!entry) return;
  this.gl.deleteTexture(entry.glTexture);
  this.map.delete(texture);
  for (let i = 0; i < this.units.length; i++) if (this.units[i] === entry.glTexture) this.units[i] = null;
}`,
      },
    ],
    mistakes: [
      'Удалить буферы, но не VAO (или наоборот): объекты видеопамяти остаются, а в журнале — ни одной ошибки.',
      'Не убрать запись из `map`/`byKey`: следующий кадр возьмёт из склада уже удалённый объект — `INVALID_OPERATION` или пустой экран.',
      'Удалять программу при каждом `material.dispose()`: программу используют другие материалы, они вдруг рисуются чёрными (а на деле — не рисуются).',
      'Считать, что `scene.remove(mesh)` освободит память: объект ушёл из сцены, а на GPU всё лежит, пока не вызван `dispose`.',
    ],
  },
  hints: [
    '`entry.buffers` — массив: `for (const buffer of entry.buffers) gl.deleteBuffer(buffer)`.',
    'Для программы нужны `usedTimes` и `key` из записи: `--entry.usedTimes === 0`.',
    'Первая строка каждого `release` — «если записи нет, выйти»: так повторный `dispose` ничего не ломает.',
  ],
});

// ───────────────────────── задача 5: утечка ─────────────────────────

const LEAK_SCENE = `
// ─── сцена ─── куб «дышит»: каждые 5 кадров его форма пересчитывается и мы создаём геометрию нового размера
const scene = new Scene();
const camera = new PerspectiveCamera(50, 1, 0.1, 50);
camera.position = [0, 0, 6];
const mesh = new Mesh(boxGeometry(1), litMaterial([1, 0.4, 0.2]));
scene.add(mesh);
const renderer = new Renderer(gl);

let step = 0;
const sizeAt = (k) => 1 + 0.5 * Math.sin(k);

function frame() {
  step++;
  if (step % 5 === 0) {
    mesh.geometry = boxGeometry(sizeAt(step / 5));
  }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`;

const DEMO_LEAK = `
{ // ── демо для превью (тесты его не видят) ──
  // Полоса внизу — сколько геометрий живёт в видеопамяти (2 пикселя на каждую): у верной сцены она не растёт.
  let lastLog = -1;
  function watch(time) {
    const alive = renderer.geometries.map.size;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, 0, Math.min(gl.drawingBufferWidth, alive * 2), 4);
    gl.clearColor(alive > 2 ? 0.95 : 0.2, alive > 2 ? 0.25 : 0.8, alive > 2 ? 0.2 : 0.35, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.disable(gl.SCISSOR_TEST);
    if (Math.floor(time / 1000) !== lastLog) {
      lastLog = Math.floor(time / 1000);
      console.log('t = ' + lastLog + ' с: геометрий на GPU ' + alive + (alive > 2 ? ' — растёт' : ''));
    }
    requestAnimationFrame(watch);
  }
  requestAnimationFrame(watch);
}`;

export const leakBug = exercise({
  id: 'webgl-mini-three-leak-bug',
  title: '🐞 Память видеокарты растёт, хотя на сцене один куб',
  level: 'M',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_LEAK,
  starter: `${GL}${MINI_THREE_13}
// Баг-репорт: «Анимация "дышащего" куба работает, но через десять минут вкладка начинает тормозить, а потом холст
// пропадает с сообщением про потерю контекста. На сцене всегда один меш. Spector.js показывает тысячи буферов».
// Найди и исправь ошибку в сцене ниже. Библиотека mini-three выше — верная.
${LEAK_SCENE}`,
  solution: `${GL}${MINI_THREE_13}
${LEAK_SCENE.replace(
    '    mesh.geometry = boxGeometry(sizeAt(step / 5));\n',
    '    const old = mesh.geometry;\n    mesh.geometry = boxGeometry(sizeAt(step / 5));\n    old.dispose();                      // старую форму — из видеопамяти\n',
  )}`,
  tests: `${TLIB}
const tHalf = () => Math.abs(mesh.geometry.attributes.position.array[0]);   // половина стороны текущего куба

it('через 60 кадров (12 пересозданий) на GPU живёт один куб: 3 буфера, 1 VAO, одна запись в складе', async () => {
  await frames(60);
  expect(step).toBe(60);
  expect(tAlive('Buffer')).toBe(3);
  expect(tAlive('VertexArray')).toBe(1);
  expect(renderer.info.geometries).toBe(1);
});

it('геометрия не пересоздаётся без нужды: ровно три буфера на каждую из 13 форм', async () => {
  expect(glCalls('createBuffer').length).toBe(3 * (Math.floor(step / 5) + 1));
  await frames(7);
  expect(glCalls('createBuffer').length).toBe(3 * (Math.floor(step / 5) + 1));
  expect(glErrors()).toEqual([]);
});

it('картинка соответствует текущему размеру куба', async () => {
  await frames(3);
  const h = tHalf();
  expect(near(pixel(...tProject(camera, [0.8 * h, 0, h])), tLit([1, 0.4, 0.2]))).toBe(true);
  expect(near(pixel(...tProject(camera, [1.5 * h, 0, h])), [20, 23, 36])).toBe(true);
});

it('утечки нет и дальше: ещё 100 кадров — живых буферов по-прежнему три', async () => {
  await frames(100);
  expect(tAlive('Buffer')).toBe(3);
  expect(tAlive('VertexArray')).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что происходит при замене геометрии',
        text: 'Каждые 5 кадров в `mesh.geometry` кладётся новая `boxGeometry`. Новая геометрия при первом показе получает свои VAO и три буфера (`Geometries.get`). А старая? Из сцены она ушла, но рендерер держит её запись в `map` и все её объекты видеопамяти — до `dispose`. Через 12 замен на GPU 13 кубов, через 10 минут (при 60 кадрах в секунду) — тысячи.',
      },
      {
        title: 'Почему «сборщик мусора» не помогает',
        text: 'В JavaScript от старого `Geometry` никто не отказывался: на неё ссылается `Map` склада. Даже если бы не ссылался — освобождение памяти видеокарты сборщик мусора браузера делает когда-нибудь и без гарантий. Поэтому в Three.js и в mini-three освобождают явно: `geometry.dispose()`.',
      },
      {
        title: 'Исправление',
        text: 'Перед заменой запомнить старую геометрию и после замены вызвать у неё `dispose()`. Порядок важен: сначала новая в меш, потом `dispose` старой — иначе при вызове между этими строками рендерер мог бы нарисовать «освобождённую» геометрию (в mini-three она бы пересоздалась, но это лишняя работа). Ещё лучше: если форма — всего лишь размер, не пересоздавать геометрию, а менять `mesh.scale`.',
        code: `if (step % 5 === 0) {
  const old = mesh.geometry;
  mesh.geometry = boxGeometry(sizeAt(step / 5));
  old.dispose();
}`,
      },
    ],
    mistakes: [
      'Вызвать `dispose()` у новой геометрии (или у `mesh.geometry` после замены): на GPU остаётся старая, а новая пересоздаётся каждый кадр.',
      '`dispose()` каждый кадр «на всякий случай»: утечки нет, но буферы создаются и удаляются 60 раз в секунду.',
      'Удалить меш из сцены (`scene.remove`) и считать, что память свободна: пока не вызван `dispose` у геометрии, материала и текстур, всё лежит на GPU.',
    ],
  },
  hints: [
    'Сколько буферов живёт на GPU после каждой замены? Что должно случиться со старой геометрией?',
    'У `Geometry` есть метод `dispose()` — его слушает склад рендерера.',
  ],
});

// ───────────────────────── песочницы ─────────────────────────

export const featuresPlay = playground({
  id: 'webgl-mini-three-features-play',
  title: 'mini-three с текстурой, стеклом и размером: ящик, два стекла, ресайз раз в три секунды',
  env: 'webgl',
  size: [320, 200],
  code: `${GL}${MINI_THREE_13}
// ─── сцена ─── (вся библиотека выше; журнал: кадр 0 — подготовка, кадры 1–2 — обычные)
const scene = new Scene();
const camera = new PerspectiveCamera(45, canvas.width / canvas.height, 0.1, 50);
camera.position = [0, 1.5, 6];
camera.rotation = [-0.22, 0, 0];

const crate = new Mesh(texturedBoxGeometry(1.6), texturedMaterial(checkerTexture(4, 8)));   // 32 × 32 пикселя, шашечки
const floor = new Mesh(planeGeometry(8, 8), litMaterial([0.35, 0.4, 0.5]));
floor.rotation = [-Math.PI / 2, 0, 0];
floor.position = [0, -1, 0];
const glassA = new Mesh(planeGeometry(2.2, 2.2), glassMaterial([0.2, 1, 0.4], 0.45));     // дальнее стекло
glassA.position = [-0.6, 0, 1.4];
const glassB = new Mesh(planeGeometry(2.2, 2.2), glassMaterial([1, 0.3, 0.3], 0.45));     // ближнее стекло
glassB.position = [0.6, 0, 2.4];
scene.add(glassB);                         // порядок добавления «неправильный» — рендерер расставит по расстоянию
scene.add(glassA);
scene.add(floor);
scene.add(crate);

const renderer = new Renderer(gl);
// renderer.sortObjects = false;           // попробуй: цвета в пересечении стёкол поменяются местами

let w = 320, h = 200;
function frame(t) {
  crate.rotation = [t / 1500, t / 1100, 0];
  if (renderer.info.frame % 180 === 90) {  // раз в три секунды меняем размер: буфер, viewport и форма кадра — вместе
    w = w === 320 ? 200 : 320;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    console.log('буфер ' + canvas.width + ' × ' + canvas.height);
  }
  renderer.render(scene, camera);
  if (renderer.info.frame <= 2) {
    console.log('кадр ' + renderer.info.frame + ': draw call ' + renderer.info.calls + ', программ ' + renderer.info.programs +
      ', геометрий ' + renderer.info.geometries + ', текстур ' + renderer.info.textures);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const leakPlay = playground({
  id: 'webgl-mini-three-leak-play',
  title: 'Утечка и dispose: счётчик геометрий в складе рендерера',
  env: 'webgl',
  size: [200, 200],
  code: `${GL}${MINI_THREE_13}
// ─── сцена ─── каждые 10 кадров форма куба пересоздаётся
const scene = new Scene();
const camera = new PerspectiveCamera(45, 1, 0.1, 50);
camera.position = [0, 0, 6];
const mesh = new Mesh(boxGeometry(1), normalMaterial());
scene.add(mesh);
const renderer = new Renderer(gl);

let step = 0;
function frame() {
  step++;
  mesh.rotation = [step / 40, step / 55, 0];
  if (step % 10 === 0) {
    const old = mesh.geometry;
    mesh.geometry = boxGeometry(0.8 + 0.5 * Math.abs(Math.sin(step / 10)));
    // old.dispose();                      // раскомментируй и сравни числа в консоли (и «вызовов gl за кадр» вверху)
  }
  renderer.render(scene, camera);
  if (step % 50 === 0) console.log('кадр ' + step + ': геометрий в складе ' + renderer.info.geometries + ' (VAO и по три буфера на каждую)');
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

// ───────────────────────── квизы ─────────────────────────

export const slotQuiz = quiz({
  id: 'webgl-mini-three-slot-quiz',
  level: 'S',
  question:
    'Две программы A и B берут текстуру из слота 0. Порядок рисования без сортировки: объект 1 (программа A, текстура X), объект 2 (программа B, текстура Y), объект 3 (программа A, текстура X). Рендерер ведёт учёт «в программе A уже лежат значения материала объекта 1», как `holds` в уроке 12, и привязки текстур не проверяет. Что нарисуется у объекта 3 и почему?',
  options: [
    {
      text: 'Текстура Y: значение uniform в программе A осталось (слот 0), но сам слот 0 теперь занят текстурой Y',
      correct: true,
      explain:
        'В uniform sampler2D лежит только номер слота, а привязка текстуры к слоту — состояние контекста, общее для всех программ. `holds` сообщает «материал в A тот же» и привязку пропускает. Поэтому в `renderList` привязки делаются перед каждым объектом, а лишние вызовы отсекает кэш слотов внутри `Textures`.',
    },
    { text: 'Текстура X: у программы A свои значения uniform, в том числе и слот', explain: 'Номер слота — да, он лежит в программе. Но сама текстура в слоте — в контексте, а не в программе A.' },
    { text: 'Ошибка `INVALID_OPERATION`: нельзя использовать один слот в двух программах', explain: 'Можно: слоты общие, программы по очереди читают из них то, что привязано в момент draw call.' },
  ],
});

export const transparentOrderQuiz = quiz({
  id: 'webgl-mini-three-transparent-order-quiz',
  level: 'M',
  question:
    'Красное стекло (α = 0.5) ближе к камере, зелёное (α = 0.5) дальше, за ними белая стена. Зачем сначала рисуют всё непрозрачное и только потом прозрачное — и именно от дальнего к ближнему? Выбери все верные утверждения.',
  options: [
    {
      text: 'Смешивание берёт то, что уже лежит на экране: стена нужна «под» стёклами раньше них',
      correct: true,
      explain: 'Формула `src · α + dst · (1 − α)` читает `dst` — текущий цвет пикселя. Нарисованная после стекла стена с `α = 1` просто затрёт его.',
    },
    {
      text: 'От дальнего к ближнему: каждое следующее стекло смешивается с уже накопленным цветом, как слои краски',
      correct: true,
      explain: 'Белая стена (1, 1, 1) → зелёное (0.5, 1, 0.5) → красное (0.75, 0.5, 0.25). Обратный порядок даёт (0.5, 0.75, 0.25): итог зависит от порядка.',
    },
    {
      text: 'Прозрачные сортируют по программе и материалу, как непрозрачные, — это быстрее',
      explain: 'Скорость тут вторична: порядок прозрачных меняет картинку, поэтому только по расстоянию (в Three.js — `reversePainterSortStable`).',
    },
    {
      text: 'Если включить запись глубины для стёкол, порядок станет не важен',
      explain: 'Наоборот: стекло с записью глубины закрывает всё, что дальше, и дальнее стекло, нарисованное позже, не смешивается вовсе (глубина отсекает его). Поэтому прозрачный проход глубину проверяет, но не пишет.',
    },
  ],
});

export const disposeQuiz = quiz({
  id: 'webgl-mini-three-dispose-quiz',
  level: 'M',
  question:
    'Меш с геометрией, материалом (шейдеры уникальные) и текстурой убрали из сцены (`scene.remove(mesh)`) и обнулили переменную (`mesh = null`). Что освободилось в видеопамяти?',
  options: [
    {
      text: 'Ничего: рендерер хранит записи в своих складах, а объекты видеопамяти освобождают только `geometry.dispose()`, `material.dispose()` и `texture.dispose()`',
      correct: true,
      explain: 'Склад держит ссылки на все созданные объекты и выдаёт их по запросу. Пока он про них «не знает», что они не нужны, они живут. Освобождение GPU сборщиком мусора — по спецификации «когда-нибудь», на это рассчитывать нельзя.',
    },
    { text: 'Всё: у `mesh` больше нет ссылок, сборщик мусора заберёт и буферы с текстурой', explain: 'Сборщик освобождает JavaScript-объекты. WebGL-объекты видеопамяти им не принадлежат, а склад рендерера на них ссылается.' },
    { text: 'Буферы и VAO — да, текстура — нет', explain: 'Нет различия: ничего из GPU-объектов автоматически не удаляется.' },
    { text: 'Только программа — она общая и удаляется по счётчику', explain: 'Счётчик `usedTimes` уменьшается только при `material.dispose()`.' },
  ],
});
