import { exercise, playground, quiz } from '../../src/data/types';

// ─── Песочницы ───────────────────────────────────────────────────────────────

export const loaderSuspense = playground({
  id: 'r3f-assets-loader-suspense',
  env: 'react',
  title: 'useLoader + Suspense: кеш загрузок, fallback и сброс кеша',
  code: `
import { Suspense, useMemo, useState, useEffect } from 'react';
import { Canvas, useLoader, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// «Загрузчик» без сети: по URL собирает корабль из примитивов и отдаёт через 1.2 секунды.
// Контракт тот же, что у GLTFLoader: load(url, onLoad, onProgress, onError).
const log = [];
class ShipLoader {
  load(url, onLoad) {
    log.push('load ' + url);
    setTimeout(() => {
      const scene = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2, 0.6, 0.9), new THREE.MeshStandardMaterial({ color: '#c9ccd6' }));
      hull.name = 'hull';
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 0.6), new THREE.MeshStandardMaterial({ color: '#5b8def' }));
      cabin.position.set(0.3, 0.5, 0);
      cabin.name = 'cabin';
      scene.add(hull, cabin);
      onLoad({ scene });
      log.push('ready ' + url);
    }, 1200);
  }
}

function Ship({ url, x }) {
  const { scene, nodes, materials } = useLoader(ShipLoader, url); // тут компонент «замирает», пока нет данных
  const copy = useMemo(() => scene.clone(), [scene]);              // один корабль нельзя поставить в сцену дважды — клонируем
  return <primitive object={copy} position-x={x} />;
}

function Waiting() {
  const ref = useMemo(() => ({ current: null }), []);
  useFrame((_, dt) => { if (ref.current) ref.current.rotation.y += dt * 3; });
  return (
    <mesh ref={ref}>
      <boxGeometry args={[0.8, 0.8, 0.8]} />
      <meshBasicMaterial color="#f59e0b" wireframe />
    </mesh>
  );
}

export default function App() {
  const [ships, setShips] = useState(1);
  const [epoch, setEpoch] = useState(0);
  const [, tick] = useState(0);
  useEffect(() => { const id = setInterval(() => tick((t) => t + 1), 250); return () => clearInterval(id); }, []);
  return (
    <div>
      <p style={{ margin: '0 0 8px' }}>
        <button onClick={() => setShips((n) => Math.min(n + 1, 4))}>+ корабль (тот же url)</button>{' '}
        <button onClick={() => { useLoader.clear(ShipLoader, 'ship.glb'); log.push('clear ship.glb'); setShips(1); setEpoch((e) => e + 1); }}>
          сбросить кеш и перемонтировать
        </button>
      </p>
      <div style={{ height: 260, background: '#10121a' }}>
        <Canvas key={epoch} camera={{ position: [0, 1.5, 6], fov: 45 }}>
          <ambientLight intensity={0.8} />
          <directionalLight position={[3, 4, 5]} intensity={2} />
          <Suspense fallback={<Waiting />}>
            {Array.from({ length: ships }, (_, i) => <Ship key={i} url="ship.glb" x={(i - (ships - 1) / 2) * 2.4} />)}
          </Suspense>
        </Canvas>
      </div>
      <pre style={{ margin: '8px 0 0', fontSize: 12 }}>{log.slice(-6).join('\\n') || '(пока ничего)'}</pre>
    </div>
  );
}
`,
});

export const textureLive = playground({
  id: 'r3f-assets-texture-live',
  env: 'react',
  title: 'useTexture: текстура из картинки, общая для нескольких мешей',
  code: `
import { Suspense, useState, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';

// Картинку рисуем сами и превращаем в data:-URL — так не нужна сеть. Для useTexture это обычный url-адрес.
function makeUrl(label, hue) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    g.fillStyle = (x + y) % 2 ? 'hsl(' + hue + ' 70% 55%)' : 'hsl(' + hue + ' 70% 85%)';
    g.fillRect(x * 16, y * 16, 16, 16);
  }
  g.fillStyle = '#111'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText(label, 64, 78);
  return c.toDataURL('image/png');
}

function Balls({ url }) {
  const map = useTexture(url);   // тот же url → тот же объект Texture из кеша useLoader
  return (
    <>
      {[-1.6, 0, 1.6].map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <sphereGeometry args={[0.7, 32, 16]} />
          <meshStandardMaterial map={map} />
        </mesh>
      ))}
    </>
  );
}

export default function App() {
  const [hue, setHue] = useState(200);
  const url = useMemo(() => makeUrl('R3F', hue), [hue]);
  return (
    <div>
      <p style={{ margin: '0 0 8px' }}>
        <label>оттенок {hue}° <input type="range" min="0" max="360" value={hue} onChange={(e) => setHue(+e.target.value)} /></label>
        {' '}(каждый новый url — новая запись в кеше и новая загрузка)
      </p>
      <div style={{ height: 240, background: '#10121a' }}>
        <Canvas camera={{ position: [0, 0.5, 5], fov: 45 }}>
          <ambientLight intensity={0.9} />
          <directionalLight position={[3, 4, 5]} intensity={2} />
          <Suspense fallback={null}>
            <Balls url={url} />
          </Suspense>
        </Canvas>
      </div>
    </div>
  );
}
`,
});

// ─── Общая заготовка «корабль и загрузчик» для задач на настоящем R3F ─────────

// Код загрузчика повторён в заготовках трёх задач: так каждая задача самодостаточна.

// ─── Задачи ──────────────────────────────────────────────────────────────────

