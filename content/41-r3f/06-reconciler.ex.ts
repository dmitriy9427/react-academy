import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const reconcilerLive = playground({
  id: 'r3f-rec-live',
  env: 'react',
  title: 'Свой рендерер: журнал вызовов host config',
  code: `
import { useEffect, useRef, useState, createContext } from 'react';
import Reconciler from 'react-reconciler';
import { ConcurrentRoot, DefaultEventPriority, NoEventPriority } from 'react-reconciler/constants';

// Рендерер, который ничего не рисует, а только записывает, что React у него просит.
// Меняйте JSX в Shelf и жмите кнопки: справа — вызовы host config последнего коммита.
let log = [];
const name = (n) => '<' + n.type + (n.props.id ? ' ' + n.props.id : '') + '>';
let priority = NoEventPriority;
const reconciler = Reconciler({
  supportsMutation: true,
  isPrimaryRenderer: false,
  createInstance(type, props) {
    const node = { type, props, children: [] };
    log.push('render   createInstance ' + name(node));
    return node;
  },
  appendInitialChild(p, c) { p.children.push(c); log.push('render   appendInitialChild ' + name(p) + ' ← ' + name(c)); },
  appendChild(p, c) { log.push('commit   appendChild ' + name(p) + ' ← ' + name(c)); },
  insertBefore(p, c, b) { log.push('commit   insertBefore ' + name(p) + ' ← ' + name(c) + ' перед ' + name(b)); },
  removeChild(p, c) { log.push('commit   removeChild ' + name(p) + ' ✕ ' + name(c)); },
  appendChildToContainer(_, c) { log.push('commit   appendChildToContainer ' + name(c)); },
  insertInContainerBefore(_, c, b) { log.push('commit   insertInContainerBefore ' + name(c)); },
  removeChildFromContainer(_, c) { log.push('commit   removeChildFromContainer ' + name(c)); },
  commitUpdate(node, type, oldP, newP) {
    const changed = Object.keys(newP).filter((k) => k !== 'children' && oldP[k] !== newP[k]);
    node.props = newP;
    log.push('commit   commitUpdate ' + name(node) + (changed.length ? ' изменилось: ' + changed.join(', ') : ' (ничего)'));
  },
  prepareForCommit() { log.push('—— коммит ——'); return null; },
  resetAfterCommit() { log.push('—— resetAfterCommit ——'); },
  finalizeInitialChildren: () => false,
  shouldSetTextContent: () => false,
  createTextInstance: (text) => ({ type: '#text', props: {}, text, children: [] }),
  commitTextUpdate() {},
  getRootHostContext: () => ({}),
  getChildHostContext: () => ({}),
  getPublicInstance: (n) => n,
  clearContainer() {},
  detachDeletedInstance() {},
  hideInstance(n) { log.push('commit   hideInstance ' + name(n)); },
  unhideInstance(n) { log.push('commit   unhideInstance ' + name(n)); },
  hideTextInstance() {}, unhideTextInstance() {},
  preparePortalMount() {}, commitMount() {},
  scheduleTimeout: setTimeout, cancelTimeout: clearTimeout, noTimeout: -1,
  supportsMicrotasks: true, scheduleMicrotask: queueMicrotask,
  getInstanceFromNode: () => null, beforeActiveInstanceBlur() {}, afterActiveInstanceBlur() {},
  prepareScopeUpdate() {}, getInstanceFromScope: () => null,
  setCurrentUpdatePriority(p) { priority = p; },
  getCurrentUpdatePriority: () => priority,
  resolveUpdatePriority: () => (priority !== NoEventPriority ? priority : DefaultEventPriority),
  shouldAttemptEagerTransition: () => false, trackSchedulerEvent() {},
  resolveEventType: () => null, resolveEventTimeStamp: () => -1.1, requestPostPaintCallback() {},
  maySuspendCommit: () => false, preloadInstance: () => true, startSuspendingCommit() {}, suspendInstance() {},
  waitForCommitToBeReady: () => null, NotPendingTransition: null,
  HostTransitionContext: createContext(null), resetFormInstance() {},
});
const container = {};
const root = reconciler.createContainer(container, ConcurrentRoot, null, false, null, '', console.error, console.error, console.error, null);

function Shelf({ items, color }) {
  return (
    <group id="shelf">
      {items.map((id) => <mesh key={id} id={id} color={id === items[0] ? color : 'gray'} />)}
    </group>
  );
}

export default function App() {
  const [items, setItems] = useState(['a', 'b', 'c']);
  const [color, setColor] = useState('red');
  const [lines, setLines] = useState([]);
  const next = useRef(100);
  useEffect(() => {
    log = [];
    reconciler.updateContainerSync(<Shelf items={items} color={color} />, root, null, null);
    reconciler.flushSyncWork();
    setLines(log);
  }, [items, color]);
  const btn = { marginRight: 6, marginBottom: 6 };
  return (
    <div style={{ font: '12px monospace', padding: 8 }}>
      <button style={btn} onClick={() => setItems((l) => [l[l.length - 1], ...l.slice(0, -1)])}>последний → в начало</button>
      <button style={btn} onClick={() => setItems((l) => [l[0], String.fromCharCode(next.current++), ...l.slice(1)])}>+ вторым</button>
      <button style={btn} onClick={() => setItems((l) => l.slice(1))}>удалить первый</button>
      <button style={btn} onClick={() => setColor((c) => (c === 'red' ? 'blue' : 'red'))}>цвет первого</button>
      <div>Сейчас: {items.join(' ')}</div>
      <pre style={{ background: '#111', color: '#cfc', padding: 8, whiteSpace: 'pre-wrap' }}>{lines.join('\\n')}</pre>
    </div>
  );
}
`,
});

