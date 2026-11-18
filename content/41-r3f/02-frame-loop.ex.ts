import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const loopLive = playground({
  id: 'r3f-fl-loop-live',
  env: 'react',
  title: 'frameloop вживую: always против demand, счётчик кадров',
  code: `
import { useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';

// Счётчик нарисованных кадров: addAfterEffect не нужен — достаточно useFrame с priority 0,
// он вызывается ровно в тех кадрах, где R3F рисует.
function FrameCounter({ onFrame }) {
  useFrame(() => onFrame());
  return null;
}

function Box() {
  const ref = useRef(null);
  const target = useRef(0);       // куда повернуть (радианы)
  const invalidate = useThree((s) => s.invalidate);
  useFrame((state, delta) => {
    const r = ref.current.rotation;
    const d = Math.min(delta, 0.1);
    // Плавно доворачиваем к цели: доля пути за кадр не зависит от частоты кадров.
    r.y += (target.current - r.y) * (1 - Math.exp(-8 * d));
    // В demand анимация сама просит следующий кадр, пока не доехала.
    if (Math.abs(target.current - r.y) > 0.001) state.invalidate();
  });
  return (
    <mesh
      ref={ref}
      onClick={() => {
        target.current += Math.PI / 2;
        invalidate(); // клик — событие вне кадра: попросить первый кадр анимации
      }}
    >
      <boxGeometry args={[1.6, 1.6, 1.6]} />
      <meshNormalMaterial />
    </mesh>
  );
}

export default function App() {
  const [mode, setMode] = useState('demand');
  const frames = useRef(0);
  const label = useRef(null);
  const onFrame = () => {
    frames.current++;
    if (label.current) label.current.textContent = String(frames.current);
  };
  return (
    <div style={{ height: 320, position: 'relative', background: '#111' }}>
      <Canvas frameloop={mode}>
        <FrameCounter onFrame={onFrame} />
        <Box />
      </Canvas>
      <div style={{ position: 'absolute', top: 8, left: 8, color: '#fff', font: '13px sans-serif' }}>
        <button onClick={() => setMode(mode === 'always' ? 'demand' : 'always')}>frameloop: {mode}</button>
        {' '}кадров нарисовано: <b ref={label}>0</b>
        <div style={{ opacity: 0.7, marginTop: 4 }}>Кликните по кубу. В demand счётчик стоит, пока куб не движется.</div>
      </div>
    </div>
  );
}
`,
});

