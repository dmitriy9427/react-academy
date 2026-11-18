import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const eventsLive = playground({
  id: 'r3f-ev-live',
  env: 'react',
  title: 'События вживую: стекло, панель-группа, стена и журнал вызовов',
  code: `
import { useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';

// Та же сцена, что в визуализации урока, только настоящая. Журнал справа — порядок вызова обработчиков.
function Scene({ stop, glass, log }) {
  const [hot, setHot] = useState(null);
  const L = (who) => (e) => log(\`\${who}.onClick(\${e.object.name}) \${e.distance.toFixed(2)}\`);
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[3, 4, 5]} />
      {glass && (
        <mesh name="glass" position={[0, 0, 2.05]} onClick={(e) => { L('glass')(e); e.stopPropagation(); }}>
          <boxGeometry args={[2.4, 2.4, 0.1]} />
          <meshStandardMaterial color="skyblue" transparent opacity={0.25} />
        </mesh>
      )}
      <group name="panel" rotation={[0, -0.5, 0]} onClick={L('panel')}
        onPointerOver={() => setHot('panel')} onPointerOut={() => setHot(null)}>
        <mesh name="button" position={[0, 0.6, 0.2]}
          onClick={(e) => { L('button')(e); if (stop) e.stopPropagation(); }}>
          <boxGeometry args={[1.6, 0.8, 0.4]} />
          <meshStandardMaterial color="hotpink" />
        </mesh>
        <mesh name="frame" position={[0, 0, -0.15]}>
          <boxGeometry args={[2.4, 3, 0.3]} />
          <meshStandardMaterial color={hot ? 'orange' : 'gray'} />
        </mesh>
      </group>
      <mesh name="wall" position={[0, 0, -2.1]} onClick={L('wall')}>
        <boxGeometry args={[9, 7, 0.2]} />
        <meshStandardMaterial color="seagreen" />
      </mesh>
    </>
  );
}

export default function App() {
  const [lines, setLines] = useState([]);
  const [stop, setStop] = useState(false);
  const [glass, setGlass] = useState(false);
  const batch = useRef([]);
  const log = (s) => {
    // все вызовы одного щелчка — одной группой
    if (!batch.current.length) queueMicrotask(() => { setLines((l) => [...l.slice(-20), batch.current.join('\\n'), '—']); batch.current = []; });
    batch.current.push(s);
  };
  return (
    <div style={{ display: 'flex', gap: 8, height: 320, font: '12px monospace' }}>
      <div style={{ flex: 1, background: '#111' }}>
        <Canvas onPointerMissed={() => log('Canvas.onPointerMissed')}>
          <Scene stop={stop} glass={glass} log={log} />
        </Canvas>
      </div>
      <div style={{ width: 260, overflow: 'auto' }}>
        <label><input type="checkbox" checked={stop} onChange={() => setStop(!stop)} /> кнопка: stopPropagation</label><br />
        <label><input type="checkbox" checked={glass} onChange={() => setGlass(!glass)} /> стекло с onClick + stop</label>
        <pre style={{ whiteSpace: 'pre-wrap' }}>{lines.join('\\n')}</pre>
      </div>
    </div>
  );
}
`,
});

export const dragLive = playground({
  id: 'r3f-ev-drag-live',
  env: 'react',
  title: 'Перетаскивание по плоскости с захватом указателя',
  code: `
import { useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';

const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0); // плоскость z = 0
const hit = new THREE.Vector3();

function Puck({ position, color, capture }) {
  const ref = useRef(null);
  const grab = useRef(null);
  const [active, setActive] = useState(false);
  return (
    <mesh ref={ref} position={position}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (capture) e.target.setPointerCapture(e.pointerId);
        e.ray.intersectPlane(plane, hit);
        grab.current = ref.current.position.clone().sub(hit); // где схватили относительно центра
        setActive(true);
      }}
      onPointerMove={(e) => {
        if (!grab.current) return;
        if (e.ray.intersectPlane(plane, hit)) ref.current.position.copy(hit).add(grab.current);
      }}
      onPointerUp={(e) => {
        grab.current = null;
        setActive(false);
        if (capture) e.target.releasePointerCapture(e.pointerId);
      }}>
      <cylinderGeometry args={[0.6, 0.6, 0.3, 32]} />
      <meshStandardMaterial color={active ? 'white' : color} />
    </mesh>
  );
}

export default function App() {
  const [capture, setCapture] = useState(true);
  return (
    <div style={{ height: 320, position: 'relative', background: '#111' }}>
      <Canvas camera={{ position: [0, 0, 8] }}>
        <ambientLight intensity={0.6} />
        <directionalLight position={[3, 4, 5]} />
        {/* key: при переключении — новые шайбы на исходных местах */}
        <group key={String(capture)} rotation={[Math.PI / 2, 0, 0]}>
          <Puck position={[-2, 0, 0]} color="hotpink" capture={capture} />
          <Puck position={[0, 0, 0]} color="orange" capture={capture} />
          <Puck position={[2, 0, 0]} color="skyblue" capture={capture} />
        </group>
      </Canvas>
      <label style={{ position: 'absolute', top: 8, left: 8, color: '#fff', font: '13px sans-serif' }}>
        <input type="checkbox" checked={capture} onChange={() => setCapture(!capture)} /> setPointerCapture
        <div style={{ opacity: 0.7 }}>Без захвата резко дёрните мышью — шайба «отпустится»: указатель ушёл с неё раньше, чем она сдвинулась.</div>
      </label>
    </div>
  );
}
`,
});

