import { exercise, playground, quiz } from '../../src/data/types';

export const scaleQuiz = quiz({
  id: 'three-sg-scale-quiz',
  level: 'J',
  question: 'Где в мире окажется Земля?',
  code: `const sunMesh = new THREE.Mesh(sphere, material);
sunMesh.scale.set(5, 5, 5);
scene.add(sunMesh);

const earthMesh = new THREE.Mesh(sphere, material);
earthMesh.position.x = 10;
sunMesh.add(earthMesh);`,
  options: [
    { text: 'x = 50, и Земля в 5 раз крупнее, чем задумано', correct: true, explain: 'Мировая матрица ребёнка = мировая матрица родителя · своя. Масштаб 5 родителя умножает и `position` ребёнка (10 → 50), и его размер. Поэтому спутники вешают на пустой `Object3D`-шарнир, а масштаб ставят только мешу-листу.' },
    { text: 'x = 10: позиция ребёнка задана в мировых координатах', explain: '`position` всегда в пространстве родителя. Мировых координат объект не хранит — они получаются при обходе дерева.' },
    { text: 'x = 15: позиция прибавляется к радиусу Солнца', explain: 'Радиус геометрии ни на что не влияет: двигают и масштабируют матрицы, а не размеры геометрии.' },
    { text: 'x = 2: позиция делится на масштаб родителя', explain: 'Наоборот, масштаб родителя умножает всё, что в его пространстве.' },
  ],
});

export const staleQuiz = quiz({
  id: 'three-sg-stale-quiz',
  level: 'M',
  question: 'Что выведут три console.log? (объект только что создан и ещё ни разу не рисовался)',
  code: `const parent = new THREE.Object3D();
const child = new THREE.Object3D();
parent.add(child);
parent.position.x = 5;
child.position.x = 1;

console.log(child.matrixWorld.elements[12]);            // (1)
console.log(child.getWorldPosition(new THREE.Vector3()).x); // (2)
console.log(child.matrixWorld.elements[12]);            // (3)`,
  options: [
    { text: '0, 6, 6', correct: true, explain: '`position` — только числа: матрицы пересчитывает `updateMatrixWorld` (его вызывает `renderer.render`). До этого `matrixWorld` — единичная, перенос 0. `getWorldPosition` сам обновляет матрицы предков и объекта (`updateWorldMatrix(true, false)`) и после него в `matrixWorld` уже 6.' },
    { text: '6, 6, 6', explain: 'Сеттера у `position.x` нет: three не узнаёт об изменении в момент присваивания, матрицы считаются лениво.' },
    { text: '0, 1, 0', explain: '`getWorldPosition` возвращает мировую позицию с учётом родителя, а не локальную.' },
    { text: '1, 6, 6', explain: 'Локальная `matrix` тоже не обновлена: её пересчитывает тот же `updateMatrixWorld` (вызов `updateMatrix` внутри).' },
  ],
});

export const dprQuiz = quiz({
  id: 'three-sg-dpr-quiz',
  level: 'M',
  question: 'Холст 800×600 CSS-пикселей на ноутбуке с devicePixelRatio = 2. Что верно? (несколько ответов)',
  options: [
    { text: 'Без setPixelRatio буфер холста — 800×600, браузер растягивает его вдвое, и картинка мыльная', correct: true, explain: 'Размер буфера (`canvas.width/height`) и размер на странице (CSS) — разные вещи. `renderer.setSize(800, 600)` без `setPixelRatio` создаёт буфер 800×600, а экран показывает его на 1600×1200 физических пикселях.' },
    { text: 'С setPixelRatio(2) фрагментный шейдер работает в 4 раза больше раз', correct: true, explain: 'Пикселей в буфере 1600·1200 = 1 920 000 против 480 000 — вчетверо больше. Поэтому DPR ограничивают (`Math.min(devicePixelRatio, 2)`) и на тяжёлых сценах снижают.' },
    { text: 'setSize(w, h, false) не трогает CSS-размер холста — его задаёт вёрстка', correct: true, explain: 'Третий аргумент `updateStyle`. С `false` three меняет только буфер, а размер на странице задаёт CSS (например, `width: 100%`). Так холст не борется с вёрсткой.' },
    { text: 'camera.aspect нужно делить на devicePixelRatio', explain: 'Соотношение сторон от DPR не зависит: 1600/1200 = 800/600. `aspect = clientWidth / clientHeight`.' },
  ],
});

export const reparentQuiz = quiz({
  id: 'three-sg-attach-quiz',
  level: 'M',
  question: 'Игрок берёт в руку чашку со стола: чашку нужно сделать ребёнком кости руки, не сдвинув её в момент захвата. Что вызвать?',
  options: [
    { text: 'hand.attach(cup)', correct: true, explain: '`attach` пересчитывает локальные `position/quaternion/scale` чашки так, чтобы мировое положение не изменилось: local = (мир руки)⁻¹ · мир чашки. Дальше чашка двигается вместе с рукой.' },
    { text: 'hand.add(cup)', explain: '`add` оставляет локальные числа прежними: «0.3 от центра стола» становится «0.3 от кости руки», и чашка прыгает в руку с перекосом.' },
    { text: 'cup.parent = hand', explain: 'Так связь ломается: `hand.children` не узнает о чашке, а старый родитель её не отпустит. Менять родителя — только через `add`/`attach`/`remove`.' },
    { text: 'hand.add(cup.clone())', explain: 'Клон получит те же локальные числа, что и при `add`, и прыгнет; а оригинал останется на столе.' },
  ],
});

