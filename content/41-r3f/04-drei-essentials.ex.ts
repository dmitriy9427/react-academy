import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const dreiStage = playground({
  id: 'r3f-drei-stage',
  env: 'react',
  title: 'Витрина из drei: Environment, Float, Center, ContactShadows, OrbitControls',
  code: `
import { useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Environment, Lightformer, Float, Center, ContactShadows } from '@react-three/drei';

// Витрина без загрузок по сети: окружение собрано из своих «софтбоксов» (Lightformer).
export default function App() {
  const [float, setFloat] = useState(true);
  const [damping, setDamping] = useState(true);
  return (
    <div>
      <p style={{ margin: '0 0 8px' }}>
        <label><input type="checkbox" checked={float} onChange={(e) => setFloat(e.target.checked)} /> Float</label>{' '}
        <label><input type="checkbox" checked={damping} onChange={(e) => setDamping(e.target.checked)} /> enableDamping (отпустите мышь после вращения)</label>
      </p>
      <div style={{ height: 340, background: '#10121a' }}>
        <Canvas camera={{ position: [0, 1.5, 6], fov: 45 }}>
          <Environment resolution={256}>
            {/* Lightformer — светящийся прямоугольник, который «видят» металлические материалы как отражение */}
            <Lightformer form="rect" intensity={4} position={[0, 5, -3]} scale={[10, 3, 1]} />
            <Lightformer form="rect" intensity={2} position={[-5, 1, 2]} scale={[3, 6, 1]} color="#ffb070" />
            <Lightformer form="ring" intensity={3} position={[4, 2, 3]} scale={3} color="#70b0ff" />
          </Environment>
          <Float enabled={float} speed={2} rotationIntensity={1} floatIntensity={1.5}>
            {/* Center top: объект стоит на плоскости y = 0 и центрирован по x и z */}
            <Center top>
              <mesh>
                <torusKnotGeometry args={[0.7, 0.25, 128, 16]} />
                <meshStandardMaterial color="#c9ccd6" metalness={1} roughness={0.15} />
              </mesh>
            </Center>
          </Float>
          <ContactShadows position={[0, 0, 0]} opacity={0.55} scale={8} blur={2.5} far={3} />
          <OrbitControls makeDefault enableDamping={damping} />
        </Canvas>
      </div>
    </div>
  );
}
`,
});

