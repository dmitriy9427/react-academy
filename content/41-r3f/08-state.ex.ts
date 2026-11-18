import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const gameLive = playground({
  id: 'r3f-state-game',
  env: 'react',
  title: 'Игровой стор: клик по кубу, HUD поверх холста и счётчики перерисовок',
  code: `
import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

// Один стор на всё приложение. Лежит в модуле — не в React, поэтому ему не нужны провайдеры
// и граница <Canvas> ему не мешает: и HUD (обычный HTML), и сцена читают его одинаково.
const useGame = create((set) => ({
  score: 0,
  health: 100,
  spin: 1, // скорость вращения: меняется «часто», читать в кадре
  addScore: (n) => set((s) => ({ score: s.score + n })),
  hit: (n) => set((s) => ({ health: Math.max(0, s.health - n) })),
  reset: () => set({ score: 0, health: 100 }),
}));

const renders = { cube: 0, score: 0, health: 0, hud: 0 };
const bump = (key) => {
  renders[key]++;
  const el = document.getElementById('r-' + key);
  if (el) el.textContent = String(renders[key]);
};

function Cube({ x }) {
  bump('cube');
  const ref = useRef();
  const addScore = useGame((s) => s.addScore); // функция в сторе не меняется — перерисовок нет
  // Скорость читаем в момент кадра: getState() — не подписка, перерисовки не будит.
  useFrame((_, dt) => { ref.current.rotation.y += useGame.getState().spin * dt; });
  return (
    <mesh ref={ref} position={[x, 0, 0]} onClick={() => addScore(1)}>
      <boxGeometry />
      <meshStandardMaterial color="#ff8800" />
    </mesh>
  );
}

// У каждого HUD-поля свой селектор: очки не будят здоровье, здоровье не будит очки.
function Score() { bump('score'); return <b>{useGame((s) => s.score)}</b>; }
function Health() { bump('health'); return <b>{useGame((s) => s.health)}</b>; }
// Два поля одним селектором: объект нужно оборачивать в useShallow (иначе бесконечный цикл).
function Both() {
  bump('hud');
  const { score, health } = useGame(useShallow((s) => ({ score: s.score, health: s.health })));
  return <small>(вместе: {score}/{health})</small>;
}

export default function App() {
  const hit = useGame((s) => s.hit);
  const reset = useGame((s) => s.reset);
  return (
    <div style={{ position: 'relative', height: 340, background: '#0f1115', color: '#ddd', font: '14px sans-serif' }}>
      <Canvas camera={{ position: [0, 1.5, 6] }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 4, 2]} intensity={2} />
        {[-2, 0, 2].map((x) => <Cube key={x} x={x} />)}
      </Canvas>
      {/* HUD — обычный HTML поверх холста; pointer-events: none, чтобы клики доходили до кубов */}
      <div style={{ position: 'absolute', top: 8, left: 8, pointerEvents: 'none' }}>
        Очки <Score /> · здоровье <Health /> <Both />
      </div>
      <div style={{ position: 'absolute', top: 8, right: 8 }}>
        <button onClick={() => hit(10)}>−10 здоровья</button>{' '}
        <button onClick={reset}>сброс</button>
      </div>
      <div style={{ position: 'absolute', left: 8, bottom: 8 }}>
        рендеров: куб (×3 при монтировании) <b id="r-cube">0</b>, очки <b id="r-score">0</b>, здоровье <b id="r-health">0</b>, вместе <b id="r-hud">0</b>
        <br />Кликайте по кубам — растут очки и «очки», но не «здоровье»; кнопка меняет здоровье, но не очки.
      </div>
    </div>
  );
}
`,
});