export const solarSystem = exercise({
  id: 'three-sg-solar-system',
  title: 'Солнечная система: шарниры и масштаб',
  level: 'J',
  env: 'react',
  starter: `
import * as THREE from 'three';

// buildSolarSystem() -> { scene, solarSystem, sunMesh, earthOrbit, earthMesh, moonOrbit, moonMesh }
// Дерево:
//   scene
//   └─ solarSystem (Object3D)              — его поворот ведёт Землю вокруг Солнца
//      ├─ sunMesh (Mesh, scale 5)
//      └─ earthOrbit (Object3D, x = 10)    — его поворот крутит Луну вокруг Земли
//         ├─ earthMesh (Mesh, scale 1)
//         └─ moonOrbit (Object3D, x = 2)
//            └─ moonMesh (Mesh, scale 0.5)
// Все три меша — одна общая геометрия THREE.SphereGeometry(1, 32, 16); материалы — любые.
// Масштаб Солнца не должен влиять на Землю и Луну.
export function buildSolarSystem() {
  const scene = new THREE.Scene();
  return { scene };
}
`,
  solution: `
import * as THREE from 'three';

export function buildSolarSystem() {
  const scene = new THREE.Scene();
  const sphere = new THREE.SphereGeometry(1, 32, 16);

  const solarSystem = new THREE.Object3D();
  scene.add(solarSystem);

  const sunMesh = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: 0xffaa00 }));
  sunMesh.scale.set(5, 5, 5);
  solarSystem.add(sunMesh);

  const earthOrbit = new THREE.Object3D();
  earthOrbit.position.x = 10;
  solarSystem.add(earthOrbit);

  const earthMesh = new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({ color: 0x2233ff }));
  earthOrbit.add(earthMesh);

  const moonOrbit = new THREE.Object3D();
  moonOrbit.position.x = 2;
  earthOrbit.add(moonOrbit);

  const moonMesh = new THREE.Mesh(sphere, new THREE.MeshStandardMaterial({ color: 0x888888 }));
  moonMesh.scale.set(0.5, 0.5, 0.5);
  moonOrbit.add(moonMesh);

  return { scene, solarSystem, sunMesh, earthOrbit, earthMesh, moonOrbit, moonMesh };
}
`,
  tests: `
const world = (o) => o.getWorldPosition(new THREE.Vector3()).toArray().map((v) => Math.round(v * 1000) / 1000 + 0);

it('дерево как на схеме', () => {
  const s = buildSolarSystem();
  expect(s.solarSystem.parent).toBe(s.scene);
  expect(s.sunMesh.parent).toBe(s.solarSystem);
  expect(s.earthOrbit.parent).toBe(s.solarSystem);
  expect(s.earthMesh.parent).toBe(s.earthOrbit);
  expect(s.moonOrbit.parent).toBe(s.earthOrbit);
  expect(s.moonMesh.parent).toBe(s.moonOrbit);
  expect(s.sunMesh.isMesh && s.earthMesh.isMesh && s.moonMesh.isMesh).toBe(true);
  expect(s.earthOrbit.isMesh).toBeFalsy();
});

it('одна геометрия на все меши', () => {
  const s = buildSolarSystem();
  expect(s.sunMesh.geometry).toBe(s.earthMesh.geometry);
  expect(s.moonMesh.geometry).toBe(s.earthMesh.geometry);
  expect(s.sunMesh.geometry.type).toBe('SphereGeometry');
});

it('масштабы: Солнце 5, Земля 1, Луна 0.5 — и масштаб Солнца не задевает Землю', () => {
  const s = buildSolarSystem();
  expect(s.sunMesh.scale.toArray()).toEqual([5, 5, 5]);
  expect(s.earthMesh.scale.toArray()).toEqual([1, 1, 1]);
  expect(s.moonMesh.scale.toArray()).toEqual([0.5, 0.5, 0.5]);
  expect(world(s.earthMesh)).toEqual([10, 0, 0]);
  expect(world(s.moonMesh)).toEqual([12, 0, 0]);
});

it('поворот solarSystem на 90° ведёт Землю вокруг Солнца', () => {
  const s = buildSolarSystem();
  s.solarSystem.rotation.y = Math.PI / 2;
  // поворот вокруг y на +90°: ось x уходит в −z
  expect(world(s.earthMesh)).toEqual([0, 0, -10]);
  expect(world(s.moonMesh)).toEqual([0, 0, -12]);
});

it('поворот earthOrbit крутит Луну вокруг Земли, Земля стоит на месте', () => {
  const s = buildSolarSystem();
  s.earthOrbit.rotation.y = Math.PI;
  expect(world(s.earthMesh)).toEqual([10, 0, 0]);
  expect(world(s.moonMesh)).toEqual([8, 0, 0]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Пустые узлы-шарниры', text: '`THREE.Object3D` — узел дерева без геометрии: у него есть `position`, `rotation`, `scale` и дети, но рисовать нечего. Повернёшь шарнир — повернётся всё, что на нём висит, вокруг его начала координат. Поэтому орбита — это шарнир в центре, а планета — его ребёнок со сдвигом.', code: `const earthOrbit = new THREE.Object3D();
earthOrbit.position.x = 10;
solarSystem.add(earthOrbit);` },
      { title: 'Масштаб — только у листа', text: 'Масштаб `sunMesh` умножает всё в его пространстве. Если бы `earthOrbit` висел на `sunMesh`, его `x = 10` стал бы 50. Поэтому `sunMesh` — лист без детей, а Земля висит на `solarSystem`.', code: `sunMesh.scale.set(5, 5, 5); // у sunMesh нет детей` },
      { title: 'Общая геометрия', text: 'Сфера одна, меши ссылаются на неё. Размер каждого задаёт `scale`, а не новая геометрия: в памяти видеокарты один буфер вершин вместо трёх.', code: `const sphere = new THREE.SphereGeometry(1, 32, 16);
const earthMesh = new THREE.Mesh(sphere, earthMaterial);` },
      { title: 'Проверка на числах', text: 'Луна: `moonOrbit` в `x = 2` внутри `earthOrbit`, тот в `x = 10` внутри `solarSystem`. Мир = 10 + 2 = 12. Поворот `earthOrbit` на π (180°) разворачивает его ось x: Луна в 10 − 2 = 8, Земля — в начале шарнира, на месте. Поворот `solarSystem` на +90° вокруг y переводит ось x в −z: Земля в (0, 0, −10).' },
    ],
    mistakes: [
      '`sunMesh.add(earthOrbit)` — Земля в 50 единицах и в 5 раз крупнее.',
      '`earthMesh.add(moonOrbit)`: пока у Земли масштаб 1, ошибки не видно, но стоит Земле стать 1.2 — Луна уедет.',
      'Новая `SphereGeometry` на каждый меш: работает, но втрое больше памяти и загрузок в видеокарту.',
    ],
  },
  hints: [
    'Узел без геометрии — `new THREE.Object3D()`; ребёнок добавляется `parent.add(child)`.',
    'Позиции задавайте у шарниров (`earthOrbit.position.x = 10`), масштаб — только у мешей.',
    'Сфера создаётся один раз: `const sphere = new THREE.SphereGeometry(1, 32, 16)`.',
  ],
});

