import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const galleryLive = playground({
  id: 'r3f-projects-gallery',
  env: 'react',
  title: 'Галерея: клик по рамке → адрес в URL → камера подъезжает (и работает «назад»)',
  code: `
import { useMemo, useSyncExternalStore } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';

// ── Мини-«роутер» на 20 строк: адрес лежит в хранилище, а не в состоянии компонента. ──
// Настоящий проект берёт адрес из браузера (location.hash или History API); здесь — массив, чтобы песочница не меняла адрес страницы.
const router = (() => {
  const stack = ['/'];
  const listeners = new Set();
  let snapshot = '/';
  const emit = () => {
    snapshot = stack[stack.length - 1];
    listeners.forEach((fn) => fn());
  };
  return {
    get: () => snapshot,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    go(path) { if (path !== snapshot) { stack.push(path); emit(); } },
    back() { if (stack.length > 1) { stack.pop(); emit(); } },
  };
})();

const FRAMES = [
  { id: 'sun', x: -3, color: '#f5b83d' },
  { id: 'sea', x: 0, color: '#3da5f5' },
  { id: 'moss', x: 3, color: '#5fbf6a' },
];

// id кадра из адреса '/frame/sea' → 'sea'; всё остальное → null (общий вид)
function frameIdOf(path) {
  const m = /^\\/frame\\/([^/]+)$/.exec(path);
  return m ? m[1] : null;
}

function Camera({ id }) {
  const frame = FRAMES.find((f) => f.id === id);
  // Куда ехать: к рамке — вплотную, к общему виду — назад
  const goal = useMemo(() => (frame ? new THREE.Vector3(frame.x, 0, 2.6) : new THREE.Vector3(0, 0.6, 8)), [frame]);
  useFrame(({ camera }, delta) => {
    // демпфирование, не зависящее от FPS: доля пути за кадр = 1 − e^(−k·delta)
    camera.position.lerp(goal, 1 - Math.exp(-5 * delta));
    camera.lookAt(goal.x, 0, 0);
  });
  return null;
}

function Wall() {
  const path = useSyncExternalStore(router.subscribe, router.get);
  const id = frameIdOf(path);
  return (
    <>
      <Camera id={id} />
      {FRAMES.map((f) => (
        <group key={f.id} position={[f.x, 0, 0]}>
          <mesh position={[0, 0, -0.05]}>
            <boxGeometry args={[2.2, 2.2, 0.1]} />
            <meshStandardMaterial color="#222" />
          </mesh>
          <mesh
            onClick={(e) => { e.stopPropagation(); router.go('/frame/' + f.id); }}
            onPointerOver={() => (document.body.style.cursor = 'pointer')}
            onPointerOut={() => (document.body.style.cursor = '')}
          >
            <planeGeometry args={[2, 2]} />
            <meshStandardMaterial color={f.color} emissive={f.color} emissiveIntensity={id === f.id ? 0.5 : 0.1} />
          </mesh>
        </group>
      ))}
    </>
  );
}

export default function App() {
  const path = useSyncExternalStore(router.subscribe, router.get);
  return (
    <div style={{ position: 'relative', height: 360, background: '#0f1115' }}>
      <Canvas camera={{ position: [0, 0.6, 8], fov: 50 }} onPointerMissed={() => router.go('/')}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[2, 3, 5]} intensity={2} />
        <Wall />
      </Canvas>
      <div style={{ position: 'absolute', left: 8, top: 8, color: '#ddd', font: '12px sans-serif' }}>
        адрес: <b>{path}</b>{' '}
        <button onClick={() => router.back()} disabled={path === '/'}>← назад</button>
      </div>
      <div style={{ position: 'absolute', left: 8, bottom: 8, color: '#aaa', font: '12px sans-serif' }}>
        клик по рамке — адрес меняется, камера едет; клик мимо — общий вид
      </div>
    </div>
  );
}
`,
});