export const dreiHtmlText = playground({
  id: 'r3f-drei-html-text',
  env: 'react',
  title: 'Html и Text: DOM над объектом, occlude, transform, distanceFactor',
  code: `
import { useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Html, Text } from '@react-three/drei';

function Scene({ occlude, transform, factor }) {
  const sphere = useRef(null);
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} intensity={2} />
      <mesh ref={sphere}>
        <sphereGeometry args={[1, 48, 24]} />
        <meshStandardMaterial color="tomato" />
      </mesh>
      {/* Метка на «обратной» стороне шара: при occlude она скрывается, когда шар её закрывает */}
      <Html
        position={[0, 0.4, -1.1]}
        center
        transform={transform}
        distanceFactor={factor ? 6 : undefined}
        occlude={occlude ? [sphere] : undefined}
        style={{ background: 'white', color: '#222', padding: '2px 8px', borderRadius: 6, fontSize: 14, whiteSpace: 'nowrap' }}
      >
        метка на обороте
      </Html>
      {/* Метка спереди видна всегда */}
      <Html position={[0, 1.3, 0]} center style={{ background: '#1d4ed8', color: 'white', padding: '2px 8px', borderRadius: 6, fontSize: 14, whiteSpace: 'nowrap' }}>
        метка спереди
      </Html>
      {/* Text — настоящие меши с SDF-глифами; шрифт по умолчанию и запасные символы troika берёт из сети */}
      <Text position={[0, -1.7, 0]} fontSize={0.45} color="#e5e7eb" anchorX="center" anchorY="middle">
        Привет, drei
      </Text>
    </>
  );
}

export default function App() {
  const [occlude, setOcclude] = useState(true);
  const [transform, setTransform] = useState(false);
  const [factor, setFactor] = useState(false);
  return (
    <div>
      <p style={{ margin: '0 0 8px' }}>
        <label><input type="checkbox" checked={occlude} onChange={(e) => setOcclude(e.target.checked)} /> occlude</label>{' '}
        <label><input type="checkbox" checked={transform} onChange={(e) => setTransform(e.target.checked)} /> transform</label>{' '}
        <label><input type="checkbox" checked={factor} onChange={(e) => setFactor(e.target.checked)} /> distanceFactor</label>
      </p>
      <div style={{ height: 340, background: '#10121a', position: 'relative' }}>
        <Canvas camera={{ position: [0, 0, 6], fov: 50 }}>
          <Scene occlude={occlude} transform={transform} factor={factor} />
          <OrbitControls />
        </Canvas>
      </div>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const centerModel = exercise({
  id: 'r3f-drei-center-model',
  title: 'Поставить модель в центр: Center из drei',
  level: 'J',
  env: 'react',
  starter: `
import { Center } from '@react-three/drei';

// Модель «Statue» нарисована со смещением: куб 2×4×2 с центром в (3, 5, −2).
// Нужно: центр модели по осям x и z — в нуле, а нижняя грань стоит на плоскости y = 0
// (то есть по y модель занимает от 0 до 4). Двигать меш руками нельзя — используй Center.
export default function Statue() {
  return (
    <group>
      <mesh name="body" position={[3, 5, -2]}>
        <boxGeometry args={[2, 4, 2]} />
        <meshNormalMaterial />
      </mesh>
    </group>
  );
}
`,
  solution: `
import { Center } from '@react-three/drei';

export default function Statue() {
  return (
    <Center top>
      <group>
        <mesh name="body" position={[3, 5, -2]}>
          <boxGeometry args={[2, 4, 2]} />
          <meshNormalMaterial />
        </mesh>
      </group>
    </Center>
  );
}
`,
  tests: `
const THREE = await import('three');

function worldBox(scene) {
  scene.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(scene);
}

it('центр по x и z — в нуле', async () => {
  const r = await renderR3F(<Statue />);
  const c = worldBox(r.scene).getCenter(new THREE.Vector3());
  expect(c.x).toBeCloseTo(0, 5);
  expect(c.z).toBeCloseTo(0, 5);
});

it('нижняя грань на y = 0, верхняя на y = 4', async () => {
  const r = await renderR3F(<Statue />);
  const box = worldBox(r.scene);
  expect(box.min.y).toBeCloseTo(0, 5);
  expect(box.max.y).toBeCloseTo(4, 5);
});

it('меш не двигали руками: локальная позиция осталась (3, 5, −2)', async () => {
  const r = await renderR3F(<Statue />);
  expect(r.get('body').position.toArray()).toEqual([3, 5, -2]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что не так', text: 'Куб лежит не в начале координат: его центр — `(3, 5, −2)`. Камера по умолчанию смотрит в нуль, поэтому модель либо сбоку, либо вообще за кадром. Править `position` меша нельзя: так «чинят» только эту модель, а следующую (из Blender, со своим смещением) придётся чинить заново.' },
      { title: 'Что делает Center', text: '`Center` кладёт детей в две вложенные группы, один раз (в `useLayoutEffect`) считает рамку `Box3` по всем детям и сдвигает **внешнюю** группу на минус центр рамки. Меши детей он не трогает — поэтому локальная позиция меша не меняется.' },
      { title: 'Какое выравнивание нужно', text: 'Без флагов `Center` ставит центр рамки в `(0, 0, 0)`. Нам нужно, чтобы по y модель стояла **на** плоскости. Флаг `top` сдвигает так, что нижняя грань оказывается в `y = 0` (проверьте запуском: `min.y = 0`, `max.y = 4`) — название флага говорит о том, к какому краю привязывается начало координат, а не о том, где окажется модель.', code: `<Center top>\n  <group>…</group>\n</Center>` },
    ],
    mistakes: [
      'Подогнать `position` меша под числа — не переносится на другие модели.',
      'Поставить флаг `bottom` по привычке «низ на нуле»: он даёт обратное (верхняя грань на нуле, модель уходит вниз). Если не уверены — измерьте `Box3`.',
      'Забыть, что `Center` считает рамку один раз: если дети потом меняют размер, нужен `cacheKey` (следующая задача).',
    ],
  },
  hints: [
    'Оберни содержимое в `<Center>` из `@react-three/drei`.',
    'Без флагов центр рамки окажется в нуле по всем трём осям — тесты потребуют ещё и «стоять на полу». Попробуй флаги `top` и `bottom` и посмотри, чему равны `min.y` и `max.y`.',
  ],
});

export const centerStale = exercise({
  id: 'r3f-drei-center-stale',
  title: 'Center «залип»: модель выросла, а центр остался прежним',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { Center } from '@react-three/drei';

// Брусок шириной width лежит так, что его левая грань на x = width / 2... а центр — на x = width.
// Center должен держать центр бруска в нуле по x при любой ширине.
// Баг: после смены width брусок уезжает от центра.
function Plank({ width }) {
  return (
    <mesh name="plank" position={[width, 0, 0]}>
      <boxGeometry args={[width, 1, 1]} />
      <meshNormalMaterial />
    </mesh>
  );
}

export default function Stage({ width = 2 }) {
  return (
    <Center>
      <Plank width={width} />
    </Center>
  );
}
`,
  solution: `
import { Center } from '@react-three/drei';

function Plank({ width }) {
  return (
    <mesh name="plank" position={[width, 0, 0]}>
      <boxGeometry args={[width, 1, 1]} />
      <meshNormalMaterial />
    </mesh>
  );
}

export default function Stage({ width = 2 }) {
  return (
    <Center cacheKey={width}>
      <Plank width={width} />
    </Center>
  );
}
`,
  tests: `
const THREE = await import('three');

function centerX(scene) {
  scene.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(scene).getCenter(new THREE.Vector3()).x;
}

it('при первом рендере центр в нуле', async () => {
  const r = await renderR3F(<Stage width={2} />);
  expect(centerX(r.scene)).toBeCloseTo(0, 5);
});

it('после смены width на 4 центр снова в нуле', async () => {
  const r = await renderR3F(<Stage width={2} />);
  await r.rerender(<Stage width={4} />);
  expect(centerX(r.scene)).toBeCloseTo(0, 5);
});

it('и после следующей смены — на 1', async () => {
  const r = await renderR3F(<Stage width={2} />);
  await r.rerender(<Stage width={4} />);
  await r.rerender(<Stage width={1} />);
  expect(centerX(r.scene)).toBeCloseTo(0, 5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Воспроизведи', text: 'Первый рендер проходит: `Center` посчитал рамку (центр на `x = 2`) и сдвинул внешнюю группу на `−2`. После `width = 4` меш переехал на `x = 4`, а сдвиг остался `−2`: центр мира `4 − 2 = 2`, а не 0.' },
      { title: 'Почему так', text: '`Center` измеряет детей в `useLayoutEffect` с набором зависимостей: флаги выравнивания, `object`, `precise`, `cacheKey`… Размер детей в зависимостях нет — React не знает, что внутри рамка изменилась. Поэтому эффект не запускается.' },
      { title: 'Исправление', text: 'Для этого и есть `cacheKey`: любое значение, при смене которого `Center` перемеряет детей. Передайте то, от чего зависит размер.', code: `<Center cacheKey={width}>` },
    ],
    mistakes: [
      'Перемонтировать через `key={width}` на `Center`: работает, но ломает состояние детей и пересоздаёт объекты.',
      'Считать, что `Center` «следит» за детьми, как `ResizeObserver`: он измеряет по запросу (смена зависимостей), а не постоянно.',
      'Передать в `cacheKey` новый объект на каждом рендере: перемер на каждом рендере — лишняя работа.',
    ],
  },
  hints: ['Посмотри на зависимости `useLayoutEffect` внутри `Center`: что в них могло бы поменяться при смене `width`?', 'Свойство называется `cacheKey`.'],
});

export const floatLite = exercise({
  id: 'r3f-drei-float-lite',
  title: 'Свой Float: «парение» из формул',
  level: 'M',
  env: 'react',
  starter: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

// Свой Float. Структура:
//   <group name="float">                       — внешняя группа, получает остальные пропсы (position и т. д.)
//     <group name="floatInner" matrixAutoUpdate={false}>   — внутренняя: её двигает useFrame
//       {children}
// Каждый кадр, при t = offset + state.clock.elapsedTime, у внутренней группы:
//   rotation.x = cos(t / 4 · speed) / 8 · rotationIntensity
//   rotation.y = sin(t / 4 · speed) / 8 · rotationIntensity
//   rotation.z = sin(t / 4 · speed) / 20 · rotationIntensity
//   position.y = sin(t / 4 · speed) / 10 · floatIntensity
// Матрица выключена из автообновления (matrixAutoUpdate={false}), поэтому в конце кадра нужен updateMatrix().
// Если enabled = false или speed = 0 — ничего не менять.
export default function Float({ children, enabled = true, speed = 1, rotationIntensity = 1, floatIntensity = 1, offset = 0, ...props }) {
  const ref = useRef(null);
  return (
    <group name="float" {...props}>
      <group name="floatInner" ref={ref} matrixAutoUpdate={false}>
        {children}
      </group>
    </group>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

export default function Float({ children, enabled = true, speed = 1, rotationIntensity = 1, floatIntensity = 1, offset = 0, ...props }) {
  const ref = useRef(null);
  useFrame((state) => {
    if (!enabled || speed === 0) return;
    const t = offset + state.clock.elapsedTime;
    const a = (t / 4) * speed;
    const g = ref.current;
    g.rotation.x = (Math.cos(a) / 8) * rotationIntensity;
    g.rotation.y = (Math.sin(a) / 8) * rotationIntensity;
    g.rotation.z = (Math.sin(a) / 20) * rotationIntensity;
    g.position.y = (Math.sin(a) / 10) * floatIntensity;
    g.updateMatrix();
  });
  return (
    <group name="float" {...props}>
      <group name="floatInner" ref={ref} matrixAutoUpdate={false}>
        {children}
      </group>
    </group>
  );
}
`,
  tests: `
const inner = (r) => r.get('floatInner');

it('через 2π секунд — позиция и повороты по формулам', async () => {
  // a = t/4; берём t = 2π → a = π/2: sin = 1, cos = 0
  const r = await renderR3F(<Float><mesh /></Float>);
  await r.advance(2 * Math.PI);
  const g = inner(r);
  expect(g.position.y).toBeCloseTo(0.1, 5);
  expect(g.rotation.x).toBeCloseTo(0, 5);
  expect(g.rotation.y).toBeCloseTo(0.125, 5);
  expect(g.rotation.z).toBeCloseTo(0.05, 5);
});

it('floatIntensity и rotationIntensity — множители', async () => {
  const r = await renderR3F(<Float floatIntensity={3} rotationIntensity={2}><mesh /></Float>);
  await r.advance(2 * Math.PI);
  const g = inner(r);
  expect(g.position.y).toBeCloseTo(0.3, 5);
  expect(g.rotation.y).toBeCloseTo(0.25, 5);
});

it('в другой фазе: t = 4π/3 → a = π/3 (cos = 0.5, sin ≈ 0.866), rotationIntensity = 2', async () => {
  const r = await renderR3F(<Float rotationIntensity={2}><mesh /></Float>);
  await r.advance((4 * Math.PI) / 3);
  const g = inner(r);
  expect(g.rotation.x).toBeCloseTo((0.5 / 8) * 2, 5);
  expect(g.rotation.z).toBeCloseTo((Math.sqrt(3) / 2 / 20) * 2, 5);
  expect(g.position.y).toBeCloseTo(Math.sqrt(3) / 2 / 10, 5);
});

it('speed = 2 ускоряет: при t = π аргумент тот же (π/4·2 = π/2)', async () => {
  const r = await renderR3F(<Float speed={2}><mesh /></Float>);
  await r.advance(Math.PI);
  expect(inner(r).position.y).toBeCloseTo(0.1, 5);
});

it('offset сдвигает фазу: при offset = 2π первый же кадр (t ≈ 2π) даёт максимум', async () => {
  const r = await renderR3F(<Float offset={2 * Math.PI}><mesh /></Float>);
  await r.advance(1e-9);
  expect(inner(r).position.y).toBeCloseTo(0.1, 5);
});

it('матрица пересчитана вручную: elements[13] совпадает с position.y', async () => {
  const r = await renderR3F(<Float><mesh /></Float>);
  await r.advance(2 * Math.PI);
  expect(inner(r).matrix.elements[13]).toBeCloseTo(inner(r).position.y, 10);
});

it('enabled = false — внутренняя группа не двигается', async () => {
  const r = await renderR3F(<Float enabled={false}><mesh /></Float>);
  await r.advance(2 * Math.PI);
  expect(inner(r).position.y).toBe(0);
  expect(inner(r).rotation.y).toBe(0);
});

it('остальные пропсы уходят на внешнюю группу', async () => {
  const r = await renderR3F(<Float position={[1, 2, 3]}><mesh /></Float>);
  expect(r.get('float').position.toArray()).toEqual([1, 2, 3]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем две группы', text: 'Внешняя группа отдана вам: на неё приходят `position`, `rotation` и т. д. Внутренняя — «подвес»: её двигает кадр. Если бы кадр писал в ту же группу, что и пропсы, при каждом ререндере React применял бы `position` и стирал парение (урок 01, «пропс против мутации»).' },
      { title: 'Формулы', text: 'Время `t = offset + clock.elapsedTime`. Один и тот же аргумент `a = t / 4 · speed` идёт в синус (покачивание) и косинус (наклон по x): косинус сдвинут на четверть периода, поэтому наклоны и подъём не синхронны. Числа: при `t = 2π` будет `a = π/2` → `sin = 1`, `cos = 0` → `position.y = 0.1`, `rotation.y = 0.125`, `rotation.z = 0.05`.', code: `const a = (t / 4) * speed;\ng.position.y = (Math.sin(a) / 10) * floatIntensity;` },
      { title: 'Матрица вручную', text: 'У внутренней группы `matrixAutoUpdate={false}`: three не пересчитывает её матрицу сам (экономия на каждом кадре). Значит, после записи в `position` и `rotation` нужно вызвать `updateMatrix()`, иначе в сцене ничего не сдвинется.', code: `g.updateMatrix();` },
      { title: 'Зачем offset', text: 'В настоящем drei `offset = Math.random() * 10000`: пять `Float` на сцене не должны качаться в такт. В задаче `offset` — пропс, чтобы тест был предсказуемым.' },
    ],
    mistakes: [
      'Писать в `position` внешней группы: ререндер перезапишет движение.',
      'Забыть `updateMatrix()` при `matrixAutoUpdate={false}`: значения в полях есть, но объект стоит на месте.',
      'Прибавлять к `position.y`, а не присваивать: покачивание превращается в дрейф (формула даёт абсолютное смещение).',
    ],
  },
  hints: [
    'Вызови `useFrame((state) => …)` и считай `t` от `state.clock.elapsedTime`.',
    'Общий множитель аргумента: `(t / 4) * speed`. Косинус только у `rotation.x`.',
    'Не забудь `ref.current.updateMatrix()` в конце колбэка и раннее `return`, если `!enabled || speed === 0`.',
  ],
});

export const fitDistance = exercise({
  id: 'r3f-drei-fit-distance',
  title: 'Bounds: на каком расстоянии поставить камеру',
  level: 'M',
  starter: `
// Размер рамки объекта — size = [x, y, z], вертикальный угол обзора камеры fov в градусах,
// aspect = ширина / высота экрана, margin — запас (по умолчанию 1.2).
// Считай так, как это делает Bounds из drei:
//   maxSize        = наибольший из x, y, z
//   fitHeight      = maxSize / (2 · atan(π · fov / 360))
//   fitWidth       = fitHeight / aspect
//   distance       = margin · max(fitHeight, fitWidth)
function fitDistance(size, fov, aspect, margin = 1.2) {
  return 0;
}
`,
  solution: `
function fitDistance(size, fov, aspect, margin = 1.2) {
  const maxSize = Math.max(size[0], size[1], size[2]);
  const fitHeight = maxSize / (2 * Math.atan((Math.PI * fov) / 360));
  const fitWidth = fitHeight / aspect;
  return margin * Math.max(fitHeight, fitWidth);
}
`,
  tests: `
it('куб 2×2×2, fov 50, aspect 1: 1.2 · 2 / (2·atan(25° в радианах))', () => {
  const half = (Math.PI * 50) / 360; // 0.43633 — половина угла в радианах
  expect(fitDistance([2, 2, 2], 50, 1)).toBeCloseTo((1.2 * 2) / (2 * Math.atan(half)), 6);
});

it('берётся наибольшая сторона', () => {
  expect(fitDistance([1, 5, 2], 50, 1)).toBeCloseTo(fitDistance([5, 5, 5], 50, 1), 10);
});

it('широкий экран (aspect 2): ограничивает высота', () => {
  const wide = fitDistance([2, 2, 2], 50, 2);
  const square = fitDistance([2, 2, 2], 50, 1);
  expect(wide).toBeCloseTo(square, 10); // fitWidth меньше fitHeight, берётся fitHeight
});

it('узкий экран (aspect 0.5): ограничивает ширина — вдвое дальше', () => {
  const narrow = fitDistance([2, 2, 2], 50, 0.5);
  const square = fitDistance([2, 2, 2], 50, 1);
  expect(narrow).toBeCloseTo(square * 2, 10);
});

it('margin = 1 — без запаса, margin по умолчанию 1.2', () => {
  expect(fitDistance([2, 2, 2], 50, 1, 1) * 1.2).toBeCloseTo(fitDistance([2, 2, 2], 50, 1), 10);
});

it('чем больше угол обзора, тем ближе камера', () => {
  expect(fitDistance([2, 2, 2], 75, 1)).toBeLessThan(fitDistance([2, 2, 2], 40, 1));
});
`,
  walkthrough: {
    steps: [
      { title: 'Что вписываем', text: 'Камеру нужно поставить так, чтобы рамка объекта целиком влезла в кадр. `Bounds` упрощает: берёт наибольшую сторону рамки (`maxSize`), как будто объект — шар такого диаметра.' },
      { title: 'Высота и ширина', text: 'Расстояние, на котором `maxSize` влезает по высоте, зависит от угла обзора. Если экран узкий (`aspect < 1`), ограничивает ширина: ширина кадра = высота · aspect, значит, подъезжать надо дальше в `1 / aspect` раз. Берём худший случай — `max`.', code: `const fitHeight = maxSize / (2 * Math.atan((Math.PI * fov) / 360));\nconst fitWidth = fitHeight / aspect;` },
      { title: 'Запас', text: 'Умножаем на `margin` (1.2 по умолчанию), чтобы объект не упирался в края.', code: `return margin * Math.max(fitHeight, fitWidth);` },
      { title: 'Числа', text: 'Куб 2×2×2, `fov = 50`, `aspect = 1`: `π·50/360 = 0.4363`, `atan(0.4363) = 0.4115`, `fitHeight = 2 / (2·0.4115) = 2.43`, с запасом `1.2 · 2.43 ≈ 2.92`.' },
    ],
    mistakes: [
      'Перевести угол в радианы как `fov · π / 180` и подставить в `atan` без деления пополам: получится не та формула (нужна половина угла, `π·fov/360`).',
      'Забыть про узкие экраны: на телефоне в портретной ориентации объект обрежется по бокам.',
      'Считать, что формула точная: вместо `tan` в ней `atan` (так написано в drei), запас `margin` это компенсирует. Для любопытных — см. текст урока.',
    ],
  },
  hints: ['`Math.atan` принимает число, а не угол в градусах: вспомни, что стоит под ним — `π · fov / 360`.', 'Две оценки расстояния — по высоте и по ширине; нужна большая.'],
});

export const htmlLabel = exercise({
  id: 'r3f-drei-html-label',
  title: '🔧 Html без DOM: куда поставить метку и какого она размера',
  level: 'S',
  starter: `
// Камера стоит в точке cam = [cx, cy, cz], смотрит строго вдоль −z (без поворотов),
// вертикальный угол обзора fov (градусы), экран width × height пикселей (aspect = width / height).
// Точка сцены p = [x, y, z]. Верни, как drei Html поставит HTML-метку над точкой:
//   { visible, left, top, scale }
//
// 1) Глубина: dz = cz − z. Если dz <= 0, точка позади камеры (или на её плоскости) → visible = false
//    (left, top и scale тогда не важны — верни 0).
// 2) Половина высоты видимой области на этой глубине: halfH = dz · tan(fov / 2) (fov переведи в радианы).
//    Половина ширины: halfW = halfH · aspect.
// 3) Нормализованные координаты: ndcX = (x − cx) / halfW, ndcY = (y − cy) / halfH   (−1…1 внутри кадра).
// 4) Пиксели (ось y экрана растёт вниз, а в сцене вверх!):
//      left = ndcX · width / 2 + width / 2
//      top  = −ndcY · height / 2 + height / 2
// 5) scale = distanceFactor / (2 · tan(fov / 2) · dist), где dist — расстояние от камеры до точки
//    по прямой (hypot по трём осям). Если distanceFactor не задан — scale = 1.
function htmlLabel(p, cam, fov, width, height, distanceFactor) {
  return { visible: false, left: 0, top: 0, scale: 1 };
}
`,
  solution: `
function htmlLabel(p, cam, fov, width, height, distanceFactor) {
  const dz = cam[2] - p[2];
  if (dz <= 0) return { visible: false, left: 0, top: 0, scale: 0 };
  const half = Math.tan((fov * Math.PI) / 360);
  const aspect = width / height;
  const halfH = dz * half;
  const halfW = halfH * aspect;
  const ndcX = (p[0] - cam[0]) / halfW;
  const ndcY = (p[1] - cam[1]) / halfH;
  const left = (ndcX * width) / 2 + width / 2;
  const top = (-ndcY * height) / 2 + height / 2;
  const dist = Math.hypot(p[0] - cam[0], p[1] - cam[1], p[2] - cam[2]);
  const scale = distanceFactor === undefined ? 1 : distanceFactor / (2 * half * dist);
  return { visible: true, left, top, scale };
}
`,
  tests: `
const CAM = [0, 0, 10];

it('точка в начале координат — центр экрана 400×200', () => {
  const r = htmlLabel([0, 0, 0], CAM, 50, 400, 200);
  expect(r.visible).toBe(true);
  expect(r.left).toBeCloseTo(200, 6);
  expect(r.top).toBeCloseTo(100, 6);
});

it('точка (2, 1, 0): правее и выше центра — left > 200, top < 100 (ось y экрана вниз)', () => {
  const r = htmlLabel([2, 1, 0], CAM, 50, 400, 200);
  expect(r.left).toBeCloseTo(242.8901384, 5);
  expect(r.top).toBeCloseTo(78.5549308, 5);
});

it('точка (1, −1, 5): ближе к камере → отклонение от центра больше', () => {
  const r = htmlLabel([1, -1, 5], CAM, 50, 400, 200);
  expect(r.left).toBeCloseTo(242.8901384, 5);
  expect(r.top).toBeCloseTo(142.8901384, 5);
});

it('смещение камеры по x сдвигает метку в обратную сторону', () => {
  const r = htmlLabel([0, 0, 0], [1, 0, 10], 50, 400, 200);
  expect(r.left).toBeLessThan(200);
});

it('камера смещена по x и y: считаются разности p − cam (и для координат, и для расстояния)', () => {
  // p − cam = (2, 1, −10): на экране как точка (2, 1, 0) из (0, 0, 10); dist = √105 ≈ 10.247
  const r = htmlLabel([3, 3, 0], [1, 2, 10], 50, 400, 200, 10);
  expect(r.left).toBeCloseTo(242.8901384, 5);
  expect(r.top).toBeCloseTo(78.5549308, 5);
  expect(r.scale).toBeCloseTo(1.0464122, 5);
});

it('точка позади камеры или на её плоскости — не видна', () => {
  expect(htmlLabel([0, 0, 12], CAM, 50, 400, 200).visible).toBe(false);
  expect(htmlLabel([0, 0, 10], CAM, 50, 400, 200).visible).toBe(false);
});

it('без distanceFactor масштаб 1', () => {
  expect(htmlLabel([0, 0, 0], CAM, 50, 400, 200).scale).toBe(1);
});

it('с distanceFactor = 10 на расстоянии 10 и fov 50: 10 / (2·tan(25°)·10) ≈ 1.0723', () => {
  expect(htmlLabel([0, 0, 0], CAM, 50, 400, 200, 10).scale).toBeCloseTo(1.0722535, 5);
});

it('вдвое дальше — вдвое меньше', () => {
  const near = htmlLabel([0, 0, 0], CAM, 50, 400, 200, 10).scale;
  const far = htmlLabel([0, 0, -10], CAM, 50, 400, 200, 10).scale;
  expect(far).toBeCloseTo(near / 2, 8);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает Html', text: '`Html` создаёт обычный DOM-элемент и каждый кадр двигает его CSS-преобразованием. Сам 3D-объект — пустая группа в сцене; метка — не в сцене, а над холстом. Всё, что нужно, — понять, в какой пиксель экрана «проектируется» точка. Это та же проекция, что в 37/05, только записанная для камеры без поворотов.' },
      { title: 'Проекция на числах', text: 'Камера в `(0, 0, 10)`, `fov = 50`, экран 400×200 (`aspect = 2`), точка `(2, 1, 0)`. Глубина `dz = 10`. `tan(25°) = 0.4663`, `halfH = 4.663`, `halfW = 9.326`. `ndcX = 2/9.326 = 0.2145`, `ndcY = 1/4.663 = 0.2145`. Пиксели: `left = 0.2145·200 + 200 = 242.9`, `top = −0.2145·100 + 100 = 78.6`.', code: `const left = (ndcX * width) / 2 + width / 2;\nconst top = (-ndcY * height) / 2 + height / 2;` },
      { title: 'Ось y — вниз', text: 'В сцене «вверх» — `+y`, в CSS «вниз» — `+y`. Поэтому у `top` стоит минус перед `ndcY`: выше точка — меньше `top`.' },
      { title: 'Позади камеры и distanceFactor', text: 'Если `dz <= 0`, формула делит на ноль или переворачивает картинку — `Html` в этом случае скрывает метку (`display: none`). `distanceFactor` делает метку «вещью мира»: масштаб обратно пропорционален расстоянию до камеры, поэтому метка уменьшается при удалении, как обычный объект.', code: `const scale = distanceFactor === undefined\n  ? 1\n  : distanceFactor / (2 * half * dist);` },
    ],
    mistakes: [
      'Забыть перевести `fov` в радианы: `Math.tan` принимает радианы (`fov · π / 360` — это сразу половина угла).',
      'Не поменять знак у y: метка окажется зеркально — выше точки, когда должна быть ниже.',
      'Взять `dz` вместо `dist` в `scale`: у точки сбоку от оси расстояние до камеры больше, чем глубина.',
    ],
  },
  hints: [
    'Сначала проверь `dz <= 0` и верни `visible: false`.',
    '`const half = Math.tan((fov * Math.PI) / 360)` — тангенс половины угла; через него считаются и `halfH`, и `scale`.',
    'Расстояние до камеры: `Math.hypot(p[0] - cam[0], p[1] - cam[1], p[2] - cam[2])`.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const whichComponentQuiz = quiz({
  id: 'r3f-drei-which-component',
  level: 'M',
  question: 'Продуктовая сцена: модель из Blender смещена от начала координат и стоит «не на полу», камера должна при загрузке сама подъехать и вписать её в кадр, под моделью нужна мягкая тень. Какой набор подходит?',
  options: [
    { text: '`Bounds` (вписать камеру) + `Center` (выровнять модель) + `ContactShadows` (тень)', correct: true, explain: 'Три узких инструмента: `Center` ставит модель по центру и на пол, `Bounds` по рамке считает расстояние камеры, `ContactShadows` рисует тень в текстуру. Для «всё сразу» есть `Stage`, но он делает это же внутри — и навязывает свет и окружение.' },
    { text: '`Float` + `Html` + `Text`', explain: '`Float` — парение, `Html` — DOM над точкой, `Text` — надпись: ничего из этого не двигает камеру и не выравнивает модель.' },
    { text: '`Environment` + `useHelper`', explain: '`Environment` даёт отражения и свет от картинки; `useHelper` рисует отладочные стрелки. Ни то ни другое не выравнивает и не вписывает.' },
    { text: 'Только `OrbitControls`', explain: '`OrbitControls` даёт вращение рукой, но не ставит камеру по размеру модели и не рисует тень.' },
  ],
});

export const htmlCostQuiz = quiz({
  id: 'r3f-drei-html-cost',
  level: 'M',
  question: 'На сцене 200 меток `<Html>` над точками. Что происходит и как это смягчить?',
  options: [
    { text: 'Каждая метка — свой DOM-узел и своё React-дерево (`createRoot`); каждый кадр у каждой пересчитывается проекция и пишется `style`. Смягчают: меньше меток (показывать ближние), `occlude` не включать без нужды, для списка подписей — один общий слой или `Text`', correct: true, explain: 'В исходниках `Html` видно: свой `document.createElement`, свой `createRoot`, а в `useFrame` — проекция и `el.style.transform`. `occlude` с массивом мешей добавляет ещё и raycast на метку.' },
    { text: 'Ничего страшного: `Html` рисуется на видеокарте в том же проходе', explain: 'Нет: метка — обычный DOM над холстом, видеокарта не участвует.' },
    { text: 'Метки считаются один раз при монтировании и дальше не двигаются', explain: 'Двигаются: в `useFrame` каждая метка проверяет, сместилась ли проекция больше порога `eps`, и обновляет `transform`.' },
    { text: 'Все метки объединяются в один DOM-узел автоматически', explain: 'Нет: на каждую метку создаётся отдельный элемент и отдельный React-корень.' },
  ],
});

export const environmentQuiz = quiz({
  id: 'r3f-drei-environment-offline',
  level: 'M',
  question: 'В проекте `<Environment preset="city" />`. На проде страница открывается без интернета (внутренняя сеть компании). Что случится?',
  options: [
    { text: 'Пресет — это имя файла HDR на внешнем CDN (`potsdamer_platz_1k.hdr`); без сети `useLoader` бросит ошибку, и без `ErrorBoundary` упадёт вся сцена. Положи `.hdr` в проект и укажи `files="…"`', correct: true, explain: 'В `useEnvironment` пресет превращается в URL на `raw.githack.com`; загрузка идёт через `useLoader` и Suspense. Свои файлы (`files`) или собранное из `Lightformer` окружение работают без сети.' },
    { text: 'Пресет вшит в пакет drei, сеть не нужна', explain: 'В пакете лежит только таблица «имя пресета → имя файла»; сами HDR-картинки тяжёлые и грузятся с CDN.' },
    { text: 'Сцена загрузится без отражений и без ошибок', explain: 'Ошибка загрузки пробрасывается как исключение рендера: нужен `ErrorBoundary`, иначе дерево размонтируется.' },
    { text: 'Браузер возьмёт картинку из кеша, если страница открывалась хоть раз', explain: 'Только если ответ закеширован. Для внутренней сети без выхода в интернет первой загрузки не случится.' },
  ],
});

export const textQuiz = quiz({
  id: 'r3f-drei-text-cyrillic',
  level: 'M',
  question: '`<Text>Привет</Text>` из drei рисует надпись. Что верно про шрифт и кириллицу?',
  options: [
    { text: 'Текст строится из SDF-глифов библиотеки troika-three-text; без `font` и для символов, которых нет в заданном шрифте, glyph-ы подбираются через unicode-font-resolver — файлы шрифтов он берёт с CDN. Для офлайна и фирменного шрифта передают свой `font="/fonts/x.woff"` с нужными символами', correct: true, explain: 'Исходники troika: запасной подбор шрифта по символам ходит на `cdn.jsdelivr.net`. Свой шрифт (`.ttf`/`.otf`/`.woff`, не `.woff2`) убирает сетевую зависимость для символов, которые в нём есть.' },
    { text: 'Кириллица не поддерживается: нужен `Text3D` с JSON-шрифтом', explain: 'Поддерживается: troika работает с любым шрифтом, где есть нужные глифы. `Text3D` — отдельный компонент для объёмных букв.' },
    { text: '`Text` создаёт DOM-элемент поверх холста', explain: 'Это делает `Html`. `Text` — настоящий меш в сцене (поэтому пересекается с объектами и тонируется).' },
    { text: 'Шрифт всегда встроен в пакет drei', explain: 'Нет: drei не содержит шрифтов; шрифт либо ваш, либо подбирается по сети.' },
  ],
});