export const ringBug = exercise({
  id: 'three-sg-ring-bug',
  title: '🐞 Подписи над кольцом стоят в одной точке',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import * as THREE from 'three';

// layoutOnRing(ring, count, radius) -> массив THREE.Vector3 — мировые позиции новых объектов
// (по ним потом ставят HTML-подписи поверх холста).
//   ring — THREE.Object3D, уже где-то в сцене; у него и его предков могут быть position/rotation/scale,
//          и их могли поменять только что, до любого рендера.
//   Создаёт count объектов THREE.Object3D и добавляет в ring; i-й — на окружности в плоскости XZ кольца:
//   угол a = 2π·i/count, position = (cos(a)·radius, 0, sin(a)·radius).
// Жалоба: функция падает с TypeError, а после «быстрой правки» все подписи стоят в одной точке.
export function layoutOnRing(ring, count, radius) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count;
    const item = new THREE.Object3D();
    item.position = new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    ring.add(item);
    out.push(new THREE.Vector3().setFromMatrixPosition(item.matrixWorld));
  }
  return out;
}
`,
  solution: `
import * as THREE from 'three';

export function layoutOnRing(ring, count, radius) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const a = (Math.PI * 2 * i) / count;
    const item = new THREE.Object3D();
    // position — свойство только для чтения: меняем числа внутри вектора
    item.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
    ring.add(item);
    // matrixWorld пересчитывается лениво; getWorldPosition сам обновит матрицы предков и item
    out.push(item.getWorldPosition(new THREE.Vector3()));
  }
  return out;
}
`,
  tests: `
const r3 = (v) => v.toArray().map((x) => Math.round(x * 1000) / 1000 + 0);

it('не падает и добавляет count детей с локальными позициями на окружности', () => {
  const ring = new THREE.Object3D();
  layoutOnRing(ring, 4, 2);
  expect(ring.children.length).toBe(4);
  expect(r3(ring.children[0].position)).toEqual([2, 0, 0]);
  expect(r3(ring.children[1].position)).toEqual([0, 0, 2]);
});

it('мировые позиции учитывают сдвиг кольца, даже если рендера ещё не было', () => {
  const ring = new THREE.Object3D();
  ring.position.set(5, 1, 0);
  const res = layoutOnRing(ring, 2, 3);
  expect(r3(res[0])).toEqual([8, 1, 0]);
  expect(r3(res[1])).toEqual([2, 1, 0]);
});

it('учитывают предков, которых сдвинули после прошлого обновления матриц', () => {
  const scene = new THREE.Scene();
  const table = new THREE.Object3D();
  const ring = new THREE.Object3D();
  scene.add(table);
  table.add(ring);
  scene.updateMatrixWorld(); // «кадр» нарисован
  table.position.x = 10;    // а теперь стол сдвинули
  table.rotation.y = Math.PI / 2;
  table.scale.setScalar(2);
  const res = layoutOnRing(ring, 4, 1);
  // точка (1, 0, 0) кольца: масштаб 2 → (2, 0, 0), поворот +90° вокруг y → (0, 0, −2), сдвиг → (10, 0, −2)
  expect(r3(res[0])).toEqual([10, 0, -2]);
  expect(r3(res[1])).toEqual([12, 0, 0]);
});

it('возвращает новые векторы, а не общий', () => {
  const res = layoutOnRing(new THREE.Object3D(), 3, 1);
  expect(res[0]).not.toBe(res[1]);
  expect(res[0].isVector3).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Первая ошибка: TypeError', text: 'У `Object3D` поля `position`, `rotation`, `quaternion`, `scale` объявлены только для чтения (`writable: false`): на них подписаны внутренние обработчики (поворот синхронизирует `rotation` и `quaternion`), и подмена объекта разорвала бы связь. В модуле (строгий режим) присваивание бросает «Cannot assign to read only property». Меняем числа внутри вектора: `set`, `copy` или `x = …`.', code: `item.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);` },
      { title: 'Вторая ошибка: устаревший matrixWorld', text: 'three не пересчитывает матрицы при изменении `position`: это обычные числа без сеттеров. `matrix` и `matrixWorld` обновляет `updateMatrixWorld` — его вызывает `renderer.render` перед рисованием. До рендера `matrixWorld` нового объекта — единичная матрица, и все точки получаются (0, 0, 0).' },
      { title: 'Почему не ring.updateMatrixWorld()', text: 'Он берёт `matrixWorld` родителя кольца как есть. В третьем тесте стол сдвинули после прошлого обновления — его матрица устарела, и результат будет без сдвига стола. Нужно обновить цепочку от корня: так делает `getWorldPosition` (внутри `updateWorldMatrix(true, false)`: сначала предки, потом сам объект).', code: `out.push(item.getWorldPosition(new THREE.Vector3()));` },
      { title: 'Проверка на числах', text: 'Кольцо в столе: точка (1, 0, 0). Масштаб стола 2 → (2, 0, 0); поворот +90° вокруг y переводит x в −z → (0, 0, −2); сдвиг стола на 10 по x → (10, 0, −2). Сначала масштаб, потом поворот, потом перенос — порядок T · R · S из 37/04.' },
    ],
    mistakes: [
      '`Object.assign(item.position, …)` или `item.position.x = …` по одной оси работают; `item.position = …` — нет.',
      '`ring.updateMatrixWorld()` вместо обновления от корня: проходит первый тест и падает, когда сдвинули предка.',
      'Вызвать `scene.updateMatrixWorld()` на каждой итерации: правильно, но пересчитывает всю сцену count раз.',
      'Возвращать один и тот же `Vector3` для всех точек: все элементы массива окажутся последней точкой.',
    ],
  },
  hints: [
    'Запустите тесты: первая ошибка — в строке с `item.position =`. Как поменять числа внутри вектора, не заменяя его?',
    'Когда three пересчитывает `matrixWorld`? Что в нём лежит у только что созданного объекта?',
    'Есть метод, который сам обновляет матрицы всех предков и возвращает мировую позицию: `getWorldPosition(target)`.',
  ],
});