export const configLive = playground({
  id: 'r3f-projects-configurator',
  env: 'react',
  title: 'Конфигуратор: каталог → хранилище → один материал на вариант → снимок',
  code: `
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { create } from 'zustand';

// Каталог: данные, а не код. Цена и выбор считаются из него, а не из сцены.
const CATALOG = {
  body: [
    { id: 'red', label: 'Красный', price: 0, color: '#c0392b' },
    { id: 'blue', label: 'Синий', price: 0, color: '#2e6fd0' },
    { id: 'gold', label: 'Золото', price: 300, color: '#d4a82a' },
  ],
  roof: [
    { id: 'flat', label: 'Плоская', price: 0, color: '#333' },
    { id: 'glass', label: 'Стекло', price: 150, color: '#8fd3ff' },
  ],
};

const useConfig = create((set) => ({
  picked: { body: 'red', roof: 'flat' },
  pick: (part, id) => set((s) => ({ picked: { ...s.picked, [part]: id } })),
}));

// Материалы создаём ОДИН раз на вариант и держим в кеше: переключение — смена ссылки, а не новый объект на каждый рендер.
const cache = new Map();
function materialOf(part, option) {
  const key = part + ':' + option.id;
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color: option.color, roughness: 0.4, metalness: part === 'body' ? 0.6 : 0 }));
  return cache.get(key);
}
const optionOf = (part, id) => CATALOG[part].find((o) => o.id === id);

function Car() {
  const picked = useConfig((s) => s.picked);
  return (
    <group>
      <mesh position={[0, 0.3, 0]} material={materialOf('body', optionOf('body', picked.body))}>
        <boxGeometry args={[2.4, 0.6, 1.1]} />
      </mesh>
      <mesh position={[0.1, 0.8, 0]} material={materialOf('roof', optionOf('roof', picked.roof))}>
        <boxGeometry args={[1.2, 0.5, 1]} />
      </mesh>
    </group>
  );
}

export default function App() {
  const picked = useConfig((s) => s.picked);
  const pick = useConfig((s) => s.pick);
  const total = Object.entries(picked).reduce((sum, [part, id]) => sum + optionOf(part, id).price, 0);
  const glRef = useRef(null);
  const imgRef = useRef(null);
  const shot = () => {
    const { gl, scene, camera } = glRef.current;
    gl.render(scene, camera);
    imgRef.current.src = gl.domElement.toDataURL('image/png');
  };
  return (
    <div style={{ position: 'relative', height: 360, background: '#0f1115' }}>
      <Canvas
        camera={{ position: [3, 2, 4], fov: 45 }}
        gl={{ preserveDrawingBuffer: true }}
        onCreated={(state) => { glRef.current = state; }}
      >
        <ambientLight intensity={0.5} />
        <directionalLight position={[3, 4, 2]} intensity={2.5} />
        <Car />
        <OrbitControls />
      </Canvas>
      <div style={{ position: 'absolute', left: 8, top: 8, display: 'grid', gap: 6, color: '#ddd', font: '12px sans-serif' }}>
        {Object.keys(CATALOG).map((part) => (
          <div key={part}>
            {part}:{' '}
            {CATALOG[part].map((o) => (
              <button key={o.id} onClick={() => pick(part, o.id)} style={{ fontWeight: picked[part] === o.id ? 700 : 400 }}>
                {o.label}{o.price ? ' +' + o.price : ''}
              </button>
            ))}
          </div>
        ))}
        <div>итого: <b>{total}</b> · <button onClick={shot}>снимок</button></div>
        <img ref={imgRef} alt="" style={{ width: 120, background: '#222' }} />
      </div>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const sceneBudget = exercise({
  id: 'r3f-projects-scene-budget',
  title: 'Бюджет сцены: сколько вызовов отрисовки и треугольников',
  level: 'J',
  env: 'react',
  starter: `
// sceneBudget(scene) → { drawCalls, triangles } — во что обойдётся один кадр сцены.
//   • считаем только объекты Mesh (у three такие объекты имеют флаг isMesh) и только ВИДИМЫЕ:
//     если у объекта или у любого его родителя visible = false — его нет;
//     удобно: scene.traverseVisible(fn) обходит сцену и пропускает скрытые ветки целиком;
//   • drawCalls — по одному на каждый такой Mesh. InstancedMesh (isInstancedMesh) — ТОЖЕ один вызов, сколько бы копий в нём ни было;
//   • triangles — у геометрии (mesh.geometry) есть index (список вершин по три на треугольник) — тогда
//     треугольников index.count / 3; нет индекса — position.count / 3 (у position count — число вершин).
//     У InstancedMesh число умножается на mesh.count (сколько копий нарисуется).
// Для примера: коробка (boxGeometry) — 12 треугольников, плоскость (planeGeometry) — 2.
function sceneBudget(scene) {
  return { drawCalls: 0, triangles: 0 };
}

export default function Scene({ crowd = 100 }) {
  return (
    <group>
      <mesh name="car">
        <boxGeometry />
        <meshBasicMaterial />
      </mesh>
      <mesh name="floor">
        <planeGeometry />
        <meshBasicMaterial />
      </mesh>
      <group name="debug" visible={false}>
        <mesh>
          <boxGeometry />
          <meshBasicMaterial />
        </mesh>
      </group>
      <instancedMesh name="trees" args={[undefined, undefined, crowd]}>
        <boxGeometry />
        <meshBasicMaterial />
      </instancedMesh>
    </group>
  );
}
`,
  solution: `
function sceneBudget(scene) {
  let drawCalls = 0;
  let triangles = 0;
  scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    drawCalls += 1;
    const g = o.geometry;
    const perCopy = (g.index ? g.index.count : g.attributes.position.count) / 3;
    triangles += perCopy * (o.isInstancedMesh ? o.count : 1);
  });
  return { drawCalls, triangles };
}

export default function Scene({ crowd = 100 }) {
  return (
    <group>
      <mesh name="car">
        <boxGeometry />
        <meshBasicMaterial />
      </mesh>
      <mesh name="floor">
        <planeGeometry />
        <meshBasicMaterial />
      </mesh>
      <group name="debug" visible={false}>
        <mesh>
          <boxGeometry />
          <meshBasicMaterial />
        </mesh>
      </group>
      <instancedMesh name="trees" args={[undefined, undefined, crowd]}>
        <boxGeometry />
        <meshBasicMaterial />
      </instancedMesh>
    </group>
  );
}
`,
  tests: `
it('3 вызова: машина, пол и ВСЕ деревья одним вызовом (скрытая группа не считается)', async () => {
  const r = await renderR3F(<Scene />);
  expect(sceneBudget(r.scene).drawCalls).toBe(3);
});

it('треугольники: 12 + 2 + 100 × 12 = 1214', async () => {
  const r = await renderR3F(<Scene />);
  expect(sceneBudget(r.scene).triangles).toBe(1214);
});

it('копий в 5 раз больше: треугольников больше, вызовов столько же', async () => {
  const r = await renderR3F(<Scene crowd={500} />);
  expect(sceneBudget(r.scene)).toEqual({ drawCalls: 3, triangles: 12 + 2 + 500 * 12 });
});

it('показали скрытую группу — плюс один вызов и 12 треугольников', async () => {
  const r = await renderR3F(<Scene />);
  r.get('debug').visible = true;
  expect(sceneBudget(r.scene)).toEqual({ drawCalls: 4, triangles: 1226 });
});

it('скрыт сам объект — тоже не считается', async () => {
  const r = await renderR3F(<Scene />);
  r.get('car').visible = false;
  expect(sceneBudget(r.scene)).toEqual({ drawCalls: 2, triangles: 1202 });
});

it('геометрия без индекса: считаем по вершинам', async () => {
  const r = await renderR3F(
    <mesh>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[new Float32Array(18), 3]} />
      </bufferGeometry>
      <meshBasicMaterial />
    </mesh>
  );
  expect(sceneBudget(r.scene)).toEqual({ drawCalls: 1, triangles: 2 });
});

