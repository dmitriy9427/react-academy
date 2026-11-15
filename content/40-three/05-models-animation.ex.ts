import { exercise, playground, predict, quiz } from '../../src/data/types';

// ───────────────────────── квизы и предсказание ─────────────────────────

export const compressQuiz = quiz({
  id: 'three-gltf-compress-quiz',
  level: 'M',
  question: 'Модель весит 18 МБ: 3 МБ геометрии и 15 МБ текстур (PNG). Что даст самый заметный эффект и за что придётся платить?',
  options: [
    { text: 'Перевести текстуры в KTX2 (Basis): они уменьшатся и в загрузке, и в видеопамяти; цена — подключить `KTX2Loader` и перекодировать картинки', correct: true, explain: 'Основной вес здесь — текстуры (15 из 18 МБ). KTX2 остаётся сжатым и в видеопамяти (видеокарта читает его в таком виде), поэтому выигрыш двойной. Draco и meshopt трогают только геометрию.' },
    { text: 'Сжать геометрию Draco: она станет в несколько раз меньше', explain: 'Геометрии всего 3 МБ из 18: даже сжатие в 5 раз сэкономит около 2.4 МБ. К тому же Draco заставляет браузер распаковывать вершины на процессоре (нужен декодер), то есть платить временем.' },
    { text: 'Включить gzip на сервере — и всё', explain: 'gzip поможет файлу `.glb` в пути по сети, но PNG/JPEG внутри уже сжаты и почти не уменьшатся, а в видеопамяти текстура всё равно разворачивается в `ширина · высота · 4` байт.' },
    { text: 'Ничего не делать: `GLTFLoader` сам оптимизирует модель при загрузке', explain: '`GLTFLoader` только читает файл и собирает сцену, оптимизацией он не занимается. Её делают заранее, в конвейере ассетов (например, `gltf-transform`).' },
  ],
});

export const cloneQuiz = quiz({
  id: 'three-gltf-clone-quiz',
  level: 'M',
  question: 'Загрузили модель персонажа со скелетом и сделали `const copy = gltf.scene.clone()`, добавили в сцену и запустили анимацию на `copy` через `new AnimationMixer(copy)`. Что увидим?',
  options: [
    { text: 'Анимация «не доезжает» до копии: её меш привязан к костям оригинала, и двигаться будет то, что привязано к костям оригинала', correct: true, explain: 'Обычный `clone()` копирует дерево узлов, но `SkinnedMesh.skeleton` у копии остаётся тем же объектом, который ссылается на кости исходного дерева (запуском проверено: `copy…skeleton === original…skeleton`). Микшер двигает кости копии, а меш читает кости оригинала.' },
    { text: 'Всё работает: `clone()` рекурсивно копирует и скелет', explain: '`Object3D.clone` не знает про связь меша и костей, поэтому скелет не копируется. Для этого есть `SkeletonUtils.clone` из `three/addons/utils/SkeletonUtils.js`.' },
    { text: 'Бросится исключение: клонировать модель со скелетом нельзя', explain: 'Исключения не будет, что и коварно: сцена работает, просто выглядит неверно.' },
    { text: 'Копия будет в T-позе, потому что клонируются без анимаций', explain: 'Анимации (`AnimationClip`) вообще не лежат в узлах: они приходят отдельным списком `gltf.animations` и годятся для любой копии.' },
  ],
});

export const fadeQuiz = quiz({
  id: 'three-gltf-fade-quiz',
  level: 'M',
  question: 'Персонаж идёт (`walk`), вы вызвали `walk.crossFadeTo(run, 1)`. Через 0.2 с, пока переход не закончился, вызвали `walk.crossFadeTo(idle, 1)`. Что делает three со старым весом `walk`?',
  options: [
    { text: 'Вес `walk` снова начинает падать с 1, то есть может скачком вырасти (например, с 0.8 до 1)', correct: true, explain: '`fadeOut` всегда планирует затухание «с 1 до 0», а не «с текущего значения до 0». Запуском проверено: у прерванного перехода вес 0.5 за один кадр прыгает до 0.9. Поэтому для прерываемых переходов веса часто ведут сами.' },
    { text: 'Продолжает падать плавно с текущего значения', explain: 'Было бы удобно, но three так не делает: затухание всегда начинается с 1.' },
    { text: 'Сразу становится 0', explain: 'Нет, затухание плавное, но оно начинается с 1, а не с текущего значения.' },
    { text: 'Бросается ошибка: действие уже затухает', explain: 'Ошибок нет: новое затухание просто заменяет прежнее расписание.' },
  ],
});

export const glbPredict = predict({
  id: 'three-gltf-glb-predict',
  level: 'M',
  code: `// Первые 20 байт файла .glb: заголовок и начало первого куска.
const buf = new ArrayBuffer(20);
const v = new DataView(buf);
v.setUint32(0, 0x46546c67, true);   // «magic»
v.setUint32(4, 2, true);            // версия
v.setUint32(8, 2048, true);         // длина всего файла
v.setUint32(12, 1000, true);        // длина первого куска
v.setUint32(16, 0x4e4f534a, true);  // тип первого куска

const text = (offset) => String.fromCharCode(...new Uint8Array(buf, offset, 4));
console.log(text(0));                          // 1) первые 4 байта как буквы
console.log(v.getUint32(4, true));             // 2)
console.log(text(16));                         // 3) тип куска
console.log(new Uint8Array(buf, 0, 4).join(' ')); // 4) те же 4 байта как числа`,
  expected: ['glTF', '2', 'JSON', '103 108 84 70'],
});

