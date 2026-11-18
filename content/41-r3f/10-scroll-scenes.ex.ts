import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const scrollScene = playground({
  id: 'r3f-scroll-scene',
  env: 'react',
  title: 'ScrollControls: камера, кривая появления и HTML-текст на одной прокрутке',
  code: `
import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { ScrollControls, Scroll, useScroll } from '@react-three/drei';

// Три «страницы» прокрутки. offset (0…1) — доля пути; range/curve/visible режут его на куски.
// Крути колесо или тяни полосу прокрутки внутри холста.
function Rig() {
  const scroll = useScroll();
  useFrame((state) => {
    const o = scroll.offset;
    state.camera.position.set(Math.sin(o * Math.PI) * 4, 1 + o * 2, 8 - o * 4); // дуга вокруг сцены
    state.camera.lookAt(0, 0.5, 0);
  });
  return null;
}

function Ball({ x, color, from }) {
  const ref = useRef();
  const scroll = useScroll();
  useFrame(() => {
    const k = scroll.curve(from, 1 / 3);               // 0 → 1 → 0, пока offset идёт от from до from + 1/3
    ref.current.scale.setScalar(0.3 + k * 0.9);        // шар «вспухает», когда его кусок прокрутки в центре
    ref.current.visible = scroll.visible(from - 0.1, 1 / 3 + 0.2); // с запасом 0.1 с каждой стороны
  });
  return (
    <mesh ref={ref} position={[x, 0.5, 0]}>
      <sphereGeometry args={[1, 32, 16]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

export default function App() {
  return (
    <div style={{ height: 320, background: '#10121a', position: 'relative' }}>
      <Canvas camera={{ position: [0, 1, 8], fov: 50 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[3, 4, 5]} intensity={2} />
        <ScrollControls pages={3} damping={0.25}>
          <Rig />
          <Ball x={-2.5} color="#5b8def" from={0} />
          <Ball x={0} color="#f59e0b" from={1 / 3} />
          <Ball x={2.5} color="#34d399" from={2 / 3} />
          <Scroll html style={{ width: '100%' }}>
            <h2 style={{ position: 'absolute', top: '10vh', left: '8vw', color: '#fff', margin: 0 }}>1 · синий</h2>
            <h2 style={{ position: 'absolute', top: '110vh', left: '8vw', color: '#fff', margin: 0 }}>2 · жёлтый</h2>
            <h2 style={{ position: 'absolute', top: '210vh', left: '8vw', color: '#fff', margin: 0 }}>3 · зелёный</h2>
          </Scroll>
        </ScrollControls>
      </Canvas>
    </div>
  );
}
`,
});

