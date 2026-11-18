import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const firstScene = playground({
  id: 'r3f-cj-first-scene',
  env: 'react',
  title: 'Первая сцена: Canvas, меш, свет, useFrame и события',
  code: `
import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';

function Box({ position, speed }) {
  const ref = useRef(null);
  const [hovered, setHovered] = useState(false);
  const [active, setActive] = useState(false);

  // Каждый кадр — мутация объекта three через ref. React об этом не знает и не перерисовывает.
  useFrame((state, delta) => {
    ref.current.rotation.x += delta * speed;
    ref.current.rotation.y += delta * speed * 0.5;
  });

  return (
    <mesh
      ref={ref}
      position={position}
      scale={active ? 1.5 : 1}
      onClick={() => setActive(!active)}
      onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
      onPointerOut={() => setHovered(false)}
    >
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={hovered ? 'hotpink' : 'orange'} />
    </mesh>
  );
}

export default function App() {
  return (
    // Canvas занимает всего родителя: без высоты у родителя холст будет 0 px.
    <div style={{ height: 320, background: '#111' }}>
      <Canvas>
        <ambientLight intensity={0.5} />
        <directionalLight position={[3, 5, 2]} intensity={2} />
        <Box position={[-1.2, 0, 0]} speed={1} />
        <Box position={[1.2, 0, 0]} speed={0.3} />
      </Canvas>
    </div>
  );
}
`,
});

