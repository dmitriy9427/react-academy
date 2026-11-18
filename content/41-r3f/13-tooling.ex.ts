import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const levaLive = playground({
  id: 'r3f-tooling-leva',
  env: 'react',
  title: 'Настоящий Leva: обычные поля перерисовывают, поля с onChange — нет',
  code: `
import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useControls, Leva } from 'leva';

let renders = 0;

function Cube() {
  renders++; // сколько раз React вызвал компонент
  const ref = useRef();
  const speed = useRef(1);

  // Обычные поля: значение возвращает хук. Сменили цвет — Cube перерисован (счётчик +1).
  const { color, wireframe } = useControls('Куб', { color: '#ff8800', wireframe: false });

  // Поля с onChange «транзитные»: хук их НЕ возвращает и Cube НЕ перерисовывает.
  // onChange вызывается и при монтировании (третий аргумент: { initial: true }).
  useControls('Движение', {
    speed: { value: 1, min: 0, max: 4, step: 0.1, onChange: (v) => { speed.current = v; } },
    size: { value: 1, min: 0.3, max: 2, onChange: (v) => ref.current?.scale.setScalar(v) },
  });

  useFrame((_, delta) => {
    ref.current.rotation.y += speed.current * delta;
    const el = document.getElementById('leva-renders');
    if (el) el.textContent = String(renders);
  });

  return (
    <mesh ref={ref}>
      <boxGeometry />
      <meshStandardMaterial color={color} wireframe={wireframe} />
    </mesh>
  );
}

export default function App() {
  return (
    <div style={{ position: 'relative', height: 360, background: '#0f1115' }}>
      {/* Панель Leva рисуется в правом верхнем углу страницы; collapsed — свернуть, hidden — спрятать */}
      <Leva collapsed={false} />
      <Canvas camera={{ position: [2.5, 2, 3] }}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[3, 4, 2]} intensity={2} />
        <Cube />
        <OrbitControls />
      </Canvas>
      <div style={{ position: 'absolute', left: 8, bottom: 8, color: '#ddd', font: '12px sans-serif' }}>
        рендеров Cube: <b id="leva-renders">1</b> — тяните speed и size (не растёт), затем color (растёт)
      </div>
    </div>
  );
}
`,
});

export const toolsScene = playground({
  id: 'r3f-tooling-scene',
  env: 'react',
  title: 'Инструменты отладки: Stats, хелперы, осевые, панель без перерисовок',
  code: `
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Stats, useHelper } from '@react-three/drei';

// Мини-панель вместо Leva (в песочнице Leva нет): значения лежат ВНЕ React, у каждого ключа свои подписчики.
const panel = {
  values: { speed: 1, size: 1 },
  listeners: new Set(),
  set(key, v) {
    panel.values[key] = v;
    panel.listeners.forEach((fn) => fn(key, v));
  },
};
globalThis.__cubeRenders = 0;

function Cube() {
  globalThis.__cubeRenders++; // сколько раз React вызвал этот компонент
  const ref = useRef();
  useHelper(ref, THREE.BoxHelper, 'yellow'); // жёлтая рамка вокруг объекта; update() каждый кадр делает drei

  // Скорость читаем В КАДРЕ — без подписки React. Размер пишем по событию — тоже мимо React.
  useFrame((_, delta) => {
    ref.current.rotation.y += panel.values.speed * delta;
    const el = document.getElementById('renders');
    if (el) el.textContent = String(globalThis.__cubeRenders);
  });
  useEffect(() => {
    const onChange = (key, v) => {
      if (key === 'size') ref.current.scale.setScalar(v);
    };
    panel.listeners.add(onChange);
    return () => panel.listeners.delete(onChange);
  }, []);

  return (
    <mesh ref={ref} position={[0, 0.5, 0]}>
      <boxGeometry />
      <meshStandardMaterial color="orange" />
    </mesh>
  );
}

function Lamp() {
  const ref = useRef();
  useHelper(ref, THREE.PointLightHelper, 0.25, 'hotpink'); // видно, где стоит свет и какого он размера
  return <pointLight ref={ref} position={[2, 2.5, 1]} intensity={30} />;
}

export default function App() {
  return (
    <div style={{ position: 'relative', height: 360, background: '#0f1115' }}>
      <Canvas camera={{ position: [3.5, 3, 4.5] }}>
        <ambientLight intensity={0.4} />
        <Lamp />
        <Cube />
        <axesHelper args={[2]} />
        <gridHelper args={[10, 10]} />
        <OrbitControls />
        <Stats showPanel={0} />
      </Canvas>
      <div style={{ position: 'absolute', left: 8, bottom: 8, color: '#ddd', font: '12px sans-serif', display: 'grid', gap: 4 }}>
        <label>
          speed <input type="range" min="0" max="4" step="0.1" defaultValue="1" onChange={(e) => panel.set('speed', +e.target.value)} />
        </label>
        <label>
          size <input type="range" min="0.3" max="2" step="0.1" defaultValue="1" onChange={(e) => panel.set('size', +e.target.value)} />
        </label>
        <div>рендеров Cube: <b id="renders">1</b> (тяните ползунки: число не растёт)</div>
      </div>
    </div>
  );
}
`,
});