export const suspenseLive = playground({
  id: 'r3f-rec-suspense-live',
  env: 'react',
  title: 'Suspense в R3F: hideInstance прячет, а не удаляет',
  code: `
import { Suspense, useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';

// «Загрузка» — промис на 1,5 с. Пока он не готов, Slow бросает его, и Suspense показывает fallback.
// Уже показанный куб при этом не удаляется: R3F ставит ему visible = false (hideInstance).
const cache = new Map();
function load(key) {
  if (!cache.has(key)) {
    const entry = { done: false };
    entry.promise = new Promise((r) => setTimeout(r, 1500)).then(() => { entry.done = true; });
    cache.set(key, entry);
  }
  const e = cache.get(key);
  if (!e.done) throw e.promise;
  return key;
}
function Slow({ version }) {
  load('model-' + version);
  return (
    <mesh position={[1.2, 0, 0]}>
      <torusKnotGeometry args={[0.5, 0.18, 96, 16]} />
      <meshStandardMaterial color="orange" />
    </mesh>
  );
}

// Баг «призрак»: объект создаётся и кладётся в сцену прямо в рендере. Нажмите «перезагрузить модель» и, пока идёт
// загрузка, включите «Ghost рядом» — счётчик шаров растёт, хотя компонент один. (Включённый заранее Ghost уже
// смонтирован: его useMemo запомнен, новых шаров не будет — но и снять галочку не поможет, шар останется.)
function Ghost() {
  const scene = useThree((s) => s.scene);
  useMemo(() => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.15), new THREE.MeshBasicMaterial({ color: 'red' }));
    m.name = 'ghost';
    m.position.set(-1.2, 1 + Math.random(), 0);
    scene.add(m);
  }, [scene]);
  return null;
}

function Stats({ onStats }) {
  const scene = useThree((s) => s.scene);
  useMemo(() => setInterval(() => {
    let ghosts = 0;
    scene.traverse((o) => { if (o.name === 'ghost') ghosts++; });
    const box = scene.getObjectByName('box');
    onStats({ ghosts, boxVisible: box ? box.visible : null });
  }, 200), [scene, onStats]);
  return null;
}

export default function App() {
  const [version, setVersion] = useState(1);
  const [ghost, setGhost] = useState(false);
  const [stats, setStats] = useState({ ghosts: 0, boxVisible: null });
  return (
    <div style={{ height: 320, display: 'flex', flexDirection: 'column', font: '13px sans-serif' }}>
      <div style={{ padding: 6, display: 'flex', gap: 10, alignItems: 'center' }}>
        <button onClick={() => setVersion((v) => v + 1)}>перезагрузить модель</button>
        <label><input type="checkbox" checked={ghost} onChange={(e) => setGhost(e.target.checked)} /> Ghost рядом</label>
        <span>box.visible = {String(stats.boxVisible)}, шаров «ghost» в сцене: {stats.ghosts}</span>
      </div>
      <Canvas camera={{ position: [0, 0, 5] }} style={{ flex: 1, background: '#111' }}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[2, 3, 4]} />
        <Stats onStats={setStats} />
        <Suspense fallback={<mesh><boxGeometry args={[0.3, 0.3, 0.3]} /><meshBasicMaterial color="gray" wireframe /></mesh>}>
          <mesh name="box" position={[-1.2, 0, 0]}>
            <boxGeometry />
            <meshStandardMaterial color="hotpink" />
          </mesh>
          {ghost && <Ghost />}
          <Slow version={version} />
        </Suspense>
      </Canvas>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const sceneCount = exercise({
  id: 'r3f-rec-scene-count',
  title: 'Сколько объектов в сцене: рендер против коммита',
  level: 'J',
  env: 'react',
  starter: `
import { useThree } from '@react-three/fiber';

// SceneStats сообщает, сколько объектов лежит прямо в сцене: onCount(scene.children.length).
// Сейчас число считается в рендере, и при первом показе приходит 0, хотя меши рядом уже «нарисованы» в JSX.
// Нужно: onCount вызывается после каждого коммита и только с правильным числом — без нуля при монтировании.
export default function SceneStats({ onCount }) {
  const scene = useThree((s) => s.scene);
  onCount(scene.children.length);
  return null;
}
`,
  solution: `
import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';

export default function SceneStats({ onCount }) {
  const scene = useThree((s) => s.scene);
  // Объекты three появляются в сцене в фазе коммита (appendChild → handleContainerEffects),
  // layout-эффект запускается сразу после неё — сцена уже собрана.
  useLayoutEffect(() => {
    onCount(scene.children.length);
  });
  return null;
}
`,
  tests: `
const scene = (n, onCount) => (
  <>
    {Array.from({ length: n }, (_, i) => <mesh key={i} name={'m' + i} />)}
    <SceneStats onCount={onCount} />
  </>
);

it('при монтировании — 2, и ни разу не 0', async () => {
  const got = [];
  await renderR3F(scene(2, (n) => got.push(n)));
  expect(got.length).toBeGreaterThan(0);
  expect(got).not.toContain(0);
  expect(got[got.length - 1]).toBe(2);
});

it('добавили меш — пришло 3', async () => {
  const got = [];
  const r = await renderR3F(scene(2, (n) => got.push(n)));
  await r.rerender(scene(3, (n) => got.push(n)));
  expect(got[got.length - 1]).toBe(3);
});

it('убрали меш — пришло 1, без устаревших чисел после коммита', async () => {
  const got = [];
  const r = await renderR3F(scene(2, (n) => got.push(n)));
  got.length = 0;
  await r.rerender(scene(1, (n) => got.push(n)));
  expect(got).toEqual([1]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Когда появляются объекты',
        text: 'В рендере React только вызывает компоненты и строит описания: `createInstance` в R3F возвращает `{ type, props, object: null }` — объекта three ещё нет. Объекты создаются и попадают в `scene.children` в фазе коммита, когда React вызывает `appendChildToContainer` → `handleContainerEffects`. Поэтому в рендере первого показа `scene.children.length` — 0.',
      },
      {
        title: 'Куда перенести чтение',
        text: '`useLayoutEffect` запускается сразу после мутаций коммита, до отрисовки кадра: сцена уже собрана. Без массива зависимостей — после каждого коммита.',
        code: `useLayoutEffect(() => {\n  onCount(scene.children.length);\n});`,
      },
      {
        title: 'Почему не просто useEffect',
        text: '`useEffect` тоже увидит правильное число, но позже — после отрисовки. Для чтения сцены (измерить, посчитать, навести камеру) `useLayoutEffect` — то же, что в DOM для измерения элементов: результат готов до кадра. Тесты прошли бы и с `useEffect`.',
      },
      {
        title: 'Почему в рендере ещё и «устаревшие» числа',
        text: 'При удалении меша рендер `SceneStats` идёт раньше коммита, в котором R3F вызовет `removeChild`: рендер видит старую сцену (2), а не новую (1). Рендер — расчёт того, как должно быть; читать результат можно только после коммита.',
      },
    ],
    mistakes: [
      'Читать `ref.current` или `scene.children` в теле компонента: при первом рендере там `null`/пусто, при обновлении — состояние прошлого коммита.',
      'Вызывать `onCount` в рендере «на всякий случай» вместе с эффектом: родитель получит и устаревшее, и правильное число.',
      'Повесить `[]` в зависимости эффекта: число придёт один раз и перестанет обновляться при смене состава сцены.',
    ],
  },
  hints: ['В рендере объектов three ещё нет — R3F создаёт их в коммите.', '`useLayoutEffect` без массива зависимостей.'],
});