it('пустая сцена — нули', async () => {
  const r = await renderR3F(<group />);
  expect(sceneBudget(r.scene)).toEqual({ drawCalls: 0, triangles: 0 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое «вызов отрисовки»', text: 'Чтобы нарисовать объект, three говорит видеокарте: «вот вершины, вот материал — рисуй». Одна такая команда — **draw call**. У каждой команды есть фиксированная цена на стороне процессора (подготовить состояние, отправить), поэтому 1000 мелких объектов дороже одного большого такого же размера. Настоящий счётчик у three — `gl.info.render.calls`; в нашей среде без WebGL его нет, поэтому считаем сами по графу сцены.' },
      { title: 'Обойти только видимое', text: '`scene.traverseVisible(fn)` вызывает `fn` для видимых объектов и не заходит в ветки, где `visible = false`. Это ровно то поведение, что нужно: скрытая группа и все её потомки не рисуются.', code: 'scene.traverseVisible((o) => {\n  if (!o.isMesh) return;\n  …\n});' },
      { title: 'Треугольники', text: 'Индекс — список «какие три вершины образуют треугольник»; у коробки 36 индексов → 12 треугольников. Без индекса вершины идут подряд по три. У `InstancedMesh` одна геометрия рисуется `count` раз, поэтому число треугольников умножается, а вызов остаётся один.', code: 'const perCopy = (g.index ? g.index.count : g.attributes.position.count) / 3;\ntriangles += perCopy * (o.isInstancedMesh ? o.count : 1);' },
      { title: 'Что вы увидели на числах', text: '500 деревьев вместо 100 добавили 4800 треугольников, но ни одного вызова. Вот почему «много одинаковых вещей» в 3D решают инстансингом, а не циклом из 500 `<mesh>`.' },
    ],
    mistakes: [
      'Обходить `scene.traverse` вместо `traverseVisible`: скрытая группа попадёт в счёт.',
      'Считать `InstancedMesh` как `count` вызовов: инстансинг как раз и существует, чтобы вызов был один.',
      'Забыть умножить треугольники на `count` у `InstancedMesh`: вызовов и вершин «как у одной коробки».',
      'Взять `geometry.attributes.position.count` и разделить на 3 даже при наличии индекса: у коробки это 24 вершины → 8 «треугольников» вместо 12.',
    ],
  },
  hints: [
    '`traverseVisible` сам пропускает скрытые ветки; внутри проверяйте `o.isMesh`.',
    'Треугольники одной копии: индекс есть → `index.count / 3`, иначе `attributes.position.count / 3`.',
    'Для `isInstancedMesh` умножайте на `o.count`.',
  ],
});

