import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const costLive = playground({
  id: 'r3f-pf-cost-live',
  env: 'react',
  title: 'Тысяча кубов: setState, ref и instancedMesh — замер в вашем браузере',
  code: `
import { Profiler, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const N = 1000;
const COLS = 40;
// Общие геометрия и материал на всю тысячу (раздел «Общие ресурсы»).
const box = new THREE.BoxGeometry(0.6, 0.6, 0.6);
const mat = new THREE.MeshNormalMaterial();
const baseX = (i) => (i % COLS) - COLS / 2 + 0.5;
const baseY = (i) => Math.floor(i / COLS) - N / COLS / 2 + 0.5;
const wave = (t, i) => Math.sin(t * 2 + i * 0.3) * 0.3;

// 1) Каждый куб — свой useState, каждый кадр setY: рендер тысячи компонентов.
function CubeState({ i }) {
  const [y, setY] = useState(0);
  useFrame((s) => setY(wave(s.clock.elapsedTime, i)));
  return <mesh position={[baseX(i), baseY(i) + y, 0]} geometry={box} material={mat} />;
}

// 2) Каждый куб — свой useFrame и мутация через ref: React не работает.
function CubeRef({ i }) {
  const ref = useRef(null);
  useFrame((s) => {
    ref.current.position.y = baseY(i) + wave(s.clock.elapsedTime, i);
  });
  return <mesh ref={ref} position={[baseX(i), baseY(i), 0]} geometry={box} material={mat} />;
}

// 3) Один InstancedMesh: один useFrame, одна отрисовка.
function Instanced() {
  const ref = useRef(null);
  const m = useMemo(() => new THREE.Matrix4(), []);
  useFrame((s) => {
    const t = s.clock.elapsedTime;
    for (let i = 0; i < N; i++) ref.current.setMatrixAt(i, m.makeTranslation(baseX(i), baseY(i) + wave(t, i), 0));
    ref.current.instanceMatrix.needsUpdate = true;
  });
  // Экземпляры двигаются каждый кадр, а сфера отсечения считается один раз — отсечение выключено.
  return <instancedMesh ref={ref} args={[box, mat, N]} frustumCulled={false} />;
}

// Табло: обновляет текст через ref — сам замер не должен вызывать рендеров.
function Meter({ out, react }) {
  const acc = useRef({ frames: 0, time: 0 });
  useFrame((s, delta) => {
    const a = acc.current;
    a.frames++;
    a.time += delta;
    if (a.time < 0.5) return;
    const r = react.current;
    const perCommit = r.n ? (r.sum / r.n).toFixed(2) + ' мс на коммит' : 'не вызывался';
    out.current.textContent =
      Math.round(a.frames / a.time) + ' кадров/с · draw calls: ' + s.gl.info.render.calls +
      ' · React: ' + perCommit + ' (' + r.n + ' коммитов за 0,5 с)';
    a.frames = 0;
    a.time = 0;
    react.current = { sum: 0, n: 0 };
  });
  return null;
}

const MODES = { state: 'setState в каждом', ref: 'ref в каждом', instanced: 'instancedMesh' };

export default function App() {
  const [mode, setMode] = useState('state');
  const out = useRef(null);
  const react = useRef({ sum: 0, n: 0 });
  const Cube = mode === 'state' ? CubeState : CubeRef;
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        {Object.entries(MODES).map(([id, label]) => (
          <button key={id} onClick={() => setMode(id)} style={{ fontWeight: id === mode ? 700 : 400 }}>
            {label}
          </button>
        ))}
      </div>
      <div ref={out} style={{ font: '13px monospace', minHeight: 36, marginBottom: 8 }}>замер…</div>
      <div style={{ height: 300, background: '#111' }}>
        <Canvas camera={{ position: [0, 0, 30] }}>
          <Meter out={out} react={react} />
          {/* Profiler меряет, сколько React работал над поддеревом в каждом коммите (в сборке для разработки). */}
          <Profiler id="cubes" onRender={(id, phase, ms) => { react.current.sum += ms; react.current.n++; }}>
            {mode === 'instanced' ? <Instanced /> : Array.from({ length: N }, (_, i) => <Cube key={i} i={i} />)}
          </Profiler>
        </Canvas>
      </div>
    </div>
  );
}
`,
});

export const instancesLive = playground({
  id: 'r3f-pf-instances-live',
  env: 'react',
  title: '10 000 кубов одним мешем: наведение по instanceId',
  code: `
import { useLayoutEffect, useMemo, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

const SIDE = 100;
const COUNT = SIDE * SIDE;
const BASE = new THREE.Color('#3a6ea5');
const HOT = new THREE.Color('hotpink');

function Field() {
  const ref = useRef(null);
  const last = useRef(-1);

  // Матрицы и цвета — один раз, до первого кадра.
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    for (let i = 0; i < COUNT; i++) {
      const x = (i % SIDE) - SIDE / 2;
      const z = Math.floor(i / SIDE) - SIDE / 2;
      const h = 0.2 + Math.random() * 1.5;
      m.makeScale(0.8, h, 0.8).setPosition(x, h / 2, z);
      ref.current.setMatrixAt(i, m);
      ref.current.setColorAt(i, BASE);
    }
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere(); // границы всего набора — для отсечения и лучей
  }, []);

  const paint = (i) => {
    if (last.current === i) return;
    if (last.current >= 0) ref.current.setColorAt(last.current, BASE);
    if (i >= 0) ref.current.setColorAt(i, HOT);
    ref.current.instanceColor.needsUpdate = true;
    last.current = i;
  };

  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, COUNT]}
      onPointerMove={(e) => { e.stopPropagation(); paint(e.instanceId); }}
      onPointerOut={() => paint(-1)}
    >
      <boxGeometry />
      <meshStandardMaterial />
    </instancedMesh>
  );
}

export default function App() {
  return (
    <div style={{ height: 340, background: '#111' }}>
      <Canvas camera={{ position: [40, 35, 40], fov: 50 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[20, 40, 10]} intensity={2} />
        <Field />
        <OrbitControls />
      </Canvas>
    </div>
  );
}
`,
});