export const planUpdate = exercise({
  id: 'r3f-rec-plan-update',
  title: 'Модель commitUpdate: пересоздать или поправить',
  level: 'M',
  starter: `
// commitUpdate R3F по смыслу. React 19 зовёт его для каждого узла, которому достались новые пропсы,
// даже если значения не изменились: решать, что делать, должен рендерер.
//
// planUpdate(type, prev, next) → { reconstruct, changed, removed }
//   prev — пропсы прошлого коммита, next — новые (children, key и ref уже убраны).
// 1) reconstruct = true, если:
//    - type === 'primitive' и prev.object !== next.object;
//    - у args разная длина (в том числе args появились или пропали);
//    - хоть один элемент args отличается (сравнение ===).
//    Тогда changed = {} и removed = [] — объект всё равно создадут заново со всеми пропсами.
// 2) Иначе:
//    - служебные пропсы пропускаем: args, dispose, attach, object, onUpdate;
//    - равные пропускаем: === или два массива одной длины с попарно === элементами;
//    - изменившийся проп p кладём в changed[p] = next[p]; кроме того, в changed попадают ВСЕ пропсы next,
//      начинающиеся с p + '-' (сменили material — заново применить material-color);
//    - пропсы, которые были в prev и пропали в next (не служебные), — в removed по порядку prev.

function planUpdate(type, prev, next) {
  return { reconstruct: false, changed: {}, removed: [] };
}
`,
  solution: `
const RESERVED = ['args', 'dispose', 'attach', 'object', 'onUpdate'];

const equal = (a, b) =>
  Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((v, i) => v === b[i]) : a === b;

function planUpdate(type, prev, next) {
  const a = prev.args;
  const b = next.args;
  const reconstruct =
    (type === 'primitive' && prev.object !== next.object) ||
    a?.length !== b?.length ||
    !!b?.some((v, i) => v !== a?.[i]);
  if (reconstruct) return { reconstruct: true, changed: {}, removed: [] };

  const changed = {};
  for (const p in next) {
    if (RESERVED.includes(p) || equal(next[p], prev[p])) continue;
    changed[p] = next[p];
    for (const q in next) if (q.startsWith(p + '-')) changed[q] = next[q];
  }
  const removed = Object.keys(prev).filter((p) => !RESERVED.includes(p) && !(p in next));
  return { reconstruct: false, changed, removed };
}
`,
  tests: `
it('новый массив с теми же числами — не изменение', () => {
  expect(planUpdate('mesh', { position: [0, 1, 0] }, { position: [0, 1, 0] })).toEqual({ reconstruct: false, changed: {}, removed: [] });
});

it('изменилось одно число в position и строка color', () => {
  const r = planUpdate('mesh', { position: [0, 1, 0], name: 'a' }, { position: [0, 2, 0], name: 'a' });
  expect(r.changed).toEqual({ position: [0, 2, 0] });
  const m = planUpdate('meshStandardMaterial', { color: 'red' }, { color: 'blue' });
  expect(m.changed).toEqual({ color: 'blue' });
});

it('args: другое значение, другая длина, появились — пересоздание', () => {
  expect(planUpdate('boxGeometry', { args: [1, 1, 1] }, { args: [2, 1, 1] }).reconstruct).toBe(true);
  expect(planUpdate('boxGeometry', { args: [1, 1] }, { args: [1, 1, 1] }).reconstruct).toBe(true);
  expect(planUpdate('boxGeometry', {}, { args: [1] }).reconstruct).toBe(true);
  expect(planUpdate('boxGeometry', { args: [1] }, {})).toEqual({ reconstruct: true, changed: {}, removed: [] });
});

it('args новым массивом с теми же числами — НЕ пересоздание', () => {
  expect(planUpdate('boxGeometry', { args: [1, 2, 3] }, { args: [1, 2, 3] }).reconstruct).toBe(false);
});

it('primitive: другой object — пересоздание, тот же — нет', () => {
  const a = {};
  expect(planUpdate('primitive', { object: a }, { object: {} }).reconstruct).toBe(true);
  expect(planUpdate('primitive', { object: a, scale: 1 }, { object: a, scale: 2 })).toEqual({ reconstruct: false, changed: { scale: 2 }, removed: [] });
});

it('служебные пропсы не применяются', () => {
  const f = () => {};
  expect(planUpdate('mesh', { dispose: undefined, attach: 'a', onUpdate: f }, { dispose: null, attach: 'b', onUpdate: () => {} }).changed).toEqual({});
});

it('сменили material — заново применить material-color', () => {
  const m1 = {};
  const m2 = {};
  const r = planUpdate('mesh', { material: m1, 'material-color': 'red', name: 'x' }, { material: m2, 'material-color': 'red', name: 'x' });
  expect(r.changed).toEqual({ material: m2, 'material-color': 'red' });
});

it('пропавшие пропсы — в removed по порядку prev', () => {
  const r = planUpdate('mesh', { position: [1, 0, 0], visible: false, name: 'a', dispose: null }, { name: 'a' });
  expect(r.removed).toEqual(['position', 'visible']);
  expect(r.changed).toEqual({});
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сначала — пересоздание',
        text: 'Конструктор three вызывается один раз: `new BoxGeometry(2, 1, 1)` нельзя «поправить» на `(3, 1, 1)`. Поэтому `args` сравниваются первыми, поэлементно через `===`. Изменились — объект придётся создать заново, и разбирать отдельные пропсы бессмысленно.',
        code: `const reconstruct =\n  (type === 'primitive' && prev.object !== next.object) ||\n  a?.length !== b?.length ||\n  !!b?.some((v, i) => v !== a?.[i]);`,
      },
      {
        title: 'Равенство массивов',
        text: 'В JSX `position={[0, 1, 0]}` — новый массив на каждый рендер. Сравнивать по ссылке значило бы вызывать `position.fromArray` на каждом ререндере. R3F (`is.equ`) сравнивает массивы поэлементно, одного уровня: `[0, 1, 0]` и `[0, 1, 0]` равны.',
        code: `const equal = (a, b) =>\n  Array.isArray(a) && Array.isArray(b) ? a.length === b.length && a.every((v, i) => v === b[i]) : a === b;`,
      },
      {
        title: 'Пронзённые пропсы',
        text: '`material-color` применяется к объекту, который лежит в `material`. Если `material` сменился, новый материал ничего не знает о прежнем цвете — значит, `material-color` нужно применить снова, даже если сама строка не изменилась.',
      },
      {
        title: 'Пропавшие пропсы',
        text: 'Убрали `position` из JSX — three об этом не узнает, у объекта останется последняя позиция. R3F в `diffProps` сбрасывает такие пропсы к значению «чистого» объекта: создаёт один раз пустой экземпляр того же класса (`getMemoizedPrototype`) и берёт значение из него. В модели достаточно вернуть список.',
      },
    ],
    mistakes: [
      'Сравнивать массивы по ссылке: любой ререндер родителя будет заново применять все `position`/`rotation`.',
      'Сравнивать `args` «глубоко», через JSON: `args={[geometryObject]}` и функции так не сравнить, а R3F сравнивает элементы по `===`.',
      'Забыть, что пропавший `args` — тоже пересоздание: объект был создан с аргументами, без них он другой.',
    ],
  },
  hints: ['Сначала решите `reconstruct`, при `true` сразу верните результат.', 'Для пронзённых пропсов — вложенный цикл по `next` с `startsWith(p + "-")`.'],
});

export const crateOnFloor = exercise({
  id: 'r3f-rec-crate-floor',
  title: '🐞 Коробка проваливается в пол после смены args',
  level: 'M',
  env: 'react',
  starter: `
import { useLayoutEffect, useRef } from 'react';

// Коробка "crate" высотой height должна стоять на полу: низ — на y = 0, верх — на y = height.
// Для этого геометрию один раз сдвигают вверх на половину высоты.
// Баг: при первом показе всё верно, а после смены height коробка снова наполовину в полу.
export default function Crate({ height = 1 }) {
  const geo = useRef(null);
  useLayoutEffect(() => {
    geo.current.translate(0, height / 2, 0);
  }, []);
  return (
    <mesh name="crate">
      <boxGeometry ref={geo} args={[1, height, 1]} />
      <meshBasicMaterial color="peru" />
    </mesh>
  );
}
`,
  solution: `
import { useLayoutEffect, useRef } from 'react';

export default function Crate({ height = 1 }) {
  const geo = useRef(null);
  // Смена args — новая геометрия (R3F пересоздаёт объект в resetAfterCommit и обновляет ref до layout-эффектов).
  // Эффект должен сработать для каждой новой геометрии, то есть при каждой смене height.
  useLayoutEffect(() => {
    geo.current.translate(0, height / 2, 0);
  }, [height]);
  return (
    <mesh name="crate">
      <boxGeometry ref={geo} args={[1, height, 1]} />
      <meshBasicMaterial color="peru" />
    </mesh>
  );
}
`,
  tests: `
// Низ и верх коробки в координатах родителя: границы геометрии + позиция меша.
function span(r) {
  const m = r.get('crate');
  m.geometry.computeBoundingBox();
  const b = m.geometry.boundingBox;
  return [+(b.min.y + m.position.y).toFixed(4), +(b.max.y + m.position.y).toFixed(4)];
}

it('при первом показе стоит на полу', async () => {
  const r = await renderR3F(<Crate height={1} />);
  expect(span(r)).toEqual([0, 1]);
});

it('после смены высоты тоже стоит на полу', async () => {
  const r = await renderR3F(<Crate height={1} />);
  await r.rerender(<Crate height={3} />);
  expect(span(r)).toEqual([0, 3]);
});

it('туда и обратно: 1 → 2 → 1 → 2', async () => {
  const r = await renderR3F(<Crate height={1} />);
  await r.rerender(<Crate height={2} />);
  await r.rerender(<Crate height={1} />);
  await r.rerender(<Crate height={2} />);
  expect(span(r)).toEqual([0, 2]);
});

it('ререндер с той же высотой не сдвигает ещё раз', async () => {
  const r = await renderR3F(<Crate height={2} />);
  await r.rerender(<Crate height={2} />);
  await r.rerender(<Crate height={2} />);
  expect(span(r)).toEqual([0, 2]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что происходит при смене height',
        text: '`args` изменились — `commitUpdate` R3F не может поправить геометрию, он ставит её в очередь пересоздания. В `resetAfterCommit` (`swapReconstructedInstances`) старая `BoxGeometry` отключается и освобождается (`dispose`), создаётся новая с новыми `args`, и R3F сам записывает её в `ref` (`setFiberRef`).',
      },
      {
        title: 'Почему эффект не сработал',
        text: 'С `[]` эффект выполнился один раз — для первой геометрии. Новая геометрия создана «чистой», по центру: сдвигать её некому. `ref` указывает на новую, но эффект об этом не знает.',
      },
      {
        title: 'Починка',
        text: 'Эффект зависит от того же, от чего зависит объект, — от `height`. На каждую новую геометрию — один сдвиг; ререндер с той же высотой эффект не запускает, повторного сдвига нет.',
        code: `useLayoutEffect(() => {\n  geo.current.translate(0, height / 2, 0);\n}, [height]);`,
      },
      {
        title: 'Как можно ещё',
        text: 'Не трогать геометрию вовсе: `<mesh position={[0, height / 2, 0]}>` — тесты считают позицию меша, этот вариант тоже проходит. А вот колбэк-реф `ref={(g) => g?.translate(0, height / 2, 0)}` не подходит: при пересоздании его вызывает R3F (`setFiberRef`), а затем React — ещё раз, потому что функция на каждом рендере новая. Геометрия сдвигается дважды (проверено запуском).',
      },
    ],
    mistakes: [
      'Добавить `geo.current` в зависимости: React сравнивает зависимости в рендере, а `ref` меняется в коммите. Эффект срабатывает на ререндер позже — и при следующем ререндере с той же высотой поднимает коробку ещё раз (проверено запуском).',
      'Сдвигать в каждом рендере без зависимостей: каждый ререндер поднимает коробку ещё на `height / 2`.',
      'Хранить геометрию в `useMemo` без `dispose` старой: при смене высоты старая остаётся в памяти GPU.',
    ],
  },
  hints: ['При смене `args` геометрия — новый объект.', 'Эффект должен сработать один раз для каждой новой геометрии.'],
});

