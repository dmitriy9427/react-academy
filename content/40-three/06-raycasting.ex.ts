import { exercise, playground, predict, quiz } from '../../src/data/types';

// ───────────────────────── квизы и предсказание ─────────────────────────

export const rectQuiz = quiz({
  id: 'three-ray-rect-quiz',
  level: 'M',
  question:
    'Холст (`<canvas>`) занимает 600×400 пикселей и стоит в странице со смещением: его левый верхний угол в точке (200, 100) окна. Пользователь кликает в самый центр холста. Как получить правильные NDC-координаты клика?',
  code: `const rect = canvas.getBoundingClientRect(); // left 200, top 100, width 600, height 400
// событие: event.clientX = 500, event.clientY = 300`,
  options: [
    { text: 'x = ((500 − 200) / 600) · 2 − 1 = 0,  y = −((300 − 100) / 400) · 2 + 1 = 0', correct: true, explain: 'Сначала вычитаем смещение холста (`rect.left`, `rect.top`), потом делим на размер холста, а не окна. Центр холста — это NDC (0, 0).' },
    { text: 'x = (500 / window.innerWidth) · 2 − 1, y = −(300 / window.innerHeight) · 2 + 1', explain: 'Так работает только если холст занимает всё окно и стоит в его углу. Здесь смещение и размер другие: клик в центре холста даст точку, далёкую от (0, 0), и объекты будут «выбираться» со сдвигом.' },
    { text: 'x = (500 / 600) · 2 − 1, y = (300 / 400) · 2 − 1', explain: 'Две ошибки сразу: не вычтено смещение холста, и у `y` не перевёрнут знак. В пикселях `y` растёт вниз, а в NDC — вверх.' },
    { text: 'Достаточно `event.offsetX / 600`, это то же самое и не нужно ничего знать про NDC', explain: '`offsetX` считается от краёв элемента, на котором сработало событие, но это ещё не NDC: нужно перейти к диапазону −1…1 и перевернуть `y`. К тому же при вложенных элементах `offsetX` считается от края ребёнка, а не холста.' },
  ],
});

export const visibleQuiz = quiz({
  id: 'three-ray-visible-quiz',
  level: 'M',
  question:
    'Вы скрыли кнопку-куб, написав `button.visible = false`. Пользователь кликает туда, где куб был. Что сделает `raycaster.intersectObjects(scene.children)`?',
  options: [
    { text: 'Вернёт попадание в скрытый куб: `Raycaster` не смотрит на `visible`', correct: true, explain: 'Это неожиданно, но так и есть: `visible` — флаг для рендерера, а луч считает пересечение с геометрией сам. Скрытые объекты нужно отфильтровать вручную (или повесить на них слой, который луч не слушает).' },
    { text: 'Не вернёт ничего: невидимое не пересекается', explain: 'Проверено запуском r187: скрытый меш по-прежнему попадает в результат. Невидимость — забота рендерера, а не `Raycaster`.' },
    { text: 'Бросит ошибку: скрытый объект нельзя проверять', explain: 'Ошибки не будет, проверка выполняется как обычно.' },
    { text: 'Вернёт пустой массив для всей сцены, пока объект скрыт', explain: 'Остальные объекты проверяются как обычно.' },
  ],
});

export const perfQuiz = quiz({
  id: 'three-ray-perf-quiz',
  level: 'M',
  question:
    'Сцена из 800 000 треугольников. На каждый `pointermove` вы зовёте `raycaster.intersectObjects(scene.children)`, и при движении мыши кадры падают. Что сделать в первую очередь?',
  options: [
    { text: 'Считать луч не чаще раза за кадр и не по всей сцене: только по интерактивным объектам (слой или список), при необходимости — по упрощённым «невидимым» копиям', correct: true, explain: '`pointermove` может приходить чаще, чем кадры (до сотен раз в секунду на хорошей мыши). Достаточно запомнить координаты в событии и посчитать один луч в цикле кадра. А ограничение набора объектов уменьшает число проверяемых треугольников.' },
    { text: 'Заменить `Raycaster` на `new THREE.Raycaster()` внутри обработчика, чтобы он не накапливал состояние', explain: 'Создание объекта на каждое событие только добавляет мусор для сборщика. Результат тут не накапливается: `intersectObjects` каждый раз возвращает новый массив, а сам `Raycaster` — лёгкий объект, его надо создать один раз.' },
    { text: 'Увеличить `raycaster.far`', explain: 'Это ничего не ускорит: `far` по умолчанию бесконечность. Уменьшение `far` может слегка сократить работу, но не решает проблему 800 тысяч треугольников.' },
    { text: 'Вызывать `scene.updateMatrixWorld()` перед каждым лучом', explain: 'Обновление матриц нужно только если объекты двигались, и оно само по себе затратно на большой сцене. Узкое место — перебор треугольников.' },
  ],
});

export const planePredict = predict({
  id: 'three-ray-plane-predict',
  level: 'M',
  code: `// Луч: o + t·d. Плоскость задана нормалью n и числом c: точка p лежит на ней, когда n·p + c = 0.
const o = [0, 4, 6];        // начало луча (камера)
const d = [0, -1, -0.5];    // направление луча
const n = [0, 1, 0];        // нормаль плоскости (пол)
const c = 0;

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const t = -(dot(n, o) + c) / dot(n, d);
const hit = o.map((v, i) => v + d[i] * t);
console.log(t);
console.log(hit);`,
  expected: ['4', '[ 0, 0, 4 ]'],
});

// ───────────────────────── песочница ─────────────────────────

