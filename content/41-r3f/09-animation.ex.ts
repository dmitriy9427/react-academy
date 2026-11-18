import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const dampLive = playground({
  id: 'r3f-an-damp-live',
  env: 'react',
  title: 'Три «монитора» в одном холсте: lerp на кадр против damp от delta',
  code: `
import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { easing } from 'maath';

// Настоящую частоту монитора не поменять, поэтому каждый ряд живёт на СВОИХ часах:
// копит delta и делает шаг ровно 1/hz секунды — как если бы его показывал монитор hz Гц.
const RATES = [30, 60, 144];
const COLORS = { 30: '#ef4444', 60: '#3b82f6', 144: '#22c55e' };

function Row({ hz, y, goal, mode }) {
  const lerpRef = useRef(null);
  const expRef = useRef(null);
  const dampRef = useRef(null);
  const acc = useRef(0);
  useFrame((_, delta) => {
    acc.current += Math.min(delta, 0.1);
    const step = 1 / hz;
    while (acc.current >= step) {
      acc.current -= step;
      // 1) доля на КАДР — зависит от частоты
      lerpRef.current.position.x += (goal.current - lerpRef.current.position.x) * 0.1;
      // 2) доля на СЕКУНДУ: 1 − e^(−λ·dt), λ = 6
      expRef.current.position.x = THREE.MathUtils.damp(expRef.current.position.x, goal.current, 6, step);
      // 3) maath: пружина без колебаний со своей скоростью
      easing.damp(dampRef.current.position, 'x', goal.current, 0.25, step);
    }
  });
  const show = (m) => mode === 'all' || mode === m;
  return (
    <group position-y={y}>
      <mesh ref={lerpRef} position={[-3, 0.45, 0]} visible={show('lerp')}>
        <boxGeometry args={[0.35, 0.35, 0.35]} />
        <meshStandardMaterial color={COLORS[hz]} />
      </mesh>
      <mesh ref={expRef} position={[-3, 0, 0]} visible={show('exp')}>
        <sphereGeometry args={[0.2, 24, 12]} />
        <meshStandardMaterial color={COLORS[hz]} />
      </mesh>
      <mesh ref={dampRef} position={[-3, -0.45, 0]} visible={show('damp')}>
        <coneGeometry args={[0.2, 0.4, 16]} />
        <meshStandardMaterial color={COLORS[hz]} />
      </mesh>
    </group>
  );
}

export default function App() {
  const goal = useRef(-3);
  const [mode, setMode] = useState('all');
  return (
    <div style={{ height: 380, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 13 }}>
        <button onClick={() => (goal.current = goal.current > 0 ? -3 : 3)}>цель ⇄</button>
        {['all', 'lerp', 'exp', 'damp'].map((m) => (
          <button key={m} onClick={() => setMode(m)} style={{ fontWeight: mode === m ? 700 : 400 }}>{m}</button>
        ))}
        <span>куб — lerp 0.1, шар — damp λ=6, конус — maath damp 0.25; ряды: 30 / 60 / 144 Гц</span>
      </div>
      <Canvas camera={{ position: [0, 0, 8], fov: 50 }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 5, 4]} />
        {RATES.map((hz, i) => (
          <Row key={hz} hz={hz} y={1.6 - i * 1.6} goal={goal} mode={mode} />
        ))}
      </Canvas>
    </div>
  );
}
`,
});

export const springLive = playground({
  id: 'r3f-an-spring-live',
  env: 'react',
  title: 'react-spring в R3F: animated.mesh, пресеты и api.start без рендера',
  code: `
import { useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { useSpring, animated, config } from '@react-spring/three';

function Box({ preset, renders }) {
  renders.current++;
  // Форма с функцией: [значения, api]. api.start меняет цель БЕЗ рендера компонента.
  const [{ x, scale, color }, api] = useSpring(() => ({ x: -2, scale: 1, color: '#3b82f6', config: config[preset] }), [preset]);
  const on = useRef(false);
  return (
    <animated.mesh
      position-x={x}
      scale={scale}
      onClick={() => {
        on.current = !on.current;
        api.start({ x: on.current ? 2 : -2, scale: on.current ? 1.6 : 1, color: on.current ? '#f97316' : '#3b82f6', config: config[preset] });
      }}
    >
      <boxGeometry />
      <animated.meshStandardMaterial color={color} />
    </animated.mesh>
  );
}

export default function App() {
  const [preset, setPreset] = useState('wobbly');
  const renders = useRef(0);
  const [, force] = useState(0);
  return (
    <div style={{ height: 340, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', fontSize: 13 }}>
        {['default', 'gentle', 'wobbly', 'stiff', 'slow', 'molasses'].map((p) => (
          <button key={p} onClick={() => setPreset(p)} style={{ fontWeight: preset === p ? 700 : 400 }}>{p}</button>
        ))}
        <button onClick={() => force((n) => n + 1)}>сколько рендеров Box?</button>
        <span>рендеров Box: {renders.current} — щёлкайте по кубу и нажмите кнопку: число не растёт от анимации</span>
      </div>
      <Canvas camera={{ position: [0, 0, 6] }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 5, 4]} />
        <Box preset={preset} renders={renders} />
      </Canvas>
    </div>
  );
}
`,
});

export const gsapLive = playground({
  id: 'r3f-an-gsap-live',
  env: 'react',
  title: 'GSAP-таймлайн по рефам: play, reverse и прокрутка ползунком',
  code: `
import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { easing } from 'maath';

gsap.registerPlugin(useGSAP);

function Scene({ tlRef, scrub }) {
  const box = useRef(null);
  const ring = useRef(null);
  const mat = useRef(null);
  const p = useRef({ v: 0 });
  useGSAP(() => {
    // Таймлайн строится один раз и анимирует ПОЛЯ объектов three: position, rotation, scale, color.
    const tl = gsap.timeline({ paused: true, defaults: { duration: 0.6, ease: 'power2.inOut' } });
    tl.to(box.current.position, { x: 2 })
      .to(box.current.rotation, { y: Math.PI, x: Math.PI / 4 }, '<')
      .to(ring.current.scale, { x: 1.8, y: 1.8, z: 1.8, ease: 'back.out(3)' })
      .to(mat.current.color, { r: 1, g: 0.45, b: 0.1 }, '<')
      .to(box.current.position, { y: 1, duration: 0.4 });
    tlRef.current = tl;
  });
  // Режим «ползунок»: прогресс таймлайна догоняет ползунок через damp — это и есть scrub.
  useFrame((_, delta) => {
    if (scrub.current == null) return;
    easing.damp(p.current, 'v', scrub.current, 0.2, delta);
    tlRef.current.progress(p.current.v);
  });
  return (
    <>
      <mesh ref={box} position={[-2, 0, 0]}>
        <boxGeometry />
        <meshStandardMaterial ref={mat} color="#3b82f6" />
      </mesh>
      <mesh ref={ring} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.6, 0.05, 12, 48]} />
        <meshStandardMaterial color="#a855f7" />
      </mesh>
    </>
  );
}

export default function App() {
  const tlRef = useRef(null);
  const scrub = useRef(null);
  const [val, setVal] = useState(0);
  return (
    <div style={{ height: 340, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
        <button onClick={() => { scrub.current = null; tlRef.current.play(); }}>play</button>
        <button onClick={() => { scrub.current = null; tlRef.current.reverse(); }}>reverse</button>
        <label>
          scrub <input type="range" min={0} max={1} step={0.01} value={val}
            onChange={(e) => { setVal(+e.target.value); scrub.current = +e.target.value; tlRef.current.pause(); }} />
        </label>
      </div>
      <Canvas camera={{ position: [0, 0, 6] }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 5, 4]} />
        <Scene tlRef={tlRef} scrub={scrub} />
      </Canvas>
    </div>
  );
}
`,
});