export const eventSourceLive = playground({
  id: 'r3f-ev-event-source',
  env: 'react',
  title: 'Холст под HTML: eventSource и eventPrefix',
  code: `
import { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';

function Box() {
  const ref = useRef(null);
  const [hot, setHot] = useState(false);
  useFrame((_, d) => (ref.current.rotation.y += d * 0.5));
  return (
    <mesh ref={ref} onPointerOver={() => setHot(true)} onPointerOut={() => setHot(false)}>
      <boxGeometry args={[2, 2, 2]} />
      <meshNormalMaterial wireframe={hot} />
    </mesh>
  );
}

// Холст лежит ПОД текстом (position: fixed, z-index 0), текст — сверху. Без eventSource события получил бы текст,
// а холст — нет. eventSource={document.body}: R3F слушает body, eventPrefix="client" — координаты из clientX/clientY
// (offsetX у события над текстом считался бы от <p>, а не от холста). Работает, потому что холст начинается в (0, 0) окна.
export default function App() {
  const [on, setOn] = useState(true);
  return (
    <>
      <div style={{ position: 'fixed', inset: 0, zIndex: 0, background: '#111' }}>
        <Canvas key={String(on)} eventSource={on ? document.body : undefined} eventPrefix={on ? 'client' : undefined}>
          <Box />
        </Canvas>
      </div>
      <div style={{ position: 'relative', zIndex: 1, color: '#fff', font: '15px sans-serif', padding: 16, maxWidth: 420 }}>
        <label><input type="checkbox" checked={on} onChange={() => setOn(!on)} /> eventSource + eventPrefix</label>
        <p>Этот абзац лежит поверх куба. Наведите мышь на куб прямо сквозь текст: при включённом флажке куб станет каркасным.</p>
        <p>Выключите флажок — текст перекроет холст, и куб перестанет реагировать.</p>
      </div>
    </>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const hoverHighlight = exercise({
  id: 'r3f-ev-hover-highlight',
  title: 'Подсветка при наведении и курсор-рука',
  level: 'J',
  env: 'react',
  starter: `
import { useState } from 'react';

// Куб "box" при наведении указателя:
//   цвет материала 'hotpink', масштаб 1.2 по всем осям, курсор страницы — 'pointer';
// когда указатель ушёл: цвет 'orange', масштаб 1, курсор — 'auto'.
// Курсор — document.body.style.cursor.
export default function Box() {
  const [hovered, setHovered] = useState(false);
  return (
    <mesh name="box">
      <boxGeometry args={[2, 2, 2]} />
      <meshBasicMaterial color="orange" />
    </mesh>
  );
}
`,
  solution: `
import { useState } from 'react';

export default function Box() {
  const [hovered, setHovered] = useState(false);
  return (
    <mesh
      name="box"
      scale={hovered ? 1.2 : 1}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = 'auto';
      }}
    >
      <boxGeometry args={[2, 2, 2]} />
      <meshBasicMaterial color={hovered ? 'hotpink' : 'orange'} />
    </mesh>
  );
}
`,
  tests: `
it('навели — розовый, 1.2, pointer', async () => {
  const r = await renderR3F(<Box />);
  await r.advance(); // мировые матрицы считаются в кадре: без него луч не видит, где куб
  await r.pointer('pointermove', 150, 75);
  const box = r.get('box');
  expect(box.material.color.getHexString()).toBe('ff69b4');
  expect(box.scale.toArray()).toEqual([1.2, 1.2, 1.2]);
  expect(document.body.style.cursor).toBe('pointer');
});

it('ушли — оранжевый, 1, auto', async () => {
  const r = await renderR3F(<Box />);
  await r.advance();
  await r.pointer('pointermove', 150, 75);
  await r.pointer('pointermove', 5, 5);
  const box = r.get('box');
  expect(box.material.color.getHexString()).toBe('ffa500');
  expect(box.scale.toArray()).toEqual([1, 1, 1]);
  expect(document.body.style.cursor).toBe('auto');
});

it('ушли с холста совсем (pointerleave) — тоже снято', async () => {
  const r = await renderR3F(<Box />);
  await r.advance();
  await r.pointer('pointermove', 150, 75);
  await r.pointer('pointerleave', 150, -5);
  expect(r.get('box').material.color.getHexString()).toBe('ffa500');
  expect(document.body.style.cursor).toBe('auto');
});
`,
  walkthrough: {
    steps: [
      { title: 'Какие события', text: '`onPointerOver` приходит, когда объект впервые оказался под указателем, `onPointerOut` — когда перестал (или указатель ушёл с холста: R3F снимает наведение со всех). Между ними — сколько угодно `onPointerMove`, но они не нужны.' },
      {
        title: 'Состояние и вид',
        text: 'Наведение — редкое событие (не 60 раз в секунду), поэтому `useState` здесь уместен: цвет и масштаб — обычные пропсы. R3F при изменении `color` вызовет `color.set`, при `scale={1.2}` — `scale.setScalar(1.2)`.',
        code: `<mesh scale={hovered ? 1.2 : 1} onPointerOver={() => setHovered(true)} onPointerOut={() => setHovered(false)}>`,
      },
      { title: 'Курсор', text: 'Холст — один DOM-элемент, у него нет «кнопки» под курсором, поэтому курсор переключают руками: `document.body.style.cursor`. В drei есть хук `useCursor(hovered)` — то же самое плюс возврат к `auto` при размонтировании.' },
      { title: 'Зачем stopPropagation в over', text: 'Если позади куба есть другие объекты с наведением, без остановки они тоже получат `onPointerOver` — луч в R3F проходит сквозь всё. Здесь куб один, тесты прошли бы и без неё, но в настоящей сцене это частая причина «подсветилось два объекта».' },
    ],
    mistakes: [
      'Подписаться на `onPointerEnter`/`onPointerLeave`, ожидая поведения DOM, — в R3F это синонимы `Over`/`Out` (см. урок).',
      'Менять `material.color` мутацией в обработчике и забыть `invalidate` при `frameloop="demand"` — цвет обновится только при следующем кадре.',
      'Не вернуть курсор при уходе: курсор-рука остаётся над пустым местом.',
    ],
  },
  hints: ['`onPointerOver` и `onPointerOut` на `<mesh>`.', 'Цвет и масштаб — пропсы из состояния `hovered`.'],
});

export const clickCounter = exercise({
  id: 'r3f-ev-click-counter',
  title: 'Кнопка на стене: stopPropagation и e.delta',
  level: 'M',
  env: 'react',
  starter: `
// Стена "wall" (плоскость 20×10 на z = −1) снимает выделение: щелчок по ней — onWall().
// Перед ней кнопка "button" (коробка 1.5 × 1 × 0.2 в начале координат): щелчок — onPress().
//
// Нужно:
//  1) щелчок по кнопке вызывает onPress() ровно один раз, а onWall() — ни разу (стена за кнопкой тоже под лучом);
//  2) щелчок по стене мимо кнопки — onWall();
//  3) если между нажатием и отпусканием указатель сдвинулся больше чем на 4 px — это перетаскивание камеры,
//     а не щелчок: ни onPress, ни onWall.
export default function Scene({ onPress, onWall }) {
  return (
    <>
      <mesh name="wall" position={[0, 0, -1]} onClick={() => onWall()}>
        <planeGeometry args={[20, 10]} />
        <meshBasicMaterial />
      </mesh>
      <mesh name="button" onClick={() => onPress()}>
        <boxGeometry args={[1.5, 1, 0.2]} />
        <meshBasicMaterial color="red" />
      </mesh>
    </>
  );
}
`,
  solution: `
const DRAG = 4;