export const resolveConfig = exercise({
  id: 'r3f-projects-resolve-config',
  title: 'Конфигуратор: итоговый выбор, цена и отказы',
  level: 'M',
  starter: `
// resolveConfig(catalog, picked) → { chosen, price, rejected }
//
// catalog — каталог по частям, части идут в порядке «что выбирают раньше → позже»:
//   { body: [{ id: 'red', price: 0 }, { id: 'gold', price: 300 }],
//     wheels: [{ id: 'steel', price: 0 }, { id: 'alloy', price: 150, requires: { body: ['gold'] } }] }
//   Первый вариант части — «по умолчанию»; у него requires нет.
//   requires: { часть: [id, …] } — вариант разрешён, только если в этой части УЖЕ ВЫБРАН один из перечисленных id.
// picked — что попросил пользователь: { body: 'gold', wheels: 'alloy', spoiler: 'big' }.
//
// Идти по частям каталога по порядку. Для каждой:
//   • если в picked нет этой части — взять вариант по умолчанию (молча);
//   • если id нет в каталоге части — по умолчанию и запись в rejected: { part, id, reason: 'unknown' };
//   • если requires не выполнен ПО УЖЕ ВЫБРАННОМУ (chosen, а не по picked!) — по умолчанию и запись { part, id, reason: 'requires' };
//   • иначе взять запрошенный вариант.
// Части из picked, которых нет в каталоге, игнорируются (в rejected не попадают).
// chosen — { часть: id }; price — сумма цен выбранных вариантов; rejected — в порядке частей каталога.
function resolveConfig(catalog, picked) {
  return { chosen: {}, price: 0, rejected: [] };
}
`,
  solution: `
function resolveConfig(catalog, picked) {
  const chosen = {};
  const rejected = [];
  let price = 0;
  for (const part of Object.keys(catalog)) {
    const options = catalog[part];
    let option = options[0];
    const id = picked[part];
    if (id !== undefined) {
      const found = options.find((o) => o.id === id);
      if (!found) {
        rejected.push({ part, id, reason: 'unknown' });
      } else {
        const need = found.requires || {};
        const ok = Object.keys(need).every((p) => need[p].includes(chosen[p]));
        if (ok) option = found;
        else rejected.push({ part, id, reason: 'requires' });
      }
    }
    chosen[part] = option.id;
    price += option.price;
  }
  return { chosen, price, rejected };
}
`,
  tests: `
const CATALOG = {
  body: [
    { id: 'red', price: 0 },
    { id: 'blue', price: 0 },
    { id: 'gold', price: 300 },
  ],
  wheels: [
    { id: 'steel', price: 0 },
    { id: 'alloy', price: 150, requires: { body: ['gold', 'blue'] } },
  ],
  roof: [
    { id: 'flat', price: 0 },
    { id: 'glass', price: 100, requires: { wheels: ['alloy'] } },
  ],
};

it('пустой выбор — всё по умолчанию, цена 0', () => {
  expect(resolveConfig(CATALOG, {})).toEqual({
    chosen: { body: 'red', wheels: 'steel', roof: 'flat' },
    price: 0,
    rejected: [],
  });
});

it('допустимый выбор: золото + литые диски — 300 + 150', () => {
  const r = resolveConfig(CATALOG, { body: 'gold', wheels: 'alloy' });
  expect(r.chosen).toEqual({ body: 'gold', wheels: 'alloy', roof: 'flat' });
  expect(r.price).toBe(450);
  expect(r.rejected).toEqual([]);
});

it('неизвестный id — по умолчанию и запись unknown', () => {
  const r = resolveConfig(CATALOG, { body: 'pink' });
  expect(r.chosen.body).toBe('red');
  expect(r.rejected).toEqual([{ part: 'body', id: 'pink', reason: 'unknown' }]);
});

it('requires не выполнен: литые диски на красном кузове отклонены', () => {
  const r = resolveConfig(CATALOG, { body: 'red', wheels: 'alloy' });
  expect(r.chosen.wheels).toBe('steel');
  expect(r.price).toBe(0);
  expect(r.rejected).toEqual([{ part: 'wheels', id: 'alloy', reason: 'requires' }]);
});

it('requires смотрит на ИТОГОВЫЙ выбор, а не на просьбу: кузов отклонён → диски тоже', () => {
  const r = resolveConfig(CATALOG, { body: 'pink', wheels: 'alloy' });
  expect(r.chosen).toEqual({ body: 'red', wheels: 'steel', roof: 'flat' });
  expect(r.rejected).toEqual([
    { part: 'body', id: 'pink', reason: 'unknown' },
    { part: 'wheels', id: 'alloy', reason: 'requires' },
  ]);
});

it('цепочка: стекло на крыше требует литые диски, а они — золото или синий', () => {
  const ok = resolveConfig(CATALOG, { body: 'blue', wheels: 'alloy', roof: 'glass' });
  expect(ok.chosen).toEqual({ body: 'blue', wheels: 'alloy', roof: 'glass' });
  expect(ok.price).toBe(250);
  const bad = resolveConfig(CATALOG, { body: 'red', wheels: 'alloy', roof: 'glass' });
  expect(bad.chosen.roof).toBe('flat');
  expect(bad.rejected.map((x) => x.part)).toEqual(['wheels', 'roof']);
});

it('лишние части в picked игнорируются, rejected идёт в порядке каталога', () => {
  const r = resolveConfig(CATALOG, { spoiler: 'big', roof: 'glass', body: 'pink' });
  expect(r.chosen).toEqual({ body: 'red', wheels: 'steel', roof: 'flat' });
  expect(r.rejected).toEqual([
    { part: 'body', id: 'pink', reason: 'unknown' },
    { part: 'roof', id: 'glass', reason: 'requires' },
  ]);
});

it('запрошен вариант по умолчанию явно — это не отказ', () => {
  const r = resolveConfig(CATALOG, { body: 'red', wheels: 'steel' });
  expect(r.rejected).toEqual([]);
  expect(r.chosen.body).toBe('red');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем отдельная функция', text: 'Цена, список доступных вариантов и «что подсветить в интерфейсе» — это **данные каталога**, а не сцены. Когда выбор и цена считаются одной чистой функцией, её можно проверить тестом без WebGL, показать в корзине, отправить на сервер для проверки заказа и нарисовать в сцене. Сцена только **показывает** результат.' },
      { title: 'Порядок частей имеет значение', text: 'Диски зависят от кузова, крыша — от дисков. Поэтому идём по частям каталога **по порядку** и накапливаем `chosen`: условие `requires` проверяем по уже выбранному.', code: 'const ok = Object.keys(need).every((p) => need[p].includes(chosen[p]));' },
      { title: 'Три исхода для каждой части', text: '(1) пользователь ничего не просил — берём вариант по умолчанию, в `rejected` не пишем; (2) просил, но такого нет или запрещено — по умолчанию и запись с причиной; (3) просил и можно — берём.' },
      { title: 'Цена — в самом конце', text: 'Складываем цены **выбранных** вариантов, а не запрошенных: отклонённый дорогой вариант цену не меняет.', code: 'chosen[part] = option.id;\nprice += option.price;' },
    ],
    mistakes: [
      'Проверять `requires` по `picked`, а не по `chosen`: если кузов отклонён, диски на «золотом» кузове пройдут проверку, хотя кузов уже красный.',
      'Считать цену по запрошенным id: отклонённый вариант всё равно добавится к цене.',
      'Писать в `rejected` вариант по умолчанию, если его не просили: интерфейс покажет ошибку там, где пользователь ничего не выбирал.',
      'Идти по `Object.keys(picked)`: порядок частей зависит от запроса, а не от каталога; зависимые части обрабатываются раньше своих условий.',
    ],
  },
  hints: [
    'Цикл по `Object.keys(catalog)`; вариант по умолчанию — `options[0]`.',
    'Условие: каждая часть из `requires` должна иметь в `chosen` один из перечисленных id.',
    'Отказ — `rejected.push({ part, id, reason })`; цена — после выбора варианта.',
  ],
});

export const focusCamera = exercise({
  id: 'r3f-projects-focus-camera',
  title: '🐞 Камера в галерее едет с разной скоростью на разных мониторах',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

// Клик по рамке задаёт target — точку, куда должна приехать камера. Камера едет плавно: каждый кадр проходит часть оставшегося пути.
// Баг: доля пути за кадр постоянна (0.1), поэтому на мониторе 144 Гц камера приезжает быстро, а на 30 кадров/с — вяло.
// Нужно: путь за секунду не зависит от частоты кадров. Доля за кадр = 1 − e^(−k·delta), k = 6 (за 0.5 с проходит 1 − e^(−3) ≈ 95 % пути).
export default function FocusCamera({ target }) {
  const goal = useMemo(() => new THREE.Vector3(...target), [target[0], target[1], target[2]]);

  useFrame(({ camera }) => {
    camera.position.lerp(goal, 0.1);
  });

  return null;
}
`,
  solution: `
import { useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

export default function FocusCamera({ target }) {
  const goal = useMemo(() => new THREE.Vector3(...target), [target[0], target[1], target[2]]);

  useFrame(({ camera }, delta) => {
    camera.position.lerp(goal, 1 - Math.exp(-6 * delta));
  });

  return null;
}
`,
  tests: `
async function run(target, fps, seconds, from = [0, 0, 0]) {
  const r = await renderR3F(<FocusCamera target={target} />);
  r.camera.position.set(...from);
  await r.advance(1 / fps, Math.round(fps * seconds));
  return r;
}

it('за 0.5 с камера проходит 1 − e^(−3) ≈ 95 % пути (на 60 кадрах/с)', async () => {
  const r = await run([10, 0, 0], 60, 0.5);
  expect(r.camera.position.x).toBeCloseTo(10 * (1 - Math.exp(-3)), 1);
});

it('на 30 и на 144 кадрах/с — то же место (разница меньше 0.02)', async () => {
  const a = await run([10, 0, 0], 30, 0.5);
  const xa = a.camera.position.x;
  const b = await run([10, 0, 0], 144, 0.5);
  const xb = b.camera.position.x;
  expect(Math.abs(xa - xb)).toBeLessThan(0.02);
  expect(xa).toBeGreaterThan(9.3);
});

it('едет по всем осям и не перелетает цель', async () => {
  const r = await run([2, -4, 6], 60, 2, [0, 0, 0]);
  const p = r.camera.position;
  expect(p.x).toBeGreaterThan(1.99);
  expect(p.x).toBeLessThanOrEqual(2);
  expect(p.y).toBeLessThan(-3.99);
  expect(p.z).toBeGreaterThan(5.99);
});

it('цель сменили — камера поворачивает к новой', async () => {
  const r = await renderR3F(<FocusCamera target={[10, 0, 0]} />);
  r.camera.position.set(0, 0, 0);
  await r.advance(1 / 60, 30);
  await r.rerender(<FocusCamera target={[-10, 0, 0]} />);
  await r.advance(1 / 60, 120);
  expect(r.camera.position.x).toBeLessThan(-9.9);
});

it('очень длинный кадр (2 с после паузы) не даёт перелёта', async () => {
  const r = await renderR3F(<FocusCamera target={[5, 0, 0]} />);
  r.camera.position.set(0, 0, 0);
  await r.advance(2);
  expect(r.camera.position.x).toBeLessThanOrEqual(5);
  expect(r.camera.position.x).toBeGreaterThan(4.99);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему с долей 0.1 плохо', text: 'Каждый кадр камера проходит 10 % оставшегося пути. За секунду на 60 кадрах это 60 таких шагов, на 30 кадрах — 30, на 144 — 144. Оставшийся путь после `n` кадров равен `0.9ⁿ`: за 0.5 с на 60 кадрах (30 шагов) остаётся `0.9³⁰ = 0.042` (проехали 95.8 %), на 30 кадрах (15 шагов) — `0.9¹⁵ = 0.206` (только 79.4 %).' },
      { title: 'Что должно не зависеть от кадров', text: 'Должна не зависеть **оставшаяся доля за секунду**. Если за время `t` остаётся `e^(−k·t)`, то за один кадр длиной `delta` остаётся `e^(−k·delta)`, а проходится `1 − e^(−k·delta)`. Тогда `n` кадров подряд оставляют `(e^(−k·delta))ⁿ = e^(−k·n·delta) = e^(−k·t)` — одно и то же при любом `delta`.' },
      { title: 'Замена в одну строку', text: '`delta` — второй аргумент `useFrame` (секунды с прошлого кадра). `k = 6` даёт `1 − e^(−3) = 95 %` за полсекунды, как требует контракт.', code: 'useFrame(({ camera }, delta) => {\n  camera.position.lerp(goal, 1 - Math.exp(-6 * delta));\n});' },
      { title: 'Бесплатные бонусы', text: 'Доля `1 − e^(−k·delta)` всегда лежит в `[0, 1)`: даже кадр в 2 секунды после свёрнутой вкладки не даёт перелёта цели — в отличие от `delta · speed`, которое при большом `delta` больше 1.' },
    ],
    mistakes: [
      'Заменить `0.1` на `0.1 * delta`: на 60 кадрах это `0.0017` за кадр — камера почти не едет, а при `delta = 2` формула всё равно ненадёжна.',
      'Взять `lerp(goal, delta * 6)`: для обычных кадров похоже, но при длинном кадре множитель больше 1 и камера перелетает цель.',
      'Положить `delta` в зависимости `useMemo` или в состояние: цель не должна пересоздаваться на каждом кадре.',
      'Сохранять позицию камеры в `useState` внутри `useFrame`: перерисовка React на каждом кадре (см. 41/01).',
    ],
  },
  hints: [
    'Второй аргумент `useFrame` — `delta` в секундах.',
    'Доля за кадр: `1 - Math.exp(-6 * delta)`.',
    'Эту долю передайте в `lerp` вместо `0.1`.',
  ],
});

export const createRouter = exercise({
  id: 'r3f-projects-mini-router',
  title: '🔧 Мини-роутер для галереи: паттерны, параметры, назад',
  level: 'S',
  starter: `
// createRouter(patterns, initialPath = '/') — адрес живёт в хранилище вне React (в 41/08 так делали со счётом).
//
// patterns — массив шаблонов: ['/', '/frame/:id', '/about']. Сегмент с двоеточием (':id') — параметр.
//
// router.current() → { path, pattern, params }
//   path    — нормализованный адрес: без «?запроса» и «#якоря»; конечный '/' отбрасывается, кроме корня ('/frame/sea/' → '/frame/sea');
//   pattern — первый подошедший шаблон или null (страница «не найдено»);
//   params  — объект параметров ('/frame/sea' по '/frame/:id' → { id: 'sea' }); значения раскодировать decodeURIComponent
//             ('/frame/%D1%81' → { id: 'с' }); у ненайденной страницы — {}.
//   Шаблон подходит, если число сегментов совпало и каждый постоянный сегмент совпал буква в букву.
// router.navigate(path) — перейти: добавить в историю и сообщить подписчикам.
//   Если нормализованный адрес тот же, что сейчас, — ничего не делать (в историю не писать, подписчиков не звать).
// router.back() — вернуться на предыдущий адрес и сообщить подписчикам; в самом начале — ничего не делать.
// router.canGoBack() → true, если есть куда возвращаться.
// router.subscribe(fn) → функция отписки; fn вызывается БЕЗ аргументов после каждого реального изменения адреса.
function createRouter(patterns, initialPath = '/') {
  return {
    current() {
      return { path: '/', pattern: null, params: {} };
    },
    navigate() {},
    back() {},
    canGoBack() {
      return false;
    },
    subscribe() {
      return () => {};
    },
  };
}
`,
  solution: `
function createRouter(patterns, initialPath = '/') {
  const normalize = (p) => {
    let s = p.split('#')[0].split('?')[0];
    if (s.length > 1 && s.endsWith('/')) s = s.replace(/\\/+$/, '') || '/';
    return s || '/';
  };
  const segs = (p) => (p === '/' ? [] : p.slice(1).split('/'));
  const match = (path) => {
    const parts = segs(path);
    for (const pattern of patterns) {
      const ps = segs(pattern);
      if (ps.length !== parts.length) continue;
      const params = {};
      let ok = true;
      for (let i = 0; i < ps.length; i++) {
        if (ps[i].startsWith(':')) params[ps[i].slice(1)] = decodeURIComponent(parts[i]);
        else if (ps[i] !== parts[i]) {
          ok = false;
          break;
        }
      }
      if (ok) return { path, pattern, params };
    }
    return { path, pattern: null, params: {} };
  };
  const stack = [normalize(initialPath)];
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn());
  return {
    current: () => match(stack[stack.length - 1]),
    navigate(path) {
      const next = normalize(path);
      if (next === stack[stack.length - 1]) return;
      stack.push(next);
      emit();
    },
    back() {
      if (stack.length < 2) return;
      stack.pop();
      emit();
    },
    canGoBack: () => stack.length > 1,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
`,
  tests: `
const PATTERNS = ['/', '/frame/:id', '/about', '/shop/:cat/:id'];

it('корень и начальный адрес', () => {
  expect(createRouter(PATTERNS).current()).toEqual({ path: '/', pattern: '/', params: {} });
  expect(createRouter(PATTERNS, '/about').current()).toEqual({ path: '/about', pattern: '/about', params: {} });
});

it('параметр из адреса', () => {
  const r = createRouter(PATTERNS);
  r.navigate('/frame/sea');
  expect(r.current()).toEqual({ path: '/frame/sea', pattern: '/frame/:id', params: { id: 'sea' } });
});

it('два параметра', () => {
  const r = createRouter(PATTERNS, '/shop/art/42');
  expect(r.current().params).toEqual({ cat: 'art', id: '42' });
});

it('параметр раскодируется', () => {
  const r = createRouter(PATTERNS, '/frame/%D1%81%D0%BE%D0%BB%D0%BD%D1%86%D0%B5');
  expect(r.current().params).toEqual({ id: 'солнце' });
});

it('«?запрос», «#якорь» и конечный слеш отбрасываются', () => {
  const r = createRouter(PATTERNS);
  r.navigate('/frame/sea/?x=1#top');
  expect(r.current().path).toBe('/frame/sea');
  expect(r.current().params).toEqual({ id: 'sea' });
});

it('не найдено: другое число сегментов, чужой постоянный сегмент', () => {
  const r = createRouter(PATTERNS);
  r.navigate('/frame');
  expect(r.current()).toEqual({ path: '/frame', pattern: null, params: {} });
  r.navigate('/frame/sea/extra');
  expect(r.current().pattern).toBe(null);
  r.navigate('/abouts');
  expect(r.current().pattern).toBe(null);
});

it('подписчики: один вызов на реальное изменение, без аргументов', () => {
  const r = createRouter(PATTERNS);
  const calls = [];
  r.subscribe((...args) => calls.push(args.length));
  r.navigate('/about');
  r.navigate('/about'); // тот же адрес
  r.navigate('/about/'); // тот же после нормализации
  r.navigate('/');
  expect(calls).toEqual([0, 0]);
});

it('back: возвращает на предыдущий, зовёт подписчиков, в начале ничего не делает', () => {
  const r = createRouter(PATTERNS);
  let n = 0;
  r.subscribe(() => n++);
  expect(r.canGoBack()).toBe(false);
  r.back();
  expect(n).toBe(0);
  r.navigate('/frame/a');
  r.navigate('/frame/b');
  expect(r.canGoBack()).toBe(true);
  r.back();
  expect(r.current().params.id).toBe('a');
  r.back();
  expect(r.current().path).toBe('/');
  expect(r.canGoBack()).toBe(false);
  expect(n).toBe(4);
});

it('перейти туда и обратно: тот же адрес в истории дважды — разные записи', () => {
  const r = createRouter(PATTERNS);
  r.navigate('/frame/a');
  r.navigate('/about');
  r.navigate('/frame/a');
  r.back();
  expect(r.current().path).toBe('/about');
});

it('отписка работает, повторная отписка безопасна', () => {
  const r = createRouter(PATTERNS);
  let n = 0;
  const off = r.subscribe(() => n++);
  r.navigate('/about');
  off();
  off();
  r.navigate('/');
  expect(n).toBe(1);
});

it('первый подошедший шаблон выигрывает', () => {
  const r = createRouter(['/frame/new', '/frame/:id'], '/frame/new');
  expect(r.current().pattern).toBe('/frame/new');
  r.navigate('/frame/x');
  expect(r.current().pattern).toBe('/frame/:id');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем адрес в хранилище', text: 'В галерее «какая рамка открыта» — это **адрес**: его можно скопировать другу, вернуться кнопкой «назад», открыть по ссылке. Если держать это в `useState` внутри компонента, ни одного из трёх нет. Хранилище вне React (как в 41/08) читает и 3D-сцена, и HTML-кнопки.' },
      { title: 'Привести адрес к одному виду', text: 'Адреса `/frame/sea`, `/frame/sea/` и `/frame/sea?x=1#top` — одна и та же страница. Отрезаем всё после `?` и `#`, убираем конечные слеши (кроме корня). Дальше сравниваем только нормализованные строки.', code: "let s = p.split('#')[0].split('?')[0];\nif (s.length > 1) s = s.replace(/\\\\/+$/, '') || '/';" },
      { title: 'Сопоставить с шаблоном', text: 'Режем адрес и шаблон на сегменты (корень — пустой массив). Число сегментов разное — не подходит. Иначе сравниваем попарно: сегмент с `:` — параметр (значение раскодируем `decodeURIComponent`), остальные должны совпасть буква в букву. Первый подошедший шаблон выигрывает; если подошёл ни один — `pattern: null`.' },
      { title: 'История и подписчики', text: '`stack` — массив пройденных адресов. `navigate` кладёт новый, но не повторяет текущий; `back` снимает верхний, но не последний. Оба зовут подписчиков **только при реальном изменении**: иначе React-компоненты, подписанные через `useSyncExternalStore`, будут просыпаться зря.' },
    ],
    mistakes: [
      'Сравнивать адрес с шаблоном без нормализации: `/frame/sea/` не найдёт страницу, а `?x=1` попадёт в значение параметра.',
      'Забыть `decodeURIComponent`: `id` придёт как `%D1%81…`.',
      'Звать подписчиков на повторный `navigate` на тот же адрес: лишние перерисовки и дубли в истории.',
      'Пропускать проверку числа сегментов: шаблон `/frame/:id` «подойдёт» и к `/frame/sea/extra`.',
      'Разрешить `back()` на стеке из одного адреса: история опустеет, и `current()` упадёт.',
    ],
  },
  hints: [
    'Сначала сделайте `normalize` и `match(path)` — две маленькие функции; всё остальное — стек и подписчики.',
    'Сегменты: корень `/` — пустой массив, остальное — `path.slice(1).split("/")`.',
    '`navigate` и `back` вызывают `listeners.forEach((fn) => fn())` только когда адрес реально поменялся.',
  ],
});

export const takeSnapshot = exercise({
  id: 'r3f-projects-snapshot',
  title: 'Снимок конфигуратора: другой размер, render и toDataURL подряд, всё вернуть',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// takeSnapshot({ gl, scene, camera, width, height, type = 'image/png' }) → строка data:URL с картинкой сцены размером width × height.
// Холст на странице имеет свой размер и своё aspect у камеры; снимок для корзины нужен другого размера (например 1200 × 800).
// Порядок:
//   1. запомнить текущий размер (gl.getSize(new THREE.Vector2())) и pixelRatio (gl.getPixelRatio());
//   2. поставить pixelRatio = 1 и размер width × height БЕЗ изменения CSS-размера холста (третий аргумент setSize — false);
//   3. поставить camera.aspect = width / height и вызвать camera.updateProjectionMatrix();
//   4. gl.render(scene, camera) и СРАЗУ gl.domElement.toDataURL(type) — между ними ничего не делать (иначе буфер может очиститься);
//   5. ВСЁ вернуть: размер (тоже с false), pixelRatio, camera.aspect и матрицу проекции — даже если render бросил ошибку (try / finally);
//   6. вернуть полученный data:URL.
function takeSnapshot({ gl, scene, camera, width, height, type = 'image/png' }) {
  return '';
}
`,
  solution: `
import * as THREE from 'three';

function takeSnapshot({ gl, scene, camera, width, height, type = 'image/png' }) {
  const size = gl.getSize(new THREE.Vector2());
  const ratio = gl.getPixelRatio();
  const aspect = camera.aspect;
  try {
    gl.setPixelRatio(1);
    gl.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    gl.render(scene, camera);
    return gl.domElement.toDataURL(type);
  } finally {
    gl.setPixelRatio(ratio);
    gl.setSize(size.x, size.y, false);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }
}
`,
  tests: `
function fakeGl(w = 600, h = 300, ratio = 2) {
  const calls = [];
  const gl = {
    calls,
    w,
    h,
    ratio,
    getSize(t) { return t.set(this.w, this.h); },
    setSize(a, b, style) { this.w = a; this.h = b; calls.push(['setSize', a, b, style]); },
    getPixelRatio() { return this.ratio; },
    setPixelRatio(v) { this.ratio = v; calls.push(['ratio', v]); },
    render(s, c) { calls.push(['render', c.aspect, this.w, this.h, this.ratio, c.projectionMatrix.elements[0]]); },
    domElement: { toDataURL(t) { calls.push(['toDataURL', t]); return 'data:' + t + ';base64,AAA'; } },
  };
  return gl;
}
const scene = () => new THREE.Scene();
const cam = () => new THREE.PerspectiveCamera(50, 2, 0.1, 100);

it('возвращает data:URL нужного типа (по умолчанию png)', () => {
  const gl = fakeGl();
  expect(takeSnapshot({ gl, scene: scene(), camera: cam(), width: 1200, height: 800 })).toBe('data:image/png;base64,AAA');
  expect(takeSnapshot({ gl, scene: scene(), camera: cam(), width: 100, height: 100, type: 'image/jpeg' })).toBe('data:image/jpeg;base64,AAA');
});

it('render идёт при нужном размере, pixelRatio 1 и нужном aspect', () => {
  const gl = fakeGl();
  takeSnapshot({ gl, scene: scene(), camera: cam(), width: 1200, height: 800 });
  const render = gl.calls.find((c) => c[0] === 'render');
  expect(render[1]).toBeCloseTo(1.5, 6);
  expect(render.slice(2, 5)).toEqual([1200, 800, 1]);
});

it('матрица проекции пересчитана до render (иначе кадр растянут по старому aspect)', () => {
  const gl = fakeGl();
  const camera = cam();
  takeSnapshot({ gl, scene: scene(), camera, width: 1200, height: 800 });
  const render = gl.calls.find((c) => c[0] === 'render');
  // elements[0] = 1 / (tan(fov / 2) · aspect): для fov 50 и aspect 1.5
  expect(render[5]).toBeCloseTo(1 / (Math.tan((25 * Math.PI) / 180) * 1.5), 6);
});

it('toDataURL — сразу после render, между ними нет вызовов', () => {
  const gl = fakeGl();
  takeSnapshot({ gl, scene: scene(), camera: cam(), width: 400, height: 400 });
  const names = gl.calls.map((c) => c[0]);
  expect(names.indexOf('toDataURL')).toBe(names.indexOf('render') + 1);
});

it('размер холста меняется без изменения CSS (третий аргумент false) — и при возврате тоже', () => {
  const gl = fakeGl(600, 300, 2);
  takeSnapshot({ gl, scene: scene(), camera: cam(), width: 1200, height: 800 });
  const sizes = gl.calls.filter((c) => c[0] === 'setSize');
  expect(sizes).toEqual([['setSize', 1200, 800, false], ['setSize', 600, 300, false]]);
});

it('после снимка всё как было: размер, pixelRatio, aspect и матрица проекции', () => {
  const gl = fakeGl(600, 300, 2);
  const camera = cam();
  const before = camera.projectionMatrix.clone();
  takeSnapshot({ gl, scene: scene(), camera, width: 1200, height: 800 });
  expect([gl.w, gl.h, gl.ratio]).toEqual([600, 300, 2]);
  expect(camera.aspect).toBe(2);
  expect(camera.projectionMatrix.equals(before)).toBe(true);
});

it('render бросил ошибку — всё равно всё вернули, ошибка дошла до вызывающего', () => {
  const gl = fakeGl(600, 300, 2);
  gl.render = () => { throw new Error('WebGL context lost'); };
  const camera = cam();
  expect(() => takeSnapshot({ gl, scene: scene(), camera, width: 1200, height: 800 })).toThrow('WebGL context lost');
  expect([gl.w, gl.h, gl.ratio]).toEqual([600, 300, 2]);
  expect(camera.aspect).toBe(2);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем отдельный размер', text: 'Холст на странице — 600 × 300 пикселей, на экране с `pixelRatio` 2 буфер ещё вдвое больше. Для корзины нужна картинка 1200 × 800 с другим соотношением сторон — значит, на время снимка холст и камеру нужно подстроить, а потом вернуть, иначе страница «подпрыгнет».' },
      { title: 'Камера и её матрица', text: 'Поле `aspect` камеры — отношение ширины к высоте. После его смены нужно вызвать `updateProjectionMatrix()`: матрица проекции (она превращает 3D-точки в положение на экране) пересчитывается не сама. Без этого снимок будет растянут.', code: 'camera.aspect = width / height;\ncamera.updateProjectionMatrix();' },
      { title: 'render и toDataURL — подряд', text: 'Буфер рисования WebGL после показа кадра браузеру по умолчанию очищается (если у холста не включён `preserveDrawingBuffer`). Поэтому снимок делают так: `render`, и **тут же** `toDataURL` — без `await` и без других вызовов между ними.', code: 'gl.render(scene, camera);\nreturn gl.domElement.toDataURL(type);' },
      { title: 'try / finally', text: 'Всё, что вы изменили (размер, pixelRatio, aspect), нужно вернуть в любом случае. `finally` выполняется и при ошибке; ошибка при этом не пропадает, а летит дальше.' },
    ],
    mistakes: [
      'Забыть `updateProjectionMatrix()`: aspect поменяли, матрица осталась старой, снимок растянут.',
      'Вернуть размер без третьего аргумента `false`: `setSize` перепишет CSS-размер холста, и вёрстка страницы сдвинется.',
      'Поставить `await` между `render` и `toDataURL`: без `preserveDrawingBuffer` в браузере получится пустая картинка.',
      'Вернуть состояние только в конце, без `finally`: при ошибке холст останется в размере снимка.',
      'Не поставить `pixelRatio` 1: на экране с `pixelRatio` 2 картинка получится вдвое больше нужной.',
    ],
  },
  hints: [
    'Запомнить: `const size = gl.getSize(new THREE.Vector2())`, `gl.getPixelRatio()`, `camera.aspect`.',
    'Всё, что меняете, — внутри `try`; возврат — в `finally`.',
    '`return gl.domElement.toDataURL(type)` прямо после `gl.render` — внутри `try`, `finally` выполнится после вычисления значения.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const budgetQuiz = quiz({
  id: 'r3f-projects-budget-quiz',
  level: 'M',
  question: 'В лендинге 300 одинаковых деревьев, каждое — отдельный <mesh>. Stats показывает 40 FPS и малые затраты на JavaScript, а на слабом телефоне сцена тормозит. Что сделать в первую очередь?',
  options: [
    { text: 'Заменить 300 мешей одним InstancedMesh (в drei — Instances): 300 вызовов отрисовки превратятся в один', correct: true, explain: 'Много одинаковых объектов — классический случай инстансинга: геометрия и материал общие, различаются только матрицы. Вызовов становится один, а треугольников — столько же. Это видно в sceneBudget из этого урока.' },
    { text: 'Включить frameloop="demand"', explain: 'Деревья анимированы или камера двигается — кадры всё равно нужны. demand полезен для статичных сцен, а не для сцены с постоянным движением.' },
    { text: 'Обернуть деревья в React.memo', explain: 'Перерисовка React в кадре не причина: затраты на JavaScript малы. Нагрузка — число вызовов и вершин на стороне видеокарты.' },
    { text: 'Увеличить dpr до 3 для чёткости', explain: 'Больше пикселей — больше работы видеокарты. Наоборот, на слабых телефонах dpr ограничивают.' },
  ],
});

export const htmlQuiz = quiz({
  id: 'r3f-projects-html-quiz',
  level: 'M',
  question: 'В портфолио-сцене к каждому из 40 объектов прикреплена подпись через <Html>. Что вероятнее всего станет узким местом и чем это заменить?',
  options: [
    { text: 'Каждый <Html> — отдельный DOM-элемент и отдельный React-корень, положение которых пересчитывается каждый кадр. Подписи, которые не нужно выделять мышью, лучше рисовать <Text> (текст внутри WebGL), а <Html> оставить для карточек со ссылками и формами', correct: true, explain: 'По исходнику drei (урок 04): Html создаёт свой корень и двигает DOM-элемент по проекции. 40 таких элементов — 40 корней и 40 пересчётов за кадр. Text — один шрифтовой атлас внутри сцены.' },
    { text: 'Ничего: Html бесплатный, потому что DOM быстрее WebGL', explain: 'DOM не быстрее; а пересчёт положения DOM-элементов в каждом кадре и отдельные корни React стоят процессорного времени.' },
    { text: 'Нужно включить occlude у всех подписей', explain: 'occlude скрывает подпись за объектами, но делает ещё один расчёт луча на каждую подпись — ещё дороже.' },
    { text: 'Нужно перенести подписи в useState каждый кадр', explain: 'setState в кадре перерисовывает React ещё чаще (правило из 41/01).' },
  ],
});

export const snapshotQuiz = quiz({
  id: 'r3f-projects-snapshot-quiz',
  level: 'M',
  question: 'Кнопка «Сохранить картинку» вызывает gl.domElement.toDataURL() в обработчике клика, а в файле получается пустой чёрный прямоугольник. Почему и как лечить?',
  options: [
    { text: 'Буфер рисования WebGL после показа кадра очищается (по умолчанию preserveDrawingBuffer = false), а клик приходит позже кадра. Лечение: gl={{ preserveDrawingBuffer: true }} на Canvas или render и toDataURL подряд в одном вызове', correct: true, explain: 'По документации three preserveDrawingBuffer — «сохранять ли буфер, пока его не очистят или не перезапишут», по умолчанию false. Поэтому надёжный снимок — render и тут же toDataURL (как в takeSnapshot); флаг стоит денег по производительности, его включают, если снимок нужен часто.' },
    { text: 'toDataURL работает только в WebGPU', explain: 'toDataURL — метод обычного canvas, он работает и с WebGL.' },
    { text: 'Нужно вызвать toDataURL два раза подряд', explain: 'Второй вызов видит тот же очищенный буфер.' },
    { text: 'Нужно подождать, пока загрузятся шрифты', explain: 'Шрифты не очищают буфер; если бы дело было в них, пропал бы только текст, а не вся картинка.' },
  ],
});

export const routeQuiz = quiz({
  id: 'r3f-projects-route-quiz',
  level: 'J',
  question: 'В галерее нужно хранить: (1) какая рамка открыта, (2) над какой рамкой сейчас курсор. Куда положить каждое?',
  options: [
    { text: '(1) в адрес (URL) — его можно скопировать, работает «назад»; (2) в локальное состояние или ref/хранилище: это мгновенное состояние, в историю браузера ему нечего делать', correct: true, explain: 'Правило: то, чем хочется поделиться и к чему хочется вернуться, живёт в адресе. Мгновенное состояние (наведение, перетаскивание) — в хранилище или ref, и не засоряет историю.' },
    { text: 'Оба — в адрес: тогда всё можно восстановить по ссылке', explain: 'Наведение менялось бы десятки раз в секунду; каждая запись в историю браузера — лишняя кнопка «назад».' },
    { text: 'Оба — в useState корневого компонента', explain: 'Ссылкой поделиться нельзя, «назад» не работает; обновление наведения перерисовывает весь корень.' },
    { text: '(1) в localStorage, (2) в адрес', explain: 'Перепутано: localStorage не делится ссылкой, а наведению адрес вообще не нужен.' },
  ],
});