export const loadShip = exercise({
  id: 'r3f-assets-load-ship',
  title: 'Показать «загрузку»: Suspense и fallback вокруг useLoader',
  level: 'J',
  env: 'react',
  starter: `
import { Suspense } from 'react';
import { useLoader } from '@react-three/fiber';
import * as THREE from 'three';

globalThis.__loads = []; // не удаляй: тесты считают, сколько раз вызвали load

// «Загрузчик» без сети: через 20 мс отдаёт объект { scene } с мешем hull — как GLTFLoader отдаёт { scene, nodes, … }.
class ShipLoader {
  load(url, onLoad, onProgress, onError) {
    globalThis.__loads.push(url);
    setTimeout(() => {
      const scene = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), new THREE.MeshStandardMaterial({ color: 'gray' }));
      hull.name = 'hull';
      scene.add(hull);
      onLoad({ scene });
    }, 20);
  }
}

function Ship({ url }) {
  const { scene } = useLoader(ShipLoader, url);
  return <primitive name="ship" object={scene} />;
}

// Нужно: пока корабль грузится, в сцене стоит меш <mesh name="loading"> (любая геометрия), а когда загрузился — он исчезает
// и вместо него появляется "ship". Сейчас Harbor не показывает ничего, пока идёт загрузка.
export default function Harbor({ url = 'ship-a.glb' }) {
  return <Ship url={url} />;
}
`,
  solution: `
import { Suspense } from 'react';
import { useLoader } from '@react-three/fiber';
import * as THREE from 'three';

globalThis.__loads = [];

class ShipLoader {
  load(url, onLoad, onProgress, onError) {
    globalThis.__loads.push(url);
    setTimeout(() => {
      const scene = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), new THREE.MeshStandardMaterial({ color: 'gray' }));
      hull.name = 'hull';
      scene.add(hull);
      onLoad({ scene });
    }, 20);
  }
}

function Ship({ url }) {
  const { scene } = useLoader(ShipLoader, url);
  return <primitive name="ship" object={scene} />;
}

export default function Harbor({ url = 'ship-a.glb' }) {
  return (
    <Suspense fallback={<mesh name="loading"><boxGeometry /><meshBasicMaterial wireframe /></mesh>}>
      <Ship url={url} />
    </Suspense>
  );
}
`,
  tests: `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

it('пока идёт загрузка — в сцене только "loading"', async () => {
  const r = await renderR3F(<Harbor url="ship-b.glb" />);
  expect(r.get('loading')).toBeTruthy();
  expect(r.get('ship')).toBeFalsy();
});

it('после загрузки "loading" исчезает, а "ship" со своим hull появляется', async () => {
  const r = await renderR3F(<Harbor url="ship-c.glb" />);
  await act(async () => { await wait(80); });
  expect(r.get('loading')).toBeFalsy();
  expect(r.get('ship')).toBeTruthy();
  expect(r.get('hull')).toBeTruthy();
});

it('загрузчик вызван один раз', async () => {
  const before = globalThis.__loads.length;
  const r = await renderR3F(<Harbor url="ship-d.glb" />);
  await act(async () => { await wait(80); });
  expect(globalThis.__loads.length - before).toBe(1);
  expect(r.get('ship')).toBeTruthy();
});
`,
  walkthrough: {
    steps: [
      { title: 'Что происходит без Suspense', text: '`useLoader` не возвращает промис и не принимает `await`: если данных ещё нет, он **бросает** промис (`throw promise`). React ловит его у ближайшей границы `Suspense`, показывает её `fallback`, а когда промис завершится — рисует компонент заново. Границы нет — нечего показать, сцена остаётся пустой.' },
      { title: 'Куда поставить границу', text: 'Вокруг компонента, который вызывает `useLoader`. Тогда пока он «замер», вместо него рисуется `fallback`, а остальная сцена (свет, пол) остаётся на месте.', code: `<Suspense fallback={<mesh name="loading">…</mesh>}>\n  <Ship url={url} />\n</Suspense>` },
      { title: 'Что такое fallback', text: 'Обычный JSX: меш, группа, всё что угодно, что допустимо внутри `<Canvas>`. Это настоящий объект three в сцене, пока идёт загрузка; после неё React его убирает (и R3F освобождает геометрию и материал, созданные через JSX).' },
    ],
    mistakes: [
      'Поставить `Suspense` **внутрь** `Ship`, после вызова `useLoader`: к этому моменту компонент уже «замер», границу он не увидит.',
      'Написать в `fallback` DOM-элемент (`<div>Загрузка</div>`) внутри `<Canvas>`: внутри холста рисуются только объекты three. Для надписи поверх — `Suspense` вне `Canvas` или drei `Html`.',
      'Ждать результат так: `const data = await useLoader(...)`. Хук синхронный (по виду): он либо возвращает данные, либо бросает.',
    ],
  },
  hints: [
    'Оберни `<Ship>` в `<Suspense fallback={…}>` — `Suspense` импортирован.',
    '`fallback` — JSX с мешем: `<mesh name="loading"><boxGeometry /><meshBasicMaterial /></mesh>`.',
  ],
});