// ───────────────────────── песочница ─────────────────────────

export const mixerDemo = playground({
  id: 'three-gltf-mixer-demo',
  env: 'react',
  title: 'Существо с тремя анимациями: переходы, веса и прерванный crossFadeTo',
  code: `
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

// Модель «собрана руками»: узлы с именами, как их дал бы GLTFLoader. Анимации — AnimationClip с дорожками.
function buildCreature() {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: '#7dd3fc', roughness: 0.5 });
  const dark = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7 });
  const body = new THREE.Group(); body.name = 'Body'; body.position.y = 1.2;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1, 0.5), mat); body.add(torso);
  const head = new THREE.Group(); head.name = 'Head'; head.position.y = 0.8;
  head.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), mat)); body.add(head);
  for (const [name, x] of [['Leg_L', -0.25], ['Leg_R', 0.25]]) {
    const leg = new THREE.Group(); leg.name = name; leg.position.set(x, -0.5, 0);   // шарнир на бедре
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.3), dark); m.position.y = -0.45; leg.add(m);
    body.add(leg);
  }
  root.add(body);
  return root;
}

const track = (name, times, values) => new THREE.NumberKeyframeTrack(name, times, values);
function swing(duration, amp, bob, lean) {
  const h = duration / 2;
  return new THREE.AnimationClip('', duration, [
    track('Leg_L.rotation[x]', [0, h, duration], [amp, -amp, amp]),
    track('Leg_R.rotation[x]', [0, h, duration], [-amp, amp, -amp]),
    track('Body.position[y]', [0, h / 2, h, h * 1.5, duration], [1.2, 1.2 + bob, 1.2, 1.2 + bob, 1.2]),
    track('Body.rotation[x]', [0, duration], [lean, lean]),
  ]);
}
const CLIPS = { idle: swing(2, 0.02, 0.03, 0), walk: swing(1, 0.6, 0.08, 0.05), run: swing(0.5, 1.0, 0.15, 0.3) };
for (const [n, c] of Object.entries(CLIPS)) c.name = n;
const NAMES = Object.keys(CLIPS);

export default function App() {
  const host = useRef(null);
  const out = useRef(null);
  const api = useRef({});
  const [mode, setMode] = useState('own');
  const [fade, setFade] = useState(1);
  const [cur, setCur] = useState('idle');
  api.current.mode = mode;
  api.current.fade = fade;

  useEffect(() => {
    const el = host.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1020');
    scene.add(new THREE.HemisphereLight('#ffffff', '#223', 1.6));
    const sun = new THREE.DirectionalLight('#ffffff', 2.5); sun.position.set(3, 5, 4); scene.add(sun);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshStandardMaterial({ color: '#1e293b' }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
    camera.position.set(0, 1.8, 5); camera.lookAt(0, 1.1, 0);

    const model = buildCreature();
    scene.add(model);
    const mixer = new THREE.AnimationMixer(model);
    const actions = Object.fromEntries(NAMES.map((n) => [n, mixer.clipAction(CLIPS[n])]));
    const w = { idle: 1, walk: 0, run: 0 };     // «свои» веса
    let target = 'idle';
    let speed = 1;                              // доля веса в секунду
    let current = 'idle';
    for (const n of NAMES) { actions[n].setEffectiveWeight(w[n]); actions[n].play(); }

    api.current.go = (name) => {
      if (name === current) return;
      const from = current;
      current = name;
      target = name;
      speed = 1 / Math.max(api.current.fade, 0.01);
      if (api.current.mode === 'three') {
        // «как в документации»: целевое действие надо запустить самому, затем crossFadeTo
        actions[name].reset().setEffectiveWeight(1).play();   // fadeIn умножает на weight: если там 0, перехода не будет
        actions[from].crossFadeTo(actions[name], api.current.fade, false);
      }
      setCur(name);
    };
    api.current.setMode = (m) => {
      // при смене режима начинаем с чистого листа: текущее состояние — полный вес
      for (const n of NAMES) {
        actions[n].stopFading(); actions[n].stopWarping(); actions[n].enabled = true;
        if (m === 'own') { w[n] = n === current ? 1 : 0; actions[n].setEffectiveWeight(w[n]); actions[n].play(); }
        else { actions[n].setEffectiveWeight(1); if (n === current) actions[n].play(); else actions[n].stop(); }
      }
    };

    const fit = () => {
      const W = el.clientWidth, H = el.clientHeight;
      if (!W || !H) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(W, H, false);
      camera.aspect = W / H; camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(fit); ro.observe(el); fit();

    const timer = new THREE.Timer();
    renderer.setAnimationLoop((t) => {
      timer.update(t);
      const dt = Math.min(timer.getDelta(), 0.1);
      if (api.current.mode === 'own') {
        // веса ведём сами: цель растёт, остальные сжимаются пропорционально, сумма всегда 1
        const wt = Math.min(1, w[target] + dt * speed);
        const others = NAMES.filter((n) => n !== target);
        const S = others.reduce((s, n) => s + w[n], 0);
        w[target] = wt;
        for (const n of others) w[n] = S > 0 ? (w[n] * (1 - wt)) / S : 0;
        for (const n of NAMES) actions[n].setEffectiveWeight(w[n]);
      }
      mixer.update(dt);
      renderer.render(scene, camera);
      if (out.current) {
        out.current.textContent = NAMES.map((n) => n.padEnd(5) + ' ' + actions[n].getEffectiveWeight().toFixed(2) + ' ' + '█'.repeat(Math.round(actions[n].getEffectiveWeight() * 20))).join('\\n');
      }
    });
    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      mixer.stopAllAction();
      model.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
      floor.geometry.dispose(); floor.material.dispose();
      renderer.dispose();
      el.removeChild(renderer.domElement);
    };
  }, []);

  const row = { display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginTop: 6, fontSize: 14 };
  return (
    <div style={{ fontFamily: 'sans-serif' }}>
      <div ref={host} style={{ height: 300 }} />
      <div style={row}>
        {NAMES.map((n) => (
          <button key={n} onClick={() => api.current.go(n)} style={{ fontWeight: cur === n ? 700 : 400 }}>{n}</button>
        ))}
        <label>fade {fade.toFixed(1)} с{' '}
          <input type="range" min="0.2" max="2" step="0.1" value={fade} onChange={(e) => setFade(+e.target.value)} />
        </label>
        <label>переход{' '}
          <select value={mode} onChange={(e) => { setMode(e.target.value); api.current.mode = e.target.value; api.current.setMode(e.target.value); }}>
            <option value="own">свои веса (из задачи)</option>
            <option value="three">crossFadeTo</option>
          </select>
        </label>
      </div>
      <pre ref={out} style={{ margin: '6px 0 0', fontSize: 13 }} />
      <div style={{ fontSize: 13, opacity: 0.8 }}>Попробуй: в режиме crossFadeTo нажми walk, через 0.3 с нажми run — вес walk подпрыгнет.</div>
    </div>
  );
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const findNode = exercise({
  id: 'three-gltf-find-node',
  title: 'Найти узел по имени из Blender',
  level: 'J',
  env: 'react',
  starter: `
import * as THREE from 'three';

// findNode(root, name) -> первый узел с таким именем или null.
// GLTFLoader «чистит» имена: пробелы превращает в «_», а символы [ ] . : / выбрасывает
// (иначе имя нельзя использовать в дорожке анимации «Узел.свойство»). В Blender кость могла называться "Left Arm.001",
// а в three она будет "Left_Arm001". Функция получает ИМЯ ИЗ BLENDER и должна найти узел в загруженной сцене.
// Подсказка: THREE.PropertyBinding.sanitizeNodeName(name) делает ровно такую очистку.
export function findNode(root, name) {
  return null;
}

// meshNames(root) -> отсортированный по алфавиту список имён всех мешей в дереве (isMesh), без повторов и без пустых имён.
export function meshNames(root) {
  return [];
}
`,
  solution: `
import * as THREE from 'three';

export function findNode(root, name) {
  return root.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(name)) || null;
}

export function meshNames(root) {
  const names = new Set();
  root.traverse((o) => {
    if (o.isMesh && o.name) names.add(o.name);
  });
  return [...names].sort();
}
`,
  tests: `
const tree = () => {
  const root = new THREE.Group();
  root.name = 'Scene';
  const arm = new THREE.Object3D();
  arm.name = 'Left_Arm001';
  const hand = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  hand.name = 'Hand';
  arm.add(hand);
  const body = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  body.name = 'Body';
  const body2 = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  body2.name = 'Body';
  const anon = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  root.add(arm, body, body2, anon);
  return { root, arm, hand, body };
};

it('находит узел по простому имени, в том числе вложенный', () => {
  const { root, hand } = tree();
  expect(findNode(root, 'Hand')).toBe(hand);
});
it('имя из Blender с пробелом и точкой находит очищенный узел', () => {
  const { root, arm } = tree();
  expect(findNode(root, 'Left Arm.001')).toBe(arm);
});
it('возвращает null, если узла нет (а не undefined)', () => {
  const { root } = tree();
  expect(findNode(root, 'Nope')).toBeNull();
});
it('при повторе имён берёт первый в обходе в глубину', () => {
  const { root, body } = tree();
  expect(findNode(root, 'Body')).toBe(body);
});
it('сам корень тоже ищется', () => {
  const { root } = tree();
  expect(findNode(root, 'Scene')).toBe(root);
});
it('meshNames: отсортировано, без повторов и пустых имён, только меши', () => {
  const { root } = tree();
  expect(meshNames(root)).toEqual(['Body', 'Hand']);
});
`,
  hints: [
    'У каждого `Object3D` есть `getObjectByName(name)` — обходит дерево в глубину, проверяя и сам узел.',
    'Перед поиском пропусти имя через `THREE.PropertyBinding.sanitizeNodeName`; результат `undefined` замени на `null`.',
    'Для `meshNames` обойди дерево `root.traverse`, собери имена в `Set` (повторы уйдут сами), потом `[...set].sort()`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Откуда расхождение имён', text: 'Дорожка анимации называется `Узел.свойство[индекс]`. Если в имени узла есть точка или скобка, дорожку нельзя разобрать. Поэтому `GLTFLoader` чистит имена: пробелы → `_`, символы `[ ] . : /` убирает. Имя в Blender и имя в three после этого отличаются.' },
      { title: 'Очищаем запрос тем же способом', text: 'Не нужно угадывать правила: `THREE.PropertyBinding.sanitizeNodeName` — та самая функция, которую использует загрузчик.', code: `const clean = THREE.PropertyBinding.sanitizeNodeName(name);` },
      { title: 'Поиск и список мешей', text: '`getObjectByName` ищет в глубину, сначала проверяя сам узел. Список мешей собираем `traverse` и `Set`, чтобы не получить дубликаты.', code: `root.traverse((o) => { if (o.isMesh && o.name) names.add(o.name); });` },
    ],
    mistakes: [
      'Искать по сырому имени из Blender: `"Left Arm.001"` в three не найдётся.',
      'Вернуть `undefined` вместо `null` (контракт — `null`).',
      'Забыть `Set` и получить в списке дубликаты, когда у разных мешей одно имя.',
    ],
  },
});

export const readAccessor = exercise({
  id: 'three-gltf-read-accessor',
  title: 'Прочитать данные по accessor из glTF',
  level: 'M',
  starter: `
// Данные glTF лежат в двоичном буфере, а JSON описывает, как их читать:
//   buffers[i]       — ArrayBuffer (мы получаем их готовыми в массиве buffers)
//   bufferViews[i]   — { buffer, byteOffset = 0, byteLength, byteStride? } — кусок буфера
//   accessors[i]     — { bufferView, byteOffset = 0, componentType, normalized = false, count, type }
//
// componentType: 5120 BYTE (Int8), 5121 UNSIGNED_BYTE (Uint8), 5122 SHORT (Int16), 5123 UNSIGNED_SHORT (Uint16),
//                5125 UNSIGNED_INT (Uint32), 5126 FLOAT (Float32).  Все числа — little-endian.
// type: 'SCALAR' = 1 число, 'VEC2' = 2, 'VEC3' = 3, 'VEC4' = 4, 'MAT4' = 16.
//
// readAccessor(json, buffers, index) -> массив из count элементов:
//   для SCALAR — просто числа, для остальных — массивы чисел ([x, y, z] и т. п.).
//   Элемент i начинается с байта:  bufferView.byteOffset + accessor.byteOffset + i * шаг,
//   где шаг = bufferView.byteStride, если он задан, иначе размер элемента (число компонент · размер компоненты).
//   Если normalized === true, целые переводятся в дробные: Uint8 / 255, Uint16 / 65535,
//   Int8 → max(v / 127, -1), Int16 → max(v / 32767, -1). Флоаты и ненормализованные целые — как есть.
export function readAccessor(json, buffers, index) {
  return [];
}
`,
  solution: `
const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const TYPES = {
  5120: { size: 1, get: (v, o) => v.getInt8(o), norm: (x) => Math.max(x / 127, -1) },
  5121: { size: 1, get: (v, o) => v.getUint8(o), norm: (x) => x / 255 },
  5122: { size: 2, get: (v, o) => v.getInt16(o, true), norm: (x) => Math.max(x / 32767, -1) },
  5123: { size: 2, get: (v, o) => v.getUint16(o, true), norm: (x) => x / 65535 },
  5125: { size: 4, get: (v, o) => v.getUint32(o, true), norm: (x) => x },
  5126: { size: 4, get: (v, o) => v.getFloat32(o, true), norm: (x) => x },
};

function readAccessor(json, buffers, index) {
  const acc = json.accessors[index];
  const view = json.bufferViews[acc.bufferView];
  const type = TYPES[acc.componentType];
  const n = COMPONENTS[acc.type];
  const dv = new DataView(buffers[view.buffer]);
  const stride = view.byteStride || n * type.size;
  const base = (view.byteOffset || 0) + (acc.byteOffset || 0);
  const out = [];
  for (let i = 0; i < acc.count; i++) {
    const item = [];
    for (let c = 0; c < n; c++) {
      const x = type.get(dv, base + i * stride + c * type.size);
      item.push(acc.normalized ? type.norm(x) : x);
    }
    out.push(n === 1 ? item[0] : item);
  }
  return out;
}
`,
  tests: `
// Собираем буфер: сначала 3 вершины (VEC3 float), потом индексы (Uint16), потом цвета (VEC4 Uint8, нормализованные),
// потом перемежающиеся данные: позиция VEC2 float + uv VEC2 float в одном bufferView со stride 16.
function build() {
  const bytes = 36 + 6 + 2 /* добивка до 4 */ + 8 + 32;
  const buf = new ArrayBuffer(bytes);
  const dv = new DataView(buf);
  [0, 0, 0, 1, 0, 0, 0, 1, 0].forEach((x, i) => dv.setFloat32(i * 4, x, true));
  [0, 1, 2].forEach((x, i) => dv.setUint16(36 + i * 2, x, true));
  [255, 0, 0, 255, 0, 128, 255, 51].forEach((x, i) => dv.setUint8(44 + i, x));
  // перемежающиеся: две вершины, у каждой (x, y, u, v)
  [10, 20, 0.5, 0.25, 30, 40, 1, 0.75].forEach((x, i) => dv.setFloat32(52 + i * 4, x, true));
  const json = {
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 6 },
      { buffer: 0, byteOffset: 44, byteLength: 8 },
      { buffer: 0, byteOffset: 52, byteLength: 32, byteStride: 16 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5123, count: 3, type: 'SCALAR' },
      { bufferView: 2, componentType: 5121, normalized: true, count: 2, type: 'VEC4' },
      { bufferView: 3, componentType: 5126, count: 2, type: 'VEC2' },
      { bufferView: 3, byteOffset: 8, componentType: 5126, count: 2, type: 'VEC2' },
      { bufferView: 2, componentType: 5121, count: 2, type: 'VEC4' },
    ],
  };
  return { json, buffers: [buf] };
}