export const inspectPanel = playground({
  id: 'r3f-tooling-inspect',
  env: 'react',
  title: '__r3f: что R3F знает о каждом объекте сцены',
  code: `
import { useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';

// Каждый объект three, который создал R3F, несёт поле __r3f. Читаем из него то, что обычно видно в DevTools:
// тип элемента JSX, родителя, пропсы и обработчики событий.
function Inspector({ onReport }) {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const id = setInterval(() => {
      const lines = [];
      scene.traverse((o) => {
        const inst = o.__r3f;
        if (!inst) return; // сама сцена и «чужие» объекты без __r3f
        const handlers = Object.keys(inst.handlers);
        lines.push(
          (o.name || '(без имени)').padEnd(10) + ' <' + inst.type + '>  parent=' + (inst.parent ? inst.parent.type : '—') +
            '  детей в JSX: ' + inst.children.length + (handlers.length ? '  ловит: ' + handlers.join(', ') : '')
        );
      });
      onReport(lines.join('\\n'));
    }, 400);
    return () => clearInterval(id);
  }, [scene, onReport]);
  return null;
}

function Button({ name, x, color }) {
  const [hot, setHot] = useState(false);
  return (
    <mesh name={name} position={[x, 0, 0]} onPointerOver={() => setHot(true)} onPointerOut={() => setHot(false)} onClick={() => console.log('клик', name)}>
      <boxGeometry args={[0.9, 0.9, 0.9]} />
      <meshBasicMaterial color={hot ? 'white' : color} />
    </mesh>
  );
}

export default function App() {
  const [report, setReport] = useState('');
  return (
    <div>
      <div style={{ height: 220 }}>
        <Canvas camera={{ position: [0, 0, 5] }}>
          <group name="menu">
            <Button name="play" x={-1.2} color="tomato" />
            <Button name="quit" x={0} color="steelblue" />
            <mesh name="decor" position={[1.2, 0, 0]}>
              <sphereGeometry args={[0.45]} />
              <meshBasicMaterial color="gray" />
            </mesh>
          </group>
          <Inspector onReport={setReport} />
        </Canvas>
      </div>
      <pre style={{ margin: 0, padding: 8, background: '#111', color: '#9fdc9f', font: '12px monospace', whiteSpace: 'pre-wrap' }}>{report}</pre>
    </div>
  );
}
`,
});

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const controlsModel = exercise({
  id: 'r3f-tooling-controls-model',
  title: 'Модель useControls: схема → значения, зажим, onChange без перерисовок',
  level: 'M',
  starter: `
// Модель того, что делает Leva: createControls(schema) → { values(), set(patch), subscribe(fn) }.
//
// Схема — объект «имя → описание»:
//   число / строка / boolean  — просто начальное значение:      speed: 1, color: '#ff0000', visible: true
//   { value, min?, max?, onChange?, transient? } — значение с настройками
//   folder({ ... })           — вложенная схема (папка)
//
// Правила:
//  1. Папки только группируют в панели: values() плоский, имена папок в нём не участвуют.
//     Одно имя дважды (в разных папках тоже) → throw new Error('Повтор имени «имя»').
//  2. Число с min/max при создании и в set() зажимается в [min, max]. Остальные типы не трогаем.
//  3. values() — НОВЫЙ объект «имя → текущее значение».
//     Но у поля с функцией onChange (и без transient: false) значения в values() НЕТ: такое поле «транзитное»,
//     компонент не должен его читать при рендере — он получает его через onChange.
//  4. set(patch): неизвестные имена игнорируются; новое значение зажимается; если оно РАВНО старому — ничего не происходит.
//     Для каждого изменившегося поля вызывается его onChange(новое значение).
//  5. Подписчики (subscribe) вызываются ОДИН раз после всего set — и только если изменилось хотя бы одно поле,
//     которое видно в values() (не транзитное). Подписчик получает новый values(). subscribe возвращает функцию отписки.

function folder(schema) {
  return { __folder: true, schema }; // дана: не меняй
}

function createControls(schema) {
  return {
    values() {
      return {};
    },
    set(patch) {},
    subscribe(fn) {
      return () => {};
    },
  };
}
`,
  solution: `
function folder(schema) {
  return { __folder: true, schema };
}

function clampBy(value, spec) {
  if (typeof value !== 'number') return value;
  let v = value;
  if (typeof spec.min === 'number') v = Math.max(spec.min, v);
  if (typeof spec.max === 'number') v = Math.min(spec.max, v);
  return v;
}

function createControls(schema) {
  const items = {};
  const walk = (s) => {
    for (const key of Object.keys(s)) {
      const v = s[key];
      if (v && v.__folder) {
        walk(v.schema);
        continue;
      }
      if (key in items) throw new Error('Повтор имени «' + key + '»');
      const spec = v !== null && typeof v === 'object' && 'value' in v ? v : { value: v };
      items[key] = {
        value: clampBy(spec.value, spec),
        min: spec.min,
        max: spec.max,
        onChange: spec.onChange,
        transient: typeof spec.onChange === 'function' && spec.transient !== false,
      };
    }
  };
  walk(schema);

  const listeners = new Set();
  const values = () => {
    const out = {};
    for (const key of Object.keys(items)) if (!items[key].transient) out[key] = items[key].value;
    return out;
  };

  return {
    values,
    set(patch) {
      let visible = false;
      for (const key of Object.keys(patch)) {
        const item = items[key];
        if (!item) continue;
        const next = clampBy(patch[key], item);
        if (next === item.value) continue;
        item.value = next;
        if (typeof item.onChange === 'function') item.onChange(next);
        if (!item.transient) visible = true;
      }
      if (visible) {
        const snapshot = values();
        listeners.forEach((fn) => fn(snapshot));
      }
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
`,
  tests: `
it('папки только группируют: values() плоский', () => {
  const c = createControls({
    speed: 1,
    light: folder({ color: '#ff0000', visible: true }),
    other: folder({ nested: folder({ name: 'cube' }) }),
  });
  expect(c.values()).toEqual({ speed: 1, color: '#ff0000', visible: true, name: 'cube' });
});

it('одно имя дважды — ошибка, даже из разных папок', () => {
  expect(() => createControls({ a: folder({ x: 1 }), b: folder({ x: 2 }) })).toThrow('Повтор имени «x»');
});

it('число зажимается в [min, max] — и в схеме, и в set()', () => {
  const c = createControls({ size: { value: 50, min: 0, max: 10 } });
  expect(c.values().size).toBe(10);
  c.set({ size: -5 });
  expect(c.values().size).toBe(0);
  c.set({ size: 3.5 });
  expect(c.values().size).toBe(3.5);
});

it('неизвестные имена игнорируются', () => {
  const c = createControls({ a: 1 });
  const seen = [];
  c.subscribe((v) => seen.push(v));
  c.set({ zzz: 5 });
  expect(c.values()).toEqual({ a: 1 });
  expect(seen).toHaveLength(0);
});

it('values() каждый раз новый объект', () => {
  const c = createControls({ a: 1 });
  expect(c.values()).not.toBe(c.values());
});

it('подписчик вызывается один раз за set, с новым values()', () => {
  const c = createControls({ a: 1, b: 2 });
  const seen = [];
  c.subscribe((v) => seen.push(v));
  c.set({ a: 10, b: 20 });
  expect(seen).toEqual([{ a: 10, b: 20 }]);
});

it('то же значение — ни подписчиков, ни onChange', () => {
  const calls = [];
  const c = createControls({ a: { value: 1, onChange: (v) => calls.push(v), transient: false } });
  const seen = [];
  c.subscribe((v) => seen.push(v));
  c.set({ a: 1 });
  expect(seen).toHaveLength(0);
  expect(calls).toHaveLength(0);
});

it('транзитное поле (onChange): нет в values(), подписчиков не будит, onChange получает значение', () => {
  const calls = [];
  const c = createControls({ speed: { value: 1, onChange: (v) => calls.push(v) }, color: '#fff' });
  const seen = [];
  c.subscribe((v) => seen.push(v));
  expect('speed' in c.values()).toBe(false);
  expect(c.values()).toEqual({ color: '#fff' });
  c.set({ speed: 3 });
  c.set({ speed: 4 });
  expect(calls).toEqual([3, 4]);
  expect(seen).toHaveLength(0);
});

it('transient: false — onChange зовётся, но значение видно и подписчики будятся', () => {
  const calls = [];
  const c = createControls({ speed: { value: 1, onChange: (v) => calls.push(v), transient: false } });
  const seen = [];
  c.subscribe((v) => seen.push(v));
  expect(c.values()).toEqual({ speed: 1 });
  c.set({ speed: 2 });
  expect(calls).toEqual([2]);
  expect(seen).toEqual([{ speed: 2 }]);
});

it('смесь: транзитное + обычное поле в одном set — один вызов подписчика', () => {
  const c = createControls({ speed: { value: 1, onChange() {} }, color: '#fff' });
  const seen = [];
  c.subscribe((v) => seen.push(v));
  c.set({ speed: 2, color: '#000' });
  expect(seen).toEqual([{ color: '#000' }]);
});

it('отписка работает', () => {
  const c = createControls({ a: 1 });
  const seen = [];
  const off = c.subscribe((v) => seen.push(v));
  c.set({ a: 2 });
  off();
  c.set({ a: 3 });
  expect(seen).toHaveLength(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем эта модель', text: 'Leva — это **хранилище вне React** и панель, которая в нём пишет. `useControls` подписывает компонент на хранилище: ползунок сдвинулся → компонент перерисовался. Если у поля есть `onChange`, подписки нет: значение приходит в колбэк, React не трогают. Это ровно то, что тест просит от вашей модели.' },
      { title: 'Разбери схему один раз', text: 'Обойдите схему рекурсивно: у папки (`__folder`) — зайти внутрь, у остального — собрать «карточку» поля. Объект с ключом `value` — описание, всё остальное — просто начальное значение. Повтор имени бросает ошибку.', code: "const spec = v !== null && typeof v === 'object' && 'value' in v ? v : { value: v };" },
      { title: 'Зажим и «транзитность»', text: 'Зажим — `Math.min(max, Math.max(min, v))`, но только для чисел. Поле транзитное, когда есть функция `onChange` и не указано `transient: false`.' },
      { title: 'set: сначала изменения, потом один вызов подписчиков', text: 'В цикле по `patch` для каждого известного имени: зажать, сравнить со старым, записать, вызвать `onChange`, запомнить, было ли изменение «видимым». После цикла — один раз разослать подписчикам свежий `values()`.', code: 'if (visible) { const snapshot = values(); listeners.forEach((fn) => fn(snapshot)); }' },
    ],
    mistakes: [
      'Звать подписчиков внутри цикла по `patch`: два поля — два «перерисовывания» вместо одного.',
      'Класть транзитные поля в `values()` с `undefined`: тест проверяет, что ключа нет совсем (`in`).',
      'Вызывать `onChange`, когда значение не изменилось: в Leva это лишняя работа на каждый кадр перетаскивания.',
      'Хранить значения внутри схемы и мутировать её: схема принадлежит вызывающему коду.',
    ],
  },
  hints: [
    'Сначала сделайте плоскую таблицу `items` с карточками полей, а потом уже `values` и `set`.',
    'Зажим пишите отдельной функцией: он нужен и при создании, и в `set`.',
    'Флаг «изменилось что-то видимое» заведите в `set` до цикла и проверьте после него.',
  ],
});

export const levaFrame = exercise({
  id: 'r3f-tooling-controls-in-frame',
  title: '🐞 Ползунок перерисовывает куб на каждое движение',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';

// ── Мини-панель «как Leva»: хранилище вне React. Не меняй этот блок. ──
const controls = (globalThis.__controls = (() => {
  let values = { speed: 1, color: '#ff0000' };
  const listeners = new Set();
  return {
    get: (key) => values[key], // прочитать сейчас, без подписки
    snapshot: () => values,
    set(patch) {
      values = { ...values, ...patch };
      listeners.forEach((fn) => fn(patch));
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
})());
// Хук «как обычный useControls»: компонент перерисовывается на ЛЮБОЕ изменение любого поля.
function useControlValues() {
  return useSyncExternalStore(controls.subscribe, controls.snapshot);
}

globalThis.__renders = 0; // не удаляй: тесты считают перерисовки Cube

// Куб крутится со скоростью speed (рад/с) и красится в color.
// Баг: пока человек тянет ползунок (60 событий в секунду), React вызывает Cube заново на каждое событие.
// Нужно: скорость читается в useFrame из controls.get, цвет меняется по подписке прямо в материале;
// Cube не перерисовывается из-за панели ни разу.
function Cube() {
  globalThis.__renders++;
  const { speed, color } = useControlValues();
  const ref = useRef();

  useFrame((_, delta) => {
    ref.current.rotation.y += speed * delta;
  });

  return (
    <mesh name="cube" ref={ref}>
      <boxGeometry />
      <meshBasicMaterial color={color} />
    </mesh>
  );
}

export default function Scene() {
  return <Cube />;
}
`,
  solution: `
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';

const controls = (globalThis.__controls = (() => {
  let values = { speed: 1, color: '#ff0000' };
  const listeners = new Set();
  return {
    get: (key) => values[key],
    snapshot: () => values,
    set(patch) {
      values = { ...values, ...patch };
      listeners.forEach((fn) => fn(patch));
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
})());
function useControlValues() {
  return useSyncExternalStore(controls.subscribe, controls.snapshot);
}

globalThis.__renders = 0;

function Cube() {
  globalThis.__renders++;
  const ref = useRef();

  useFrame((_, delta) => {
    ref.current.rotation.y += controls.get('speed') * delta;
  });

  useEffect(
    () =>
      controls.subscribe((patch) => {
        if (patch.color) ref.current.material.color.set(patch.color);
      }),
    []
  );

  return (
    <mesh name="cube" ref={ref}>
      <boxGeometry />
      <meshBasicMaterial color={controls.get('color')} />
    </mesh>
  );
}

export default function Scene() {
  return <Cube />;
}
`,
  tests: `
const RESET = { speed: 1, color: '#ff0000' };

it('куб крутится со скоростью speed: 2 рад/с за 0.5 с — один радиан', async () => {
  const c = globalThis.__controls;
  await act(async () => { c.set(RESET); });
  const r = await renderR3F(<Scene />);
  await act(async () => { c.set({ speed: 2 }); });
  await r.advance(0.1, 5);
  expect(r.get('cube').rotation.y).toBeCloseTo(1, 3);
});

it('смена скорости на лету действует со следующего кадра', async () => {
  const c = globalThis.__controls;
  await act(async () => { c.set(RESET); });
  const r = await renderR3F(<Scene />);
  await r.advance(0.1, 5); // speed 1 → 0.5 рад
  await act(async () => { c.set({ speed: 3 }); });
  await r.advance(0.1, 5); // speed 3 → +1.5 рад
  expect(r.get('cube').rotation.y).toBeCloseTo(2, 3);
});

it('цвет меняется в материале', async () => {
  const c = globalThis.__controls;
  await act(async () => { c.set(RESET); });
  const r = await renderR3F(<Scene />);
  expect(r.get('cube').material.color.getHexString()).toBe('ff0000');
  await act(async () => { c.set({ color: '#00ff00' }); });
  await r.advance(1 / 60);
  expect(r.get('cube').material.color.getHexString()).toBe('00ff00');
});

it('Cube не перерисовывается от панели', async () => {
  const c = globalThis.__controls;
  await act(async () => { c.set(RESET); });
  const r = await renderR3F(<Scene />);
  await r.advance(1 / 60);
  const before = globalThis.__renders;
  for (let i = 0; i < 20; i++) {
    await act(async () => { c.set({ speed: 1 + i * 0.1, color: i % 2 ? '#0000ff' : '#ffff00' }); });
    await r.advance(1 / 60);
  }
  expect(globalThis.__renders - before).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что происходит сейчас', text: '`useControlValues()` — это подписка на **всё** хранилище. Двигаете ползунок — хранилище говорит «изменилось», React вызывает `Cube` заново, строит JSX, сравнивает с прошлым — и только потом обновляется `color` материала. Скорость в `useFrame` берётся из этого же рендера. На сцене из 1000 объектов каждое движение ползунка превратилось бы в 1000 вызовов компонентов.' },
      { title: 'Скорость: читать в момент кадра', text: 'Кадру не нужна подписка, ему нужно **текущее число**. `controls.get(\'speed\')` читает его напрямую — как `getState()` в zustand или `scroll.offset` в 41/10.', code: "useFrame((_, delta) => {\n  ref.current.rotation.y += controls.get('speed') * delta;\n});" },
      { title: 'Цвет: подписка вместо рендера', text: 'Цвет меняется редко, поэтому кадр его не читает. Подпишитесь на хранилище в `useEffect` и, когда пришёл новый `color`, запишите его прямо в материал. Отписка — возвращаемое значение эффекта. Начальный цвет всё равно нужен в JSX (`controls.get`, один раз при создании).', code: "useEffect(() => controls.subscribe((patch) => {\n  if (patch.color) ref.current.material.color.set(patch.color);\n}), []);" },
      { title: 'Убрать подписку компонента', text: 'Хук `useControlValues` из `Cube` больше не вызывается: именно он будил React. Тест считает, что за 20 движений панели перерисовок ровно ноль.' },
    ],
    mistakes: [
      'Оставить `useControlValues()` «только для цвета»: подписка одна, рендер на любое поле — скорость тоже будит компонент.',
      'Хранить скорость в `useRef` и обновлять её из `useEffect` без подписки: ref не узнает о новой скорости.',
      'Передавать `color={controls.get(\'color\')}` и считать, что это обновляется само: JSX читается при рендере, а рендера больше нет.',
      'Забыть вернуть отписку из `useEffect`: при перемонтировании подписчики копятся и пишут в удалённые материалы.',
    ],
  },
  hints: [
    'Нужно убрать вызов `useControlValues()` из Cube совсем.',
    'Скорость: `controls.get(\'speed\')` прямо в `useFrame`.',
    'Цвет: `useEffect` + `controls.subscribe(...)` + `ref.current.material.color.set(...)`; не забудьте начальный цвет в JSX.',
  ],
});