export const inlineLoader = exercise({
  id: 'r3f-assets-inline-loader',
  title: 'Корабль грузится бесконечно: new Loader() внутри компонента',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { Suspense, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import * as THREE from 'three';

globalThis.__loads = []; // не удаляй

class ShipLoader {
  load(url, onLoad, onProgress, onError) {
    globalThis.__loads.push(url);
    setTimeout(() => {
      const scene = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), new THREE.MeshStandardMaterial({ color: 'gray' }));
      hull.name = 'hull';
      scene.add(hull);
      onLoad({ scene });
    }, 20);
  }
}

// Два корабля с одним и тем же url должны вызвать загрузку один раз и вскоре появиться на сцене.
// Баг: корабли не появляются, а загрузчик вызывается снова и снова.
function Ship({ url, name }) {
  const { scene } = useLoader(new ShipLoader(), url);
  const copy = useMemo(() => scene.clone(), [scene]);
  return <primitive name={name} object={copy} />;
}

export default function Harbor({ url = 'ship-a.glb' }) {
  return (
    <Suspense fallback={<mesh name="loading"><boxGeometry /></mesh>}>
      <Ship url={url} name="ship0" />
      <Ship url={url} name="ship1" />
    </Suspense>
  );
}
`,
  solution: `
import { Suspense, useMemo } from 'react';
import { useLoader } from '@react-three/fiber';
import * as THREE from 'three';

globalThis.__loads = [];

class ShipLoader {
  load(url, onLoad, onProgress, onError) {
    globalThis.__loads.push(url);
    setTimeout(() => {
      const scene = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), new THREE.MeshStandardMaterial({ color: 'gray' }));
      hull.name = 'hull';
      scene.add(hull);
      onLoad({ scene });
    }, 20);
  }
}

function Ship({ url, name }) {
  const { scene } = useLoader(ShipLoader, url);
  const copy = useMemo(() => scene.clone(), [scene]);
  return <primitive name={name} object={copy} />;
}

export default function Harbor({ url = 'ship-a.glb' }) {
  return (
    <Suspense fallback={<mesh name="loading"><boxGeometry /></mesh>}>
      <Ship url={url} name="ship0" />
      <Ship url={url} name="ship1" />
    </Suspense>
  );
}
`,
  tests: `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

it('оба корабля появляются', async () => {
  const r = await renderR3F(<Harbor url="ship-e.glb" />);
  await act(async () => { await wait(150); });
  expect(r.get('loading')).toBeFalsy();
  expect(r.get('ship0')).toBeTruthy();
  expect(r.get('ship1')).toBeTruthy();
});

it('на один url — одна загрузка (кеш общий для обоих кораблей)', async () => {
  const before = globalThis.__loads.length;
  const r = await renderR3F(<Harbor url="ship-f.glb" />);
  await act(async () => { await wait(150); });
  expect(globalThis.__loads.length - before).toBe(1);
  expect(r.get('ship0')).toBeTruthy();
});

it('другой url — отдельная загрузка', async () => {
  const before = globalThis.__loads.length;
  const r = await renderR3F(<Harbor url="ship-g.glb" />);
  await act(async () => { await wait(150); });
  await r.rerender(<Harbor url="ship-h.glb" />);
  await act(async () => { await wait(150); });
  expect(globalThis.__loads.length - before).toBe(2);
  expect(r.get('ship0')).toBeTruthy();
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видим', text: 'Корабли не появляются, а `load` вызывается снова и снова. Загрузчик ничего не ломает — он честно отвечает через 20 мс. Значит, после ответа React рисует `Ship` заново, но почему-то данных в кеше опять нет.' },
      { title: 'Из чего состоит ключ кеша', text: '`useLoader(Loader, url)` кладёт результат в кеш с ключом `[Loader, url]` и сравнивает элементы ключа через `===`. Класс `ShipLoader` — один и тот же объект при каждом рендере, поэтому ключ совпадает. А `new ShipLoader()` — **каждый раз новый объект**: ключ `[новый, url]` ни с чем не совпадает, кеш считает это новой загрузкой, бросает новый промис, и всё повторяется.' },
      { title: 'Исправление', text: 'Передать **класс**, а не экземпляр. R3F сам создаст один загрузчик на класс (внутри `loadingFn` есть `WeakMap` «класс → экземпляр») и переиспользует его. Если экземпляр нужен — вынести его на уровень модуля: тогда он один на всё приложение.', code: `const { scene } = useLoader(ShipLoader, url);` },
    ],
    mistakes: [
      'Создавать загрузчик в теле компонента или в `useMemo` — на любом ререндере (а `useMemo` ещё и сбрасывается при изменении зависимостей) ключ кеша меняется.',
      'Лечить «зациклившуюся» загрузку `useRef`/`useState` вокруг экземпляра: проще и правильнее передать класс.',
      'Добавлять в строку url случайный параметр «чтобы не кешировалось»: это тот же бесконечный цикл, только ключ ломается в другом месте.',
    ],
  },
  hints: [
    'Где ещё в коде создаётся новый объект на каждый рендер? Подумай, с чем кеш сравнивает ключ.',
    '`useLoader` первым аргументом принимает либо класс загрузчика, либо готовый экземпляр. Попробуй класс.',
  ],
});