export const reparentKeepWorld = exercise({
  id: 'three-sg-reparent',
  title: 'Свой attach: сменить родителя, не сдвинув объект',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// reparentKeepWorld(child, newParent) -> child
// Делает child ребёнком newParent так, чтобы в мире он остался там же, с тем же поворотом и масштабом
// (то, что делает newParent.attach(child)). Сам attach и worldToLocal не использовать.
// Матрицы объектов могли устареть: position/rotation предков меняли после последнего рендера.
// У child может не быть родителя.
export function reparentKeepWorld(child, newParent) {
  newParent.add(child);
  return child;
}
`,
  solution: `
import * as THREE from 'three';

export function reparentKeepWorld(child, newParent) {
  // 1. Свежие мировые матрицы: предки могли измениться после рендера
  newParent.updateWorldMatrix(true, false);
  child.updateWorldMatrix(true, false);

  // 2. Новая локальная матрица: local = (мир нового родителя)⁻¹ · мир ребёнка
  const local = new THREE.Matrix4().copy(newParent.matrixWorld).invert().multiply(child.matrixWorld);

  // 3. Разложить её обратно на position, quaternion, scale и только потом сменить родителя
  local.decompose(child.position, child.quaternion, child.scale);
  newParent.add(child); // add сам убирает child из старого родителя
  child.updateWorldMatrix(false, false);
  return child;
}
`,
  tests: `
function makeWorld() {
  const scene = new THREE.Scene();
  const table = new THREE.Object3D();
  table.position.set(3, 1, -2);
  table.rotation.set(0.2, 0.7, 0);
  table.scale.setScalar(2);
  const hand = new THREE.Object3D();
  hand.position.set(-4, 2, 1);
  hand.rotation.set(0, -1.1, 0.4);
  hand.scale.setScalar(0.5);
  const cup = new THREE.Object3D();
  cup.position.set(0.5, 0.2, 0.1);
  cup.rotation.set(0, 0.3, 0);
  scene.add(table, hand);
  table.add(cup);
  return { scene, table, hand, cup };
}

const close = (a, b) => a.elements.forEach((v, i) => expect(v).toBeCloseTo(b.elements[i], 6));

it('чашка становится ребёнком руки и уходит со стола', () => {
  const w = makeWorld();
  const res = reparentKeepWorld(w.cup, w.hand);
  expect(res).toBe(w.cup);
  expect(w.cup.parent).toBe(w.hand);
  expect(w.table.children).not.toContain(w.cup);
});

it('мировая матрица не изменилась (сверка с настоящим attach)', () => {
  const a = makeWorld();
  const b = makeWorld();
  reparentKeepWorld(a.cup, a.hand);
  b.hand.attach(b.cup);
  a.scene.updateMatrixWorld();
  b.scene.updateMatrixWorld();
  close(a.cup.matrixWorld, b.cup.matrixWorld);
  expect(a.cup.position.x).toBeCloseTo(b.cup.position.x, 6);
  expect(a.cup.scale.x).toBeCloseTo(b.cup.scale.x, 6);
});

it('учитывает изменения после последнего рендера', () => {
  const a = makeWorld();
  const b = makeWorld();
  for (const w of [a, b]) {
    w.scene.updateMatrixWorld(); // кадр нарисован
    w.table.position.x += 5;    // стол сдвинули
    w.hand.rotation.y += 1;     // руку повернули
  }
  reparentKeepWorld(a.cup, a.hand);
  b.hand.attach(b.cup);
  a.scene.updateMatrixWorld();
  b.scene.updateMatrixWorld();
  close(a.cup.matrixWorld, b.cup.matrixWorld);
});

it('объект без родителя', () => {
  const hand = new THREE.Object3D();
  hand.position.set(1, 0, 0);
  hand.scale.setScalar(2);
  const ball = new THREE.Object3D();
  ball.position.set(5, 0, 0);
  reparentKeepWorld(ball, hand);
  expect(ball.position.x).toBeCloseTo(2, 6);
  expect(ball.scale.x).toBeCloseTo(0.5, 6);
});

it('без attach и worldToLocal', () => {
  const src = String(reparentKeepWorld);
  expect(src).not.toMatch(/\\.attach\\(/);
  expect(src).not.toMatch(/worldToLocal/);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что должно сохраниться', text: 'Мировая матрица ребёнка — `мир родителя · local`. Мы меняем родителя и хотим, чтобы произведение осталось прежним: `мир нового · local′ = мир ребёнка`. Умножим слева на обратную: `local′ = (мир нового)⁻¹ · мир ребёнка`. Это та же формула, что `worldToLocal` для точки, только для целой матрицы.' },
      { title: 'Свежие матрицы', text: '`updateWorldMatrix(updateParents, updateChildren)`: с `true` первым аргументом пересчитывает цепочку от корня. Без этого в третьем тесте используется матрица стола до сдвига, и чашка «прыгает» на 5.', code: `newParent.updateWorldMatrix(true, false);
child.updateWorldMatrix(true, false);` },
      { title: 'Новая локальная матрица', text: '`Matrix4` в three изменяемый: `copy` → `invert` → `multiply(b)` (умножение справа: `this = this · b`). Порядок важен: обратная нового родителя слева, мир ребёнка справа.', code: `const local = new THREE.Matrix4().copy(newParent.matrixWorld).invert().multiply(child.matrixWorld);` },
      { title: 'Обратно в числа', text: '`matrix` объекта каждый раз собирается из `position`, `quaternion`, `scale` (`matrixAutoUpdate = true`), поэтому записывать надо именно в них: `decompose` раскладывает матрицу на три части. `rotation` (углы Эйлера) обновится сам: он связан с `quaternion`. Затем `add` — он удаляет ребёнка из старого родителя.', code: `local.decompose(child.position, child.quaternion, child.scale);
newParent.add(child);` },
      { title: 'Проверка на числах', text: 'Мяч в мире (5, 0, 0) без родителя; рука в (1, 0, 0) с масштабом 2. Обратная руки: сначала минус сдвиг, потом деление на 2: (5 − 1) / 2 = 2. Масштаб мяча 1 / 2 = 0.5. Рука · local′: 2 · 2 + 1 = 5 — мяч на месте.' },
    ],
    mistakes: [
      'Порядок умножения наоборот (`мир ребёнка · обратная`) — для чистых сдвигов совпадает, с поворотами и масштабом — нет.',
      'Записать матрицу в `child.matrix` при включённом `matrixAutoUpdate`: при следующем `updateMatrixWorld` three пересоберёт её из старых `position/quaternion/scale`.',
      'Неравномерный масштаб родителя со сдвигом и поворотом даёт перекос, который `decompose` не выразит: так ведёт себя и настоящий `attach`; такой масштаб у узлов с детьми лучше не ставить.',
    ],
  },
  hints: [
    'Нужно: мир нового родителя · local′ = мир ребёнка. Выразите local′.',
    'Перед расчётом обновите матрицы: `updateWorldMatrix(true, false)` у обоих.',
    '`new THREE.Matrix4().copy(a).invert().multiply(b)` — это a⁻¹ · b; разложить — `m.decompose(child.position, child.quaternion, child.scale)`.',
  ],
});

export const fitRenderer = exercise({
  id: 'three-sg-fit-renderer',
  title: 'Размер холста: CSS, devicePixelRatio и лимит пикселей',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// fitRenderer(camera, cssWidth, cssHeight, dpr, maxPixels = 4_000_000) -> { width, height, pixelRatio } | null
// Считает, каким сделать буфер холста, и подгоняет камеру (вызывают из ResizeObserver).
//   cssWidth, cssHeight — размер холста на странице в CSS-пикселях (могут быть дробными);
//   dpr — window.devicePixelRatio.
//   pixelRatio = min(dpr, 2); но если пикселей буфера (cssWidth·cssHeight·pixelRatio²) больше maxPixels,
//     уменьшить pixelRatio так, чтобы их стало ровно maxPixels.
//   width, height — размер буфера: Math.floor(css · pixelRatio), как в renderer.setSize.
//   camera (PerspectiveCamera): aspect = cssWidth / cssHeight, и матрица проекции должна обновиться.
//   Если ширина или высота 0 (вкладка скрыта, блок свёрнут) — вернуть null и камеру не трогать.
export function fitRenderer(camera, cssWidth, cssHeight, dpr, maxPixels = 4_000_000) {
  camera.aspect = cssWidth / cssHeight;
  return { width: cssWidth, height: cssHeight, pixelRatio: dpr };
}
`,
  solution: `
import * as THREE from 'three';

export function fitRenderer(camera, cssWidth, cssHeight, dpr, maxPixels = 4_000_000) {
  if (!cssWidth || !cssHeight) return null;

  let pixelRatio = Math.min(dpr, 2);
  const area = cssWidth * cssHeight;
  if (area * pixelRatio * pixelRatio > maxPixels) pixelRatio = Math.sqrt(maxPixels / area);

  camera.aspect = cssWidth / cssHeight;
  camera.updateProjectionMatrix();

  return {
    width: Math.floor(cssWidth * pixelRatio),
    height: Math.floor(cssHeight * pixelRatio),
    pixelRatio,
  };
}
`,
  tests: `
const cam = () => new THREE.PerspectiveCamera(50, 1, 0.1, 100);

it('обычный экран: буфер равен CSS-размеру', () => {
  expect(fitRenderer(cam(), 800, 600, 1)).toEqual({ width: 800, height: 600, pixelRatio: 1 });
});

it('ретина: буфер вдвое больше по каждой стороне', () => {
  expect(fitRenderer(cam(), 800, 600, 2)).toEqual({ width: 1600, height: 1200, pixelRatio: 2 });
});

it('DPR 3 ограничен двойкой', () => {
  expect(fitRenderer(cam(), 400, 300, 3)).toEqual({ width: 800, height: 600, pixelRatio: 2 });
});

it('большой экран: pixelRatio уменьшен до лимита пикселей', () => {
  const res = fitRenderer(cam(), 3000, 2000, 2);
  expect(res.pixelRatio).toBeCloseTo(Math.sqrt(4_000_000 / 6_000_000), 9);
  expect(res.width).toBe(2449);
  expect(res.height).toBe(1632);
  expect(res.width * res.height).toBeLessThanOrEqual(4_000_000);
});

it('дробные CSS-размеры округляются вниз', () => {
  expect(fitRenderer(cam(), 333.5, 200.25, 1.5)).toEqual({ width: 500, height: 300, pixelRatio: 1.5 });
  // 101 · 1.5 = 151.5, 67 · 1.5 = 100.5: вниз, а не к ближайшему
  expect(fitRenderer(cam(), 101, 67, 1.5)).toEqual({ width: 151, height: 100, pixelRatio: 1.5 });
});

it('камера: aspect и обновлённая матрица проекции', () => {
  const c = cam();
  fitRenderer(c, 800, 400, 1);
  expect(c.aspect).toBe(2);
  const ref = new THREE.PerspectiveCamera(50, 2, 0.1, 100);
  expect(c.projectionMatrix.elements[0]).toBeCloseTo(ref.projectionMatrix.elements[0], 9);
});

it('нулевой размер: null и камера не тронута', () => {
  const c = cam();
  const before = c.projectionMatrix.elements[0];
  expect(fitRenderer(c, 0, 600, 2)).toBeNull();
  expect(fitRenderer(c, 800, 0, 2)).toBeNull();
  expect(c.aspect).toBe(1);
  expect(c.projectionMatrix.elements[0]).toBe(before);
});
`,
  walkthrough: {
    steps: [
      { title: 'Две ширины у холста', text: '`canvas.width` — сколько пикселей в буфере, куда рисует видеокарта; CSS-ширина — сколько места холст занимает на странице. На экране с `devicePixelRatio = 2` один CSS-пиксель — это 2×2 физических. Буфер 800×600 на месте 800×600 CSS растягивается вдвое — мыло. Чтобы было резко, буфер должен быть `css · dpr`.' },
      { title: 'Ограничения', text: 'Пикселей вчетверо больше — фрагментный шейдер работает вчетверо больше раз. Поэтому DPR ограничивают двойкой (разница между 2 и 3 на телефоне почти не видна), а на огромных экранах — общим числом пикселей. Площадь буфера = `area · pr²`; чтобы она стала `maxPixels`, `pr = √(maxPixels / area)`.', code: `let pixelRatio = Math.min(dpr, 2);
if (area * pixelRatio * pixelRatio > maxPixels) pixelRatio = Math.sqrt(maxPixels / area);` },
      { title: 'Камера', text: 'Соотношение сторон берётся из CSS-размера (от DPR оно не зависит). Матрица проекции в three не пересчитывается сама при изменении `aspect`, `fov`, `near`, `far` — нужен `updateProjectionMatrix()`, иначе картинка растянута.', code: `camera.aspect = cssWidth / cssHeight;
camera.updateProjectionMatrix();` },
      { title: 'Ноль', text: 'Скрытый блок даёт размер 0. `0 / 600 = 0`, `800 / 0 = Infinity` — в матрице появятся `Infinity` и `NaN`, и сцена пропадёт до перезагрузки. Поэтому при нуле ничего не меняем.' },
      { title: 'Проверка на числах', text: '3000×2000 при DPR 2: 6 000 000 · 4 = 24 млн пикселей > 4 млн. `pr = √(4/6) ≈ 0.8165`; ширина `floor(3000 · 0.8165) = 2449`, высота `floor(2000 · 0.8165) = 1632`, итого 3 996 768 ≤ 4 млн.' },
    ],
    mistakes: [
      'Делить `aspect` на DPR или брать его из размера буфера после округления — пропорции чуть плывут.',
      'Забыть `updateProjectionMatrix()` — изменение `aspect` не видно, картинка растянута.',
      'Брать `dpr` без ограничения: на телефоне с DPR 3 — в 9 раз больше работы, чем при 1.',
    ],
  },
  hints: [
    'Сначала проверьте ноль: `if (!cssWidth || !cssHeight) return null`.',
    'Пикселей в буфере `cssWidth · cssHeight · pr²`. Из условия «равно maxPixels» выразите pr.',
    'После `camera.aspect = …` нужен `camera.updateProjectionMatrix()`.',
  ],
});

export const frameLoop = exercise({
  id: 'three-sg-frame-loop',
  title: '🔧 Свой цикл кадра: delta, пауза и фиксированный шаг',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// createFrameLoop({ update, fixedUpdate, render, step = 1/60, maxDelta = 0.1 })
//   -> { frame(timeMs), pause(), resume(), elapsed }    (elapsed — геттер, секунды)
// frame(timeMs) вызывают из renderer.setAnimationLoop с временем кадра в миллисекундах. За один кадр:
//   1) delta = (timeMs − время прошлого кадра) / 1000, но не больше maxDelta;
//      на самом первом кадре и на первом кадре после resume() delta = 0;
//   2) fixedUpdate(step) — столько раз, сколько целых step накопилось; остаток переносится в следующий кадр;
//   3) update(delta, elapsed) — ровно один раз; elapsed — сумма всех delta;
//   4) render(alpha) — ровно один раз; alpha = накопленный остаток / step (от 0 до 1).
// pause(): кадры ничего не вызывают и время не копят. resume(): продолжить без скачка.
// Любой колбэк может отсутствовать.
export function createFrameLoop(options) {
  return { frame() {}, pause() {}, resume() {}, elapsed: 0 };
}
`,
  solution: `
import * as THREE from 'three';

export function createFrameLoop({ update, fixedUpdate, render, step = 1 / 60, maxDelta = 0.1 }) {
  let last = null;     // время прошлого кадра, мс; null — «следующий кадр первый»
  let paused = false;
  let acc = 0;         // накопленное, но ещё не отданное физике время
  let elapsed = 0;

  return {
    frame(timeMs) {
      if (paused) return;
      const delta = last === null ? 0 : Math.min((timeMs - last) / 1000, maxDelta);
      last = timeMs;

      acc += delta;
      while (acc >= step) {
        fixedUpdate?.(step);
        acc -= step;
      }

      elapsed += delta;
      update?.(delta, elapsed);
      render?.(acc / step);
    },
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
      last = null; // время паузы не считаем
    },
    get elapsed() {
      return elapsed;
    },
  };
}
`,
  tests: `
function spy() {
  const calls = [];
  const fn = (...args) => calls.push(args);
  fn.calls = calls;
  return fn;
}
function make(opts = {}) {
  const update = spy();
  const fixedUpdate = spy();
  const render = spy();
  const loop = createFrameLoop({ update, fixedUpdate, render, ...opts });
  return { loop, update, fixedUpdate, render };
}

it('первый кадр: delta = 0, физика не шагает, рисуем один раз', () => {
  const { loop, update, fixedUpdate, render } = make();
  loop.frame(1000);
  expect(update.calls).toEqual([[0, 0]]);
  expect(fixedUpdate.calls).toEqual([]);
  expect(render.calls).toEqual([[0]]);
});

it('delta в секундах и elapsed — сумма', () => {
  const { loop, update } = make();
  loop.frame(1000);
  loop.frame(1016);
  loop.frame(1048);
  expect(update.calls[1][0]).toBeCloseTo(0.016, 9);
  expect(update.calls[2][0]).toBeCloseTo(0.032, 9);
  expect(update.calls[2][1]).toBeCloseTo(0.048, 9);
  expect(loop.elapsed).toBeCloseTo(0.048, 9);
});

it('фиксированный шаг: целые шаги сейчас, остаток — в alpha и в следующий кадр', () => {
  const { loop, fixedUpdate, render } = make({ step: 0.25, maxDelta: 1 });
  loop.frame(1000);
  loop.frame(1625); // 0.625 с = 2 шага + 0.125
  expect(fixedUpdate.calls).toEqual([[0.25], [0.25]]);
  expect(render.calls[1][0]).toBeCloseTo(0.5, 9);
  loop.frame(1750); // 0.125 + 0.125 = ровно шаг
  expect(fixedUpdate.calls.length).toBe(3);
  expect(render.calls[2][0]).toBeCloseTo(0, 9);
});

it('частый экран: шаги физики копятся через несколько кадров', () => {
  const { loop, fixedUpdate } = make({ step: 0.25, maxDelta: 1 });
  loop.frame(0);
  loop.frame(125);
  expect(fixedUpdate.calls.length).toBe(0);
  loop.frame(250);
  expect(fixedUpdate.calls.length).toBe(1);
});

it('долгий кадр ограничен maxDelta (вкладка была скрыта)', () => {
  const { loop, update, fixedUpdate } = make({ step: 0.03 });
  loop.frame(0);
  loop.frame(5000);
  expect(update.calls[1][0]).toBeCloseTo(0.1, 9);
  expect(fixedUpdate.calls.length).toBe(3);
});

it('пауза: ничего не вызывается; после resume нет скачка', () => {
  const { loop, update, render } = make();
  loop.frame(0);
  loop.frame(16);
  loop.pause();
  loop.frame(32);
  loop.frame(9000);
  expect(update.calls.length).toBe(2);
  expect(render.calls.length).toBe(2);
  loop.resume();
  loop.frame(9016);
  expect(update.calls[2][0]).toBe(0);
  loop.frame(9032);
  expect(update.calls[3][0]).toBeCloseTo(0.016, 9);
  expect(loop.elapsed).toBeCloseTo(0.032, 9);
});

it('колбэки необязательны', () => {
  const loop = createFrameLoop({});
  loop.frame(0);
  loop.frame(16);
  expect(loop.elapsed).toBeCloseTo(0.016, 9);
});

it('порядок в кадре: физика → update → render', () => {
  const log = [];
  const loop = createFrameLoop({
    step: 0.01,
    fixedUpdate: () => log.push('fixed'),
    update: () => log.push('update'),
    render: () => log.push('render'),
  });
  loop.frame(0);
  log.length = 0;
  loop.frame(15);
  expect(log).toEqual(['fixed', 'update', 'render']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем delta', text: '`setAnimationLoop` вызывает колбэк перед каждой перерисовкой экрана: 60 раз в секунду на обычном мониторе, 120 — на игровом, 30 — на слабом ноутбуке. Если в кадре писать `rotation.y += 0.01`, на 120 Гц всё крутится вдвое быстрее. Скорость умножают на время кадра: `rotation.y += speed · delta`.' },
      { title: 'Первый кадр и пауза', text: 'Без прошлого кадра delta не из чего считать — 0. После паузы — тоже 0, иначе первый кадр получит всю длину паузы. Поэтому `resume` просто забывает время прошлого кадра.', code: `const delta = last === null ? 0 : Math.min((timeMs - last) / 1000, maxDelta);` },
      { title: 'Ограничение', text: 'Вкладку скрыли на минуту — браузер перестал вызывать кадры. Первый кадр после возвращения принесёт delta = 60 с: объекты пролетят сквозь стены, физика сделает 3600 шагов и подвесит страницу. `maxDelta` = 0.1 с: после долгой паузы мир просто «подтормаживает» на кадр.' },
      { title: 'Фиксированный шаг', text: 'Физике нужен одинаковый шаг: с разным dt одна и та же сцена ведёт себя по-разному, и столкновения не повторяются. Время копится в `acc`, и физика шагает целыми `step`; остаток ждёт следующего кадра. При 144 Гц бывает кадр без шага физики, при 30 Гц — два шага за кадр.', code: `acc += delta;
while (acc >= step) {
  fixedUpdate?.(step);
  acc -= step;
}` },
      { title: 'alpha', text: 'Между шагами физики остался кусок времени `acc`. Если рисовать физические объекты в позиции последнего шага, движение дёргается. `alpha = acc / step` — доля пути до следующего шага: рисуют `lerp(прошлая, текущая, alpha)` (интерполяция из 37/03).', code: `render?.(acc / step);` },
      { title: 'Проверка на числах', text: 'step = 0.25 с. Кадр через 0.625 с: два шага (0.5), остаток 0.125, alpha = 0.5. Следующий кадр через 0.125: остаток 0.125 + 0.125 = 0.25 — ещё один шаг, alpha = 0.' },
    ],
    mistakes: [
      '`if` вместо `while`: при низкой частоте кадров физика отстаёт от времени всё сильнее.',
      'Сбрасывать `acc = 0` в каждом кадре: остаток пропадает, и физика идёт медленнее, чем часы.',
      'Без `maxDelta` — «спираль смерти»: кадр тормозит → шагов больше → кадр тормозит ещё сильнее.',
      'Хранить `elapsed` как `timeMs − время старта`: пауза в него попадёт.',
    ],
  },
  hints: [
    'Состояние в замыкании: `last` (время прошлого кадра или `null`), `paused`, `acc`, `elapsed`.',
    'delta: `last === null ? 0 : Math.min((timeMs - last) / 1000, maxDelta)`; `resume` ставит `last = null`.',
    'Шаги: `while (acc >= step) { fixedUpdate?.(step); acc -= step; }`, потом `update?.(delta, elapsed)` и `render?.(acc / step)`.',
    'elapsed отдайте геттером: `get elapsed() { return elapsed; }`.',
  ],
});

export const solarDemo = playground({
  id: 'three-sg-solar-demo',
  env: 'react',
  title: 'Настоящая сцена: граф, цикл кадра, ResizeObserver и dispose',
  code: `
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export default function App() {
  const host = useRef(null);
  const api = useRef({ paused: false, wrong: false, sharp: true, refit: () => {}, reparent: () => {} });
  const [paused, setPaused] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [sharp, setSharp] = useState(true);
  const [info, setInfo] = useState('');

  useEffect(() => {
    const el = host.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    // setSize(w, h, false) не трогает CSS: размер на странице задаём сами
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1020');
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    camera.position.set(0, 30, 34);
    camera.lookAt(0, 0, 0);

    // Граф: шарниры (Object3D) крутятся, масштаб — только у мешей
    const sphere = new THREE.SphereGeometry(1, 32, 16);
    const sunMat = new THREE.MeshBasicMaterial({ color: '#ffb020' });
    const earthMat = new THREE.MeshStandardMaterial({ color: '#3b82f6', roughness: 0.8 });
    const moonMat = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 1 });

    const solarSystem = new THREE.Object3D();
    scene.add(solarSystem);
    const sunMesh = new THREE.Mesh(sphere, sunMat);
    sunMesh.scale.setScalar(2.5);
    solarSystem.add(sunMesh);
    const earthOrbit = new THREE.Object3D();
    earthOrbit.position.x = 10;
    solarSystem.add(earthOrbit);
    const earthMesh = new THREE.Mesh(sphere, earthMat);
    earthOrbit.add(earthMesh);
    const moonOrbit = new THREE.Object3D();
    moonOrbit.position.x = 2.5;
    earthOrbit.add(moonOrbit);
    const moonMesh = new THREE.Mesh(sphere, moonMat);
    moonMesh.scale.setScalar(0.4);
    moonOrbit.add(moonMesh);

    // Оси шарниров: видно, кто и как повёрнут
    const axes = [new THREE.AxesHelper(6), new THREE.AxesHelper(3)];
    solarSystem.add(axes[0]);
    earthOrbit.add(axes[1]);

    // Свет из центра Солнца: интенсивность в канделах, затухание как 1/d²
    scene.add(new THREE.PointLight('#ffffff', 500, 0, 2));
    scene.add(new THREE.AmbientLight('#ffffff', 0.15));

    // Размер: буфер = CSS · pixelRatio, aspect — из CSS
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(api.current.sharp ? Math.min(window.devicePixelRatio, 2) : 0.5);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    fit();

    api.current.refit = fit;
    api.current.reparent = (bad) => (bad ? sunMesh : solarSystem).add(earthOrbit);

    // Цикл кадра: Timer вместо устаревшего Clock, delta ограничен
    const timer = new THREE.Timer();
    timer.connect(document); // после скрытой вкладки delta = 0
    let frames = 0;
    renderer.setAnimationLoop((time) => {
      timer.update(time);
      const dt = Math.min(timer.getDelta(), 0.1);
      if (!api.current.paused) {
        solarSystem.rotation.y += dt * 0.3;
        earthOrbit.rotation.y += dt * 2;
      }
      renderer.render(scene, camera);
      if (++frames % 20 === 0) {
        const r = renderer.info.render;
        const b = renderer.getDrawingBufferSize(new THREE.Vector2());
        setInfo('буфер ' + b.x + '×' + b.y + ' · вызовов отрисовки: ' + r.calls + ' · треугольников: ' + r.triangles);
      }
    });

    // Уборка: без неё каждое размонтирование оставляет в памяти видеокарты буферы и контекст WebGL
    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      timer.dispose();
      sphere.dispose();
      sunMat.dispose();
      earthMat.dispose();
      moonMat.dispose();
      axes.forEach((a) => a.dispose());
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  const btn = { marginRight: 8, padding: '4px 10px', borderRadius: 6, border: '1px solid #888', background: 'transparent', color: 'inherit', cursor: 'pointer' };

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ marginBottom: 8, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        <button style={btn} onClick={() => { api.current.paused = !paused; setPaused(!paused); }}>
          {paused ? '▶ продолжить' : '⏸ пауза'}
        </button>
        <label>
          <input type="checkbox" checked={wrong} onChange={(e) => { api.current.reparent(e.target.checked); setWrong(e.target.checked); }} />
          {' '}earthOrbit — ребёнок sunMesh (масштаб 2.5)
        </label>
        <label>
          <input type="checkbox" checked={!sharp} onChange={(e) => { api.current.sharp = !e.target.checked; api.current.refit(); setSharp(!e.target.checked); }} />
          {' '}pixelRatio 0.5 (мыло)
        </label>
      </div>
      <div ref={host} style={{ width: '100%', height: 320, borderRadius: 8, overflow: 'hidden', resize: 'vertical' }} />
      <div style={{ marginTop: 6, fontSize: 13, opacity: 0.8 }}>{info}</div>
    </div>
  );
}
`,
});
