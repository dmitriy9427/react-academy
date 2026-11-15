import { exercise, playground, quiz } from '../../src/data/types';

export const cpuBoundQuiz = quiz({
  id: 'three-perf-cpu-bound-quiz',
  level: 'M',
  question: 'Лес из 5 000 деревьев: каждое — свой Mesh с одной и той же геометрией (300 треугольников) и одним общим материалом. На телефоне 25 кадров в секунду. В профиле: `renderer.render` занимает 30 мс на главном потоке, GPU половину кадра простаивает. Что из этого заметно поможет? (несколько ответов)',
  options: [
    { text: 'Заменить 5 000 мешей одним InstancedMesh', correct: true, explain: '5 000 вызовов отрисовки превратятся в один. Узкое место — CPU: на каждый вызов three проверяет пирамиду видимости, пересчитывает `modelViewMatrix`, загружает uniform-ы и зовёт `gl.drawElements`, а драйвер проверяет состояние. Один вызов на 5 000 экземпляров убирает почти всю эту работу.' },
    { text: 'BatchedMesh, если деревья трёх разных видов', correct: true, explain: 'Разные геометрии в одном буфере — одна команда `multiDrawArrays` и одна запись в `renderer.info.render.calls`. Плюс отсечение по каждому дереву.' },
    { text: 'Упростить модель дерева до 100 треугольников', explain: '1,5 млн треугольников для GPU телефона — посильно, и он и так простаивает. Время уходит на CPU — на подготовку вызовов, и их число от упрощения модели не меняется.' },
    { text: 'Понизить pixel ratio с 3 до 1,5', explain: 'Это разгружает GPU (в 4 раза меньше пикселей), но GPU здесь не узкое место. Кадр всё равно ждёт 30 мс подготовки на CPU.' },
    { text: 'Дать каждому дереву свой экземпляр материала, чтобы шейдер компилировался параллельно', explain: 'Материалы одного типа с одинаковыми настройками делят одну программу, компиляции не прибавится. А вызовов останется 5 000, только добавятся переключения uniform-ов.' },
  ],
});

export const staleBoundsQuiz = quiz({
  id: 'three-perf-stale-bounds-quiz',
  level: 'M',
  question: 'Частицы — InstancedMesh, каждый кадр позиции обновляются через `setMatrixAt` и `instanceMatrix.needsUpdate = true`. Через несколько секунд, когда облако разлетелось, частицы целыми пачками исчезают, если повернуть камеру. Почему?',
  options: [
    { text: 'Ограничивающая сфера InstancedMesh посчитана один раз — при первом рендере — и описывает облако в начальном положении. Отсечение по ней решает, что меш вне кадра', correct: true, explain: '`Frustum.intersectsObject` вызывает `computeBoundingSphere()`, только если `boundingSphere === null`. После перемещения экземпляров сферу нужно пересчитать (`mesh.computeBoundingSphere()`) или отключить отсечение (`frustumCulled = false`), если облако занимает весь экран.' },
    { text: 'В instanceMatrix не хватает места: нужно создать InstancedMesh с запасом', explain: 'Нехватка места дала бы ошибку при `setMatrixAt` за пределом, а не исчезновение при повороте камеры.' },
    { text: 'GPU отбрасывает экземпляры, которые вышли за far камеры', explain: 'Отсечение по far действительно есть, но оно режет отдельные треугольники, а не «пачками» весь набор при повороте.' },
    { text: 'Нужно вызывать `geometry.computeBoundingSphere()` у общей геометрии', explain: 'У InstancedMesh своя сфера (`mesh.boundingSphere`), охватывающая все экземпляры. Сфера геометрии описывает одну частицу и от перемещения экземпляров не меняется.' },
  ],
});

export const infoQuiz = quiz({
  id: 'three-perf-info-quiz',
  level: 'M',
  question: 'После подключения EffectComposer (RenderPass + UnrealBloomPass + OutputPass) счётчик `renderer.info.render.calls` в углу экрана показывает 1, хотя в сцене 300 мешей. Что происходит?',
  options: [
    { text: 'Каждый вызов renderer.render обнуляет счётчики (info.autoReset = true). Последним рисовался полноэкранный треугольник OutputPass — его и видно', correct: true, explain: 'Композер зовёт `renderer.render` на каждый проход. Чтобы считать кадр целиком: `renderer.info.autoReset = false` и `renderer.info.reset()` в начале каждого кадра.' },
    { text: 'RenderPass объединяет всю сцену в один вызов', explain: 'RenderPass просто зовёт `renderer.render(scene, camera)` в свою цель — те же 300 вызовов.' },
    { text: 'Счётчик считает только вызовы в canvas, а не в render target', explain: 'Счётчик считает все `gl.draw*`, куда бы ни шёл вывод. Беда в обнулении.' },
  ],
});

export const disposeQuiz = quiz({
  id: 'three-perf-dispose-quiz',
  level: 'M',
  question: 'Что после этого кода всё ещё занимает память GPU?',
  code: `const tex = await new THREE.TextureLoader().loadAsync('/wood.jpg');
const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ map: tex }));
scene.add(mesh);
renderer.render(scene, camera);

scene.remove(mesh);
mesh.geometry.dispose();
mesh.material.dispose();`,
  options: [
    { text: 'Текстура tex: material.dispose() не освобождает текстуры материала', correct: true, explain: '`Material.dispose` только сообщает рендереру «освободи программу и данные этого материала». Текстура — отдельный ресурс, её могут делить другие материалы, поэтому нужно `tex.dispose()`. `renderer.info.memory.textures` останется 1.' },
    { text: 'Ничего: всё освобождено', explain: 'Геометрия и материал — да, текстура — нет.' },
    { text: 'Геометрия: scene.remove нужно вызывать после dispose', explain: 'Порядок не важен: `dispose` сразу отдаёт буферы, `remove` только вынимает объект из графа.' },
    { text: 'Шейдерная программа всегда остаётся до renderer.dispose()', explain: 'Программа освобождается, когда её перестаёт использовать последний материал: у каждой программы счётчик пользователей (`usedTimes`).' },
  ],
});