export const loaderCache = exercise({
  id: 'r3f-assets-loader-cache',
  title: '🔧 Свой useLoader: кеш, брошенный промис и ошибки',
  level: 'S',
  starter: `
// createLoaderCache() — мини-версия того, что делают useLoader и suspend-react, но без React.
// Возвращает объект { read, preload, clear }.
//
// Загрузчик — класс Loader с методом load(url, onLoad, onProgress, onError); onLoad(data) вызывается при успехе,
// onError(error) — при ошибке. Один экземпляр на класс: new Loader() вызывается один раз, дальше берётся из Map.
//
// read(Loader, url) — «синхронное» чтение с Suspense-протоколом. Ключ кеша — пара (Loader, url).
//   • записи нет            → начать загрузку, запомнить запись и БРОСИТЬ (throw) её промис;
//   • идёт загрузка         → бросить тот же самый промис (load второй раз не вызывать);
//   • загрузка завершилась  → вернуть data (при повторных вызовах — тот же объект);
//   • загрузка упала        → бросить Error('Could not load ' + url + ': ' + сообщение_ошибки), при повторных вызовах — тот же Error.
//   Промис, который бросаем, при ошибке НЕ отклоняется (завершается нормально): ошибку React получит повторным read.
// preload(Loader, url) — начать загрузку, если записи нет; ничего не бросать и не возвращать.
// clear(Loader, url)   — забыть запись (следующий read начнёт загрузку заново).
function createLoaderCache() {
  return {
    read(Loader, url) {},
    preload(Loader, url) {},
    clear(Loader, url) {},
  };
}
`,
  solution: `
function createLoaderCache() {
  const loaders = new Map(); // класс -> экземпляр загрузчика
  const entries = new Map(); // класс -> (url -> запись)

  function table(Loader) {
    if (!entries.has(Loader)) entries.set(Loader, new Map());
    return entries.get(Loader);
  }

  function start(Loader, url) {
    let loader = loaders.get(Loader);
    if (!loader) {
      loader = new Loader();
      loaders.set(Loader, loader);
    }
    const entry = { status: 'pending', value: undefined, error: undefined, promise: undefined };
    entry.promise = new Promise((resolve) => {
      loader.load(
        url,
        (data) => { entry.status = 'done'; entry.value = data; resolve(); },
        undefined,
        (err) => { entry.status = 'failed'; entry.error = new Error('Could not load ' + url + ': ' + (err && err.message)); resolve(); },
      );
    });
    table(Loader).set(url, entry);
    return entry;
  }

  return {
    read(Loader, url) {
      const entry = table(Loader).get(url) || start(Loader, url);
      if (entry.status === 'pending') throw entry.promise;
      if (entry.status === 'failed') throw entry.error;
      return entry.value;
    },
    preload(Loader, url) {
      if (!table(Loader).has(url)) start(Loader, url);
    },
    clear(Loader, url) {
      table(Loader).delete(url);
    },
  };
}
`,
  tests: `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function setup() {
  const calls = [];
  let constructed = 0;
  class Loader {
    constructor() { constructed++; }
    load(url, onLoad, onProgress, onError) {
      calls.push(url);
      setTimeout(() => (url.startsWith('bad') ? onError(new Error('404')) : onLoad({ url })), 5);
    }
  }
  return { calls, Loader, constructed: () => constructed, cache: createLoaderCache() };
}
const attempt = (cache, L, url) => {
  try { return { value: cache.read(L, url) }; } catch (e) { return { thrown: e }; }
};

it('первый read бросает промис и запускает загрузку; после ожидания read возвращает данные', async () => {
  const { cache, Loader, calls } = setup();
  const first = attempt(cache, Loader, 'a.glb');
  expect(typeof first.thrown?.then).toBe('function');
  expect(calls).toEqual(['a.glb']);
  await first.thrown;
  expect(attempt(cache, Loader, 'a.glb')).toEqual({ value: { url: 'a.glb' } });
});

it('повторный read возвращает тот же объект, а load не вызывается второй раз', async () => {
  const { cache, Loader, calls } = setup();
  await attempt(cache, Loader, 'a.glb').thrown;
  const a = cache.read(Loader, 'a.glb');
  const b = cache.read(Loader, 'a.glb');
  expect(a).toBe(b);
  expect(calls).toEqual(['a.glb']);
});

it('пока идёт загрузка — тот же промис, второй загрузки нет; другой url — отдельная запись', async () => {
  const { cache, Loader, calls } = setup();
  const p1 = attempt(cache, Loader, 'a.glb').thrown;
  const p2 = attempt(cache, Loader, 'a.glb').thrown;
  expect(p2).toBe(p1);
  const p3 = attempt(cache, Loader, 'b.glb').thrown;
  expect(p3).not.toBe(p1);
  expect(calls).toEqual(['a.glb', 'b.glb']);
  await Promise.all([p1, p3]);
});

it('ошибка: бросается Error с понятным текстом, и это один и тот же Error при повторах', async () => {
  const { cache, Loader } = setup();
  const p = attempt(cache, Loader, 'bad.glb').thrown;
  await p; // промис не отклоняется
  const e1 = attempt(cache, Loader, 'bad.glb').thrown;
  const e2 = attempt(cache, Loader, 'bad.glb').thrown;
  expect(e1).toBeInstanceOf(Error);
  expect(e1.message).toBe('Could not load bad.glb: 404');
  expect(e2).toBe(e1);
});

it('один экземпляр загрузчика на класс; разные классы с одним url — разные записи', async () => {
  const s = setup();
  await Promise.all(['a', 'b', 'c'].map((u) => attempt(s.cache, s.Loader, u).thrown));
  expect(s.constructed()).toBe(1);
  class Other { load(url, onLoad) { setTimeout(() => onLoad({ other: url }), 1); } }
  await attempt(s.cache, Other, 'a').thrown;
  expect(s.cache.read(Other, 'a')).toEqual({ other: 'a' });
  expect(s.cache.read(s.Loader, 'a')).toEqual({ url: 'a' });
});

it('clear: следующий read грузит заново; чужой url не задевает', async () => {
  const { cache, Loader, calls } = setup();
  await attempt(cache, Loader, 'a.glb').thrown;
  await attempt(cache, Loader, 'b.glb').thrown;
  cache.clear(Loader, 'a.glb');
  cache.clear(Loader, 'nope.glb');
  expect(typeof attempt(cache, Loader, 'a.glb').thrown?.then).toBe('function');
  expect(calls).toEqual(['a.glb', 'b.glb', 'a.glb']);
  expect(cache.read(Loader, 'b.glb')).toEqual({ url: 'b.glb' });
});

it('preload: не бросает, запускает загрузку один раз; потом read отдаёт данные сразу', async () => {
  const { cache, Loader, calls } = setup();
  expect(() => cache.preload(Loader, 'a.glb')).not.toThrow();
  cache.preload(Loader, 'a.glb');
  expect(calls).toEqual(['a.glb']);
  await wait(30);
  expect(cache.read(Loader, 'a.glb')).toEqual({ url: 'a.glb' });
});
`,
  walkthrough: {
    steps: [
      { title: 'Протокол «бросить промис»', text: 'Компонент не умеет ждать: его функция должна либо вернуть JSX, либо что-то бросить. React договорился: брошенный **промис** означает «данных ещё нет, покажи fallback, а когда промис завершится — вызови меня снова». Поэтому `read` либо возвращает данные, либо бросает: промис (ждём) или ошибку (сломалось).' },
      { title: 'Запись кеша — это состояние загрузки', text: 'На каждый ключ `(Loader, url)` нужна запись `{ status, value, error, promise }`. `status` — `pending`, `done` или `failed`. `read` просто смотрит на статус: `pending` → `throw promise`, `failed` → `throw error`, `done` → `return value`.', code: `if (entry.status === 'pending') throw entry.promise;\nif (entry.status === 'failed') throw entry.error;\nreturn entry.value;` },
      { title: 'Как запустить загрузку', text: 'Если записи нет — берём (или создаём) загрузчик класса и вызываем `loader.load(url, onLoad, undefined, onError)`. Оборачиваем это в `new Promise`: в колбэках пишем в запись результат (`status`, `value`/`error`) и вызываем `resolve()` в **обоих** случаях — иначе при ошибке брошенный промис отклонился бы, и React бы не перерисовал компонент, чтобы показать ошибку в границе.' },
      { title: 'Один загрузчик на класс', text: 'Нужны две таблицы: `Map` «класс → экземпляр» (чтобы `new Loader()` был один — загрузчик может хранить свой кеш, воркеры, декодеры) и «класс → Map(url → запись)». Две таблицы вместо составного ключа — потому что класс сравнивается по ссылке, а url — по строке.' },
      { title: 'preload и clear', text: '`preload` — то же `start`, но без `throw`, и только если записи нет. `clear` — `delete` из таблицы: следующий `read` увидит «записи нет» и начнёт заново (старый промис при этом дойдёт до конца, но его результат уже никто не прочитает).' },
    ],
    mistakes: [
      'Вызвать `new Loader()` внутри `read` на каждый вызов: ломается «один экземпляр» и теряется всё, что загрузчик кеширует у себя.',
      'Отклонять брошенный промис при ошибке (`reject`): React не получит повода перерисовать компонент и выбросить ошибку в `ErrorBoundary`.',
      'Не запомнить запись до броска промиса: при следующем рендере кеш пуст и загрузка стартует заново — тот самый бесконечный цикл из предыдущей задачи.',
      'Бросать каждый раз **новый** промис для того же ключа (`Promise.resolve(entry.promise)` и т. п.).',
    ],
  },
  hints: [
    'Запись — объект со статусом (ожидание, готово, ошибка), значением, ошибкой и промисом. `read` — три `if` по статусу.',
    'Промис создаётся один раз при старте загрузки и хранится в записи. В колбэки `load` передай функции, которые записывают результат и вызывают `resolve()`.',
    'Таблица записей: `Map` по классу, внутри — `Map` по url. Для экземпляров загрузчика — отдельный `Map` «класс → экземпляр».',
  ],
});