it('VEC3 float: позиции', () => {
  const { json, buffers } = build();
  expect(readAccessor(json, buffers, 0)).toEqual([[0, 0, 0], [1, 0, 0], [0, 1, 0]]);
});
it('SCALAR Uint16: индексы — просто числа, а не массивы', () => {
  const { json, buffers } = build();
  expect(readAccessor(json, buffers, 1)).toEqual([0, 1, 2]);
});
it('нормализованный Uint8: делится на 255', () => {
  const { json, buffers } = build();
  const c = readAccessor(json, buffers, 2);
  expect(c[0]).toEqual([1, 0, 0, 1]);
  expect(c[1][0]).toBeCloseTo(0, 5);
  expect(c[1][1]).toBeCloseTo(128 / 255, 5);
  expect(c[1][3]).toBeCloseTo(0.2, 5);
});
it('без normalized целые остаются целыми', () => {
  const { json, buffers } = build();
  expect(readAccessor(json, buffers, 5)).toEqual([[255, 0, 0, 255], [0, 128, 255, 51]]);
});
it('byteStride: берётся каждый 16-й байт, а не плотная упаковка', () => {
  const { json, buffers } = build();
  expect(readAccessor(json, buffers, 3)).toEqual([[10, 20], [30, 40]]);
});
it('byteOffset аккессора добавляется к byteOffset bufferView (uv внутри того же stride)', () => {
  const { json, buffers } = build();
  expect(readAccessor(json, buffers, 4)).toEqual([[0.5, 0.25], [1, 0.75]]);
});
it('нормализованные знаковые: -128 → -1, 127 → 1, 0 → 0', () => {
  const buf = new ArrayBuffer(4);
  const dv = new DataView(buf);
  dv.setInt8(0, -128); dv.setInt8(1, 127); dv.setInt8(2, 0); dv.setInt8(3, -64);
  const json = { bufferViews: [{ buffer: 0, byteLength: 4 }], accessors: [{ bufferView: 0, componentType: 5120, normalized: true, count: 4, type: 'SCALAR' }] };
  const r = readAccessor(json, [buf], 0);
  expect(r[0]).toBe(-1);
  expect(r[1]).toBe(1);
  expect(r[2]).toBe(0);
  expect(r[3]).toBeCloseTo(-64 / 127, 5);
});
it('Int16 нормализованный и Uint32 без нормализации (little-endian)', () => {
  const buf = new ArrayBuffer(12);
  const dv = new DataView(buf);
  dv.setInt16(0, -32768, true); dv.setInt16(2, 16384, true);
  dv.setUint32(4, 70000, true); dv.setUint32(8, 1, true);
  const json = {
    bufferViews: [{ buffer: 0, byteLength: 4 }, { buffer: 0, byteOffset: 4, byteLength: 8 }],
    accessors: [
      { bufferView: 0, componentType: 5122, normalized: true, count: 2, type: 'SCALAR' },
      { bufferView: 1, componentType: 5125, count: 2, type: 'SCALAR' },
    ],
  };
  const a = readAccessor(json, [buf], 0);
  expect(a[0]).toBe(-1);
  expect(a[1]).toBeCloseTo(16384 / 32767, 6);
  expect(readAccessor(json, [buf], 1)).toEqual([70000, 1]);
});
it('Uint16 нормализованный и порядок байтов little-endian', () => {
  const buf = new Uint8Array([0xff, 0xff, 0x00, 0x80]).buffer;   // 65535 и 0x8000 = 32768
  const json = { bufferViews: [{ buffer: 0, byteLength: 4 }], accessors: [{ bufferView: 0, componentType: 5123, normalized: true, count: 2, type: 'SCALAR' }] };
  const r = readAccessor(json, [buf], 0);
  expect(r[0]).toBe(1);
  expect(r[1]).toBeCloseTo(32768 / 65535, 6);
});
`,
  hints: [
    'Начало данных: `(bufferView.byteOffset || 0) + (accessor.byteOffset || 0)`. Элемент `i` сдвинут ещё на `i * шаг`.',
    'Шаг — `bufferView.byteStride`, если он есть; иначе `число компонент * размер компоненты`. Компонента `c` внутри элемента — ещё `c * размер компоненты`.',
    'Читай через `new DataView(buffers[view.buffer])` с `true` (little-endian). Нормализуй только если `accessor.normalized`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Три уровня описания', text: 'Буфер — просто байты. `bufferView` вырезает из него кусок (откуда и сколько). `accessor` говорит, как читать этот кусок: тип числа, сколько чисел на элемент и сколько элементов.' },
      { title: 'Где лежит элемент i', text: 'Адрес первого байта: `base + i * stride`, где `base` — сумма двух смещений. Если у `bufferView` нет `byteStride`, данные идут плотно и шаг равен размеру элемента (для VEC3 float это 3 · 4 = 12 байт).', code: `const stride = view.byteStride || n * type.size;