export const propVsMutation = playground({
  id: 'r3f-cj-prop-vs-mutation',
  env: 'react',
  title: 'Пропс против мутации: кто победит',
  code: `
import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';

function Drifter({ y }) {
  const ref = useRef(null);
  // Каждый кадр сдвигаем по x мимо React. В JSX x всегда 0.
  useFrame((_, delta) => {
    const p = ref.current.position;
    p.x += delta * 0.8;
    if (p.x > 3) p.x = -3;
  });
  return (
    <mesh ref={ref} position={[0, y, 0]}>
      <sphereGeometry args={[0.4, 32, 16]} />
      <meshStandardMaterial color="tomato" />
    </mesh>
  );
}

export default function App() {
  const [count, setCount] = useState(0);
  const [y, setY] = useState(0);
  return (
    <div>
      <p style={{ margin: '0 0 8px' }}>
        <button onClick={() => setCount(count + 1)}>Ререндер родителя ({count})</button>{' '}
        <button onClick={() => setY(y === 0 ? 1 : 0)}>position y: {y} → {y === 0 ? 1 : 0}</button>
      </p>
      <p style={{ margin: '0 0 8px', fontSize: 13, opacity: 0.8 }}>
        Ререндер: в JSX снова [0, {y}, 0] — новый массив, но равный прошлому, R3F его не применяет, шар летит дальше.
        Смена y: массив другой — R3F вызывает position.fromArray([0, y, 0]), и x возвращается в 0.
      </p>
      <div style={{ height: 240, background: '#111' }}>
        <Canvas camera={{ position: [0, 0, 7] }}>
          <ambientLight intensity={0.6} />
          <directionalLight position={[2, 4, 3]} intensity={2} />
          <Drifter y={y} />
          <gridHelper args={[8, 8]} rotation={[Math.PI / 2, 0, 0]} />
        </Canvas>
      </div>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const spinner = exercise({
  id: 'r3f-cj-spinner',
  title: 'Вращение от delta',
  level: 'J',
  env: 'react',
  starter: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

// Куб с именем "box" вращается вокруг оси Y со скоростью speed радиан в секунду (по умолчанию 1).
// Скорость не должна зависеть от частоты кадров: за 1 секунду при 30 и при 144 к/с — один и тот же угол.
export default function Spinner({ speed = 1 }) {
  const ref = useRef(null);
  useFrame(() => {
    ref.current.rotation.y += 0.01;
  });
  return (
    <mesh name="box" ref={ref}>
      <boxGeometry />
      <meshNormalMaterial />
    </mesh>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

export default function Spinner({ speed = 1 }) {
  const ref = useRef(null);
  useFrame((state, delta) => {
    ref.current.rotation.y += speed * delta;
  });
  return (
    <mesh name="box" ref={ref}>
      <boxGeometry />
      <meshNormalMaterial />
    </mesh>
  );
}
`,
  tests: `
it('60 кадров по 1/60 с — 1 радиан', async () => {
  const r = await renderR3F(<Spinner />);
  await r.advance(1 / 60, 60);
  expect(r.get('box').rotation.y).toBeCloseTo(1, 5);
});

it('30 кадров по 1/30 с — тоже 1 радиан', async () => {
  const r = await renderR3F(<Spinner />);
  await r.advance(1 / 30, 30);
  expect(r.get('box').rotation.y).toBeCloseTo(1, 5);
});

it('кадры разной длины: 0.1 + 0.25 + 0.05 = 0.4 с → 0.4 рад', async () => {
  const r = await renderR3F(<Spinner />);
  await r.advance([0.1, 0.25, 0.05]);
  expect(r.get('box').rotation.y).toBeCloseTo(0.4, 5);
});

it('speed = 2: 0.5 с → 1 радиан', async () => {
  const r = await renderR3F(<Spinner speed={2} />);
  await r.advance(0.25, 2);
  expect(r.get('box').rotation.y).toBeCloseTo(1, 5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что не так', text: 'Прибавка `0.01` за **кадр**: при 60 к/с это 0.6 рад/с, при 144 к/с — 1.44 рад/с. Скорость зависит от монитора.' },
      { title: 'delta', text: 'Второй аргумент `useFrame` — `delta`, секунды с прошлого кадра (`state.clock.getDelta()`). Угол за кадр = скорость · время кадра.', code: `useFrame((state, delta) => {\n  ref.current.rotation.y += speed * delta;\n});` },
      { title: 'Почему ref, а не state', text: 'Поворот меняется 60 раз в секунду. Через `useState` каждый кадр был бы ререндер компонента и коммит. Через `ref` — одна запись в поле объекта three, React не участвует.' },
    ],
    mistakes: [
      'Прибавлять константу за кадр — скорость зависит от частоты экрана.',
      'Считать угол от `state.clock.elapsedTime`, а потом ещё и прибавлять: `rotation.y = t * speed` — это абсолютное значение, `+=` с ним даёт ускорение.',
      'Хранить угол в `useState` и писать `rotation={[0, angle, 0]}` — ререндер на каждый кадр.',
    ],
  },
  hints: ['Сигнатура: `useFrame((state, delta) => …)`; `delta` — в секундах.', 'Угол за кадр = speed · delta.'],
});

export const solarJsx = exercise({
  id: 'r3f-cj-solar-jsx',
  title: 'Солнечная система на JSX: шарниры вместо вложения в Солнце',
  level: 'M',
  env: 'react',
  starter: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

// Сцена из 40/01 на JSX. Имена объектов (name) — обязательны:
//   "sun"       — меш Солнца, сфера радиуса 1 с масштабом 2 (видимый радиус 2), в начале координат;
//   "earthOrbit"— пустая группа-шарнир в начале координат, вращается вокруг Y со скоростью 0.5 рад/с;
//   "earth"     — меш Земли (радиус 0.3) на x = 3 внутри earthOrbit;
//   "moonOrbit" — группа-шарнир, вращается вокруг Y со скоростью 2 рад/с, стоит там же, где Земля;
//   "moon"      — меш Луны (радиус 0.1) на x = 0.8 внутри moonOrbit.
// Масштаб Солнца не должен действовать на Землю и Луну, вращение Земли вокруг своей оси — не должно на Луну.
export default function Solar() {
  const sun = useRef(null);
  useFrame((_, delta) => {
    sun.current.rotation.y += delta * 0.5;
  });
  return (
    <mesh name="sun" ref={sun} scale={2}>
      <sphereGeometry args={[1, 32, 16]} />
      <meshBasicMaterial color="gold" />
      <mesh name="earth" position={[3, 0, 0]}>
        <sphereGeometry args={[0.3, 32, 16]} />
        <meshStandardMaterial color="royalblue" />
        <mesh name="moon" position={[0.8, 0, 0]}>
          <sphereGeometry args={[0.1, 16, 8]} />
          <meshStandardMaterial color="gray" />
        </mesh>
      </mesh>
    </mesh>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

export default function Solar() {
  const earthOrbit = useRef(null);
  const moonOrbit = useRef(null);
  useFrame((_, delta) => {
    earthOrbit.current.rotation.y += delta * 0.5;
    moonOrbit.current.rotation.y += delta * 2;
  });
  return (
    <>
      <mesh name="sun" scale={2}>
        <sphereGeometry args={[1, 32, 16]} />
        <meshBasicMaterial color="gold" />
      </mesh>
      <group name="earthOrbit" ref={earthOrbit}>
        <mesh name="earth" position={[3, 0, 0]}>
          <sphereGeometry args={[0.3, 32, 16]} />
          <meshStandardMaterial color="royalblue" />
        </mesh>
        <group name="moonOrbit" ref={moonOrbit} position={[3, 0, 0]}>
          <mesh name="moon" position={[0.8, 0, 0]}>
            <sphereGeometry args={[0.1, 16, 8]} />
            <meshStandardMaterial color="gray" />
          </mesh>
        </group>
      </group>
    </>
  );
}
`,
  tests: `
const world = (o) => o.getWorldPosition(new THREE.Vector3());
const scaleOf = (o) => o.getWorldScale(new THREE.Vector3()).x;
import * as THREE from 'three';

it('граф: Солнце без детей-планет, Земля и шарнир Луны внутри earthOrbit, Луна внутри moonOrbit', async () => {
  const r = await renderR3F(<Solar />);
  expect(r.get('sun')).toBeTruthy();
  expect(r.get('earth').parent.name).toBe('earthOrbit');
  expect(r.get('moon').parent.name).toBe('moonOrbit');
  expect(r.get('moonOrbit').parent.name).toBe('earthOrbit');
  expect(r.get('sun').children.length).toBe(0);
});

it('масштаб Солнца не действует на Землю и Луну', async () => {
  const r = await renderR3F(<Solar />);
  expect(scaleOf(r.get('sun'))).toBeCloseTo(2);
  expect(scaleOf(r.get('earth'))).toBeCloseTo(1);
  expect(scaleOf(r.get('moon'))).toBeCloseTo(1);
  expect(world(r.get('earth')).x).toBeCloseTo(3);
  expect(world(r.get('moon')).x).toBeCloseTo(3.8);
});

it('через 1 с: Земля в (2.6327, 0, −1.4383), Луна в (1.9918, 0, −1.9171)', async () => {
  const r = await renderR3F(<Solar />);
  await r.advance(0.5, 2);
  const e = world(r.get('earth'));
  const m = world(r.get('moon'));
  expect([e.x, e.y, e.z].map((v) => +v.toFixed(4))).toEqual([2.6327, 0, -1.4383]);
  expect([m.x, m.y, m.z].map((v) => +v.toFixed(4))).toEqual([1.9918, 0, -1.9171]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что в заготовке', text: 'JSX вложен так же, как граф сцены: дети `<mesh name="sun">` становятся детьми Солнца (`sun.add(earth)`). Масштаб 2 умножает и позицию Земли (3 → 6), и её размер — та же ошибка, что в квизе 40/01.' },
      { title: 'Шарниры', text: 'Вращение орбиты — это поворот **пустого** узла, в котором сидит планета. `<group>` — это `THREE.Group`, пустой `Object3D`. Солнце — отдельный лист со своим масштабом.', code: `<group name="earthOrbit" ref={earthOrbit}>\n  <mesh name="earth" position={[3, 0, 0]}>…</mesh>\n  <group name="moonOrbit" ref={moonOrbit} position={[3, 0, 0]}>\n    <mesh name="moon" position={[0.8, 0, 0]}>…</mesh>\n  </group>\n</group>` },
      { title: 'Почему moonOrbit не внутри earth', text: 'Если Земля будет вращаться вокруг своей оси, её дети завертятся вместе с ней. Шарнир Луны — брат Земли на той же позиции: он едет по орбите, но не крутится с Землёй.' },
      { title: 'Числа', text: 'За 1 с earthOrbit повернулся на 0.5 рад. Поворот вокруг Y: x′ = x·cos θ, z′ = −x·sin θ → Земля (3·cos 0.5, 0, −3·sin 0.5) = (2.6327, 0, −1.4383). Луна: шарнир повёрнут на 0.5 + 2 = 2.5 рад в мире, (0.8·cos 2.5, 0, −0.8·sin 2.5) = (−0.6409, 0, −0.4788) от Земли.' },
    ],
    mistakes: [
      'Вешать планеты на меш со `scale` — масштаб наследуется позициями и размерами детей.',
      'Класть шарнир Луны внутрь меша Земли, который сам вращается вокруг оси.',
      'Вращать в `useFrame` через `setState` — ререндер каждый кадр.',
    ],
  },
  hints: [
    'Солнце — отдельный `<mesh>` без детей. Орбиты — `<group>`.',
    'moonOrbit — ребёнок earthOrbit с `position={[3, 0, 0]}`, а не ребёнок меша Земли.',
  ],
});

export const stateInFrame = exercise({
  id: 'r3f-cj-state-in-frame',
  title: 'setState в useFrame',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';

let renders = 0; // не удаляй: тест считает рендеры

// Шар "ball" едет по x со скоростью speed единиц в секунду и останавливается на x = limit.
// Работает, но каждый кадр — ререндер компонента. Исправь: движение без ререндеров.
export default function Mover({ speed = 1, limit = 2 }) {
  renders++;
  const [x, setX] = useState(0);
  useFrame((_, delta) => {
    setX((v) => Math.min(limit, v + speed * delta));
  });
  return (
    <mesh name="ball" position={[x, 0, 0]}>
      <sphereGeometry args={[0.3]} />
      <meshBasicMaterial color="tomato" />
    </mesh>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

let renders = 0; // не удаляй: тест считает рендеры

export default function Mover({ speed = 1, limit = 2 }) {
  renders++;
  const ref = useRef(null);
  useFrame((_, delta) => {
    const p = ref.current.position;
    p.x = Math.min(limit, p.x + speed * delta);
  });
  return (
    <mesh name="ball" ref={ref}>
      <sphereGeometry args={[0.3]} />
      <meshBasicMaterial color="tomato" />
    </mesh>
  );
}
`,
  tests: `
it('за 0.5 с шар проехал 0.5', async () => {
  const r = await renderR3F(<Mover />);
  await r.advance(1 / 60, 30);
  expect(r.get('ball').position.x).toBeCloseTo(0.5, 5);
});

it('останавливается на limit', async () => {
  const r = await renderR3F(<Mover speed={3} limit={2} />);
  await r.advance(0.25, 4);
  expect(r.get('ball').position.x).toBeCloseTo(2, 5);
});

it('кадры не вызывают ререндеров компонента', async () => {
  const r = await renderR3F(<Mover />);
  renders = 0;
  await r.advance(1 / 60, 30);
  expect(renders).toBe(0);
});

it('ререндер родителя не сбрасывает пройденный путь', async () => {
  const r = await renderR3F(<Mover />);
  await r.advance(0.5, 2);
  await r.rerender(<Mover />);
  expect(r.get('ball').position.x).toBeCloseTo(1, 5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Цена setState в кадре', text: 'Каждый `setX` — рендер компонента, сравнение JSX, коммит и `applyProps` для `position`. 60 раз в секунду, на каждом движущемся объекте. Тест считает: за 30 кадров — 30 рендеров.' },
      { title: 'Мутация через ref', text: 'Объект three — обычный JS-объект. Записать в `position.x` — одна операция, React о ней не знает и не перерисовывает.', code: `useFrame((_, delta) => {\n  const p = ref.current.position;\n  p.x = Math.min(limit, p.x + speed * delta);\n});` },
      { title: 'Убрать position из JSX', text: 'Если оставить `position={[0, 0, 0]}`, при ререндере R3F сравнит массив с прошлым: значения те же — не тронет. Но стоит пропсу измениться — `fromArray` перезапишет и x. Значение, которым управляет кадр, в JSX лучше не писать совсем (или задать начальное через `useLayoutEffect`).' },
    ],
    mistakes: [
      'Оставить `useState` «на всякий случай» и писать в оба места — источник правды раздвоится.',
      'Создавать в `useFrame` новые объекты (`new THREE.Vector3()`) каждый кадр — мусор для сборщика; переиспользовать один.',
    ],
  },
  hints: ['`useRef` на меш и запись в `ref.current.position.x`.', 'Начальное положение — 0 по умолчанию, `position` из JSX можно убрать.'],
});

export const fitViewport = exercise({
  id: 'r3f-cj-fit-viewport',
  title: 'Фон на весь экран: useThree и viewport',
  level: 'M',
  env: 'react',
  starter: `
import { useThree } from '@react-three/fiber';

let renders = 0; // не удаляй

// Плоскость "backdrop" (planeGeometry 1×1) стоит на z и ровно закрывает экран камеры:
// scale = [ширина, высота, 1] видимой области на этой глубине, в единицах сцены.
// Подписка — только на то, что нужно: смена frameloop или других полей состояния не должна перерисовывать компонент.
export default function Backdrop({ z = 0 }) {
  renders++;
  const state = useThree();
  return (
    <mesh name="backdrop" position={[0, 0, z]} scale={[10, 5, 1]}>
      <planeGeometry />
      <meshBasicMaterial color="#202030" />
    </mesh>
  );
}
`,
  solution: `
import { useThree } from '@react-three/fiber';

let renders = 0; // не удаляй

export default function Backdrop({ z = 0 }) {
  renders++;
  const viewport = useThree((s) => s.viewport);
  const camera = useThree((s) => s.camera);
  const { width, height } = viewport.getCurrentViewport(camera, [0, 0, z]);
  return (
    <mesh name="backdrop" position={[0, 0, z]} scale={[width, height, 1]}>
      <planeGeometry />
      <meshBasicMaterial color="#202030" />
    </mesh>
  );
}
`,
  tests: `
const sc = (r) => r.get('backdrop').scale.toArray().map((v) => +v.toFixed(4));

it('холст 300×150, камера по умолчанию (fov 75, z = 5): 15.3465 × 7.6733', async () => {
  const r = await renderR3F(<Backdrop />);
  expect(sc(r)).toEqual([15.3465, 7.6733, 1]);
});

it('после смены размера холста на 150×150 — квадрат 7.6733 × 7.6733', async () => {
  const r = await renderR3F(<Backdrop />);
  await r.update((s) => s.setSize(150, 150));
  expect(sc(r)).toEqual([7.6733, 7.6733, 1]);
});

it('z = −5: до камеры 10, экран вдвое больше', async () => {
  const r = await renderR3F(<Backdrop z={-5} />);
  expect(sc(r)).toEqual([30.6931, 15.3465, 1]);
});

it('смена frameloop не перерисовывает компонент', async () => {
  const r = await renderR3F(<Backdrop />);
  renders = 0;
  await r.update((s) => s.setFrameloop('demand'));
  expect(renders).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое viewport', text: 'Размер видимой области **в единицах сцены** на расстоянии до цели камеры (по умолчанию — до точки (0, 0, 0)). Высота = 2 · d · tan(fov/2): при fov 75° и d = 5 → 2 · 5 · tan 37.5° = 2 · 5 · 0.7673 = 7.6733. Ширина = высота · aspect = 7.6733 · 2 = 15.3465.' },
      { title: 'Селектор', text: '`useThree()` без аргумента подписывает компонент на **всё** состояние: любое `set` в сторе R3F — ререндер. С селектором `useThree((s) => s.viewport)` — только когда изменился `viewport`.', code: `const viewport = useThree((s) => s.viewport);\nconst camera = useThree((s) => s.camera);` },
      { title: 'Другая глубина', text: '`viewport.getCurrentViewport(camera, target)` пересчитывает для любой точки: плоскость на z = −5 дальше от камеры (d = 10) — экран вдвое больше: 15.3465 в высоту.', code: `const { width, height } = viewport.getCurrentViewport(camera, [0, 0, z]);` },
    ],
    mistakes: [
      'Деструктуризация `const { viewport } = useThree()` — та же подписка на всё состояние.',
      'Брать `size` (пиксели) вместо `viewport` (единицы сцены): `scale={[300, 150, 1]}` — плоскость на много экранов.',
      'Забыть, что viewport считается до цели камеры, а не до объекта.',
    ],
  },
  hints: ['`useThree((s) => s.viewport)` и `useThree((s) => s.camera)`.', '`viewport.getCurrentViewport(camera, [0, 0, z])` → `{ width, height }`.'],
});