export default function Scene({ onPress, onWall }) {
  return (
    <>
      <mesh name="wall" position={[0, 0, -1]} onClick={(e) => {
        if (e.delta > DRAG) return;
        onWall();
      }}>
        <planeGeometry args={[20, 10]} />
        <meshBasicMaterial />
      </mesh>
      <mesh name="button" onClick={(e) => {
        e.stopPropagation(); // стена за кнопкой — тоже в списке пересечений
        if (e.delta > DRAG) return;
        onPress();
      }}>
        <boxGeometry args={[1.5, 1, 0.2]} />
        <meshBasicMaterial color="red" />
      </mesh>
    </>
  );
}
`,
  tests: `
function setup() {
  const calls = [];
  const el = <Scene onPress={() => calls.push('press')} onWall={() => calls.push('wall')} />;
  return { calls, el };
}
async function click(r, x, y, x2 = x, y2 = y) {
  await r.pointer('pointerdown', x, y);
  await r.pointer('pointerup', x2, y2);
  await r.pointer('click', x2, y2);
}

it('щелчок по кнопке: только onPress', async () => {
  const { calls, el } = setup();
  const r = await renderR3F(el);
  await r.advance();
  await click(r, 150, 75);
  expect(calls).toEqual(['press']);
});

it('щелчок по стене мимо кнопки: onWall', async () => {
  const { calls, el } = setup();
  const r = await renderR3F(el);
  await r.advance();
  await click(r, 60, 75);
  expect(calls).toEqual(['wall']);
});

it('перетаскивание по кнопке (сдвиг 10 px) — ничего', async () => {
  const { calls, el } = setup();
  const r = await renderR3F(el);
  await r.advance();
  await click(r, 145, 75, 155, 75);
  expect(calls).toEqual([]);
});

it('перетаскивание по стене — ничего; сдвиг 3 px — ещё щелчок', async () => {
  const { calls, el } = setup();
  const r = await renderR3F(el);
  await r.advance();
  await click(r, 40, 75, 40, 90);
  expect(calls).toEqual([]);
  await click(r, 60, 75, 63, 75);
  await click(r, 150, 75, 150, 78);
  expect(calls).toEqual(['wall', 'press']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему стена тоже получает щелчок', text: 'В DOM щелчок получает верхний элемент и его предки. В R3F луч проходит сквозь сцену, и `onClick` получают **все** объекты с обработчиками на его пути — ближний первым. Кнопка и стена — оба на луче.' },
      {
        title: 'stopPropagation',
        text: '`e.stopPropagation()` в обработчике кнопки обрывает обход: ни её родители, ни объекты дальше по лучу событие не получат. Вызывать — в начале, до раннего `return`.',
        code: `onClick={(e) => {\n  e.stopPropagation();\n  if (e.delta > DRAG) return;\n  onPress();\n}}`,
      },
      { title: 'e.delta', text: 'R3F запоминает пиксель `pointerdown` и в `click` кладёт в `e.delta` округлённое расстояние до него. Больше пары пикселей — пользователь тащил (например, крутил камеру `OrbitControls`), а браузер всё равно прислал `click`. Порог 3–5 px — обычная практика.' },
      { title: 'Почему стоп раньше проверки', text: 'Если сначала `return` при перетаскивании, а потом `stopPropagation`, то при протяжке по кнопке до остановки не дойдёт — и стена получит щелчок (у неё своя проверка, но в другой сцене её может не быть).' },
    ],
    mistakes: [
      'Ждать, что ближний объект «закроет» дальний, как в DOM.',
      'Проверять перетаскивание только в одном обработчике.',
      'Считать `e.delta` расстоянием в единицах сцены — это пиксели холста.',
    ],
  },
  hints: ['`e.stopPropagation()` в обработчике кнопки.', '`e.delta` — на сколько пикселей сдвинулся указатель с момента нажатия.'],
});