const base = (view.byteOffset || 0) + (acc.byteOffset || 0);` },
      { title: 'Чтение и нормализация', text: 'Компоненту читаем `DataView`-методом нужного типа, обязательно little-endian. Если `normalized`, делим на максимум типа (255 для Uint8), знаковые ещё подрезаем снизу до −1.', code: `const x = type.get(dv, base + i * stride + c * type.size);
item.push(acc.normalized ? type.norm(x) : x);` },
    ],
    mistakes: [
      'Забыть `true` у `getFloat32`/`getUint16`: порядок байтов по умолчанию в `DataView` — big-endian, числа получатся мусорными.',
      'Игнорировать `byteStride`: перемежающиеся атрибуты (позиция+uv) прочитаются со сдвигом.',
      'Нормализовать всегда: индексы и ненормализованные целые должны остаться целыми.',
    ],
  },
});

export const playerBug = exercise({
  id: 'three-gltf-player-bug',
  title: '🐞 Проигрыватель, который не играет',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import * as THREE from 'three';

// createPlayer(model, clip, once = false) -> { action, tick(now) }
//   tick(now) вызывают в каждом кадре; now — время кадра в СЕКУНДАХ от старта страницы (как у THREE.Timer).
//   Первый tick только запоминает время (delta = 0), дальше микшер двигается на разницу между кадрами.
//   once = true: клип играет один раз и ОСТАЁТСЯ на последнем кадре.
// В коде три ошибки: персонаж не двигается, ускоряется всё быстрее, а в режиме once после конца возвращается в исходную позу.
export function createPlayer(model, clip, once = false) {
  const mixer = new THREE.AnimationMixer(model);
  const action = mixer.clipAction(clip);
  if (once) action.setLoop(THREE.LoopOnce, 1);
  return {
    action,
    tick(now) {
      mixer.update(now);
    },
  };
}
`,
  solution: `
import * as THREE from 'three';

export function createPlayer(model, clip, once = false) {
  const mixer = new THREE.AnimationMixer(model);
  const action = mixer.clipAction(clip);
  if (once) {
    action.setLoop(THREE.LoopOnce, 1);
    action.clampWhenFinished = true;
  }
  action.play();
  let last = null;
  return {
    action,
    tick(now) {
      const delta = last === null ? 0 : now - last;
      last = now;
      mixer.update(delta);
    },
  };
}
`,
  tests: `
const make = () => {
  const model = new THREE.Group();
  const arm = new THREE.Object3D();
  arm.name = 'Arm';
  model.add(arm);
  const clip = new THREE.AnimationClip('lift', 2, [new THREE.NumberKeyframeTrack('Arm.position[y]', [0, 2], [0, 4])]);
  return { model, arm, clip };
};

it('после первого tick поза ещё начальная, время клипа 0', () => {
  const { model, clip } = make();
  const p = createPlayer(model, clip);
  p.tick(100);
  expect(p.action.time).toBe(0);
});
it('клип двигает узел: через 0.5 с поза на четверти пути', () => {
  const { model, arm, clip } = make();
  const p = createPlayer(model, clip);
  p.tick(100);
  p.tick(100.5);
  expect(arm.position.y).toBeCloseTo(1, 5);
});
it('движение зависит от разницы между кадрами, а не от абсолютного времени', () => {
  const { model, arm, clip } = make();
  const p = createPlayer(model, clip);
  p.tick(10);
  p.tick(10.5);
  p.tick(11);
  expect(p.action.time).toBeCloseTo(1, 5);
  expect(arm.position.y).toBeCloseTo(2, 5);
});
it('по умолчанию клип зациклен: через 2.5 с — на 0.5 с клипа', () => {
  const { model, clip } = make();
  const p = createPlayer(model, clip);
  p.tick(0);
  p.tick(2.5);
  expect(p.action.time).toBeCloseTo(0.5, 5);
});
it('once: после конца остаётся на последнем кадре', () => {
  const { model, arm, clip } = make();
  const p = createPlayer(model, clip, true);
  p.tick(0);
  p.tick(1);
  p.tick(5);
  expect(arm.position.y).toBeCloseTo(4, 5);
  expect(p.action.time).toBeCloseTo(2, 5);
});
it('once: до конца клип проигрывается как обычно', () => {
  const { model, arm, clip } = make();
  const p = createPlayer(model, clip, true);
  p.tick(0);
  p.tick(1);
  expect(arm.position.y).toBeCloseTo(2, 5);
});
`,
  hints: [
    'Действие, созданное `clipAction`, само не стартует. Что нужно вызвать?',
    '`mixer.update(deltaSeconds)` ждёт **разницу** времени между кадрами. Запомни прошлое `now` и передавай `now - last` (на первом кадре — 0).',
    'Для `LoopOnce` после конца действие выключается и поза возвращается к исходной. Чтобы остаться на последнем кадре, нужно `action.clampWhenFinished = true`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Ошибка 1: нет play()', text: '`mixer.clipAction(clip)` только создаёт действие. Пока не вызван `action.play()`, оно не работает и узлы не двигаются.' },
      { title: 'Ошибка 2: update(now)', text: '`mixer.update` принимает **сколько секунд прошло**, а не текущее время. Если передавать время кадра, анимация получает 100 с, потом 100.5 с и т. д. и убегает всё быстрее. Нужна разница с прошлым кадром.', code: `const delta = last === null ? 0 : now - last;
last = now;
mixer.update(delta);` },
      { title: 'Ошибка 3: clampWhenFinished', text: 'По умолчанию, когда `LoopOnce` закончился, действие выключается, и микшер возвращает узлы в позу, которая была до анимации. `clampWhenFinished = true` оставляет последний кадр.', code: `action.setLoop(THREE.LoopOnce, 1);
action.clampWhenFinished = true;` },
    ],
    mistakes: [
      'Считать `LoopOnce` достаточным: без `clampWhenFinished` персонаж «отпрыгивает» в начальную позу.',
      'Передавать в `update` время кадра из `requestAnimationFrame` (это миллисекунды от старта страницы) вместо разницы в секундах.',
      'Передавать в `update` время в миллисекундах: `mixer.update` ждёт секунды.',
    ],
  },
});

