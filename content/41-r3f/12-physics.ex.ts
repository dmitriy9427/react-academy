import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const physicsLive = playground({
  id: 'r3f-physics-live',
  env: 'react',
  title: 'Physics: шарики, пол, шаг физики, интерполяция и debug',
  code: `
import { Suspense, useRef, useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { Physics, RigidBody, CuboidCollider, useBeforePhysicsStep } from '@react-three/rapier';

// Считаем, сколько шагов физики сделал мир. useBeforePhysicsStep вызывается РОВНО перед каждым шагом (а не каждый кадр).
function StepCounter({ stats }) {
  useBeforePhysicsStep(() => { stats.current.steps++; });
  return null;
}

// Тело = RigidBody. Внутри — обычный меш; коллайдер для colliders="ball" строится по геометрии меша при монтировании.
// У пола коллайдер задан руками, поэтому на теле стоит colliders={false}: иначе по мешу построится ещё один, автоматический.
// Клик по шарику даёт импульс вверх: applyImpulse меняет СКОРОСТЬ мгновенно на импульс / масса.
function Ball({ position, color }) {
  const body = useRef(null);
  return (
    <RigidBody ref={body} position={position} colliders="ball" restitution={0.7}
      onClick={() => body.current.applyImpulse({ x: 0, y: 3, z: 0 }, true)}>
      <mesh>
        <sphereGeometry args={[0.5, 32, 32]} />
        <meshStandardMaterial color={color} />
      </mesh>
    </RigidBody>
  );
}

export default function App() {
  const stats = useRef({ steps: 0, frames: 0 });
  const [view, setView] = useState({ steps: 0, frames: 0 });
  const [step, setStep] = useState('60');
  const [interpolate, setInterpolate] = useState(true);
  const [debug, setDebug] = useState(false);
  const [round, setRound] = useState(0);
  // раз в 200 мс показываем счётчики в оверлее (в кадре setState не делаем)
  useEffect(() => {
    const id = setInterval(() => setView({ ...stats.current }), 200);
    return () => clearInterval(id);
  }, []);
  const timeStep = step === 'vary' ? 'vary' : 1 / Number(step);
  return (
    <div style={{ position: 'relative', height: 380, background: '#0e1218', color: '#ddd', font: '14px sans-serif' }}>
      <Canvas camera={{ position: [0, 4, 9], fov: 50 }} onCreated={({ gl }) => { gl.setClearColor('#0e1218'); }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[4, 8, 3]} intensity={2} />
        <Suspense fallback={null}>
          {/* key меняется — мир создаётся заново: «сбросить» */}
          <Physics key={round} timeStep={timeStep} interpolate={interpolate} debug={debug}>
            <StepCounter stats={stats} />
            <Ball position={[-2, 5, 0]} color="#ff7a45" />
            <Ball position={[0, 7, 0]} color="#5ad1ff" />
            <Ball position={[2, 9, 0]} color="#9be15d" />
            {/* пол: неподвижное тело и ручной коллайдер. args — ПОЛОВИНЫ размеров: 6 × 0,25 × 3 → пол шириной 12, толщиной 0,5 */}
            <RigidBody type="fixed" colliders={false} position={[0, -0.25, 0]}>
              <CuboidCollider args={[6, 0.25, 3]} restitution={0.2} />
              <mesh><boxGeometry args={[12, 0.5, 6]} /><meshStandardMaterial color="#2a3340" /></mesh>
            </RigidBody>
          </Physics>
        </Suspense>
      </Canvas>
      <div style={{ position: 'absolute', left: 8, top: 8, background: '#000a', padding: 8, borderRadius: 6 }}>
        шаг физики:{' '}
        <select value={step} onChange={(e) => setStep(e.target.value)}>
          <option value="60">1/60 с</option><option value="30">1/30 с</option><option value="10">1/10 с</option><option value="vary">vary (по кадру)</option>
        </select><br />
        <label><input type="checkbox" checked={interpolate} onChange={(e) => setInterpolate(e.target.checked)} /> interpolate</label>{' '}
        <label><input type="checkbox" checked={debug} onChange={(e) => setDebug(e.target.checked)} /> debug</label>{' '}
        <button onClick={() => { stats.current.steps = 0; setRound((r) => r + 1); }}>сбросить</button><br />
        шагов физики: <b>{view.steps}</b>
      </div>
      <div style={{ position: 'absolute', left: 8, bottom: 8, maxWidth: 560 }}>
        Кликните по шарику — он подпрыгнет. Поставьте шаг 1/10 с и снимите interpolate: движение станет «лесенкой», потому что мир
        обновляется 10 раз в секунду. Верните interpolate — картинка снова плавная (меш отстаёт от тела на долю шага). Включите debug: видны настоящие коллайдеры.
      </div>
    </div>
  );
}
`,
});