export const chooseLod = exercise({
  id: 'three-perf-choose-lod',
  title: 'Выбор уровня LOD с гистерезисом',
  level: 'J',
  env: 'react',
  starter: `
// chooseLod(levels, distance, current) -> номер уровня
//   levels — [{ distance, hysteresis }] по возрастанию distance, как lod.levels (у levels[0] distance = 0);
//   distance — расстояние от камеры до объекта (three делит его ещё на camera.zoom);
//   current — номер уровня, который показан сейчас.
// Правило THREE.LOD.update:
//   идём по уровням с i = 1; порог уровня i — levels[i].distance,
//   но если уровень i показан сейчас (i === current), порог меньше на долю hysteresis: d·(1 − hysteresis);
//   пока distance ≥ порога — переходим на уровень i; на первом непройденном пороге останавливаемся.
export function chooseLod(levels, distance, current) {
  return 0;
}
`,
  solution: `
export function chooseLod(levels, distance, current) {
  let i = 1;
  for (; i < levels.length; i++) {
    let threshold = levels[i].distance;
    // уровень, который уже показан, держится до чуть меньшего расстояния
    if (i === current) threshold -= threshold * levels[i].hysteresis;
    if (distance < threshold) break;
  }
  return i - 1;
}
`,
  tests: `
import * as THREE from 'three';

const levels = [
  { distance: 0, hysteresis: 0 },
  { distance: 10, hysteresis: 0.2 },
  { distance: 30, hysteresis: 0.1 },
];

// настоящий THREE.LOD с теми же уровнями; current — какой уровень был виден в прошлом кадре
function real(distance, current) {
  const lod = new THREE.LOD();
  levels.forEach((l) => lod.addLevel(new THREE.Object3D(), l.distance, l.hysteresis));
  lod.levels.forEach((l, i) => (l.object.visible = i === current));
  const cam = new THREE.PerspectiveCamera();
  cam.position.set(0, 0, distance);
  cam.updateMatrixWorld();
  lod.updateMatrixWorld();
  lod.update(cam);
  return lod.getCurrentLevel();
}

it('без гистерезиса: пороги 10 и 30', () => {
  expect(chooseLod(levels, 5, 0)).toBe(0);
  expect(chooseLod(levels, 10, 0)).toBe(1);
  expect(chooseLod(levels, 29.9, 0)).toBe(1);
  expect(chooseLod(levels, 30, 0)).toBe(2);
  expect(chooseLod(levels, 500, 0)).toBe(2);
});

it('показанный уровень держится до distance·(1 − hysteresis)', () => {
  expect(chooseLod(levels, 9, 1)).toBe(1); // 10·0.8 = 8 — ещё уровень 1
  expect(chooseLod(levels, 7.9, 1)).toBe(0);
  expect(chooseLod(levels, 28, 2)).toBe(2); // 30·0.9 = 27
  expect(chooseLod(levels, 26.9, 2)).toBe(1);
});

it('гистерезис чужого уровня не действует', () => {
  expect(chooseLod(levels, 9, 0)).toBe(0);
  expect(chooseLod(levels, 28, 1)).toBe(1);
});

it('совпадает с THREE.LOD.update на сетке расстояний', () => {
  for (let current = 0; current < 3; current++) {
    for (let d = 0; d <= 40; d += 0.5) expect(chooseLod(levels, d, current)).toBe(real(d, current));
  }
});

it('один уровень — всегда 0', () => {
  expect(chooseLod([{ distance: 0, hysteresis: 0 }], 100, 0)).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем гистерезис', text: 'Без него объект на границе 10 м дёргается: камера покачивается на 9,99…10,01 м, и каждый кадр меняется модель — глаз видит мигание. Гистерезис — «зона прилипания»: перейти на дальний уровень можно на 10 м, а вернуться — только ближе 8 м.' },
      { title: 'Порог показанного уровня', text: 'В three гистерезис применяется к уровню, который сейчас виден: его порог уменьшается на долю `hysteresis`. Значит, уйти с него назад труднее, а прийти на него — как обычно.', code: `let threshold = levels[i].distance;
if (i === current) threshold -= threshold * levels[i].hysteresis;` },
      { title: 'Проход по порогам', text: 'Уровни отсортированы по расстоянию (`addLevel` вставляет на место). Идём от первого порога, пока дотягиваемся; ответ — последний пройденный уровень.', code: `for (; i < levels.length; i++) {
  if (distance < threshold) break;
}
return i - 1;` },
    ],
    mistakes: [
      'Применять гистерезис ко всем уровням: тогда порог сдвигается и при приближении, и при удалении — зона прилипания исчезает.',
      'Увеличивать порог вместо уменьшения: «держаться» начнёт ближний уровень, а не показанный.',
      'Сравнивать `distance > threshold` вместо `≥`: на ровно 10 м three уже показывает уровень 1.',
    ],
  },
  hints: [
    'Цикл с `i = 1` до `levels.length`, ответ `i − 1`.',
    'Порог уменьшается только при `i === current`.',
  ],
});

export const fillInstances = exercise({
  id: 'three-perf-fill-instances',
  title: 'Заполнить InstancedMesh: матрицы, цвета, границы',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// fillInstances(mesh, items) -> mesh
//   mesh — THREE.InstancedMesh, созданный с запасом: new THREE.InstancedMesh(geometry, material, capacity);
//   items — [{ position: [x, y, z], rotationY, scale, color }]; color — 0xrrggbb или '#rrggbb'.
// 1. items длиннее запаса (mesh.instanceMatrix.count) — бросить RangeError.
// 2. Для каждого i: матрица из позиции, поворота вокруг оси y на rotationY (радианы) и одинакового
//    по всем осям масштаба scale → mesh.setMatrixAt(i, …); цвет → mesh.setColorAt(i, …).
// 3. Рисовать только заполненные: mesh.count = items.length.
// 4. Сообщить three, что буферы матриц и цветов изменились.
// 5. Пересчитать ограничивающую сферу всего набора — иначе отсечение будет работать по старой.
export function fillInstances(mesh, items) {
  return mesh;
}
`,
  solution: `
import * as THREE from 'three';

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const Y = new THREE.Vector3(0, 1, 0);

export function fillInstances(mesh, items) {
  if (items.length > mesh.instanceMatrix.count) {
    throw new RangeError('items: ' + items.length + ', capacity: ' + mesh.instanceMatrix.count);
  }
  items.forEach((it, i) => {
    _p.fromArray(it.position);
    _q.setFromAxisAngle(Y, it.rotationY);
    _s.setScalar(it.scale);
    mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    mesh.setColorAt(i, _c.set(it.color));
  });
  mesh.count = items.length;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}
`,
  tests: `
import * as THREE from 'three';

const make = (cap = 10) => new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), cap);
const items = [
  { position: [1, 2, 3], rotationY: 0.5, scale: 2, color: 0xff0000 },
  { position: [-4, 0, 1], rotationY: -1.2, scale: 0.5, color: '#00ff80' },
  { position: [0, 5, 0], rotationY: Math.PI, scale: 1, color: 0x123456 },
];

it('матрицы — compose(позиция, поворот вокруг y, масштаб)', () => {
  const mesh = fillInstances(make(), items);
  items.forEach((it, i) => {
    const want = new THREE.Matrix4().compose(
      new THREE.Vector3(...it.position),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.rotationY),
      new THREE.Vector3(it.scale, it.scale, it.scale),
    );
    const got = new THREE.Matrix4();
    mesh.getMatrixAt(i, got);
    got.elements.forEach((v, k) => expect(v).toBeCloseTo(want.elements[k], 5));
  });
});

it('цвета экземпляров', () => {
  const mesh = fillInstances(make(), items);
  items.forEach((it, i) => {
    const c = new THREE.Color();
    mesh.getColorAt(i, c);
    const want = new THREE.Color(it.color);
    expect(c.r).toBeCloseTo(want.r, 5);
    expect(c.g).toBeCloseTo(want.g, 5);
    expect(c.b).toBeCloseTo(want.b, 5);
  });
});

it('count — только заполненные; возвращает тот же меш', () => {
  const mesh = make(10);
  expect(fillInstances(mesh, items)).toBe(mesh);
  expect(mesh.count).toBe(3);
});

it('буферы помечены к загрузке', () => {
  const mesh = make();
  const v = mesh.instanceMatrix.version;
  fillInstances(mesh, items);
  expect(mesh.instanceMatrix.version).toBeGreaterThan(v);
  expect(mesh.instanceColor.version).toBeGreaterThan(0);
});

it('сфера пересчитана после переезда экземпляров', () => {
  const mesh = make();
  fillInstances(mesh, items);
  // так делает отсечение при первом рендере
  if (mesh.boundingSphere === null) mesh.computeBoundingSphere();
  const far = [{ position: [100, 0, 0], rotationY: 0, scale: 1, color: 0xffffff }];
  fillInstances(mesh, far);
  expect(mesh.boundingSphere.containsPoint(new THREE.Vector3(100, 0, 0))).toBe(true);
  expect(mesh.boundingSphere.containsPoint(new THREE.Vector3(1, 2, 3))).toBe(false);
});

it('больше запаса — RangeError', () => {
  expect(() => fillInstances(make(2), items)).toThrow(RangeError);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что хранит InstancedMesh', text: 'Одна геометрия и один материал плюс атрибут `instanceMatrix` — 16 чисел на экземпляр — и необязательный `instanceColor` — 3 числа. Шейдер берёт матрицу «своего» экземпляра по номеру (`gl_InstanceID`), а рисуется всё одним вызовом.' },
      { title: 'Матрица из трёх частей', text: '`compose` собирает матрицу «масштаб, потом поворот, потом сдвиг» — как у обычного Object3D (37/04). Временные объекты лучше создать один раз вне цикла: при тысячах экземпляров каждый кадр `new Matrix4()` нагружает сборщик мусора.', code: `_p.fromArray(it.position);
_q.setFromAxisAngle(Y, it.rotationY);
_s.setScalar(it.scale);
mesh.setMatrixAt(i, _m.compose(_p, _q, _s));` },
      { title: 'Цвет', text: '`setColorAt` при первом вызове сам создаёт `instanceColor`. `Color.set` понимает и число, и строку `#rrggbb` и переводит цвет в линейное пространство (40/04).', code: `mesh.setColorAt(i, _c.set(it.color));` },
      { title: 'Сказать three об изменениях', text: '`setMatrixAt` только пишет числа в массив JS. На GPU они уйдут, когда версия атрибута вырастет: `needsUpdate = true`. `count` ограничивает число рисуемых экземпляров, не трогая запас.', code: `mesh.count = items.length;
mesh.instanceMatrix.needsUpdate = true;
if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;` },
      { title: 'Границы', text: 'Отсечение смотрит на `mesh.boundingSphere`, а её three считает сам только один раз — если она `null`. Сдвинули экземпляры — пересчитайте, иначе набор пропадает у края экрана.', code: `mesh.computeBoundingSphere();` },
    ],
    mistakes: [
      'Забыть `instanceMatrix.needsUpdate = true`: на экране старые позиции, хотя `getMatrixAt` возвращает новые.',
      'Не пересчитать сферу: экземпляры, уехавшие далеко от начального положения, исчезают при повороте камеры.',
      'Создавать `new Matrix4()` на каждый экземпляр в кадре — паузы сборщика мусора.',
      'Пересоздавать InstancedMesh, когда число экземпляров меняется: дешевле создать с запасом и менять `count`.',
    ],
  },
  hints: [
    'Запас — `mesh.instanceMatrix.count`.',
    '`new THREE.Matrix4().compose(position, quaternion, scale)`, кватернион — `setFromAxisAngle(new Vector3(0, 1, 0), angle)`.',
    'В конце: `count`, два `needsUpdate`, `computeBoundingSphere()`.',
  ],
});