export const ghostMarker = exercise({
  id: 'r3f-rec-ghost-marker',
  title: '🐞 Призраки маркера рядом с Suspense',
  level: 'M',
  env: 'react',
  starter: `
import { useMemo } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';

// Маркер — красный шар радиусом 0.2 над моделью, позиция [0, 2, 0], имя "marker".
// Стоит в одном <Suspense> с моделью, которая грузится.
// Баг: пока модель грузится, в сцене уже несколько шаров; после загрузки — ещё больше; после размонтирования
// они остаются навсегда. Нужно: пока Suspense показывает fallback — маркеров 0, после загрузки — ровно 1,
// после размонтирования — 0.
export default function Marker() {
  const scene = useThree((s) => s.scene);
  useMemo(() => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.2), new THREE.MeshBasicMaterial({ color: 'red' }));
    m.name = 'marker';
    m.position.set(0, 2, 0);
    scene.add(m);
  }, [scene]);
  return null;
}
`,
  solution: `
// Объект описывается JSX: R3F создаст его в коммите и удалит (с dispose) при размонтировании.
// Рендер, который React выбросил из-за Suspense, ничего не оставляет.
export default function Marker() {
  return (
    <mesh name="marker" position={[0, 2, 0]}>
      <sphereGeometry args={[0.2]} />
      <meshBasicMaterial color="red" />
    </mesh>
  );
}
`,
  tests: `
import { Suspense } from 'react';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function gate() {
  const g = { done: false };
  g.promise = new Promise((r) => (g.open = r)).then(() => { g.done = true; });
  return g;
}
function Model({ g }) {
  if (!g.done) throw g.promise;
  return <mesh name="model" />;
}
const markers = (r) => {
  let n = 0;
  r.scene.traverse((o) => { if (o.name === 'marker') n++; });
  return n;
};
const app = (g, on = true) => (on ? <Suspense fallback={null}><Marker /><Model g={g} /></Suspense> : null);

it('пока модель грузится — маркеров нет', async () => {
  const g = gate();
  const r = await renderR3F(app(g));
  await act(async () => { await wait(20); });
  expect(markers(r)).toBe(0);
});

it('после загрузки — ровно один, на высоте 2', async () => {
  const g = gate();
  const r = await renderR3F(app(g));
  await act(async () => { g.open(); await wait(30); });
  expect(r.get('model')).toBeTruthy();
  expect(markers(r)).toBe(1);
  expect(r.get('marker').position.y).toBe(2);
});

it('после размонтирования — ни одного', async () => {
  const g = gate();
  const r = await renderR3F(app(g));
  await act(async () => { g.open(); await wait(30); });
  await r.rerender(app(g, false));
  expect(markers(r)).toBe(0);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Откуда призраки',
        text: '`Model` бросает промис — React откладывает всё дерево внутри `Suspense`, результат рендера выбрасывает, `useMemo` при этом не запоминается: компонент ни разу не был смонтирован. Но побочный эффект в рендере — `scene.add` — уже случился. React 19 ещё и пре-рендерит соседей отложенного компонента (чтобы заранее запросить их данные), а после загрузки рендерит заново — запуск показал три шара после загрузки.',
      },
      {
        title: 'Почему JSX не оставляет следов',
        text: 'Для `<mesh>` R3F в рендере создаёт только описание (`createInstance` → `object: null`). Выброшенный рендер — выброшенные описания, объектов three нет. Объект создаётся в коммите, когда дерево подключается к сцене (`handleContainerEffects`), и удаляется с `dispose` в `removeChild`.',
        code: `<mesh name="marker" position={[0, 2, 0]}>\n  <sphereGeometry args={[0.2]} />\n  <meshBasicMaterial color="red" />\n</mesh>`,
      },
      {
        title: 'Если объект нужен готовым',
        text: 'Объект из `useMemo` без `scene.add` + `<primitive object={marker} />` тоже проходит тесты: подключает его R3F в коммите. Но `primitive` R3F никогда не освобождает (`dispose` не вызывается) — геометрию и материал такого объекта освобождайте сами в эффекте размонтирования.',
      },
      {
        title: 'Правило',
        text: 'Рендер должен быть чистым: его можно повторить, прервать и выбросить. Всё, что меняет мир — `scene.add`, подписки, таймеры, — в коммите: JSX, эффекты с очисткой.',
      },
    ],
    mistakes: [
      'Перенести `scene.add` в `useEffect` без очистки: призраков в Suspense не будет, но после размонтирования шар останется (и в StrictMode их станет два).',
      'Искать маркер по имени и не добавлять второй: вылечит симптом, но шары от выброшенных рендеров уже в сцене.',
      'Вынести `new THREE.Mesh` на уровень модуля: один объект на все экземпляры компонента, второй `Marker` «утащит» его к себе.',
    ],
  },
  hints: ['Рендер внутри Suspense может быть выброшен — побочные эффекты в нём остаются.', 'Опишите шар JSX: R3F создаст его в коммите.'],
});

export const swordPortal = exercise({
  id: 'r3f-rec-sword-portal',
  title: 'Меч в руке модели: createPortal в узел',
  level: 'M',
  env: 'react',
  starter: `
import { useState } from 'react';
import * as THREE from 'three';
import { createPortal } from '@react-three/fiber';

// Модель пришла готовым объектом (как из useGLTF): группа "hero", внутри узел "hand" на позиции [0.5, 1, 0].
// Нужно вложить меч — <mesh name="sword"> с boxGeometry [0.1, 1, 0.1] — прямо в узел hand, чтобы он двигался с рукой.
// При armed = false меча нет (и в hand ничего не остаётся). Модель — <primitive object={hero} />.
export default function Hero({ armed = true }) {
  const [hero] = useState(() => {
    const g = new THREE.Group();
    g.name = 'hero';
    const hand = new THREE.Group();
    hand.name = 'hand';
    hand.position.set(0.5, 1, 0);
    g.add(hand);
    return g;
  });
  const hand = hero.getObjectByName('hand');
  return <primitive object={hero} />;
}
`,
  solution: `
import { useState } from 'react';
import * as THREE from 'three';
import { createPortal } from '@react-three/fiber';

export default function Hero({ armed = true }) {
  const [hero] = useState(() => {
    const g = new THREE.Group();
    g.name = 'hero';
    const hand = new THREE.Group();
    hand.name = 'hand';
    hand.position.set(0.5, 1, 0);
    g.add(hand);
    return g;
  });
  const hand = hero.getObjectByName('hand');
  return (
    <>
      <primitive object={hero} />
      {armed &&
        createPortal(
          <mesh name="sword" position={[0, 0.5, 0]}>
            <boxGeometry args={[0.1, 1, 0.1]} />
            <meshBasicMaterial color="silver" />
          </mesh>,
          hand,
        )}
    </>
  );
}
`,
  tests: `
it('меч — ребёнок узла hand', async () => {
  const r = await renderR3F(<Hero />);
  const sword = r.get('sword');
  expect(sword).toBeTruthy();
  expect(sword.parent.name).toBe('hand');
  expect(sword.geometry.parameters).toMatchObject({ width: 0.1, height: 1, depth: 0.1 });
});

it('двигается с рукой: мировая позиция зависит от hand', async () => {
  const r = await renderR3F(<Hero />);
  const hand = r.get('hand');
  hand.position.x = 2;
  await r.advance();
  const sword = r.get('sword');
  const local = sword.position.x;
  sword.updateWorldMatrix(true, false);
  expect(sword.matrixWorld.elements[12]).toBeCloseTo(2 + local, 5);
});

it('armed = false — меча нет, hand пуст, модель одна', async () => {
  const r = await renderR3F(<Hero />);
  await r.rerender(<Hero armed={false} />);
  expect(r.get('sword')).toBeUndefined();
  expect(r.get('hand').children.length).toBe(0);
  let heroes = 0;
  r.scene.traverse((o) => { if (o.name === 'hero') heroes++; });
  expect(heroes).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему не hand.add',
        text: '`hand.add(sword)` в эффекте сработает, но меч придётся создавать, освобождать и снимать руками. JSX внутри портала живёт по обычным правилам R3F: создаётся в коммите, обновляется `commitUpdate`, удаляется с `dispose`.',
      },
      {
        title: 'Что делает createPortal R3F',
        text: '`createPortal(children, object)` создаёт для поддерева свой маленький стор: `scene` в нём — переданный объект, свои `raycaster` и `pointer`, остальное наследуется от родительского корня. Метод `appendChildToContainer` берёт `container.getState().scene` — значит, дети портала добавляются в `hand`, а не в сцену.',
        code: `{armed && createPortal(\n  <mesh name="sword" position={[0, 0.5, 0]}>…</mesh>,\n  hand,\n)}`,
      },
      {
        title: 'Где взять узел',
        text: 'Узел живёт в объекте модели: `hero.getObjectByName("hand")` (с `useGLTF` — `nodes.hand`). Сам `hero` подключён как `<primitive>`, поэтому он не пересоздаётся и узел стабилен между рендерами.',
      },
    ],
    mistakes: [
      'Написать `<primitive object={hand}>` ещё раз: объект three может быть только в одном месте, R3F вынет руку из модели и положит в сцену.',
      'Положить меч в JSX рядом с моделью и копировать позицию руки в `useFrame`: лишняя работа каждый кадр и отставание на кадр.',
      'Искать `hand` в `useEffect` и класть в состояние: лишний рендер, а до него меч без родителя.',
    ],
  },
  hints: ['`createPortal(jsx, hand)` из `@react-three/fiber`.', 'Верните фрагмент: модель и портал рядом.'],
});