export const applyPropsLite = exercise({
  id: 'r3f-cj-apply-props',
  title: 'Свой applyProps: как пропсы попадают в объект three',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// applyPropsLite(object, props) — записать пропсы в объект three по правилам R3F, вернуть object.
// Для каждого ключа (кроме служебных: children, key, ref, args, attach, dispose, object) и значения !== undefined:
// 1) ключ с дефисом — путь: 'material-color' → object.material.color, 'position-x' → object.position.x
//    (если в объекте есть свойство с дефисом целиком — берётся оно; путь не по объектам — ошибка);
// 2) цель — THREE.Color, значение — строка или число → target.set(value);
// 3) у цели есть set и copy, значение того же класса (Vector3 в Vector3) → target.copy(value);
// 4) у цели есть set, значение — массив → target.fromArray(value), если такой метод есть, иначе target.set(...value);
// 5) у цели есть set, значение — число → target.setScalar(value), если есть, иначе target.set(value);
// 6) иначе — обычное присваивание: родитель[ключ] = value.
export function applyPropsLite(object, props) {
  for (const key in props) {
    object[key] = props[key];
  }
  return object;
}
`,
  solution: `
import * as THREE from 'three';

const SKIP = ['children', 'key', 'ref', 'args', 'attach', 'dispose', 'object'];

function resolve(root, key) {
  if (!key.includes('-') || key in root) return { root, key, target: root[key] };
  let target = root;
  for (const part of key.split('-')) {
    if (typeof target !== 'object' || target === null) throw new Error('Cannot set "' + key + '"');
    root = target;
    key = part;
    target = target[part];
  }
  return { root, key, target };
}

export function applyPropsLite(object, props) {
  for (const prop in props) {
    const value = props[prop];
    if (SKIP.includes(prop) || value === undefined) continue;
    const { root, key, target } = resolve(object, prop);
    const settable = target !== null && typeof target === 'object' && typeof target.set === 'function';
    if (target instanceof THREE.Color && (typeof value === 'string' || typeof value === 'number')) {
      target.set(value);
    } else if (settable && typeof target.copy === 'function' && value != null && value.constructor === target.constructor) {
      target.copy(value);
    } else if (settable && Array.isArray(value)) {
      if (typeof target.fromArray === 'function') target.fromArray(value);
      else target.set(...value);
    } else if (settable && typeof value === 'number') {
      if (typeof target.setScalar === 'function') target.setScalar(value);
      else target.set(value);
    } else {
      root[key] = value;
    }
  }
  return object;
}
`,
  tests: `
import * as THREE from 'three';
import { applyProps } from '@react-three/fiber';

const make = () => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
  return m;
};
const snap = (m) => ({
  p: m.position.toArray(), r: m.rotation.toArray().slice(0, 3), s: m.scale.toArray(), q: m.quaternion.toArray(),
  c: m.material.color.getHexString(), e: m.material.emissive.getHexString(), v: m.visible, n: m.name,
  o: m.material.opacity, t: m.material.transparent, u: m.up.toArray(),
});
const same = (props) => {
  const a = applyPropsLite(make(), props);
  const b = applyProps(make(), props);
  expect(snap(a)).toEqual(snap(b));
  return a;
};

it('массив → fromArray: position={[1, 2, 3]}, rotation={[0, 1, 0]}', () => {
  const m = same({ position: [1, 2, 3], rotation: [0, 1, 0] });
  expect(m.position.toArray()).toEqual([1, 2, 3]);
});

it('число → setScalar: scale={2}', () => {
  const m = same({ scale: 2 });
  expect(m.scale.toArray()).toEqual([2, 2, 2]);
});

it('объект того же класса → copy (не подменяет сам Vector3)', () => {
  const m = make();
  const before = m.position;
  const v = new THREE.Vector3(4, 5, 6);
  applyPropsLite(m, { position: v });
  expect(m.position).toBe(before);
  expect(m.position).not.toBe(v);
  same({ position: new THREE.Vector3(4, 5, 6), quaternion: new THREE.Quaternion(0, 1, 0, 0) });
});

it('дефис: material-color, position-x, material-opacity', () => {
  const m = same({ 'material-color': 'royalblue', 'position-x': 7, 'material-opacity': 0.5, 'material-transparent': true });
  expect(m.material.color.getHexString()).toBe('4169e1');
  expect(m.position.x).toBe(7);
});

it('цвет числом и строкой; простые поля — присваивание', () => {
  same({ 'material-emissive': 0xff0000, name: 'box', visible: false, up: [0, 0, 1] });
});

it('служебные пропсы и undefined не трогают объект', () => {
  const m = applyPropsLite(make(), { args: [1, 2], attach: 'x', dispose: null, children: 'hi', key: 'k', ref: null, name: undefined });
  expect(m.args).toBeUndefined();
  expect(typeof m.attach).toBe('function'); // Object3D.attach — метод, его нельзя затереть пропсом attach
  expect(m.name).toBe('');
});

it('путь не через объект — ошибка', () => {
  expect(() => applyPropsLite(make(), { 'name-x': 1 })).toThrow();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем правила', text: '`position` у `Object3D` — готовый `Vector3`, и его нельзя подменять: на него ссылаются `matrix`, контролы, анимации. Поэтому R3F не присваивает `object.position = [1, 2, 3]`, а **заполняет существующий** объект: `fromArray`, `set`, `copy`, `setScalar`.' },
      { title: 'Дефис — путь', text: '`material-color` → идём по частям: `object.material`, затем его `color`. Последняя часть — ключ, предпоследний объект — родитель (`root`), чтобы при присваивании записать `root[key] = value`.', code: `function resolve(root, key) {\n  if (!key.includes('-') || key in root) return { root, key, target: root[key] };\n  let target = root;\n  for (const part of key.split('-')) {\n    if (typeof target !== 'object' || target === null) throw new Error('Cannot set ' + key);\n    root = target; key = part; target = target[part];\n  }\n  return { root, key, target };\n}` },
      { title: 'Порядок проверок', text: 'Как в исходниках R3F (`applyProps`): цвет → тот же класс (`copy`) → массив (`fromArray` или `set(...)`) → число (`setScalar` или `set`) → присваивание. `Euler` — тоже с `set` и `fromArray`, поэтому `rotation={[0, 1, 0]}` работает так же.' },
      { title: 'Сверка', text: 'Тесты применяют одни и те же пропсы твоей функцией и настоящим `applyProps` из `@react-three/fiber` и сравнивают объекты.' },
    ],
    mistakes: [
      'Присваивать массив в `position` — `Vector3` пропадает, `matrix` пересчитывается из массива с ошибкой (`NaN`).',
      'Проверять `Array.isArray` раньше цвета: `color={[1, 0, 0]}` у `Color` есть `fromArray` — работает, но строка `"red"` должна идти в `set`.',
      'Считать `undefined` «сбросом»: R3F пропускает `undefined`; сброс удалённого пропса делает `diffProps` (значение из чистого экземпляра).',
    ],
  },
  hints: [
    'Сначала разреши путь с дефисами: получи `{ root, key, target }`.',
    '«Есть set» — `typeof target.set === "function"`; «тот же класс» — `value.constructor === target.constructor`.',
  ],
});