export const transientHud = playground({
  id: 'r3f-state-transient',
  env: 'react',
  title: 'Transient updates: число из кадра на экране без перерисовок',
  code: `
import { useEffect, useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';

// Позиция меняется 60 раз в секунду. Пишет её кадр (setState) — читать её HUD-у можно двумя способами.
const useShip = create(subscribeWithSelector(() => ({ x: 0 })));

const renders = { naive: 0, transient: 0 };

function Ship() {
  const ref = useRef();
  useFrame((state) => {
    const x = Math.sin(state.clock.elapsedTime) * 2;
    ref.current.position.x = x;
    useShip.setState({ x }); // запись в стор из кадра — это не React, перерисовок сама по себе нет
  });
  return (<mesh ref={ref}><coneGeometry args={[0.4, 1, 4]} /><meshStandardMaterial color="#ff8800" /></mesh>);
}

// Способ 1: подписка через хук. Число меняется 60 раз в секунду — компонент вызывается 60 раз в секунду.
function NaiveReadout() {
  renders.naive++;
  const x = useShip((s) => s.x);
  return <span>x = {x.toFixed(2)} (рендеров: <b>{renders.naive}</b>)</span>;
}

// Способ 2: подписка вне React. Компонент вызван один раз; текст в DOM меняем руками по ref.
function TransientReadout() {
  renders.transient++;
  const ref = useRef();
  useEffect(
    () => useShip.subscribe((s) => s.x, (x) => { ref.current.textContent = x.toFixed(2); }),
    []
  );
  return <span>x = <span ref={ref}>0.00</span> (рендеров: <b>{renders.transient}</b>, число не растёт)</span>;
}

export default function App() {
  return (
    <div style={{ position: 'relative', height: 280, background: '#0f1115', color: '#ddd', font: '14px sans-serif' }}>
      <Canvas camera={{ position: [0, 0, 6] }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 4, 2]} intensity={2} />
        <Ship />
      </Canvas>
      <div style={{ position: 'absolute', top: 8, left: 8 }}>
        <div><NaiveReadout /></div>
        <div><TransientReadout /></div>
      </div>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const scoreHud = exercise({
  id: 'r3f-state-score-hud',
  title: 'HUD: у каждого поля свой селектор',
  level: 'J',
  env: 'react',
  starter: `
import { create } from 'zustand';

// Не меняй: стор игры.
export const useGame = create((set) => ({
  score: 0,
  health: 100,
  addScore: (n) => set((s) => ({ score: s.score + n })),
  hit: (n) => set((s) => ({ health: s.health - n })),
}));

globalThis.__renders = { score: 0, health: 0 }; // не удаляй: тесты считают вызовы компонентов

// Очки и здоровье — отдельные компоненты. Сейчас каждый читает стор целиком (useGame()),
// поэтому смена здоровья перерисовывает очки и наоборот.
// Нужно: Score перерисовывается только когда меняется score, Health — только когда меняется health.
function Score() {
  globalThis.__renders.score++;
  const game = useGame();
  return <b data-testid="score">{game.score}</b>;
}

function Health() {
  globalThis.__renders.health++;
  const game = useGame();
  return <b data-testid="health">{game.health}</b>;
}

export default function Hud() {
  return (
    <p>
      Очки <Score /> · здоровье <Health />
    </p>
  );
}
`,
  solution: `
import { create } from 'zustand';

export const useGame = create((set) => ({
  score: 0,
  health: 100,
  addScore: (n) => set((s) => ({ score: s.score + n })),
  hit: (n) => set((s) => ({ health: s.health - n })),
}));

globalThis.__renders = { score: 0, health: 0 };

function Score() {
  globalThis.__renders.score++;
  const score = useGame((s) => s.score);
  return <b data-testid="score">{score}</b>;
}

function Health() {
  globalThis.__renders.health++;
  const health = useGame((s) => s.health);
  return <b data-testid="health">{health}</b>;
}

export default function Hud() {
  return (
    <p>
      Очки <Score /> · здоровье <Health />
    </p>
  );
}
`,
  tests: `
const reset = async () => { await act(async () => { useGame.setState({ score: 0, health: 100 }); }); };

it('показывает очки и здоровье из стора и обновляет их', async () => {
  await reset();
  render(<Hud />);
  expect(screen.getByTestId('score').textContent).toBe('0');
  expect(screen.getByTestId('health').textContent).toBe('100');
  await act(async () => { useGame.getState().addScore(15); });
  await act(async () => { useGame.getState().hit(30); });
  expect(screen.getByTestId('score').textContent).toBe('15');
  expect(screen.getByTestId('health').textContent).toBe('70');
});

it('очки не перерисовываются при смене здоровья', async () => {
  await reset();
  render(<Hud />);
  const before = globalThis.__renders.score;
  await act(async () => { useGame.getState().hit(10); });
  await act(async () => { useGame.getState().hit(10); });
  expect(globalThis.__renders.score).toBe(before);
});

it('здоровье не перерисовывается при смене очков', async () => {
  await reset();
  render(<Hud />);
  const before = globalThis.__renders.health;
  await act(async () => { useGame.getState().addScore(1); });
  await act(async () => { useGame.getState().addScore(1); });
  expect(globalThis.__renders.health).toBe(before);
});

it('то же значение — без перерисовки', async () => {
  await reset();
  render(<Hud />);
  const before = globalThis.__renders.score;
  await act(async () => { useGame.setState({ score: 0 }); });
  expect(globalThis.__renders.score).toBe(before);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает useGame() без аргументов', text: 'Хук без селектора возвращает **всё состояние**, а подписывается на **любое** его изменение. `Score` вызван заново при смене здоровья — хотя читает только `score`. В игре, где здоровье, очки, патроны и таймер меняются каждую секунду, так перерисовывается весь HUD.' },
      { title: 'Селектор — «что именно ты читаешь»', text: 'Передайте хуку функцию: `useGame((s) => s.score)`. Zustand вызывает её после каждого `setState` и сравнивает результат с прошлым через `Object.is`. Число то же — React компонент не трогает.', code: "const score = useGame((s) => s.score);" },
      { title: 'То же для здоровья', text: 'В `Health` — `(s) => s.health`. Теперь каждый компонент подписан на своё поле.', code: "const health = useGame((s) => s.health);" },
      { title: 'Почему «то же значение» тоже без перерисовки', text: '`setState({ score: 0 })`, когда очки уже 0: стор оповещает подписчиков, но селектор снова вернул `0`, `Object.is(0, 0)` — истина, и React пропускает компонент.' },
    ],
    mistakes: [
      'Оставить `useGame()` и «достать нужное» деструктуризацией (`const { score } = useGame()`): подписка всё равно на весь стор.',
      'Написать селектор, который возвращает новый объект (`(s) => ({ score: s.score })`): в zustand 5 это бесконечный цикл — разбор в следующей задаче.',
      'Читать поле через `useGame.getState().score` в теле компонента: это не подписка, число на экране перестанет обновляться.',
    ],
  },
  hints: [
    'Хук принимает функцию-селектор: useGame((s) => ...).',
    'Селектор должен вернуть одно примитивное значение — число.',
  ],
});