export const inspectHandlers = exercise({
  id: 'r3f-tooling-inspect-r3f',
  title: 'Кто в сцене ловит события: читаем __r3f',
  level: 'J',
  env: 'react',
  starter: `
// handlersOf(scene) → массив { name, path, handlers } — по одному элементу на каждый объект сцены,
// у которого есть хотя бы один обработчик события (onClick, onPointerOver, …).
//   name     — object.name;
//   path     — типы JSX-элементов от корня сцены до объекта через «/»: 'group/mesh';
//   handlers — имена пропсов-обработчиков по алфавиту: ['onClick', 'onPointerOver'].
// Порядок — как у scene.traverse (сначала родитель, потом дети).
// Подсказка: у объекта, который создал R3F, есть поле __r3f: { type, parent, children, handlers, … }.
// parent у него — такое же описание (не сам объект three); у верхних объектов оно ведёт на описание сцены.
function handlersOf(scene) {
  return [];
}

export default function Scene({ hover = true }) {
  return (
    <group name="menu" onClick={() => {}}>
      <mesh name="play" position={[-1, 0, 0]} onClick={() => {}} onPointerOver={hover ? () => {} : undefined}>
        <boxGeometry />
        <meshBasicMaterial />
      </mesh>
      <mesh name="quit" position={[1, 0, 0]} onPointerOver={() => {}}>
        <boxGeometry />
        <meshBasicMaterial />
      </mesh>
      <mesh name="decor" position={[0, 1, 0]}>
        <sphereGeometry />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}
`,
  solution: `
function handlersOf(scene) {
  const out = [];
  scene.traverse((o) => {
    const inst = o.__r3f;
    if (!inst) return;
    const handlers = Object.keys(inst.handlers).sort();
    if (handlers.length === 0) return;
    const types = [];
    for (let n = inst; n && n.object !== scene; n = n.parent) types.unshift(n.type);
    out.push({ name: o.name, path: types.join('/'), handlers });
  });
  return out;
}

export default function Scene({ hover = true }) {
  return (
    <group name="menu" onClick={() => {}}>
      <mesh name="play" position={[-1, 0, 0]} onClick={() => {}} onPointerOver={hover ? () => {} : undefined}>
        <boxGeometry />
        <meshBasicMaterial />
      </mesh>
      <mesh name="quit" position={[1, 0, 0]} onPointerOver={() => {}}>
        <boxGeometry />
        <meshBasicMaterial />
      </mesh>
      <mesh name="decor" position={[0, 1, 0]}>
        <sphereGeometry />
        <meshBasicMaterial />
      </mesh>
    </group>
  );
}
`,
  tests: `
it('находит все объекты с обработчиками, в порядке traverse', async () => {
  const r = await renderR3F(<Scene />);
  expect(handlersOf(r.scene)).toEqual([
    { name: 'menu', path: 'group', handlers: ['onClick'] },
    { name: 'play', path: 'group/mesh', handlers: ['onClick', 'onPointerOver'] },
    { name: 'quit', path: 'group/mesh', handlers: ['onPointerOver'] },
  ]);
});

it('объект без обработчиков в отчёт не попадает', async () => {
  const r = await renderR3F(<Scene />);
  expect(handlersOf(r.scene).map((x) => x.name)).not.toContain('decor');
});

it('убрали пропс — обработчик пропал из отчёта', async () => {
  const r = await renderR3F(<Scene />);
  await r.rerender(<Scene hover={false} />);
  const play = handlersOf(r.scene).find((x) => x.name === 'play');
  expect(play.handlers).toEqual(['onClick']);
});

it('пустая сцена — пустой отчёт', async () => {
  const r = await renderR3F(<group />);
  expect(handlersOf(r.scene)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое __r3f', text: 'Когда R3F создаёт объект three (`new Mesh()` по элементу `<mesh>`), он вешает на него поле `__r3f` — описание «откуда этот объект взялся в JSX»: `type` (имя элемента), `parent` и `children` (тоже описания), `props`, `handlers` (только пропсы-обработчики) и другие. Именно по этим описаниям R3F ищет, на какие объекты бросать луч. React DevTools и ваша консоль читают то же самое.' },
      { title: 'Обойти сцену', text: '`scene.traverse(fn)` вызывает `fn` для сцены и всех потомков, родитель раньше детей. У самой сцены и у объектов, созданных не R3F, `__r3f` может не быть — пропускаем.', code: 'scene.traverse((o) => {\n  const inst = o.__r3f;\n  if (!inst) return;\n  …\n});' },
      { title: 'Обработчики', text: '`Object.keys(inst.handlers)` — имена пропсов (`onClick`…). Сортируем, пустые пропускаем.' },
      { title: 'Путь', text: '`inst.parent` — описание родителя, у него свой `type` и `parent`. Идём вверх, пока не дошли до описания самой сцены (`n.object === scene`), и добавляем типы **в начало** массива.', code: 'for (let n = inst; n && n.object !== scene; n = n.parent) types.unshift(n.type);' },
    ],
    mistakes: [
      'Искать обработчики в `o.userData` или в `o.onClick`: R3F не пишет их в объект three, только в `__r3f.handlers`.',
      'Идти вверх по `o.parent` (родитель three) и брать `o.type`: у three `type` — это класс (`Mesh`, `Group`), а не имя элемента JSX.',
      'Разворачивать путь в конец через `push`: получится `mesh/group` вместо `group/mesh`.',
    ],
  },
  hints: [
    '`o.__r3f` может быть `undefined` — проверьте.',
    '`Object.keys(o.__r3f.handlers)` — список обработчиков.',
    'Путь собирайте циклом по `parent` и кладите каждый `type` в начало массива.',
  ],
});

export const helperLite = exercise({
  id: 'r3f-tooling-use-helper',
  title: 'Свой useHelper: рамка вокруг объекта, которая не мешает',
  level: 'M',
  env: 'react',
  starter: `
import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

// useHelperLite(ref, Helper, ...args) — как useHelper из drei:
//  • когда ref.current появился, создаёт new Helper(ref.current, ...args) и добавляет его В СЦЕНУ (useThree(s => s.scene));
//  • при размонтировании убирает из сцены и вызывает helper.dispose(), если он есть;
//  • каждый кадр зовёт helper.update(), если он есть (рамка BoxHelper должна следовать за объектом);
//  • помощник не должен ловить лучи: у него и всех его потомков raycast = () => null;
//  • возвращает ref, в .current которого лежит помощник (пока он жив).
function useHelperLite(ref, Helper, ...args) {
  return useRef(null);
}

function Boxed() {
  const box = useRef();
  useHelperLite(box, THREE.BoxHelper, 'red');
  return (
    <mesh name="box" ref={box}>
      <boxGeometry />
      <meshBasicMaterial />
    </mesh>
  );
}

export default function Scene({ show = true }) {
  return show ? <Boxed /> : null;
}
`,
  solution: `
import { useLayoutEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

function useHelperLite(ref, Helper, ...args) {
  const helper = useRef(null);
  const scene = useThree((s) => s.scene);

  useLayoutEffect(() => {
    if (!ref.current) return;
    const h = new Helper(ref.current, ...args);
    h.traverse((child) => {
      child.raycast = () => null;
    });
    helper.current = h;
    scene.add(h);
    return () => {
      helper.current = null;
      scene.remove(h);
      if (h.dispose) h.dispose();
    };
  }, [scene, Helper, ref, ...args]);

  useFrame(() => {
    if (helper.current && helper.current.update) helper.current.update();
  });

  return helper;
}

function Boxed() {
  const box = useRef();
  useHelperLite(box, THREE.BoxHelper, 'red');
  return (
    <mesh name="box" ref={box}>
      <boxGeometry />
      <meshBasicMaterial />
    </mesh>
  );
}

export default function Scene({ show = true }) {
  return show ? <Boxed /> : null;
}
`,
  tests: `
const findHelper = (r) => r.scene.children.find((c) => c.type === 'BoxHelper');

it('помощник добавлен в сцену рядом с мешем', async () => {
  const r = await renderR3F(<Scene />);
  expect(r.scene.children.map((c) => c.type).sort()).toEqual(['BoxHelper', 'Mesh']);
});

it('помощник создан для нужного объекта и с аргументами', async () => {
  const r = await renderR3F(<Scene />);
  const h = findHelper(r);
  expect(h.object).toBe(r.get('box'));
  expect(h.material.color.getHexString()).toBe('ff0000');
});

it('update() вызывается каждый кадр', async () => {
  const r = await renderR3F(<Scene />);
  const h = findHelper(r);
  let n = 0;
  const orig = h.update.bind(h);
  h.update = () => { n++; orig(); };
  await r.advance(1 / 60, 3);
  expect(n).toBe(3);
});

it('рамка следует за объектом', async () => {
  const r = await renderR3F(<Scene />);
  r.get('box').position.x = 4;
  await r.advance(1 / 60);
  const h = findHelper(r);
  h.geometry.computeBoundingBox();
  expect(h.geometry.boundingBox.min.x).toBeCloseTo(3.5, 3);
  expect(h.geometry.boundingBox.max.x).toBeCloseTo(4.5, 3);
});

it('помощник не ловит лучи', async () => {
  const r = await renderR3F(<Scene />);
  const h = findHelper(r);
  const ray = new THREE.Raycaster(new THREE.Vector3(0.5, 0.5, 10), new THREE.Vector3(0, 0, -1));
  expect(ray.intersectObject(h, true)).toHaveLength(0);
});

it('при размонтировании: убран из сцены и dispose вызван', async () => {
  const r = await renderR3F(<Scene />);
  const h = findHelper(r);
  let disposed = 0;
  const orig = h.dispose.bind(h);
  h.dispose = () => { disposed++; orig(); };
  await r.rerender(<Scene show={false} />);
  expect(r.scene.children).toHaveLength(0);
  expect(disposed).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает drei', text: 'Помощник — обычный `Object3D` (линии, стрелки), его надо **добавить в сцену**, иначе его не нарисуют. Создать его можно только когда объект уже существует — поэтому `ref.current` и эффект. `useLayoutEffect`, а не `useEffect`: помощник появляется в том же кадре, что и объект, без мигания.' },
      { title: 'Создать и подключить', text: 'В эффекте: если `ref.current` пуст — выйти. Иначе `new Helper(ref.current, ...args)`, положить в `helper.current` (его нужно видеть из `useFrame`) и `scene.add`.', code: 'const h = new Helper(ref.current, ...args);\nhelper.current = h;\nscene.add(h);' },
      { title: 'Не мешать событиям', text: 'Линии помощника ловят лучи шире, чем кажется (у линий в Raycaster порог 1 единица). Чтобы они не перехватывали клики у настоящих объектов, у каждого потомка помощника подменяем `raycast` на функцию, ничего не находящую.', code: 'h.traverse((child) => { child.raycast = () => null; });' },
      { title: 'Уборка', text: 'Возвращаемая из эффекта функция: обнулить `helper.current`, `scene.remove(h)`, `h.dispose?.()` — у `BoxHelper` есть `dispose` (освобождает геометрию и материал).' },
      { title: 'Кадр', text: '`BoxHelper` пересчитывает рамку только в `update()`. Значит каждый кадр: если помощник есть и у него есть `update` — вызвать.' },
    ],
    mistakes: [
      'Создать помощника в теле хука при каждом рендере: сцена копит рамки, а `dispose` не вызывается.',
      'Не вернуть функцию уборки из эффекта: после скрытия объекта рамка остаётся висеть в пустоте.',
      'Забыть `raycast = () => null`: рамка начинает перехватывать клики и наведение.',
      'Положить помощника в `useRef` и не вызывать `update`: рамка остаётся на месте, когда объект сдвинулся.',
    ],
  },
  hints: [
    'Нужны `useThree` для сцены, `useLayoutEffect` для создания/уборки и `useFrame` для `update`.',
    'Помощник — в `useRef`, чтобы `useFrame` видел актуальный.',
    '`h.traverse(...)` обходит и сам помощник, и его потомков.',
  ],
});

export const miniStats = exercise({
  id: 'r3f-tooling-mini-stats',
  title: '🔧 Свой Stats: кадр в миллисекундах и FPS раз в секунду',
  level: 'S',
  starter: `
// createStats(now) — как stats.js (его использует drei Stats). now() возвращает время в мс (в браузере — performance.now).
//
//  begin()  — запоминает время начала замера. При создании считается, что begin был вызван в момент создания.
//  end()    — конец замера: ms = now() − время begin. Обновляет msMin и msMax (минимум и максимум за всё время).
//             Считает кадры. FPS обновляется только когда с прошлого пересчёта прошло БОЛЬШЕ 1000 мс (строго больше):
//             fps = кадры · 1000 / (прошло мс), после чего счётчик кадров обнуляется, а «прошлый пересчёт» = сейчас.
//             Первый «прошлый пересчёт» — момент создания.
//             end() возвращает текущее время.
//  update() — begin = end(): конец этого замера и начало следующего (удобно звать раз в кадр).
//  read()   — { ms, msMin, msMax, fps }. До первого кадра: ms 0, msMin Infinity, msMax 0, fps 0.
function createStats(now) {
  return {
    begin() {},
    end() {
      return now();
    },
    update() {},
    read() {
      return { ms: 0, msMin: Infinity, msMax: 0, fps: 0 };
    },
  };
}
`,
  solution: `
function createStats(now) {
  let beginTime = now();
  let prevTime = beginTime;
  let frames = 0;
  let ms = 0;
  let msMin = Infinity;
  let msMax = 0;
  let fps = 0;

  const stats = {
    begin() {
      beginTime = now();
    },
    end() {
      frames++;
      const t = now();
      ms = t - beginTime;
      msMin = Math.min(msMin, ms);
      msMax = Math.max(msMax, ms);
      if (t > prevTime + 1000) {
        fps = (frames * 1000) / (t - prevTime);
        prevTime = t;
        frames = 0;
      }
      return t;
    },
    update() {
      beginTime = stats.end();
    },
    read() {
      return { ms, msMin, msMax, fps };
    },
  };
  return stats;
}
`,
  tests: `
function clock(start = 0) {
  const c = { t: start, now: () => c.t };
  return c;
}

it('до первого кадра — нули', () => {
  const c = clock();
  expect(createStats(c.now).read()).toEqual({ ms: 0, msMin: Infinity, msMax: 0, fps: 0 });
});

it('ms — длительность последнего замера', () => {
  const c = clock();
  const s = createStats(c.now);
  c.t = 100; s.begin();
  c.t = 116; s.end();
  expect(s.read().ms).toBe(16);
});

it('минимум и максимум за всё время', () => {
  const c = clock();
  const s = createStats(c.now);
  for (const d of [16, 40, 8]) {
    c.t += 5; s.begin();
    c.t += d; s.end();
  }
  expect(s.read()).toMatchObject({ ms: 8, msMin: 8, msMax: 40 });
});

it('FPS не меняется, пока не прошла секунда', () => {
  const c = clock();
  const s = createStats(c.now);
  for (let i = 0; i < 10; i++) {
    c.t += 10; s.begin();
    c.t += 10; s.end();
  }
  expect(s.read().fps).toBe(0);
});

it('кадр каждые 20 мс (50 кадров в секунду): fps = 51·1000/1010', () => {
  const c = clock();
  const s = createStats(c.now);
  let last = 0;
  for (let i = 0; i < 60; i++) {
    s.begin();
    c.t += 10;
    s.end();
    c.t += 10;
    if (s.read().fps !== 0 && last === 0) last = s.read().fps;
  }
  expect(last).toBeCloseTo(51000 / 1010, 3);
});

it('«больше 1000» — строго: ровно на 1000-й миллисекунде fps ещё не считается', () => {
  const c = clock();
  const s = createStats(c.now);
  c.t = 990; s.begin();
  c.t = 1000; s.end();
  expect(s.read().fps).toBe(0);
  c.t = 1005; s.begin();
  c.t = 1010; s.end();
  expect(s.read().fps).toBeCloseTo(2000 / 1010, 3);
});

it('после пересчёта счётчик кадров обнуляется и окно начинается заново', () => {
  const c = clock();
  const s = createStats(c.now);
  c.t = 1500; s.begin(); c.t = 1501; s.end(); // 1 кадр, прошло 1501 мс: fps = 1000/1501
  expect(s.read().fps).toBeCloseTo(1000 / 1501, 3);
  c.t = 2000; s.begin(); c.t = 2400; s.end(); // с прошлого пересчёта 899 мс — не пересчитываем
  expect(s.read().fps).toBeCloseTo(1000 / 1501, 3);
  c.t = 2600; s.begin(); c.t = 2700; s.end(); // 1199 мс, кадров 2 → 2000/1199
  expect(s.read().fps).toBeCloseTo(2000 / 1199, 3);
});

it('end() возвращает текущее время, update() = begin от этого времени', () => {
  const c = clock();
  const s = createStats(c.now);
  c.t = 16;
  expect(s.end()).toBe(16);
  s.update(); // конец замера в 16 мс и начало следующего
  c.t = 40; s.update();
  expect(s.read().ms).toBe(24);
  c.t = 50; s.update();
  expect(s.read().ms).toBe(10);
});

it('окно FPS начинается с момента создания, а не с нуля', () => {
  const c = clock(5000);
  const s = createStats(c.now);
  c.t = 5990; s.update();
  expect(s.read().fps).toBe(0);
  c.t = 6010; s.update();
  expect(s.read().fps).toBeCloseTo(2000 / 1010, 3);
});

it('begin() при создании: замер от момента создания', () => {
  const c = clock(500);
  const s = createStats(c.now);
  c.t = 520; s.end();
  expect(s.read().ms).toBe(20);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем Stats считает именно так', text: 'Он вешается на цикл кадра: drei вызывает `begin()` **до** ваших `useFrame` (через `addEffect`) и `end()` **после** (через `addAfterEffect`). Разница — время, которое JavaScript потратил на кадр. Это «ms» на панели. FPS — отдельная величина: сколько раз `end()` вызвали за секунду.' },
      { title: 'Состояние', text: 'Нужны: время начала замера (`beginTime`), время прошлого пересчёта FPS (`prevTime`), счётчик кадров, последние `ms`, `msMin`, `msMax`, `fps`. Первые два при создании равны `now()`.' },
      { title: 'end()', text: 'Кадр посчитать, `ms = t − beginTime`, обновить минимум и максимум. Потом проверка «прошла секунда»: **строго больше** 1000 мс. Если да — `fps = кадры·1000 / прошло`, окно обнуляется.', code: 'if (t > prevTime + 1000) {\n  fps = (frames * 1000) / (t - prevTime);\n  prevTime = t;\n  frames = 0;\n}' },
      { title: 'Проверка на числах', text: 'Кадр каждые 20 мс, работа 10 мс. Окончания замеров: 10, 30, …, 1010 мс. Первое «больше 1000» — на 1010-й мс, к этому моменту сделано 51 кадр → `51·1000/1010 ≈ 50.5`. Не ровно 50: окно чуть длиннее секунды.' },
    ],
    mistakes: [
      'Сравнивать `t >= prevTime + 1000`: тест «строго больше» упадёт.',
      'Считать `fps = frames` без деления на реально прошедшее время: окно всегда чуть длиннее секунды.',
      'Обнулять `frames` на каждом `end()`: FPS окажется равен единице.',
      'Не обновлять `prevTime` после пересчёта: следующее окно будет считаться от старта.',
    ],
  },
  hints: [
    'Заведите замыкание с переменными `beginTime`, `prevTime`, `frames`, `ms`, `msMin`, `msMax`, `fps`.',
    '`update()` вызывает `end()` и записывает его результат в `beginTime`: нужен доступ к самому объекту (через переменную).',
    'FPS обновляется только внутри условия «прошло больше секунды»; между пересчётами `read()` отдаёт прошлое значение.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const levaQuiz = quiz({
  id: 'r3f-tooling-leva-quiz',
  level: 'M',
  question: 'Компонент вызывает const { speed } = useControls({ speed: 1 }). Человек тянет ползунок. Что произойдёт, и как сделать, чтобы компонент не перерисовывался?',
  options: [
    { text: 'Компонент перерисуется на каждое изменение; чтобы не перерисовывался, объявить поле с onChange (значение придёт в колбэк, а не при рендере) и писать в объект three по ref', correct: true, explain: 'По документации Leva значения с onChange больше не вызывают перерисовку React (если не указать transient: false) — зато и в возвращаемом объекте их нет (data.speed — undefined).' },
    { text: 'Не перерисуется: Leva сам обновляет Canvas', explain: 'Leva — отдельная панель вне Canvas; значение попадает в компонент через рендер, поэтому компонент вызывается заново.' },
    { text: 'Перерисуется только панель Leva, компонент останется прежним', explain: 'Компонент подписан на хранилище через useControls — это и есть причина его перерисовки.' },
    { text: 'Нужно обернуть компонент в React.memo', explain: 'memo сравнивает пропсы, а перерисовку вызывает собственная подписка хука внутри компонента.' },
  ],
});

export const statsQuiz = quiz({
  id: 'r3f-tooling-stats-quiz',
  level: 'M',
  question: 'Stats показывает 8 ms и 60 FPS, но сцена на слабой видеокарте «тормозит» (рывки). В чём вероятная причина?',
  options: [
    { text: 'ms на панели — время JavaScript в цикле кадра; видеокарта работает асинхронно и в эту цифру не входит. Нужны gl.info (число draw calls, треугольников), r3f-perf или захват кадра', correct: true, explain: 'Stats ставит begin/end вокруг кадра на стороне процессора (addEffect / addAfterEffect). Команды gl.render только отправляются на видеокарту, и сколько она их выполняет — Stats не меряет.' },
    { text: 'Stats врёт: он считает FPS неправильно', explain: 'Считает правильно по своему определению — число кадров за окно чуть длиннее секунды; но это частота цикла, а не нагрузка на GPU.' },
    { text: 'Нужно включить frameloop="demand"', explain: 'demand сокращает число кадров, но не объясняет рывки при нагрузке на GPU.' },
    { text: 'Причина всегда в React-перерисовках', explain: 'Перерисовки React — это JavaScript и они бы попали в ms. Здесь ms малы.' },
  ],
});

export const toolPickQuiz = quiz({
  id: 'r3f-tooling-pick-quiz',
  level: 'M',
  question: 'Какой инструмент выбрать, чтобы выяснить, какой вызов отрисовки использует не ту текстуру или режим смешивания?',
  options: [
    { text: 'Spector.js: он записывает один кадр и показывает каждый вызов WebGL с состоянием, текстурами и шейдерами', correct: true, explain: 'Это инструмент уровня WebGL: список команд кадра с их параметрами. Подходит, когда вопрос — «что на самом деле отправили видеокарте».' },
    { text: 'Leva: вынести параметры в панель', explain: 'Leva меняет параметры, но не показывает, что отправлено в WebGL.' },
    { text: 'Stats: он покажет «плохой» draw call', explain: 'Stats видит только время кадра, а не отдельные вызовы.' },
    { text: 'axesHelper: показать оси', explain: 'Оси помогают разобраться с положением и ориентацией объектов, а не с состоянием WebGL.' },
  ],
});

export const helperQuiz = quiz({
  id: 'r3f-tooling-helper-quiz',
  level: 'J',
  question: 'Ты добавил useHelper(ref, THREE.BoxHelper) для отладки. Что важно помнить перед выкладкой на продакшен?',
  options: [
    { text: 'Помощник — обычный объект в сцене: его линии рисуются, считаются в draw calls и попадают в scene.children (в том числе при экспорте). Хелперы надо убрать из продакшен-сборки', correct: true, explain: 'drei делает scene.add(helper). Значит он входит в сцену как любой другой объект, и условный рендер отладочного компонента (только в dev) — обычная практика.' },
    { text: 'Ничего: хелперы автоматически скрываются без отладчика', explain: 'Ни R3F, ни three не знают, открыт ли отладчик; помощник виден всегда, пока он смонтирован.' },
    { text: 'Нужно вызвать helper.dispose() вручную в продакшене', explain: 'dispose вызывает хук при размонтировании; задача — не монтировать его в продакшене.' },
    { text: 'Нужно заменить BoxHelper на axesHelper: он «бесплатный»', explain: 'axesHelper — тоже объект сцены со своими линиями, поэтому не бесплатный.' },
  ],
});