export const mixerLive = playground({
  id: 'r3f-an-mixer-live',
  env: 'react',
  title: 'useAnimations без файла: клипы из кода и кроссфейд',
  code: `
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { useAnimations } from '@react-three/drei';
import * as THREE from 'three';

// Клипы, как в glTF, только собраны руками: дорожка = «имя_объекта.свойство», времена и значения.
function makeClips() {
  const q = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)).toArray();
  const idle = new THREE.AnimationClip('idle', 2, [
    new THREE.NumberKeyframeTrack('body.position[y]', [0, 1, 2], [0, 0.08, 0]),
    new THREE.QuaternionKeyframeTrack('armL.quaternion', [0, 1, 2], [...q(0, 0, 0.15), ...q(0, 0, 0.05), ...q(0, 0, 0.15)]),
    new THREE.QuaternionKeyframeTrack('armR.quaternion', [0, 1, 2], [...q(0, 0, -0.15), ...q(0, 0, -0.05), ...q(0, 0, -0.15)]),
  ]);
  const walk = new THREE.AnimationClip('walk', 0.8, [
    new THREE.NumberKeyframeTrack('body.position[y]', [0, 0.2, 0.4, 0.6, 0.8], [0, 0.15, 0, 0.15, 0]),
    new THREE.QuaternionKeyframeTrack('armL.quaternion', [0, 0.4, 0.8], [...q(0.8, 0, 0.1), ...q(-0.8, 0, 0.1), ...q(0.8, 0, 0.1)]),
    new THREE.QuaternionKeyframeTrack('armR.quaternion', [0, 0.4, 0.8], [...q(-0.8, 0, -0.1), ...q(0.8, 0, -0.1), ...q(-0.8, 0, -0.1)]),
  ]);
  const wave = new THREE.AnimationClip('wave', 1, [
    new THREE.QuaternionKeyframeTrack('armR.quaternion', [0, 0.25, 0.5, 0.75, 1], [...q(0, 0, -2.6), ...q(0, 0, -2.2), ...q(0, 0, -2.6), ...q(0, 0, -2.2), ...q(0, 0, -2.6)]),
  ]);
  return [idle, walk, wave];
}

function Robot({ name, fade, log }) {
  const clips = useMemo(makeClips, []);
  const { ref, actions } = useAnimations(clips);
  const prev = useRef(null);
  useEffect(() => {
    const next = actions[name];
    const old = prev.current && actions[prev.current];
    next.enabled = true;
    if (old && old !== next) {
      // crossFadeTo: веса меняются навстречу; warp: false — без подстройки скорости
      next.reset().play();
      old.crossFadeTo(next, fade, false);
    } else {
      next.reset().play();
    }
    log(\`\${prev.current ?? '—'} → \${name} за \${fade} с\`);
    prev.current = name;
  }, [name]);
  return (
    <group ref={ref}>
      <group name="body">
        <mesh position-y={1}><boxGeometry args={[0.8, 1, 0.5]} /><meshStandardMaterial color="#64748b" /></mesh>
        <mesh position-y={1.75}><sphereGeometry args={[0.3, 24, 16]} /><meshStandardMaterial color="#94a3b8" /></mesh>
        <group name="armL" position={[0.5, 1.4, 0]}>
          <mesh position-y={-0.4}><boxGeometry args={[0.18, 0.8, 0.18]} /><meshStandardMaterial color="#3b82f6" /></mesh>
        </group>
        <group name="armR" position={[-0.5, 1.4, 0]}>
          <mesh position-y={-0.4}><boxGeometry args={[0.18, 0.8, 0.18]} /><meshStandardMaterial color="#f97316" /></mesh>
        </group>
      </group>
    </group>
  );
}

export default function App() {
  const [name, setName] = useState('idle');
  const [fade, setFade] = useState(0.4);
  const [text, setText] = useState('');
  return (
    <div style={{ height: 360, display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 13 }}>
        {['idle', 'walk', 'wave'].map((n) => (
          <button key={n} onClick={() => setName(n)} style={{ fontWeight: name === n ? 700 : 400 }}>{n}</button>
        ))}
        <label>fade {fade} с <input type="range" min={0} max={1.5} step={0.1} value={fade} onChange={(e) => setFade(+e.target.value)} /></label>
        <span>{text}</span>
      </div>
      <Canvas camera={{ position: [0, 1.4, 4] }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 5, 4]} />
        <Robot name={name} fade={fade} log={setText} />
      </Canvas>
    </div>
  );
}
`,
});

export const motionLive = playground({
  id: 'r3f-an-motion-live',
  env: 'react',
  title: 'Вместо framer-motion-3d: motion-значения из пакета motion + useFrame',
  code: `
import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { animate, motionValue } from 'motion';

// motion-значение — «коробка» с числом, которое анимирует motion (своим циклом кадров).
// React про него не знает: перерисовок нет. Читаем его в useFrame и пишем в three.
function useMotionNumber(initial) {
  const ref = useRef(null);
  if (!ref.current) ref.current = motionValue(initial);
  return ref.current;
}

function Card() {
  const mesh = useRef(null);
  const x = useMotionNumber(0);
  const rot = useMotionNumber(0);
  useFrame(() => {
    mesh.current.position.x = x.get();
    mesh.current.rotation.z = rot.get();
  });
  return (
    <mesh
      ref={mesh}
      onPointerOver={() => {
        animate(x, 1.5, { type: 'spring', stiffness: 300, damping: 15 });
        animate(rot, -0.3, { duration: 0.3 });
      }}
      onPointerOut={() => {
        animate(x, 0, { type: 'spring', stiffness: 300, damping: 15 });
        animate(rot, 0, { duration: 0.3 });
      }}
    >
      <boxGeometry args={[2, 1.2, 0.1]} />
      <meshStandardMaterial color="#22c55e" />
    </mesh>
  );
}

export default function App() {
  return (
    <div style={{ height: 300 }}>
      <Canvas camera={{ position: [0, 0, 5] }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 5, 4]} />
        <Card />
      </Canvas>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const halfLife = exercise({
  id: 'r3f-an-half-life',
  title: 'Сглаживание с полупериодом: «половина остатка за halfLife секунд»',
  level: 'J',
  env: 'js',
  starter: `
// Дизайнер говорит не «λ = 6», а «пусть догоняет быстро — за 0,1 с половина пути».
// Это полупериод (half-life): за halfLife секунд остаток до цели уменьшается вдвое.
//
// dampHalfLife(x, target, halfLife, dt) — новое значение после кадра длиной dt секунд:
//   остаток (x − target) умножается на 2^(−dt / halfLife).
//   dt = 0 — ничего не меняется; огромный dt — почти цель, но НИКОГДА не дальше цели.
//
// lambdaFor(halfLife) — то же в виде λ для THREE.MathUtils.damp(x, target, λ, dt):
//   e^(−λ·halfLife) = 1/2  →  λ = ln 2 / halfLife (Math.LN2).
function dampHalfLife(x, target, halfLife, dt) {
  return x + (target - x) * 0.1;
}

function lambdaFor(halfLife) {
  return 1;
}
`,
  solution: `
function dampHalfLife(x, target, halfLife, dt) {
  return target + (x - target) * Math.pow(2, -dt / halfLife);
}

function lambdaFor(halfLife) {
  return Math.LN2 / halfLife;
}
`,
  tests: `
it('за halfLife — ровно половина пути, за три — 7/8', () => {
  expect(dampHalfLife(0, 1, 0.1, 0.1)).toBeCloseTo(0.5, 10);
  let x = 0;
  for (let i = 0; i < 3; i++) x = dampHalfLife(x, 1, 0.1, 0.1);
  expect(x).toBeCloseTo(0.875, 10);
});

it('не зависит от частоты: 1 с при halfLife 0.25 — 15/16 на 30, 60 и 144 Гц', () => {
  for (const hz of [30, 60, 144]) {
    let x = 0;
    for (let i = 0; i < hz; i++) x = dampHalfLife(x, 1, 0.25, 1 / hz);
    expect(x).toBeCloseTo(0.9375, 8);
  }
});

it('цель с другой стороны и dt = 0', () => {
  expect(dampHalfLife(10, 4, 0.5, 0.5)).toBeCloseTo(7, 10);
  expect(dampHalfLife(3, 9, 0.2, 0)).toBe(3);
});

it('пауза вкладки: dt = 5 с не перелетает цель', () => {
  const x = dampHalfLife(0, 1, 0.1, 5);
  expect(x).toBeLessThanOrEqual(1);
  expect(x).toBeCloseTo(1, 10);
});

it('lambdaFor совпадает с dampHalfLife через 1 − e^(−λ·dt)', () => {
  expect(lambdaFor(0.1)).toBeCloseTo(6.931, 3);
  const l = lambdaFor(0.3);
  const viaLambda = 0 + (1 - 0) * (1 - Math.exp(-l * 0.05));
  expect(dampHalfLife(0, 1, 0.3, 0.05)).toBeCloseTo(viaLambda, 12);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что значит «полупериод»',
        text: 'Экспоненциальное сглаживание каждую секунду оставляет одну и ту же долю остатка. Удобнее всего задавать эту долю через время, за которое остаток уменьшается вдвое: 0,1 с — резво, 0,5 с — лениво. Через два полупериода остаётся 1/4, через три — 1/8.',
      },
      {
        title: 'Формула на кадр',
        text: 'За `dt` секунд проходит `dt / halfLife` полупериодов, и остаток умножается на `2` в степени минус это число. Новое значение — цель плюс уменьшенный остаток.',
        code: `function dampHalfLife(x, target, halfLife, dt) {
  return target + (x - target) * Math.pow(2, -dt / halfLife);
}`,
      },
      {
        title: 'Почему частота не важна',
        text: '`n` кадров по `dt` дают `2^(−dt/h) · 2^(−dt/h) · … = 2^(−n·dt/h)`, а `n·dt` — прошедшее время. На 30 Гц и на 144 Гц за 1 с выходит одно и то же.',
      },
      {
        title: 'Связь с λ',
        text: '`2^(−dt/h) = e^(−dt·ln2/h)`, поэтому это та же формула `1 − e^(−λ·dt)` из three (`MathUtils.damp`) при `λ = ln 2 / h`. Полупериод 0,1 с — это `λ ≈ 6,93`.',
        code: `function lambdaFor(halfLife) {
  return Math.LN2 / halfLife;
}`,
      },
    ],
    mistakes: [
      'Делить остаток на 2 каждый кадр (`x += (target − x) * 0.5`) — это снова «доля на кадр», зависящая от частоты.',
      'Умножать на `dt / halfLife` линейно: при `dt > halfLife` множитель больше 1 — перелёт цели.',
      'Путать `Math.LN2` (≈ 0,693) с `Math.LN10` или `Math.log(2)` в градусах — λ выйдет в разы другим.',
    ],
  },
  hints: ['Остаток `(x − target)` умножается на `Math.pow(2, −dt / halfLife)`.', '`λ = Math.LN2 / halfLife`.'],
});