export const objectSelector = exercise({
  id: 'r3f-state-object-selector',
  title: '🐞 Селектор вернул новый объект — «Maximum update depth exceeded»',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { create } from 'zustand';

// Не меняй: стор.
export const useGame = create(() => ({ score: 0, health: 100, level: 1 }));

globalThis.__renders = 0; // не удаляй

// Баг: компонент падает при первом показе — React пишет «The result of getSnapshot should be cached
// to avoid an infinite loop» и «Maximum update depth exceeded».
// Нужно: читать score и health одним селектором-объектом (не двумя хуками!), чтобы
//  • компонент показывался,
//  • смена level его НЕ перерисовывала,
//  • смена score или health — перерисовывала один раз.
export default function Status() {
  globalThis.__renders++;
  const { score, health } = useGame((s) => ({ score: s.score, health: s.health }));
  return (
    <p>
      Счёт {score} · здоровье {health}
    </p>
  );
}
`,
  solution: `
import { create } from 'zustand';
import { useShallow } from 'zustand/react/shallow';

export const useGame = create(() => ({ score: 0, health: 100, level: 1 }));

globalThis.__renders = 0;

export default function Status() {
  globalThis.__renders++;
  const { score, health } = useGame(useShallow((s) => ({ score: s.score, health: s.health })));
  return (
    <p>
      Счёт {score} · здоровье {health}
    </p>
  );
}
`,
  tests: `
const reset = async () => { await act(async () => { useGame.setState({ score: 0, health: 100, level: 1 }); }); };

it('компонент показывается и читает оба поля', async () => {
  await reset();
  const { container } = render(<Status />);
  expect(container.textContent).toBe('Счёт 0 · здоровье 100');
});

it('смена поля вне селектора не перерисовывает', async () => {
  await reset();
  render(<Status />);
  const before = globalThis.__renders;
  await act(async () => { useGame.setState({ level: 2 }); });
  await act(async () => { useGame.setState({ level: 3 }); });
  expect(globalThis.__renders).toBe(before);
});

it('смена score или health перерисовывает по одному разу', async () => {
  await reset();
  const { container } = render(<Status />);
  const before = globalThis.__renders;
  await act(async () => { useGame.setState({ score: 5 }); });
  expect(globalThis.__renders).toBe(before + 1);
  expect(container.textContent).toBe('Счёт 5 · здоровье 100');
  await act(async () => { useGame.setState({ health: 60 }); });
  expect(globalThis.__renders).toBe(before + 2);
  expect(container.textContent).toBe('Счёт 5 · здоровье 60');
});

it('то же значение — без перерисовки', async () => {
  await reset();
  render(<Status />);
  const before = globalThis.__renders;
  await act(async () => { useGame.setState({ score: 0, health: 100 }); });
  expect(globalThis.__renders).toBe(before);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что требует React от подписки', text: 'Хук `useSyncExternalStore` (внутри zustand) спрашивает у стора «снимок» и сравнивает его с прошлым через `Object.is`. Если сравнение «не равно» — компонент вызывается заново. Требование: пока стор не менялся, снимок должен быть **тем же самым значением**.' },
      { title: 'Почему объект ломает это', text: 'Селектор `(s) => ({ score: s.score, health: s.health })` создаёт **новый объект при каждом вызове**. Два вызова подряд, стор не менялся — `{...} !== {...}`. React решает, что снимок поменялся, перерисовывает, снова спрашивает, снова новый объект… и после ~50 кругов падает с «Maximum update depth exceeded».' },
      { title: 'useShallow: «объект новый, а содержимое то же»', text: '`useShallow(селектор)` запоминает прошлый результат и сравнивает **поля** (поверхностно, `Object.is` для каждого). Если все поля те же — возвращает **прошлый объект**, и снимок остаётся тем же.', code: "import { useShallow } from 'zustand/react/shallow';\nconst { score, health } = useGame(\n  useShallow((s) => ({ score: s.score, health: s.health }))\n);" },
      { title: 'Что получилось', text: 'Поменялся `level` — оба поля те же, снимок тот же, компонент не вызывается. Поменялся `score` — поля разные, возвращается новый объект, один перерисованный кадр.' },
    ],
    mistakes: [
      'Решить «проблему» двумя хуками подряд (`useGame(s => s.score)` и `useGame(s => s.health)`) — работает, но задача просит один селектор-объект: так проще передавать целую группу полей.',
      'Обернуть в `useMemo`/`useCallback` сам селектор: он и так не пересоздаётся проблемой; важен результат, а не функция.',
      'Использовать `useShallow` для глубоких структур: сравнивает только первый уровень, вложенный объект `{ pos: {x} }` снова даст «новый» снимок.',
    ],
  },
  hints: [
    'Ошибка — не в сторе: селектор создаёт новый объект на каждый вызов.',
    'В zustand есть готовая обёртка для таких селекторов в zustand/react/shallow.',
  ],
});