export const manualRender = playground({
  id: 'r3f-fl-manual-render',
  env: 'react',
  title: 'priority 1: рендер вручную — сцена и HUD в два прохода',
  code: `
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, createPortal } from '@react-three/fiber';

function Spinner() {
  const ref = useRef(null);
  useFrame((_, delta) => (ref.current.rotation.y += delta));
  return (
    <mesh ref={ref}>
      <torusKnotGeometry args={[1, 0.3, 128, 16]} />
      <meshNormalMaterial />
    </mesh>
  );
}

// HUD — отдельная сцена с ортографической камерой поверх основной.
// useFrame с priority 1 «забирает» рендер: R3F больше не вызывает gl.render сам — рисуем оба прохода здесь.
function Hud() {
  const hudScene = useMemo(() => new THREE.Scene(), []);
  const hudCamera = useMemo(() => {
    const c = new THREE.OrthographicCamera(-2, 2, 1, -1, 0.1, 10);
    c.position.z = 5;
    return c;
  }, []);
  const bar = useRef(null);
  useFrame(({ gl, scene, camera, clock }) => {
    bar.current.scale.x = 0.5 + 0.5 * Math.sin(clock.elapsedTime * 2);
    gl.autoClear = true;
    gl.render(scene, camera);       // 1-й проход: основная сцена
    gl.autoClear = false;
    gl.clearDepth();
    gl.render(hudScene, hudCamera); // 2-й проход: HUD поверх, без очистки цвета
  }, 1);
  return createPortal(
    <mesh ref={bar} position={[0, -0.8, 0]}>
      <planeGeometry args={[3, 0.12]} />
      <meshBasicMaterial color="orange" />
    </mesh>,
    hudScene,
  );
}

export default function App() {
  return (
    <div style={{ height: 300, background: '#111' }}>
      <Canvas>
        <Spinner />
        <Hud />
      </Canvas>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const orbitByTime = exercise({
  id: 'r3f-fl-orbit-by-time',
  title: 'Орбита от времени, а не от числа кадров',
  level: 'J',
  env: 'react',
  starter: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

// Планета "planet" летит по кругу радиуса radius (по умолчанию 3) в плоскости XZ вокруг начала координат:
//   x = radius · cos(speed · t),  y = 0,  z = radius · sin(speed · t),
// где t — время часов R3F в секундах (state.clock.elapsedTime), speed — радиан в секунду (по умолчанию 1).
// Положение должно зависеть только от времени: 60 кадров по 1/60 с и 2 кадра по 0,5 с — одна и та же точка.
export default function Orbit({ radius = 3, speed = 1 }) {
  const ref = useRef(null);
  const angle = useRef(0);
  useFrame(() => {
    angle.current += 0.02;
    ref.current.position.set(radius * Math.cos(angle.current), 0, radius * Math.sin(angle.current));
  });
  return (
    <mesh name="planet" ref={ref}>
      <sphereGeometry args={[0.3]} />
      <meshBasicMaterial />
    </mesh>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

export default function Orbit({ radius = 3, speed = 1 }) {
  const ref = useRef(null);
  useFrame((state) => {
    const a = speed * state.clock.elapsedTime;
    ref.current.position.set(radius * Math.cos(a), 0, radius * Math.sin(a));
  });
  return (
    <mesh name="planet" ref={ref}>
      <sphereGeometry args={[0.3]} />
      <meshBasicMaterial />
    </mesh>
  );
}
`,
  tests: `
const at = (p) => [p.x, p.y, p.z];
it('60 кадров по 1/60 с: точка через 1 с', async () => {
  const r = await renderR3F(<Orbit />);
  await r.advance(1 / 60, 60);
  const p = r.get('planet').position;
  expect(p.x).toBeCloseTo(3 * Math.cos(1), 5);
  expect(p.z).toBeCloseTo(3 * Math.sin(1), 5);
  expect(p.y).toBe(0);
});

it('2 кадра по 0,5 с — та же точка', async () => {
  const r = await renderR3F(<Orbit />);
  await r.advance(0.5, 2);
  const p = r.get('planet').position;
  expect(p.x).toBeCloseTo(3 * Math.cos(1), 5);
  expect(p.z).toBeCloseTo(3 * Math.sin(1), 5);
});

it('radius и speed: radius 1, speed 2, t = 0,75 с', async () => {
  const r = await renderR3F(<Orbit radius={1} speed={2} />);
  await r.advance([0.25, 0.5]);
  const p = r.get('planet').position;
  expect(p.x).toBeCloseTo(Math.cos(1.5), 5);
  expect(p.z).toBeCloseTo(Math.sin(1.5), 5);
});

it('новый radius из пропсов виден со следующего кадра', async () => {
  const r = await renderR3F(<Orbit />);
  await r.advance(0.5);
  await r.rerender(<Orbit radius={5} />);
  await r.advance(0.5);
  const p = r.get('planet').position;
  expect(Math.hypot(p.x, p.z)).toBeCloseTo(5, 5);
  expect(p.x).toBeCloseTo(5 * Math.cos(1), 5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что не так', text: 'Угол растёт на `0.02` за **кадр**: при 60 к/с планета делает оборот за 5,2 с, при 144 к/с — за 2,2 с. И после рывка (кадр 0,5 с) она не «догоняет» время.' },
      {
        title: 'Абсолютное время',
        text: 'Положение на орбите — функция времени, а не накопленная сумма. `state.clock.elapsedTime` — секунды часов R3F с начала; угол = `speed · t`. Накапливать нечего — ошибки округления не копятся.',
        code: `useFrame((state) => {\n  const a = speed * state.clock.elapsedTime;\n  ref.current.position.set(radius * Math.cos(a), 0, radius * Math.sin(a));\n});`,
      },
      { title: 'Пропсы внутри useFrame', text: '`useFrame` хранит последнюю версию колбэка (R3F кладёт её в ref при каждом рендере), поэтому новый `radius` из пропсов виден со следующего кадра — без зависимостей и пересоздания подписки.' },
      { title: 'Когда нужен delta, а когда время', text: 'Если движение — функция времени (орбита, качание `sin`), берите `elapsedTime`. Если состояние накапливается и зависит от прошлого (скорость меняется, есть столкновения), — `+= v · delta`.' },
    ],
    mistakes: [
      'Прибавлять константу за кадр — скорость зависит от монитора.',
      '`angle += speed * state.clock.elapsedTime` — прибавка растёт со временем, планета разгоняется.',
      'Хранить угол в `useState` — ререндер 60 раз в секунду.',
    ],
  },
  hints: ['`useFrame((state) => …)`: `state.clock.elapsedTime` — секунды.', 'Угол = speed · elapsedTime, накапливать не нужно.'],
});

export const priorityOrder = exercise({
  id: 'r3f-fl-priority-order',
  title: 'Дрон отстаёт на кадр: порядок useFrame',
  level: 'M',
  env: 'react',
  starter: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

// Цель "target" едет по X со скоростью 2 ед/с. Дрон "drone" должен висеть ровно над ней:
//   drone.x = target.x,  drone.y = target.y + 2 — в КАЖДОМ кадре, без отставания.
// Сейчас дрон отстаёт на один кадр. Порядок компонентов в JSX менять нельзя (так устроена вёрстка сцены),
// и R3F должен по-прежнему рисовать каждый кадр сам.

function Drone() {
  const ref = useRef(null);
  useFrame((state) => {
    const t = state.scene.getObjectByName('target');
    ref.current.position.set(t.position.x, t.position.y + 2, 0);
  });
  return (
    <mesh name="drone" ref={ref}>
      <boxGeometry args={[0.5, 0.2, 0.5]} />
    </mesh>
  );
}

function Target() {
  const ref = useRef(null);
  useFrame((state, delta) => {
    ref.current.position.x += 2 * delta;
  });
  return (
    <mesh name="target" ref={ref}>
      <sphereGeometry args={[0.3]} />
    </mesh>
  );
}

export default function Scene() {
  return (
    <>
      <Drone />
      <Target />
    </>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

function Drone() {
  const ref = useRef(null);
  useFrame((state) => {
    const t = state.scene.getObjectByName('target');
    ref.current.position.set(t.position.x, t.position.y + 2, 0);
  });
  return (
    <mesh name="drone" ref={ref}>
      <boxGeometry args={[0.5, 0.2, 0.5]} />
    </mesh>
  );
}

function Target() {
  const ref = useRef(null);
  // Отрицательный приоритет: раньше всех с priority 0 и не отключает рендер R3F.
  useFrame((state, delta) => {
    ref.current.position.x += 2 * delta;
  }, -1);
  return (
    <mesh name="target" ref={ref}>
      <sphereGeometry args={[0.3]} />
    </mesh>
  );
}

export default function Scene() {
  return (
    <>
      <Drone />
      <Target />
    </>
  );
}
`,
  tests: `
it('после каждого кадра дрон ровно над целью', async () => {
  const r = await renderR3F(<Scene />);
  for (const dt of [1 / 60, 0.1, 0.25]) {
    await r.advance(dt);
    expect(r.get('drone').position.x).toBeCloseTo(r.get('target').position.x, 9);
    expect(r.get('drone').position.y).toBeCloseTo(2, 9);
  }
  expect(r.get('target').position.x).toBeCloseTo(2 * (1 / 60 + 0.35), 9);
});

it('R3F по-прежнему рисует каждый кадр сам', async () => {
  const r = await renderR3F(<Scene />);
  await r.advance(1 / 60, 5);
  expect(r.renders()).toBe(5);
});

it('порядок в JSX не изменён: дрон в графе раньше цели', async () => {
  const r = await renderR3F(<Scene />);
  const names = r.scene.children.map((o) => o.name);
  expect(names.indexOf('drone')).toBeLessThan(names.indexOf('target'));
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему отставание', text: 'У обоих `useFrame` приоритет 0. При равном приоритете R3F вызывает подписчиков в порядке подписки, а подписка — в `useLayoutEffect`, то есть в порядке монтирования: `Drone` раньше `Target`. Дрон читает позицию цели, которую та сдвинет только через мгновение, — прошлого кадра.' },
      { title: 'Приоритет', text: 'Второй аргумент `useFrame(cb, priority)`: список подписчиков отсортирован по возрастанию. Отрицательный приоритет у цели — она вызывается раньше всех с 0.', code: `useFrame((state, delta) => {\n  ref.current.position.x += 2 * delta;\n}, -1);` },
      { title: 'Почему не priority 1 у дрона', text: 'Любой `useFrame` с приоритетом больше нуля увеличивает `internal.priority`, а пока он больше нуля, R3F **не вызывает** `gl.render` сам: считается, что рендер вы взяли на себя (композер, два прохода). Дрон встал бы на место, а экран — почернел: тест «рисует каждый кадр» это ловит.' },
    ],
    mistakes: [
      '`useFrame(cb, 1)` у дрона — порядок верный, но рендер R3F выключен: чёрный экран.',
      'Переставить компоненты в JSX — работает, но порядок монтирования хрупкий: условный рендер или Suspense его поменяют.',
      'Копировать позицию в `useEffect` — эффект не вызывается каждый кадр.',
    ],
  },
  hints: ['Порядок вызова при равном приоритете — порядок подписки (монтирования).', 'Приоритет может быть отрицательным; положительный выключает автоматический рендер.'],
});

export const demandForgot = exercise({
  id: 'r3f-fl-demand-forgot',
  title: '🐞 frameloop="demand": клик есть, картинки нет',
  level: 'M',
  env: 'react',
  starter: `
import { useCallback, useEffect, useRef } from 'react';

// Сцена работает с frameloop="demand": кадр рисуется, только когда его попросили.
// Клик по кубу "box" выделяет его (scale 1.5, повторный клик — обратно 1), пропс tint красит материал.
// Оба изменения сделаны мутациями — и на экране их не видно: новый кадр не рисуется.
// Почини, не переходя на frameloop="always" и не рисуя кадры, когда ничего не меняется.

export default function Picker({ tint = 'white' }) {
  const ref = useRef(null);
  const selected = useRef(false);

  useEffect(() => {
    ref.current.material.color.set(tint);
  }, [tint]);

  const onClick = useCallback(() => {
    selected.current = !selected.current;
    ref.current.scale.setScalar(selected.current ? 1.5 : 1);
  }, []);

  return (
    <mesh name="box" ref={ref} onClick={onClick}>
      <boxGeometry args={[2, 2, 2]} />
      <meshBasicMaterial />
    </mesh>
  );
}
`,
  solution: `
import { useCallback, useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';

export default function Picker({ tint = 'white' }) {
  const ref = useRef(null);
  const selected = useRef(false);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => {
    ref.current.material.color.set(tint);
    invalidate();
  }, [tint, invalidate]);

  const onClick = useCallback(() => {
    selected.current = !selected.current;
    ref.current.scale.setScalar(selected.current ? 1.5 : 1);
    invalidate();
  }, [invalidate]);

  return (
    <mesh name="box" ref={ref} onClick={onClick}>
      <boxGeometry args={[2, 2, 2]} />
      <meshBasicMaterial />
    </mesh>
  );
}
`,
  tests: `
const wait = (ms) => new Promise((res) => setTimeout(res, ms));
const settle = () => act(async () => { await wait(50); });
const click = async (r) => {
  await r.pointer('pointermove', 150, 75);
  await r.pointer('pointerdown', 150, 75);
  await r.pointer('pointerup', 150, 75);
  await r.pointer('click', 150, 75);
};

it('клик по кубу: scale 1.5 и новый кадр', async () => {
  const r = await renderR3F(<Picker />, { frameloop: 'demand' });
  await settle();
  const before = r.renders();
  await click(r);
  await settle();
  expect(r.get('box').scale.x).toBe(1.5);
  expect(r.renders()).toBeGreaterThan(before);
});

it('повторный клик: обратно 1 и снова кадр', async () => {
  const r = await renderR3F(<Picker />, { frameloop: 'demand' });
  await settle();
  await click(r);
  await settle();
  const before = r.renders();
  await click(r);
  await settle();
  expect(r.get('box').scale.x).toBe(1);
  expect(r.renders()).toBeGreaterThan(before);
});

it('смена tint: цвет и новый кадр', async () => {
  const r = await renderR3F(<Picker />, { frameloop: 'demand' });
  await settle();
  const before = r.renders();
  await r.rerender(<Picker tint="red" />);
  await settle();
  expect(r.get('box').material.color.getHexString()).toBe('ff0000');
  expect(r.renders()).toBeGreaterThan(before);
});

it('без изменений кадры не рисуются, режим остался demand', async () => {
  const r = await renderR3F(<Picker />, { frameloop: 'demand' });
  await settle();
  await click(r);
  await settle();
  const before = r.renders();
  await act(async () => { await wait(120); });
  expect(r.renders()).toBe(before);
  expect(r.getState().frameloop).toBe('demand');
});
`,
  walkthrough: {
    steps: [
      { title: 'Как работает demand', text: 'В `frameloop="demand"` цикл R3F спит, пока кто-то не вызовет `invalidate()`: он ставит `internal.frames = 1` и запрашивает `requestAnimationFrame`. Кадр рисуется, счётчик уменьшается до нуля — цикл снова засыпает.' },
      { title: 'Кто вызывает invalidate сам', text: 'R3F сам просит кадр, когда меняет объекты через React: `applyProps` (изменился пропс в JSX), добавление и удаление объектов, изменение стора (`setSize`, `setDpr`). Контролы drei вызывают его на событие `change`. **Мутации** (`scale.setScalar`, `color.set` в эффекте или обработчике) R3F не видит.' },
      {
        title: 'Починка',
        text: 'После каждой мутации вне кадра — `invalidate()`. Взять его можно из `useThree` селектором (функция стабильная, ререндеров не вызывает) или импортом `invalidate` из `@react-three/fiber` (без аргумента — все холсты).',
        code: `const invalidate = useThree((s) => s.invalidate);\n// …\nref.current.scale.setScalar(selected.current ? 1.5 : 1);\ninvalidate();`,
      },
      { title: 'Альтернатива', text: 'Сделать `scale` и `color` пропсами из состояния (`useState`) — тогда `applyProps` вызовет `invalidate` сам. Для редких изменений (клик) это нормально; для покадровых — нет.' },
      { title: '«Случайно работает»', text: 'Уберите `useCallback` из заготовки — смена `tint` начнёт «работать» без `invalidate`: при каждом рендере `onClick` — новая функция, R3F видит изменившийся пропс, вызывает `applyProps`, а тот просит кадр. Код, который работает из-за побочного эффекта стрелочной функции, сломается от первой оптимизации. Мутация → `invalidate()` явно.' },
    ],
    mistakes: [
      'Перейти на `frameloop="always"` — работает, но 60 кадров в секунду для статичной сцены: батарея ноутбука и телефона.',
      'Вызывать `invalidate()` в теле компонента — кадр на каждый рендер, а мутации в обработчике по-прежнему без кадра.',
      'Вызывать `invalidate()` в каждом `useFrame` без условия — бесконечный цикл, `demand` превращается в `always`.',
    ],
  },
  hints: ['`const invalidate = useThree((s) => s.invalidate)`.', 'Мутация вне кадра → сразу `invalidate()`.'],
});