export const turretBug = exercise({
  id: 'r3f-an-turret-bug',
  title: 'Башня, которая крутится по-разному и не в ту сторону',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Башня поворачивается к углу aim (радианы). Жалобы:
// 1) у игрока с монитором 144 Гц башня «прилипает» мгновенно, на ноутбуке 30 Гц — еле ползёт;
// 2) когда цель переходит через «зад» (было −3, стало 3), башня делает почти полный оборот
//    в другую сторону, хотя до цели 0,28 рад.
// Нужно: полупериод 0,1 с (за 0,1 с — половина оставшегося угла) при любой частоте кадров
// и поворот по короткой дуге. Угол rotation.y может уйти за ±π — это нормально.
export default function Turret({ aim, start = 0 }) {
  const ref = useRef(null);
  useFrame(() => {
    const r = ref.current.rotation;
    r.y += (aim - r.y) * 0.1;
  });
  return (
    <group ref={ref} name="turret" rotation-y={start}>
      <mesh position-z={0.6}>
        <boxGeometry args={[0.2, 0.2, 1.2]} />
        <meshStandardMaterial color="gray" />
      </mesh>
    </group>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

const HALF_LIFE = 0.1;
const LAMBDA = Math.LN2 / HALF_LIFE;

// Разность углов в (−π, π]: «куда ближе».
function shortest(from, to) {
  return THREE.MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;
}

export default function Turret({ aim, start = 0 }) {
  const ref = useRef(null);
  useFrame((_, delta) => {
    const r = ref.current.rotation;
    const goal = r.y + shortest(r.y, aim); // та же цель, но «рядом» с текущим углом
    r.y = THREE.MathUtils.damp(r.y, goal, LAMBDA, delta);
  });
  return (
    <group ref={ref} name="turret" rotation-y={start}>
      <mesh position-z={0.6}>
        <boxGeometry args={[0.2, 0.2, 1.2]} />
        <meshStandardMaterial color="gray" />
      </mesh>
    </group>
  );
}
`,
  tests: `
const wrap = (a) => THREE.MathUtils.euclideanModulo(a + Math.PI, Math.PI * 2) - Math.PI;

it('0 → 1 рад за 0,5 с: 31/32 пути на 30, 60 и 144 Гц', async () => {
  for (const hz of [30, 60, 144]) {
    const r = await renderR3F(<Turret aim={1} />);
    await r.advance(1 / hz, hz / 2);
    expect(r.get('turret').rotation.y).toBeCloseTo(0.96875, 4);
    await r.unmount();
  }
});

it('за 0,1 с — половина угла', async () => {
  const r = await renderR3F(<Turret aim={2} />);
  await r.advance(1 / 60, 6);
  expect(r.get('turret').rotation.y).toBeCloseTo(1, 4);
});

it('от −3 к 3 — короткой дугой через ±π', async () => {
  const r = await renderR3F(<Turret aim={3} start={-3} />);
  await r.advance(1 / 60);
  expect(r.get('turret').rotation.y).toBeLessThan(-3); // крутится «назад», к −π
  await r.advance(1 / 60, 119);
  expect(wrap(r.get('turret').rotation.y)).toBeCloseTo(3, 3);
});

it('пауза вкладки (кадр 2 с) — без перелёта', async () => {
  const r = await renderR3F(<Turret aim={1} />);
  await r.advance(2);
  const y = r.get('turret').rotation.y;
  expect(y).toBeLessThanOrEqual(1);
  expect(y).toBeCloseTo(1, 4);
});

it('новая цель на лету подхватывается без сброса', async () => {
  const r = await renderR3F(<Turret aim={1} />);
  await r.advance(1 / 60, 6); // 0.5
  await r.rerender(<Turret aim={-1} />);
  await r.advance(1 / 60, 6); // остаток −1.5 → −0.75
  expect(r.get('turret').rotation.y).toBeCloseTo(-0.25, 3);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Баг 1: доля на кадр',
        text: '`r.y += (aim − r.y) * 0.1` — 10 % остатка за **кадр**. За 0,5 с на 30 Гц это 15 кадров (79 % пути), на 144 Гц — 72 кадра (99,95 %). Нужна доля на **секунду**: `1 − e^(−λ·delta)` с `λ = ln 2 / 0,1` — тогда за 0,1 с всегда половина.',
        code: `const LAMBDA = Math.LN2 / 0.1;
r.y = THREE.MathUtils.damp(r.y, goal, LAMBDA, delta);`,
      },
      {
        title: 'Баг 2: угол — не число на прямой',
        text: 'От −3 до 3 рад по числам 6 рад, а по кругу — `2π − 6 ≈ 0,283` рад через ±π. Разность углов надо привести в промежуток (−π, π]: прибавить π, взять остаток от деления на 2π (`euclideanModulo` — остаток, который всегда неотрицателен), вычесть π.',
        code: `function shortest(from, to) {
  return THREE.MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;
}`,
      },
      {
        title: 'Цель «рядом» с текущим углом',
        text: 'Сглаживаем не к `aim`, а к `r.y + shortest(r.y, aim)` — к тому же направлению, записанному числом рядом с текущим. При −3 и цели 3 это −3,283: башня крутится назад и проходит через −π. Угол уходит за ±π — three это не мешает: синус и косинус периодичны.',
      },
      {
        title: 'Готовое в maath',
        text: '`easing.dampAngle(r, \'y\', aim, 0.1, delta)` делает тот же «короткий путь» (`deltaAngle` внутри), но сглаживает пружиной SmoothDamp, а не экспонентой — числа будут другими (раздел про maath).',
      },
    ],
    mistakes: [
      'Чинить только частоту (`* delta * 6`): при паузе вкладки `delta` = 0,1 после `Math.min` из 41/02 или больше — множитель > 1 и перелёт.',
      'Нормировать сам `r.y` в (−π, π] каждый кадр, а разность — нет: башня всё равно идёт длинным путём.',
      'Брать `Math.abs(a − b) > Math.PI ? …` с `%` в JS: остаток от отрицательного числа отрицателен (`-7 % 6 === -1`), нужен `euclideanModulo`.',
    ],
  },
  hints: [
    '`THREE.MathUtils.damp(x, y, λ, delta)` с `λ = Math.LN2 / 0.1` — доля на секунду.',
    'Разность углов: `euclideanModulo(to − from + π, 2π) − π`; цель — `r.y + разность`.',
  ],
});

export const smoothDampTask = exercise({
  id: 'r3f-an-smooth-damp',
  title: 'SmoothDamp своими руками: damp из maath со скоростью',
  level: 'M',
  env: 'js',
  starter: `
// damp из maath — это не экспонента, а SmoothDamp (Game Programming Gems 4, тот же, что в Unity):
// у значения есть СКОРОСТЬ, и она меняется плавно. Напишите его по шагам.
//
// smoothDamp(s, target, smoothTime, dt): s = { x, v } — значение и скорость, меняются на месте.
// Возвращает true, если ещё движется, false — если пришли.
//   0) если |x − target| <= 0.001 → x = target, вернуть false (без скорости — как в maath);
//   1) ω = 2 / smoothTime;  k = ω·dt;  e = 1 / (1 + k + 0.48k² + 0.235k³)   — приближение e^(−k);
//   2) change = x − target;  temp = (v + ω·change)·dt;
//   3) v = (v − ω·temp)·e;  out = target + (change + temp)·e;
//   4) не перелетать: если цель была выше x, а out оказался выше цели (или наоборот) —
//      out = target, v = 0;
//   5) x = out, вернуть true.
function smoothDamp(s, target, smoothTime, dt) {
  s.x += (target - s.x) * 0.1;
  return true;
}
`,
  solution: `
function smoothDamp(s, target, smoothTime, dt) {
  if (Math.abs(s.x - target) <= 0.001) {
    s.x = target;
    return false;
  }
  const omega = 2 / smoothTime;
  const k = omega * dt;
  const e = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k);
  const change = s.x - target;
  const temp = (s.v + omega * change) * dt;
  s.v = (s.v - omega * temp) * e;
  let out = target + (change + temp) * e;
  if (target - s.x > 0 === out > target) {
    out = target;
    s.v = 0;
  }
  s.x = out;
  return true;
}
`,
  tests: `
const run = (hz, sec, to = 1, st = 0.25) => {
  const s = { x: 0, v: 0 };
  for (let i = 0; i < Math.round(hz * sec); i++) smoothDamp(s, to, st, 1 / hz);
  return s;
};

it('первый кадр 60 Гц — мягкий старт: 0.00796 (у экспоненты λ=6 было бы 0.095)', () => {
  expect(run(60, 1 / 60).x).toBeCloseTo(0.00795709, 7);
});

it('0 → 4 за 60 кадров: 3.98779 — те же числа, что у maath damp3', () => {
  expect(run(60, 1, 4).x).toBeCloseTo(3.98779128, 7);
});

it('0,5 с на 30 и 60 Гц: 0.90805 и 0.90792 — почти не зависит от частоты', () => {
  expect(run(30, 0.5).x).toBeCloseTo(0.90805396, 7);
  expect(run(60, 0.5).x).toBeCloseTo(0.90792243, 7);
});

it('смена цели: скорость меняется плавно, без скачка', () => {
  const s = { x: 0, v: 0 };
  for (let i = 0; i < 24; i++) smoothDamp(s, 1, 0.25, 1 / 60);
  const xs = [];
  for (let i = 0; i < 3; i++) { smoothDamp(s, 0.3, 0.25, 1 / 60); xs.push(s.x); }
  // ещё два кадра едет вперёд по инерции, потом поворачивает
  expect(xs[0]).toBeCloseTo(0.83914, 4);
  expect(xs[1]).toBeCloseTo(0.83926, 4);
  expect(xs[2]).toBeCloseTo(0.83097, 4);
});

it('длинный кадр 2 с — без перелёта; рядом с целью — защёлкивается', () => {
  const s = { x: 0, v: 0 };
  smoothDamp(s, 1, 0.25, 2);
  expect(s.x).toBeLessThanOrEqual(1);
  const n = { x: 0.9995, v: 0.3 };
  expect(smoothDamp(n, 1, 0.25, 1 / 60)).toBe(false);
  expect(n.x).toBe(1);
});

it('перелёт по пути: out = цель и скорость 0', () => {
  const s = { x: 0, v: 200 }; // летит к цели слишком быстро
  expect(smoothDamp(s, 1, 0.25, 1 / 60)).toBe(true);
  expect(s.x).toBe(1);
  expect(s.v).toBe(0);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Чем отличается от экспоненты',
        text: 'Экспонента не помнит прошлого: скорость в каждом кадре — просто «остаток × λ». Поэтому в первом кадре она сразу максимальна, а при смене цели мгновенно меняет знак. SmoothDamp хранит скорость `v` и меняет её постепенно — это критически задемпфированная пружина (без колебаний) с «временем сглаживания» `smoothTime`.',
      },
      {
        title: 'Откуда ω и e',
        text: 'Решение уравнения такой пружины содержит `e^(−ω·t)` с `ω = 2 / smoothTime`. Чтобы не звать `Math.exp`, авторы (Game Programming Gems 4) взяли приближение `1 / (1 + k + 0.48k² + 0.235k³)` — отсюда расхождение с «идеалом» в третьем знаке и почти-независимость от частоты кадров.',
        code: `const omega = 2 / smoothTime;
const k = omega * dt;
const e = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k);`,
      },
      {
        title: 'Шаг',
        text: '`temp` — сколько «набежало» скорости за кадр с учётом того, где мы и куда тянет пружина. Новая скорость и новое положение — с множителем затухания `e`.',
        code: `const change = s.x - target;
const temp = (s.v + omega * change) * dt;
s.v = (s.v - omega * temp) * e;
let out = target + (change + temp) * e;`,
      },
      {
        title: 'Две страховки',
        text: 'Перелёт: если до шага цель была с одной стороны, а `out` оказался по другую — встаём в цель и обнуляем скорость (в maath это `(out − target) / dt`, то есть тоже 0). Защёлка: ближе 0,001 — ставим ровно цель и возвращаем `false`. Именно это возвращаемое значение говорит «анимация кончилась» — по нему в `frameloop="demand"` перестают звать `invalidate`.',
      },
    ],
    mistakes: [
      'Хранить скорость в локальной переменной `useFrame` — каждый кадр она обнуляется, и SmoothDamp вырождается в «рывок с места».',
      'Одна скорость на два значения (`x` и `y` одним `s`) — maath хранит отдельную `velocity_x`, `velocity_y` в `obj.__damp`.',
      'Без защёлки сравнение «пришли?» никогда не выполняется точно — анимация в `demand` не останавливается.',
    ],
  },
  hints: [
    'Сначала защёлка `|x − target| <= 0.001`, потом `ω`, `k`, `e`.',
    'Проверка перелёта: `(target − x > 0) === (out > target)` — `x` здесь старое значение.',
  ],
});

export const springStep = exercise({
  id: 'r3f-an-spring-step',
  title: 'Пружина react-spring на числах',
  level: 'M',
  env: 'js',
  starter: `
// Как шагает пружина в @react-spring/three (исходник SpringValue.advance, своими словами):
//   - время в МИЛЛИСЕКУНДАХ, кадр dtMs режется на Math.ceil(dtMs) шагов по 1 мс;
//   - на каждом шаге: a = (−tension·1e-6·(x − to) − friction·0.001·v) / mass,
//     затем СНАЧАЛА v = v + a, ПОТОМ x = x + v (полунеявный Эйлер);
//   - v — в единицах за миллисекунду.
//
// springFrame(s, to, cfg, dtMs): s = { x, v } меняется на месте; cfg = { tension, friction, mass }.
// dampingRatio(cfg): ζ = friction / (2·√(tension·mass)); ζ ≥ 1 — без колебаний.
// maxOvershoot(cfg, frames): пружина 0 → 1 кадрами по 1000/60 мс; насколько максимум перелетела 1
//   (0, если не перелетала).
function springFrame(s, to, cfg, dtMs) {
  s.x += (to - s.x) * 0.1;
}

function dampingRatio(cfg) {
  return 1;
}

function maxOvershoot(cfg, frames) {
  return 0;
}
`,
  solution: `
function springFrame(s, to, cfg, dtMs) {
  const steps = Math.ceil(dtMs);
  for (let i = 0; i < steps; i++) {
    const a = (-cfg.tension * 1e-6 * (s.x - to) - cfg.friction * 0.001 * s.v) / cfg.mass;
    s.v += a;
    s.x += s.v;
  }
}

function dampingRatio(cfg) {
  return cfg.friction / (2 * Math.sqrt(cfg.tension * cfg.mass));
}

function maxOvershoot(cfg, frames) {
  const s = { x: 0, v: 0 };
  let m = 0;
  for (let i = 0; i < frames; i++) {
    springFrame(s, 1, cfg, 1000 / 60);
    m = Math.max(m, s.x - 1);
  }
  return m;
}
`,
  tests: `
const def = { tension: 170, friction: 26, mass: 1 };
const wobbly = { tension: 180, friction: 12, mass: 1 };

it('0 → 2, config.default, 60 Гц: кадры 1, 10, 30 — как у настоящего react-spring', () => {
  const s = { x: 0, v: 0 };
  const xs = [];
  for (let i = 0; i < 30; i++) { springFrame(s, 2, def, 1000 / 60); xs.push(s.x); }
  expect(xs[0]).toBeCloseTo(0.0452697, 6);
  expect(xs[9]).toBeCloseTo(1.3061734, 6);
  expect(xs[29]).toBeCloseTo(1.9801471, 6);
});

it('порядок: сначала скорость, потом положение (явный Эйлер дал бы 0.0406)', () => {
  const s = { x: 0, v: 0 };
  springFrame(s, 2, def, 1000 / 60);
  expect(s.x).not.toBeCloseTo(0.0406205, 4);
});

it('кадр 8.34 мс — 9 шагов, как кадр 9 мс', () => {
  const a = { x: 0, v: 0 }, b = { x: 0, v: 0 };
  springFrame(a, 1, def, 8.34);
  springFrame(b, 1, def, 9);
  expect(a.x).toBe(b.x);
});

it('ζ: default ≈ 0.997, wobbly ≈ 0.447, масса входит под корень', () => {
  expect(dampingRatio(def)).toBeCloseTo(0.9971, 4);
  expect(dampingRatio(wobbly)).toBeCloseTo(0.4472, 4);
  expect(dampingRatio({ tension: 100, friction: 20, mass: 4 })).toBeCloseTo(0.5, 10);
});

it('перелёт: default — 0, wobbly — 20.6 %', () => {
  expect(maxOvershoot(def, 120)).toBe(0);
  expect(maxOvershoot(wobbly, 120)).toBeCloseTo(0.2060339, 6);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Пружина — это два числа',
        text: 'Положение `x` и скорость `v`. Сила тянет к цели пропорционально расстоянию (`tension`), трение тормозит пропорционально скорости (`friction`), масса делит ускорение. Это закон Гука плюс вязкое трение — то же, что в любом физическом движке.',
      },
      {
        title: 'Единицы react-spring',
        text: 'Время в миллисекундах, скорость — единиц за мс. Поэтому `tension · 1e-6` (на мс²) и `friction · 0.001` (на мс). Кадр режется на шаги по 1 мс: чем мельче шаг, тем точнее и устойчивее простой метод.',
        code: `const steps = Math.ceil(dtMs);
for (let i = 0; i < steps; i++) {
  const a = (-cfg.tension * 1e-6 * (s.x - to) - cfg.friction * 0.001 * s.v) / cfg.mass;
  s.v += a;
  s.x += s.v;
}`,
      },
      {
        title: 'Почему порядок важен',
        text: 'Полунеявный Эйлер (сначала скорость, потом положение по новой скорости) сохраняет энергию колебаний; явный (положение по старой скорости) её «накачивает» и на крупном шаге раскачивает пружину. На первом кадре разница уже видна: 0,0453 против 0,0406.',
      },
      {
        title: 'ceil — и часы пружины спешат',
        text: 'Кадр 16,67 мс — это 17 шагов по 1 мс: пружина за кадр проживает на 2 % больше времени. На 120 Гц (8,33 мс → 9 шагов) — на 8 %. Анимации react-spring на 120-герцовом экране чуть быстрее, чем на 60-герцовом; это видно в `DampViz`.',
      },
      {
        title: 'ζ и перелёт',
        text: '`ζ = friction / (2·√(tension·mass))`. При ζ ≥ 1 колебаний нет (default: 26 / (2·√170) ≈ 0,997 — почти критическое). wobbly: 12 / (2·√180) ≈ 0,447 — перелёт около 20 %.',
      },
    ],
    mistakes: [
      'Шаг в секундах без пересчёта единиц: `tension · (x − to) · dt` с `dt = 0.016` — коэффициенты react-spring рассчитаны на миллисекунды.',
      '`Math.round` вместо `Math.ceil`: 16,67 → 17 одинаково, но 8,34 → 8 вместо 9.',
      'Считать перелёт через `Math.abs(x − 1)` — тогда «недолёт» в начале тоже считается перелётом.',
    ],
  },
  hints: [
    '`Math.ceil(dtMs)` шагов; в каждом — `a`, потом `v += a`, потом `x += v`.',
    '`maxOvershoot`: копите `Math.max(m, s.x − 1)` после каждого кадра, начиная с `m = 0`.',
  ],
});