export const adaptiveLive = playground({
  id: 'r3f-pf-adaptive-live',
  env: 'react',
  title: 'Сцена подстраивается: regress, AdaptiveDpr, AdaptiveEvents, PerformanceMonitor',
  code: `
import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { AdaptiveDpr, AdaptiveEvents, OrbitControls, PerformanceMonitor } from '@react-three/drei';

// Искусственная нагрузка: каждый кадр занимает процессор на load мс.
function Burner({ load }) {
  useFrame(() => {
    const end = performance.now() + load;
    while (performance.now() < end) {}
  });
  return null;
}

// Табло через ref: каждый кадр — без рендеров React.
function Readout({ out, factor }) {
  useFrame((s) => {
    out.current.textContent =
      'dpr ' + s.viewport.dpr.toFixed(2) + ' · performance.current ' + s.performance.current +
      ' · события ' + (s.events.enabled ? 'вкл' : 'выкл') + ' · factor монитора ' + factor.current.toFixed(1);
  });
  return null;
}

function Knot() {
  const [hot, setHot] = useState(false);
  return (
    <mesh onPointerOver={() => setHot(true)} onPointerOut={() => setHot(false)}>
      <torusKnotGeometry args={[1, 0.35, 200, 32]} />
      <meshStandardMaterial color={hot ? 'hotpink' : 'orange'} />
    </mesh>
  );
}

export default function App() {
  const [load, setLoad] = useState(0);
  const [dpr, setDpr] = useState(1.5);
  const out = useRef(null);
  const factor = useRef(0.5);
  return (
    <div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        {[0, 12, 30].map((ms) => (
          <button key={ms} onClick={() => setLoad(ms)} style={{ fontWeight: ms === load ? 700 : 400 }}>
            нагрузка {ms} мс
          </button>
        ))}
      </div>
      <div ref={out} style={{ font: '13px monospace', marginBottom: 8 }}>…</div>
      <div style={{ height: 300, background: '#111' }}>
        <Canvas dpr={dpr} performance={{ min: 0.5, debounce: 300 }}>
          {/* Монитор меряет кадры/с и двигает factor; по нему выбираем dpr холста. */}
          <PerformanceMonitor
            onChange={({ factor: f }) => { factor.current = f; setDpr(Math.round((0.5 + 1.5 * f) * 10) / 10); }}
          />
          {/* Пока крутят камеру — regress(): performance.current = min на 300 мс. */}
          <OrbitControls regress />
          <AdaptiveDpr pixelated />
          <AdaptiveEvents />
          <Burner load={load} />
          <Readout out={out} factor={factor} />
          <ambientLight intensity={0.6} />
          <directionalLight position={[3, 5, 2]} intensity={2} />
          <Knot />
        </Canvas>
      </div>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const fleetBug = exercise({
  id: 'r3f-pf-fleet-bug',
  title: 'Флот, который перерисовывается каждый кадр',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { useState } from 'react';
import { useFrame } from '@react-three/fiber';

let renders = 0; // не удаляй: тест считает рендеры Fleet и Ship

// Флот: n кораблей в ряд, корабль i — группа с именем \`ship-\${i}\` в x = i.
// Каждый кадр корабль качается: y = Math.sin(t + i * 0.5), t — state.clock.elapsedTime.
// Работает, но каждый кадр — рендер Fleet и всех n кораблей.
// Исправь: ноль рендеров в кадре и ровно ОДИН подписчик useFrame на весь флот.
function Ship({ i, y }) {
  renders++;
  return (
    <group name={\`ship-\${i}\`} position={[i, y, 0]}>
      <mesh>
        <coneGeometry args={[0.3, 0.8, 8]} />
        <meshBasicMaterial color="skyblue" />
      </mesh>
    </group>
  );
}

export default function Fleet({ n = 50 }) {
  renders++;
  const [t, setT] = useState(0);
  useFrame((state) => setT(state.clock.elapsedTime));
  return (
    <group name="fleet">
      {Array.from({ length: n }, (_, i) => (
        <Ship key={i} i={i} y={Math.sin(t + i * 0.5)} />
      ))}
    </group>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

let renders = 0; // не удаляй: тест считает рендеры Fleet и Ship

function Ship({ i, shipRef }) {
  renders++;
  return (
    <group ref={shipRef} name={\`ship-\${i}\`} position={[i, Math.sin(i * 0.5), 0]}>
      <mesh>
        <coneGeometry args={[0.3, 0.8, 8]} />
        <meshBasicMaterial color="skyblue" />
      </mesh>
    </group>
  );
}

export default function Fleet({ n = 50 }) {
  renders++;
  const ships = useRef([]);
  // Один подписчик на весь флот: обходит массив рефов и пишет в объекты three.
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    for (let i = 0; i < n; i++) {
      const g = ships.current[i];
      if (g) g.position.y = Math.sin(t + i * 0.5);
    }
  });
  return (
    <group name="fleet">
      {Array.from({ length: n }, (_, i) => (
        <Ship key={i} i={i} shipRef={(g) => { ships.current[i] = g; }} />
      ))}
    </group>
  );
}
`,
  tests: `
it('корабли качаются по формуле', async () => {
  const r = await renderR3F(<Fleet n={10} />);
  await r.advance(0.5, 2);
  expect(r.get('ship-3').position.y).toBeCloseTo(Math.sin(1 + 1.5), 5);
  expect(r.get('ship-9').position.y).toBeCloseTo(Math.sin(1 + 4.5), 5);
  expect(r.get('ship-4').position.x).toBe(4);
});

it('кадры не вызывают рендеров', async () => {
  const r = await renderR3F(<Fleet n={20} />);
  renders = 0;
  await r.advance(1 / 60, 30);
  expect(renders).toBe(0);
});

it('один подписчик useFrame на весь флот', async () => {
  const r = await renderR3F(<Fleet n={20} />);
  expect(r.getState().internal.subscribers.length).toBe(1);
});

it('новые корабли после смены n тоже качаются', async () => {
  const r = await renderR3F(<Fleet n={5} />);
  await r.advance(0.25);
  await r.rerender(<Fleet n={12} />);
  await r.advance(0.25);
  expect(r.get('ship-11').position.y).toBeCloseTo(Math.sin(0.5 + 5.5), 5);
  expect(r.get('ship-2').position.y).toBeCloseTo(Math.sin(0.5 + 1), 5);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сколько стоит кадр сейчас',
        text: '`setT` в `useFrame` — рендер `Fleet`, затем всех `n` кораблей (у них новый пропс `y`), затем коммит: `commitUpdate` на каждую группу, `diffProps`, `applyProps` для `position`. При `n = 1000` это несколько миллисекунд **только JS** каждый кадр (замер в уроке).',
      },
      {
        title: 'Куда деть время',
        text: 'Время уже есть в кадре: `state.clock.elapsedTime`. Хранить его в состоянии незачем — его читает тот, кто двигает.',
      },
      {
        title: 'Один подписчик и массив рефов',
        text: 'Ref-колбэк кладёт группу в массив по номеру. Один `useFrame` в `Fleet` обходит массив и пишет `position.y`. Подписчик один на весь флот: тысяча `useFrame` — это тысяча вызовов функций и замыканий в каждом кадре.',
        code: `useFrame((state) => {
  const t = state.clock.elapsedTime;
  for (let i = 0; i < n; i++) {
    const g = ships.current[i];
    if (g) g.position.y = Math.sin(t + i * 0.5);
  }
});`,
      },
      {
        title: 'Начальное значение и n в замыкании',
        text: 'Начальное `y` задаёт JSX (`Math.sin(i * 0.5)` — это `t = 0`); при ререндере массив тот же по значениям, и R3F его не трогает. `n` колбэк видит актуальный: R3F на каждом рендере подменяет функцию подписчика (ref внутри `useFrame`), переподписки нет.',
      },
    ],
    mistakes: [
      'Оставить `useFrame` в каждом `Ship` — рендеров ноль, но подписчиков `n`: тест требует один.',
      'Писать `position={[i, y, 0]}` с `y` из рефа — при любом ререндере `fromArray` затрёт мутацию (41/01, «Кто победит»).',
      'Забыть `if (g)`: после уменьшения `n` ref-колбэк кладёт `null` в массив — обращение к `null.position` уронит кадр.',
    ],
  },
  hints: [
    'Время — `state.clock.elapsedTime` прямо в кадре, `useState` не нужен.',
    'Ref-колбэк `ref={(g) => { ships.current[i] = g; }}` и один `useFrame` в `Fleet`.',
  ],
});

export const instancedGrid = exercise({
  id: 'r3f-pf-instanced-grid',
  title: 'Сетка из InstancedMesh',
  level: 'M',
  env: 'react',
  starter: `
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

// Сетка cols × rows кубов одним InstancedMesh (name="grid").
// Экземпляр i = row * cols + col стоит в точке (x, 0, z), сетка по центру:
//   x = (col - (cols - 1) / 2) * gap,   z = (row - (rows - 1) / 2) * gap.
// Требования:
// - count = cols * rows, матрицы заданы до первого кадра;
// - видеокарта узнаёт об изменении матриц (needsUpdate);
// - границы набора пересчитаны (computeBoundingSphere) — иначе отсечение и лучи по старым;
// - смена cols, rows или gap перестраивает сетку.
export default function Grid({ cols = 4, rows = 3, gap = 1.5 }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    // твой код
  }, []);
  return (
    <instancedMesh name="grid" ref={ref} args={[undefined, undefined, cols * rows]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshNormalMaterial />
    </instancedMesh>
  );
}
`,
  solution: `
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

export default function Grid({ cols = 4, rows = 3, gap = 1.5 }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    const m = new THREE.Matrix4();
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = (col - (cols - 1) / 2) * gap;
        const z = (row - (rows - 1) / 2) * gap;
        mesh.setMatrixAt(row * cols + col, m.makeTranslation(x, 0, z));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [cols, rows, gap]);
  return (
    <instancedMesh name="grid" ref={ref} args={[undefined, undefined, cols * rows]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshNormalMaterial />
    </instancedMesh>
  );
}
`,
  tests: `
const at = (mesh, i) => {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(i, m);
  const p = new THREE.Vector3().setFromMatrixPosition(m);
  return [p.x, p.y, p.z].map((v) => Math.round(v * 1000) / 1000);
};

it('экземпляры стоят сеткой по центру', async () => {
  const r = await renderR3F(<Grid />);
  const g = r.get('grid');
  expect(g.count).toBe(12);
  expect(at(g, 0)).toEqual([-2.25, 0, -1.5]);
  expect(at(g, 5)).toEqual([-0.75, 0, 0]);
  expect(at(g, 11)).toEqual([2.25, 0, 1.5]);
});

it('видеокарта узнаёт об изменении: needsUpdate', async () => {
  const r = await renderR3F(<Grid />);
  expect(r.get('grid').instanceMatrix.version).toBeGreaterThan(0);
});

it('границы набора посчитаны по экземплярам', async () => {
  const r = await renderR3F(<Grid />);
  const s = r.get('grid').boundingSphere;
  expect(s).not.toBeNull();
  expect(s.containsPoint(new THREE.Vector3(2.25, 0, 1.5))).toBe(true);
});

it('смена cols и rows пересоздаёт меш — сетка заполнена заново', async () => {
  const r = await renderR3F(<Grid />);
  await r.rerender(<Grid cols={2} rows={2} gap={2} />);
  const g = r.get('grid');
  expect(g.count).toBe(4);
  expect(at(g, 3)).toEqual([1, 0, 1]);
});

it('смена только gap (тот же меш) — матрицы и границы обновлены', async () => {
  const r = await renderR3F(<Grid />);
  await r.rerender(<Grid gap={3} />);
  const g = r.get('grid');
  expect(at(g, 11)).toEqual([4.5, 0, 3]);
  expect(g.boundingSphere.containsPoint(new THREE.Vector3(4.5, 0, 3))).toBe(true);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что такое args у instancedMesh',
        text: '`args={[geometry, material, count]}` — аргументы конструктора `new THREE.InstancedMesh(...)`. `undefined` вместо геометрии и материала: их подставят дочерние `<boxGeometry>` и `<meshNormalMaterial>` через `attach`. `count` задаёт размер буфера матриц — поменять его можно только пересозданием (R3F сделает это сам при смене `args`).',
      },
      {
        title: 'Почему useLayoutEffect',
        text: 'Он выполняется после коммита, но до того, как браузер нарисует кадр: в `ref.current` уже объект three, а первый кадр увидит готовые матрицы. В `useEffect` первый кадр мог бы показать все кубы в начале координат.',
      },
      {
        title: 'Заполнить и сообщить',
        text: '`setMatrixAt` пишет 16 чисел в общий массив `instanceMatrix.array`. Видеокарта об этом не знает, пока не поднят флаг `needsUpdate` — тогда three отправит буфер целиком при следующей отрисовке.',
        code: `mesh.setMatrixAt(row * cols + col, m.makeTranslation(x, 0, z));
// …после цикла:
mesh.instanceMatrix.needsUpdate = true;
mesh.computeBoundingSphere();`,
      },
      {
        title: 'Границы и зависимости',
        text: '`InstancedMesh` считает сферу отсечения только когда её нет (`boundingSphere === null`). Если `gap` вырос, а сфера старая, крайние кубы пропадут при повороте камеры и не будут ловить события. Зависимости `[cols, rows, gap]`: при смене `cols`/`rows` R3F пересоздаёт меш (новый `count` в `args`) — новый объект пустой, его надо заполнить заново.',
      },
    ],
    mistakes: [
      'Пустой массив зависимостей: после смены `cols` новый меш остаётся с единичными матрицами — все кубы в одной точке.',
      'Забыть `needsUpdate`: в тесте `version` останется 0, в браузере кубы не сдвинутся.',
      'Не пересчитать границы: на экране «мигают» крайние экземпляры, лучи их не находят.',
    ],
  },
  hints: [
    'Двойной цикл по `row` и `col`, индекс `row * cols + col`, `m.makeTranslation(x, 0, z)`.',
    'После цикла — `instanceMatrix.needsUpdate = true` и `computeBoundingSphere()`; зависимости — все три пропса.',
  ],
});