export const animationStates = exercise({
  id: 'three-gltf-animation-states',
  title: '🔧 Машина состояний анимаций с плавными переходами',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// createAnimationStates(model, clips, options) — «автомат» поверх AnimationMixer.
//   clips   — объект { имя: AnimationClip }, например { idle, walk, run }
//   options — { initial?: имя (по умолчанию первое), fade?: секунд (по умолчанию 0.3),
//               transitions?: { имя: [куда можно перейти] } (если не задан — можно всюду) }
//
// Возвращает объект:
//   play(name, fade?) -> boolean   начать переход к состоянию name за fade секунд.
//                                   false (и ничего не меняется), если name — уже текущее состояние
//                                   или переход запрещён в transitions; неизвестное имя — throw new Error.
//   update(dt)                      вызывать в каждом кадре: сдвинуть веса, затем mixer.update(dt)
//   get current()                   имя целевого состояния
//   weights()                       { имя: текущий эффективный вес } для всех состояний
//
// Правила весов (мы ведём их САМИ, не через crossFadeTo — у него «прыгает» вес при прерванном переходе):
//   • сумма весов всегда 1; в начале у initial вес 1, у остальных 0;
//   • вес целевого состояния растёт на dt / fade за кадр, но не выше 1;
//   • остальные веса уменьшаются пропорционально так, чтобы сумма осталась 1
//     (прерванный переход продолжается плавно, без скачков);
//   • fade <= 0 — переключение мгновенное.
// Все действия запускаются сразу (action.play()), вес задаётся action.setEffectiveWeight(w).
export function createAnimationStates(model, clips, options = {}) {
  return null;
}
`,
  solution: `
import * as THREE from 'three';

export function createAnimationStates(model, clips, options = {}) {
  const names = Object.keys(clips);
  const mixer = new THREE.AnimationMixer(model);
  const actions = {};
  const w = {};
  let current = options.initial || names[0];
  let fade = options.fade ?? 0.3;
  for (const n of names) {
    actions[n] = mixer.clipAction(clips[n]);
    w[n] = n === current ? 1 : 0;
    actions[n].setEffectiveWeight(w[n]);
    actions[n].play();
  }

  const apply = () => {
    for (const n of names) actions[n].setEffectiveWeight(w[n]);
  };

  return {
    play(name, f) {
      if (!clips[name]) throw new Error('Неизвестное состояние: ' + name);
      if (name === current) return false;
      if (options.transitions && !(options.transitions[current] || []).includes(name)) return false;
      current = name;
      fade = f ?? options.fade ?? 0.3;
      if (fade <= 0) {
        for (const n of names) w[n] = n === name ? 1 : 0;
        apply();
      }
      return true;
    },
    update(dt) {
      const wt = fade > 0 ? Math.min(1, w[current] + dt / fade) : 1;
      const others = names.filter((n) => n !== current);
      const S = others.reduce((s, n) => s + w[n], 0);
      w[current] = wt;
      for (const n of others) w[n] = S > 0 ? (w[n] * (1 - wt)) / S : 0;
      apply();
      mixer.update(dt);
    },
    get current() {
      return current;
    },
    weights() {
      return Object.fromEntries(names.map((n) => [n, actions[n].getEffectiveWeight()]));
    },
  };
}
`,
  tests: `
// Каждый клип держит узел Leg на своём значении x: поза = сумма (вес · значение).
const VALUE = { idle: 10, walk: 20, run: 30 };
const make = (opts) => {
  const model = new THREE.Group();
  const leg = new THREE.Object3D();
  leg.name = 'Leg';
  model.add(leg);
  const clips = {};
  for (const n of Object.keys(VALUE)) {
    clips[n] = new THREE.AnimationClip(n, 1, [new THREE.NumberKeyframeTrack('Leg.position[x]', [0, 1], [VALUE[n], VALUE[n]])]);
  }
  const st = createAnimationStates(model, clips, opts);
  return { st, leg };
};
const sum = (w) => w.idle + w.walk + w.run;

it('в начале вес 1 у первого состояния, поза — его значение', () => {
  const { st, leg } = make();
  st.update(0);
  expect(st.current).toBe('idle');
  expect(st.weights()).toEqual({ idle: 1, walk: 0, run: 0 });
  expect(leg.position.x).toBeCloseTo(10, 4);
});
it('initial задаёт стартовое состояние', () => {
  const { st, leg } = make({ initial: 'walk' });
  st.update(0);
  expect(st.current).toBe('walk');
  expect(leg.position.x).toBeCloseTo(20, 4);
});
it('переход: вес растёт линейно за fade секунд, сумма всегда 1', () => {
  const { st, leg } = make();
  expect(st.play('walk', 1)).toBe(true);
  expect(st.current).toBe('walk');
  st.update(0.25);
  let w = st.weights();
  expect(w.walk).toBeCloseTo(0.25, 4);
  expect(w.idle).toBeCloseTo(0.75, 4);
  expect(leg.position.x).toBeCloseTo(12.5, 3);
  st.update(0.25);
  w = st.weights();
  expect(w.walk).toBeCloseTo(0.5, 4);
  expect(sum(w)).toBeCloseTo(1, 5);
  st.update(1);
  w = st.weights();
  expect(w.walk).toBeCloseTo(1, 5);
  expect(w.idle).toBeCloseTo(0, 5);
  expect(leg.position.x).toBeCloseTo(20, 3);
});
it('fade по умолчанию 0.3 с, а аргумент play его переопределяет', () => {
  const a = make();
  a.st.play('walk');
  a.st.update(0.3);
  expect(a.st.weights().walk).toBeCloseTo(1, 4);
  const b = make({ fade: 2 });
  b.st.play('walk');
  b.st.update(1);
  expect(b.st.weights().walk).toBeCloseTo(0.5, 4);
});
it('fade 0 — мгновенно', () => {
  const { st, leg } = make();
  st.play('run', 0);
  st.update(0);
  expect(st.weights().run).toBeCloseTo(1, 5);
  expect(leg.position.x).toBeCloseTo(30, 3);
});
it('прерванный переход идёт без скачков: вес walk не растёт при переходе к run', () => {
  const { st } = make();
  st.play('walk', 1);
  st.update(0.5);
  const before = st.weights();           // walk 0.5, idle 0.5
  st.play('run', 1);
  st.update(0.1);
  const w = st.weights();
  expect(w.run).toBeCloseTo(0.1, 4);
  expect(w.walk).toBeLessThanOrEqual(before.walk + 1e-9);
  expect(w.walk).toBeCloseTo(0.45, 4);
  expect(w.idle).toBeCloseTo(0.45, 4);
  expect(sum(w)).toBeCloseTo(1, 5);
});
it('сумма весов остаётся 1 на любой последовательности переходов', () => {
  const { st } = make();
  const seq = [['walk', 0.7], ['run', 0.4], ['idle', 1.2], ['run', 0.2]];
  for (const [name, f] of seq) {
    st.play(name, f);
    for (let i = 0; i < 7; i++) {
      st.update(0.05);
      expect(sum(st.weights())).toBeCloseTo(1, 5);
    }
  }
});
it('play текущего состояния — false и ничего не меняет', () => {
  const { st } = make();
  expect(st.play('idle')).toBe(false);
  st.update(0.1);
  expect(st.weights().idle).toBe(1);
});
it('transitions запрещают лишние переходы (idle → run нельзя)', () => {
  const { st } = make({ transitions: { idle: ['walk'], walk: ['idle', 'run'], run: ['walk'] } });
  expect(st.play('run')).toBe(false);
  expect(st.current).toBe('idle');
  expect(st.play('walk')).toBe(true);
  expect(st.play('run')).toBe(true);
});
it('неизвестное состояние — ошибка', () => {
  const { st } = make();
  expect(() => st.play('fly')).toThrow();
});
`,
  hints: [
    'Заведи объект весов `w` и держи его обновлённым сам; в конце каждого `update` отправляй их в `action.setEffectiveWeight(w[n])`, потом `mixer.update(dt)`.',
    'Шаг: `wt = min(1, w[current] + dt / fade)`. Сумма остальных весов `S` — чтобы сохранить итог 1, умножь каждый на `(1 − wt) / S` (если `S` равна 0, ставь 0).',
    'Все действия запусти один раз в начале (`play()`), потом только меняй веса. `play(name)` лишь меняет `current` и `fade` (и при `fade <= 0` сразу переписывает веса).',
  ],
  walkthrough: {
    steps: [
      { title: 'Вес — это просто число', text: 'Микшер умеет смешивать любое число действий: поза — взвешенное среднее поз всех действий. Значит, веса можно вести самим: достаточно следить, чтобы они в сумме давали 1.' },
      { title: 'Один кадр перехода', text: 'Целевому состоянию добавляем `dt / fade` (за `fade` секунд он дорастёт до 1). Остальные «уступают место» пропорционально: сохраняем их соотношение и подгоняем сумму под `1 − wt`. Так прерванный переход продолжается без скачков: старое состояние просто тает дальше.', code: `const wt = Math.min(1, w[current] + dt / fade);
const S = others.reduce((s, n) => s + w[n], 0);
for (const n of others) w[n] = S > 0 ? (w[n] * (1 - wt)) / S : 0;` },
      { title: 'Правила автомата', text: '`play` проверяет три вещи: состояние существует (иначе `throw`), оно не текущее, переход разрешён таблицей `transitions`. Если хоть что-то не так — `false` и никаких изменений. Мгновенное переключение (`fade <= 0`) переписывает веса сразу.' },
    ],
    mistakes: [
      'Использовать `crossFadeTo` для прерываемых переходов: вес прерванного действия скачком вырастает (затухание всегда начинается с 1).',
      'Уменьшать веса других на фиксированный шаг: сумма уходит от 1, и поза смешивается с исходной (T-позой).',
      'Забыть вызвать `mixer.update(dt)` после установки весов: поза не изменится.',
    ],
  },
});