export const sensorLive = playground({
  id: 'r3f-physics-sensor',
  env: 'react',
  title: 'Сенсор и столкновения: кто какое событие получает',
  code: `
import { Suspense, useRef, useState, useEffect } from 'react';
import { Canvas } from '@react-three/fiber';
import { Physics, RigidBody, CuboidCollider } from '@react-three/rapier';

// Таблица событий: сколько раз сработал каждый обработчик. Счётчики храним в ref (в обработчике setState не нужен),
// а на экран выводим раз в 200 мс.
const counts = { collisionEnter: 0, collisionExit: 0, intersectionEnter: 0, intersectionExit: 0 };

function Ball() {
  return (
    <RigidBody position={[0, 4, 0]} colliders="ball" restitution={0.4}
      onCollisionEnter={() => { counts.collisionEnter++; }}
      onCollisionExit={() => { counts.collisionExit++; }}
      onIntersectionEnter={() => { counts.intersectionEnter++; }}
      onIntersectionExit={() => { counts.intersectionExit++; }}>
      <mesh><sphereGeometry args={[0.5, 32, 32]} /><meshStandardMaterial color="#ffb347" /></mesh>
    </RigidBody>
  );
}

export default function App() {
  const [view, setView] = useState({ ...counts });
  const [round, setRound] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setView({ ...counts }), 200);
    return () => clearInterval(id);
  }, []);
  return (
    <div style={{ position: 'relative', height: 380, background: '#0e1218', color: '#ddd', font: '14px sans-serif' }}>
      <Canvas camera={{ position: [0, 3, 9], fov: 50 }}>
        <ambientLight intensity={0.8} />
        <directionalLight position={[4, 8, 3]} intensity={2} />
        <Suspense fallback={null}>
          <Physics key={round}>
            <Ball />
            {/* сенсор: коллайдер без твёрдости. Мяч пролетает насквозь, но мир сообщает «вошёл» и «вышел» */}
            <RigidBody type="fixed" colliders={false} position={[0, 2, 0]}>
              <CuboidCollider sensor args={[1.5, 0.4, 1.5]} />
              <mesh><boxGeometry args={[3, 0.8, 3]} /><meshStandardMaterial color="#5ad1ff" transparent opacity={0.25} /></mesh>
            </RigidBody>
            {/* твёрдый пол */}
            <RigidBody type="fixed" colliders={false} position={[0, -0.25, 0]}>
              <CuboidCollider args={[6, 0.25, 3]} />
              <mesh><boxGeometry args={[12, 0.5, 6]} /><meshStandardMaterial color="#2a3340" /></mesh>
            </RigidBody>
          </Physics>
        </Suspense>
      </Canvas>
      <div style={{ position: 'absolute', left: 8, top: 8, background: '#000a', padding: 8, borderRadius: 6 }}>
        onIntersectionEnter: <b>{view.intersectionEnter}</b> · onIntersectionExit: <b>{view.intersectionExit}</b><br />
        onCollisionEnter: <b>{view.collisionEnter}</b> · onCollisionExit: <b>{view.collisionExit}</b><br />
        <button onClick={() => { Object.keys(counts).forEach((k) => { counts[k] = 0; }); setRound((r) => r + 1); }}>уронить ещё раз</button>
      </div>
      <div style={{ position: 'absolute', left: 8, bottom: 8, maxWidth: 560 }}>
        Мяч падает сквозь голубой сенсор на пол. Каждое событие — один раз за «встречу», а не каждый кадр. Посмотрите, у какого из четырёх счётчиков
        сколько стало, и сравните с таблицей в уроке: «Collision» — про твёрдые касания, «Intersection» — про сенсоры.
      </div>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const bodyBasics = exercise({
  id: 'r3f-physics-body-basics',
  title: 'Коллайдер, масса и импульс на числах',
  level: 'J',
  env: 'js',
  starter: `
// Три факта о физике, из которых вырастает всё остальное. Числа ниже получены запуском настоящего rapier.
//
// 1) <CuboidCollider args={[a, b, c]} /> принимает ПОЛОВИНЫ размеров: ящик шириной 2, высотой 1, глубиной 1 — это args = [1, 0.5, 0.5].
//    halfExtents([w, h, d]) → [w/2, h/2, d/2].
//
// 2) Масса тела = плотность × объём. Плотность по умолчанию 1.
//    ballMass(r, density = 1): объём шара 4/3·π·r³ (π — Math.PI). Шар радиусом 0.5 имеет массу 0.5236.
//    boxMass([w, h, d], density = 1): объём ящика w·h·d. Ящик 2×1×1 имеет массу 2.
//
// 3) Импульс — это «удар»: он МГНОВЕННО меняет скорость тела на импульс / масса.
//    deltaSpeed(impulse, mass) → на сколько изменится скорость. Импульс 5 для шара радиусом 0.5: 5 / 0.5236 = 9.549 м/с.
//    impulseFor(mass, speed) → какой импульс нужен, чтобы тело массой mass получило ровно скорость speed.
function halfExtents(size) {
  return [0, 0, 0];
}

function ballMass(r, density = 1) {
  return 0;
}

function boxMass(size, density = 1) {
  return 0;
}

function deltaSpeed(impulse, mass) {
  return 0;
}

function impulseFor(mass, speed) {
  return 0;
}
`,
  solution: `
function halfExtents(size) {
  return size.map((s) => s / 2);
}

function ballMass(r, density = 1) {
  return (4 / 3) * Math.PI * r ** 3 * density;
}

function boxMass(size, density = 1) {
  return size[0] * size[1] * size[2] * density;
}

function deltaSpeed(impulse, mass) {
  return impulse / mass;
}

function impulseFor(mass, speed) {
  return mass * speed;
}
`,
  tests: `
it('halfExtents: половины размеров, исходный массив не меняется', () => {
  const size = [2, 1, 1];
  expect(halfExtents(size)).toEqual([1, 0.5, 0.5]);
  expect(size).toEqual([2, 1, 1]);
  expect(halfExtents([12, 0.5, 6])).toEqual([6, 0.25, 3]);
});

it('масса шара: 0,5 → 0,5236 (число из запуска rapier), плотность умножает', () => {
  expect(ballMass(0.5)).toBeCloseTo(0.5235987755982988, 10);
  expect(ballMass(1)).toBeCloseTo(4.18879, 4);
  expect(ballMass(0.5, 2)).toBeCloseTo(1.04720, 4);
});

it('масса ящика: 2×1×1 → 2 (число из запуска rapier), плотность умножает', () => {
  expect(boxMass([2, 1, 1])).toBe(2);
  expect(boxMass([1, 1, 1], 3)).toBe(3);
  expect(boxMass([0.5, 2, 4], 0.5)).toBe(2);
});

it('импульс 5 на шар радиусом 0,5 даёт +9,5493 м/с', () => {
  expect(deltaSpeed(5, ballMass(0.5))).toBeCloseTo(9.5493, 4);
  expect(deltaSpeed(2, 4)).toBe(0.5);
});

it('impulseFor — обратная к deltaSpeed', () => {
  const m = boxMass([2, 1, 1]);
  expect(impulseFor(m, 3)).toBe(6);
  expect(deltaSpeed(impulseFor(0.5236, 7), 0.5236)).toBeCloseTo(7, 10);
  // тяжёлое тело разгонять труднее: тот же импульс — меньшая скорость
  expect(deltaSpeed(5, 10)).toBeLessThan(deltaSpeed(5, 1));
});
`,
  walkthrough: {
    steps: [
      { title: 'Половины, а не размеры', text: 'У `CuboidCollider` (и у `colliders="cuboid"`, который строит его по `boxGeometry`) аргументы — **полуразмеры**: расстояние от центра до грани. Ящик 2×1×1 → `[1, 0,5, 0,5]`. Если передать `[2, 1, 1]`, коллайдер получится вдвое больше меша, и предметы будут «зависать» в воздухе над полом. Для реального `boxGeometry args={[2,1,1]}` авто-коллайдер выдал `halfExtents {x: 1, y: 0,5, z: 0,5}`.', code: "function halfExtents(size) {\n  return size.map((s) => s / 2);\n}" },
      { title: 'Масса = плотность × объём', text: 'Вы не задаёте массу руками — rapier считает её из формы коллайдера. Шар: `4/3·π·r³`. Для `r = 0,5`: `4/3 · 3,14159 · 0,125 = 0,5236`. Ящик 2×1×1: объём 2, масса 2. Плотность по умолчанию 1, поэтому «объём» и «масса» совпадают. Чтобы сделать тело тяжелее, меняют `density` или `mass` коллайдера (одно из двух: у `RigidBody` и коллайдера есть ошибка про конфликт `density`, `mass` и `massProperties`).', code: "function ballMass(r, density = 1) {\n  return (4 / 3) * Math.PI * r ** 3 * density;\n}\nfunction boxMass(size, density = 1) {\n  return size[0] * size[1] * size[2] * density;\n}" },
      { title: 'Импульс — мгновенное изменение скорости', text: '`body.applyImpulse({x: 0, y: 5, z: 0}, true)` не «толкает в течение времени», а меняет скорость сразу на `импульс / масса`. Для шара 0,5236: `5 / 0,5236 = 9,549`. Тот же импульс на ящик массой 2 даст всего 2,5. Отсюда правило: «подпрыгивание» задают через **скорость, которую хотите**, умноженную на массу: `impulseFor(mass, speed)`. Второй аргумент `true` — «разбудить тело, если оно спит» (про сон — дальше в уроке).', code: "function deltaSpeed(impulse, mass) {\n  return impulse / mass;\n}\nfunction impulseFor(mass, speed) {\n  return mass * speed;\n}" },
    ],
    mistakes: [
      'Передать в `CuboidCollider` полные размеры вместо половин: коллайдер вдвое больше меша.',
      'Посчитать объём шара как `4/3·π·r²` (квадрат вместо куба): для `r = 0,5` получится 1,047 вместо 0,5236.',
      'Считать импульс «силой, которая действует какое-то время»: это разовое изменение скорости; сила — это `addForce`, она действует, пока вы её прикладываете.',
      'Ждать, что один и тот же импульс подкинет лёгкий и тяжёлый предмет на одну высоту: скорость обратно пропорциональна массе.',
    ],
  },
  hints: [
    'halfExtents — один map по трём числам: каждое делится на 2.',
    'Объём шара: (4 / 3) * Math.PI * r ** 3; к нему плотность множителем.',
    'deltaSpeed и impulseFor — одна и та же формула в две стороны: Δv = импульс / масса.',
  ],
});

export const substepFall = exercise({
  id: 'r3f-physics-substep-fall',
  title: 'Почему шарик падает не по школьной формуле: подшаги rapier',
  level: 'M',
  env: 'react',
  starter: `
import { Suspense } from 'react';
import { Physics, RigidBody } from '@react-three/rapier'; // настоящий rapier — только для сверки в тестах

// Свободное падение в rapier. Школьная формула y = y0 − g·t²/2 даёт при падении с высоты 5 за 1 секунду (60 шагов по 1/60 с)
// 5 − 4,905 = 0,095. Настоящий rapier выдаёт 0,07456 — не то и не другое. Откуда?
//
// Каждый шаг мира rapier делит на «подшаги» (по умолчанию numSolverIterations = 4, в <Physics numSolverIterations={…}>).
// Подшаг длиной h = dt / substeps делается так (полунеявный Эйлер, как в уроке 43/07):
//     v = v − g·h        // сначала меняем скорость
//     y = y + v·h        // потом двигаем по НОВОЙ скорости
// За один шаг мира таких подшагов substeps штук, и после каждого шага мира — следующий шаг продолжает с теми же y и v.
//
// fallHeight(y0, steps, { dt = 1/60, g = 9.81, substeps = 4 }) → { y, v } после steps шагов мира (v — скорость, вниз — отрицательная).
// Пола нет: считаем только падение.
function fallHeight(y0, steps, options = {}) {
  return { y: y0, v: 0 };
}
`,
  solution: `
import { Suspense } from 'react';
import { Physics, RigidBody } from '@react-three/rapier';

function fallHeight(y0, steps, { dt = 1 / 60, g = 9.81, substeps = 4 } = {}) {
  const h = dt / substeps;
  let y = y0;
  let v = 0;
  for (let i = 0; i < steps * substeps; i++) {
    v -= g * h;
    y += v * h;
  }
  return { y, v };
}
`,
  tests: `
const hold = { body: null };
function Fall({ y0, iters }) {
  return (
    <Suspense fallback={null}>
      <Physics interpolate={false} numSolverIterations={iters}>
        <RigidBody ref={(b) => { hold.body = b; }} colliders="ball" position={[0, y0, 0]}>
          <mesh name="ball"><sphereGeometry args={[0.5]} /></mesh>
        </RigidBody>
      </Physics>
    </Suspense>
  );
}
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

it('числа из запуска rapier: 60 шагов, 4 подшага → 0,07456', () => {
  const { y, v } = fallHeight(5, 60);
  expect(y).toBeCloseTo(0.07456, 4);
  expect(v).toBeCloseTo(-9.81, 6);
});

it('первый шаг: 5 − 0,625·g·dt² = 4,9983', () => {
  expect(fallHeight(5, 1).y).toBeCloseTo(4.9983, 4);
  expect(fallHeight(5, 1).v).toBeCloseTo(-0.1635, 4);
});

it('число подшагов меняет высоту: 1 → 0,01325; 2 → 0,05413; 8 → 0,08477', () => {
  expect(fallHeight(5, 60, { substeps: 1 }).y).toBeCloseTo(0.01325, 4);
  expect(fallHeight(5, 60, { substeps: 2 }).y).toBeCloseTo(0.05413, 4);
  expect(fallHeight(5, 60, { substeps: 8 }).y).toBeCloseTo(0.08477, 4);
});

it('скорость от подшагов не зависит: v = −g·t', () => {
  for (const k of [1, 2, 4, 8]) expect(fallHeight(5, 30, { substeps: k }).v).toBeCloseTo(-9.81 * 0.5, 6);
});

it('очень много подшагов → школьная формула 0,095', () => {
  expect(fallHeight(5, 60, { substeps: 2000 }).y).toBeCloseTo(0.095, 3);
});

it('другие g и dt', () => {
  const r = fallHeight(10, 30, { dt: 1 / 30, g: 1.62, substeps: 4 });
  expect(r.v).toBeCloseTo(-1.62, 6);
  expect(r.y).toBeLessThan(10 - 0.5 * 1.62 * 0.9);
  expect(r.y).toBeGreaterThan(10 - 0.5 * 1.62 * 1.01);
});

it('сверка с настоящим rapier: высота после 60 кадров совпадает при 1 и 4 подшагах', async () => {
  for (const k of [1, 4]) {
    const r = await renderR3F(<Fall y0={5} iters={k} />);
    for (let i = 0; i < 80 && !r.get('ball'); i++) await act(async () => { await wait(20); });
    await r.advance(1 / 60, 60);
    expect(hold.body.translation().y).toBeCloseTo(fallHeight(5, 60, { substeps: k }).y, 3);
    expect(hold.body.linvel().y).toBeCloseTo(fallHeight(5, 60, { substeps: k }).v, 3);
    await r.unmount();
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Школьная формула и полунеявный Эйлер', text: 'Школьная `y = y0 − g·t²/2` — для непрерывного времени. Компьютер идёт кусочками: на каждом куске сначала меняет скорость (`v −= g·h`), потом двигает тело на `v·h` — то есть по уже новой скорости (так устроен полунеявный Эйлер из урока 43/07). Куски — это `h`. Чем они короче, тем ближе результат к формуле.' },
      { title: 'Подшаги внутри шага', text: 'Один шаг мира — 1/60 с. rapier делит его на `numSolverIterations` равных подшагов (по умолчанию 4): каждый длиной `h = 1/240` с. Для первого шага: четыре подшага дают смещение `g·h²·(1 + 2 + 3 + 4) = 10·g·h²`, то есть `0,625·g·dt²` (у `dt` в 16 раз больше, чем у `h`). Для `g = 9,81`: `0,625 · 9,81 / 3600 = 0,0017` — за первый шаг мяч падает на 1,7 мм, и в запуске `4,9983`.' },
      { title: 'Цикл', text: 'Достаточно двойного цикла «шаги × подшаги» без хитрых формул: внутри `v −= g·h; y += v·h`. Скорость в конце получается точно `−g·t` (в запуске `−9,81001` — совпадает), а вот высота зависит от числа подшагов: 1 → `0,01325`, 2 → `0,05413`, 4 → `0,07456`, 8 → `0,08477`, предел при бесконечном числе → `0,095` (школьный ответ). Эти числа из запуска: тест сравнивает вашу функцию с настоящим `Physics`.', code: "function fallHeight(y0, steps, { dt = 1 / 60, g = 9.81, substeps = 4 } = {}) {\n  const h = dt / substeps;\n  let y = y0, v = 0;\n  for (let i = 0; i < steps * substeps; i++) {\n    v -= g * h;\n    y += v * h;\n  }\n  return { y, v };\n}" },
      { title: 'Зачем это знать', text: 'В тестах и расчётах «когда мяч достигнет пола» нельзя брать школьную формулу и надеяться на точность до миллиметра: числа rapier зависят от `timeStep` и `numSolverIterations`. А ещё это объясняет, почему при смене `timeStep` игра «чуть по-другому» падает: меняется шаг `dt`, а значит и погрешность.' },
    ],
    mistakes: [
      'Считать один подшаг на шаг мира (`substeps = 1`): получится 0,01325 — это просто полунеявный Эйлер, но не то, что делает rapier по умолчанию.',
      'Менять порядок: сначала `y += v·h`, потом `v −= g·h` (явный Эйлер) — высота после 60 шагов будет другой.',
      'Забыть, что подшагов в цикле `steps · substeps`, а не `steps`: скорость выйдет в четыре раза меньше.',
      'Делить `dt` на `substeps` один раз снаружи и в цикле шагов использовать полный `dt`.',
    ],
  },
  hints: [
    'h = dt / substeps; всего итераций steps * substeps.',
    'Внутри цикла две строки: v -= g * h; y += v * h — именно в таком порядке.',
    'Проверьте себя на первом шаге: y должно стать 4,9983, v — минус 0,1635.',
  ],
});

export const createStepper = exercise({
  id: 'r3f-physics-stepper',
  title: '🔧 Фиксированный шаг: накопитель, зажим и интерполяция',
  level: 'S',
  env: 'react',
  starter: `
import { Suspense } from 'react';
import { Physics, RigidBody, useBeforePhysicsStep } from '@react-three/rapier'; // настоящий rapier — для сверки в тестах

// <Physics> не делает «один шаг на кадр». Кадры приходят с разной длиной (16 мс, 7 мс, 33 мс…), а физике нужен постоянный шаг,
// иначе результат зависит от FPS (урок 43/07). Поэтому Physics копит время и делает столько шагов, сколько в нём «помещается».
// Это схема «Fix Your Timestep» (Гленн Фидлер). Соберите её сами:
//
// createStepper({ timeStep = 1/60, interpolate = true, maxDelta = 0.5, onStep })  →  { frame(dt), accumulator }
//
//   frame(dt) вызывается раз в кадр, dt — длина кадра в секундах. Возвращает { steps, alpha }:
//   • timeStep === 'vary' — «переменный шаг»: один шаг длиной delta, steps: 1, alpha: 1;
//   • иначе:
//       delta = dt, зажатое в диапазон 0…maxDelta  (после паузы или свёрнутой вкладки dt бывает 5 секунд —
//                                                   без зажима мир сделает 300 шагов подряд и «подвесит» страницу);
//       accumulator += delta;
//       пока accumulator >= timeStep: вызвать onStep(timeStep), accumulator −= timeStep, steps++;
//       alpha = interpolate ? accumulator / timeStep : 1   (доля шага, на которую мир «не доехал»; её используют, чтобы
//                                                           нарисовать меш между прошлым и новым положением тела).
//   • onStep(delta) вызывается и в режиме vary — один раз, с зажатым delta;
//   • accumulator — свойство только для чтения (сколько времени «накоплено»).
function createStepper({ timeStep = 1 / 60, interpolate = true, maxDelta = 0.5, onStep = () => {} } = {}) {
  return {
    frame(dt) {
      return { steps: 0, alpha: 0 };
    },
    get accumulator() {
      return 0;
    },
  };
}
`,
  solution: `
import { Suspense } from 'react';
import { Physics, RigidBody, useBeforePhysicsStep } from '@react-three/rapier';

function createStepper({ timeStep = 1 / 60, interpolate = true, maxDelta = 0.5, onStep = () => {} } = {}) {
  let accumulator = 0;
  return {
    frame(dt) {
      const delta = Math.min(maxDelta, Math.max(0, dt));
      if (timeStep === 'vary') {
        onStep(delta);
        return { steps: 1, alpha: 1 };
      }
      accumulator += delta;
      let steps = 0;
      while (accumulator >= timeStep) {
        onStep(timeStep);
        accumulator -= timeStep;
        steps++;
      }
      return { steps, alpha: interpolate ? accumulator / timeStep : 1 };
    },
    get accumulator() {
      return accumulator;
    },
  };
}
`,
  tests: `
const counter = { n: 0, args: [] };
function Probe() {
  useBeforePhysicsStep(() => { counter.n++; });
  return null;
}
function World({ timeStep = 1 / 60 }) {
  return (
    <Suspense fallback={null}>
      <Physics timeStep={timeStep} interpolate={false}>
        <Probe />
        <RigidBody colliders="ball" gravityScale={0}><mesh name="m"><sphereGeometry args={[0.5]} /></mesh></RigidBody>
      </Physics>
    </Suspense>
  );
}
const wait = (ms) => new Promise((res) => setTimeout(res, ms));
const close = (a, b) => Math.abs(a - b) < 1e-9;

it('кадры 0,01 / 0,02 / 0,03: число шагов и остаток (числа из запуска настоящего Physics)', () => {
  const s = createStepper();
  let f = s.frame(0.01);
  expect(f.steps).toBe(0);
  expect(f.alpha).toBeCloseTo(0.6, 6);
  f = s.frame(0.02);
  expect(f.steps).toBe(1);
  expect(f.alpha).toBeCloseTo(0.8, 6);
  expect(s.accumulator).toBeCloseTo(0.013333, 5);
  f = s.frame(0.03);
  expect(f.steps).toBe(2);
  expect(f.alpha).toBeCloseTo(0.6, 6);
});

it('onStep получает постоянный timeStep, по разу на шаг', () => {
  const got = [];
  const s = createStepper({ timeStep: 1 / 30, onStep: (d) => got.push(d) });
  s.frame(0.01);
  s.frame(0.02);
  expect(got).toEqual([]);
  s.frame(0.04); // 0,01 + 0,02 + 0,04 = 0,07 → два шага по 1/30 (0,0667)
  expect(got).toEqual([1 / 30, 1 / 30]);
  expect(s.accumulator).toBeCloseTo(0.003333, 5);
});

it('зажим: кадр в 2 секунды даёт столько же шагов, сколько 0,5 с — 30', () => {
  let n = 0;
  const s = createStepper({ onStep: () => n++ });
  expect(s.frame(2).steps).toBe(30);
  expect(n).toBe(30);
  const s2 = createStepper({ maxDelta: 0.1 });
  expect(s2.frame(5).steps).toBe(6);
});

it('граница: накопилось ровно на шаг — шаг делается (≥, а не >)', () => {
  expect(createStepper({ timeStep: 0.25 }).frame(0.25).steps).toBe(1);
  expect(createStepper({ timeStep: 0.25 }).frame(0.5).steps).toBe(2);
});

it('отрицательный dt не откручивает время назад', () => {
  const s = createStepper();
  s.frame(0.01);
  const before = s.accumulator;
  expect(s.frame(-1).steps).toBe(0);
  expect(s.accumulator).toBe(before);
});

it('без интерполяции alpha всегда 1', () => {
  const s = createStepper({ interpolate: false });
  expect(s.frame(0.01).alpha).toBe(1);
  expect(s.frame(0.02).alpha).toBe(1);
});

it('vary: один шаг длиной dt (с зажимом), accumulator не копится', () => {
  const got = [];
  const s = createStepper({ timeStep: 'vary', onStep: (d) => got.push(d) });
  expect(s.frame(0.01)).toEqual({ steps: 1, alpha: 1 });
  expect(s.frame(2)).toEqual({ steps: 1, alpha: 1 });
  expect(got).toEqual([0.01, 0.5]);
  expect(s.accumulator).toBe(0);
});

it('сверка с настоящим Physics: число шагов в каждом кадре совпадает', async () => {
  const frames = [0.01, 0.02, 0.03, 0.045, 0.2, 2, 0.005, 0.017, 0.017];
  const r = await renderR3F(<World />);
  for (let i = 0; i < 80 && !r.get('m'); i++) await act(async () => { await wait(20); });
  const real = [];
  for (const dt of frames) {
    const before = counter.n;
    await r.advance(dt);
    real.push(counter.n - before);
  }
  const mine = createStepper();
  expect(frames.map((dt) => mine.frame(dt).steps)).toEqual(real);
  await r.unmount();
});

it('сверка с настоящим Physics: timeStep 1/30', async () => {
  const frames = [0.01, 0.02, 0.04, 0.05, 0.2];
  counter.n = 0;
  const r = await renderR3F(<World timeStep={1 / 30} />);
  for (let i = 0; i < 80 && !r.get('m'); i++) await act(async () => { await wait(20); });
  const real = [];
  for (const dt of frames) {
    const before = counter.n;
    await r.advance(dt);
    real.push(counter.n - before);
  }
  const mine = createStepper({ timeStep: 1 / 30 });
  expect(frames.map((dt) => mine.frame(dt).steps)).toEqual(real);
  await r.unmount();
});
`,
  walkthrough: {
    steps: [
      { title: 'Проблема: кадр ≠ шаг физики', text: 'Если делать «один шаг на кадр», при 144 Гц мир станет идти в 2,4 раза быстрее, чем при 60 Гц, а прыжок получится выше или ниже. Нужен шаг постоянной длины, независимо от кадров. Решение: **накопитель** — переменная, в которую каждый кадр добавляется прошедшее время; пока в ней есть хотя бы один целый шаг, делаем шаг и вычитаем его длину.' },
      { title: 'Накопитель на числах', text: 'Шаг `1/60 = 0,01667`. Кадры: `0,01` → накопилось 0,01 (шага нет, остаток 60 % шага, alpha 0,6). `0,02` → накопилось 0,03: один шаг, остаток 0,01333 (alpha 0,8). `0,03` → накопилось 0,04333: два шага, остаток 0,01 (alpha 0,6). Один кадр может дать 0, 1 или несколько шагов, но **в среднем** шагов столько, сколько нужно.', code: "accumulator += delta;\nwhile (accumulator >= timeStep) {\n  onStep(timeStep);\n  accumulator -= timeStep;\n  steps++;\n}" },
      { title: 'Зажим и «спираль смерти»', text: 'Вернулись на вкладку через 5 секунд — `dt = 5`. Без зажима накопитель выдал бы 300 шагов за один кадр, кадр занял бы секунды, следующий `dt` стал бы ещё больше, и страница зависла («спираль смерти»). `Physics` зажимает `dt` в 0…0,5: самое большее 30 шагов за кадр (в запуске настоящего Physics кадр в 2 секунды дал 30 шагов). Заодно `Math.max(0, dt)` не даёт отрицательному времени «открутить» накопитель назад.' },
      { title: 'alpha и режим vary', text: 'После цикла в накопителе осталась доля шага. Делённая на `timeStep`, она — `alpha`: на сколько «между шагами» мы сейчас. `Physics` рисует меш на этой доле между прошлым и новым положением тела (параметр `interpolate`), поэтому картинка плавная, хотя мир обновляется ровно 60 раз в секунду. Режим `timeStep="vary"` отказывается от накопителя: один шаг переменной длины на кадр; проще, но результат зависит от FPS.' },
    ],
    mistakes: [
      'Делать `if (accumulator >= timeStep)` вместо `while`: после долгого кадра мир отстанет и никогда не догонит.',
      'Вычитать из накопителя `delta` вместо `timeStep`: накопитель всегда будет около нуля, шагов не будет.',
      'Не зажимать `delta` сверху: кадр в 5 секунд даст 300 шагов.',
      'Считать `alpha` до цикла (а не после): интерполяция будет рисовать неверное положение.',
    ],
  },
  hints: [
    'Состояние — одна переменная accumulator в замыкании; frame(dt) её меняет, а геттер accumulator только возвращает.',
    'delta = Math.min(maxDelta, Math.max(0, dt)); в режиме vary — сразу onStep(delta) и { steps: 1, alpha: 1 }.',
    'После цикла while: alpha = interpolate ? accumulator / timeStep : 1.',
  ],
});

export const thrustPerFrame = exercise({
  id: 'r3f-physics-thrust',
  title: '🐞 Тяга зависит от FPS: импульс в useFrame',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { Suspense, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Physics, RigidBody, useBeforePhysicsStep } from '@react-three/rapier';

// Ракета без гравитации разгоняется: каждый «тик» ей прикладывают импульс вперёд (по x).
// Баг: на мониторе 30 Гц ракета разгоняется заметно слабее, чем на 60 Гц; при кадре в полсекунды — почти не разгоняется.
// Нужно: тяга не должна зависеть от того, сколько кадров в секунду рисует браузер. Тело и меш трогать не нужно —
// только решить, КОГДА прикладывать импульс.
export function Rocket() {
  const body = useRef(null);
  useFrame(() => {
    body.current?.applyImpulse({ x: 1, y: 0, z: 0 }, true);
  });
  return (
    <RigidBody ref={body} gravityScale={0} colliders="ball">
      <mesh name="rocket"><sphereGeometry args={[0.5]} /></mesh>
    </RigidBody>
  );
}
`,
  solution: `
import { Suspense, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Physics, RigidBody, useBeforePhysicsStep } from '@react-three/rapier';

export function Rocket() {
  const body = useRef(null);
  useBeforePhysicsStep(() => {
    body.current?.applyImpulse({ x: 1, y: 0, z: 0 }, true);
  });
  return (
    <RigidBody ref={body} gravityScale={0} colliders="ball">
      <mesh name="rocket"><sphereGeometry args={[0.5]} /></mesh>
    </RigidBody>
  );
}
`,
  tests: `
const wait = (ms) => new Promise((res) => setTimeout(res, ms));
async function flight(frameLength, frames) {
  const r = await renderR3F(
    <Suspense fallback={null}>
      <Physics interpolate={false}>
        <Rocket />
      </Physics>
    </Suspense>
  );
  for (let i = 0; i < 80 && !r.get('rocket'); i++) await act(async () => { await wait(20); });
  await r.advance(frameLength, frames);
  const mesh = r.get('rocket');
  mesh.updateWorldMatrix(true, false);
  const x = mesh.matrixWorld.elements[12];
  await r.unmount();
  return x;
}

it('за одну секунду на 60 и на 30 кадров/с ракета пролетает почти одинаково', async () => {
  const x60 = await flight(1 / 60, 60);
  const x30 = await flight(1 / 30, 30);
  expect(x60).toBeGreaterThan(1);
  expect(Math.abs(x30 - x60) / x60).toBeLessThan(0.08);
});

it('один кадр в полсекунды (30 шагов физики) — как 30 кадров по 1/60 с', async () => {
  const slow = await flight(0.5, 1);
  const fast = await flight(1 / 60, 30);
  expect(Math.abs(slow - fast) / fast).toBeLessThan(0.08);
});

it('число из запуска: за секунду при 60 кадрах/с ракета пролетает около 58 м (масса 0,5236, импульс 1 за шаг)', async () => {
  const x = await flight(1 / 60, 60);
  expect(x).toBeGreaterThan(55);
  expect(x).toBeLessThan(61);
});

it('тяга действительно есть: при 144 кадрах/с результат тот же', async () => {
  const x60 = await flight(1 / 60, 60);
  const x144 = await flight(1 / 144, 144);
  expect(Math.abs(x144 - x60) / x60).toBeLessThan(0.08);
});
`,
  walkthrough: {
    steps: [
      { title: 'Сколько раз сработал импульс', text: '`applyImpulse` в `useFrame` вызывается **раз в кадр**. Физика же идёт своим шагом 1/60 с. При 60 кадрах/с на секунду приходится 60 импульсов, при 30 кадрах/с — 30, при кадре в 0,5 с — один. Скорость ракеты — это сумма импульсов, поэтому ракета на медленном устройстве летит слабее. В запуске (через секунду): 60 кадров по 1/60 с — скорость 114,6 м/с (60 импульсов по 1,91) и путь 58,3 м; 30 кадров по 1/30 с — вдвое меньшая скорость, 57,3 м/с, и путь 13,8 м.' },
      { title: 'Что такое «раз в шаг»', text: 'Нужно прикладывать импульс **столько раз, сколько физика сделала шагов**. Для этого есть хук `useBeforePhysicsStep(callback)`: `Physics` вызывает его перед каждым шагом мира, а не перед каждым кадром. При кадре в 0,5 с шагов 30 — и импульсов 30; при 30 кадрах/с на кадр приходится по два шага — и два импульса. Количество шагов на секунду всегда 60, значит, и импульсов 60.', code: "useBeforePhysicsStep(() => {\n  body.current?.applyImpulse({ x: 1, y: 0, z: 0 }, true);\n});" },
      { title: 'Что остаётся от разницы', text: 'При 30 Гц результат всё равно отличается на 1–2 % из-за того, что часть шагов приходится на границу кадра (нулевой первый кадр, накопитель из шага 1/60). Тест допускает 8 %: по сравнению с разницей вдвое, которую давал баг, это незаметно.' },
      { title: 'Похожие места', text: 'То же правило — для любой «силы, которая действует постоянно»: тяга, магнит, ветер. Если нужно именно «раз в кадр» (например, дёрнуть камеру), используют `useFrame`, но воздействие **на физику** — только в `useBeforePhysicsStep`. Кроме импульсов, так же правят скорость: `setLinvel` на каждом шаге.' },
    ],
    mistakes: [
      'Умножать импульс на `delta` кадра в `useFrame`: получится «сила на секунду», но физика шагает своим шагом, и скорость всё равно зависит от того, сколько шагов пришлось на кадр; надёжнее привязать воздействие к самим шагам.',
      'Менять `timeStep` на `vary`, чтобы «починить»: тяга станет зависеть от FPS по-другому (ступенчато), и физика потеряет повторяемость.',
      'Ставить `applyImpulse` в `useAfterPhysicsStep`: оно тоже вызывается по разу на шаг, но влияние проявится только на следующем шаге — задержка в один шаг.',
      'Прикладывать импульс из `useEffect`: это вообще не «раз в тик», а раз на изменение зависимостей.',
    ],
  },
  hints: [
    'В rapier-обёртке есть хук, который вызывается перед каждым шагом физики, а не перед каждым кадром.',
    'Замените useFrame на useBeforePhysicsStep — тело функции остаётся тем же.',
    'Проверьте себя числом: за секунду при 60 кадрах/с ракета проходит около 58 м.',
  ],
});

export const coinPickup = exercise({
  id: 'r3f-physics-coin',
  title: 'Монетка-сенсор: подобрать один раз и не мешать падению',
  level: 'M',
  env: 'react',
  starter: `
import { Suspense, useState } from 'react';
import { Physics, RigidBody, CuboidCollider } from '@react-three/rapier';

// Монета — неподвижное тело с «зоной подбора». Нужно:
//   • зона — СЕНСОР: шарик пролетает сквозь неё, не отскакивая (твёрдый коллайдер, как в заготовке, шарик отбросит);
//   • коллайдер задан руками, поэтому на теле нужен colliders={false}: иначе Physics по умолчанию (colliders="cuboid") построит
//     ещё один, автоматический, по мешу — и он помешает;
//   • событие «вошёл» — onIntersectionEnter на RigidBody (для сенсоров это не onCollisionEnter!);
//   • монета подбирается ровно один раз: после подбора её нет в сцене (меш с именем "coin" исчезает вместе с телом),
//     onCollect вызывается один раз, даже если шарик ещё долго летит внутри зоны.
// Зона — куб 1×1×1 вокруг position (CuboidCollider args — половины размеров!).
export function Coin({ position, onCollect }) {
  return (
    <RigidBody type="fixed" position={position}>
      <CuboidCollider args={[0.5, 0.5, 0.5]} />
      <mesh name="coin"><cylinderGeometry args={[0.3, 0.3, 0.05, 24]} /><meshStandardMaterial color="gold" /></mesh>
    </RigidBody>
  );
}
`,
  solution: `
import { Suspense, useState } from 'react';
import { Physics, RigidBody, CuboidCollider } from '@react-three/rapier';

export function Coin({ position, onCollect }) {
  const [taken, setTaken] = useState(false);
  if (taken) return null;
  return (
    <RigidBody
      type="fixed"
      colliders={false}
      position={position}
      onIntersectionEnter={() => {
        setTaken(true);
        onCollect();
      }}
    >
      <CuboidCollider sensor args={[0.5, 0.5, 0.5]} />
      <mesh name="coin"><cylinderGeometry args={[0.3, 0.3, 0.05, 24]} /><meshStandardMaterial color="gold" /></mesh>
    </RigidBody>
  );
}
`,
  tests: `
const wait = (ms) => new Promise((res) => setTimeout(res, ms));
const hold = { ball: null };

function Level({ coinX = 0, onCollect }) {
  return (
    <Suspense fallback={null}>
      <Physics interpolate={false}>
        <Coin position={[coinX, 1, 0]} onCollect={onCollect} />
        <RigidBody ref={(b) => { hold.ball = b; }} position={[0, 4, 0]} colliders="ball">
          <mesh name="ball"><sphereGeometry args={[0.3]} /></mesh>
        </RigidBody>
      </Physics>
    </Suspense>
  );
}
async function ready(r) {
  for (let i = 0; i < 80 && !r.get('ball'); i++) await act(async () => { await wait(20); });
}

it('шарик падает сквозь монету: один сбор, монеты в сцене больше нет', async () => {
  let n = 0;
  const r = await renderR3F(<Level onCollect={() => n++} />);
  await ready(r);
  expect(r.get('coin')).toBeTruthy();
  await r.advance(1 / 60, 90);
  expect(n).toBe(1);
  expect(r.get('coin')).toBeFalsy();
  await r.unmount();
});

it('сенсор не тормозит шарик: скорость в полёте — как у свободного падения', async () => {
  const r = await renderR3F(<Level onCollect={() => {}} />);
  await ready(r);
  await r.advance(1 / 60, 60);
  expect(hold.ball.linvel().y).toBeCloseTo(-9.81, 1);
  expect(hold.ball.translation().y).toBeLessThan(1);
  await r.unmount();
});

it('шарик мимо монеты (x = 3): монета на месте, сбора нет', async () => {
  let n = 0;
  const r = await renderR3F(<Level coinX={3} onCollect={() => n++} />);
  await ready(r);
  await r.advance(1 / 60, 90);
  expect(n).toBe(0);
  expect(r.get('coin')).toBeTruthy();
  await r.unmount();
});

it('до встречи ничего не собрано', async () => {
  let n = 0;
  const r = await renderR3F(<Level onCollect={() => n++} />);
  await ready(r);
  await r.advance(1 / 60, 5);
  expect(n).toBe(0);
  await r.unmount();
});
`,
  walkthrough: {
    steps: [
      { title: 'Твёрдый и сенсорный коллайдер', text: 'Обычный коллайдер — «стена»: тела отталкиваются, мир считает контакты. Коллайдер с `sensor` — «зона»: тела проходят насквозь, а мир сообщает только «вошёл» и «вышел». Для монеты, чекпоинта, зоны урона нужен именно сенсор. В заготовке коллайдер твёрдый — шарик отскочит от «воздуха».' },
      { title: 'Какое событие', text: 'У сенсоров свои события: `onIntersectionEnter` и `onIntersectionExit`. `onCollisionEnter` для сенсора **не вызывается** (так устроен `Physics`: сначала для старта пары вызывается `contactPair`, а у сенсора контактов нет; в запуске у шарика, пролетевшего сквозь сенсор, `onIntersectionEnter` сработал, а `onCollisionEnter` — только при ударе о пол). Обработчик можно повесить на `RigidBody` (достаточно одного на теле) или на сам коллайдер.', code: "<RigidBody type=\"fixed\" position={position}\n  onIntersectionEnter={() => { /* … */ }}>\n  <CuboidCollider sensor args={[0.5, 0.5, 0.5]} />\n</RigidBody>" },
      { title: 'colliders={false}', text: 'Мы задали коллайдер руками (`CuboidCollider`), но внутри тела лежит ещё и меш-монета. `Physics` по умолчанию строит автоматический коллайдер из **каждого** меша внутри `RigidBody` (параметр `colliders`, по умолчанию `"cuboid"`) — и добавит его **к** вашему. Когда коллайдеры заданы руками, на теле ставят `colliders={false}`. Без него в запуске размонтирование монеты роняло wasm (`RuntimeError: unreachable`); с ним — нет.' },
      { title: 'Один раз', text: '«Вошёл» приходит один раз за встречу, не каждый кадр, но монету всё равно надо защитить: состояние `taken` в React. После `setTaken(true)` компонент возвращает `null`, и R3F снимает с мира тело и коллайдер (в `useImperativeInstance` при размонтировании вызывается `world.removeRigidBody`). Обратите внимание: `onCollect` вызывается из обработчика физики — это не рендер, поэтому `setState` здесь можно (в отличие от `useFrame`: см. 41/01).' },
      { title: 'Проверка', text: 'Тест строит мир с настоящим `Physics` и шариком, который падает с высоты 4 сквозь монету на высоте 1. Он проверяет: сбор один, монеты нет, скорость шарика не изменилась (сенсор не тормозит), мимо — ничего не происходит.' },
    ],
    mistakes: [
      'Оставить твёрдый коллайдер и ловить `onCollisionEnter`: шарик отскочит от монеты, подбор «работает», но физика ломается.',
      'Повесить `onCollisionEnter` на сенсор: событие не придёт, и монета никогда не подберётся.',
      'Не защититься от повторных вызовов: при быстрой смене сцены обработчик может сработать дважды — состояние `taken` решает.',
      'Забыть `colliders={false}`: по умолчанию `Physics` строит коллайдер из каждого меша внутри тела, и рядом с вашим сенсором появляется ещё один, автоматический. В запуске размонтирование такой монеты (с мешем и ручным коллайдером) роняло wasm с `RuntimeError: unreachable`; причину не выясняли, но с `colliders={false}` падения нет.',
      'Передать в `args` полные размеры (1, 1, 1): зона получится 2×2×2.',
    ],
  },
  hints: [
    'Сенсор — это свойство коллайдера: sensor.',
    'Для сенсоров событие называется не Collision, а Intersection.',
    'Состояние taken в useState; пока оно false — рисуем тело, после — возвращаем null.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const eventQuiz = quiz({
  id: 'r3f-physics-event-quiz',
  level: 'M',
  question: 'Шарик пролетает насквозь через сенсорную зону (коллайдер с sensor). На шарике повешены onCollisionEnter, onCollisionExit, onIntersectionEnter, onIntersectionExit. Что сработает на самом деле?',
  options: [
    { text: 'onIntersectionEnter при входе; при выходе — и onIntersectionExit, и onCollisionExit; onCollisionEnter не сработает', correct: true, explain: 'Из запуска rapier-обёртки 2.2.0: вход сенсора даёт только onIntersectionEnter (для onCollisionEnter обёртка ищет контактную пару — у сенсора её нет), а на выходе «Exit»-ветка кода не проверяет, сенсор ли это, поэтому приходит и onCollisionExit, и onIntersectionExit. Ловить выход лучше через onIntersectionExit.' },
    { text: 'Только onCollisionEnter и onCollisionExit', explain: 'Для сенсоров «столкновения» не считаются: вход приходит как «пересечение» (Intersection).' },
    { text: 'Ни одно: сенсор — это не коллайдер и событий не даёт', explain: 'Сенсор — полноценный коллайдер без твёрдости. События пересечений у него как раз и есть.' },
    { text: 'Все четыре по одному разу: Enter и Exit для каждого вида', explain: 'onCollisionEnter не сработает — в запуске его не было.' },
  ],
});

export const tunnelQuiz = quiz({
  id: 'r3f-physics-tunnel-quiz',
  level: 'M',
  question: 'Маленький быстрый шарик (радиус 0,1, скорость 100 м/с) падает на тонкий пол (толщина 0,1). Шаг физики 1/60 с. Без ccd шарик пролетел пол насквозь (в запуске через 12 кадров он был на y = −13,5). Почему и что делать?',
  options: [
    { text: 'За один шаг шарик проходит 100/60 ≈ 1,67 м — больше, чем толщина пола вместе с самим шариком, и на шаге столкновение просто не обнаруживается; включить ccd на теле (continuous collision detection)', correct: true, explain: 'Мир проверяет контакты только в положениях на концах шага. С ccd (у RigidBody есть пропс ccd) rapier проверяет путь шарика между шагами: в запуске с ccd шарик остался на полу (y = 0,143 — верх пола 0,05 + радиус 0,1).' },
    { text: 'Нужно уменьшить масштаб сцены в 10 раз', explain: 'Относительные размеры не изменятся: всё станет в 10 раз меньше и медленнее — но тогда это уже другая задача, а не решение.' },
    { text: 'Нужно поставить interpolate={false}', explain: 'interpolate влияет только на то, как рисуется меш между шагами; на обнаружение столкновений он не влияет.' },
    { text: 'Нужно поставить timeStep="vary"', explain: 'Шаг станет ещё больше при просадке кадров, а туннелирование — чаще.' },
  ],
});

export const writeQuiz = quiz({
  id: 'r3f-physics-write-quiz',
  level: 'M',
  question: 'Внутри RigidBody лежит меш. Вы в useFrame пишете mesh.position.x += 0.1. Что произойдёт?',
  options: [
    { text: 'Тело и коллайдер не двигаются; меш сдвигается относительно тела (в запуске после position.x = 20 при теле в x = 9 мировой x меша стал 29) и «отрывается» от собственного коллайдера', correct: true, explain: 'Физика двигает объект RigidBody (его object3D), а меш — потомок с локальным смещением. Тело об этом не узнаёт. Для перемещения тела: setTranslation, setNextKinematicTranslation (у kinematic-тела) или скорость через setLinvel / импульсы.' },
    { text: 'Тело послушно поедет за мешем', explain: 'Связь односторонняя: физика пишет в сцену, сцена в физику сама не пишет.' },
    { text: 'Ничего: R3F запрещает менять position внутри RigidBody', explain: 'Запрета нет, вы просто двигаете не то, что нужно.' },
    { text: 'rapier выбросит ошибку', explain: 'Ошибки не будет, и это самое неприятное: баг молча проявляется как «фантомные» столкновения.' },
  ],
});

export const stepQuiz = quiz({
  id: 'r3f-physics-step-quiz',
  level: 'M',
  question: 'Пользователь с монитором 144 Гц. В <Physics> стоит timeStep по умолчанию (1/60). Что происходит в каждом кадре?',
  options: [
    { text: 'Кадр длится ≈ 0,0069 с: в большинстве кадров шагов физики 0, примерно в каждом втором-третьем — 1; в среднем 60 шагов в секунду, как и на 60 Гц; при interpolate (по умолчанию) меш рисуется между прошлым и новым положениями тела', correct: true, explain: 'Накопитель набирает 0,0069 за кадр, а на шаг нужно 0,0167. Шагов на секунду всегда 60 — физика не ускоряется на быстрых экранах; плавность движения даёт интерполяция. Порядок шагов по кадрам: 0 0 1 0 1 0 0 1 0 1 0 0 (счёт по накопителю).' },
    { text: 'Один шаг на кадр: на 144 Гц физика идёт в 2,4 раза быстрее', explain: 'Так сделан timeStep="vary" (шаг по длине кадра), но не режим по умолчанию. Для 144 Гц фиксированный шаг как раз и нужен.' },
    { text: 'Кадр пропускается, пока не накопится 1/60 с', explain: 'Кадры рисуются как обычно; пропускаются не кадры, а шаги физики.' },
    { text: 'Физика идёт на 144 шагов в секунду, потому что R3F выставляет timeStep по частоте монитора', explain: 'R3F ничего не выставляет: шаг задаёте вы пропсом timeStep.' },
  ],
});