export const hoverInstance = exercise({
  id: 'r3f-pf-hover-instance',
  title: 'Наведение на экземпляр',
  level: 'M',
  env: 'react',
  starter: `
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

const WHITE = new THREE.Color('white');
const HOT = new THREE.Color('hotpink');

// Три куба одним InstancedMesh (name="row") в x = -2, 0, 2.
// Наведение (onPointerMove): экземпляр под курсором — HOT, остальные — WHITE.
// Уход курсора (onPointerOut) — все WHITE.
// После смены цветов видеокарта должна узнать об изменении (needsUpdate у instanceColor).
export default function Row() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    [-2, 0, 2].forEach((x, i) => {
      ref.current.setMatrixAt(i, m.makeTranslation(x, 0, 0));
      ref.current.setColorAt(i, WHITE);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
  }, []);

  return (
    <instancedMesh
      name="row"
      ref={ref}
      args={[undefined, undefined, 3]}
      onPointerMove={(e) => {
        // твой код
      }}
    >
      <boxGeometry />
      <meshBasicMaterial />
    </instancedMesh>
  );
}
`,
  solution: `
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

const WHITE = new THREE.Color('white');
const HOT = new THREE.Color('hotpink');

export default function Row() {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    [-2, 0, 2].forEach((x, i) => {
      ref.current.setMatrixAt(i, m.makeTranslation(x, 0, 0));
      ref.current.setColorAt(i, WHITE);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.instanceColor.needsUpdate = true;
  }, []);

  const paint = (hot) => {
    for (let i = 0; i < 3; i++) ref.current.setColorAt(i, i === hot ? HOT : WHITE);
    ref.current.instanceColor.needsUpdate = true;
  };

  return (
    <instancedMesh
      name="row"
      ref={ref}
      args={[undefined, undefined, 3]}
      onPointerMove={(e) => {
        e.stopPropagation();
        paint(e.instanceId);
      }}
      onPointerOut={() => paint(-1)}
    >
      <boxGeometry />
      <meshBasicMaterial />
    </instancedMesh>
  );
}
`,
  tests: `
const colors = (mesh) => [0, 1, 2].map((i) => {
  const c = new THREE.Color();
  mesh.getColorAt(i, c);
  return c.getHexString();
});

// Холст 300×150, камера в z = 5: x = 2 → пиксель ≈ 189, x = -2 → ≈ 111, x = 0 → 150.
it('наведение красит экземпляр под курсором', async () => {
  const r = await renderR3F(<Row />);
  await r.advance();
  await r.pointer('pointermove', 189, 75);
  expect(colors(r.get('row'))).toEqual(['ffffff', 'ffffff', 'ff69b4']);
});

it('переход на другой экземпляр того же меша', async () => {
  const r = await renderR3F(<Row />);
  await r.advance();
  await r.pointer('pointermove', 189, 75);
  await r.pointer('pointermove', 111, 75);
  expect(colors(r.get('row'))).toEqual(['ff69b4', 'ffffff', 'ffffff']);
});

it('уход курсора — все белые', async () => {
  const r = await renderR3F(<Row />);
  await r.advance();
  await r.pointer('pointermove', 150, 75);
  expect(colors(r.get('row'))).toEqual(['ffffff', 'ff69b4', 'ffffff']);
  await r.pointer('pointermove', 130, 75); // между кубами
  expect(colors(r.get('row'))).toEqual(['ffffff', 'ffffff', 'ffffff']);
});

it('видеокарта узнаёт о смене цвета', async () => {
  const r = await renderR3F(<Row />);
  await r.advance();
  const v = r.get('row').instanceColor.version;
  await r.pointer('pointermove', 150, 75);
  expect(r.get('row').instanceColor.version).toBeGreaterThan(v);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Один объект — много попаданий',
        text: 'Для луча `InstancedMesh` — один объект three, но `raycast` проверяет каждый экземпляр по его матрице и кладёт в пересечение номер: `intersection.instanceId`. R3F передаёт его в событие как `e.instanceId` (41/03, таблица полей события).',
      },
      {
        title: 'Покрасить',
        text: '`setColorAt(i, color)` пишет три числа в атрибут `instanceColor`; как и с матрицами, нужен `needsUpdate`. Цвет экземпляра умножается на цвет материала — поэтому материал белый.',
        code: `const paint = (hot) => {
  for (let i = 0; i < 3; i++) ref.current.setColorAt(i, i === hot ? HOT : WHITE);
  ref.current.instanceColor.needsUpdate = true;
};`,
      },
      {
        title: 'Переход между экземплярами',
        text: 'R3F запоминает наведённое по ключу «объект + `instanceId`». Курсор перешёл с куба 2 на куб 0 того же меша — для R3F это **другая** цель: сначала `onPointerOut` (старая), потом `onPointerOver` и `onPointerMove` (новая). Поэтому `paint(-1)` в `onPointerOut` не мешает: следующий `onPointerMove` тут же красит новый.',
      },
      {
        title: 'Уход курсора',
        text: 'Луч между кубами ничего не задел — R3F вызывает `onPointerOut` у того, что было наведено. Все белые.',
      },
    ],
    mistakes: [
      'Красить по `e.object` — это весь `InstancedMesh`, номер экземпляра только в `e.instanceId`.',
      'Хранить «какой наведён» в `useState`: на 10 000 кубах каждое движение мыши — рендер компонента; цвета в атрибуте уже и есть состояние.',
      'Забыть `instanceColor.needsUpdate` — в памяти цвет поменялся, на экране нет.',
    ],
  },
  hints: [
    'Номер экземпляра — `e.instanceId`.',
    'Функция `paint(hot)`: цикл по трём экземплярам, `setColorAt`, затем `instanceColor.needsUpdate = true`; `onPointerOut={() => paint(-1)}`.',
  ],
});

export const sharedResources = exercise({
  id: 'r3f-pf-shared-resources',
  title: 'Тысяча одинаковых геометрий',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

// Склад: count ящиков в ряд (name=\`crate-\${i}\`, x = i * 1.2).
// Чётные — цвет 'peru', нечётные — 'sienna'.
// Сейчас каждый ящик создаёт свою геометрию и свой материал: 1000 ящиков — 1000 геометрий
// и 1000 материалов (и 1000 буферов в видеопамяти). Исправь:
// - одна геометрия на все ящики и по одному материалу на цвет;
// - убрали часть ящиков — общие ресурсы НЕ освобождаются (нужны остальным);
// - склад размонтирован — геометрия и оба материала освобождены (dispose).
function Crate({ i }) {
  return (
    <mesh name={\`crate-\${i}\`} position={[i * 1.2, 0, 0]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={i % 2 ? 'sienna' : 'peru'} />
    </mesh>
  );
}

export default function Warehouse({ count = 10 }) {
  return (
    <group>
      {Array.from({ length: count }, (_, i) => <Crate key={i} i={i} />)}
    </group>
  );
}
`,
  solution: `
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';

function Crate({ i, geometry, material }) {
  return <mesh name={\`crate-\${i}\`} position={[i * 1.2, 0, 0]} geometry={geometry} material={material} />;
}

export default function Warehouse({ count = 10 }) {
  // Создаются один раз на склад.
  const geometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const materials = useMemo(
    () => [new THREE.MeshStandardMaterial({ color: 'peru' }), new THREE.MeshStandardMaterial({ color: 'sienna' })],
    [],
  );
  // Ресурсы, переданные пропсом, R3F не освобождает: владелец — этот компонент.
  useEffect(() => () => {
    geometry.dispose();
    materials.forEach((m) => m.dispose());
  }, [geometry, materials]);
  return (
    <group>
      {Array.from({ length: count }, (_, i) => (
        <Crate key={i} i={i} geometry={geometry} material={materials[i % 2]} />
      ))}
    </group>
  );
}
`,
  tests: `
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

function resources(scene) {
  const g = new Set();
  const m = new Set();
  scene.traverse((o) => { if (o.isMesh) { g.add(o.geometry); m.add(o.material); } });
  return { g, m };
}

it('одна геометрия и по материалу на цвет', async () => {
  const r = await renderR3F(<Warehouse count={10} />);
  const { g, m } = resources(r.scene);
  expect(g.size).toBe(1);
  expect(m.size).toBe(2);
  expect(r.get('crate-3').material.color.getHexString()).toBe(new THREE.Color('sienna').getHexString());
  expect(r.get('crate-4').material.color.getHexString()).toBe(new THREE.Color('peru').getHexString());
  expect(r.get('crate-9').position.x).toBeCloseTo(10.8, 5);
});

it('убрали часть ящиков — общие ресурсы живы', async () => {
  const r = await renderR3F(<Warehouse count={10} />);
  const geo = r.get('crate-0').geometry;
  let disposed = 0;
  geo.addEventListener('dispose', () => disposed++);
  await r.rerender(<Warehouse count={3} />);
  await act(async () => { await wait(100); });
  expect(disposed).toBe(0);
  expect(r.get('crate-2').geometry).toBe(geo);
});

it('склад размонтирован — ресурсы освобождены', async () => {
  const r = await renderR3F(<Warehouse count={4} />);
  const { g, m } = resources(r.scene);
  let disposed = 0;
  [...g, ...m].forEach((x) => x.addEventListener('dispose', () => disposed++));
  await r.unmount();
  await act(async () => { await wait(100); });
  expect(disposed).toBe(3);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Откуда тысяча копий',
        text: 'Каждый элемент `<boxGeometry>` в JSX — это `new THREE.BoxGeometry()` при монтировании. Тысяча ящиков — тысяча одинаковых геометрий: тысяча буферов вершин в видеопамяти (`gl.info.memory.geometries`) и тысяча загрузок при первом показе. С материалами хуже: каждый — отдельный набор uniform-переменных, и смена материала между мешами — лишняя работа драйвера.',
      },
      {
        title: 'Создать один раз',
        text: 'Геометрию и материалы создаёт родитель в `useMemo` и раздаёт пропсами `geometry` и `material`. Вне компонента (константой модуля) тоже можно, но тогда их никто не освободит.',
        code: `const geometry = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
const materials = useMemo(() => [
  new THREE.MeshStandardMaterial({ color: 'peru' }),
  new THREE.MeshStandardMaterial({ color: 'sienna' }),
], []);`,
      },
      {
        title: 'Кто освобождает',
        text: 'R3F освобождает (`dispose`) то, что сам создал из JSX-элементов, — при удалении элемента. Объект, переданный **пропсом**, для R3F чужой: удаление ящика его не трогает (проверено запуском). Значит, освободить должен владелец — `Warehouse` в очистке эффекта.',
        code: `useEffect(() => () => {
  geometry.dispose();
  materials.forEach((m) => m.dispose());
}, [geometry, materials]);`,
      },
    ],
    mistakes: [
      'Оставить `<boxGeometry>` дочерним элементом в каждом ящике и написать `dispose={null}` — копий всё равно тысяча.',
      'Положить общую геометрию дочерним элементом `<primitive object={geometry} attach="geometry" />` в каждый ящик и не подумать про `dispose`: `primitive` R3F не освобождает — это правильно, но тогда освобождение снова на вас.',
      'Константа модуля без `dispose`: после ухода со страницы со сценой видеопамять не вернётся (40/08, утечки).',
    ],
  },
  hints: [
    'Геометрия и два материала — в `useMemo` у `Warehouse`, ящикам — пропсами `geometry` и `material`.',
    'Освободить в очистке `useEffect` при размонтировании склада.',
  ],
});

export const perfDetail = exercise({
  id: 'r3f-pf-perf-detail',
  title: 'Планета, которая упрощается под нагрузкой',
  level: 'J',
  env: 'react',
  starter: `
import { useThree } from '@react-three/fiber';

let renders = 0; // не удаляй

// Планета (name="planet") — сфера, детализация которой зависит от performance.current:
//   segs = Math.max(8, Math.round(64 * current)), по высоте — Math.floor(segs / 2).
// performance.current — 1 в норме, падает до performance.min после regress()
// и возвращается к max через debounce мс. Подписка — селектором, только на current.
export default function Planet() {
  renders++;
  const segs = 64;
  return (
    <mesh name="planet">
      <sphereGeometry args={[1, segs, Math.floor(segs / 2)]} />
      <meshStandardMaterial color="teal" />
    </mesh>
  );
}
`,
  solution: `
import { useThree } from '@react-three/fiber';

let renders = 0; // не удаляй

export default function Planet() {
  renders++;
  const current = useThree((s) => s.performance.current);
  const segs = Math.max(8, Math.round(64 * current));
  return (
    <mesh name="planet">
      <sphereGeometry args={[1, segs, Math.floor(segs / 2)]} />
      <meshStandardMaterial color="teal" />
    </mesh>
  );
}
`,
  tests: `
const wait = (ms) => new Promise((res) => setTimeout(res, ms));
const segs = (r) => {
  const p = r.get('planet').geometry.parameters;
  return [p.widthSegments, p.heightSegments];
};

it('в норме — 64 × 32', async () => {
  const r = await renderR3F(<Planet />);
  expect(segs(r)).toEqual([64, 32]);
});

it('после regress() — 32 × 16, через debounce — снова 64 × 32', async () => {
  const r = await renderR3F(<Planet />);
  await r.update((s) => s.performance.regress());
  expect(segs(r)).toEqual([32, 16]);
  await act(async () => { await wait(260); });
  expect(segs(r)).toEqual([64, 32]);
});

it('нижняя граница 8 сегментов', async () => {
  const r = await renderR3F(<Planet />);
  await r.update((s) => s.set({ performance: { ...s.performance, min: 0.1 } }));
  await r.update((s) => s.performance.regress());
  expect(segs(r)).toEqual([8, 4]);
});

it('кадры не перерисовывают планету', async () => {
  const r = await renderR3F(<Planet />);
  renders = 0;
  await r.advance(1 / 60, 30);
  expect(renders).toBe(0);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что такое performance в сторе R3F',
        text: 'В состоянии R3F есть `performance: { current, min, max, debounce, regress }`. По умолчанию `current = 1`, `min = 0.5`, `max = 1`, `debounce = 200`. Сам R3F по нему ничего не делает — это **договорённость**: кто-то сообщает «сейчас тяжело» (`regress()`), а компоненты, подписанные на `current`, упрощаются.',
      },
      {
        title: 'Подписаться селектором',
        text: '`useThree((s) => s.performance.current)` перерисует компонент только когда изменится число. `useThree()` без селектора перерисовывал бы его на любое изменение стора (41/02).',
        code: `const current = useThree((s) => s.performance.current);
const segs = Math.max(8, Math.round(64 * current));`,
      },
      {
        title: 'Что дальше делает R3F',
        text: 'Смена `segs` меняет `args` — R3F пересоздаст геометрию (41/01) и освободит старую. Это недёшево, поэтому `regress` зовут не каждый кадр, а на события «пользователь крутит камеру» (`<OrbitControls regress />`), а `debounce` не даёт качаться туда-обратно.',
      },
    ],
    mistakes: [
      'Читать `useThree.getState()`-подобным способом один раз: компонент не узнает, что `current` изменился.',
      'Звать `regress()` в `useFrame` без условия — `current` никогда не вернётся к `max`.',
    ],
  },
  hints: ['`useThree((s) => s.performance.current)`.', '`Math.max(8, Math.round(64 * current))` и `Math.floor(segs / 2)`.'],
});