export const argsEveryRender = exercise({
  id: 'r3f-cj-args-every-render',
  title: 'Геометрия пересоздаётся на каждый рендер',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import * as THREE from 'three';

// Трубка "trail" по точкам points ([[x, y, z], …]) цвета color.
// При наведении цвет меняется — и на каждый такой рендер геометрия создаётся заново, а старая освобождается:
// для трубки на 200 сегментов это заметная пауза. Сделай так, чтобы геометрия пересоздавалась
// только при смене points (того же массива — нет), а смена color её не трогала.
export default function Trail({ points, color = 'orange' }) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return (
    <mesh name="trail">
      <tubeGeometry args={[curve, 200, 0.05, 8]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}
`,
  solution: `
import { useMemo } from 'react';
import * as THREE from 'three';

export default function Trail({ points, color = 'orange' }) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), [points]);
  return (
    <mesh name="trail">
      <tubeGeometry args={[curve, 200, 0.05, 8]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}
`,
  tests: `
const PTS = [[0, 0, 0], [1, 1, 0], [2, 0, 0]];

it('смена color не пересоздаёт геометрию', async () => {
  const r = await renderR3F(<Trail points={PTS} color="orange" />);
  const g = r.get('trail').geometry;
  let disposed = 0;
  g.addEventListener('dispose', () => disposed++);
  await r.rerender(<Trail points={PTS} color="hotpink" />);
  await r.rerender(<Trail points={PTS} color="orange" />);
  expect(r.get('trail').geometry).toBe(g);
  expect(disposed).toBe(0);
  expect(r.get('trail').material.color.getHexString()).toBe('ffa500');
});

it('новые points — новая геометрия, старая освобождена', async () => {
  const r = await renderR3F(<Trail points={PTS} />);
  const g = r.get('trail').geometry;
  let disposed = 0;
  g.addEventListener('dispose', () => disposed++);
  await r.rerender(<Trail points={[[0, 0, 0], [0, 2, 0], [1, 3, 0]]} />);
  expect(r.get('trail').geometry).not.toBe(g);
  expect(disposed).toBe(1);
  expect(r.get('trail').geometry.parameters.path.points[1].y).toBe(2);
});

it('геометрия построена по точкам: 200 сегментов, радиус 0.05', async () => {
  const r = await renderR3F(<Trail points={PTS} />);
  const p = r.get('trail').geometry.parameters;
  expect([p.tubularSegments, p.radius, p.radialSegments]).toEqual([200, 0.05, 8]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Как R3F сравнивает args', text: 'В `commitUpdate` R3F сравнивает `args` **поэлементно по ссылке** (`!==`). `args={[1, 2, 3]}` — новый массив каждый рендер, но числа равны — объект тот же. `args={[new CatmullRomCurve3(…), 200]}` — первый элемент каждый раз новый объект → пересоздание: `dispose()` старой геометрии и `new TubeGeometry(...)`.' },
      { title: 'useMemo', text: 'Кривая должна быть тем же объектом, пока не изменились точки:', code: `const curve = useMemo(\n  () => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),\n  [points],\n);` },
      { title: 'Зависимость', text: '`[points]` — по ссылке. Если родитель каждый рендер создаёт новый массив точек, мемоизация не поможет: тогда мемоизировать у родителя или сравнивать по содержимому.' },
    ],
    mistakes: [
      'Мемоизировать весь JSX (`useMemo(() => <tubeGeometry …/>)`) — работает, но прячет причину; мемоизируют аргументы.',
      '`useMemo` без зависимостей (`[]`) — новые `points` не применятся никогда.',
      'Думать, что `dispose={null}` спасёт: при пересоздании по `args` R3F освобождает старый объект всё равно.',
    ],
  },
  hints: ['Что в `args` новое на каждом рендере?', '`useMemo(() => …, [points])`.'],
});

export const miniFiber = exercise({
  id: 'r3f-cj-mini-fiber',
  title: '🔧 Свой мини-R3F: описание → объекты three',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// Описание элемента — то, во что превращается JSX:
//   { type: 'mesh', props: { position: [1, 0, 0], name: 'box', 'material-color': 'red' }, children: [ … ] }
// build(desc, catalog = THREE) — создать объект three со всем поддеревом и вернуть его:
// 1) класс — catalog[PascalCase(type)]: 'mesh' → Mesh, 'boxGeometry' → BoxGeometry, 'group' → Group.
//    Если type === 'primitive' — взять готовый props.object. Нет класса — ошибка с текстом
//    '<Имя> is not part of the THREE namespace'.
// 2) props.args — аргументы конструктора: new Class(...args).
// 3) остальные пропсы — функцией applyProps (дана ниже).
// 4) дети: сначала build ребёнка, затем подключить:
//    - есть props.attach (строка) — parent[attach] = child; 'material-0' значит parent.material[0] (массив создать);
//    - иначе геометрия (child.isBufferGeometry) — в parent.geometry, материал (child.isMaterial) — в parent.material;
//    - иначе Object3D — parent.add(child).
// disposeTree(object) — пройти поддерево и вызвать dispose() у всех геометрий и материалов мешей
// (у массива материалов — у каждого), вернуть число вызовов. Один объект — не больше одного раза.

export function applyProps(object, props) {
  for (const key in props) {
    if (['args', 'attach', 'object', 'children'].includes(key) || props[key] === undefined) continue;
    const path = key.split('-');
    let root = object;
    for (const part of path.slice(0, -1)) root = root[part];
    const k = path[path.length - 1];
    const target = root[k];
    const value = props[key];
    if (target && typeof target.set === 'function') {
      if (target.isColor) target.set(value);
      else if (Array.isArray(value)) target.fromArray ? target.fromArray(value) : target.set(...value);
      else if (typeof value === 'number') target.setScalar ? target.setScalar(value) : target.set(value);
      else if (target.copy && value && value.constructor === target.constructor) target.copy(value);
      else root[k] = value;
    } else root[k] = value;
  }
  return object;
}

export function build(desc, catalog = THREE) {
  return null;
}

export function disposeTree(object) {
  return 0;
}
`,
  solution: `
import * as THREE from 'three';

export function applyProps(object, props) {
  for (const key in props) {
    if (['args', 'attach', 'object', 'children'].includes(key) || props[key] === undefined) continue;
    const path = key.split('-');
    let root = object;
    for (const part of path.slice(0, -1)) root = root[part];
    const k = path[path.length - 1];
    const target = root[k];
    const value = props[key];
    if (target && typeof target.set === 'function') {
      if (target.isColor) target.set(value);
      else if (Array.isArray(value)) target.fromArray ? target.fromArray(value) : target.set(...value);
      else if (typeof value === 'number') target.setScalar ? target.setScalar(value) : target.set(value);
      else if (target.copy && value && value.constructor === target.constructor) target.copy(value);
      else root[k] = value;
    } else root[k] = value;
  }
  return object;
}

const pascal = (type) => type[0].toUpperCase() + type.slice(1);

function attachTo(parent, child, attach) {
  const parts = attach.split('-');
  let root = parent;
  for (let i = 0; i < parts.length - 1; i++) {
    const next = parts[i + 1];
    if (root[parts[i]] === undefined || (/^\\d+$/.test(next) && !Array.isArray(root[parts[i]]))) {
      root[parts[i]] = /^\\d+$/.test(next) ? [] : {};
    }
    root = root[parts[i]];
  }
  root[parts[parts.length - 1]] = child;
}

export function build(desc, catalog = THREE) {
  const props = desc.props || {};
  let object;
  if (desc.type === 'primitive') {
    object = props.object;
  } else {
    const name = pascal(desc.type);
    const Ctor = catalog[name];
    if (typeof Ctor !== 'function') throw new Error(name + ' is not part of the THREE namespace');
    object = new Ctor(...(props.args || []));
  }
  applyProps(object, props);
  for (const childDesc of desc.children || []) {
    const child = build(childDesc, catalog);
    const attach = childDesc.props && childDesc.props.attach;
    if (typeof attach === 'string') attachTo(object, child, attach);
    else if (child.isBufferGeometry) object.geometry = child;
    else if (child.isMaterial) object.material = child;
    else if (child.isObject3D) object.add(child);
  }
  return object;
}

export function disposeTree(object) {
  const done = new Set();
  const free = (res) => {
    if (!res || done.has(res) || typeof res.dispose !== 'function') return;
    done.add(res);
    res.dispose();
  };
  object.traverse((o) => {
    if (!o.isMesh) return;
    free(o.geometry);
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(free);
  });
  return done.size;
}
`,
  tests: `
import * as THREE from 'three';

const box = (extra = {}) => ({
  type: 'mesh',
  props: { name: 'box', position: [1, 2, 3], 'material-color': 'red', ...extra },
  children: [
    { type: 'boxGeometry', props: { args: [2, 1, 1] } },
    { type: 'meshStandardMaterial', props: { roughness: 0.3 } },
  ],
});

it('mesh с геометрией и материалом: классы, args, пропсы', () => {
  const m = build(box());
  expect(m).toBeInstanceOf(THREE.Mesh);
  expect(m.geometry).toBeInstanceOf(THREE.BoxGeometry);
  expect(m.geometry.parameters.width).toBe(2);
  expect(m.material).toBeInstanceOf(THREE.MeshStandardMaterial);
  expect(m.material.roughness).toBe(0.3);
  expect(m.position.toArray()).toEqual([1, 2, 3]);
  expect(m.name).toBe('box');
});

it('пропсы применяются до детей: material-color красит материал по умолчанию', () => {
  // Пропсы применяются до детей: material-color красит материал по умолчанию, а потом его заменяет ребёнок.
  // Так же и в R3F: пропс родителя с путём в material имеет смысл, когда материал задан не ребёнком.
  const m = build({ type: 'mesh', props: { 'material-color': 'red' }, children: [] });
  expect(m.material.color.getHexString()).toBe('ff0000');
});

it('группа: дети-Object3D добавляются в граф по порядку', () => {
  const g = build({ type: 'group', props: { name: 'g' }, children: [box({ name: 'a' }), box({ name: 'b' }), { type: 'pointLight', props: { intensity: 5 } }] });
  expect(g.children.map((c) => c.name || c.type)).toEqual(['a', 'b', 'PointLight']);
  expect(g.children[0].parent).toBe(g);
  expect(g.children[2].intensity).toBe(5);
});

it('attach: строка и массив material-0, material-1', () => {
  const m = build({
    type: 'mesh',
    children: [
      { type: 'boxGeometry' },
      { type: 'meshBasicMaterial', props: { attach: 'material-0', color: 'red' } },
      { type: 'meshBasicMaterial', props: { attach: 'material-1', color: 'blue' } },
    ],
  });
  expect(Array.isArray(m.material)).toBe(true);
  expect(m.material.map((x) => x.color.getHexString())).toEqual(['ff0000', '0000ff']);
  const s = build({ type: 'scene', children: [{ type: 'color', props: { attach: 'background', args: ['black'] } }] });
  expect(s.background).toBeInstanceOf(THREE.Color);
});

it('primitive: готовый объект, пропсы применяются к нему', () => {
  const ready = new THREE.Object3D();
  const g = build({ type: 'group', children: [{ type: 'primitive', props: { object: ready, position: [0, 5, 0] } }] });
  expect(g.children[0]).toBe(ready);
  expect(ready.position.y).toBe(5);
});

it('неизвестный тип — ошибка, свой каталог работает (как extend)', () => {
  expect(() => build({ type: 'fancyThing' })).toThrow('FancyThing is not part of the THREE namespace');
  class FancyThing extends THREE.Object3D {}
  const o = build({ type: 'fancyThing', props: { name: 'f' } }, { ...THREE, FancyThing });
  expect(o).toBeInstanceOf(FancyThing);
});

it('disposeTree: каждая геометрия и материал один раз', () => {
  const sharedGeo = new THREE.BoxGeometry();
  const tree = build({
    type: 'group',
    children: [
      { type: 'mesh', props: { geometry: sharedGeo } },
      { type: 'mesh', props: { geometry: sharedGeo } },
      box(),
    ],
  });
  let calls = 0;
  const resources = new Set();
  tree.traverse((o) => {
    if (o.isMesh) [o.geometry, o.material].forEach((r) => resources.add(r));
  });
  resources.forEach((r) => r.addEventListener('dispose', () => calls++));
  // shared + стандартные материалы двух пустых мешей + геометрия и материал box
  expect(disposeTree(tree)).toBe(5);
  expect(calls).toBe(5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает R3F', text: 'JSX — это дерево описаний `{ type, props, children }`. R3F (через react-reconciler) для каждого создаёт объект three по имени из каталога, применяет пропсы и подключает к родителю. Здесь — то же без React: один проход сверху вниз.' },
      { title: 'Класс и args', text: 'Имя → `PascalCase` → `catalog[имя]`. `args` — аргументы конструктора, остальное — пропсы.', code: `const Ctor = catalog[type[0].toUpperCase() + type.slice(1)];\nif (typeof Ctor !== 'function') throw new Error(name + ' is not part of the THREE namespace');\nconst object = new Ctor(...(props.args || []));` },
      { title: 'Подключение детей', text: 'Геометрия и материал — не узлы графа: они кладутся в поле родителя. `attach` с числом на конце — индекс в массиве (несколько материалов у одного меша, по одному на группу граней). Всё, что `Object3D`, — `add`.' },
      { title: 'disposeTree', text: 'Видеопамять three освобождает только `dispose()`. Одна геометрия может стоять у сотни мешей — освобождать её один раз, поэтому `Set` уже освобождённых.' },
    ],
    mistakes: [
      'Добавлять геометрию через `add` — это не `Object3D`, three выдаст ошибку.',
      'Создавать массив для `material-0` заново на `material-1` — первый материал потеряется.',
      'Освобождать общую геометрию несколько раз — безвредно для three, но счётчик и логика «кто владелец» ломаются.',
    ],
  },
  hints: [
    'Рекурсия: `build(child)` → подключить → следующий ребёнок.',
    'Для `material-0`: если `parent.material` ещё не массив — создать `[]`, затем `parent.material[0] = child`.',
    '`object.traverse(fn)` обходит всё поддерево.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const positionQuiz = quiz({
  id: 'r3f-cj-position-quiz',
  level: 'M',
  question: 'Компонент перерисовался, в JSX снова `position={[0, 1, 0]}` (новый массив с теми же числами). Что сделает R3F?',
  options: [
    { text: 'Ничего: массивы сравниваются поэлементно, значения те же', correct: true, explain: '`diffProps` сравнивает пропсы через `is.equ` — массивы поэлементно. Изменений нет — `applyProps` не вызывается, мутации из `useFrame` (если были) сохраняются.' },
    { text: 'Вызовет position.fromArray([0, 1, 0]) — каждый рендер', explain: 'Тогда любая мутация из `useFrame` сбрасывалась бы на каждом рендере родителя. R3F применяет только изменившиеся пропсы.' },
    { text: 'Создаст новый Vector3 и присвоит в position', explain: '`position` у `Object3D` никогда не подменяется: R3F заполняет существующий вектор (`fromArray`, `set`, `copy`).' },
    { text: 'Пересоздаст меш', explain: 'Пересоздание — только при изменении `args` (или `object` у `<primitive>`).' },
  ],
});

export const hooksQuiz = quiz({
  id: 'r3f-cj-hooks-quiz',
  level: 'J',
  question: 'Что случится?',
  code: `function App() {
  const ref = useRef(null);
  useFrame(() => { ref.current.rotation.y += 0.01; });
  return (
    <Canvas>
      <mesh ref={ref}><boxGeometry /></mesh>
    </Canvas>
  );
}`,
  options: [
    { text: 'Ошибка «R3F: Hooks can only be used within the Canvas component!»', correct: true, explain: 'Хуки R3F читают стор из контекста, который создаёт `<Canvas>` для своего дерева. `App` — снаружи, контекста нет. Решение — вынести меш с `useFrame` в отдельный компонент и положить его внутрь `<Canvas>`.' },
    { text: 'Куб вращается: useFrame найдёт ближайший Canvas', explain: 'Хук не ищет холст на странице — ему нужен контекст R3F, а он есть только у потомков `<Canvas>`.' },
    { text: 'Куб не вращается, но ошибок нет', explain: 'R3F проверяет наличие стора и бросает ошибку явно.' },
  ],
});

export const argsQuiz = quiz({
  id: 'r3f-cj-args-quiz',
  level: 'M',
  question: 'Что верно про `<boxGeometry args={[w, 1, 1]} ref={geo} />`, когда `w` меняется с 1 на 2? (несколько ответов)',
  options: [
    { text: 'Создаётся новая BoxGeometry(2, 1, 1), старая получает dispose()', correct: true, explain: 'Параметры встроенных геометрий читаются один раз в конструкторе. Изменить их у готового объекта нельзя — R3F пересоздаёт объект (`swapReconstructedInstances`) и освобождает старый.' },
    { text: 'geo.current указывает на новый объект', correct: true, explain: 'R3F переписывает ref на новый объект до layout-эффектов. Ссылку, сохранённую раньше в другой переменной, придётся обновить самому.' },
    { text: 'Меш тот же: пересоздаётся только геометрия', correct: true, explain: 'Пересоздаётся элемент, у которого изменились `args`. Родитель получает новую геометрию через `attach`.' },
    { text: 'Ничего не произойдёт: args читаются только при монтировании', explain: 'Так было бы, если бы R3F не сравнивал `args` — но он сравнивает поэлементно в `commitUpdate`.' },
  ],
});