export const graphOf = exercise({
  id: 'r3f-assets-graph-of',
  title: 'Граф модели: свой useGraph (nodes, materials, meshes)',
  level: 'M',
  env: 'react',
  starter: `
import { useGraph } from '@react-three/fiber';

// graphOf(root) — карты объектов модели по именам, как делает настоящий useGraph(root) (его сверяют тесты). Верни
// { nodes, materials, meshes } — три обычных объекта. Обойди root и всех потомков через root.traverse(callback)
// (сам root тоже обходится) и заполни:
//   nodes:     имя объекта → объект, для каждого объекта с непустым именем; при одинаковых именах остаётся ПОСЛЕДНИЙ;
//   materials: имя материала → материал, для каждого объекта, у которого есть material; при одинаковых именах — ПЕРВЫЙ
//              (безымянный материал попадает под ключ '', как и остальные: у него name === '');
//   meshes:    имя → меш (obj.isMesh), при одинаковых именах — ПЕРВЫЙ (безымянные тоже под ключом '').
// Почему так важно знать: в glTF имена не обязаны быть уникальными, и «куда делся мой объект» — частая загадка.
export function graphOf(root) {
  return { nodes: {}, materials: {}, meshes: {} };
}

export default function Probe({ root }) {
  const g = useGraph(root); // настоящий — для сравнения в тестах
  return <group name={Object.keys(g.nodes).join(',')} />;
}
`,
  solution: `
import { useGraph } from '@react-three/fiber';

export function graphOf(root) {
  const data = { nodes: {}, materials: {}, meshes: {} };
  root.traverse((obj) => {
    if (obj.name) data.nodes[obj.name] = obj;
    if (obj.material && !data.materials[obj.material.name]) data.materials[obj.material.name] = obj.material;
    if (obj.isMesh && !data.meshes[obj.name]) data.meshes[obj.name] = obj;
  });
  return data;
}

export default function Probe({ root }) {
  const g = useGraph(root);
  return <group name={Object.keys(g.nodes).join(',')} />;
}
`,
  tests: `
import * as THREE from 'three';
import { useGraph } from '@react-three/fiber';

function build() {
  const root = new THREE.Group();
  root.name = 'ship';
  const metal = new THREE.MeshStandardMaterial(); metal.name = 'metal';
  const metal2 = new THREE.MeshStandardMaterial(); metal2.name = 'metal'; // другой материал с тем же именем
  const paint = new THREE.MeshStandardMaterial(); paint.name = 'paint';
  const hull = new THREE.Mesh(new THREE.BoxGeometry(), metal); hull.name = 'hull';
  const wingA = new THREE.Mesh(new THREE.BoxGeometry(), metal2); wingA.name = 'wing';
  const wingB = new THREE.Mesh(new THREE.BoxGeometry(), paint); wingB.name = 'wing';
  const holder = new THREE.Group(); // безымянная группа
  const bolt = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); // всё без имён
  const light = new THREE.PointLight(); light.name = 'lamp';
  holder.add(bolt, light);
  root.add(hull, wingA, holder, wingB);
  return { root, metal, metal2, paint, hull, wingA, wingB, bolt, light };
}

const real = (root) => renderHook(() => useGraph(root)).result.current;

it('совпадает с настоящим useGraph: те же ключи и те же объекты', () => {
  const { root } = build();
  const mine = graphOf(root);
  const ref = real(root);
  for (const part of ['nodes', 'materials', 'meshes']) {
    expect(Object.keys(mine[part]).sort(), part).toEqual(Object.keys(ref[part]).sort());
    for (const k of Object.keys(ref[part])) expect(mine[part][k], part + '.' + k).toBe(ref[part][k]);
  }
});

it('nodes: сам root включён, безымянные пропущены, при одинаковых именах — последний', () => {
  const { root, wingB, light } = build();
  const { nodes } = graphOf(root);
  expect(nodes.ship).toBe(root);
  expect(nodes.lamp).toBe(light);
  expect(nodes.wing).toBe(wingB);
  expect(Object.keys(nodes).sort()).toEqual(['hull', 'lamp', 'ship', 'wing']);
});

it('materials: при одинаковых именах — первый; материал без имени — под ключом пустой строки', () => {
  const { root, metal, paint, bolt } = build();
  const { materials } = graphOf(root);
  expect(materials.metal).toBe(metal);
  expect(materials.paint).toBe(paint);
  expect(materials['']).toBe(bolt.material);
});

it('meshes: только меши; при одинаковых именах — первый; безымянный меш под ключом пустой строки', () => {
  const { root, hull, wingA, bolt } = build();
  const { meshes } = graphOf(root);
  expect(meshes.hull).toBe(hull);
  expect(meshes.wing).toBe(wingA);
  expect(meshes['']).toBe(bolt);
  expect(meshes.lamp).toBeUndefined();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это нужно', text: 'Загрузчик отдаёт модель целиком — дерево объектов. Чтобы взять из него кость или материал, раньше писали `scene.getObjectByName(\'hull\')` (обход дерева на каждый вызов). `buildGraph` один раз обходит дерево и раскладывает всё по именам в три словаря — `nodes`, `materials`, `meshes`. `useLoader` добавляет их к результату сам, а `useGraph(object)` делает то же для любого объекта (с `useMemo`).' },
      { title: 'Обход', text: '`root.traverse(callback)` вызывает callback для `root` и **всех** потомков по глубине. Внутри — три независимых проверки.', code: `root.traverse((obj) => {\n  if (obj.name) data.nodes[obj.name] = obj;\n  …\n});` },
      { title: 'Почему «последний» и «первый»', text: '`nodes[obj.name] = obj` просто перезаписывает — остаётся последний с таким именем. А для материалов и мешей стоит проверка `!data.materials[...]` — запись только если ключа ещё нет, поэтому остаётся первый. Это не задумка, а следствие того, как написан код; полагаться на неё нельзя — лучше давать уникальные имена в Blender.' },
      { title: 'Пустые имена', text: 'У `nodes` проверка `if (obj.name)` пропускает безымянные. У материалов и мешей такой проверки нет: безымянные ложатся под ключ `\'\'` (пустая строка). Тест это проверяет — так ведёт себя настоящий `useGraph`.' },
    ],
    mistakes: [
      'Использовать `getObjectByName` для каждого имени: это обход дерева на каждый вызов, и дубликаты имён он решает по-своему (первый найденный).',
      'Добавить `if (obj.name)` и для материалов с мешами: безымянные материалы пропадут — отличается от настоящего `useGraph`.',
      'Забыть, что `root` тоже обходится: `traverse` начинает с самого объекта.',
    ],
  },
  hints: [
    'Одна функция `root.traverse((obj) => { … })` и три `if` внутри.',
    'Для `nodes` — просто присваивание, для `materials` и `meshes` — присваивание только если ключа ещё нет.',
  ],
});