export const groupOnce = exercise({
  id: 'r3f-ev-group-once',
  title: 'Робот считает щелчки дважды',
  level: 'M',
  env: 'react',
  starter: `
// Робот — группа из головы "head" (впереди) и корпуса "body" (позади). На группе один обработчик:
// onHit(имя детали) — аналитика «по какой детали щёлкнули».
// Ожидается: ОДИН вызов onHit на щелчок, с ближайшей к камере деталью под указателем.
// Сейчас щелчок по голове даёт ['head', 'body'].
export default function Robot({ onHit }) {
  return (
    <group name="robot" onClick={(e) => onHit(e.object.name)}>
      <mesh name="head" position={[0, 0.5, 0.6]}>
        <boxGeometry args={[1, 1, 0.4]} />
        <meshBasicMaterial />
      </mesh>
      <mesh name="body" position={[0, 0, 0]}>
        <boxGeometry args={[2, 3, 0.8]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}
`,
  solution: `
export default function Robot({ onHit }) {
  return (
    <group
      name="robot"
      onClick={(e) => {
        // Всплытие идёт от КАЖДОГО попадания: голова → robot, корпус → robot.
        // Первый вызов — от ближайшего попадания; остальных не нужно.
        e.stopPropagation();
        onHit(e.object.name);
      }}
    >
      <mesh name="head" position={[0, 0.5, 0.6]}>
        <boxGeometry args={[1, 1, 0.4]} />
        <meshBasicMaterial />
      </mesh>
      <mesh name="body" position={[0, 0, 0]}>
        <boxGeometry args={[2, 3, 0.8]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}
`,
  tests: `
async function click(r, x, y) {
  await r.pointer('pointerdown', x, y);
  await r.pointer('pointerup', x, y);
  await r.pointer('click', x, y);
}

it('голова перед корпусом: один вызов, head', async () => {
  const hits = [];
  const r = await renderR3F(<Robot onHit={(n) => hits.push(n)} />);
  await r.advance();
  await click(r, 150, 65);
  expect(hits).toEqual(['head']);
});

it('только корпус: один вызов, body', async () => {
  const hits = [];
  const r = await renderR3F(<Robot onHit={(n) => hits.push(n)} />);
  await r.advance();
  await click(r, 150, 100);
  expect(hits).toEqual(['body']);
});

it('три щелчка — три вызова', async () => {
  const hits = [];
  const r = await renderR3F(<Robot onHit={(n) => hits.push(n)} />);
  await r.advance();
  await click(r, 150, 65);
  await click(r, 150, 100);
  await click(r, 150, 65);
  expect(hits).toEqual(['head', 'body', 'head']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда второй вызов', text: 'Луч попал в голову (ближе) и в корпус (дальше). R3F поднимает **каждое** попадание по родителям: «голова → robot», «корпус → robot». У `robot` есть `onClick`, поэтому в списке пересечений он дважды: с `e.object` = head и с `e.object` = body.' },
      { title: 'Что такое e.object и e.eventObject', text: '`e.object` — во что попал луч (голова). `e.eventObject` — чей обработчик сейчас вызван (`robot`). Аналог в DOM — `target` и `currentTarget`.' },
      {
        title: 'Остановить после первого',
        text: 'Первым вызывается обработчик для ближайшего попадания. `e.stopPropagation()` обрывает и всплытие, и попадания дальше по лучу — второго вызова не будет.',
        code: `onClick={(e) => {\n  e.stopPropagation();\n  onHit(e.object.name);\n}}`,
      },
      { title: 'Как можно ещё', text: 'Проверить, что это первое пересечение: `if (e.intersections[0].object !== e.object) return;` — но в списке впереди может оказаться чужой объект (стекло), и тогда робот не услышит щелчок вовсе. `stopPropagation` проще и честнее.' },
    ],
    mistakes: [
      'Повесить обработчик на каждого ребёнка и на группу одновременно — тогда вызовов ещё больше.',
      'Думать, что группа — «один объект» для луча: луч видит только сетки внутри неё.',
    ],
  },
  hints: ['Сколько раз группа оказывается в `e.intersections`?', 'Остановите обход после первого вызова.'],
});

export const overOutFlicker = exercise({
  id: 'r3f-ev-over-out-flicker',
  title: '🐞 Карточка «мигает» при переходе между деталями',
  level: 'M',
  env: 'react',
  starter: `
import { useRef } from 'react';

// Карточка — группа из лицевой планки "face" (впереди, сверху) и корпуса "body" (позади, больше).
// Аналитика: onHoverStart() — указатель зашёл на карточку, onHoverEnd() — ушёл с неё совсем.
// Баг: при переходе с планки на корпус приходят onHoverEnd() и сразу onHoverStart(),
// хотя указатель всё время был на карточке. Исправьте: по одному вызову на заход и на уход.
export default function Card({ onHoverStart, onHoverEnd }) {
  const group = useRef(null);
  return (
    <group
      ref={group}
      name="card"
      onPointerOver={() => onHoverStart()}
      onPointerOut={() => onHoverEnd()}
    >
      <mesh name="face" position={[0, 0.6, 0.2]}>
        <boxGeometry args={[4, 0.8, 0.4]} />
        <meshBasicMaterial />
      </mesh>
      <mesh name="body" position={[0, 0, -0.15]}>
        <boxGeometry args={[4, 3, 0.3]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}
`,
  solution: `
import { useRef } from 'react';

export default function Card({ onHoverStart, onHoverEnd }) {
  const group = useRef(null);
  const inside = useRef(false);
  return (
    <group
      ref={group}
      name="card"
      onPointerOver={() => {
        if (inside.current) return; // R3F снял и сразу поставил наведение — для нас это не новый заход
        inside.current = true;
        onHoverStart();
      }}
      onPointerOut={(e) => {
        // e.intersections — новые пересечения под указателем. Карточка среди них — мы не ушли.
        if (e.intersections.some((i) => i.eventObject === group.current)) return;
        inside.current = false;
        onHoverEnd();
      }}
    >
      <mesh name="face" position={[0, 0.6, 0.2]}>
        <boxGeometry args={[4, 0.8, 0.4]} />
        <meshBasicMaterial />
      </mesh>
      <mesh name="body" position={[0, 0, -0.15]}>
        <boxGeometry args={[4, 3, 0.3]} />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}
`,
  tests: `
function setup() {
  const log = [];
  return { log, el: <Card onHoverStart={() => log.push('start')} onHoverEnd={() => log.push('end')} /> };
}
// y = 62 — планка (и корпус за ней), y = 85 — только корпус, y = 5 — мимо карточки
it('планка → корпус → планка → мимо: один заход, один уход', async () => {
  const { log, el } = setup();
  const r = await renderR3F(el);
  await r.advance();
  for (const y of [62, 85, 62, 85, 5]) await r.pointer('pointermove', 150, y);
  expect(log).toEqual(['start', 'end']);
});

it('зашли снова и ушли с холста', async () => {
  const { log, el } = setup();
  const r = await renderR3F(el);
  await r.advance();
  await r.pointer('pointermove', 150, 62);
  await r.pointer('pointermove', 150, 5);
  await r.pointer('pointermove', 150, 85);
  await r.pointer('pointermove', 150, 62);
  await r.pointer('pointerleave', 150, -5);
  expect(log).toEqual(['start', 'end', 'start', 'end']);
});

it('движение внутри корпуса — ничего лишнего', async () => {
  const { log, el } = setup();
  const r = await renderR3F(el);
  await r.advance();
  for (const y of [85, 90, 95, 100]) await r.pointer('pointermove', 150, y);
  expect(log).toEqual(['start']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Как R3F помнит наведение', text: 'У R3F есть словарь `internal.hovered`: ключ — объект с обработчиком (здесь группа), значение — пересечение, с которым он был наведён, **включая `object`** — деталь, по которой его «поймали» (планка).' },
      { title: 'Откуда мигание', text: 'Указатель переехал на корпус. Сначала R3F проверяет старые записи: есть ли среди новых попаданий объект `face`? Нет — группе `onPointerOut`, запись удаляется. Потом новые пересечения: корпус → группа, её в словаре уже нет — `onPointerOver`. Обратно (корпус → планка) мигания нет: корпус всё ещё под лучом за планкой.' },
      {
        title: 'Починка',
        text: 'В `onPointerOut` R3F передаёт `e.intersections` — **новый** список пересечений. Если группа в нём есть, указатель её не покинул — выходим. А повторный `onPointerOver` гасим флагом в `useRef`.',
        code: `onPointerOut={(e) => {\n  if (e.intersections.some((i) => i.eventObject === group.current)) return;\n  inside.current = false;\n  onHoverEnd();\n}}`,
      },
      { title: 'Почему не обработчики на детях', text: 'Если считать наведённых детей (`over` +1, `out` −1), при переходе всё равно сначала придёт `out` (счёт 0 → «ушли»), потом `over`. Порядок «сначала снять, потом поставить» зашит в `handlePointer`.' },
      { title: 'Где это важно', text: 'Пока обработчик только ставит `useState(true/false)`, React склеит два обновления в одно и мигания не видно. Но счётчики, звуки, анимации GSAP «на вход», запросы аналитики сработают дважды.' },
    ],
    mistakes: [
      'Ждать DOM-поведения `onPointerEnter`/`Leave` — в R3F они вызываются там же, где `Over`/`Out`.',
      'Сравнивать `e.object` с группой — `e.object` всегда сетка.',
      'Хранить флаг в `useState` — между `out` и `over` в одном событии он ещё не обновлён.',
    ],
  },
  hints: ['Что лежит в `e.intersections` у события `onPointerOut`?', 'Повторный `onPointerOver` нужно пропустить: флаг в `useRef`.'],
});

export const selectionMissed = exercise({
  id: 'r3f-ev-selection-missed',
  title: 'Выделение и щелчок в пустоту: onPointerMissed',
  level: 'M',
  env: 'react',
  starter: `
import { useState } from 'react';

// Три коробки "a", "b", "c" в ряд. Щелчок по коробке выделяет её (жёлтый 'yellow', остальные 'gray').
// Щелчок по пустому месту снимает выделение. Щелчок по другой коробке переносит выделение на неё.
// Сейчас выделение снять нельзя. Подсказка: у <mesh> есть onPointerMissed.
function Item({ name, x, selected, onSelect }) {
  return (
    <mesh name={name} position={[x, 0, 0]} onClick={() => onSelect(name)}>
      <boxGeometry args={[1.5, 1.5, 1.5]} />
      <meshBasicMaterial color={selected ? 'yellow' : 'gray'} />
    </mesh>
  );
}

export default function Shelf() {
  const [selected, setSelected] = useState(null);
  return (
    <>
      {[['a', -3], ['b', 0], ['c', 3]].map(([n, x]) => (
        <Item key={n} name={n} x={x} selected={selected === n} onSelect={setSelected} />
      ))}
    </>
  );
}
`,
  solution: `
import { useState } from 'react';

function Item({ name, x, selected, onSelect, onDeselect }) {
  return (
    <mesh
      name={name}
      position={[x, 0, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(name);
      }}
      // Щелчок, при котором луч не задел ЭТУ коробку. Снимаем выделение, только если оно наше:
      // при щелчке по соседу его onClick всё равно поставит выделение на него.
      onPointerMissed={() => selected && onDeselect()}
    >
      <boxGeometry args={[1.5, 1.5, 1.5]} />
      <meshBasicMaterial color={selected ? 'yellow' : 'gray'} />
    </mesh>
  );
}

export default function Shelf() {
  const [selected, setSelected] = useState(null);
  return (
    <>
      {[['a', -3], ['b', 0], ['c', 3]].map(([n, x]) => (
        <Item key={n} name={n} x={x} selected={selected === n} onSelect={setSelected} onDeselect={() => setSelected(null)} />
      ))}
    </>
  );
}
`,
  tests: `
async function click(r, x, y, x2 = x, y2 = y) {
  await r.pointer('pointerdown', x, y);
  await r.pointer('pointerup', x2, y2);
  await r.pointer('click', x2, y2);
}
const colors = (r) => ['a', 'b', 'c'].map((n) => r.get(n).material.color.getHexString() === 'ffff00' ? n.toUpperCase() : n).join('');
// центры коробок по x в пикселях холста 300×150: a ≈ 80, b = 150, c ≈ 220
it('щелчок выделяет, щелчок по соседу переносит', async () => {
  const r = await renderR3F(<Shelf />);
  await r.advance();
  await click(r, 80, 75);
  expect(colors(r)).toBe('Abc');
  await click(r, 220, 75);
  expect(colors(r)).toBe('abC');
});

it('щелчок в пустоту снимает выделение', async () => {
  const r = await renderR3F(<Shelf />);
  await r.advance();
  await click(r, 150, 75);
  expect(colors(r)).toBe('aBc');
  await click(r, 150, 10);
  expect(colors(r)).toBe('abc');
});

it('протяжка в пустоте (камеру крутили) выделение не снимает', async () => {
  const r = await renderR3F(<Shelf />);
  await r.advance();
  await click(r, 150, 75);
  await click(r, 150, 10, 190, 10);
  expect(colors(r)).toBe('aBc');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое onPointerMissed', text: 'R3F вызывает `onPointerMissed` у объекта, если щелчок был, а **этот** объект луч не задел. Два случая: луч не задел вообще ничего (тогда ещё и `onPointerMissed` у `<Canvas>`), или задел кого-то другого — тогда «промахнувшимся» вызывается перед обработчиками попавших.' },
      { title: 'Снять только своё', text: 'Пропс на каждой коробке: `onPointerMissed={() => selected && onDeselect()}`. При щелчке по соседу выделенная коробка «промахнулась» и сбросит выделение, а `onClick` соседа тут же поставит своё — React применит оба обновления разом, побеждает последнее.' },
      { title: 'Протяжка', text: 'Когда луч не задел ничего, R3F вызывает промахи, только если указатель сдвинулся не больше чем на 2 px (`delta <= 2`): протяжка камеры не сбрасывает выделение. Это поведение уже встроено — третий тест проходит без вашего кода.' },
      { title: 'Как можно ещё', text: 'Один обработчик на весь холст: `<Canvas onPointerMissed={() => setSelected(null)}>`. Проще, но срабатывает только при щелчке в полную пустоту: если за коробками есть пол с `onClick`, промаха не будет.' },
    ],
    mistakes: [
      '`onPointerMissed={() => onDeselect()}` на всех коробках без проверки — работает, пока порядок обновлений удачный; при иной структуре стора выделение пропадает.',
      'Пол с `onClick` позади — «пустоты» больше нет, `onPointerMissed` не приходит; щелчок по полу тогда должен снимать выделение сам.',
    ],
  },
  hints: ['`onPointerMissed` на `<mesh>` — щелчок мимо этого меша.', 'Сбрасывать выделение, только если выделена эта коробка.'],
});

export const dragOnPlane = exercise({
  id: 'r3f-ev-drag-on-plane',
  title: 'Перетаскивание по плоскости: e.ray и захват указателя',
  level: 'S',
  env: 'react',
  starter: `
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

// Шайба "puck" лежит на плоскости z = 0 (камера смотрит на неё в лоб). Её нужно перетаскивать мышью:
//  - pointerdown на шайбе — начало; запомнить, в каком месте её схватили (шайба не должна «прыгать»
//    центром под курсор);
//  - pointermove — новая точка указателя на плоскости z = 0 (e.ray.intersectPlane), шайба = точка + смещение
//    захвата; z шайбы остаётся 0;
//  - pointerup — конец, дальше движение мыши шайбу не двигает.
// Важно: мышь движется быстрее, чем сцена перерисовывается. Указатель может оказаться вне шайбы до того,
// как она сдвинулась, — перетаскивание не должно обрываться (setPointerCapture).
export default function Puck() {
  const ref = useRef(null);
  return (
    <mesh name="puck" ref={ref}>
      <boxGeometry args={[2, 2, 0.2]} />
      <meshBasicMaterial />
    </mesh>
  );
}
`,
  solution: `
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

export default function Puck() {
  const ref = useRef(null);
  const grab = useRef(null); // смещение центра шайбы от точки захвата; null — не тащим
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), []); // z = 0
  const hit = useMemo(() => new THREE.Vector3(), []);
  return (
    <mesh
      name="puck"
      ref={ref}
      onPointerDown={(e) => {
        e.stopPropagation();
        e.target.setPointerCapture(e.pointerId); // дальнейшие события этого указателя — нам, даже мимо шайбы
        e.ray.intersectPlane(plane, hit);
        grab.current = ref.current.position.clone().sub(hit);
      }}
      onPointerMove={(e) => {
        if (!grab.current) return;
        if (e.ray.intersectPlane(plane, hit)) ref.current.position.copy(hit).add(grab.current);
      }}
      onPointerUp={(e) => {
        grab.current = null;
        e.target.releasePointerCapture(e.pointerId);
      }}
    >
      <boxGeometry args={[2, 2, 0.2]} />
      <meshBasicMaterial />
    </mesh>
  );
}
`,
  tests: `
// Точка плоскости z = 0 под пикселем (x, y) холста 300×150 при камере по умолчанию (z = 5, fov 75):
// NDC → тангенс половины угла обзора → расстояние 5.
const T = Math.tan((37.5 * Math.PI) / 180);
const onPlane = (x, y) => [((x / 300) * 2 - 1) * T * 2 * 5, -((y / 150) * 2 - 1) * T * 5];

it('шайба едет за указателем со смещением захвата', async () => {
  const r = await renderR3F(<Puck />);
  await r.advance();
  await r.pointer('pointerdown', 165, 75); // схватили правее центра
  await r.pointer('pointermove', 200, 80);
  const [x0] = onPlane(165, 75);
  const [x1, y1] = onPlane(200, 80);
  const p = r.get('puck').position;
  expect(p.x).toBeCloseTo(x1 - x0, 4);
  expect(p.y).toBeCloseTo(y1, 4);
  expect(p.z).toBe(0);
});

it('рывок мимо шайбы (кадр ещё не нарисован) не обрывает перетаскивание', async () => {
  const r = await renderR3F(<Puck />);
  await r.advance();
  await r.pointer('pointerdown', 150, 75);
  // без r.advance: шайба для луча ещё в центре, а указатель уже далеко справа
  await r.pointer('pointermove', 260, 75);
  await r.pointer('pointermove', 270, 60);
  const [x, y] = onPlane(270, 60);
  const p = r.get('puck').position;
  expect(p.x).toBeCloseTo(x, 4);
  expect(p.y).toBeCloseTo(y, 4);
});

it('после pointerup шайба стоит', async () => {
  const r = await renderR3F(<Puck />);
  await r.advance();
  await r.pointer('pointerdown', 150, 75);
  await r.pointer('pointermove', 180, 75);
  await r.pointer('pointerup', 180, 75);
  const x = r.get('puck').position.x;
  await r.advance();
  await r.pointer('pointermove', 100, 75);
  await r.pointer('pointermove', 180, 75);
  await r.pointer('pointermove', 200, 75);
  expect(r.get('puck').position.x).toBeCloseTo(x, 6);
  expect(r.getState().internal.capturedMap.size).toBe(0);
});

it('без нажатия движение по шайбе её не двигает', async () => {
  const r = await renderR3F(<Puck />);
  await r.advance();
  await r.pointer('pointermove', 150, 75);
  await r.pointer('pointermove', 160, 75);
  expect(r.get('puck').position.toArray()).toEqual([0, 0, 0]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Точка на плоскости, а не на шайбе', text: '`e.point` — точка на поверхности шайбы, и она есть, только пока луч в шайбу попадает. Для перетаскивания нужна точка на **плоскости движения**: `e.ray` — луч текущего события в мировых координатах, `ray.intersectPlane(plane, target)` даёт точку на плоскости z = 0 (или `null`, если луч ей параллелен).' },
      { title: 'Смещение захвата', text: 'В `pointerdown` запоминаем `позиция − точка`. Дальше `позиция = новая точка + смещение`: шайба едет, не «прыгая» центром под курсор.' },
      {
        title: 'Захват указателя',
        text: 'R3F проверяет попадания по мировым матрицам, а они обновляются в кадре. Мышь за один кадр может уехать за край шайбы — без захвата `onPointerMove` ей больше не придёт. `e.target.setPointerCapture(e.pointerId)` кладёт пересечение в `internal.capturedMap`: R3F добавляет его в каждое событие этого указателя, даже если луч мимо.',
        code: `onPointerDown={(e) => {\n  e.stopPropagation();\n  e.target.setPointerCapture(e.pointerId);\n  e.ray.intersectPlane(plane, hit);\n  grab.current = ref.current.position.clone().sub(hit);\n}}`,
      },
      { title: 'Освобождение', text: '`releasePointerCapture` в `onPointerUp` убирает запись из `capturedMap` и снимает захват с холста. Если забыть, R3F снимет его сам на следующем кадре после `lostpointercapture`, но `grab` останется — проверка `if (!grab.current)` спасает.' },
      { title: 'В настоящей сцене', text: 'Пока тащите, отключайте `OrbitControls` (`controls.enabled = false` или `makeDefault` + `useThree((s) => s.controls)`), иначе камера крутится вместе с шайбой. В drei есть готовые `DragControls` и `PivotControls`.' },
    ],
    mistakes: [
      'Брать `e.point` в `onPointerMove` — без попадания его нет, и точка на шайбе, а не на плоскости.',
      'Создавать `new THREE.Plane()` и `new Vector3()` в каждом событии — мусор 60 раз в секунду.',
      'Хранить «тащим ли» в `useState`: лишний рендер, а в одном событии значение ещё старое.',
    ],
  },
  hints: ['`e.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), target)`.', '`e.target.setPointerCapture(e.pointerId)` в `onPointerDown`, `releasePointerCapture` в `onPointerUp`.'],
});

export const miniEvents = exercise({
  id: 'r3f-ev-mini-events',
  title: '🔧 Свой диспетчер событий: сортировка, всплытие, остановка',
  level: 'S',
  starter: `
// Упрощённый createEvents из R3F. Узел сцены: { name, parent (узел или null), handlers: { onClick?, onPointerOver?, … } }.
// hits — сырые попадания луча, как их отдаёт raycaster по всем объектам: [{ object: узел, distance }],
// в любом порядке, один объект может встретиться несколько раз (передняя и задняя грань).
//
// dispatch(type, hits, all) — type: имя обработчика ('onClick', 'onPointerDown', …), all — все узлы сцены.
//  1) отсортировать hits по distance; от каждого объекта оставить только ближайшее попадание;
//  2) всплытие: для каждого попадания пройти object → parent → parent… и для КАЖДОГО узла, у которого есть
//     хоть один обработчик (любой), добавить в список пересечение { object, eventObject: узел, distance };
//  3) пройти список по порядку и вызвать eventObject.handlers[type](e), если он есть, где
//     e = { object, eventObject, distance, intersections: весь список, stopPropagation() };
//     после stopPropagation() больше никого не вызывать;
//  4) если type === 'onClick' и список пуст — вызвать handlers.onPointerMissed() у всех узлов из all, у кого он есть.
// Вернуть список пересечений.

function dispatch(type, hits, all) {
  return [];
}
`,
  solution: `
function dispatch(type, hits, all) {
  // 1) сортировка и дубликаты
  const seen = new Set();
  const nearest = [...hits]
    .sort((a, b) => a.distance - b.distance)
    .filter((h) => (seen.has(h.object) ? false : (seen.add(h.object), true)));

  // 2) всплытие: каждое попадание поднимается по родителям
  const list = [];
  for (const h of nearest) {
    for (let node = h.object; node; node = node.parent) {
      if (Object.keys(node.handlers || {}).length > 0) list.push({ object: h.object, eventObject: node, distance: h.distance });
    }
  }

  // 4) промах
  if (type === 'onClick' && list.length === 0) {
    for (const node of all) node.handlers?.onPointerMissed?.();
    return list;
  }

  // 3) вызовы до остановки
  let stopped = false;
  for (const it of list) {
    const fn = it.eventObject.handlers[type];
    if (!fn) continue;
    fn({ ...it, intersections: list, stopPropagation: () => { stopped = true; } });
    if (stopped) break;
  }
  return list;
}
`,
  tests: `
function node(name, parent = null, handlers = {}) {
  return { name, parent, handlers };
}
function scene(log, stopOn = []) {
  const h = (who) => (e) => { log.push(who + ':' + e.object.name); if (stopOn.includes(who)) e.stopPropagation(); };
  const panel = node('panel', null, { onClick: h('panel') });
  const button = node('button', panel, { onClick: h('button'), onPointerMissed: () => log.push('button:missed') });
  const frame = node('frame', panel);
  const wall = node('wall', null, { onClick: h('wall') });
  const glass = node('glass'); // без обработчиков
  return { panel, button, frame, wall, glass, all: [glass, panel, button, frame, wall] };
}

it('сортировка по расстоянию и всплытие: группа — по разу на каждого ребёнка', () => {
  const log = [];
  const s = scene(log);
  dispatch('onClick', [{ object: s.wall, distance: 7 }, { object: s.frame, distance: 5 }, { object: s.button, distance: 4.6 }], s.all);
  expect(log).toEqual(['button:button', 'panel:button', 'panel:frame', 'wall:wall']);
});

it('дубликаты одного объекта: остаётся ближайшее попадание', () => {
  const log = [];
  const s = scene(log);
  const list = dispatch('onClick', [{ object: s.wall, distance: 7.2 }, { object: s.wall, distance: 7 }], s.all);
  expect(list.map((i) => [i.eventObject.name, i.distance])).toEqual([['wall', 7]]);
  expect(log).toEqual(['wall:wall']);
});

it('stopPropagation обрывает и всплытие, и дальние объекты', () => {
  const log = [];
  const s = scene(log, ['button']);
  dispatch('onClick', [{ object: s.button, distance: 4.6 }, { object: s.wall, distance: 7 }], s.all);
  expect(log).toEqual(['button:button']);
});

it('остановка на группе: стена не получает', () => {
  const log = [];
  const s = scene(log, ['panel']);
  dispatch('onClick', [{ object: s.frame, distance: 5 }, { object: s.button, distance: 4.6 }, { object: s.wall, distance: 7 }], s.all);
  expect(log).toEqual(['button:button', 'panel:button']);
});

it('объект без обработчиков не попадает в список, его родитель с обработчиком — попадает', () => {
  const log = [];
  const s = scene(log);
  const list = dispatch('onClick', [{ object: s.glass, distance: 3 }, { object: s.frame, distance: 5 }], s.all);
  expect(list.map((i) => i.eventObject.name + '/' + i.object.name)).toEqual(['panel/frame']);
  expect(log).toEqual(['panel:frame']);
});

it('у eventObject нет обработчика этого типа — пропускаем, но он в списке', () => {
  const log = [];
  const s = scene(log);
  s.wall.handlers = { onPointerOver: () => log.push('wall:over') };
  const list = dispatch('onClick', [{ object: s.wall, distance: 7 }], s.all);
  expect(list.length).toBe(1);
  expect(log).toEqual([]);
});

it('e.intersections — весь список, e.eventObject — чей обработчик', () => {
  const s = scene([]);
  let seen = null;
  s.panel.handlers.onClick = (e) => { seen = seen || [e.eventObject.name, e.object.name, e.intersections.length]; };
  dispatch('onClick', [{ object: s.button, distance: 4.6 }, { object: s.frame, distance: 5 }], s.all);
  expect(seen).toEqual(['panel', 'button', 3]);
});

it('щелчок в пустоту: onPointerMissed у всех, у кого он есть', () => {
  const log = [];
  const s = scene(log);
  const list = dispatch('onClick', [{ object: s.glass, distance: 3 }], s.all);
  expect(list).toEqual([]);
  expect(log).toEqual(['button:missed']);
});

it('не onClick и пусто — промахов нет', () => {
  const log = [];
  const s = scene(log);
  dispatch('onPointerDown', [], s.all);
  expect(log).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Сортировка и дубликаты', text: 'Raycaster R3F запускается по каждому объекту с обработчиками отдельно, поэтому один и тот же меш может попасть в список дважды (как ребёнок группы с обработчиком и сам по себе). R3F сортирует по `distance` и выкидывает повторы по ключу «объект + индекс + экземпляр» — остаётся ближайшее.' },
      {
        title: 'Всплытие от каждого попадания',
        text: 'В DOM всплывает одно событие от одного элемента. В R3F всплывает **каждое** попадание: цикл по попаданиям, внутри — подъём по `parent`. В список идут узлы, у которых есть хоть один обработчик (`__r3f.eventCount`).',
        code: `for (const h of nearest) {\n  for (let node = h.object; node; node = node.parent) {\n    if (Object.keys(node.handlers || {}).length > 0)\n      list.push({ object: h.object, eventObject: node, distance: h.distance });\n  }\n}`,
      },
      { title: 'Один флаг на всё событие', text: '`stopPropagation` ставит общий флаг `localState.stopped`, и цикл обрывается. Поэтому остановка в обработчике кнопки отрезает и группу над ней, и стену позади.' },
      { title: 'Промахи', text: 'В R3F промахи сложнее: при пустом списке и сдвиге не больше 2 px — всем; иначе перед каждым вызванным `onClick` — тем, кого не было в списке при `pointerdown`. Здесь — только первый случай.' },
      { title: 'Чего здесь нет', text: 'Наведения (`internal.hovered`, `onPointerOut` для ушедших), захвата указателя (`capturedMap`), правила «`onClick` только тем, кто был под указателем при `pointerdown`», фильтра `pointermove` по объектам с обработчиками наведения и приоритетов нескольких корней (`events.priority`).' },
    ],
    mistakes: [
      'Всплывать только от ближайшего попадания — как в DOM; стена за кнопкой не получит щелчок.',
      'Сортировать после всплытия — порядок «ребёнок, потом родитель» сломается.',
      'Выкидывать дубликаты по `eventObject` — группа тогда получит событие один раз, а в R3F она получает его за каждого ребёнка.',
    ],
  },
  hints: ['Сначала сортировка и дубликаты по `object`, потом всплытие.', 'Флаг `stopped` общий для всего вызова `dispatch`.'],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const orderQuiz = quiz({
  id: 'r3f-ev-order-quiz',
  level: 'M',
  question: 'Группа `panel` с `onClick`, в ней кнопка с `onClick` (впереди) и рамка без обработчиков (позади). Позади всех — стена с `onClick`. Щелчок по кнопке, никто не вызывает `stopPropagation`. В каком порядке вызовутся обработчики?',
  options: [
    { text: 'button, panel, panel, wall', correct: true, explain: 'Попадания по расстоянию: кнопка, рамка, стена. Каждое всплывает: кнопка → button, panel; рамка → panel (у рамки обработчиков нет, она пропускается, но её родитель — нет); стена → wall. Группа получает щелчок дважды, с `e.object` = button и = frame.' },
    { text: 'button, panel', explain: 'Так было бы в DOM. В R3F луч идёт дальше: рамка и стена тоже под ним.' },
    { text: 'button, panel, wall', explain: 'Дубликаты убираются по объекту попадания, а не по `eventObject`: рамка — отдельное попадание, и оно тоже всплывает в `panel`.' },
    { text: 'wall, panel, button', explain: 'Порядок — от ближнего к дальнему, а внутри попадания — от ребёнка к родителю.' },
  ],
});

export const glassQuiz = quiz({
  id: 'r3f-ev-glass-quiz',
  level: 'M',
  question: 'Перед кнопкой с `onClick` стоит прозрачное стекло — `<mesh>` без обработчиков. Щелчок по стеклу там, где за ним кнопка. Что произойдёт?',
  options: [
    { text: 'Кнопка получит onClick: объект без обработчиков для событий R3F невидим', correct: true, explain: 'Raycaster запускается только по `internal.interaction` — объектам с обработчиками (и их детям). Стекла в этом списке нет, перекрыть оно ничего не может. Чтобы стекло «заслоняло», дайте ему `onClick={(e) => e.stopPropagation()}`.' },
    { text: 'Ничего: стекло ближе и перехватывает щелчок', explain: 'Так в DOM. В R3F «перехватывают» только объекты с обработчиками, и то если вызывают `stopPropagation`.' },
    { text: 'Кнопка получит щелчок, только если у стекла `transparent`', explain: 'Материал для событий значения не имеет — луч проверяет геометрию.' },
  ],
});

export const enterQuiz = quiz({
  id: 'r3f-ev-enter-quiz',
  level: 'S',
  question: 'Чем в R3F `onPointerEnter` отличается от `onPointerOver`?',
  options: [
    { text: 'Ничем по моменту вызова: R3F вызывает их в одном месте, друг за другом', correct: true, explain: 'В `handlePointer` при первом наведении: `onPointerOver?.(data); onPointerEnter?.(data)`, при уходе — `onPointerOut` и `onPointerLeave`. Оба всплывают как остальные события. DOM-разницы (Enter не всплывает и не срабатывает при переходе между детьми) нет.' },
    { text: 'Enter не срабатывает при переходе между детьми группы, как в DOM', explain: 'Это поведение DOM. В R3F группа с `onPointerEnter` «мигает» при переходе между детьми так же, как с `onPointerOver`.' },
    { text: 'Enter вызывается только для ближайшего объекта, Over — для всех на луче', explain: 'Оба вызываются для всех объектов с обработчиками на луче, пока кто-то не остановит.' },
  ],
});

export const costQuiz = quiz({
  id: 'r3f-ev-cost-quiz',
  level: 'S',
  question: 'Что R3F проверяет лучом на каждое движение мыши (pointermove)? (несколько ответов)',
  options: [
    { text: 'Объекты с onPointerMove / Over / Out / Enter / Leave', correct: true, explain: '`filterPointerEvents` отбирает из `internal.interaction` только их — объекты с одним `onClick` при движении не проверяются.' },
    { text: 'Всех потомков такого объекта (рекурсивно)', correct: true, explain: '`raycaster.intersectObject(obj, true)`: группа с `onPointerOver` над тысячей деталей — тысяча проверок треугольников на каждое движение. Обработчик лучше вешать на простую невидимую «зону» или использовать `meshBounds`.' },
    { text: 'Все объекты сцены', explain: 'Только объекты из `interaction` (с обработчиками) и их детей.' },
    { text: 'Объекты с onClick — на случай, если щёлкнут', explain: 'Щелчок проверяется отдельным лучом в событии `click`, при движении эти объекты не трогаются.' },
  ],
});

export const raycastQuiz = quiz({
  id: 'r3f-ev-raycast-quiz',
  level: 'S',
  question: 'В группе с `onClick` подпись-плашка перекрывает модель, и щелчки уходят ей (`e.object` = плашка). Как исключить плашку из лучей?',
  options: [
    { text: '`raycast={() => null}` на плашке', correct: true, explain: 'Функция ничего не добавляет в список попаданий — плашка для лучей пустая, а `intersectObject` идёт к её детям дальше.' },
    { text: '`raycast={null}` на плашке', explain: 'Объект без обработчиков и с `raycast={null}` R3F сам не проверяет, но группа с `onClick` проверяется **рекурсивно**: three вызовет `plashka.raycast(...)` и упадёт с `TypeError: object.raycast is not a function` (проверено запуском).' },
    { text: '`visible={false}` на плашке', explain: 'Raycaster three невидимость не учитывает (проверяет `layers`), а плашка нужна видимой.' },
    { text: 'Отдельный слой: `layers={1}` у плашки', correct: true, explain: 'Raycaster R3F по умолчанию видит слой 0; `object.layers.set(1)` убирает объект из проверки. Но камера тоже по умолчанию рисует только слой 0 — плашку придётся включить камере: `camera.layers.enable(1)`.' },
  ],
});