export const throttledFrame = exercise({
  id: 'r3f-pf-throttled-frame',
  title: '🔧 useThrottledFrame — кадр не чаще N раз в секунду',
  level: 'S',
  env: 'react',
  starter: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

// useThrottledFrame(callback, fps) — как useFrame, но callback(state, delta) вызывается
// не чаще fps раз в секунду. Каждый кадр копит delta; когда накопилось не меньше 1 / fps
// (с допуском 1e-6: delta — дроби, три кадра по 1/60 могут дать 0.04999999…),
// зовёт callback(state, накопленное) и обнуляет накопитель. Если кадр длиннее 1 / fps —
// callback зовётся в каждом кадре со своей delta.
// Новые callback и fps на ререндере применяются сразу (без переподписки).
export function useThrottledFrame(callback, fps) {
  useFrame((state, delta) => callback(state, delta));
}

// Пример: подпись меняется 10 раз в секунду, а не 60.
export default function Label() {
  const ref = useRef(null);
  useThrottledFrame((state) => {
    ref.current.userData.text = state.clock.elapsedTime.toFixed(1);
  }, 10);
  return <group name="label" ref={ref} />;
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

export function useThrottledFrame(callback, fps) {
  const acc = useRef(0);
  const cb = useRef(callback);
  const step = useRef(1 / fps);
  cb.current = callback;   // последние значения — в рефах: подписка одна
  step.current = 1 / fps;
  useFrame((state, delta) => {
    acc.current += delta;
    if (acc.current < step.current - 1e-6) return; // допуск на погрешность дробей
    const elapsed = acc.current;
    acc.current = 0;
    cb.current(state, elapsed);
  });
}

export default function Label() {
  const ref = useRef(null);
  useThrottledFrame((state) => {
    ref.current.userData.text = state.clock.elapsedTime.toFixed(1);
  }, 10);
  return <group name="label" ref={ref} />;
}
`,
  tests: `
function Probe({ fps, log, tag = 'a' }) {
  useThrottledFrame((_, d) => log.push([tag, d]), fps);
  return null;
}

it('60 кадров по 1/60 и fps 20 — 20 вызовов по 0,05 с', async () => {
  const log = [];
  const r = await renderR3F(<Probe fps={20} log={log} />);
  await r.advance(1 / 60, 60);
  expect(log.length).toBe(20);
  log.forEach(([, d]) => expect(d).toBeCloseTo(0.05, 6));
});

it('fps 30 — каждый второй кадр', async () => {
  const log = [];
  const r = await renderR3F(<Probe fps={30} log={log} />);
  await r.advance(1 / 60, 60);
  expect(log.length).toBe(30);
});

it('медленные кадры 0,1 с при fps 20 — вызов в каждом кадре', async () => {
  const log = [];
  const r = await renderR3F(<Probe fps={20} log={log} />);
  await r.advance(0.1, 5);
  expect(log.length).toBe(5);
  log.forEach(([, d]) => expect(d).toBeCloseTo(0.1, 6));
});

it('время не теряется: сумма delta = время до последнего вызова', async () => {
  const log = [];
  const r = await renderR3F(<Probe fps={20} log={log} />);
  await r.advance([0.02, 0.02, 0.02, 0.06, 0.03, 0.01, 0.04]);
  expect(log.map(([, d]) => Math.round(d * 1000))).toEqual([60, 60, 80]);
});

it('новые callback и fps применяются без переподписки', async () => {
  const log = [];
  const r = await renderR3F(<Probe fps={20} log={log} tag="a" />);
  const subs = r.getState().internal.subscribers.length;
  await r.rerender(<Probe fps={60} log={log} tag="b" />);
  await r.advance(1 / 60, 3);
  expect(log.map(([t]) => t)).toEqual(['b', 'b', 'b']);
  expect(r.getState().internal.subscribers.length).toBe(subs);
});

it('пример Label обновляет подпись', async () => {
  const r = await renderR3F(<Label />);
  await r.advance(1 / 60, 12);
  expect(r.get('label').userData.text).toBe('0.2');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Не всё надо делать 60–144 раза в секунду: подпись с координатами, поиск ближайшего врага, проверка «видна ли цель», отправка позиции по сети, LOD по расстоянию. Вызов 10 раз в секунду экономит работу и не заметен глазу.',
      },
      {
        title: 'План',
        text: '1) накопитель времени в `useRef`; 2) каждый кадр прибавить `delta`; 3) если меньше шага `1 / fps` — выйти; 4) иначе запомнить накопленное, обнулить, вызвать `callback` с ним. Обнуление (а не вычитание шага) даёт честную `delta` — сумма всех переданных `delta` равна прошедшему времени.',
      },
      {
        title: 'Последние значения — в рефах',
        text: 'Колбэк в `useFrame` — замыкание первого рендера, если не обновлять. Кладём `callback` и шаг в рефы на каждом рендере: подписка одна, а вызывается свежая функция. Так же устроен сам `useFrame` внутри R3F.',
        code: `cb.current = callback;
step.current = 1 / fps;
useFrame((state, delta) => {
  acc.current += delta;
  if (acc.current < step.current - 1e-6) return; // допуск на погрешность дробей
  const elapsed = acc.current;
  acc.current = 0;
  cb.current(state, elapsed);
});`,
      },
      {
        title: 'Допуск на дроби',
        text: '`delta` от R3F — разность времён кадров в секундах, а `1/60` не записывается в двоичной дроби точно. Настоящие значения из `advance(1 / 60)`: `0.016666666666666666`, `0.01666666666666667`, `0.016666666666666663`… Сумма трёх иногда `0.049999999999999996` — меньше `0.05`, и вызов уезжает на четвёртый кадр. Без допуска тест получает 17 вызовов вместо 20. Отсюда `step - 1e-6`.',
      },
      {
        title: 'Чем платим',
        text: 'Частота — делитель частоты экрана: при 60 Гц и `fps = 25` шаг 0,04 с набирается за 3 кадра (0,05 с) — выйдет 20 вызовов в секунду, а не 25. Если нужна точная средняя частота — вычитать шаг (`acc -= step`) и передавать `step`, но тогда `delta` перестаёт быть «реальным временем».',
      },
    ],
    mistakes: [
      'Сравнивать `acc >= 1 / fps` без допуска: из-за погрешности дробей вызовы иногда уезжают на кадр позже — 17 вызовов в секунду вместо 20.',
      'Считать кадры (`frame % 6 === 0`) вместо времени: на мониторе 144 Гц вызовов станет в 2,4 раза больше.',
      'Передавать в `callback` последнюю `delta` вместо накопленной — движение «по delta» замедлится в fps/60 раз.',
      'Переподписываться через `useEffect` с зависимостью `[callback]`: новая стрелка на каждом рендере — подписка и отписка на каждом рендере.',
    ],
  },
  hints: [
    'Накопитель `acc` в `useRef`, шаг `1 / fps`, сравнение с допуском: `acc < step - 1e-6` — ещё рано.',
    '`cb.current = callback` на каждом рендере, а в `useFrame` — `cb.current(state, elapsed)`.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const selectorQuiz = quiz({
  id: 'r3f-pf-selector-quiz',
  level: 'M',
  question: 'Clock каждый кадр пишет время в zustand. Сколько рендеров Ship за секунду (60 кадров) при 100 кораблях?',
  code: `const useStore = create(() => ({ t: 0 }));

function Clock() {
  useFrame((_, d) => useStore.setState((s) => ({ t: s.t + d })));
  return null;
}

function Ship({ i }) {
  const y = useStore((s) => Math.sin(s.t + i));
  return <group position={[i, y, 0]}><Engine /></group>;
}`,
  options: [
    {
      text: '6 000 — каждый кадр все 100',
      correct: true,
      explain:
        'Селектор возвращает новое число каждый кадр — подписка честно перерисовывает компонент. Zustand избавляет от рендера родителя (Scene и Fleet не трогаются), но не от рендера самих подписчиков. Плюс `Engine` (если не в `memo`) — ещё 6 000.',
    },
    {
      text: '0 — zustand обновляет мимо React',
      explain: 'Мимо React работает `useStore.getState()` в `useFrame` или `useStore.subscribe`. Хук `useStore(селектор)` — подписка React (`useSyncExternalStore`), она перерисовывает.',
    },
    {
      text: '60 — React объединит обновления в один рендер',
      explain: 'Объединит в один **проход** за кадр (батчинг), но в проходе будут вызваны все 100 компонентов.',
    },
  ],
});

export const instancesQuiz = quiz({
  id: 'r3f-pf-instances-quiz',
  level: 'S',
  question: 'Чем drei `<Instances>` с 5 000 `<Instance>` дороже «голого» `<instancedMesh>` с `setMatrixAt`? (несколько ответов)',
  options: [
    {
      text: 'Каждый `<Instance>` — объект `Group` в графе сцены: 5 000 лишних объектов в `updateMatrixWorld` и обходах',
      correct: true,
      explain: 'Внутри `Instance` рендерит `positionMesh` — наследника `THREE.Group`. Матрица экземпляра берётся из его `matrixWorld`.',
    },
    {
      text: 'Каждый кадр `useFrame` в `<Instances>` обходит все экземпляры: `decompose` + `compose` матрицы и копирование цвета',
      correct: true,
      explain: 'По умолчанию `frames={Infinity}` — пересчёт каждый кадр. Для неподвижных экземпляров `frames={1}` оставит один проход.',
    },
    {
      text: 'Каждый `<Instance>` — отдельный вызов отрисовки',
      explain: 'Нет: рисует один `InstancedMesh` — один вызов на материал, как и у голого.',
    },
    {
      text: 'Монтирование: каждый `<Instance>` — компонент React и `setInstances` в эффекте',
      correct: true,
      explain: '5 000 компонентов при монтировании и подписка каждого через состояние родителя. Зато каждый экземпляр можно двигать пропсами и вешать на него события — это и есть плата за удобство.',
    },
  ],
});

export const adaptiveQuiz = quiz({
  id: 'r3f-pf-adaptive-quiz',
  level: 'M',
  question: 'В Canvas стоят `<OrbitControls regress />`, `<AdaptiveDpr />` и `<AdaptiveEvents />`, `dpr={2}`. Пользователь крутит камеру. Что происходит? (несколько ответов)',
  options: [
    {
      text: 'performance.current падает до min (0.5) и возвращается к 1 через 200 мс после последнего движения',
      correct: true,
      explain: 'Каждое событие `change` контролов зовёт `regress()`: он ставит `min` и перезапускает таймер `debounce`.',
    },
    {
      text: 'Холст рисуется с dpr 1 вместо 2, пока камера движется',
      correct: true,
      explain: '`AdaptiveDpr` ставит `setDpr(current * initialDpr)` = 0.5 × 2.',
    },
    {
      text: 'События указателя выключены, пока камера движется',
      correct: true,
      explain: '`AdaptiveEvents` ставит `events.enabled = current === 1` — лучи не бросаются, пока сцена «просела».',
    },
    {
      text: 'R3F сам снижает число треугольников',
      explain: 'R3F только хранит число. Упрощать геометрию, тени, эффекты должны ваши компоненты, подписанные на `performance.current`.',
    },
  ],
});

export const preloadQuiz = quiz({
  id: 'r3f-pf-preload-quiz',
  level: 'M',
  question: 'Модель скрыта (`visible={false}`) и показывается по кнопке — в этот момент рывок на 200 мс. Что сделает `<Preload all />` из drei?',
  options: [
    {
      text: 'Один раз при монтировании временно сделает скрытые объекты видимыми, скомпилирует шейдеры (`gl.compile`) и прогонит сцену через кубическую камеру, чтобы загрузить текстуры',
      correct: true,
      explain: 'Рывок — компиляция программы шейдеров и загрузка текстур на GPU при первой отрисовке. `Preload` делает это заранее, в `useLayoutEffect`, и возвращает `visible = false`.',
    },
    {
      text: 'Заранее скачает файлы моделей из сети',
      explain: 'Это `useGLTF.preload(url)` / `useLoader.preload` (41/05). `Preload` работает с тем, что уже в сцене.',
    },
    {
      text: 'Будет каждый кадр рисовать скрытые объекты',
      explain: 'Только один раз при монтировании; объекты, добавленные позже, он не увидит.',
    },
  ],
});