export const crossfade = exercise({
  id: 'r3f-an-crossfade',
  title: 'Кроссфейд idle ↔ run через useAnimations',
  level: 'M',
  env: 'react',
  starter: `
import { useEffect } from 'react';
import { useAnimations } from '@react-three/drei';
import * as THREE from 'three';

// Клипы — как из glTF, только собраны в коде.
export const clips = [
  new THREE.AnimationClip('idle', 1, [new THREE.NumberKeyframeTrack('.position[y]', [0, 0.5, 1], [0, 0.2, 0])]),
  new THREE.AnimationClip('run', 0.5, [new THREE.NumberKeyframeTrack('.position[x]', [0, 0.5], [0, 1])]),
];

// Hero: при монтировании сразу играет idle (вес 1, без плавного входа).
// moving = true → кроссфейд в run за 0.3 с; moving = false → обратно в idle за 0.3 с.
// actions экспортировать не нужно — тесты читают веса через hero.userData.actions.
export default function Hero({ moving }) {
  const { ref, actions } = useAnimations(clips);
  useEffect(() => {
    actions.idle.play();
  }, []);
  useEffect(() => {
    if (ref.current) ref.current.userData.actions = actions;
  });
  return (
    <group ref={ref} name="hero">
      <mesh />
    </group>
  );
}
`,
  solution: `
import { useEffect, useRef } from 'react';
import { useAnimations } from '@react-three/drei';
import * as THREE from 'three';

export const clips = [
  new THREE.AnimationClip('idle', 1, [new THREE.NumberKeyframeTrack('.position[y]', [0, 0.5, 1], [0, 0.2, 0])]),
  new THREE.AnimationClip('run', 0.5, [new THREE.NumberKeyframeTrack('.position[x]', [0, 0.5], [0, 1])]),
];

const FADE = 0.3;

export default function Hero({ moving }) {
  const { ref, actions } = useAnimations(clips);
  const first = useRef(true);
  useEffect(() => {
    const next = actions[moving ? 'run' : 'idle'];
    const prev = actions[moving ? 'idle' : 'run'];
    if (first.current) {
      first.current = false;
      next.play(); // старт без плавного входа
      return;
    }
    next.reset().fadeIn(FADE).play();
    prev.fadeOut(FADE);
  }, [moving]);
  useEffect(() => {
    if (ref.current) ref.current.userData.actions = actions;
  });
  return (
    <group ref={ref} name="hero">
      <mesh />
    </group>
  );
}
`,
  tests: `
const w = (r, name) => r.get('hero').userData.actions[name].getEffectiveWeight();

it('при монтировании idle сразу с весом 1, run не играет', async () => {
  const r = await renderR3F(<Hero moving={false} />);
  await r.advance(1 / 60);
  expect(w(r, 'idle')).toBe(1);
  expect(r.get('hero').userData.actions.run.isRunning()).toBe(false);
});

it('idle двигает y: через 0,5 с — 0.2', async () => {
  const r = await renderR3F(<Hero moving={false} />);
  await r.advance(1 / 60, 30);
  expect(r.get('hero').position.y).toBeCloseTo(0.2, 4);
});

it('moving: через 0,15 с веса 0.5 и 0.5, через 0,3 с — run 1, idle 0', async () => {
  const r = await renderR3F(<Hero moving={false} />);
  await r.advance(1 / 60, 30);
  await r.rerender(<Hero moving />);
  await r.advance(1 / 60, 9);
  expect(w(r, 'run')).toBeCloseTo(0.5, 2);
  expect(w(r, 'idle')).toBeCloseTo(0.5, 2);
  await r.advance(1 / 60, 9);
  expect(w(r, 'run')).toBeCloseTo(1, 5);
  expect(w(r, 'idle')).toBeCloseTo(0, 5);
});

it('обратно в idle: тоже за 0,3 с, run начинается с начала при следующем беге', async () => {
  const r = await renderR3F(<Hero moving={false} />);
  await r.advance(1 / 60, 6);
  await r.rerender(<Hero moving />);
  await r.advance(1 / 60, 30);
  await r.rerender(<Hero moving={false} />);
  await r.advance(1 / 60, 18);
  expect(w(r, 'idle')).toBeCloseTo(1, 5);
  expect(w(r, 'run')).toBeCloseTo(0, 5);
  await r.rerender(<Hero moving />);
  await r.advance(1 / 60);
  expect(r.get('hero').userData.actions.run.time).toBeCloseTo(1 / 60, 4);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что даёт useAnimations',
        text: 'Хук drei создаёт один `AnimationMixer` на компонент, в `useFrame` зовёт `mixer.update(delta)` и отдаёт `actions` — ленивые геттеры: `actions.run` создаёт `AnimationAction` при первом обращении (`mixer.clipAction(clip, root)`). Корень — объект из `ref`, дорожки ищутся в нём по именам.',
      },
      {
        title: 'Вес и плавность',
        text: 'Каждое действие имеет вес 0…1, смеситель складывает дорожки с весами. `fadeIn(0.3)` — вес 0 → 1 за 0,3 с, `fadeOut(0.3)` — 1 → 0; линейно, поэтому на середине оба 0,5. Когда `fadeOut` доходит до 0, three выключает действие (`enabled = false`).',
      },
      {
        title: 'reset перед fadeIn',
        text: 'Выключенное действие само не вернётся: `reset()` включает его, ставит время в 0 и снимает старые затухания. Поэтому бег каждый раз начинается с первого кадра клипа.',
        code: `next.reset().fadeIn(FADE).play();
prev.fadeOut(FADE);`,
      },
      {
        title: 'Первый запуск — без затухания',
        text: 'При монтировании никого «до» нет: если сделать `fadeIn`, герой 0,3 с стоит в позе по умолчанию. Флажок в `useRef` отличает первый эффект от остальных.',
      },
    ],
    mistakes: [
      'Без `reset()`: второй переход в бег не работает — действие выключено после `fadeOut`.',
      'Переключить туда-обратно быстрее 0,3 с: `reset().fadeIn` снова начинает с веса 0 — у недоигравшего idle вес прыгает с 0,6 до 0. Мягче — `crossFadeTo` от текущего действия или `fadeIn` без `reset`, если действие ещё включено.',
      'Звать `mixer.update` в своём `useFrame` в добавок к хуку — анимация пойдёт вдвое быстрее.',
    ],
  },
  hints: [
    'Эффект с зависимостью `[moving]`: следующее действие `reset().fadeIn(0.3).play()`, предыдущее — `fadeOut(0.3)`.',
    'Первый запуск отличите флажком в `useRef` и сделайте просто `play()`.',
  ],
});

export const scrubTimeline = exercise({
  id: 'r3f-an-scrub-timeline',
  title: 'GSAP-таймлайн, прогресс которого догоняет пропс',
  level: 'M',
  env: 'react',
  starter: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { easing } from 'maath';

gsap.registerPlugin(useGSAP); // хук и код — на одном экземпляре gsap (так советует документация @gsap/react)

// Сцена показа товара: progress (0…1) приходит от прокрутки страницы.
// 1) Один раз построить ПАУЗНУТЫЙ таймлайн: position.x 0 → 4 за 1 с, затем rotation.y 0 → π за 1 с,
//    ease: 'none'.
// 2) Каждый кадр прогресс таймлайна плавно догоняет пропс: easing.damp(..., 0.2, delta) из maath,
//    затем tl.progress(сглаженное).
// 3) При размонтировании таймлайн убивается (useGSAP делает это сам, если строить внутри него).
export default function Product({ progress }) {
  const ref = useRef(null);
  useFrame(() => {
    gsap.to(ref.current.position, { x: progress * 4, duration: 0.2 });
  });
  return <mesh ref={ref} name="product" />;
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { easing } from 'maath';

gsap.registerPlugin(useGSAP); // хук и код — на одном экземпляре gsap (так советует документация @gsap/react)

export default function Product({ progress }) {
  const ref = useRef(null);
  const tl = useRef(null);
  const p = useRef({ v: 0 });
  useGSAP(() => {
    tl.current = gsap
      .timeline({ paused: true, defaults: { ease: 'none', duration: 1 } })
      .to(ref.current.position, { x: 4 })
      .to(ref.current.rotation, { y: Math.PI });
  });
  useFrame((_, delta) => {
    easing.damp(p.current, 'v', progress, 0.2, delta);
    tl.current.progress(p.current.v);
  });
  return <mesh ref={ref} name="product" />;
}
`,
  tests: `
import gsap from 'gsap';

it('progress 1: через 2 с x = 4 и поворот π', async () => {
  const r = await renderR3F(<Product progress={0} />);
  await r.rerender(<Product progress={1} />);
  await r.advance(1 / 60, 120);
  expect(r.get('product').position.x).toBeCloseTo(4, 5);
  expect(r.get('product').rotation.y).toBeCloseTo(Math.PI, 4);
});

it('progress 0.25: x = 2, поворота ещё нет', async () => {
  const r = await renderR3F(<Product progress={0.25} />);
  await r.advance(1 / 60, 120);
  expect(r.get('product').position.x).toBeCloseTo(2, 5);
  expect(r.get('product').rotation.y).toBe(0);
});

it('без рывка: в первом кадре после смены progress — меньше 0.1 по x', async () => {
  const r = await renderR3F(<Product progress={0} />);
  await r.rerender(<Product progress={1} />);
  await r.advance(1 / 60);
  const x = r.get('product').position.x;
  expect(x).toBeGreaterThan(0);
  expect(x).toBeLessThan(0.1);
});

it('таймлайн один: ни кадры, ни ререндеры не создают твинов; после размонтирования — убит', async () => {
  const count = () => gsap.globalTimeline.getChildren(false, true, true).length;
  const before = count();
  const r = await renderR3F(<Product progress={0.5} />);
  const mounted = count();
  expect(mounted).toBe(before + 1);
  for (let i = 0; i < 5; i++) {
    await r.rerender(<Product progress={0.1 * i} />);
    await r.advance(1 / 60, 3);
  }
  expect(count()).toBe(mounted);
  await r.unmount();
  expect(count()).toBe(before);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что не так в заготовке',
        text: '`gsap.to` в `useFrame` создаёт новый твин 60 раз в секунду: тысячи твинов на минуту, они дерутся за одно поле, а «прогресса» нет вовсе. Таймлайн — описание движения, его строят один раз.',
      },
      {
        title: 'Таймлайн по полям three',
        text: 'GSAP анимирует любые числовые поля объекта: `ref.current.position` — объект `Vector3` с полями `x, y, z`. Таймлайн на паузе — это функция «прогресс → состояние»: `tl.progress(0.75)` мгновенно ставит всё, что должно быть в 75 % (здесь x = 4 и поворот π/2).',
        code: `tl.current = gsap
  .timeline({ paused: true, defaults: { ease: 'none', duration: 1 } })
  .to(ref.current.position, { x: 4 })
  .to(ref.current.rotation, { y: Math.PI });`,
      },
      {
        title: 'useGSAP',
        text: 'Хук из `@gsap/react` (34/04) запускает функцию в layout-эффекте (рефы уже заполнены) внутри `gsap.context` и при размонтировании делает `revert()` — твины убиты, поля возвращены. В `StrictMode` двойной эффект не оставляет двух таймлайнов.',
      },
      {
        title: 'registerPlugin(useGSAP)',
        text: 'Строка из документации `@gsap/react`: она передаёт хуку тот экземпляр `gsap`, которым пользуется ваш код. Без неё, если сборщик подтянул две копии gsap (ESM и CommonJS — так бывает в Node и в некоторых сборках), контекст хука не видит ваших твинов и при размонтировании ничего не убивает. Тест «после размонтирования — убит» без этой строки падает.',
      },
      {
        title: 'Прогресс догоняет — scrub',
        text: 'Прокрутка дёргается рывками; если ставить `progress` напрямую, сцена дёргается тоже. Сглаженный прогресс в рефе догоняет пропс через `damp` из maath, а таймлайн просто «прокручивается» к нему каждый кадр. Это то же, что `scrub: 0.5` в ScrollTrigger (34/10), только часы — R3F.',
        code: `useFrame((_, delta) => {
  easing.damp(p.current, 'v', progress, 0.2, delta);
  tl.current.progress(p.current.v);
});`,
      },
    ],
    mistakes: [
      'Строить таймлайн в теле компонента — каждый рендер новый таймлайн.',
      'Не написать `gsap.registerPlugin(useGSAP)`: при двух копиях gsap таймлайн переживает размонтирование.',
      'Забыть `paused: true` — таймлайн сам проиграется за 2 с по часам GSAP, а `progress()` из кадра будет с ним спорить.',
      '`useEffect` вместо `useGSAP`/`useLayoutEffect` без очистки: при размонтировании твин живёт и пишет в освобождённый объект.',
    ],
  },
  hints: [
    'Внутри `useGSAP(() => { … })`: `gsap.timeline({ paused: true, defaults: { ease: \'none\', duration: 1 } })` и два `.to`.',
    'Сглаженный прогресс — `useRef({ v: 0 })`, `easing.damp(p.current, \'v\', progress, 0.2, delta)`.',
  ],
});

export const useDamp3Task = exercise({
  id: 'r3f-an-use-damp3',
  title: '🔧 useDamp3 — плавное «едь туда» для любого объекта',
  level: 'S',
  env: 'react',
  starter: `
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { easing } from 'maath';

// useDamp3(ref, target, smoothTime = 0.25):
//  - каждый кадр ведёт ref.current.position к target ([x, y, z]) через easing.damp3 из maath;
//  - новый массив с теми же числами на ререндере ничего не сбрасывает;
//  - работает и в <Canvas frameloop="demand">: пока объект едет — просит следующий кадр
//    (damp3 возвращает true, пока движется), а при смене цели будит цикл сам;
//  - в кадре лучше не создавать объектов: damp3 сам принимает массив [x, y, z].
export function useDamp3(ref, target, smoothTime = 0.25) {
  useFrame((_, delta) => {
    ref.current.position.set(...target);
  });
}

export default function Marker({ to }) {
  const ref = useRef(null);
  useDamp3(ref, to);
  return <mesh ref={ref} name="marker" />;
}
`,
  solution: `
import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { easing } from 'maath';

export function useDamp3(ref, target, smoothTime = 0.25) {
  const invalidate = useThree((s) => s.invalidate);
  const goal = useRef(target);
  goal.current = target; // самое свежее значение — без переподписки
  const st = useRef(smoothTime);
  st.current = smoothTime;
  const [x, y, z] = target;
  useEffect(() => {
    invalidate(); // цель изменилась — разбудить цикл в demand
  }, [x, y, z, invalidate]);
  useFrame((state, delta) => {
    const moving = easing.damp3(ref.current.position, goal.current, st.current, delta);
    if (moving) state.invalidate();
  });
}

export default function Marker({ to }) {
  const ref = useRef(null);
  useDamp3(ref, to);
  return <mesh ref={ref} name="marker" />;
}
`,
  tests: `
it('0 → [4, 0, 0] за 60 кадров — 3.98779, как у maath', async () => {
  const r = await renderR3F(<Marker to={[4, 0, 0]} />);
  await r.advance(1 / 60, 60);
  expect(r.get('marker').position.x).toBeCloseTo(3.98779128, 6);
});

it('новый массив с теми же числами не сбрасывает движение', async () => {
  const a = await renderR3F(<Marker to={[4, 2, 0]} />);
  await a.advance(1 / 60, 10);
  for (let i = 0; i < 5; i++) await a.rerender(<Marker to={[4, 2, 0]} />);
  await a.advance(1 / 60, 10);
  const xa = a.get('marker').position.clone();
  await a.unmount();
  const b = await renderR3F(<Marker to={[4, 2, 0]} />);
  await b.advance(1 / 60, 20);
  expect(xa.x).toBeCloseTo(b.get('marker').position.x, 10);
  expect(xa.y).toBeCloseTo(b.get('marker').position.y, 10);
});

it('смена цели на лету — скорость сохраняется (без остановки)', async () => {
  const r = await renderR3F(<Marker to={[4, 0, 0]} />);
  await r.advance(1 / 60, 10);
  const x10 = r.get('marker').position.x;
  await r.rerender(<Marker to={[4, 3, 0]} />);
  await r.advance(1 / 60);
  expect(r.get('marker').position.x).toBeGreaterThan(x10); // по x едет дальше
  expect(r.get('marker').position.y).toBeGreaterThan(0);
});

it('demand: кадры идут, пока едет, и прекращаются, когда приехал', async () => {
  const wait = (ms) => new Promise((res) => setTimeout(res, ms));
  const r = await renderR3F(<Marker to={[0, 0, 0]} />, { frameloop: 'demand' });
  await act(async () => { await wait(100); });
  const idle = r.renders();
  await r.rerender(<Marker to={[1, 0, 0]} />);
  await act(async () => { await wait(1200); });
  const moved = r.renders();
  expect(moved - idle).toBeGreaterThan(10);
  expect(r.get('marker').position.x).toBe(1);
  await act(async () => { await wait(200); });
  expect(r.renders()).toBe(moved);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что делает хук',
        text: 'Обёртка над `easing.damp3` для частого случая «объект едет к точке, точка меняется пропсом». Скорость maath хранит прямо на `position` (`position.__damp`), так что состояние переживает ререндеры без `useRef`.',
      },
      {
        title: 'Свежая цель без переподписки',
        text: 'Колбэк `useFrame` подписывается один раз. Чтобы он видел новую цель, кладём её в реф на каждом рендере. Массив `[4, 2, 0]` каждый раз новый — но мы его только читаем, ничего не сбрасываем.',
        code: `const goal = useRef(target);
goal.current = target;`,
      },
      {
        title: 'demand: просить кадр, пока едем',
        text: '`damp3` возвращает `true`, пока хоть одна ось не защёлкнулась в цель. Пока так — `invalidate()`: R3F нарисует ещё кадр. Защёлкнулось — перестаём просить, цикл засыпает (41/02).',
        code: `useFrame((state, delta) => {
  if (easing.damp3(ref.current.position, goal.current, st.current, delta)) state.invalidate();
});`,
      },
      {
        title: 'Разбудить при новой цели',
        text: 'В `demand` спящий цикл не зовёт `useFrame`, а ререндер с новым `to` не меняет пропсов меша — R3F сам кадр не попросит. Эффект с зависимостями-**числами** `[x, y, z]` будит цикл только при настоящей смене (с массивом в зависимостях он срабатывал бы на каждом рендере).',
        code: `const [x, y, z] = target;
useEffect(() => { invalidate(); }, [x, y, z, invalidate]);`,
      },
    ],
    mistakes: [
      '`position.set(...target)` — телепорт без сглаживания; `new THREE.Vector3(...target)` в кадре — мусор для сборщика 60 раз в секунду (damp3 принимает массив сам).',
      'В `demand` звать `invalidate()` каждый кадр без условия — цикл не засыпает никогда, «demand» превращается в «always».',
      'Зависимость эффекта `[target]` — новый массив на каждом рендере, лишние пробуждения (не страшно, но бессмысленно).',
    ],
  },
  hints: [
    '`useFrame((state, delta) => { if (easing.damp3(ref.current.position, goal.current, st.current, delta)) state.invalidate(); })`.',
    'Будильник: `const [x, y, z] = target; useEffect(() => invalidate(), [x, y, z])`, где `invalidate` из `useThree`.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const lerpQuiz = quiz({
  id: 'r3f-an-lerp-quiz',
  level: 'M',
  question: 'Коллега «починил» зависимость от частоты: `x += (goal − x) * 6 * delta`. Что верно? (несколько ответов)',
  options: [
    {
      text: 'На обычных 60 и 144 Гц получилось почти то же, что `1 − e^(−6·delta)`',
      correct: true,
      explain: 'При малом `6·delta` (0,1 и 0,042) `1 − e^(−k) ≈ k`: за 0,5 с 95,8 % против 95,0 % на 60 Гц.',
    },
    {
      text: 'При кадре длиннее 1/6 с множитель больше 1 — перелёт цели, а при кадре длиннее 1/3 с — колебания с ростом',
      correct: true,
      explain: 'После паузы вкладки или на тормозящем телефоне `6 · 0.25 = 1.5`: значение перепрыгивает цель на 50 %. `1 − e^(−6·0.25) = 0.78` — без перелёта при любом `delta`.',
    },
    {
      text: 'Это ровно `THREE.MathUtils.damp(x, goal, 6, delta)`',
      explain: 'Нет: `damp` считает `1 − e^(−λ·dt)`. Линейная версия — только первое приближение экспоненты.',
    },
    {
      text: '`Math.min(delta, 0.1)` из 41/02 полностью спасает',
      explain: 'Ограничивает множитель 0,6 — перелёта нет, но на 10 Гц движение уже заметно отличается от экспоненты (60 % против 45 % за кадр).',
    },
  ],
});

export const dampQuiz = quiz({
  id: 'r3f-an-damp-quiz',
  level: 'S',
  question: 'Курсор водит «магнит»: цель меняется каждый кадр. Почему `easing.damp3` из maath выглядит мягче, чем `position.lerp(goal, 1 − e^(−λ·delta))`?',
  options: [
    {
      text: 'У damp3 есть скорость: при смене цели она меняется постепенно, а у экспоненты скорость мгновенно становится «остаток × λ»',
      correct: true,
      explain: 'Это SmoothDamp — критически задемпфированная пружина. Во вкладке «Цель сдвинулась» в DampViz у экспоненты скачок скорости в одном кадре, у damp — плавный поворот.',
    },
    {
      text: 'damp3 считает в линейном пространстве, а lerp — в sRGB',
      explain: 'Это про `dampC` и цвета (раздел про maath), к позициям отношения не имеет.',
    },
    {
      text: 'damp3 вызывает invalidate сам',
      explain: 'Нет: он только возвращает `true`, пока движется. Звать `invalidate` — ваша работа.',
    },
    {
      text: 'damp3 зависит от частоты кадров, поэтому сглаживает сильнее',
      explain: 'Наоборот: при 30, 60 и 144 Гц числа совпадают до третьего знака (0,9081 / 0,9079 / 0,9081 за 0,5 с).',
    },
  ],
});

export const springQuiz = quiz({
  id: 'r3f-an-spring-quiz',
  level: 'M',
  question: 'Какие пружины react-spring перелетят цель? `ζ = friction / (2·√(tension·mass))`. (несколько ответов)',
  options: [
    { text: '`{ tension: 170, friction: 26 }` (default)', explain: 'ζ = 26 / (2·√170) = 0,997 — на границе, перелёта нет (запуском — 0 %).' },
    { text: '`{ tension: 180, friction: 12 }` (wobbly)', correct: true, explain: 'ζ = 0,447 — перелёт 20,6 %.' },
    { text: '`{ tension: 280, friction: 60 }` (slow)', explain: 'ζ = 1,79 — передемпфирована: ползёт без перелёта.' },
    {
      text: '`{ tension: 170, friction: 26, mass: 4 }`',
      correct: true,
      explain: 'Масса под корнем: ζ = 26 / (2·√680) = 0,5 — тяжёлое тело с тем же трением раскачивается.',
    },
  ],
});

export const tickerQuiz = quiz({
  id: 'r3f-an-ticker-quiz',
  level: 'M',
  question: '`<Canvas frameloop="demand">`, по клику — `gsap.to(ref.current.position, { x: 3, duration: 1 })`. Куб на экране прыгает в конец через секунду или не двигается вовсе. Почему и как починить? (несколько ответов)',
  options: [
    {
      text: 'GSAP меняет поле на своих часах, а R3F в demand не рисует, пока его не попросят',
      correct: true,
      explain: 'Мутация поля — не пропс, R3F о ней не знает. Последний кадр рисуется только когда что-то ещё вызовет invalidate.',
    },
    {
      text: 'Добавить `onUpdate: () => invalidate()` в твин (invalidate из useThree)',
      correct: true,
      explain: 'Каждый тик GSAP просит кадр. Так делают и @react-spring/three (onDemand → invalidate), и drei-контролы.',
    },
    {
      text: 'Вести GSAP от часов R3F: убрать `gsap.updateRoot` из `gsap.ticker` и звать `gsap.updateRoot(clock.elapsedTime)` в useFrame',
      explain: 'Так GSAP и R3F живут на одних часах — удобно для advance и записи видео, но в demand useFrame тоже не вызывается без invalidate: проблема та же.',
    },
    {
      text: 'Заменить gsap.to на setState с позицией',
      explain: 'Сработает (пропс → applyProps → invalidate), но это рендер React на каждый кадр анимации — то, от чего уходили в 41/07.',
    },
  ],
});