export const pickDemo = playground({
  id: 'three-ray-pick-demo',
  env: 'react',
  title: 'Сетка кубов: луч из указателя, instanceId, подсветка и клик без перетаскивания',
  code: `
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const N = 9; // сетка N×N кубов в одном InstancedMesh

export default function App() {
  const host = useRef(null);
  const out = useRef(null);
  const api = useRef({});
  const [bug, setBug] = useState(false);
  api.current.bug = bug;

  useEffect(() => {
    const el = host.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const canvas = renderer.domElement;
    canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:none';
    el.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1020');
    scene.add(new THREE.HemisphereLight('#ffffff', '#223', 1.8));
    const sun = new THREE.DirectionalLight('#ffffff', 2);
    sun.position.set(3, 6, 4);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 9, 9);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();

    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), new THREE.MeshStandardMaterial(), N * N);
    scene.add(mesh);
    const lifted = new Array(N * N).fill(false);
    let hovered = -1;
    const base = new THREE.Color('#38bdf8');
    const hot = new THREE.Color('#fbbf24');
    const on = new THREE.Color('#34d399');
    const m4 = new THREE.Matrix4();
    function paint(i) {
      const x = (i % N) - (N - 1) / 2;
      const z = Math.floor(i / N) - (N - 1) / 2;
      m4.makeTranslation(x, lifted[i] ? 0.6 : 0, z);
      mesh.setMatrixAt(i, m4);
      mesh.setColorAt(i, i === hovered ? hot : lifted[i] ? on : base);
    }
    for (let i = 0; i < N * N; i++) paint(i);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
    scene.updateMatrixWorld();

    const raycaster = new THREE.Raycaster(); // один на всё приложение, не на каждое событие
    const ndc = new THREE.Vector2();
    const render = () => renderer.render(scene, camera);

    function toNDC(e) {
      if (api.current.bug) { // типичная ошибка: размеры окна вместо размеров холста
        ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
      } else {
        const r = canvas.getBoundingClientRect();
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      }
    }
    function pick(e) {
      toNDC(e);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObject(mesh)[0] || null; // [0] — самое близкое попадание
      const id = hit ? hit.instanceId : -1;
      if (id !== hovered) {
        const prev = hovered;
        hovered = id;
        if (prev >= 0) paint(prev);
        if (id >= 0) paint(id);
        mesh.instanceColor.needsUpdate = true;
        canvas.style.cursor = id >= 0 ? 'pointer' : 'default';
        render(); // рендер по требованию: только когда что-то изменилось
      }
      out.current.textContent = hit
        ? 'instanceId ' + hit.instanceId + ' · distance ' + hit.distance.toFixed(2) + ' · point (' + hit.point.x.toFixed(2) + ', ' + hit.point.y.toFixed(2) + ', ' + hit.point.z.toFixed(2) + ') · ndc (' + ndc.x.toFixed(2) + ', ' + ndc.y.toFixed(2) + ')'
        : 'мимо · ndc (' + ndc.x.toFixed(2) + ', ' + ndc.y.toFixed(2) + ')';
      return id;
    }

    let down = null;
    const onDown = (e) => { down = { x: e.clientX, y: e.clientY, id: pick(e) }; };
    const onMove = (e) => { pick(e); };
    const onUp = (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const id = pick(e);
      if (moved < 5 && id >= 0 && id === down.id) { // клик: почти не сдвинулись и всё ещё над тем же кубом
        lifted[id] = !lifted[id];
        paint(id);
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor.needsUpdate = true;
        render();
      }
      down = null;
    };
    const onLeave = () => {
      if (hovered >= 0) { const p = hovered; hovered = -1; paint(p); mesh.instanceColor.needsUpdate = true; render(); }
      out.current.textContent = 'указатель вне холста';
    };
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointerleave', onLeave);

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix(); // без этого луч считается по старому aspect
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    return () => {
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointerleave', onLeave);
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
      renderer.dispose();
      el.removeChild(canvas);
    };
  }, []);

  return (
    <div style={{ fontFamily: 'sans-serif', padding: '0 0 0 48px' }}>
      <div ref={host} style={{ height: 320 }} />
      <label style={{ display: 'block', marginTop: 6, fontSize: 14 }}>
        <input type="checkbox" checked={bug} onChange={(e) => setBug(e.target.checked)} />{' '}
        считать NDC по размерам окна, а не холста (баг: подсветка уезжает)
      </label>
      <pre ref={out} style={{ margin: '6px 0 0', fontSize: 13 }}>наведи указатель на кубы</pre>
      <div style={{ fontSize: 13, opacity: 0.8 }}>Клик поднимает куб. Нажми, сдвинь указатель больше чем на 5 пикселей и отпусти: это перетаскивание, куб не поднимется.</div>
    </div>
  );
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const toNdc = exercise({
  id: 'three-ray-to-ndc',
  title: 'Пиксели мыши → NDC',
  level: 'J',
  env: 'react',
  starter: `
import * as THREE from 'three';

// toNDC(clientX, clientY, rect) -> { x, y } в нормализованных координатах (NDC).
//   clientX, clientY — позиция указателя в окне (как у события мыши);
//   rect — { left, top, width, height } холста (то, что вернул бы canvas.getBoundingClientRect()).
// Левый край холста -> x = -1, правый -> x = 1; верхний край -> y = 1, нижний -> y = -1 (ось y в NDC смотрит ВВЕРХ).
export function toNDC(clientX, clientY, rect) {
  return { x: 0, y: 0 };
}

// rayFromPointer(clientX, clientY, rect, camera) -> THREE.Ray (копия) — луч из камеры через точку на холсте.
// Нужно: перевести пиксели в NDC и спросить у Raycaster.setFromCamera.
export function rayFromPointer(clientX, clientY, rect, camera) {
  return null;
}
`,
  solution: `
import * as THREE from 'three';

export function toNDC(clientX, clientY, rect) {
  return {
    x: ((clientX - rect.left) / rect.width) * 2 - 1,
    y: -((clientY - rect.top) / rect.height) * 2 + 1,
  };
}

export function rayFromPointer(clientX, clientY, rect, camera) {
  const raycaster = new THREE.Raycaster();
  const ndc = toNDC(clientX, clientY, rect);
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
  return raycaster.ray.clone();
}
`,
  tests: `
const rect = { left: 100, top: 50, width: 400, height: 200 };
const close = (a, b) => expect(a).toBeCloseTo(b, 6);

it('центр холста — это (0, 0), даже если холст сдвинут', () => {
  const p = toNDC(300, 150, rect);
  close(p.x, 0);
  close(p.y, 0);
});
it('левый верхний угол — (-1, 1), правый нижний — (1, -1)', () => {
  const a = toNDC(100, 50, rect);
  close(a.x, -1); close(a.y, 1);
  const b = toNDC(500, 250, rect);
  close(b.x, 1); close(b.y, -1);
});
it('пример из урока: клик (300, 100) даёт (0, 0.5)', () => {
  const p = toNDC(300, 100, rect);
  close(p.x, 0);
  close(p.y, 0.5);
});
it('ось y перевёрнута: ниже на экране — меньше y', () => {
  expect(toNDC(300, 200, rect).y).toBeLessThan(toNDC(300, 100, rect).y);
});
it('у холста с нулевым смещением работает так же', () => {
  const p = toNDC(150, 75, { left: 0, top: 0, width: 300, height: 150 });
  close(p.x, 0);
  close(p.y, 0);
});
it('луч через центр холста идёт из камеры строго вперёд', () => {
  const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 100);
  cam.position.set(0, 0, 5);
  cam.updateMatrixWorld();
  const ray = rayFromPointer(300, 150, rect, cam);
  expect(ray).toBeInstanceOf(THREE.Ray);
  expect(ray.origin.toArray()).toEqual([0, 0, 5]);
  close(ray.direction.x, 0); close(ray.direction.y, 0); close(ray.direction.z, -1);
});
it('луч через правый верхний угол совпадает с примером из урока', () => {
  const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 100);
  cam.position.set(0, 0, 5);
  cam.updateMatrixWorld();
  const ray = rayFromPointer(500, 50, rect, cam);
  close(ray.direction.x, 0.7071067811865476);
  close(ray.direction.y, 0.3535533905932738);
  close(ray.direction.z, -0.6123724356957945);
});
it('возвращается копия: второй вызов не меняет первый луч', () => {
  const cam = new THREE.PerspectiveCamera(60, 2, 0.1, 100);
  cam.position.set(0, 0, 5);
  cam.updateMatrixWorld();
  const a = rayFromPointer(300, 150, rect, cam);
  const before = a.direction.toArray();
  rayFromPointer(500, 50, rect, cam);
  expect(a.direction.toArray()).toEqual(before);
});
`,
  hints: [
    'Сначала вычти положение холста (`rect.left`, `rect.top`), потом дели на его размер (`rect.width`, `rect.height`): получится число от 0 до 1.',
    'Из 0…1 в −1…1: умножь на 2 и вычти 1. Для `y` ещё поменяй знак — в пикселях ось растёт вниз, в NDC вверх.',
    '`new THREE.Raycaster().setFromCamera(new THREE.Vector2(x, y), camera)` заполняет `raycaster.ray`; верни `raycaster.ray.clone()`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Откуда смещение', text: 'Событие мыши даёт позицию относительно окна, а холст может стоять где угодно. Поэтому сначала переходим в систему холста: вычитаем `left` и `top`. Дальше делим на размеры холста, а не окна.', code: `const px = (clientX - rect.left) / rect.width;   // 0 слева, 1 справа` },
      { title: 'В диапазон −1…1', text: 'NDC — квадрат от −1 до 1 по обеим осям. Растягиваем 0…1 на 0…2 и сдвигаем на −1.', code: `x = px * 2 - 1;` },
      { title: 'Переворот оси y', text: 'В пикселях строка 0 — вверху. В NDC верх — это y = 1. Поэтому считаем ту же формулу и меняем знак.', code: `y = -(py * 2 - 1);   // то же, что -py * 2 + 1` },
      { title: 'Луч', text: '`setFromCamera` берёт координаты NDC и камеру и ставит `ray.origin` в камеру, а `ray.direction` — в сторону точки на экране. Отдаём копию: `raycaster.ray` — внутренний объект, который перезаписывается следующим вызовом.', code: `raycaster.setFromCamera(new THREE.Vector2(x, y), camera);\nreturn raycaster.ray.clone();` },
    ],
    mistakes: [
      'Делить на `window.innerWidth`: работает только если холст на всё окно.',
      'Забыть перевернуть `y`: все объекты выбираются зеркально по вертикали.',
      'Вернуть `raycaster.ray` без `clone()`: ссылка меняется при следующем луче.',
    ],
  },
});