export const cloneShared = exercise({
  id: 'r3f-assets-clone-shared',
  title: 'Покрасили один корабль — покрасились все',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';

// «Модель из кеша useLoader»: одна на всех. Тесты читают её же как MODEL.
function buildModel() {
  const scene = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), new THREE.MeshStandardMaterial({ color: '#808080' }));
  hull.name = 'hull';
  scene.add(hull);
  return scene;
}
const MODEL = buildModel();

// Флот: у каждого корабля свой цвет корпуса. Геометрию клонировать НЕ надо (экономия памяти),
// а вот материал у каждого корабля должен быть свой, и «оригинал» MODEL трогать нельзя.
// Баг: все корабли красятся в цвет последнего, а MODEL меняется навсегда.
function Ship({ color, x, name }) {
  const ship = useMemo(() => MODEL.clone(), []);
  useLayoutEffect(() => {
    ship.traverse((o) => { if (o.isMesh) o.material.color.set(color); });
  }, [ship, color]);
  return <primitive name={name} object={ship} position-x={x} />;
}

export default function Fleet({ colors = ['red', 'blue'] }) {
  return (
    <>
      {colors.map((c, i) => <Ship key={i} name={'ship' + i} x={i * 3} color={c} />)}
    </>
  );
}
`,
  solution: `
import { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';

function buildModel() {
  const scene = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), new THREE.MeshStandardMaterial({ color: '#808080' }));
  hull.name = 'hull';
  scene.add(hull);
  return scene;
}
const MODEL = buildModel();

function Ship({ color, x, name }) {
  const ship = useMemo(() => {
    const copy = MODEL.clone();
    copy.traverse((o) => { if (o.isMesh) o.material = o.material.clone(); });
    return copy;
  }, []);
  useLayoutEffect(() => {
    ship.traverse((o) => { if (o.isMesh) o.material.color.set(color); });
  }, [ship, color]);
  return <primitive name={name} object={ship} position-x={x} />;
}

export default function Fleet({ colors = ['red', 'blue'] }) {
  return (
    <>
      {colors.map((c, i) => <Ship key={i} name={'ship' + i} x={i * 3} color={c} />)}
    </>
  );
}
`,
  tests: `
const hullOf = (r, name) => r.get(name).getObjectByName('hull');
const hex = (m) => m.material.color.getHexString();

it('у каждого корабля свой цвет корпуса', async () => {
  const r = await renderR3F(<Fleet colors={['red', 'blue']} />);
  expect(hex(hullOf(r, 'ship0'))).toBe('ff0000');
  expect(hex(hullOf(r, 'ship1'))).toBe('0000ff');
});

it('оригинал из кеша не испорчен: серый', async () => {
  await renderR3F(<Fleet colors={['red', 'blue']} />);
  expect(MODEL.getObjectByName('hull').material.color.getHexString()).toBe('808080');
});

it('геометрия по-прежнему общая (клонировать вершины незачем), материалы — разные', async () => {
  const r = await renderR3F(<Fleet colors={['red', 'blue', 'green']} />);
  const hulls = ['ship0', 'ship1', 'ship2'].map((n) => hullOf(r, n));
  expect(hulls[0].geometry).toBe(hulls[1].geometry);
  expect(hulls[1].geometry).toBe(hulls[2].geometry);
  expect(hulls[0].geometry).toBe(MODEL.getObjectByName('hull').geometry);
  expect(new Set(hulls.map((h) => h.material)).size).toBe(3);
});

it('перекраска одного корабля при ререндере не трогает остальные', async () => {
  const r = await renderR3F(<Fleet colors={['red', 'blue']} />);
  await r.rerender(<Fleet colors={['green', 'blue']} />);
  expect(hex(hullOf(r, 'ship0'))).toBe('008000');
  expect(hex(hullOf(r, 'ship1'))).toBe('0000ff');
});

it('ререндер не клонирует корабль заново: тот же объект и тот же материал', async () => {
  const r = await renderR3F(<Fleet colors={['red', 'blue']} />);
  const before = r.get('ship0');
  const mat = hullOf(r, 'ship0').material;
  await r.rerender(<Fleet colors={['green', 'blue']} />);
  expect(r.get('ship0')).toBe(before);
  expect(hullOf(r, 'ship0').material).toBe(mat);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает clone', text: '`Object3D.clone()` копирует **дерево объектов** (позицию, имя, детей), но не то, на что объекты ссылаются: у клона меша те же `geometry` и `material`, что у оригинала, — это ссылки на один и тот же объект. Для геометрии это хорошо (вершины одни на всех — экономия памяти), для материала в нашем случае — беда.' },
      { title: 'Откуда баг', text: '`o.material.color.set(color)` пишет в цвет **общего** материала. Первый корабль покрасили в красный — красными стали все; потом покрасили второго в синий — синими стали все, и оригинал `MODEL` тоже (а значит, и каждый корабль, который будет добавлен позже). Поэтому в кеше `useLoader` лежит «испорченная» модель до перезагрузки страницы.' },
      { title: 'Исправление', text: 'После `clone()` заменить материал меша его копией: `o.material = o.material.clone()`. Делаем это в `useMemo`, один раз на корабль — а не в эффекте, который сработает при каждой смене цвета. Геометрию не трогаем.', code: `const copy = MODEL.clone();\ncopy.traverse((o) => {\n  if (o.isMesh) o.material = o.material.clone();\n});` },
      { title: 'Как ещё', text: 'drei `<Clone object={scene} deep="materialsOnly" />` делает то же самое (и сам выбирает `SkeletonUtils.clone`, если в модели есть кости). Или не красить материал вовсе, а положить цвет в `instanceColor` (урок про инстансинг).' },
    ],
    mistakes: [
      'Клонировать ещё и геометрию «на всякий случай»: на 50 кораблях это 50 копий вершин в видеопамяти вместо одной.',
      'Менять материал в эффекте по `color`: каждая смена цвета создаёт ещё один материал, старые никто не освобождает.',
      'Красить через `material-color` на `<primitive>`: он применяется к самому `primitive`-объекту (группе), а не к мешам внутри.',
    ],
  },
  hints: [
    'Что у клона меша общего с оригиналом? Выведи `clone.material === original.material`.',
    'Заменить материал на копию нужно один раз, при создании клона — внутри `useMemo`.',
  ],
});

// ─── Квизы ───────────────────────────────────────────────────────────────────