export const viewGallery = playground({
  id: 'r3f-scroll-view-gallery',
  env: 'react',
  title: 'View и View.Port: один холст на всю страницу, много «окон» в тексте',
  code: `
import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { View, PerspectiveCamera, OrbitControls } from '@react-three/drei';

function Spinner({ color, shape }) {
  const ref = useRef();
  useFrame((_, dt) => { ref.current.rotation.y += dt; });
  return (
    <mesh ref={ref}>
      {shape === 'box' ? <boxGeometry args={[1.4, 1.4, 1.4]} /> : shape === 'ball' ? <sphereGeometry args={[0.9, 32, 16]} /> : <torusKnotGeometry args={[0.6, 0.22, 100, 16]} />}
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

function Card({ title, color, shape }) {
  return (
    <div style={{ background: '#1b1e2b', borderRadius: 8, padding: 8, color: '#e5e7eb' }}>
      <View style={{ height: 120, borderRadius: 6 }}>
        <color attach="background" args={['#262a3a']} />
        <PerspectiveCamera makeDefault position={[0, 0, 4]} fov={45} />
        <ambientLight intensity={0.8} />
        <directionalLight position={[2, 3, 4]} intensity={2} />
        <Spinner color={color} shape={shape} />
        <OrbitControls enableZoom={false} />
      </View>
      <div style={{ marginTop: 6, fontSize: 13 }}>{title}</div>
    </div>
  );
}

// Холст один, на всю страницу, позади; View — обычные <div>, в которые «просвечивает» нужный кусок холста.
export default function App() {
  const container = useRef();
  return (
    <div ref={container} style={{ position: 'relative', padding: 8, background: '#10121a' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
        <Card title="Куб" color="#5b8def" shape="box" />
        <Card title="Шар" color="#f59e0b" shape="ball" />
        <Card title="Узел" color="#34d399" shape="knot" />
      </div>
      <Canvas
        eventSource={container}
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        <View.Port />
      </Canvas>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const fadeByCurve = exercise({
  id: 'r3f-scroll-fade-by-curve',
  title: 'Заголовок появляется и гаснет по кривой прокрутки',
  level: 'J',
  env: 'react',
  starter: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ScrollControls, useScroll } from '@react-three/drei';

// Страница прокручивается на три «экрана» (pages={3}): offset идёт от 0 до 1.
// Заголовок должен жить на втором экране: невидим при offset 0, полностью виден на середине (offset 0.5),
// снова невидим к offset 1. Нужно: в useFrame записать в material.opacity значение scroll.curve(1 / 3, 1 / 3).
// curve(from, distance) = 0 до from, плавно растёт до 1 в середине куска [from, from + distance] и спадает до 0 после него.
function Title() {
  const ref = useRef();
  const scroll = useScroll();
  globalThis.__scroll = scroll; // не удаляй: тесты двигают прокрутку через этот объект

  useFrame(() => {
    // ← здесь
  });

  return (
    <mesh name="title" ref={ref}>
      <planeGeometry args={[2, 0.5]} />
      <meshBasicMaterial transparent opacity={0} />
    </mesh>
  );
}

export default function Scene() {
  return (
    <ScrollControls pages={3} damping={0}>
      <Title />
    </ScrollControls>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ScrollControls, useScroll } from '@react-three/drei';

function Title() {
  const ref = useRef();
  const scroll = useScroll();
  globalThis.__scroll = scroll;

  useFrame(() => {
    ref.current.material.opacity = scroll.curve(1 / 3, 1 / 3);
  });

  return (
    <mesh name="title" ref={ref}>
      <planeGeometry args={[2, 0.5]} />
      <meshBasicMaterial transparent opacity={0} />
    </mesh>
  );
}

export default function Scene() {
  return (
    <ScrollControls pages={3} damping={0}>
      <Title />
    </ScrollControls>
  );
}
`,
  tests: `
// damping={0}: offset прыгает к цели сразу. Кадров берём несколько: useFrame потомка идёт раньше useFrame ScrollControls,
// поэтому новое значение offset заголовок видит на следующем кадре.
async function scrollTo(r, p) {
  globalThis.__scroll.scroll.current = p;
  await r.advance(1 / 60, 3);
}

it('в начале страницы заголовок невидим', async () => {
  const r = await renderR3F(<Scene />);
  await scrollTo(r, 0);
  expect(r.get('title').material.opacity).toBeCloseTo(0, 5);
});

it('на середине страницы (offset 0.5) полностью виден', async () => {
  const r = await renderR3F(<Scene />);
  await scrollTo(r, 0.5);
  expect(r.get('title').material.opacity).toBeCloseTo(1, 5);
});

it('на четверти пути (offset 0.4) — плавно: sin(0.2π) ≈ 0.588', async () => {
  const r = await renderR3F(<Scene />);
  await scrollTo(r, 0.4);
  expect(r.get('title').material.opacity).toBeCloseTo(Math.sin(0.2 * Math.PI), 3);
});

it('в конце страницы снова невидим, а при возврате снова виден', async () => {
  const r = await renderR3F(<Scene />);
  await scrollTo(r, 1);
  expect(r.get('title').material.opacity).toBeCloseTo(0, 5);
  await scrollTo(r, 0.5);
  expect(r.get('title').material.opacity).toBeCloseTo(1, 5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда берётся offset', text: '`useScroll()` возвращает объект состояния `ScrollControls`. Его поле `offset` — доля пройденного пути от 0 до 1. Объект один и тот же на всех кадрах: `offset` в нём меняется, поэтому читать его надо **внутри `useFrame`**, а не один раз при рендере.' },
      { title: 'Что делает curve', text: '`scroll.curve(from, distance)` режет путь на кусок `[from, from + distance]` и возвращает 0 вне него и «горку» `sin(π·t)` внутри: 0 в начале куска, 1 в середине, 0 в конце. Здесь кусок — второй экран, то есть `curve(1 / 3, 1 / 3)`.' },
      { title: 'Куда записать результат', text: 'В `ref.current.material.opacity` прямо в `useFrame`, без `useState`: так сцена не перерисовывается React-ом на каждый кадр (подробно — в задаче про 🐞 `setState` в кадре).', code: `useFrame(() => {\n  ref.current.material.opacity = scroll.curve(1 / 3, 1 / 3);\n});` },
    ],
    mistakes: [
      'Прочитать `scroll.offset` в теле компонента: значение зафиксируется на момент рендера и дальше не меняется — компонент не знает, что прокрутка движется.',
      'Взять `scroll.range(1 / 3, 1 / 3)` вместо `curve`: `range` растёт 0 → 1 и остаётся единицей; заголовок не погаснет.',
      'Забыть `transparent` у материала: без него `opacity` игнорируется. В заготовке он уже есть.',
    ],
  },
  hints: [
    'Нужен ref на меш: `ref.current.material.opacity = …`.',
    '`scroll.curve(1 / 3, 1 / 3)` — готовая «горка» для второго из трёх экранов.',
  ],
});

export const rangeCurve = exercise({
  id: 'r3f-scroll-range-curve',
  title: 'Свои range, curve и visible — сверка с настоящим useScroll',
  level: 'M',
  env: 'react',
  starter: `
import { useScroll } from '@react-three/drei';

// Нужно реализовать три функции — те же, что в состоянии drei ScrollControls (их сверяют тесты). Первый аргумент — offset
// (0…1), остальные — как у настоящих: from, distance, margin (по умолчанию 0).
//
//   start = from − margin;   end = start + distance + 2·margin      // кусок расширяется на margin с каждой стороны
//   scrollRange  = 0, если offset < start;  1, если offset > end;  иначе (offset − start) / (end − start)
//   scrollCurve  = sin(scrollRange · π)                              // 0 → 1 → 0
//   scrollVisible = offset >= start && offset <= end                 // true внутри куска, границы включены
export function scrollRange(offset, from, distance, margin = 0) {
  return 0;
}

export function scrollCurve(offset, from, distance, margin = 0) {
  return 0;
}

export function scrollVisible(offset, from, distance, margin = 0) {
  return false;
}

export default function Probe() {
  globalThis.__scroll = useScroll(); // настоящий — для сравнения в тестах
  return null;
}
`,
  solution: `
import { useScroll } from '@react-three/drei';

export function scrollRange(offset, from, distance, margin = 0) {
  const start = from - margin;
  const end = start + distance + margin * 2;
  return offset < start ? 0 : offset > end ? 1 : (offset - start) / (end - start);
}

export function scrollCurve(offset, from, distance, margin = 0) {
  return Math.sin(scrollRange(offset, from, distance, margin) * Math.PI);
}

export function scrollVisible(offset, from, distance, margin = 0) {
  const start = from - margin;
  const end = start + distance + margin * 2;
  return offset >= start && offset <= end;
}

export default function Probe() {
  globalThis.__scroll = useScroll();
  return null;
}
`,
  tests: `
import { ScrollControls } from '@react-three/drei';

const OFFSETS = [0, 0.1, 0.25, 0.3, 1 / 3, 0.4, 0.5, 0.6, 2 / 3, 0.75, 0.9, 1];
const CONFIGS = [[0, 1], [1 / 3, 1 / 3], [0.25, 0.5], [0.25, 0.5, 0.1], [0.5, 0.25, 0.05]];

async function real() {
  await renderR3F(<ScrollControls pages={3} damping={0}><Probe /></ScrollControls>);
  return globalThis.__scroll; // кадры не крутим: offset остаётся тем, что записали
}

it('scrollRange совпадает с настоящим scroll.range на сетке значений', async () => {
  const s = await real();
  for (const [from, dist, margin] of CONFIGS) for (const o of OFFSETS) {
    s.offset = o;
    expect(scrollRange(o, from, dist, margin), 'range ' + [o, from, dist, margin]).toBeCloseTo(s.range(from, dist, margin), 9);
  }
});

it('scrollCurve совпадает с настоящим scroll.curve', async () => {
  const s = await real();
  for (const [from, dist, margin] of CONFIGS) for (const o of OFFSETS) {
    s.offset = o;
    expect(scrollCurve(o, from, dist, margin), 'curve ' + [o, from, dist, margin]).toBeCloseTo(s.curve(from, dist, margin), 9);
  }
});

it('scrollVisible совпадает с настоящим scroll.visible, границы включены', async () => {
  const s = await real();
  for (const [from, dist, margin] of CONFIGS) for (const o of OFFSETS) {
    s.offset = o;
    expect(scrollVisible(o, from, dist, margin), 'visible ' + [o, from, dist, margin]).toBe(s.visible(from, dist, margin));
  }
  expect(scrollVisible(0.5, 0.5, 0.25)).toBe(true);   // ровно на левой границе
  expect(scrollVisible(0.75, 0.5, 0.25)).toBe(true);  // ровно на правой границе
});

it('числа из урока: range(0.25 на куске 0…1/3) = 0.75, margin расширяет кусок с обеих сторон', () => {
  expect(scrollRange(0.25, 0, 1 / 3)).toBeCloseTo(0.75, 9);
  expect(scrollRange(0.3, 0.5, 0.25, 0.1)).toBe(0);                  // start = 0.4, offset левее
  expect(scrollRange(0.625, 0.5, 0.25, 0.1)).toBeCloseTo(0.5, 9);    // start 0.4, end 0.85 → (0.625 − 0.4) / 0.45
  expect(scrollCurve(0.625, 0.5, 0.25, 0.1)).toBeCloseTo(1, 9);      // середина расширенного куска
});
`,
  walkthrough: {
    steps: [
      { title: 'Границы куска', text: 'Кусок пути — отрезок `[from, from + distance]`. Если задан `margin`, он расширяется на `margin` в обе стороны: `start = from − margin`, `end = start + distance + 2·margin`. Пример: `from = 0.5`, `distance = 0.25`, `margin = 0.1` → `start = 0.4`, `end = 0.4 + 0.25 + 0.2 = 0.85`.' },
      { title: 'range — отрезок в «проценты»', text: 'Слева от куска — 0, справа — 1, внутри — линейно: `(offset − start) / (end − start)`. На примере выше при `offset = 0.625` получаем `(0.625 − 0.4) / 0.45 = 0.5`.', code: `return offset < start ? 0 : offset > end ? 1 : (offset - start) / (end - start);` },
      { title: 'curve и visible', text: '`curve` берёт `range` и пропускает через `sin(π·t)`: 0 → 1 → 0. `visible` — просто «внутри ли куска» с включёнными границами (`>=` и `<=`). Все три считают расширенный кусок одинаково.' },
    ],
    mistakes: [
      'Расширить кусок на `margin` только справа или вычесть `margin` дважды: `end` должен быть `start + distance + 2·margin`.',
      'В `curve` считать `sin(offset · π)` — синус нужен от `range`, а не от сырого `offset`.',
      'Поставить `>`/`<` в `visible`: на самой границе (`offset === start`) настоящий `visible` возвращает `true`.',
    ],
  },
  hints: [
    'Сначала посчитай `start` и `end`; `distance` — длина куска, `margin` прибавляется с обеих сторон.',
    '`scrollCurve` = `Math.sin(scrollRange(…) * Math.PI)`.',
    'Три ветки `range`: левее куска — 0, правее — 1, иначе — доля.',
  ],
});

export const scrollState = exercise({
  id: 'r3f-scroll-set-state-in-frame',
  title: '🐞 Полоса прогресса перерисовывается 60 раз в секунду',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { ScrollControls, useScroll } from '@react-three/drei';

globalThis.__renders = 0; // не удаляй: тесты считают, сколько раз React перерисовал Hud

// Полоса bar тянется по оси x вслед за прокруткой: scale.x = offset (0…1).
// Баг: пока человек крутит страницу, Hud перерисовывается на каждом кадре — через React, ради одного числа.
// Нужно: полоса двигается так же, а Hud не перерисовывается из-за прокрутки (мутация объекта three, а не состояние React).
function Hud() {
  globalThis.__renders++;
  const scroll = useScroll();
  globalThis.__scroll = scroll; // не удаляй: тесты двигают прокрутку через этот объект
  const [p, setP] = useState(0);

  useFrame(() => {
    setP(scroll.offset);
  });

  return (
    <mesh name="bar" scale-x={p}>
      <planeGeometry args={[2, 0.1]} />
      <meshBasicMaterial color="orange" />
    </mesh>
  );
}

export default function Scene() {
  return (
    <ScrollControls pages={3}>
      <Hud />
    </ScrollControls>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { ScrollControls, useScroll } from '@react-three/drei';

globalThis.__renders = 0;

function Hud() {
  globalThis.__renders++;
  const scroll = useScroll();
  globalThis.__scroll = scroll;
  const ref = useRef();

  useFrame(() => {
    ref.current.scale.x = scroll.offset;
  });

  return (
    <mesh name="bar" ref={ref}>
      <planeGeometry args={[2, 0.1]} />
      <meshBasicMaterial color="orange" />
    </mesh>
  );
}

export default function Scene() {
  return (
    <ScrollControls pages={3}>
      <Hud />
    </ScrollControls>
  );
}
`,
  tests: `
// damping по умолчанию 0.25: offset догоняет цель около секунды, то есть меняется почти на каждом кадре.
it('полоса следует за прокруткой: scale.x ≈ offset', async () => {
  const r = await renderR3F(<Scene />);
  await r.advance(1 / 60);
  globalThis.__scroll.scroll.current = 1;
  await r.advance(1 / 60, 30);
  const x = r.get('bar').scale.x;
  expect(x).toBeGreaterThan(0.6);
  expect(Math.abs(x - globalThis.__scroll.offset)).toBeLessThan(0.05);
});

it('Hud не перерисовывается от прокрутки', async () => {
  const r = await renderR3F(<Scene />);
  await r.advance(1 / 60);
  const before = globalThis.__renders;
  globalThis.__scroll.scroll.current = 1;
  await r.advance(1 / 60, 30);
  expect(globalThis.__renders - before).toBeLessThanOrEqual(1);
});

it('в конце пути полоса на всю длину', async () => {
  const r = await renderR3F(<Scene />);
  await r.advance(1 / 60);
  globalThis.__scroll.scroll.current = 1;
  await r.advance(1 / 60, 240);
  expect(r.get('bar').scale.x).toBeCloseTo(1, 2);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что происходит сейчас', text: '`setP(scroll.offset)` в `useFrame` — это `setState`. Пока `offset` меняется, на **каждом кадре** React заново вызывает `Hud`, сравнивает дерево и только потом меняет `scale.x` у меша. Ради одного числа — вся работа React; на сложной сцене это те самые лишние перерисовки, которых избегают в R3F.' },
      { title: 'Что нужно вместо', text: 'У `useFrame` есть доступ к настоящему объекту three. Его можно менять напрямую: React про это не знает и перерисовывать ничего не будет. Для этого понадобится `ref` на меш.', code: `const ref = useRef();\n…\n<mesh name="bar" ref={ref}>` },
      { title: 'Запись в кадре', text: 'Убрать `useState`, в `useFrame` записать значение в поле объекта. `offset` читается тут же из `scroll` — ему не нужен React.', code: `useFrame(() => {\n  ref.current.scale.x = scroll.offset;\n});` },
    ],
    mistakes: [
      'Оставить `useState`, но «уменьшить частоту» через `if (Math.abs(p - scroll.offset) > 0.01)`: перерисовок станет меньше, но они остаются, а полоса дёргается ступеньками.',
      'Передавать `scale-x={scroll.offset}` в JSX: значение читается один раз за рендер и дальше не обновляется (рендера-то больше нет).',
      'Менять `ref.current.scale.x = …` в теле компонента, а не в `useFrame`: запись случится один раз при рендере.',
    ],
  },
  hints: [
    'Нужно убрать `useState` и `p` совсем.',
    'Добавь `ref` на `<mesh>` и в `useFrame` пиши в `ref.current.scale.x`.',
    '`useRef` надо импортировать из `react`.',
  ],
});

export const cameraPath = exercise({
  id: 'r3f-scroll-camera-path',
  title: 'Позиция камеры по прогрессу: ключевые точки и сглаживание',
  level: 'M',
  starter: `
// cameraAt(points, t, smooth = false) — где стоит камера при прогрессе прокрутки t (0…1).
// points — ключевые точки по возрастанию t: [{ t: 0, pos: [0, 1, 8] }, { t: 0.5, pos: [4, 2, 4] }, { t: 1, pos: [0, 3, 2] }].
//   • t левее первой точки → позиция первой; правее последней → позиция последней;
//   • иначе найди соседние a и b, между которыми лежит t, и посчитай долю пути внутри отрезка:
//       k = (t − a.t) / (b.t − a.t)                            // 0 в точке a, 1 в точке b
//   • smooth = true → вместо k возьми s = k·k·(3 − 2k)           // «smoothstep»: на концах отрезка скорость 0, камера не рвётся
//   • результат — по каждой из трёх координат: a.pos[i] + (b.pos[i] − a.pos[i]) · k (или s)
// Верни новый массив из трёх чисел.
function cameraAt(points, t, smooth = false) {
  return [0, 0, 0];
}
`,
  solution: `
function cameraAt(points, t, smooth = false) {
  if (t <= points[0].t) return [...points[0].pos];
  const last = points[points.length - 1];
  if (t >= last.t) return [...last.pos];
  let i = 0;
  while (points[i + 1].t < t) i++;
  const a = points[i];
  const b = points[i + 1];
  const k = (t - a.t) / (b.t - a.t);
  const s = smooth ? k * k * (3 - 2 * k) : k;
  return a.pos.map((v, j) => v + (b.pos[j] - v) * s);
}
`,
  tests: `
const P = [
  { t: 0, pos: [0, 1, 8] },
  { t: 0.5, pos: [4, 2, 4] },
  { t: 1, pos: [0, 3, 2] },
];

it('на ключевых точках — ровно их позиции', () => {
  expect(cameraAt(P, 0)).toEqual([0, 1, 8]);
  expect(cameraAt(P, 0.5)).toEqual([4, 2, 4]);
  expect(cameraAt(P, 1)).toEqual([0, 3, 2]);
});

it('за пределами — зажимается к крайним точкам', () => {
  expect(cameraAt(P, -0.3)).toEqual([0, 1, 8]);
  expect(cameraAt(P, 1.7)).toEqual([0, 3, 2]);
});

it('линейно внутри отрезка: t = 0.25 — середина первого, t = 0.75 — середина второго', () => {
  const a = cameraAt(P, 0.25);
  expect(a[0]).toBeCloseTo(2, 9); expect(a[1]).toBeCloseTo(1.5, 9); expect(a[2]).toBeCloseTo(6, 9);
  const b = cameraAt(P, 0.75);
  expect(b[0]).toBeCloseTo(2, 9); expect(b[1]).toBeCloseTo(2.5, 9); expect(b[2]).toBeCloseTo(3, 9);
});

it('неравные отрезки: доля считается внутри своего отрезка', () => {
  const Q = [{ t: 0, pos: [0, 0, 0] }, { t: 0.2, pos: [10, 0, 0] }, { t: 1, pos: [10, 8, 0] }];
  expect(cameraAt(Q, 0.1)[0]).toBeCloseTo(5, 9);
  expect(cameraAt(Q, 0.6)[1]).toBeCloseTo(4, 9);
});

it('smooth: k = 0.25 даёт 0.15625 пути, середина по-прежнему середина, концы те же', () => {
  const c = cameraAt(P, 0.125, true); // k = 0.25 на первом отрезке
  expect(c[0]).toBeCloseTo(4 * 0.15625, 9);
  expect(c[2]).toBeCloseTo(8 + (4 - 8) * 0.15625, 9);
  expect(cameraAt(P, 0.25, true)[0]).toBeCloseTo(2, 9);
  expect(cameraAt(P, 0.5, true)).toEqual([4, 2, 4]);
});

it('не меняет входные данные и возвращает новый массив', () => {
  const copy = JSON.stringify(P);
  const out = cameraAt(P, 0);
  out[0] = 99;
  expect(JSON.stringify(P)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зажать края', text: 'Прокрутка может дать `t < 0` или `t > 1` (резиновая прокрутка на телефоне, `infinite`). Поэтому до всего остального: `t` не больше первой точки → отдать первую позицию, не меньше последней → последнюю.' },
      { title: 'Найти отрезок', text: 'Ищем пару соседних точек `a` и `b`, между которыми лежит `t`. Доля пути внутри отрезка — `k = (t − a.t) / (b.t − a.t)`. Пример: `t = 0.75` между точками `0.5` и `1`: `k = 0.25 / 0.5 = 0.5`.', code: `let i = 0;\nwhile (points[i + 1].t < t) i++;\nconst k = (t - a.t) / (b.t - a.t);` },
      { title: 'Смешать и сгладить', text: 'Для каждой координаты: `a + (b − a)·k`. Сглаживание заменяет `k` на `k·k·(3 − 2k)`: при `k = 0.25` получается `0.0625 · 2.5 = 0.15625` — камера стартует медленнее и притормаживает у ключевой точки.', code: `const s = smooth ? k * k * (3 - 2 * k) : k;\nreturn a.pos.map((v, j) => v + (b.pos[j] - v) * s);` },
    ],
    mistakes: [
      'Считать долю от начала всей дорожки (`t`), а не внутри отрезка: на неравных отрезках камера «пролетит» ключевую точку.',
      'Вернуть `a.pos` как есть: потом `out[0] = …` испортит исходные ключевые точки (тест это ловит). Нужна копия.',
      'Не обработать `t`, равное последней точке: поиск «`points[i + 1]` не существует» упадёт.',
    ],
  },
  hints: [
    'Начни с двух `if` для краёв: `t <= первая.t` и `t >= последняя.t`.',
    'Цикл `while (points[i + 1].t < t) i++` найдёт нужный отрезок.',
    'Смешивание координат — `a.pos.map((v, j) => …)`.',
  ],
});

export const sectionProgress = exercise({
  id: 'r3f-scroll-section-progress',
  title: '🔧 Прогресс секций по scrollY и высоте окна',
  level: 'S',
  starter: `
// sectionProgress(sections, scrollY, vh) — то, что считает хук useSectionProgress под настоящей страницей.
//   sections — секции сверху вниз: [{ top, height }] (top — отступ от верха страницы в пикселях);
//   scrollY  — на сколько страница прокручена (window.scrollY);
//   vh       — высота окна СЕЙЧАС (window.innerHeight; на телефоне меняется, когда прячется адресная строка).
// Верни { progress, local, active }:
//   progress — общий прогресс 0…1: scrollY / (общая высота − vh), зажатый в [0, 1];
//              общая высота = last.top + last.height (если прокручивать нечего, то есть общая высота ≤ vh, — 0);
//   local[i] — прогресс секции i, зажатый в [0, 1]:
//       • секция выше окна (height > vh) — «закреплённая сцена»: 0, когда её верх дошёл до верха окна (scrollY = top),
//         1, когда её низ дошёл до низа окна (scrollY = top + height − vh):  (scrollY − top) / (height − vh);
//       • секция не выше окна (height <= vh) — «проходная»: 0, когда её верх только появился снизу (scrollY = top − vh),
//         1, когда её низ ушёл за верх окна (scrollY = top + height):  (scrollY − (top − vh)) / (vh + height);
//   active   — номер секции, в которую попадает центр окна (y = scrollY + vh / 2): top <= y < top + height;
//              выше первой секции — 0, ниже последней — последняя.
function sectionProgress(sections, scrollY, vh) {
  return { progress: 0, local: [], active: 0 };
}
`,
  solution: `
function sectionProgress(sections, scrollY, vh) {
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const last = sections[sections.length - 1];
  const total = last.top + last.height;
  const progress = total <= vh ? 0 : clamp01(scrollY / (total - vh));
  const local = sections.map((s) =>
    s.height > vh
      ? clamp01((scrollY - s.top) / (s.height - vh))
      : clamp01((scrollY - (s.top - vh)) / (vh + s.height)),
  );
  const y = scrollY + vh / 2;
  let active = 0;
  if (y >= last.top) active = sections.length - 1;
  else for (let i = 0; i < sections.length; i++) if (y >= sections[i].top && y < sections[i].top + sections[i].height) { active = i; break; }
  return { progress, local, active };
}
`,
  tests: `
// Страница: три секции подряд. Высота окна 800.
const S = [
  { top: 0, height: 800 },      // ровно в окно: проходная
  { top: 800, height: 2000 },   // закреплённая сцена
  { top: 2800, height: 800 },   // проходная
];

it('общий прогресс: 0 в начале, 1 на последней возможной прокрутке (3600 − 800 = 2800), 0.5 посередине', () => {
  expect(sectionProgress(S, 0, 800).progress).toBe(0);
  expect(sectionProgress(S, 1400, 800).progress).toBeCloseTo(0.5, 9);
  expect(sectionProgress(S, 2800, 800).progress).toBe(1);
  expect(sectionProgress(S, 5000, 800).progress).toBe(1);   // резиновая прокрутка
  expect(sectionProgress(S, -50, 800).progress).toBe(0);
});

it('закреплённая сцена (секция 1): 0 при scrollY = 800, 0.5 при 1400, 1 при 2000 (800 + 2000 − 800)', () => {
  expect(sectionProgress(S, 800, 800).local[1]).toBe(0);
  expect(sectionProgress(S, 1400, 800).local[1]).toBeCloseTo(0.5, 9);
  expect(sectionProgress(S, 2000, 800).local[1]).toBe(1);
  expect(sectionProgress(S, 100, 800).local[1]).toBe(0);
  expect(sectionProgress(S, 2500, 800).local[1]).toBe(1);
});

it('проходная секция (0): scrollY = −800 → 0, scrollY = 0 → 800 / 1600 = 0.5, scrollY = 800 → 1', () => {
  expect(sectionProgress(S, 0, 800).local[0]).toBeCloseTo(0.5, 9);
  expect(sectionProgress(S, 800, 800).local[0]).toBe(1);
  expect(sectionProgress(S, -800, 800).local[0]).toBe(0);
});

it('проходная секция (2): 0 пока не видна, 0.5 когда она в окне целиком, 1 когда ушла', () => {
  expect(sectionProgress(S, 1000, 800).local[2]).toBe(0);
  expect(sectionProgress(S, 2800, 800).local[2]).toBeCloseTo(0.5, 9);
  expect(sectionProgress(S, 3600, 800).local[2]).toBe(1);
});

it('active — секция под центром окна', () => {
  expect(sectionProgress(S, 0, 800).active).toBe(0);     // центр y = 400
  expect(sectionProgress(S, 500, 800).active).toBe(1);   // y = 900
  expect(sectionProgress(S, 2000, 800).active).toBe(1);  // y = 2400
  expect(sectionProgress(S, 2800, 800).active).toBe(2);  // y = 3200
  expect(sectionProgress(S, -300, 800).active).toBe(0);
  expect(sectionProgress(S, 9000, 800).active).toBe(2);
  expect(sectionProgress(S, 400, 800).active).toBe(1);   // центр y = 800 — ровно граница: принадлежит нижней секции
});

it('высота окна берётся из аргумента: адресная строка спряталась (667 → 744) — границы сдвигаются', () => {
  // секция 1 (закреплённая): конец при scrollY = top + height − vh
  expect(sectionProgress(S, 2133, 667).local[1]).toBe(1);   // 800 + 2000 − 667 = 2133
  expect(sectionProgress(S, 2133, 744).local[1]).toBe(1);
  expect(sectionProgress(S, 2000, 667).local[1]).toBeLessThan(1);
  expect(sectionProgress(S, 2000, 744).local[1]).toBeCloseTo(1200 / 1256, 9); // конец теперь при 800 + 2000 − 744 = 2056
  expect(sectionProgress(S, 3600 - 744, 744).progress).toBe(1);
});

it('страница короче окна: прокручивать нечего, progress = 0', () => {
  expect(sectionProgress([{ top: 0, height: 500 }], 0, 800).progress).toBe(0);
  expect(sectionProgress([{ top: 0, height: 500 }], 300, 800).progress).toBe(0);
  expect(sectionProgress([{ top: 0, height: 800 }], 0, 800).progress).toBe(0);   // ровно в окно: деление на ноль не должно дать NaN
});

it('не меняет sections', () => {
  const copy = JSON.stringify(S);
  sectionProgress(S, 1000, 800);
  expect(JSON.stringify(S)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Общий прогресс', text: 'Страница прокручивается не на всю свою высоту, а на «общая высота − окно»: когда низ страницы дошёл до низа окна, дальше крутить некуда. Для примера из теста: `3600 − 800 = 2800` пикселей. Значит `progress = scrollY / 2800`, зажатый в `[0, 1]`. Если страница ниже окна, делить не на что — 0.' },
      { title: 'Две формулы для секций', text: 'Секция выше окна — «сцена»: её можно прокручивать, пока она стоит: от верха на верху окна до низа на низу окна, длина пути `height − vh`. Секция не выше окна проходит мимо: от появления снизу (`scrollY = top − vh`) до ухода вверх (`scrollY = top + height`), длина пути `vh + height`. Обе формулы — `(scrollY − начало) / длина`, зажатая в `[0, 1]`.', code: `s.height > vh\n  ? (scrollY - s.top) / (s.height - vh)\n  : (scrollY - (s.top - vh)) / (vh + s.height)` },
      { title: 'Активная секция и высота окна', text: 'Активной считаем секцию под центром окна: `y = scrollY + vh / 2`. `vh` приходит аргументом, а не константой: на телефоне `window.innerHeight` меняется, когда прячется адресная строка, и границы секций сдвигаются. Хук `useSectionProgress` просто вызывает эту функцию в слушателе прокрутки и `resize`.' },
    ],
    mistakes: [
      'Делить на всю высоту страницы, а не на `общая высота − vh`: прогресс не дойдёт до 1.',
      'Зашить `800` или `window.innerHeight` внутрь функции вместо аргумента: тест с `vh = 667` и `744` падает, а на телефоне границы «плывут».',
      'Забыть зажим в `[0, 1]`: на iOS резиновая прокрутка даёт `scrollY < 0` и больше максимума.',
      'Применить формулу «сцены» к секции не выше окна: знаменатель `height − vh` равен нулю или отрицателен.',
    ],
  },
  hints: [
    'Заведи `clamp01 = (x) => Math.min(1, Math.max(0, x))` — понадобится три раза.',
    'Общая высота — `last.top + last.height`; для `progress` вычти `vh`.',
    'Для `local[i]` — тернарный оператор по `s.height > vh`.',
    'Для `active` посчитай `y = scrollY + vh / 2` и найди секцию, в которую он попадает; края — отдельно.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const pagesQuiz = quiz({
  id: 'r3f-scroll-pages-quiz',
  level: 'M',
  question: 'ScrollControls pages={4}, viewport.height = 6 (мировых единиц). На сколько поднимется содержимое обычного <Scroll> (3D, не html), когда offset дойдёт до 1?',
  options: [
    { text: '18 единиц', correct: true, explain: 'ScrollCanvas двигает группу на `viewport.height · (pages − 1) · offset` = 6 · 3 · 1 = 18. Страниц четыре, но первая уже на экране: прокрутить надо три.' },
    { text: '24 единицы', explain: 'Это `6 · 4`: было бы так, если бы первая страница тоже уезжала. Но при offset 0 первая страница как раз в кадре.' },
    { text: '6 единиц', explain: 'Это высота одного экрана; всего экранов прокрутки три, а не один.' },
    { text: '4 единицы', explain: 'Это число страниц, а не расстояние в мире: расстояние зависит от высоты вьюпорта.' },
  ],
});

export const invalidateQuiz = quiz({
  id: 'r3f-scroll-demand-quiz',
  level: 'M',
  question: 'Холст с frameloop="demand" и ScrollControls damping={0.25}. Человек отпустил колесо мыши, но сцена ещё секунду «доезжает» до цели. Что её рисует?',
  options: [
    { text: 'ScrollControls вызывает invalidate(), пока delta (сдвиг offset за кадр) больше eps', correct: true, explain: 'В useFrame ScrollControls offset сглаживается (damp) к цели и, если сдвиг заметен, просит новый кадр. Как только догнал — перестаёт, и холст засыпает.' },
    { text: 'Браузерная полоса прокрутки продолжает слать события scroll', explain: 'События прекращаются, когда прокрутка DOM остановилась. «Доезжает» уже не DOM, а сглаженный offset внутри R3F.' },
    { text: 'frameloop="demand" всё равно рисует каждый кадр, пока страница видна', explain: 'Нет: `demand` рисует только после invalidate(). Именно поэтому нужно, чтобы кто-то его вызывал.' },
    { text: 'requestAnimationFrame в ScrollHtml', explain: 'ScrollHtml лишь двигает HTML через transform в useFrame; кадры он не запрашивает.' },
  ],
});

export const viewQuiz = quiz({
  id: 'r3f-scroll-view-quiz',
  level: 'M',
  question: 'На странице каталога 12 карточек, в каждой своя маленькая 3D-модель. Как их показать?',
  options: [
    { text: 'Один Canvas с View.Port и по одному View в каждой карточке', correct: true, explain: 'View — обычный div, в его прямоугольник холст рисует свою сцену с вырезом (scissor). Один WebGL-контекст, одна загрузка моделей и текстур, общая видеопамять.' },
    { text: 'Двенадцать Canvas — по одному в карточке', explain: 'Каждый Canvas — свой WebGL-контекст; браузеры держат их ограниченное число (на телефонах меньше), и лишние старые контексты теряются — картинка пропадает.' },
    { text: 'ScrollControls с pages={12}', explain: 'ScrollControls превращает холст в одну прокручиваемую сцену, а не в сетку независимых окон на обычной странице.' },
    { text: 'Одна сцена и камера, которую двигают от карточки к карточке по scrollY', explain: 'Так не получится показать сразу несколько карточек в разных местах страницы: кадр у камеры один.' },
  ],
});

export const dvhQuiz = quiz({
  id: 'r3f-scroll-dvh-quiz',
  level: 'M',
  question: 'Липкий холст на телефоне: Canvas в родителе с height: 100vh. Пока адресная строка браузера показана, снизу сцены обрезан кусок. Почему и что делать?',
  options: [
    { text: '`vh` на телефоне равен большому окну (адресная строка спрятана), а показана она — окно меньше; брать `100dvh` (или `100svh`)', correct: true, explain: 'По MDN `vh` эквивалентно `lvh` — большому окну. Пока панели браузера на месте, видимая высота меньше. `dvh` пересчитывается при показе и сворачивании панелей, `svh` всегда «малое» окно.' },
    { text: 'Нужно поставить `frameloop="always"`', explain: 'Частота кадров не влияет на размер родителя; холст просто заполняет контейнер.' },
    { text: 'ResizeObserver не успевает отработать — надо вызвать gl.setSize вручную', explain: 'Холст R3F и так следит за родителем. Проблема в самом размере родителя (100vh), а не в слежении.' },
    { text: 'Увеличить dpr', explain: 'dpr — плотность пикселей: влияет на резкость, не на размеры.' },
  ],
});