export const estimateDrawCalls = exercise({
  id: 'three-perf-estimate-draw-calls',
  title: 'Предсказать renderer.info.render.calls',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// estimateDrawCalls(scene, camera, { shadows = true } = {}) -> { shadow, main, calls }
// Сколько вызовов отрисовки насчитает WebGLRenderer r187 за один render(scene, camera).
// matrixWorld всех объектов и камеры уже обновлены.
//
// Основной проход:
//   - только видимые объекты: visible = false у узла выключает всё его поддерево;
//   - считаются меши (object.isMesh — это и InstancedMesh);
//   - если object.frustumCulled и меш не пересекает пирамиду камеры — 0
//     (THREE.Frustum из camera.projectionMatrix × camera.matrixWorldInverse, frustum.intersectsObject(object));
//   - материал — массив: по вызову на каждую группу geometry.groups, у которой материал есть и он visible;
//     один материал: 1 вызов, если material.visible;
//   - прозрачный двусторонний (transparent && side === THREE.DoubleSide && !forceSinglePass) — 2 вызова
//     на каждый такой материал (сначала задние грани, потом передние);
//   - InstancedMesh с count === 0 — 0 вызовов.
// Проход теней (если shadows): для каждого видимого источника с castShadow — проходов 6 у PointLight,
//   1 у остальных; в каждом проходе каждый видимый меш с castShadow даёт по вызову на группу (или 1),
//   удвоения у прозрачных нет; камеру тени не учитываем — считаем, что в её кадр попадает всё.
export function estimateDrawCalls(scene, camera, { shadows = true } = {}) {
  return { shadow: 0, main: 0, calls: 0 };
}
`,
  solution: `
import * as THREE from 'three';

// сколько вызовов даёт один материал и признак «удваивать ли» в основном проходе
function perMaterial(m, main) {
  if (!m || !m.visible) return 0;
  if (main && m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass) return 2;
  return 1;
}

function meshCalls(mesh, main) {
  if (mesh.isInstancedMesh && mesh.count === 0) return 0;
  const mat = mesh.material;
  if (Array.isArray(mat)) {
    return mesh.geometry.groups.reduce((s, g) => s + perMaterial(mat[g.materialIndex], main), 0);
  }
  return perMaterial(mat, main);
}

export function estimateDrawCalls(scene, camera, { shadows = true } = {}) {
  const frustum = new THREE.Frustum().setFromProjectionMatrix(
    new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  const meshes = [];
  const lights = [];
  scene.traverseVisible((o) => {
    if (o.isMesh) meshes.push(o);
    if (o.isLight && o.castShadow) lights.push(o);
  });

  let main = 0;
  for (const m of meshes) {
    if (m.frustumCulled && !frustum.intersectsObject(m)) continue;
    main += meshCalls(m, true);
  }

  let shadow = 0;
  if (shadows) {
    const perPass = meshes.filter((m) => m.castShadow).reduce((s, m) => s + meshCalls(m, false), 0);
    for (const l of lights) shadow += (l.isPointLight ? 6 : 1) * perPass;
  }
  return { shadow, main, calls: shadow + main };
}
`,
  tests: `
import * as THREE from 'three';

function cam() {
  const c = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  c.position.set(0, 0, 10);
  c.updateMatrixWorld();
  return c;
}
const box = new THREE.BoxGeometry();
const std = (o) => new THREE.MeshStandardMaterial(o);
function ready(scene) {
  scene.updateMatrixWorld();
  return scene;
}

// ожидания ниже сняты с настоящего WebGLRenderer r187 (renderer.info.render.calls) в браузере
it('обычные меши и отсечение', () => {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(box, std()));
  const far = new THREE.Mesh(box, std());
  far.position.set(100, 0, 0);
  s.add(far);
  expect(estimateDrawCalls(ready(s), cam())).toEqual({ shadow: 0, main: 1, calls: 1 });
  far.frustumCulled = false;
  expect(estimateDrawCalls(s, cam()).main).toBe(2);
});

it('массив материалов — по вызову на группу', () => {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(box, [0, 1, 2, 3, 4, 5].map(() => std())));
  expect(estimateDrawCalls(ready(s), cam()).main).toBe(6);
  s.children[0].material[2].visible = false;
  expect(estimateDrawCalls(s, cam()).main).toBe(5);
});

it('прозрачный двусторонний — 2, с forceSinglePass — 1', () => {
  const s = new THREE.Scene();
  const m = std({ transparent: true, side: THREE.DoubleSide });
  s.add(new THREE.Mesh(box, m));
  expect(estimateDrawCalls(ready(s), cam()).main).toBe(2);
  m.forceSinglePass = true;
  expect(estimateDrawCalls(s, cam()).main).toBe(1);
});

it('InstancedMesh — 1 вызов на весь набор, при count = 0 — ни одного', () => {
  const s = new THREE.Scene();
  const inst = new THREE.InstancedMesh(box, std(), 50);
  s.add(inst);
  expect(estimateDrawCalls(ready(s), cam()).main).toBe(1);
  inst.count = 0;
  expect(estimateDrawCalls(s, cam()).main).toBe(0);
});

it('невидимая группа выключает потомков', () => {
  const s = new THREE.Scene();
  const g = new THREE.Group();
  g.visible = false;
  g.add(new THREE.Mesh(box, std()));
  s.add(g, new THREE.Mesh(box, std()));
  expect(estimateDrawCalls(ready(s), cam()).main).toBe(1);
});

it('сцена из проверки в браузере: 10 → 19 с DirectionalLight → 73 с PointLight', () => {
  const s = new THREE.Scene();
  const a = new THREE.Mesh(box, std());
  const multi = new THREE.Mesh(box, [0, 1, 2, 3, 4, 5].map(() => std()));
  const tr = new THREE.Mesh(box, std({ transparent: true, side: THREE.DoubleSide }));
  const off = new THREE.Mesh(box, std());
  off.position.set(100, 0, 0);
  const inst = new THREE.InstancedMesh(box, std(), 50);
  const hidden = new THREE.Group();
  hidden.visible = false;
  hidden.add(new THREE.Mesh(box, new THREE.MeshBasicMaterial()));
  s.add(a, multi, tr, off, inst, hidden);
  expect(estimateDrawCalls(ready(s), cam()).calls).toBe(10);

  [a, multi, tr, inst].forEach((m) => (m.castShadow = true));
  const dl = new THREE.DirectionalLight(0xffffff, 1);
  dl.castShadow = true;
  s.add(dl);
  expect(estimateDrawCalls(ready(s), cam())).toEqual({ shadow: 9, main: 10, calls: 19 });

  const pl = new THREE.PointLight(0xffffff, 1);
  pl.castShadow = true;
  s.add(pl);
  expect(estimateDrawCalls(ready(s), cam()).calls).toBe(73);
  expect(estimateDrawCalls(s, cam(), { shadows: false }).calls).toBe(10);

  pl.visible = false;
  expect(estimateDrawCalls(s, cam()).calls).toBe(19);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем предсказывать', text: 'Когда `renderer.info.render.calls` неожиданно велик, надо понять, откуда вызовы: от числа объектов, от массивов материалов, от прозрачности или от теней. Эта функция — тот же подсчёт, что делает `WebGLRenderer`: `projectObject` собирает список, `renderObjects` рисует, `WebGLShadowMap` повторяет для каждой лампы.' },
      { title: 'Обход как у рендерера', text: '`traverseVisible` не заходит в поддерево невидимого узла — так же поступает `projectObject`. Лампы собираем тем же обходом: невидимая лампа не попадает в список и тени не рисует.', code: `scene.traverseVisible((o) => {
  if (o.isMesh) meshes.push(o);
  if (o.isLight && o.castShadow) lights.push(o);
});` },
      { title: 'Отсечение', text: 'Пирамида видимости — шесть плоскостей из матрицы «проекция × вид» (37/05). `intersectsObject` сам посчитает сферу меша, если её ещё нет.', code: `const frustum = new THREE.Frustum().setFromProjectionMatrix(
  new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
);
if (m.frustumCulled && !frustum.intersectsObject(m)) continue;` },
      { title: 'Вызовы одного меша', text: 'Массив материалов — по вызову на группу. Прозрачный двусторонний в основном проходе рисуется дважды: задние грани, потом передние — так прозрачное тело выглядит правильно изнутри. В проходе теней материал подменён на материал глубины, удвоения нет.', code: `if (Array.isArray(mat)) {
  return mesh.geometry.groups.reduce((s, g) => s + perMaterial(mat[g.materialIndex], main), 0);
}
return perMaterial(mat, main);` },
      { title: 'Тени', text: 'Каждая лампа с тенью рисует всех «отбрасывателей» в свою карту глубины. У PointLight карта — шесть граней куба, значит шесть проходов.', code: `const perPass = meshes.filter((m) => m.castShadow).reduce((s, m) => s + meshCalls(m, false), 0);
for (const l of lights) shadow += (l.isPointLight ? 6 : 1) * perPass;` },
    ],
    mistakes: [
      'Обходить `traverse` и проверять только `object.visible`: потомки невидимой группы окажутся посчитанными.',
      'Считать массив материалов по длине массива, а не по `geometry.groups`: вызовы делает группа, материал без группы не рисуется.',
      'Удваивать прозрачные двусторонние и в проходе теней.',
      'Забыть, что у PointLight шесть проходов — самая дорогая тень в three.',
    ],
  },
  hints: [
    '`scene.traverseVisible` вместо `traverse`.',
    'Пирамида: `new THREE.Frustum().setFromProjectionMatrix(proj × view)`.',
    'Удвоение — только в основном проходе; тени: `isPointLight ? 6 : 1`.',
  ],
});