export const cacheKeyQuiz = quiz({
  id: 'r3f-assets-cache-key',
  level: 'M',
  question: 'Четыре компонента вызывают: `useGLTF(\'/car.glb\')`, `useGLTF(\'/car.glb\', false)`, `useGLTF(\'/car.glb\', true, true)` и `useGLTF(\'/car.glb?v=2\')`. Сколько раз загрузится модель?',
  options: [
    { text: 'Два раза: `/car.glb` один раз на первые три вызова, `/car.glb?v=2` отдельно', correct: true, explain: 'Ключ кеша `useLoader` — класс загрузчика и url. Второй и третий аргументы `useGLTF` (draco, meshopt) задают расширения загрузчика, но в ключ не входят: кто пришёл первым, тот и настроил загрузчик. А url с `?v=2` — другая строка, значит другая запись.' },
    { text: 'Четыре раза — у каждого вызова свои параметры', explain: 'Параметры не входят в ключ: второй и третий вызовы возьмут уже загруженное.' },
    { text: 'Один раз — `?v=2` браузер отбрасывает', explain: 'Кеш сравнивает строки целиком, он не знает, что такое «параметр запроса». `?v=2` — другой ключ.' },
    { text: 'Три раза: по одному на каждую комбинацию draco и meshopt', explain: 'Комбинации не участвуют в ключе. Если модель сжата draco, а первый вызов отключил его, загрузка упадёт у всех, кто пришёл следом, — частая причина «сломанной» модели.' },
  ],
});

export const skeletonQuiz = quiz({
  id: 'r3f-assets-skeleton-clone',
  level: 'M',
  question: 'Загрузили модель персонажа с костями (`SkinnedMesh`) и поставили два экземпляра через `scene.clone()`. Что будет, когда проиграем анимацию на втором?',
  options: [
    { text: 'Оба персонажа пошевелятся (а то и сломаются): у клона `SkinnedMesh` ссылка на скелет **оригинала**. Для скинированных моделей клонируют `SkeletonUtils.clone` — drei `<Clone>` делает это сам, увидев `isSkinnedMesh`', correct: true, explain: '`SkinnedMesh.copy` копирует ссылку `skeleton`, а не создаёт новые кости. Клонированные меши продолжают управляться костями оригинала. `SkeletonUtils.clone` создаёт новые кости и связывает с ними клонированные меши (так делает drei `Clone` — в его коде есть проверка `isSkinnedMesh`).' },
    { text: 'Пошевелится только второй — он же клон', explain: 'Клон не получает собственного скелета: он делит кости с оригиналом.' },
    { text: 'Ничего: `clone()` копирует и анимации', explain: 'Анимации — это отдельные `AnimationClip`, они не часть дерева объектов. А скелет при обычном клоне общий.' },
    { text: 'Будет ошибка: клонировать модель с костями нельзя', explain: 'Ошибки нет — как раз в этом и коварство: всё выглядит нормально, пока не запустили анимацию.' },
  ],
});

export const memoryQuiz = quiz({
  id: 'r3f-assets-memory',
  level: 'M',
  question: 'Пользователь ушёл со страницы с тяжёлой моделью (60 МБ текстур), компонент размонтирован, но память не освободилась. Почему и что делать?',
  options: [
    { text: 'Кеш `useLoader` держит результат загрузки; кроме того, R3F не освобождает объекты, которые пришли снаружи (`<primitive>`, геометрии и материалы, переданные пропсом). Нужно `useGLTF.clear(url)` и ручной `dispose()` геометрий, материалов и текстур', correct: true, explain: 'В `removeChild` R3F освобождает только то, что **создал сам** из JSX (и не `primitive`). Загруженная модель — «чужая», и её ресурсы живут, пока их кто-то не освободит: убрать запись из кеша (`clear`) и вызвать `dispose` у геометрий, материалов, текстур. Иначе утечка видеопамяти.' },
    { text: 'Сборщик мусора JavaScript освободит всё сам через минуту', explain: 'Объекты three держат ресурсы на видеокарте (буферы, текстуры); сборщик мусора JS их не видит. К тому же пока запись в кеше жива, объекты достижимы.' },
    { text: 'R3F вызывает `dispose` у всего, что исчезло из сцены, — значит, дело в браузере', explain: 'Нет: для `<primitive>` и пропсов-ссылок R3F `dispose` не вызывает — «состояние может храниться вне React».' },
    { text: 'Достаточно поставить `dispose={null}` на корневую группу', explain: '`dispose={null}` как раз **запрещает** автоматическое освобождение (для защиты общих ресурсов); память от него не освобождается.' },
  ],
});

export const gltfjsxQuiz = quiz({
  id: 'r3f-assets-gltfjsx',
  level: 'M',
  question: 'Что даёт команда `npx gltfjsx model.glb --transform`?',
  options: [
    { text: 'Файл `Model.jsx` — React-компонент с `useGLTF`, где модель разложена на меши по `nodes` и `materials`, и сжатую копию `model-transformed.glb` (draco, сжатие и уменьшение текстур, слияние мешей), которую компонент и загружает', correct: true, explain: 'Так описано в README gltfjsx: компонент строится по виртуальному графу объектов и материалов (пустые группы убираются), а флаг `--transform` оптимизирует сам файл для веба.' },
    { text: 'Конвертирует `.glb` в `.gltf` с отдельными текстурами', explain: 'Конвертации формата нет: на выходе — компонент и оптимизированный `.glb`.' },
    { text: 'Запускает модель в браузере и показывает превью', explain: 'gltfjsx — консольная утилита, превью не показывает.' },
    { text: 'Делает `useGLTF` синхронным и убирает `Suspense`', explain: 'Загрузка по-прежнему асинхронна, `Suspense` нужен как и раньше.' },
  ],
});