export const miniRenderer = exercise({
  id: 'r3f-rec-mini-renderer',
  title: '🔧 Свой рендерер на react-reconciler',
  level: 'S',
  env: 'react',
  starter: `
import { createContext } from 'react';
import Reconciler from 'react-reconciler';
import { ConcurrentRoot, DefaultEventPriority, NoEventPriority } from 'react-reconciler/constants';

// Рендерер React-элементов в дерево обычных объектов — тот же механизм, что у react-dom и R3F.
// Узел:  { type: 'box', props: { …все пропсы, кроме children }, children: [узлы] }
// Текст: { type: '#text', text: 'привет' }
// Контейнер: { children: [] }.
// Заполните методы с TODO. Остальное — служебные методы, которые react-reconciler 0.34 требует от любого рендерера.

const strip = ({ children, ...rest }) => rest;

let priority = NoEventPriority;
const hostConfig = {
  supportsMutation: true,
  isPrimaryRenderer: false,

  // ── TODO: фаза рендера ──
  createInstance(type, props) {},             // → узел (children: [])
  createTextInstance(text) {},                // → текстовый узел
  appendInitialChild(parent, child) {},       // собрать ещё не подключённое поддерево

  // ── TODO: фаза коммита ──
  appendChild(parent, child) {},              // в конец; ребёнок может уже быть у parent (перестановка)
  insertBefore(parent, child, before) {},     // перед before; ребёнок может уже быть у parent
  removeChild(parent, child) {},
  appendChildToContainer(container, child) {},
  insertInContainerBefore(container, child, before) {},
  removeChildFromContainer(container, child) {},
  commitUpdate(node, type, oldProps, newProps) {},   // React 19: (узел, тип, старые, новые, fiber)
  commitTextUpdate(textNode, oldText, newText) {},

  // ── служебное ──
  finalizeInitialChildren: () => false,
  shouldSetTextContent: () => false,
  getRootHostContext: () => ({}),
  getChildHostContext: () => ({}),
  getPublicInstance: (node) => node,
  prepareForCommit: () => null,
  resetAfterCommit() {},
  clearContainer(container) { container.children = []; },
  detachDeletedInstance() {},
  hideInstance() {}, unhideInstance() {}, hideTextInstance() {}, unhideTextInstance() {},
  preparePortalMount() {}, commitMount() {},
  scheduleTimeout: setTimeout, cancelTimeout: clearTimeout, noTimeout: -1,
  supportsMicrotasks: true, scheduleMicrotask: queueMicrotask,
  getInstanceFromNode: () => null, beforeActiveInstanceBlur() {}, afterActiveInstanceBlur() {},
  prepareScopeUpdate() {}, getInstanceFromScope: () => null,
  setCurrentUpdatePriority(p) { priority = p; },
  getCurrentUpdatePriority: () => priority,
  resolveUpdatePriority: () => (priority !== NoEventPriority ? priority : DefaultEventPriority),
  shouldAttemptEagerTransition: () => false, trackSchedulerEvent() {},
  resolveEventType: () => null, resolveEventTimeStamp: () => -1.1, requestPostPaintCallback() {},
  maySuspendCommit: () => false, preloadInstance: () => true, startSuspendingCommit() {}, suspendInstance() {},
  waitForCommitToBeReady: () => null, NotPendingTransition: null,
  HostTransitionContext: createContext(null), resetFormInstance() {},
};

const reconciler = Reconciler(hostConfig);

export function createRenderer() {
  const container = { children: [] };
  const root = reconciler.createContainer(container, ConcurrentRoot, null, false, null, '', console.error, console.error, console.error, null);
  return {
    container,
    // Синхронно: обновление в синхронной полосе и немедленный коммит.
    render(element) {
      reconciler.updateContainerSync(element, root, null, null);
      reconciler.flushSyncWork();
    },
  };
}
`,
  solution: `
import { createContext } from 'react';
import Reconciler from 'react-reconciler';
import { ConcurrentRoot, DefaultEventPriority, NoEventPriority } from 'react-reconciler/constants';

const strip = ({ children, ...rest }) => rest;

// Общие операции над списком детей: и для узла, и для контейнера.
function unlink(list, child) {
  const i = list.indexOf(child);
  if (i !== -1) list.splice(i, 1);
}
function append(list, child) {
  unlink(list, child); // перестановка: React двигает существующий узел, а не создаёт новый
  list.push(child);
}
function insert(list, child, before) {
  unlink(list, child);
  const i = list.indexOf(before);
  if (i === -1) list.push(child);
  else list.splice(i, 0, child);
}

let priority = NoEventPriority;
const hostConfig = {
  supportsMutation: true,
  isPrimaryRenderer: false,

  createInstance: (type, props) => ({ type, props: strip(props), children: [] }),
  createTextInstance: (text) => ({ type: '#text', text }),
  appendInitialChild: (parent, child) => { parent.children.push(child); },

  appendChild: (parent, child) => append(parent.children, child),
  insertBefore: (parent, child, before) => insert(parent.children, child, before),
  removeChild: (parent, child) => unlink(parent.children, child),
  appendChildToContainer: (container, child) => append(container.children, child),
  insertInContainerBefore: (container, child, before) => insert(container.children, child, before),
  removeChildFromContainer: (container, child) => unlink(container.children, child),
  commitUpdate(node, type, oldProps, newProps) {
    node.props = strip(newProps);
  },
  commitTextUpdate(textNode, oldText, newText) {
    textNode.text = newText;
  },

  finalizeInitialChildren: () => false,
  shouldSetTextContent: () => false,
  getRootHostContext: () => ({}),
  getChildHostContext: () => ({}),
  getPublicInstance: (node) => node,
  prepareForCommit: () => null,
  resetAfterCommit() {},
  clearContainer(container) { container.children = []; },
  detachDeletedInstance() {},
  hideInstance() {}, unhideInstance() {}, hideTextInstance() {}, unhideTextInstance() {},
  preparePortalMount() {}, commitMount() {},
  scheduleTimeout: setTimeout, cancelTimeout: clearTimeout, noTimeout: -1,
  supportsMicrotasks: true, scheduleMicrotask: queueMicrotask,
  getInstanceFromNode: () => null, beforeActiveInstanceBlur() {}, afterActiveInstanceBlur() {},
  prepareScopeUpdate() {}, getInstanceFromScope: () => null,
  setCurrentUpdatePriority(p) { priority = p; },
  getCurrentUpdatePriority: () => priority,
  resolveUpdatePriority: () => (priority !== NoEventPriority ? priority : DefaultEventPriority),
  shouldAttemptEagerTransition: () => false, trackSchedulerEvent() {},
  resolveEventType: () => null, resolveEventTimeStamp: () => -1.1, requestPostPaintCallback() {},
  maySuspendCommit: () => false, preloadInstance: () => true, startSuspendingCommit() {}, suspendInstance() {},
  waitForCommitToBeReady: () => null, NotPendingTransition: null,
  HostTransitionContext: createContext(null), resetFormInstance() {},
};

const reconciler = Reconciler(hostConfig);

export function createRenderer() {
  const container = { children: [] };
  const root = reconciler.createContainer(container, ConcurrentRoot, null, false, null, '', console.error, console.error, console.error, null);
  return {
    container,
    render(element) {
      reconciler.updateContainerSync(element, root, null, null);
      reconciler.flushSyncWork();
    },
  };
}
`,
  tests: `
import { useEffect, useState } from 'react';

// Дерево узлов → простая запись для сравнения.
const view = (n) => (n.type === '#text' ? n.text : { type: n.type, ...n.props, children: n.children.map(view) });
const show = (r) => r.container.children.map(view);
const draw = (r, el) => act(() => { r.render(el); });

it('монтирование: узлы, пропсы без children, текст', () => {
  const r = createRenderer();
  draw(r, <box size={1}><label color="red">привет</label><dot /></box>);
  expect(show(r)).toEqual([
    { type: 'box', size: 1, children: [{ type: 'label', color: 'red', children: ['привет'] }, { type: 'dot', children: [] }] },
  ]);
});

it('обновление пропсов — тот же объект узла', () => {
  const r = createRenderer();
  draw(r, <box size={1} />);
  const node = r.container.children[0];
  draw(r, <box size={2} />);
  expect(r.container.children[0]).toBe(node);
  expect(node.props).toEqual({ size: 2 });
});

it('перестановка по ключам двигает узлы, а не создаёт новые', () => {
  const r = createRenderer();
  const list = (keys) => <row>{keys.map((k) => <cell key={k} id={k} />)}</row>;
  draw(r, list(['a', 'b', 'c']));
  const [a, b, c] = r.container.children[0].children;
  draw(r, list(['c', 'a', 'b']));
  const after = r.container.children[0].children;
  expect(after).toHaveLength(3);
  expect(after[0]).toBe(c);
  expect(after[1]).toBe(a);
  expect(after[2]).toBe(b);
});

it('вставка в середину и удаление', () => {
  const r = createRenderer();
  const list = (keys) => <row>{keys.map((k) => <cell key={k} id={k} />)}</row>;
  draw(r, list(['a', 'c']));
  draw(r, list(['a', 'b', 'c']));
  expect(show(r)[0].children.map((x) => x.id)).toEqual(['a', 'b', 'c']);
  draw(r, list(['b']));
  expect(show(r)[0].children.map((x) => x.id)).toEqual(['b']);
});

it('узлы верхнего уровня: вставка в контейнер и удаление', () => {
  const r = createRenderer();
  const top = (keys) => <>{keys.map((k) => <cell key={k} id={k} />)}</>;
  draw(r, top(['a', 'c']));
  draw(r, top(['a', 'b', 'c']));
  expect(show(r).map((x) => x.id)).toEqual(['a', 'b', 'c']);
  draw(r, top(['c', 'a']));
  expect(show(r).map((x) => x.id)).toEqual(['c', 'a']);
  draw(r, null);
  expect(r.container.children).toEqual([]);
});

it('текст обновляется на месте', () => {
  const r = createRenderer();
  draw(r, <label>{'раз'}</label>);
  const t = r.container.children[0].children[0];
  draw(r, <label>{'два'}</label>);
  expect(r.container.children[0].children[0]).toBe(t);
  expect(t.text).toBe('два');
});

it('хуки работают: эффект меняет состояние, рендерер перерисовывает', async () => {
  function Counter() {
    const [n, setN] = useState(0);
    useEffect(() => { if (n < 3) setN(n + 1); }, [n]);
    return <value n={n} />;
  }
  const r = createRenderer();
  await act(async () => { r.render(<Counter />); });
  expect(show(r)).toEqual([{ type: 'value', n: 3, children: [] }]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Кто что делает',
        text: '`react-reconciler` — это сам React без DOM: Fiber, хуки, планировщик, сравнение детей по ключам, Suspense. От рендерера он хочет одно: набор функций (host config), которые создают и двигают «родные» объекты платформы. У react-dom это DOM-узлы, у R3F — описания `__r3f` и объекты three, у нас — простые объекты.',
      },
      {
        title: 'Фаза рендера',
        text: 'Новое поддерево собирается снизу вверх, ещё не подключённым: `createInstance` для каждого узла, `appendInitialChild` — ребёнок к родителю. Это может быть выброшено (Suspense, прерывание), поэтому здесь нельзя трогать контейнер.',
        code: `createInstance: (type, props) => ({ type, props: strip(props), children: [] }),\nappendInitialChild: (parent, child) => { parent.children.push(child); },`,
      },
      {
        title: 'Перестановка — это appendChild существующего',
        text: 'Ключ `c` переехал в начало — React не создаёт новый узел, а вызывает `appendChild`/`insertBefore` для **уже вставленного**. Если просто сделать `push`, узел окажется в списке дважды. Сначала вынуть, потом вставить — так делает и DOM (`appendChild` переносит узел), и R3F (`if (child.parent === parent) splice`).',
        code: `function append(list, child) {\n  unlink(list, child);\n  list.push(child);\n}`,
      },
      {
        title: 'Контейнер и текст',
        text: 'Узлы верхнего уровня React вставляет методами `…Container…` — у контейнера свой тип. Текст при `shouldSetTextContent: () => false` становится отдельным узлом, его правка — `commitTextUpdate`.',
      },
      {
        title: 'commitUpdate в React 19',
        text: 'Метода `prepareUpdate` больше нет: React зовёт `commitUpdate(узел, тип, старые, новые, fiber)` для каждого узла с новым объектом пропсов. Сравнивать — дело рендерера (R3F делает `diffProps`); нам достаточно заменить пропсы.',
      },
    ],
    mistakes: [
      '`appendChild` через `push` без удаления: после перестановки узел в списке дважды.',
      'Класть `children` в пропсы узла: это React-элементы, а не узлы; дети приходят отдельными вызовами.',
      'Изменять контейнер в `appendInitialChild` или `createInstance`: рендер может быть выброшен, в контейнере останутся «призраки» — та же ошибка, что в задаче про маркер.',
      'Ждать `removeChild` для каждого потомка удалённого узла: React вызывает его только для вершины удаляемого поддерева.',
    ],
  },
  hints: [
    'Для узла и контейнера операции одинаковые — вынесите `append`, `insert`, `unlink` над массивом детей.',
    'Перед вставкой удалите ребёнка из списка, если он там уже есть.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const whenObjectQuiz = quiz({
  id: 'r3f-rec-when-object-quiz',
  level: 'M',
  question: 'В какой момент R3F 9 вызывает `new THREE.Mesh()` для `<mesh>` из JSX при первом показе?',
  options: [
    { text: 'В коммите, когда поддерево подключается к сцене: appendChildToContainer → handleContainerEffects', correct: true, explain: 'Объект создаётся при подключении к сцене, сверху вниз, затем `applyProps` и `add`/`attach`. Если рендер выброшен (Suspense), объектов не будет вовсе.' },
    { text: 'В createInstance, как react-dom создаёт DOM-узел', explain: 'Так делает react-dom (`document.createElement`). R3F 9 возвращает из `createInstance` описание `{ type, props, object: null }`; объект появится только для `<primitive>`, у которого он уже готов.' },
    { text: 'В appendInitialChild, когда ребёнок прикрепляется к родителю', explain: 'Вызывается, но `handleContainerEffects` выходит сразу: у родителя нет `parent` и он не сцена — дерево ещё не подключено.' },
    { text: 'В первом кадре useFrame', explain: 'Цикл кадра к созданию объектов отношения не имеет: к первому кадру объекты уже в сцене.' },
  ],
});

export const commitUpdateQuiz = quiz({
  id: 'r3f-rec-commit-update-quiz',
  level: 'S',
  question: 'Родитель перерисовался, JSX `<mesh position={[0, 1, 0]}>` не изменился по значениям. Что происходит в React 19 + R3F 9?',
  options: [
    { text: 'React зовёт commitUpdate для меша; diffProps R3F видит равный массив и ничего не применяет', correct: true, explain: 'React 19 убрал `prepareUpdate`: узел с новым объектом пропсов получает `commitUpdate`. Решает рендерер: `is.equ` сравнивает массивы поэлементно, изменений нет — `applyProps` не вызывается.' },
    { text: 'React не зовёт ничего: пропсы равны', explain: 'React не сравнивает пропсы host-узлов по значению: новый объект пропсов — уже повод для `commitUpdate`. Не звать его можно только если родитель не перерисовался (memo) и элемент тот же.' },
    { text: 'R3F вызывает position.fromArray([0, 1, 0]) — дёшево, но лишне', explain: 'Нет: пустой `diffProps` — пустой `applyProps`.' },
    { text: 'Меш пересоздаётся, потому что массив новый', explain: 'Пересоздание только при изменении `args` (или `object` у primitive).' },
  ],
});

export const disposeQuiz = quiz({
  id: 'r3f-rec-dispose-quiz',
  level: 'M',
  question: 'Убрали из JSX `<group>` с двумя `<mesh>` внутри (у каждого своя геометрия и материал). Что верно? (несколько ответов)',
  options: [
    { text: 'React вызывает removeChild только для group; меши и их геометрии R3F обходит сам', correct: true, explain: 'Удаление поддерева в React — один вызов для вершины. R3F в `removeChild` рекурсивно проходит `instance.children`.' },
    { text: 'Геометрии и материалы освобождаются (dispose), в браузере — в простое планировщика', correct: true, explain: '`disposeOnIdle`: `unstable_scheduleCallback(unstable_IdlePriority, …)`, чтобы освобождение памяти GPU не сбивало кадр. В тестовой среде (`IS_REACT_ACT_ENVIRONMENT`) — сразу.' },
    { text: 'С dispose={null} на group ничего внутри не освобождается', correct: true, explain: '`shouldDispose` передаётся вниз по рекурсии: `null` у группы отключает освобождение у всех потомков. Нужно, когда геометрии общие или из кэша `useGLTF`.' },
    { text: 'Объекты из <primitive object={…}> тоже освобождаются', explain: 'Никогда: состояние такого объекта может жить вне React, R3F его только отключает.' },
  ],
});

export const priorityQuiz = quiz({
  id: 'r3f-rec-priority-quiz',
  level: 'S',
  question: '`setState` в `onPointerDown` меша и `setState` в `onPointerMove`. С каким приоритетом React обработает обновления?',
  options: [
    { text: 'pointerdown — дискретный (как click в DOM), pointermove — непрерывный', correct: true, explain: '`resolveUpdatePriority` R3F смотрит `window.event.type` и вызывает `getEventPriority` — копию функции из react-dom: `pointerdown` → DiscreteEventPriority, `pointermove` → ContinuousEventPriority. Поэтому нажатие обрабатывается так же быстро, как клик по кнопке DOM.' },
    { text: 'Оба — обычный приоритет: холст не DOM, React не знает о событии', explain: 'R3F специально передаёт React тип текущего DOM-события, чтобы приоритеты совпадали с react-dom.' },
    { text: 'Оба — синхронно, потому что R3F вызывает flushSync', explain: '`flushSync` R3F экспортирует для ручного вызова, сам в обработчиках не использует.' },
  ],
});

export const bridgeQuiz = quiz({
  id: 'r3f-rec-bridge-quiz',
  level: 'S',
  question: 'Почему контекст (тема, i18n, роутер) из приложения виден внутри `<Canvas>`, хотя R3F рендерит в отдельный корень своим reconciler?',
  options: [
    { text: '<Canvas> «перекидывает» контексты: its-fine читает их из Fiber родителя и оборачивает сцену в те же провайдеры', correct: true, explain: '`useBridge` в Canvas: `useContextBridge()` из its-fine находит все контексты над Canvas в дереве react-dom и переносит их значения в корень R3F, вместе со StrictMode и Activity. С голым `createRoot` из R3F моста нет.' },
    { text: 'Корень один на оба рендерера, контекст общий сам собой', explain: 'Корни разные: `createRoot(canvas)` создаёт свой контейнер в своём reconciler. Без моста `useContext` внутри вернул бы значение по умолчанию — так и будет с голым `createRoot` из R3F.' },
    { text: 'R3F копирует контекст в zustand-стор', explain: 'В сторе R3F — его собственное состояние (камера, размер, события), не контексты приложения.' },
  ],
});