export const clampDelta = exercise({
  id: 'r3f-fl-clamp-delta',
  title: 'useSafeFrame: delta после скрытой вкладки',
  level: 'M',
  env: 'react',
  starter: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

// Пользователь ушёл на другую вкладку на 5 секунд и вернулся. Браузер не вызывал requestAnimationFrame,
// а часы R3F шли — первый кадр приходит с delta = 5. Шар со скоростью 3 ед/с прыгает на 15 единиц сквозь стену.
//
// Напиши хук useSafeFrame(callback, priority = 0) — обёртку над useFrame, которая передаёт в callback
// те же (state, delta, frame), но delta не больше MAX_DELTA = 0.1 с. Приоритет передать в useFrame.
// Затем перепиши Ball на useSafeFrame.
export const MAX_DELTA = 0.1;

export function useSafeFrame(callback, priority = 0) {
  useFrame(callback, priority);
}

export default function Ball() {
  const ref = useRef(null);
  useFrame((state, delta) => {
    ref.current.position.x += 3 * delta;
  });
  return (
    <mesh name="ball" ref={ref}>
      <sphereGeometry args={[0.3]} />
    </mesh>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

export const MAX_DELTA = 0.1;

export function useSafeFrame(callback, priority = 0) {
  useFrame((state, delta, frame) => callback(state, Math.min(delta, MAX_DELTA), frame), priority);
}

export default function Ball() {
  const ref = useRef(null);
  useSafeFrame((state, delta) => {
    ref.current.position.x += 3 * delta;
  });
  return (
    <mesh name="ball" ref={ref}>
      <sphereGeometry args={[0.3]} />
    </mesh>
  );
}
`,
  tests: `
it('обычные кадры — без изменений: 30 кадров по 1/60 → x = 1,5', async () => {
  const r = await renderR3F(<Ball />);
  await r.advance(1 / 60, 30);
  expect(r.get('ball').position.x).toBeCloseTo(1.5, 6);
});

it('кадр 5 с после скрытой вкладки — шар проходит 0,3, а не 15', async () => {
  const r = await renderR3F(<Ball />);
  await r.advance([1 / 60, 5, 1 / 60]);
  expect(r.get('ball').position.x).toBeCloseTo(3 * (1 / 60 + 0.1 + 1 / 60), 6);
});

it('useSafeFrame передаёт state и ограниченную delta', async () => {
  const seen = [];
  function Probe() {
    useSafeFrame((state, delta) => seen.push([state.clock.elapsedTime, delta]));
    return null;
  }
  const r = await renderR3F(<Probe />);
  await r.advance([0.05, 2]);
  expect(seen[0][1]).toBeCloseTo(0.05, 9);
  expect(seen[1][1]).toBeCloseTo(0.1, 9);
  expect(seen[1][0]).toBeCloseTo(2.05, 9); // часы не трогаем — только delta
});

it('priority передаётся: подписчик с -1 вызывается раньше подписчика с 0', async () => {
  const order = [];
  function A() { useSafeFrame(() => order.push('A')); return null; }
  function B() { useSafeFrame(() => order.push('B'), -1); return null; }
  const r = await renderR3F(<><A /><B /></>);
  await r.advance(1 / 60);
  expect(order).toEqual(['B', 'A']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда большая delta', text: 'R3F берёт `delta` из `state.clock.getDelta()` — разницу `performance.now()` между кадрами. Пока вкладка скрыта, браузер не вызывает `requestAnimationFrame`, а `performance.now()` идёт. То же в `frameloop="demand"`: после минуты простоя первый кадр получит `delta ≈ 60`. R3F это не ограничивает.' },
      {
        title: 'Обёртка',
        text: 'Хук — просто функция, вызывающая другие хуки. Оборачиваем колбэк и подменяем второй аргумент.',
        code: `export function useSafeFrame(callback, priority = 0) {\n  useFrame((state, delta, frame) => callback(state, Math.min(delta, MAX_DELTA), frame), priority);\n}`,
      },
      { title: 'Почему 0,1', text: 'Это 6 кадров при 60 Гц: после возврата сцена «пропускает» скрытое время и продолжает плавно. Физические движки делают так же (rapier в 41/12 зажимает шаг до 0,5 с, 43/01 — накопитель с потолком).' },
      { title: 'Часы не трогать', text: '`state.clock.elapsedTime` после возврата всё равно скачет. Если анимация считается от абсолютного времени (`sin(t)`), ограничение `delta` её не спасёт — тогда своё время: `t.current += safeDelta`.' },
    ],
    mistakes: [
      'Переписать `state.clock.elapsedTime` или `oldTime` — сломает всех остальных подписчиков.',
      'Забыть `priority` — обёртка молча меняет порядок вызовов.',
      'Пропустить кадр целиком при большой delta (`if (delta > 0.1) return`) — объект замирает на кадр, а вызывающий код может ждать вызова.',
    ],
  },
  hints: ['`Math.min(delta, MAX_DELTA)`.', 'Второй аргумент `useFrame` — priority, пробросьте его.'],
});

export const selectorRerenders = exercise({
  id: 'r3f-fl-selector-rerenders',
  title: '🐞 useThree() целиком: ререндер на каждое изменение',
  level: 'M',
  env: 'react',
  starter: `
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

// Метка "marker" стоит у правого края холста: x = size.width / 100 (в единицах сцены), и всегда смотрит на камеру.
// Компонент тяжёлый (в реальности — сотни детей), а перерисовывается при каждом изменении холста:
// setSize, setDpr — всё, что меняет стор R3F. stats.renders считает рендеры.
// Сделай так, чтобы компонент рендерился один раз, а метка по-прежнему стояла у края после смены размера.
export const stats = { renders: 0 };

export default function Marker() {
  const { size, camera } = useThree();
  stats.renders++;
  const ref = useRef(null);
  useFrame(() => {
    ref.current.position.x = size.width / 100;
    ref.current.lookAt(camera.position);
  });
  return (
    <mesh name="marker" ref={ref}>
      <planeGeometry args={[0.5, 0.5]} />
    </mesh>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';

export const stats = { renders: 0 };

export default function Marker() {
  stats.renders++;
  const ref = useRef(null);
  // Ничего из стора в рендере не нужно: всё свежее приходит в state каждого кадра.
  useFrame((state) => {
    ref.current.position.x = state.size.width / 100;
    ref.current.lookAt(state.camera.position);
  });
  return (
    <mesh name="marker" ref={ref}>
      <planeGeometry args={[0.5, 0.5]} />
    </mesh>
  );
}
`,
  tests: `
it('setSize и setDpr не перерисовывают компонент', async () => {
  stats.renders = 0;
  const r = await renderR3F(<Marker />);
  await r.update((s) => s.setSize(600, 300));
  await r.update((s) => s.setSize(800, 400));
  await r.update((s) => s.setDpr(2));
  expect(stats.renders).toBe(1);
});

it('метка у края после смены размера', async () => {
  const r = await renderR3F(<Marker />);
  await r.advance(1 / 60);
  expect(r.get('marker').position.x).toBeCloseTo(3, 9);
  await r.update((s) => s.setSize(800, 400));
  await r.advance(1 / 60);
  expect(r.get('marker').position.x).toBeCloseTo(8, 9);
});

it('смотрит на камеру', async () => {
  const r = await renderR3F(<Marker />);
  r.camera.position.set(3, 0, 5);
  await r.advance(1 / 60);
  const m = r.get('marker');
  const dir = r.camera.position.clone().set(0, 0, 1).applyQuaternion(m.quaternion); // локальная ось +Z метки
  const want = r.camera.position.clone().sub(m.position).normalize();
  expect(dir.dot(want)).toBeCloseTo(1, 6);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему ререндеры', text: '`useThree()` без аргумента — подписка на **весь** стор R3F (это zustand). Любое `set` в сторе — `setSize`, `setDpr`, `setEvents`, смена `frameloop`, `performance.regress` — новое значение, сравнение по ссылке не проходит, компонент рендерится со всеми детьми.' },
      { title: 'Что нужно в рендере', text: 'Здесь — ничего: `size` и `camera` нужны только в кадре. Аргумент `state` в `useFrame` — тот же объект стора, всегда свежий, без подписки.', code: `useFrame((state) => {\n  ref.current.position.x = state.size.width / 100;\n  ref.current.lookAt(state.camera.position);\n});` },
      { title: 'Если нужно в рендере', text: 'Селектор: `useThree((s) => s.camera)` — ререндер, только когда меняется именно камера. Вне кадра и вне рендера (обработчик) — `const get = useThree((s) => s.get)` и `get().size` в момент вызова.' },
      { title: 'Почему старый код работал', text: 'Ререндер давал новый колбэк с новым `size` — `useFrame` берёт последнюю версию колбэка. Правильный результат ценой лишней работы React.' },
    ],
    mistakes: [
      '`useThree((s) => s.size)` — всё ещё ререндер на каждый `setSize`: `size` — новый объект.',
      '`useThree((s) => ({ size: s.size, camera: s.camera }))` — новый объект на каждый вызов селектора: ререндер на любое изменение стора.',
      'Сохранить `size` в `useRef` при первом рендере — после `setSize` метка останется на старом месте.',
    ],
  },
  hints: ['`useFrame((state) => …)` — `state.size`, `state.camera`.', 'Без аргумента `useThree()` подписан на весь стор.'],
});

export const useFixedStep = exercise({
  id: 'r3f-fl-fixed-step',
  title: 'Фиксированный шаг внутри useFrame',
  level: 'S',
  env: 'react',
  starter: `
import { useFrame } from '@react-three/fiber';

// Физика и игровая логика любят одинаковый шаг (как в 43/01): кадры бывают по 7, 16 и 33 мс,
// а шаг симуляции — всегда step секунд.
//
// useFixedStep(step, onStep, onRender, maxSteps = 5) — хук поверх useFrame:
//   - копит delta каждого кадра в накопителе;
//   - пока накоплено >= step, вызывает onStep(step) и вычитает step;
//   - за один кадр — не больше maxSteps шагов; если после них накоплено всё ещё >= step,
//     хвост выбрасывается (накопитель = 0) — защита от «спирали смерти» после скрытой вкладки;
//   - в конце кадра вызывает onRender(alpha), alpha = накоплено / step (от 0 до 1) — доля до следующего шага,
//     чтобы рисовать объект между двумя состояниями симуляции;
//   - всегда вызывает последние переданные onStep и onRender (после ререндера — новые).
export function useFixedStep(step, onStep, onRender, maxSteps = 5) {
  useFrame((state, delta) => {
    onStep(delta);
    onRender(0);
  });
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';

export function useFixedStep(step, onStep, onRender, maxSteps = 5) {
  const acc = useRef(0);
  useFrame((state, delta) => {
    acc.current += delta;
    let n = 0;
    while (acc.current >= step && n < maxSteps) {
      onStep(step);
      acc.current -= step;
      n++;
    }
    if (acc.current >= step) acc.current = 0;
    onRender(acc.current / step);
  });
}
`,
  tests: `
// Шаг 1/16 и кадры, кратные 1/64, — двоичные дроби: арифметика точная.
function Probe({ log, tag = 'a', max }) {
  useFixedStep(1 / 16, (dt) => log.push([tag, 'step', dt]), (alpha) => log.push([tag, 'render', alpha]), max);
  return null;
}
const steps = (log) => log.filter((e) => e[1] === 'step').length;
const alphas = (log) => log.filter((e) => e[1] === 'render').map((e) => e[2]);

it('кадр 10/64 с: 2 шага по 1/16, alpha 0.5', async () => {
  const log = [];
  const r = await renderR3F(<Probe log={log} />);
  await r.advance(10 / 64);
  expect(log).toEqual([['a', 'step', 1 / 16], ['a', 'step', 1 / 16], ['a', 'render', 0.5]]);
});

it('остаток переносится: 10/64 + 10/64 → 2 + 3 шага', async () => {
  const log = [];
  const r = await renderR3F(<Probe log={log} />);
  await r.advance(10 / 64);
  await r.advance(10 / 64);
  expect(steps(log)).toBe(5);
  expect(alphas(log)).toEqual([0.5, 0]);
});

it('мелкие кадры: шаг только когда накопилось', async () => {
  const log = [];
  const r = await renderR3F(<Probe log={log} />);
  await r.advance(1 / 64, 5);
  expect(steps(log)).toBe(1);
  expect(alphas(log)).toEqual([0.25, 0.5, 0.75, 0, 0.25]);
});

it('кадр 2 с: не больше maxSteps шагов, хвост выброшен', async () => {
  const log = [];
  const r = await renderR3F(<Probe log={log} />);
  await r.advance(2);
  expect(steps(log)).toBe(5);
  expect(alphas(log)).toEqual([0]);
  log.length = 0;
  await r.advance(1 / 64);
  expect(steps(log)).toBe(0);
  expect(alphas(log)).toEqual([0.25]);
});

it('maxSteps из аргумента', async () => {
  const log = [];
  const r = await renderR3F(<Probe log={log} max={2} />);
  await r.advance(1);
  expect(steps(log)).toBe(2);
});

it('после ререндера вызываются новые колбэки', async () => {
  const log = [];
  const r = await renderR3F(<Probe log={log} tag="old" />);
  await r.advance(1 / 16);
  await r.rerender(<Probe log={log} tag="new" />);
  await r.advance(1 / 16);
  expect(log.map((e) => e[0])).toEqual(['old', 'old', 'new', 'new']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Накопитель живёт между кадрами', text: 'Сумму надо хранить между вызовами `useFrame` и не перерисовывать компонент — `useRef(0)`.' },
      {
        title: 'Цикл шагов',
        text: 'Пока накоплено не меньше шага и лимит не исчерпан — шаг. Остаток меньше `step` переносится в следующий кадр: так за 1 секунду всегда ровно 16 шагов при любой частоте кадров.',
        code: `acc.current += delta;\nlet n = 0;\nwhile (acc.current >= step && n < maxSteps) {\n  onStep(step);\n  acc.current -= step;\n  n++;\n}`,
      },
      { title: 'Спираль смерти', text: 'Если шаг симуляции дорогой и кадр затянулся, в следующий кадр шагов нужно больше — он затягивается ещё сильнее. Лимит `maxSteps` и сброс хвоста (`acc = 0`) разрывают этот круг: симуляция «теряет» время, но не зависает. После скрытой вкладки это тоже ровно то, что нужно.', code: `if (acc.current >= step) acc.current = 0;` },
      { title: 'alpha и свежие колбэки', text: '`alpha = acc / step` — насколько мы между прошлым и следующим шагом; рисуют `lerp(prev, curr, alpha)`, иначе при 144 Гц и шаге 1/60 движение дёргается. Последние колбэки достаются бесплатно: `useFrame` сам хранит последнюю версию функции кадра, а она замыкает свежие `onStep` и `onRender` из этого рендера.' },
    ],
    mistakes: [
      '`if` вместо `while` — один шаг за кадр: на 30 к/с симуляция идёт в два раза медленнее.',
      'Сбрасывать накопитель после каждого кадра — теряется остаток, скорость зависит от частоты кадров.',
      'Хранить накопитель в `useState` — ререндер каждый кадр и устаревшее значение внутри замыкания.',
      'Вызывать `onStep(delta)` — шаг становится переменным, весь смысл пропадает.',
    ],
  },
  hints: ['Накопитель — `useRef(0)`.', '`while (acc >= step && n < maxSteps)`; после цикла: если всё ещё `>= step` — обнулить.', 'alpha = acc / step.'],
});

export const createMiniLoop = exercise({
  id: 'r3f-fl-mini-loop',
  title: '🔧 Свой цикл кадра: подписчики, приоритеты, demand',
  level: 'S',
  starter: `
// createMiniLoop({ raf, now, render }) — цикл кадра, устроенный как в R3F.
//   raf(cb)  — попросить вызвать cb() на следующем обновлении экрана (в браузере — requestAnimationFrame);
//   now()    — часы в миллисекундах (performance.now);
//   render() — нарисовать кадр (gl.render).
//
// loop.subscribe(cb, priority = 0) → функция отписки. В каждом кадре: cb(delta, frameNo).
//   delta — секунды по now() с прошлого кадра этого цикла; в самом первом кадре — 0.
//   frameNo — номер кадра с 1.
//   Порядок вызова — по возрастанию priority; при равном — в порядке подписки.
//   Пока есть хоть один подписчик с priority > 0, render() цикл НЕ вызывает (рендер взяли на себя).
//   После всех подписчиков — render() (если не выключен).
// loop.setMode('always' | 'demand') — по умолчанию 'demand'.
//   'always': после первого invalidate() (или setMode('always')) кадры идут без остановки.
//   'demand': кадр только по invalidate(). invalidate() во время кадра (из подписчика) — значит
//   «нужен ещё один кадр». Если кадров больше не нужно — цикл засыпает: raf не вызывается.
// loop.invalidate() — нужен кадр. Если raf уже запрошен — второй раз не запрашивать.
// loop.frames() — сколько кадров выполнено.

function createMiniLoop({ raf, now, render }) {
  return {
    subscribe(cb, priority = 0) { return () => {}; },
    setMode(mode) {},
    invalidate() {},
    frames() { return 0; },
  };
}
`,
  solution: `
function createMiniLoop({ raf, now, render }) {
  let subs = [];
  let manual = 0;          // подписчиков с priority > 0
  let mode = 'demand';
  let pending = 0;         // сколько кадров ещё нужно (internal.frames в R3F)
  let scheduled = false;   // raf запрошен
  let inFrame = false;
  let last = null;         // время прошлого кадра (мс)
  let count = 0;

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    raf(tick);
  }

  function tick() {
    scheduled = false;
    if (mode !== 'always' && pending === 0) return;
    const t = now();
    const delta = last === null ? 0 : (t - last) / 1000;
    last = t;
    count++;
    inFrame = true;
    for (const s of subs.slice()) s.cb(delta, count);
    inFrame = false;
    if (manual === 0) render();
    pending = Math.max(0, pending - 1);
    if (mode === 'always' || pending > 0) schedule();
  }

  return {
    subscribe(cb, priority = 0) {
      const sub = { cb, priority };
      subs = [...subs, sub].sort((a, b) => a.priority - b.priority); // sort стабилен
      if (priority > 0) manual++;
      return () => {
        if (!subs.includes(sub)) return;
        subs = subs.filter((s) => s !== sub);
        if (priority > 0) manual--;
      };
    },
    setMode(m) {
      mode = m;
      if (m === 'always') schedule();
    },
    invalidate() {
      pending = inFrame ? 2 : Math.max(pending, 1);
      schedule();
    },
    frames() {
      return count;
    },
  };
}
`,
  tests: `
function setup() {
  const queue = [];
  let time = 0;
  const env = {
    renders: 0,
    rafCalls: 0,
    raf: (cb) => { env.rafCalls++; queue.push(cb); },
    now: () => time,
    render: () => { env.renders++; },
    // Следующее обновление экрана через ms: вызвать все запрошенные колбэки.
    flush(ms = 16) { time += ms; const cbs = queue.splice(0); cbs.forEach((cb) => cb()); return cbs.length; },
    pending: () => queue.length,
  };
  env.loop = createMiniLoop(env);
  return env;
}

it('demand: invalidate → один кадр с render, потом цикл спит', () => {
  const e = setup();
  const log = [];
  e.loop.subscribe((d, n) => log.push([d, n]));
  e.loop.invalidate();
  e.flush();
  expect(e.loop.frames()).toBe(1);
  expect(e.renders).toBe(1);
  expect(log).toEqual([[0, 1]]);
  expect(e.pending()).toBe(0);
  e.flush(); e.flush();
  expect(e.loop.frames()).toBe(1);
});

it('два invalidate до кадра — один raf и один кадр', () => {
  const e = setup();
  e.loop.invalidate();
  e.loop.invalidate();
  expect(e.rafCalls).toBe(1);
  e.flush(); e.flush();
  expect(e.loop.frames()).toBe(1);
});

it('порядок: по priority, при равном — по подписке', () => {
  const e = setup();
  const order = [];
  e.loop.subscribe(() => order.push('a'));
  e.loop.subscribe(() => order.push('neg'), -1);
  e.loop.subscribe(() => order.push('b'));
  e.loop.subscribe(() => order.push('first'), -5);
  e.loop.invalidate();
  e.flush();
  expect(order).toEqual(['first', 'neg', 'a', 'b']);
});

it('priority > 0 выключает render, отписка включает обратно', () => {
  const e = setup();
  const off = e.loop.subscribe(() => {}, 1);
  e.loop.invalidate(); e.flush();
  expect(e.renders).toBe(0);
  off();
  off(); // повторная отписка ничего не ломает
  e.loop.invalidate(); e.flush();
  expect(e.renders).toBe(1);
});

it('invalidate из подписчика — ещё один кадр; анимация на 3 кадра даёт 4 кадра', () => {
  const e = setup();
  let left = 3;
  e.loop.subscribe(() => { if (left > 0) { left--; e.loop.invalidate(); } });
  e.loop.invalidate();
  for (let i = 0; i < 10; i++) e.flush();
  expect(e.loop.frames()).toBe(4);
  expect(e.pending()).toBe(0);
});

it('delta — по часам: после простоя 500 мс первый кадр получает 0.5', () => {
  const e = setup();
  const ds = [];
  e.loop.subscribe((d) => ds.push(d));
  e.loop.invalidate(); e.flush(16);
  e.flush(500);                 // простой: кадров нет
  e.loop.invalidate(); e.flush(16);
  expect(ds[0]).toBe(0);
  expect(ds[1]).toBeCloseTo(0.516, 9);
});

it('always: кадры без остановки, delta между кадрами', () => {
  const e = setup();
  const ds = [];
  e.loop.subscribe((d) => ds.push(d));
  e.loop.setMode('always');
  for (let i = 0; i < 5; i++) e.flush(20);
  expect(e.loop.frames()).toBe(5);
  expect(e.renders).toBe(5);
  expect(ds.slice(1).every((d) => Math.abs(d - 0.02) < 1e-9)).toBe(true);
  expect(e.pending()).toBe(1);
});

it('отписка во время кадра не ломает текущий проход', () => {
  const e = setup();
  const log = [];
  let offB;
  e.loop.subscribe(() => { log.push('a'); offB(); });
  offB = e.loop.subscribe(() => log.push('b'));
  e.loop.invalidate(); e.flush();
  e.loop.invalidate(); e.flush();
  expect(log).toEqual(['a', 'b', 'a']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Состояние цикла', text: 'Как в R3F: список подписчиков, счётчик «ручных» (`internal.priority`), режим, сколько кадров ещё нужно (`internal.frames`), запрошен ли raf (`running`), время прошлого кадра.' },
      {
        title: 'Подписка',
        text: 'Добавить и отсортировать по priority — `Array.prototype.sort` стабилен (по стандарту с ES2019), поэтому равные остаются в порядке подписки. Отписка — по ссылке на объект подписки, а не на функцию: одну функцию могут подписать дважды.',
        code: `subs = [...subs, sub].sort((a, b) => a.priority - b.priority);\nif (priority > 0) manual++;`,
      },
      {
        title: 'Кадр',
        text: 'delta — по часам `now()`, а не по числу кадров. Отписка не меняет массив, а создаёт новый (`filter`), поэтому текущий проход спокойно идёт по старому — R3F устроен так же; `slice()` здесь — подстраховка. `render()`, только если `manual === 0`. Затем уменьшить счётчик кадров и решить, просить ли следующий raf.',
        code: `for (const s of subs.slice()) s.cb(delta, count);\nif (manual === 0) render();\npending = Math.max(0, pending - 1);\nif (mode === 'always' || pending > 0) schedule();`,
      },
      { title: 'invalidate во время кадра', text: 'Счётчик уменьшится в конце **этого** кадра. Чтобы следующий всё-таки был, из кадра ставят 2 (R3F так и делает: `useFrameInProgress ? 2 : 1`). Поэтому анимация, которая просит кадр K раз, даёт K + 1 кадров: последний — «хвост», в нём анимация уже не просит.' },
    ],
    mistakes: [
      'Запрашивать raf на каждый `invalidate()` — несколько вызовов `tick` в одном обновлении экрана.',
      'delta как `1/60` — после простоя в demand объект не «догоняет» время, а в always зависит от монитора.',
      'Ставить `pending = 1` из кадра — анимация остановится через кадр.',
      'Удалять подписчика из того же массива (`splice`), по которому идёт проход, — следующий за ним подписчик пропускается.',
    ],
  },
  hints: [
    'Флаг «raf запрошен» сбрасывается в начале кадра.',
    'invalidate: `pending = inFrame ? 2 : Math.max(pending, 1)`.',
    'Сортировка стабильна: `[...subs, sub].sort((a, b) => a.priority - b.priority)`.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const priorityQuiz = quiz({
  id: 'r3f-fl-priority-quiz',
  level: 'M',
  question: 'В сцену добавили компонент со строкой `useFrame(() => controls.update(), 1)` — и экран стал чёрным (или застыл). Почему?',
  options: [
    { text: 'Любой useFrame с priority > 0 выключает автоматический gl.render: R3F считает, что рендер вы взяли на себя', correct: true, explain: '`internal.subscribe` увеличивает `internal.priority` для каждого подписчика с приоритетом больше нуля, а `update` рисует, только если он равен нулю. Для порядка без ручного рендера — отрицательные приоритеты или 0.' },
    { text: 'controls.update() бросает исключение и цикл останавливается', explain: 'Тогда была бы ошибка в консоли. Здесь всё работает, просто никто не вызывает `gl.render`.' },
    { text: 'priority 1 вызывается после рендера и перетирает кадр', explain: 'Подписчики всегда вызываются **до** автоматического рендера; с priority > 0 автоматического рендера нет совсем.' },
    { text: 'Нужно включить frameloop="always"', explain: 'Режим не влияет: кадры идут, но рисовать некому.' },
  ],
});

export const demandQuiz = quiz({
  id: 'r3f-fl-demand-quiz',
  level: 'M',
  question: 'frameloop="demand". Что из этого само попросит новый кадр (вызовет invalidate)? (несколько ответов)',
  options: [
    { text: 'Пропс в JSX изменился: `color={hot ? "red" : "blue"}`', correct: true, explain: '`applyProps` в коммите вызывает `invalidateInstance` — если кадров не запрошено, `invalidate()`.' },
    { text: '`setSize` / `setDpr` / смена камеры через стор', correct: true, explain: 'R3F подписан на свой стор: `rootStore.subscribe(state => invalidate(state))` — любое изменение стора просит кадр.' },
    { text: 'Пользователь крутит `<OrbitControls />` из drei', correct: true, explain: 'drei подписывается на событие `change` контролов и вызывает `invalidate()` (и `performance.regress()`, если передан пропс `regress`).' },
    { text: '`ref.current.position.x += 1` в обработчике клика', explain: 'Мутация мимо React: R3F о ней не знает. Нужен `invalidate()` вручную.' },
    { text: 'Новый элемент `<mesh>` появился в JSX', correct: true, explain: 'Добавление в граф (`appendChild` → `handleContainerEffects`) тоже просит кадр: изменение видно сразу.' },
  ],
});

export const deltaQuiz = quiz({
  id: 'r3f-fl-delta-quiz',
  level: 'M',
  question: 'frameloop="demand", сцена 3 секунды стояла (кадров не было). Пользователь кликнул, обработчик вызвал `invalidate()`. Какую `delta` получит `useFrame` в первом кадре?',
  options: [
    { text: 'Около 3 секунд', correct: true, explain: 'R3F считает `delta` через `state.clock.getDelta()` — разницу `performance.now()` с прошлого кадра. Часы в простое не останавливаются. Анимация от `delta` без ограничения прыгнет — ограничивайте (`Math.min(delta, 0.1)`) или считайте от своей цели.' },
    { text: 'Около 1/60 секунды', explain: 'R3F не подставляет «нормальный» кадр — `delta` честная по часам.' },
    { text: '0: после простоя часы перезапускаются', explain: 'Ноль бывает только в самом первом кадре после создания корня (первый `getDelta()` запускает часы). Дальше часы не перезапускаются.' },
  ],
});

export const neverQuiz = quiz({
  id: 'r3f-fl-never-quiz',
  level: 'S',
  question: 'Зачем нужен frameloop="never" и как в нём получить кадр?',
  options: [
    { text: 'Внешний цикл управляет кадрами сам (тесты, запись видео покадрово, свой игровой цикл): `advance(timestamp)` — время в секундах, delta = timestamp − elapsedTime', correct: true, explain: 'В `never` R3F не запрашивает `requestAnimationFrame`, `invalidate()` игнорируется. `advance(t)` вызывает эффекты `addEffect`, подписчиков `useFrame` и рендер. Так устроены задачи этого модуля: `renderR3F` передаёт время сам.' },
    { text: 'Это то же, что demand, но без ограничения на 60 кадров', explain: 'В `demand` кадры просит `invalidate()`. В `never` он ничего не делает.' },
    { text: 'Режим для серверного рендера: R3F рисует один кадр и останавливается', explain: 'R3F не рисует ни одного кадра сам — даже первого.' },
  ],
});