export const disposeTree = exercise({
  id: 'three-perf-dispose-tree',
  title: '🔧 disposeTree — освободить поддерево без утечек и без лишнего',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// disposeTree(root, { keep = new Set() } = {}) -> { geometries, materials, textures }
// Убрать root из сцены и освободить память GPU всего его поддерева.
//   1. Обойти ВСЕ узлы (и невидимые тоже) и собрать УНИКАЛЬНЫЕ ресурсы:
//      - object.geometry;
//      - object.material — один или массив;
//      - текстуры материала: любое собственное поле материала, где value.isTexture
//        (map, normalMap, emissiveMap, envMap… — перечислять имена не нужно),
//        и у ShaderMaterial — значения uniforms[имя].value, где value.isTexture.
//   2. keep — ресурсы, которые трогать нельзя (их делят с другими частями сцены).
//      Материал из keep не освобождается, и его текстуры тоже — он ими пользуется.
//   3. Вызвать dispose() у каждого собранного ресурса ровно один раз.
//   4. root.removeFromParent().
//   5. Вернуть, сколько освобождено каждого вида.
export function disposeTree(root, { keep = new Set() } = {}) {
  return { geometries: 0, materials: 0, textures: 0 };
}
`,
  solution: `
import * as THREE from 'three';

function texturesOf(material, out) {
  for (const key of Object.keys(material)) {
    const v = material[key];
    if (v && v.isTexture) out.add(v);
  }
  if (material.uniforms) {
    for (const name of Object.keys(material.uniforms)) {
      const v = material.uniforms[name].value;
      if (v && v.isTexture) out.add(v);
    }
  }
}

export function disposeTree(root, { keep = new Set() } = {}) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
  const kept = new Set();

  root.traverse((obj) => {
    if (obj.geometry) geometries.add(obj.geometry);
    if (!obj.material) return;
    for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(m);
  });

  for (const m of materials) {
    if (keep.has(m)) texturesOf(m, kept);
    else texturesOf(m, textures);
  }

  const free = (set, extraKeep) => {
    let n = 0;
    for (const r of set) {
      if (keep.has(r) || (extraKeep && extraKeep.has(r))) continue;
      r.dispose();
      n++;
    }
    return n;
  };

  const report = {
    geometries: free(geometries),
    materials: free(materials),
    textures: free(textures, kept),
  };
  root.removeFromParent();
  return report;
}
`,
  tests: `
import * as THREE from 'three';

function spy(resource) {
  let n = 0;
  resource.addEventListener('dispose', () => n++);
  return () => n;
}
const tex = () => new THREE.DataTexture(new Uint8Array(4), 1, 1);

function build() {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  scene.add(root);
  const geo = new THREE.BoxGeometry();
  const wood = tex();
  const shared = new THREE.MeshStandardMaterial({ map: wood, emissiveMap: wood });
  const a = new THREE.Mesh(geo, shared);
  const b = new THREE.Mesh(geo, shared);
  const hidden = new THREE.Group();
  hidden.visible = false;
  const noise = tex();
  const shader = new THREE.ShaderMaterial({ uniforms: { uNoise: { value: noise }, uTime: { value: 0 } } });
  const c = new THREE.Mesh(new THREE.PlaneGeometry(), shader);
  hidden.add(c);
  const multiTex = tex();
  const multi = new THREE.Mesh(new THREE.BoxGeometry(), [new THREE.MeshBasicMaterial({ map: multiTex }), new THREE.MeshBasicMaterial()]);
  root.add(a, b, hidden, multi);
  return { scene, root, geo, wood, shared, noise, shader, multiTex, multi, c };
}

it('каждый ресурс — ровно один dispose, отчёт по уникальным', () => {
  const t = build();
  const counters = [t.geo, t.wood, t.shared, t.noise, t.shader, t.multiTex, t.multi.material[0], t.multi.material[1], t.multi.geometry, t.c.geometry].map(spy);
  const report = disposeTree(t.root);
  counters.forEach((n) => expect(n()).toBe(1));
  expect(report).toEqual({ geometries: 3, materials: 4, textures: 3 });
});

it('корень вынут из сцены', () => {
  const t = build();
  disposeTree(t.root);
  expect(t.root.parent).toBe(null);
  expect(t.scene.children).not.toContain(t.root);
});

it('keep: общий материал и его текстуры не трогаются', () => {
  const t = build();
  const shared = spy(t.shared);
  const wood = spy(t.wood);
  const geo = spy(t.geo);
  const report = disposeTree(t.root, { keep: new Set([t.shared, t.geo]) });
  expect(shared()).toBe(0);
  expect(wood()).toBe(0);
  expect(geo()).toBe(0);
  expect(report).toEqual({ geometries: 2, materials: 3, textures: 2 });
});

it('текстура, которую делит сохранённый материал, тоже остаётся', () => {
  const scene = new THREE.Scene();
  const root = new THREE.Group();
  scene.add(root);
  const t = tex();
  const keepMat = new THREE.MeshBasicMaterial({ map: t });
  const other = new THREE.MeshBasicMaterial({ alphaMap: t });
  root.add(new THREE.Mesh(new THREE.BoxGeometry(), keepMat), new THREE.Mesh(new THREE.BoxGeometry(), other));
  const n = spy(t);
  const report = disposeTree(root, { keep: new Set([keepMat]) });
  expect(n()).toBe(0);
  expect(report.textures).toBe(0);
  expect(report.materials).toBe(1);
});

it('пустое дерево — нули', () => {
  const g = new THREE.Group();
  expect(disposeTree(g)).toEqual({ geometries: 0, materials: 0, textures: 0 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему не хватает scene.remove', text: '`remove` только вынимает объект из графа. Буферы вершин, текстуры и программы живут в WebGL, пока их не освободить явно, а рендерер держит на них ссылки — сборщик мусора их не тронет. В SPA, где сцена пересоздаётся при каждом переходе, память растёт, пока вкладка не упадёт.' },
      { title: 'Собрать уникальное', text: 'Одну геометрию и один материал часто делят десятки мешей. Множество (`Set`) убирает повторы: `dispose` второй раз не сломает, но отчёт соврёт, а лишние события `dispose` заставят three лишний раз пройти по своим таблицам.', code: `root.traverse((obj) => {
  if (obj.geometry) geometries.add(obj.geometry);
  if (!obj.material) return;
  for (const m of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(m);
});` },
      { title: 'Текстуры не освобождаются вместе с материалом', text: '`Material.dispose()` отдаёт только данные самого материала (программу, когда она больше никому не нужна). Текстуры — отдельные ресурсы: перебираем поля материала и uniform-ы ShaderMaterial, берём всё, у чего `isTexture`.', code: `for (const key of Object.keys(material)) {
  const v = material[key];
  if (v && v.isTexture) out.add(v);
}` },
      { title: 'Что нельзя трогать', text: 'Материал из библиотеки, который используют и другие модели, освобождать нельзя. А его текстуры — тем более: другой материал из дерева может ссылаться на ту же текстуру, и её освобождение испортит сохранённый материал (three молча загрузит её заново при следующем кадре).', code: `if (keep.has(m)) texturesOf(m, kept);
else texturesOf(m, textures);` },
      { title: 'Освободить и вынуть', text: 'Порядок не важен: `dispose` отдаёт память GPU сразу, `removeFromParent` убирает узел из графа, чтобы рендерер не загрузил ресурсы заново.', code: `root.removeFromParent();` },
    ],
    mistakes: [
      'Обходить `traverseVisible`: ресурсы скрытых узлов остаются в памяти.',
      'Освобождать материал и думать, что текстуры ушли вместе с ним.',
      'Освобождать общий ресурс, которым пользуется ещё что-то на экране: three тихо загрузит его на GPU снова, и вы получите рывок вместо экономии.',
      'Забыть uniform-ы ShaderMaterial: текстуры шума и LUT лежат там, а не в полях вроде `map`.',
    ],
  },
  hints: [
    'Три `Set`: геометрии, материалы, текстуры. `traverse`, не `traverseVisible`.',
    'Текстуры: `Object.keys(material)` и `material.uniforms[name].value` с `isTexture`.',
    'Текстуры сохранённых материалов — в отдельное множество «не трогать».',
  ],
});

export const perfDemo = playground({
  id: 'three-perf-demo',
  env: 'react',
  title: 'Живой renderer.info: 3 000 построек, три стратегии, тени и утечка',
  code: `
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const N = 3000;
const GEOS = [
  new THREE.BoxGeometry(0.6, 0.6, 0.6),
  new THREE.CylinderGeometry(0.3, 0.3, 0.8, 16),
  new THREE.SphereGeometry(0.3, 16, 12),
];
const COLORS = [0xe0565b, 0x4a7fe0, 0x3fa66a, 0xd08a1c];

// позиции построек: сетка 55×55 с шагом 1
function layout() {
  const side = Math.ceil(Math.sqrt(N));
  return Array.from({ length: N }, (_, i) => ({
    x: (i % side) - side / 2,
    z: Math.floor(i / side) - side / 2,
    kind: i % 3,
    color: COLORS[(i * 7) % 4],
  }));
}

function build(strategy, items) {
  const group = new THREE.Group();
  const m = new THREE.Matrix4();
  if (strategy === 'separate') {
    const mats = COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c }));
    for (const it of items) {
      const mesh = new THREE.Mesh(GEOS[it.kind], mats[COLORS.indexOf(it.color)]);
      mesh.position.set(it.x, 0.4, it.z);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
  } else if (strategy === 'instanced') {
    const mat = new THREE.MeshStandardMaterial();
    GEOS.forEach((geo, k) => {
      const list = items.filter((it) => it.kind === k);
      const inst = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((it, i) => {
        inst.setMatrixAt(i, m.makeTranslation(it.x, 0.4, it.z));
        inst.setColorAt(i, new THREE.Color(it.color));
      });
      inst.castShadow = inst.receiveShadow = true;
      inst.computeBoundingSphere();
      group.add(inst);
    });
  } else {
    const verts = GEOS.reduce((s, g) => s + g.attributes.position.count, 0);
    const idx = GEOS.reduce((s, g) => s + g.index.count, 0);
    const bm = new THREE.BatchedMesh(N, verts, idx, new THREE.MeshStandardMaterial());
    const ids = GEOS.map((g) => bm.addGeometry(g));
    for (const it of items) {
      const id = bm.addInstance(ids[it.kind]);
      bm.setMatrixAt(id, m.makeTranslation(it.x, 0.4, it.z));
      bm.setColorAt(id, new THREE.Color(it.color));
    }
    bm.castShadow = bm.receiveShadow = true;
    group.add(bm);
  }
  return group;
}

export default function App() {
  const host = useRef(null);
  const api = useRef(null);
  const [s, setS] = useState({ strategy: 'separate', shadows: false, culling: true, spin: true, dpr: 2 });
  const [info, setInfo] = useState(null);
  const set = (k) => (e) => setS((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'radio' ? e.target.value : Number(e.target.value) }));

  useEffect(() => {
    const el = host.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.shadowMap.enabled = true;
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x15161c);
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(70, 70), new THREE.MeshStandardMaterial({ color: 0x2a2c36 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground, new THREE.HemisphereLight(0xffffff, 0x334455, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.5);
    sun.position.set(20, 30, 10);
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 100 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.mapSize.set(2048, 2048);
    scene.add(sun);

    const items = layout();
    const st = { group: null, angle: 0, dirty: true, spin: true, raf: 0, frames: 0, cpu: 0, last: performance.now() };

    api.current = {
      apply(next) {
        if (!st.group || st.strategy !== next.strategy) {
          if (st.group) {
            // освобождаем старый вариант, иначе память GPU растёт при каждом переключении
            st.group.traverse((o) => {
              if (o.isInstancedMesh || o.isBatchedMesh) o.dispose();
              if (o.material) o.material.dispose();
            });
            st.group.removeFromParent();
          }
          st.group = build(next.strategy, items);
          st.strategy = next.strategy;
          scene.add(st.group);
        }
        st.group.traverse((o) => {
          o.frustumCulled = next.culling;
          // у BatchedMesh отсечение по каждому объекту — отдельный флаг
          if (o.isBatchedMesh) o.perObjectFrustumCulled = next.culling;
        });
        sun.castShadow = next.shadows;
        renderer.setPixelRatio(Math.min(devicePixelRatio, next.dpr));
        st.spin = next.spin;
        st.dirty = true;
      },
      leak(withDispose) {
        // 200 мешей со своей геометрией и текстурой: показать кадр, убрать
        const g = new THREE.Group();
        for (let i = 0; i < 200; i++) {
          const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
          t.needsUpdate = true;
          const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial({ map: t }));
          mesh.position.set((i % 20) - 10, 3, Math.floor(i / 20) - 5);
          // без этого кубики за краем кадра отсекаются, их геометрия и текстура не попадают на GPU — и счётчик
          // вырастает не на 200, а на 197–199
          mesh.frustumCulled = false;
          g.add(mesh);
        }
        scene.add(g);
        renderer.render(scene, camera);
        g.removeFromParent();
        if (withDispose) {
          g.traverse((o) => {
            if (!o.isMesh) return;
            o.geometry.dispose();
            o.material.map.dispose();
            o.material.dispose();
          });
        }
        st.dirty = true;
      },
    };

    const ro = new ResizeObserver(() => {
      renderer.setSize(el.clientWidth, el.clientHeight, false);
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      st.dirty = true;
    });
    ro.observe(el);

    const loop = (now) => {
      st.raf = requestAnimationFrame(loop);
      // рендер по требованию: если ничего не меняется — кадр не рисуем
      if (!st.spin && !st.dirty) return;
      if (st.spin) st.angle += 0.004;
      camera.position.set(Math.sin(st.angle) * 14, 9, Math.cos(st.angle) * 14);
      camera.lookAt(0, 0, 0);
      const t0 = performance.now();
      renderer.render(scene, camera);
      st.cpu += performance.now() - t0;
      st.frames++;
      st.dirty = false;
      if (now - st.last > 500) {
        const i = renderer.info;
        setInfo({
          calls: i.render.calls,
          triangles: i.render.triangles,
          geometries: i.memory.geometries,
          textures: i.memory.textures,
          programs: i.programs.length,
          cpu: st.frames ? (st.cpu / st.frames).toFixed(2) : '—',
          fps: Math.round((st.frames * 1000) / (now - st.last)),
        });
        st.frames = 0;
        st.cpu = 0;
        st.last = now;
      }
    };
    st.raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(st.raf);
      ro.disconnect();
      scene.traverse((o) => {
        if (o.isInstancedMesh || o.isBatchedMesh) o.dispose();
        if (o.material) o.material.dispose();
      });
      GEOS.forEach((g) => g.dispose());
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  useEffect(() => api.current?.apply(s), [s]);

  return (
    <div style={{ display: 'grid', gap: 8, fontFamily: 'system-ui', fontSize: 13 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {['separate', 'instanced', 'batched'].map((v) => (
          <label key={v}>
            <input type="radio" name="strategy" value={v} checked={s.strategy === v} onChange={set('strategy')} /> {v === 'separate' ? '3000 Mesh' : v === 'instanced' ? '3 InstancedMesh' : '1 BatchedMesh'}
          </label>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <label><input type="checkbox" checked={s.shadows} onChange={set('shadows')} /> тень</label>
        <label><input type="checkbox" checked={s.culling} onChange={set('culling')} /> frustumCulled</label>
        <label><input type="checkbox" checked={s.spin} onChange={set('spin')} /> вращать (иначе — рендер по требованию)</label>
        <label>DPR не больше <select value={s.dpr} onChange={set('dpr')}>{[1, 1.5, 2, 3].map((d) => <option key={d} value={d}>{d}</option>)}</select></label>
      </div>
      <div ref={host} style={{ height: 300, borderRadius: 8, overflow: 'hidden' }} />
      <pre style={{ margin: 0, fontSize: 12 }}>
        {info
          ? 'render.calls ' + info.calls + '   triangles ' + info.triangles.toLocaleString('ru-RU') +
            '\\nmemory.geometries ' + info.geometries + '   textures ' + info.textures + '   programs ' + info.programs +
            '\\nrender() на CPU ≈ ' + info.cpu + ' мс   кадров/с ' + info.fps
          : 'ждём первый кадр…'}
      </pre>
      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => api.current.leak(false)}>200 мешей без dispose</button>
        <button onClick={() => api.current.leak(true)}>200 мешей с dispose</button>
      </div>
    </div>
  );
}
`,
});