export const frameReads = exercise({
  id: 'r3f-state-frame-reads',
  title: '🐞 Пуля летит через стор, а компонент перерисовывается 60 раз в секунду',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { create } from 'zustand';

// Не меняй: стор и Driver. Driver каждый кадр двигает пулю на 2 единицы в секунду.
const useShot = create(() => ({ x: 0, color: 'orange' }));
globalThis.__useShot = useShot;
globalThis.__renders = 0; // не удаляй

function Driver() {
  useFrame((_, dt) => {
    useShot.setState((s) => ({ x: s.x + 2 * dt }));
  });
  return null;
}

// Баг: Bullet читает x через хук, поэтому React вызывает его на КАЖДЫЙ кадр (60 раз в секунду).
// Нужно: x читать в useFrame через getState() и писать прямо в позицию меша (ref);
// на color подписаться селектором (меняется редко) — Bullet перерисовывается только из-за цвета.
function Bullet() {
  globalThis.__renders++;
  const { x, color } = useShot();
  return (
    <mesh name="bullet" position-x={x}>
      <sphereGeometry args={[0.2]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

export default function Scene() {
  return (
    <>
      <Driver />
      <Bullet />
    </>
  );
}
`,
  solution: `
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { create } from 'zustand';

const useShot = create(() => ({ x: 0, color: 'orange' }));
globalThis.__useShot = useShot;
globalThis.__renders = 0;

function Driver() {
  useFrame((_, dt) => {
    useShot.setState((s) => ({ x: s.x + 2 * dt }));
  });
  return null;
}

function Bullet() {
  globalThis.__renders++;
  const ref = useRef();
  const color = useShot((s) => s.color);
  useFrame(() => {
    ref.current.position.x = useShot.getState().x;
  });
  return (
    <mesh name="bullet" ref={ref}>
      <sphereGeometry args={[0.2]} />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

export default function Scene() {
  return (
    <>
      <Driver />
      <Bullet />
    </>
  );
}
`,
  tests: `
const flush = () => act(async () => {});
const reset = () => act(async () => { globalThis.__useShot.setState({ x: 0, color: 'orange' }); });

it('пуля летит: за секунду (60 кадров по 1/60) — две единицы', async () => {
  await reset();
  const r = await renderR3F(<Scene />);
  await r.advance(1 / 60, 60);
  await flush();
  expect(globalThis.__useShot.getState().x).toBeCloseTo(2, 3);
  expect(r.get('bullet').position.x).toBeCloseTo(2, 1);
});

it('Bullet не перерисовывается из-за движения', async () => {
  await reset();
  const r = await renderR3F(<Scene />);
  await flush();
  const before = globalThis.__renders;
  await r.advance(1 / 60, 60);
  await flush();
  expect(globalThis.__renders).toBe(before);
});

it('цвет по-прежнему меняется: одна перерисовка на смену', async () => {
  await reset();
  const r = await renderR3F(<Scene />);
  await flush();
  const before = globalThis.__renders;
  await act(async () => { globalThis.__useShot.setState({ color: 'blue' }); });
  expect(r.get('bullet').material.color.getHexString()).toBe('0000ff');
  expect(globalThis.__renders).toBe(before + 1);
});

it('позиция читается в момент кадра, а не копится в компоненте', async () => {
  await reset();
  const r = await renderR3F(<Scene />);
  await r.advance(1 / 60);
  await act(async () => { globalThis.__useShot.setState({ x: 10 }); });
  await r.advance(1 / 60);
  expect(r.get('bullet').position.x).toBeGreaterThan(9.9);
});
`,
  walkthrough: {
    steps: [
      { title: 'Сколько стоит чтение через хук', text: '`useShot()` подписывает `Bullet` на **любое** изменение стора. `Driver` меняет `x` каждый кадр — значит, 60 вызовов `Bullet` в секунду, и каждый строит JSX и сравнивает его с прошлым — ради одного числа, которое и так можно записать в объект three напрямую (то же правило, что в 41/01: «никакого `setState` в кадре»).' },
      { title: 'Запись в стор из кадра — не проблема', text: '`useShot.setState(...)` в `Driver` — это не `setState` React. Если на стор никто не подписан через хук, перерисовывать нечего. Проблема только в читателях, которые читают при рендере.' },
      { title: 'Позицию — читать в кадре', text: '`useShot.getState()` — вернуть текущее состояние **без подписки**. В `useFrame` пишем число прямо в меш, минуя React.', code: "useFrame(() => {\n  ref.current.position.x = useShot.getState().x;\n});" },
      { title: 'Цвет — по-прежнему через селектор', text: 'Цвет меняется редко (клик по кнопке), и он нужен в JSX. Одно поле — один селектор: `useShot((s) => s.color)`. Смена `x` его не трогает: срез тот же.', code: "const color = useShot((s) => s.color);" },
      { title: 'Порядок кадров', text: '`Driver` стоит в дереве раньше `Bullet`, поэтому его `useFrame` выполняется первым (при равных приоритетах — порядок монтирования), и `Bullet` читает уже свежее `x`.' },
    ],
    mistakes: [
      'Заменить `useShot()` на `useShot((s) => s.x)`: перерисовок ровно столько же — число меняется каждый кадр.',
      'Положить `x` в `useState` внутри `useFrame`: ещё хуже — ручной `setState` в кадре.',
      'Читать `getState()` в теле компонента и ждать обновлений: тело выполняется при рендере, рендера больше нет. Читать нужно в кадре или в подписке.',
    ],
  },
  hints: [
    'Что должен читать Bullet при рендере? Только то, что нужно для JSX и меняется редко.',
    'useFrame + ref.current.position.x + useShot.getState().x — позиция без React.',
    'Цвет: useShot((s) => s.color).',
  ],
});

export const playerStore = exercise({
  id: 'r3f-state-player-store',
  title: 'Игровой стор: действия с границами и подписка на переход «здоровья мало»',
  level: 'M',
  env: 'react',
  starter: `
import { createStore } from 'zustand/vanilla';
import { subscribeWithSelector } from 'zustand/middleware';

// createPlayer() → стор игрока (vanilla, без React):
//   health (0…100, стартует со 100), score (0, только растёт) и действия
//   damage(n)  — минус n здоровья, не ниже 0
//   heal(n)    — плюс n здоровья, не выше 100
//   addScore(n)— плюс n очков
// У стора должен работать store.subscribe(селектор, слушатель) — подключи middleware subscribeWithSelector.
export function createPlayer() {
  return null;
}

// watchLow(store, limit, onLow) → функция отписки.
// onLow(health) вызывается в момент ПЕРЕХОДА «здоровья хватало → здоровья меньше limit» — один раз на переход,
// а не при каждом ударе, пока здоровье низкое. Смена очков слушатель не трогает.
// Если здоровье уже ниже limit в момент подписки — сразу не вызывать.
export function watchLow(store, limit, onLow) {
  return () => {};
}
`,
  solution: `
import { createStore } from 'zustand/vanilla';
import { subscribeWithSelector } from 'zustand/middleware';

export function createPlayer() {
  return createStore(
    subscribeWithSelector((set) => ({
      health: 100,
      score: 0,
      damage: (n) => set((s) => ({ health: Math.max(0, s.health - n) })),
      heal: (n) => set((s) => ({ health: Math.min(100, s.health + n) })),
      addScore: (n) => set((s) => ({ score: s.score + n })),
    }))
  );
}

export function watchLow(store, limit, onLow) {
  return store.subscribe(
    (s) => s.health < limit,
    (low) => {
      if (low) onLow(store.getState().health);
    }
  );
}
`,
  tests: `
it('стартовое состояние и границы здоровья', () => {
  const p = createPlayer();
  expect(p.getState().health).toBe(100);
  expect(p.getState().score).toBe(0);
  p.getState().damage(30);
  expect(p.getState().health).toBe(70);
  p.getState().damage(500);
  expect(p.getState().health).toBe(0);
  p.getState().heal(40);
  expect(p.getState().health).toBe(40);
  p.getState().heal(500);
  expect(p.getState().health).toBe(100);
});

it('очки копятся, здоровье не трогают', () => {
  const p = createPlayer();
  p.getState().addScore(10);
  p.getState().addScore(5);
  expect(p.getState().score).toBe(15);
  expect(p.getState().health).toBe(100);
});

it('onLow вызывается один раз в момент перехода под порог', () => {
  const p = createPlayer();
  const calls = [];
  watchLow(p, 30, (h) => calls.push(h));
  p.getState().damage(50); // 50 — ещё не мало
  expect(calls).toEqual([]);
  p.getState().damage(30); // 20 — переход
  expect(calls).toEqual([20]);
  p.getState().damage(5); // 15 — уже было мало, повторно не зовём
  p.getState().damage(100); // 0
  expect(calls).toEqual([20]);
});

it('после лечения выше порога следующий переход снова срабатывает', () => {
  const p = createPlayer();
  const calls = [];
  watchLow(p, 30, (h) => calls.push(h));
  p.getState().damage(80); // 20
  p.getState().heal(50); // 70
  p.getState().damage(45); // 25
  expect(calls).toEqual([20, 25]);
});

it('ровно limit — ещё не мало: порог строгий («меньше limit»)', () => {
  const p = createPlayer();
  const calls = [];
  watchLow(p, 30, (h) => calls.push(h));
  p.getState().damage(70); // 30 — ровно порог
  expect(calls).toEqual([]);
  p.getState().damage(1); // 29 — переход
  expect(calls).toEqual([29]);
});

it('смена очков слушатель не трогает; отписка работает', () => {
  const p = createPlayer();
  const calls = [];
  const off = watchLow(p, 30, (h) => calls.push(h));
  p.getState().addScore(100);
  expect(calls).toEqual([]);
  off();
  p.getState().damage(90);
  expect(calls).toEqual([]);
});

it('если здоровья уже мало в момент подписки — сразу не вызывать', () => {
  const p = createPlayer();
  p.getState().damage(90); // 10
  const calls = [];
  watchLow(p, 30, (h) => calls.push(h));
  expect(calls).toEqual([]);
  p.getState().damage(1);
  expect(calls).toEqual([]); // всё ещё мало — перехода нет
  p.getState().heal(80); // 89
  p.getState().damage(70); // 19
  expect(calls).toEqual([19]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Стор без React', text: '`createStore` из `zustand/vanilla` делает тот же стор, что `create`, но без хука: `getState`, `setState`, `subscribe`. Подходит для логики, которую хочется тестировать без компонентов — как в этой задаче.' },
      { title: 'Действия внутри стора', text: 'Действие — обычная функция в состоянии. `set((s) => ({ health: ... }))` получает текущее состояние и возвращает **часть**: стор сливает её поверх. Границы — `Math.max(0, …)` и `Math.min(100, …)` прямо в действии, чтобы никто снаружи не мог выйти за них.', code: "damage: (n) => set((s) => ({ health: Math.max(0, s.health - n) })),\nheal: (n) => set((s) => ({ health: Math.min(100, s.health + n) })),\nwatch: …" },
      { title: 'subscribeWithSelector', text: 'Обычный `subscribe(listener)` зовёт слушателя на **каждое** изменение. Middleware `subscribeWithSelector` добавляет форму `subscribe(селектор, слушатель)`: слушатель вызывается, только когда **результат селектора** изменился (по `Object.is`, или по `equalityFn` из опций). Оборачивать нужно инициализатор целиком: `createStore(subscribeWithSelector((set) => ({...})))`.' },
      { title: 'Селектор-булево — «переход» бесплатно', text: 'Селектор `(s) => s.health < limit` возвращает `true`/`false`. Слушатель вызывается только когда булево **сменилось** — то есть ровно на переходе. Удар при уже низком здоровье: `true → true`, слушателя нет. Очки: булево то же, слушателя нет. Осталось отфильтровать `true`: переход вверх (`false`) нам не нужен.', code: "return store.subscribe(\n  (s) => s.health < limit,\n  (low) => { if (low) onLow(store.getState().health); }\n);" },
      { title: 'Отписка и «сразу не вызывать»', text: '`subscribe` возвращает функцию отписки — её и возвращаем. А `fireImmediately` (по умолчанию выключен) в этой задаче не нужен: при подписке слушатель не вызывается.' },
    ],
    mistakes: [
      'Подписаться обычным `store.subscribe((s) => ...)` и сравнивать вручную — работает, но «прошлое» состояние придётся хранить самим; `subscribeWithSelector` делает это за вас.',
      'Вызвать `onLow` на каждое изменение, пока здоровье низкое: звук «мало здоровья» зазвучит на каждый удар.',
      'Не подключить `subscribeWithSelector`: без него вторым аргументом `subscribe` будет проигнорирован — слушатель не вызовется вообще.',
      'Не ограничить здоровье в действии, а «поправить» в `onLow` или в HUD: границу должен держать сам стор.',
    ],
  },
  hints: [
    'createStore(subscribeWithSelector((set) => ({ ... }))) — middleware оборачивает инициализатор.',
    'Для watchLow подойдёт селектор, который возвращает булево значение.',
    'Слушателю приходит новое значение селектора; здоровье можно взять из store.getState().',
  ],
});

export const miniZustand = exercise({
  id: 'r3f-state-mini-zustand',
  title: '🔧 Свой мини-zustand: createStore и create',
  level: 'S',
  env: 'react',
  starter: `
import { useSyncExternalStore } from 'react';
import { create as realCreate } from 'zustand'; // настоящий — только для сверки в тестах

// createStore(initializer) → api { getState, getInitialState, setState, subscribe }.
//  • initializer(set, get, api) возвращает начальное состояние; set = setState, get = getState;
//  • setState(partial, replace?): partial — объект или функция (state) => объект;
//      — если результат тот же объект, что и состояние (Object.is), — НИЧЕГО не делать и никого не звать;
//      — иначе: replace истинно → состояние заменяется результатом; иначе результат СЛИВАЕТСЯ поверх
//        (Object.assign({}, state, результат) — новый объект). Не-объект (число, null) — всегда замена;
//      — после смены каждый подписчик вызывается с (новоеСостояние, прошлоеСостояние);
//  • subscribe(listener) → функция отписки;
//  • getInitialState() — состояние, которое вернул initializer (не меняется).
export function createStore(initializer) {
  return null;
}

// create(initializer) → хук useStore(selector = (s) => s) на useSyncExternalStore,
// к которому «прикручены» getState, getInitialState, setState, subscribe (Object.assign(хук, api)).
export function create(initializer) {
  return null;
}
`,
  solution: `
import { useSyncExternalStore } from 'react';
import { create as realCreate } from 'zustand';

export function createStore(initializer) {
  let state;
  const listeners = new Set();
  const setState = (partial, replace) => {
    const next = typeof partial === 'function' ? partial(state) : partial;
    if (Object.is(next, state)) return;
    const previous = state;
    state = (replace != null ? replace : typeof next !== 'object' || next === null) ? next : Object.assign({}, state, next);
    listeners.forEach((listener) => listener(state, previous));
  };
  const getState = () => state;
  const getInitialState = () => initialState;
  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const api = { getState, getInitialState, setState, subscribe };
  const initialState = (state = initializer(setState, getState, api));
  return api;
}

export function create(initializer) {
  const api = createStore(initializer);
  const useStore = (selector = (s) => s) =>
    useSyncExternalStore(
      api.subscribe,
      () => selector(api.getState()),
      () => selector(api.getInitialState())
    );
  return Object.assign(useStore, api);
}
`,
  tests: `
const record = (store) => {
  const calls = [];
  const off = store.subscribe((s, p) => calls.push([s, p]));
  return { calls, off };
};

it('initializer получает set, get и сам api; состояние — то, что он вернул', () => {
  const store = createStore((set, get, api) => ({
    n: 1,
    inc: () => set((s) => ({ n: s.n + 1 })),
    peek: () => get().n,
    self: api,
  }));
  expect(store.getState().n).toBe(1);
  store.getState().inc();
  expect(store.getState().n).toBe(2);
  expect(store.getState().peek()).toBe(2);
  expect(store.getState().self).toBe(store);
});

it('setState сливает объект поверх; replace заменяет', () => {
  const store = createStore(() => ({ a: 1, b: 2 }));
  store.setState({ a: 5 });
  expect(store.getState()).toEqual({ a: 5, b: 2 });
  store.setState({ c: 3 });
  expect(store.getState()).toEqual({ a: 5, b: 2, c: 3 });
  store.setState({ z: 1 }, true);
  expect(store.getState()).toEqual({ z: 1 });
});

it('функция-обновление получает текущее состояние; результат — новый объект, старый не мутируется', () => {
  const store = createStore(() => ({ n: 1 }));
  const before = store.getState();
  store.setState((s) => ({ n: s.n + 1 }));
  expect(store.getState().n).toBe(2);
  expect(store.getState()).not.toBe(before);
  expect(before.n).toBe(1);
});

it('подписчик получает (новое, прошлое); отписка работает', () => {
  const store = createStore(() => ({ a: 1 }));
  const before = store.getState();
  const { calls, off } = record(store);
  store.setState({ a: 2 });
  expect(calls).toHaveLength(1);
  expect(calls[0][0].a).toBe(2);
  expect(calls[0][1]).toBe(before);
  off();
  store.setState({ a: 3 });
  expect(calls).toHaveLength(1);
});

it('то же состояние (Object.is) — никого не зовём; пустой объект {} — зовём (это новый объект)', () => {
  const store = createStore(() => ({ a: 1 }));
  const { calls } = record(store);
  store.setState((s) => s);
  expect(calls).toHaveLength(0);
  store.setState({});
  expect(calls).toHaveLength(1);
  expect(calls[0][0]).not.toBe(calls[0][1]);
  expect(calls[0][0]).toEqual({ a: 1 });
});

it('не-объект: примитив заменяет состояние целиком', () => {
  const store = createStore(() => 5);
  store.setState(7);
  expect(store.getState()).toBe(7);
  store.setState(null);
  expect(store.getState()).toBe(null);
});

it('getInitialState не меняется', () => {
  const store = createStore(() => ({ a: 1 }));
  const first = store.getInitialState();
  store.setState({ a: 9 });
  expect(store.getInitialState()).toBe(first);
  expect(store.getInitialState().a).toBe(1);
});

it('сверка с настоящим zustand: одна и та же последовательность — те же оповещения', () => {
  const run = (make) => {
    const store = make(() => ({ a: 1, b: { k: 1 } }));
    const log = [];
    store.subscribe((s, p) => log.push(JSON.stringify([s, p])));
    store.setState({ a: 2 });
    store.setState((s) => s);
    store.setState({});
    store.setState({ b: { k: 1 } });
    store.setState({ z: 0 }, true);
    return [log, JSON.stringify(store.getState()), JSON.stringify(store.getInitialState())];
  };
  expect(run(createStore)).toEqual(run((init) => { const h = realCreate(init); return { setState: h.setState, getState: h.getState, getInitialState: h.getInitialState, subscribe: h.subscribe }; }));
});

it('create: хук с селектором перерисовывается только при смене среза', async () => {
  const useS = create(() => ({ a: 1, b: 1 }));
  let renders = 0;
  function A() { renders++; const a = useS((s) => s.a); return <i data-testid="a">{a}</i>; }
  render(<A />);
  expect(renders).toBe(1);
  await act(async () => { useS.setState({ b: 2 }); });
  expect(renders).toBe(1);
  await act(async () => { useS.setState({ a: 2 }); });
  expect(renders).toBe(2);
  expect(screen.getByTestId('a').textContent).toBe('2');
});

it('create: без селектора — всё состояние; на хуке есть getState/setState/subscribe/getInitialState', async () => {
  const useS = create(() => ({ a: 1 }));
  expect(typeof useS.getState).toBe('function');
  expect(typeof useS.setState).toBe('function');
  expect(typeof useS.subscribe).toBe('function');
  expect(typeof useS.getInitialState).toBe('function');
  function All() { const s = useS(); return <i data-testid="all">{JSON.stringify(s)}</i>; }
  render(<All />);
  expect(screen.getByTestId('all').textContent).toBe('{"a":1}');
  await act(async () => { useS.setState({ a: 2 }); });
  expect(screen.getByTestId('all').textContent).toBe('{"a":2}');
});

it('create: два компонента одного стора видят одно и то же', async () => {
  const useS = create((set) => ({ n: 0, inc: () => set((s) => ({ n: s.n + 1 })) }));
  function One() { return <i data-testid="one">{useS((s) => s.n)}</i>; }
  function Two() { const inc = useS((s) => s.inc); return <button onClick={inc}>+</button>; }
  render(<><One /><Two /></>);
  await act(async () => { screen.getByText('+').click(); });
  expect(screen.getByTestId('one').textContent).toBe('1');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое «стор» на самом деле', text: 'Переменная `state`, множество слушателей `listeners` и три функции: прочитать, записать, подписаться. Больше в vanilla-zustand ничего нет. Всё остальное (хук, селекторы, middleware) — надстройки.' },
      { title: 'setState: три решения', text: '(1) Если `partial` — функция, вызвать её с текущим состоянием. (2) Если результат — **тот же объект** (`Object.is`), выйти: менять нечего. (3) Иначе: при `replace` или когда результат не объект — заменить; иначе слить `Object.assign({}, state, next)` — **новый** объект, старый не трогаем (иначе подписчикам нечего сравнивать). Перед записью сохранить `previous`, после — вызвать слушателей с `(state, previous)`.', code: "const next = typeof partial === 'function' ? partial(state) : partial;\nif (Object.is(next, state)) return;\nconst previous = state;\nstate = … ;\nlisteners.forEach((l) => l(state, previous));" },
      { title: 'Порядок: initializer видит api', text: '`api` создаём **до** вызова инициализатора и передаём ему `setState`, `getState` и сам `api` — действия внутри состояния (`inc: () => set(...)`) нужны уже на этом шаге. Результат — одновременно `state` и `initialState` (сам объект, в который потом никто не пишет).' },
      { title: 'Хук на useSyncExternalStore', text: 'React даёт хук `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)` ровно для таких сторов. `subscribe` — наш `api.subscribe`; `getSnapshot` — «прочитать срез сейчас»: `selector(api.getState())`. React вызывает `getSnapshot` и после каждого оповещения, и при рендере; срез изменился по `Object.is` — компонент перерисовывается. Третий аргумент нужен при серверном рендере и гидрации — отдаём срез начального состояния.' },
      { title: 'Хук + api в одном объекте', text: '`Object.assign(useStore, api)` прикрепляет к функции-хуку `getState`, `setState`, `subscribe`: поэтому снаружи React можно писать `useGame.getState()` — именно так мы читали стор в `useFrame`.' },
    ],
    mistakes: [
      'Менять состояние на месте (`state.a = 2`): `Object.is` решит, что ничего не изменилось, и компоненты не обновятся.',
      'Вызывать слушателей до записи нового состояния: подписчик прочитает старое.',
      'Забыть `replace`: `setState({ z: 1 }, true)` обязан **выбросить** остальные поля.',
      'Возвращать из `subscribe` не функцию отписки: подписчики копятся при каждом монтировании.',
    ],
  },
  hints: [
    'Начни с createStore: переменная состояния, Set слушателей и три функции.',
    'Как только понял setState, хук — три строки: useSyncExternalStore(api.subscribe, () => selector(api.getState()), ...).',
    'Не забудь Object.assign(useStore, api): снаружи должны работать useStore.getState и useStore.setState.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const selectorQuiz = quiz({
  id: 'r3f-state-selector-quiz',
  level: 'M',
  question: 'Стор { a: 1, b: 1 }; компонент читает const a = useStore((s) => s.a). Какие из вызовов перерисуют компонент?',
  options: [
    { text: 'setState({ a: 2 })', correct: true, explain: 'Срез (число 1) стал 2: Object.is(1, 2) — ложь, React вызывает компонент.' },
    { text: 'setState({ b: 2 })', explain: 'Поле b в селектор не входит: срез тот же (a = 1), компонент не вызывается. Это замер из запуска: после смены b счётчик рендеров не вырос.' },
    { text: 'setState({ a: 1 })', explain: 'Значение то же: стор оповестит подписчиков, но срез равен прошлому по Object.is — перерисовки нет.' },
    { text: 'setState({})', explain: 'Пустой объект даёт новое состояние (подписчики оповещены), но срез a не изменился — компонент не вызывается.' },
  ],
});

export const objectQuiz = quiz({
  id: 'r3f-state-object-quiz',
  level: 'M',
  question: 'Что произойдёт в zustand 5 с const { a, b } = useStore((s) => ({ a: s.a, b: s.b })) и почему?',
  options: [
    { text: 'Бесконечный цикл («Maximum update depth exceeded»): селектор на каждый вызов возвращает новый объект, а useSyncExternalStore требует, чтобы снимок не менялся, пока не менялся стор', correct: true, explain: 'Проверено запуском. Лечится useShallow(selector) (сравнивает поля и возвращает прошлый объект) или несколькими отдельными селекторами.' },
    { text: 'Всё работает, но компонент перерисуется на любое изменение стора', explain: 'В zustand 5 хук принимает только селектор (второго аргумента-сравнения нет), а селектор-объект без useShallow даёт не «лишние рендеры», а бесконечный цикл.' },
    { text: 'Zustand сам сравнит поля объекта и перерисует только при смене a или b', explain: 'Сравнение — через Object.is по ссылке; поверхностное сравнение полей делает только useShallow.' },
    { text: 'Работает, если обернуть компонент в React.memo', explain: 'memo сравнивает пропсы; ошибка возникает внутри подписки хука и от memo не зависит.' },
  ],
});

export const placeQuiz = quiz({
  id: 'r3f-state-place-quiz',
  level: 'M',
  question: 'Куда класть данные игры? Выберите все верные утверждения.',
  options: [
    { text: 'Позиция снаряда, меняющаяся каждый кадр, — в стор или ref; читать в useFrame через getState()/ref, а не через хук', correct: true, explain: 'Читатель — кадр, а не JSX: подписка на 60 обновлений в секунду будит React ради числа, которое нужно только объекту three.' },
    { text: 'Очки и здоровье для HUD — в стор; каждое поле HUD подписывается на своё поле селектором', correct: true, explain: 'Меняются по событиям (попадание, подбор), читаются при рендере HUD — для этого стор и нужен.' },
    { text: 'Всё в Context: так надёжнее, он «родной» для React', explain: 'Context перерисовывает всех потребителей при любой смене значения (селекторов нет). Для часто меняющихся данных — дорого; для редких (тема, пользователь) — подходит.' },
    { text: 'Позицию снаряда — в useState и обновлять из useFrame', explain: 'Это ручной setState в кадре: 60 перерисовок в секунду. Цифры — в задаче «Пуля летит через стор».' },
  ],
});

export const transientQuiz = quiz({
  id: 'r3f-state-transient-quiz',
  level: 'S',
  question: 'Что делает store.subscribe((s) => s.x, (x) => { el.textContent = x }) c subscribeWithSelector по сравнению с хуком useStore((s) => s.x)?',
  options: [
    { text: 'Вызывает функцию при смене x напрямую, без React: компонент не перерисовывается, а DOM или объект three обновляются руками', correct: true, explain: 'Это «transient update» (переходное обновление): подписка живёт вне рендера. Не забудьте вернуть отписку из useEffect.' },
    { text: 'То же самое, только короче', explain: 'Хук запускает перерисовку компонента, а подписка — только вызов функции; разница в количестве вызовов React — именно то, ради чего это нужно.' },
    { text: 'Вызывает слушателя при любом setState, как обычный subscribe', explain: 'Это обычный subscribe(listener). Форма с селектором вызывает слушателя только когда срез изменился (по Object.is или по equalityFn).' },
    { text: 'Работает только при frameloop="demand"', explain: 'Подписка не зависит от цикла кадров: она живёт в сторе.' },
  ],
});