export const pickFirst = exercise({
  id: 'three-ray-pick-first',
  title: 'Какую кнопку нажали: pickFirst',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import * as THREE from 'three';

// pickFirst(root, camera, ndc) -> { target, point, distance } | null
//
// Ищем «интерактивный объект» под указателем.
//   • Интерактивный объект — тот, у кого (или у кого-то из предков) userData.pickable === true.
//     target — ближайший к мешу ПРЕДОК-«кнопка» (или сам меш), то есть Group, а не вложенный Mesh.
//   • Смотрим на самое близкое попадание луча. Если оно не принадлежит интерактивному объекту
//     (стена, пол) — это и есть ответ «ничего»: стена закрывает то, что за ней. Вернуть null.
//   • Скрытые объекты (visible === false у самого меша ИЛИ у любого его предка) под указателем не существуют:
//     луч должен «проходить» сквозь них к следующему.
//   • point — точка попадания, distance — расстояние от камеры.
// ndc — { x, y } в нормализованных координатах. root — любая вершина сцены.
//
// Эта версия «почти работает», но в игре кнопки иногда не нажимаются после движения, а скрытые — нажимаются.
export function pickFirst(root, camera, ndc) {
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
  const hits = raycaster.intersectObject(root, true);
  if (hits.length === 0) return null;
  const hit = hits[0];
  let node = hit.object;
  while (node) {
    if (node.userData.pickable) return { target: node, point: hit.point, distance: hit.distance };
    node = node.parent;
  }
  return null;
}
`,
  solution: `
import * as THREE from 'three';

function visibleInTree(obj) {
  for (let node = obj; node; node = node.parent) {
    if (!node.visible) return false;
  }
  return true;
}

export function pickFirst(root, camera, ndc) {
  camera.updateMatrixWorld();
  root.updateMatrixWorld(true);
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
  const hits = raycaster.intersectObject(root, true).filter((h) => visibleInTree(h.object));
  if (hits.length === 0) return null;
  const hit = hits[0];
  for (let node = hit.object; node; node = node.parent) {
    if (node.userData.pickable) return { target: node, point: hit.point, distance: hit.distance };
  }
  return null;
}
`,
  tests: `
const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
cam.position.set(0, 0, 10);
cam.updateMatrixWorld();
const ndcOf = (v) => {
  const p = v.clone().project(cam);
  return { x: p.x, y: p.y };
};
const box = (size = 1) => new THREE.Mesh(new THREE.BoxGeometry(size, size, size), new THREE.MeshBasicMaterial());
function button(name, x, y, z) {
  const g = new THREE.Group();
  g.name = name;
  g.userData.pickable = true;
  g.add(box());           // вложенный меш: target должен быть группой
  g.position.set(x, y, z);
  return g;
}
// Матрицы намеренно НЕ обновляются: позиции заданы после создания, как в приложении до первого рендера.
const scene = () => new THREE.Scene();

it('находит кнопку-группу, а не вложенный меш', () => {
  const root = scene();
  const a = button('A', 0, 0, 0);
  root.add(a);
  const r = pickFirst(root, cam, ndcOf(a.position));
  expect(r.target).toBe(a);
  expect(r.target.isGroup).toBe(true);
});
it('расстояние и точка: передняя грань куба 1×1×1 в начале координат, камера в z = 10', () => {
  const root = scene();
  const a = button('A', 0, 0, 0);
  root.add(a);
  const r = pickFirst(root, cam, { x: 0, y: 0 });
  expect(r.distance).toBeCloseTo(9.5, 5);
  expect(r.point.z).toBeCloseTo(0.5, 5);
});
it('из двух кнопок на одной линии взгляда выбирает ближайшую', () => {
  const root = scene();
  const near = button('near', 0, 0, 2);
  const far = button('far', 0, 0, -3);
  root.add(far, near);
  expect(pickFirst(root, cam, { x: 0, y: 0 }).target).toBe(near);
});
it('учитывает позицию, заданную до первого рендера (обновляет матрицы сам)', () => {
  const root = scene();
  const a = button('A', 3, 0, 0);
  const b = button('B', -3, 0, 0);
  root.add(a, b);
  expect(pickFirst(root, cam, ndcOf(b.position)).target).toBe(b);
  expect(pickFirst(root, cam, ndcOf(a.position)).target).toBe(a);
});
it('мимо всего — null', () => {
  const root = scene();
  root.add(button('A', 0, 0, 0));
  expect(pickFirst(root, cam, { x: 0.9, y: 0.9 })).toBeNull();
});
it('стена впереди закрывает кнопку за ней — null, а не кнопка', () => {
  const root = scene();
  const wall = box(2);
  wall.position.set(3, 0, 3);
  root.add(wall, button('B', 3, 0, -2));
  expect(pickFirst(root, cam, ndcOf(new THREE.Vector3(3, 0, 0)))).toBeNull();
});
it('скрытая кнопка не мешает: луч идёт к следующей', () => {
  const root = scene();
  const target = button('D', -3, 0, 0);
  const ghost = button('H', -1.5, 0, 5);       // стоит ровно на линии взгляда к D
  ghost.visible = false;
  root.add(target, ghost);
  expect(pickFirst(root, cam, ndcOf(target.position)).target).toBe(target);
});
it('предок со visible = false скрывает всё внутри', () => {
  const root = scene();
  const target = button('D', -3, 0, 0);
  const hiddenWrap = new THREE.Group();
  hiddenWrap.visible = false;
  const inner = button('inner', -1.5, 0, 5);
  hiddenWrap.add(inner);
  root.add(target, hiddenWrap);
  expect(pickFirst(root, cam, ndcOf(target.position)).target).toBe(target);
});
it('скрытая кнопка сама по себе не находится', () => {
  const root = scene();
  const a = button('A', 0, 0, 0);
  a.visible = false;
  root.add(a);
  expect(pickFirst(root, cam, { x: 0, y: 0 })).toBeNull();
});
it('кнопкой может быть и сам меш', () => {
  const root = scene();
  const m = box();
  m.userData.pickable = true;
  root.add(m);
  expect(pickFirst(root, cam, { x: 0, y: 0 }).target).toBe(m);
});
it('вложенность: кнопка внутри обычной группы со сдвигом', () => {
  const root = scene();
  const holder = new THREE.Group();
  holder.position.set(0, 2, 0);
  const a = button('A', 0, 0, 0);
  holder.add(a);
  root.add(holder);
  expect(pickFirst(root, cam, ndcOf(new THREE.Vector3(0, 2, 0))).target).toBe(a);
});
`,
  hints: [
    'Луч берёт `matrixWorld` объектов, а он обновляется рендерером. Если позиции заданы, а кадра ещё не было, матрицы устарели. Что нужно вызвать у `root` перед лучом?',
    '`Raycaster` не смотрит на `visible`. Отфильтруй попадания: поднимайся от `hit.object` по `parent` и проверяй `visible` у каждого.',
    'Фильтровать скрытые нужно ДО выбора ближайшего попадания, иначе скрытый объект «заслонит» видимый. А вот не-кнопки отфильтровывать нельзя: стена должна закрывать.',
  ],
  walkthrough: {
    steps: [
      { title: 'Ошибка 1: устаревшие матрицы', text: '`intersectObject` не вызывает `updateMatrixWorld`: он берёт `matrixWorld`, который пересчитывает рендерер при отрисовке кадра. Если вы только что поставили объект на место, луч ещё «видит» его в старой позиции. Явный вызов в начале решает проблему.', code: `camera.updateMatrixWorld();\nroot.updateMatrixWorld(true);` },
      { title: 'Ошибка 2: скрытые объекты', text: '`visible = false` останавливает отрисовку, но не пересечение. Приходится отфильтровать результат самим. Объект невидим, если `visible === false` у него или у любого предка.', code: `const visibleInTree = (o) => { for (let n = o; n; n = n.parent) if (!n.visible) return false; return true; };` },
      { title: 'Порядок: сначала видимость, потом «самое близкое»', text: 'Список попаданий отсортирован по `distance`. Если взять `hits[0]` до фильтра, невидимый объект впереди «украдёт» клик у настоящей кнопки.', code: `const hits = raycaster.intersectObject(root, true).filter((h) => visibleInTree(h.object));` },
      { title: 'Стена закрывает, но не является кнопкой', text: 'После выбора ближайшего видимого попадания идём вверх по предкам в поисках `userData.pickable`. Не нашли — вернули `null`: перед кнопкой стоит что-то непрозрачное.' },
    ],
    mistakes: [
      'Фильтровать список по `pickable` до выбора ближайшего: тогда клик «просквозит» через стену на кнопку за ней.',
      'Проверять только `hit.object.visible`: скрытый предок остаётся незамеченным.',
      'Вернуть вложенный `Mesh` вместо кнопки-группы: анимация и данные живут на группе.',
    ],
  },
});

export const dragOnPlane = exercise({
  id: 'three-ray-drag-plane',
  title: 'Перетаскивание по плоскости',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// createDragger(camera, plane) -> { start(ndc, object), move(ndc) -> boolean, end() }
//
// Перетаскивание объекта мышью по плоскости (пол, стол).
//   plane — THREE.Plane (точки p, для которых plane.normal · p + plane.constant = 0).
//   start(ndc, object) — захват: найти точку, где луч через ndc пересекает плоскость, и запомнить СМЕЩЕНИЕ
//       «позиция объекта − точка захвата» (чтобы объект не прыгал центром под указатель).
//       Вернуть true, если захват удался (луч пересёк плоскость), иначе false и ничего не запоминать.
//   move(ndc) — поставить объект в точку «пересечение луча с плоскостью + смещение».
//       Вернуть true, если сдвинули. Если луч плоскость не пересекает (смотрит в небо, параллелен ей) — вернуть false
//       и оставить объект как есть. Если перетаскивания нет (не было start или был end) — тоже false.
//   end() — закончить перетаскивание.
// ndc — { x, y }. Позицию объекта менять через object.position.
export function createDragger(camera, plane) {
  return {
    start(ndc, object) {
      return false;
    },
    move(ndc) {
      return false;
    },
    end() {},
  };
}
`,
  solution: `
import * as THREE from 'three';

export function createDragger(camera, plane) {
  const raycaster = new THREE.Raycaster();
  const hit = new THREE.Vector3();
  let object = null;
  const offset = new THREE.Vector3();

  const cast = (ndc) => {
    camera.updateMatrixWorld();
    raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), camera);
    return raycaster.ray.intersectPlane(plane, hit);
  };

  return {
    start(ndc, obj) {
      if (!cast(ndc)) return false;
      object = obj;
      offset.copy(obj.position).sub(hit);
      return true;
    },
    move(ndc) {
      if (!object) return false;
      if (!cast(ndc)) return false;
      object.position.copy(hit).add(offset);
      return true;
    },
    end() {
      object = null;
    },
  };
}
`,
  tests: `
const makeCam = () => {
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  cam.position.set(0, 10, 10);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  return cam;
};
const ndcOf = (cam, v) => {
  const p = v.clone().project(cam);
  return { x: p.x, y: p.y };
};
const floor = () => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const near = (v, arr) => arr.forEach((n, i) => expect(v.getComponent(i)).toBeCloseTo(n, 4));

it('без start перетаскивания нет: move возвращает false', () => {
  const d = createDragger(makeCam(), floor());
  expect(d.move({ x: 0, y: 0 })).toBe(false);
});
it('захват за точку, не за центр: объект не прыгает', () => {
  const cam = makeCam();
  const obj = new THREE.Object3D();
  obj.position.set(1, 0, 2);
  const d = createDragger(cam, floor());
  expect(d.start(ndcOf(cam, new THREE.Vector3(1.5, 0, 2.5)), obj)).toBe(true);
  expect(d.move(ndcOf(cam, new THREE.Vector3(1.5, 0, 2.5)))).toBe(true);
  near(obj.position, [1, 0, 2]);
});
it('двигается вслед за точкой на плоскости с сохранением смещения', () => {
  const cam = makeCam();
  const obj = new THREE.Object3D();
  obj.position.set(1, 0, 2);
  const d = createDragger(cam, floor());
  d.start(ndcOf(cam, new THREE.Vector3(1.5, 0, 2.5)), obj);
  d.move(ndcOf(cam, new THREE.Vector3(3, 0, 1)));
  near(obj.position, [2.5, 0, 0.5]);
});
it('высота объекта над плоскостью сохраняется (смещение включает и её)', () => {
  const cam = makeCam();
  const obj = new THREE.Object3D();
  obj.position.set(0, 0.5, 0);
  const d = createDragger(cam, floor());
  d.start(ndcOf(cam, new THREE.Vector3(0, 0, 0)), obj);
  d.move(ndcOf(cam, new THREE.Vector3(2, 0, 1)));
  near(obj.position, [2, 0.5, 1]);
});
it('работает с плоскостью, не проходящей через начало координат (y = 1)', () => {
  const cam = makeCam();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -1);
  const obj = new THREE.Object3D();
  obj.position.set(0, 1, 0);
  const d = createDragger(cam, plane);
  d.start(ndcOf(cam, new THREE.Vector3(0, 1, 0)), obj);
  d.move(ndcOf(cam, new THREE.Vector3(1, 1, -1)));
  near(obj.position, [1, 1, -1]);
});
it('работает и с вертикальной плоскостью (стена z = 0): z объекта не меняется', () => {
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  cam.position.set(0, 0, 10);
  cam.updateMatrixWorld();
  const wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const obj = new THREE.Object3D();
  obj.position.set(0, 0, 0.3);
  const d = createDragger(cam, wall);
  d.start(ndcOf(cam, new THREE.Vector3(0, 0, 0)), obj);
  d.move(ndcOf(cam, new THREE.Vector3(2, 1, 0)));
  near(obj.position, [2, 1, 0.3]);
});
it('луч выше горизонта плоскость не пересекает: false, объект на месте', () => {
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  cam.position.set(0, 3, 10);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const obj = new THREE.Object3D();
  const d = createDragger(cam, floor());
  d.start(ndcOf(cam, new THREE.Vector3(0, 0, 0)), obj);
  const before = obj.position.clone();
  expect(d.move({ x: 0, y: 1 })).toBe(false);
  expect(obj.position.equals(before)).toBe(true);
});
it('start мимо плоскости возвращает false и не включает перетаскивание', () => {
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  cam.position.set(0, 3, 10);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const obj = new THREE.Object3D();
  const d = createDragger(cam, floor());
  expect(d.start({ x: 0, y: 1 }, obj)).toBe(false);
  expect(d.move(ndcOf(cam, new THREE.Vector3(0, 0, 0)))).toBe(false);
});
it('после end объект больше не двигается', () => {
  const cam = makeCam();
  const obj = new THREE.Object3D();
  const d = createDragger(cam, floor());
  d.start(ndcOf(cam, new THREE.Vector3(0, 0, 0)), obj);
  d.end();
  expect(d.move(ndcOf(cam, new THREE.Vector3(2, 0, 0)))).toBe(false);
  near(obj.position, [0, 0, 0]);
});
it('новое перетаскивание считает смещение заново', () => {
  const cam = makeCam();
  const obj = new THREE.Object3D();
  const d = createDragger(cam, floor());
  d.start(ndcOf(cam, new THREE.Vector3(0.5, 0, 0)), obj);
  d.move(ndcOf(cam, new THREE.Vector3(2, 0, 0)));
  d.end();
  d.start(ndcOf(cam, new THREE.Vector3(2.5, 0, 0)), obj);
  d.move(ndcOf(cam, new THREE.Vector3(3.5, 0, 0)));
  near(obj.position, [2.5, 0, 0]);
});
`,
  hints: [
    '`raycaster.ray.intersectPlane(plane, target)` записывает точку в `target` и возвращает её, либо `null`, если пересечения нет (параллельно или плоскость за спиной).',
    'Смещение — это `object.position − точка захвата` (три числа, включая высоту). Запомни его в `start`.',
    'В `move`: найди точку на плоскости, прибавь смещение и скопируй в `object.position`. Если точки нет — ничего не трогай и верни `false`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему плоскость', text: 'Мышь двумерная, мир трёхмерный: по одной точке экрана нельзя понять, на какой глубине объект. Поэтому ограничиваем объект плоскостью (пол, стол) и ищем, где луч её пересекает.', code: `raycaster.ray.intersectPlane(plane, hit);` },
      { title: 'Смещение захвата', text: 'Ухватили куб за угол, но позицию куба задаёт его центр. Если сразу ставить центр под указатель, куб скачет. Запоминаем разность в момент захвата и прибавляем её при каждом шаге.', code: `offset.copy(obj.position).sub(hit);` },
      { title: 'Пересечения может не быть', text: 'Луч, смотрящий выше горизонта, или параллельный плоскости, её не пересекает: `intersectPlane` вернёт `null`. Тогда не двигаем и возвращаем `false`.' },
      { title: 'Шаг перетаскивания', text: 'Новая позиция — точка пересечения плюс смещение. Высота над плоскостью сохраняется, потому что она входит в смещение.', code: `object.position.copy(hit).add(offset);` },
    ],
    mistakes: [
      'Ставить `object.position.copy(hit)` без смещения: куб прыгает центром под указатель.',
      'Не проверять `null`: при взгляде выше горизонта `hit` остаётся прежним, объект «залипает» (или, что хуже, сломается при обращении к `null`).',
      'Создавать новый `Raycaster` и `Vector3` на каждое движение мыши (десятки раз в секунду): хватит одного.',
    ],
  },
});

export const pointerManager = exercise({
  id: 'three-ray-pointer-manager',
  title: '🔧 createPointerManager: enter, leave, click и drag',
  level: 'S',
  env: 'react',
  starter: `
// createPointerManager({ pick, onEnter, onLeave, onClick, onDragStart, onDrag, onDragEnd, dragThreshold })
//   -> { move(x, y), down(x, y), up(x, y), leave() }
//
// Мини-версия событий, которые three/R3F строят над лучом. Здесь нет three: ядро — только логика состояний.
//   pick(x, y) — возвращает КЛЮЧ объекта под точкой (строка или число, например 'cube:12') либо null.
//       Ключ, а не объект попадания: каждый луч даёт новый объект hit, и сравнивать их по ссылке нельзя.
//       Для InstancedMesh ключ — mesh.uuid + ':' + instanceId.
//   x, y — позиция указателя в пикселях. dragThreshold — сколько пикселей можно сдвинуться и всё ещё считать это кликом
//       (по умолчанию 5; "сдвинулся больше порога" = расстояние строго больше dragThreshold).
//
// move(x, y), когда кнопка НЕ нажата: если ключ изменился —
//     сначала onLeave(старый) (если он был), потом onEnter(новый) (если он есть).
// down(x, y): запоминает точку и ключ под ней (событий нет).
// move(x, y), когда кнопка нажата: пока сдвиг от точки нажатия не больше порога — ничего.
//     Как только сдвиг стал больше порога, это перетаскивание ОДИН раз начинается: onDragStart(ключ_при_нажатии),
//     если на нажатии был объект; затем на каждом move — onDrag(ключ, dx, dy), где dx, dy — сдвиг от точки нажатия.
//     Если нажатие было по пустому месту, onDragStart/onDrag не вызываются, но «сдвиг был» запоминается.
//     Во время нажатия enter/leave не вызываются (подсветка не бегает).
// up(x, y): если было перетаскивание — onDragEnd(ключ). Иначе, если сдвиг за всё время нажатия не превысил порог
//     (даже если указатель выходил за порог и вернулся — это уже не клик!) и под указателем тот же ключ, что был при
//     нажатии, и он не null — onClick(ключ). После этого обновить hover как при обычном move.
// leave(): указатель ушёл с холста. Если кнопка не нажата и есть hover — onLeave(ключ) и hover сбрасывается.
//     Пока кнопка нажата — игнорировать.
export function createPointerManager(options) {
  return {
    move(x, y) {},
    down(x, y) {},
    up(x, y) {},
    leave() {},
  };
}
`,
  solution: `
export function createPointerManager(options) {
  const { pick, onEnter, onLeave, onClick, onDragStart, onDrag, onDragEnd, dragThreshold = 5 } = options;
  let hovered = null;
  let pressed = null; // { x, y, key, moved, dragging }

  const updateHover = (x, y) => {
    const key = pick(x, y);
    if (key === hovered) return;
    if (hovered !== null && onLeave) onLeave(hovered);
    hovered = key;
    if (key !== null && onEnter) onEnter(key);
  };

  return {
    move(x, y) {
      if (!pressed) {
        updateHover(x, y);
        return;
      }
      const dx = x - pressed.x;
      const dy = y - pressed.y;
      if (!pressed.moved && Math.hypot(dx, dy) > dragThreshold) {
        pressed.moved = true;
        if (pressed.key !== null) {
          pressed.dragging = true;
          if (onDragStart) onDragStart(pressed.key);
        }
      }
      if (pressed.dragging && onDrag) onDrag(pressed.key, dx, dy);
    },
    down(x, y) {
      pressed = { x, y, key: pick(x, y), moved: false, dragging: false };
    },
    up(x, y) {
      if (!pressed) return;
      const p = pressed;
      pressed = null;
      if (p.dragging) {
        if (onDragEnd) onDragEnd(p.key);
      } else if (!p.moved && p.key !== null && pick(x, y) === p.key) {
        if (onClick) onClick(p.key);
      }
      updateHover(x, y);
    },
    leave() {
      if (pressed) return;
      if (hovered !== null && onLeave) onLeave(hovered);
      hovered = null;
    },
  };
}
`,
  tests: `
// Мир для теста: «объекты» — полосы по x: A занимает x 0..49, B — x 50..99, остальное — пусто.
const pick = (x) => (x >= 0 && x < 50 ? 'A' : x >= 50 && x < 100 ? 'B' : null);
function setup(extra = {}) {
  const log = [];
  const m = createPointerManager({
    pick,
    onEnter: (k) => log.push('enter ' + k),
    onLeave: (k) => log.push('leave ' + k),
    onClick: (k) => log.push('click ' + k),
    onDragStart: (k) => log.push('dragStart ' + k),
    onDrag: (k, dx, dy) => log.push('drag ' + k + ' ' + dx + ',' + dy),
    onDragEnd: (k) => log.push('dragEnd ' + k),
    ...extra,
  });
  return { m, log };
}

it('наведение: enter при входе на объект, один раз, пока он тот же', () => {
  const { m, log } = setup();
  m.move(10, 0);
  m.move(20, 0);
  expect(log).toEqual(['enter A']);
});
it('переход с объекта на объект: сначала leave, потом enter', () => {
  const { m, log } = setup();
  m.move(10, 0);
  m.move(60, 0);
  expect(log).toEqual(['enter A', 'leave A', 'enter B']);
});
it('уход с объекта в пустоту: leave без enter', () => {
  const { m, log } = setup();
  m.move(10, 0);
  m.move(200, 0);
  expect(log).toEqual(['enter A', 'leave A']);
});
it('движение по пустоте событий не даёт', () => {
  const { m, log } = setup();
  m.move(200, 0);
  m.move(300, 0);
  expect(log).toEqual([]);
});
it('простой клик: down и up на месте — onClick', () => {
  const { m, log } = setup();
  m.move(10, 10);
  m.down(10, 10);
  m.up(10, 10);
  expect(log).toEqual(['enter A', 'click A']);
});
it('дрожание руки в пределах порога остаётся кликом', () => {
  const { m, log } = setup();
  m.down(10, 10);
  m.move(13, 12);
  m.up(13, 12);
  expect(log).toContain('click A');
  expect(log.some((s) => s.startsWith('drag'))).toBe(false);
});
it('сдвиг ровно на порог — ещё клик, на больше порога — уже перетаскивание', () => {
  const a = setup();
  a.m.down(10, 10);
  a.m.move(15, 10); // ровно 5
  a.m.up(15, 10);
  expect(a.log).toContain('click A');
  const b = setup();
  b.m.down(10, 10);
  b.m.move(16, 10); // 6
  b.m.up(16, 10);
  expect(b.log).not.toContain('click A');
  expect(b.log).toContain('dragStart A');
});
it('перетаскивание: dragStart один раз, затем drag со сдвигом от точки нажатия, в конце dragEnd, клика нет', () => {
  const { m, log } = setup();
  m.down(10, 10);
  m.move(30, 10);
  m.move(40, 25);
  m.up(40, 25);
  expect(log).toEqual(['dragStart A', 'drag A 20,0', 'drag A 30,15', 'dragEnd A', 'enter A']);
});
it('во время перетаскивания hover не прыгает, даже если указатель ушёл на другой объект', () => {
  const { m, log } = setup();
  m.move(10, 10);
  m.down(10, 10);
  m.move(70, 10);
  expect(log.some((s) => s === 'leave A' || s === 'enter B')).toBe(false);
});
it('после перетаскивания hover обновляется по месту отпускания', () => {
  const { m, log } = setup();
  m.move(10, 10);
  m.down(10, 10);
  m.move(70, 10);
  m.up(70, 10);
  expect(log.slice(-2)).toEqual(['leave A', 'enter B']);
});
it('вышел за порог и вернулся назад — это не клик', () => {
  const { m, log } = setup();
  m.down(10, 10);
  m.move(40, 10);
  m.move(10, 10);
  m.up(10, 10);
  expect(log).not.toContain('click A');
});
it('нажал на A, отпустил на B — клика нет', () => {
  const { m, log } = setup();
  m.down(45, 10);
  m.move(48, 10);
  m.up(52, 10); // сдвиг 7 > порога: это перетаскивание
  expect(log).not.toContain('click A');
  expect(log).not.toContain('click B');
});
it('нажатие по пустому месту: ни клика, ни drag-событий', () => {
  const { m, log } = setup();
  m.down(200, 10);
  m.move(260, 10);
  m.up(260, 10);
  expect(log).toEqual([]);
});
it('клик по пустому месту — не onClick(null)', () => {
  const { m, log } = setup();
  m.down(200, 10);
  m.up(200, 10);
  expect(log).toEqual([]);
});
it('свой порог', () => {
  const { m, log } = setup({ dragThreshold: 20 });
  m.down(10, 10);
  m.move(25, 10);
  m.up(25, 10);
  expect(log).toContain('click A');
});
it('leave: с холста ушли — leave для текущего hover; повторный leave тихий', () => {
  const { m, log } = setup();
  m.move(10, 10);
  m.leave();
  m.leave();
  expect(log).toEqual(['enter A', 'leave A']);
  m.move(10, 10);
  expect(log.slice(-1)).toEqual(['enter A']);
});
it('leave при нажатой кнопке игнорируется', () => {
  const { m, log } = setup();
  m.move(10, 10);
  m.down(10, 10);
  m.leave();
  expect(log).toEqual(['enter A']);
});
it('колбэки необязательны', () => {
  const m = createPointerManager({ pick });
  expect(() => {
    m.move(10, 0);
    m.down(10, 0);
    m.move(60, 0);
    m.up(60, 0);
    m.leave();
  }).not.toThrow();
});
it('ключи сравниваются по значению: pick может возвращать новые строки', () => {
  const { m, log } = setup({ pick: (x) => (x < 50 ? 'cube:' + 12 : null) });
  m.move(10, 0);
  m.move(20, 0);
  expect(log).toEqual(['enter cube:12']);
});
`,
  hints: [
    'Нужны два куска состояния: ключ под указателем (`hovered`) и данные нажатия (`pressed`: точка, ключ, «сдвигался ли», «идёт ли перетаскивание»).',
    'Hover обновляется по одной общей функции: «`pick` → если ключ другой → leave старого → enter нового». Зови её из `move` без нажатия и в конце `up`.',
    'Клик — это `up`, при котором за всё время нажатия сдвиг ни разу не превысил порог, ключ при нажатии не `null` и `pick` на отпускании даёт тот же ключ. Флаг «сдвигался» ставится один раз и не сбрасывается.',
  ],
  walkthrough: {
    steps: [
      { title: 'Состояние', text: 'Два независимых куска: `hovered` (ключ под указателем, когда кнопка отпущена) и `pressed` (начатое нажатие). Пока `pressed` есть, hover «заморожен».', code: `let hovered = null;\nlet pressed = null; // { x, y, key, moved, dragging }` },
      { title: 'Hover', text: 'Одна функция сравнивает ключ с предыдущим. Сравнение по значению (`===`), поэтому `pick` может каждый раз возвращать новую строку, а не один и тот же объект. Порядок событий: сначала `leave` старого, потом `enter` нового.', code: `if (key === hovered) return;\nif (hovered !== null) onLeave(hovered);\nhovered = key;\nif (key !== null) onEnter(key);` },
      { title: 'Порог сдвига', text: 'Считаем расстояние от точки нажатия. Как только оно превысило порог, ставим `moved = true` — навсегда для этого нажатия. Если нажали по объекту, начинаем перетаскивание и один раз зовём `onDragStart`.', code: `if (!pressed.moved && Math.hypot(dx, dy) > dragThreshold) { pressed.moved = true; ... }` },
      { title: 'Клик', text: 'Клик — это нажатие и отпускание на одном объекте без превышения порога. Условия: не было перетаскивания, `moved` всё ещё `false`, ключ при нажатии не `null` и под указателем тот же ключ.' },
      { title: 'Завершение', text: 'После `up` сбрасываем `pressed` и обновляем hover по месту отпускания: пока кнопка была нажата, enter/leave молчали.' },
    ],
    mistakes: [
      'Сравнивать расстояние только в момент `up`: «вышел за порог и вернулся» ошибочно станет кликом.',
      'Вызывать `enter/leave` во время перетаскивания: подсветка прыгает по объектам под указателем.',
      'Вызвать `onClick(null)` после нажатия по пустоте.',
      'Сравнивать объекты попадания по ссылке: `hit` каждый раз новый, получится бесконечный enter/leave.',
    ],
  },
});
