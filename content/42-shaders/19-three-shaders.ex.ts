import { exercise, playground, quiz } from '../../src/data/types';

export const prefixQuiz = quiz({
  id: 'three-sh-prefix-quiz',
  level: 'M',
  question: 'В `ShaderMaterial` вы написали вершинный шейдер и по привычке объявили в нём `attribute vec3 position;` и `uniform mat4 modelViewMatrix;`. Что будет?',
  code: `new THREE.ShaderMaterial({
  vertexShader: \`
    attribute vec3 position;
    uniform mat4 modelViewMatrix;
    uniform mat4 projectionMatrix;
    void main() {
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }\`,
  fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
});`,
  options: [
    { text: 'Шейдер не скомпилируется: эти имена уже объявлены в тексте, который Three дописывает перед вашим кодом', correct: true, explain: 'Перед вашим кодом Three вставляет «шапку»: `uniform mat4 modelViewMatrix;`, `uniform mat4 projectionMatrix;`, `attribute vec3 position;` и другие. Повторное объявление — ошибка компиляции (`redefinition`). Эти строки нужны только в `RawShaderMaterial`, где шапки нет.' },
    { text: 'Всё заработает: повторное объявление GLSL просто игнорирует', explain: 'GLSL не терпит повторных объявлений одной переменной в одной области видимости — компилятор остановится с ошибкой.' },
    { text: 'Заработает, но значения матриц возьмутся из вашего объявления и будут нулевыми', explain: 'Объявление ничего не «берёт»: значения записывает Three по имени uniform-а. А до этого дело вообще не дойдёт — шейдер не скомпилируется.' },
    { text: 'Three заметит дубликаты и вырежет их сам', explain: 'Three не разбирает ваш GLSL: он только склеивает строки и подставляет `#include <...>`. Дубликаты никто не вырезает.' },
  ],
});

export const replaceQuiz = quiz({
  id: 'three-sh-uniforms-replace-quiz',
  level: 'M',
  question: 'Материал уже нарисовали один раз. Потом в коде появилась строка `material.uniforms = { uTime: { value: 5 } };`. Что увидите на экране?',
  options: [
    { text: 'Скорее всего, ничего не изменится: рендерер запомнил старый объект uniforms при компиляции', correct: true, explain: 'При создании программы рендерер сохраняет ссылку на объект uniforms (`materialProperties.uniforms`) и дальше читает значения из него. Замена поля `material.uniforms` целиком этого не заметит. Правило: объект uniform-а создают один раз, а меняют его `.value`.' },
    { text: 'Шейдер перекомпилируется и подхватит новое значение', explain: 'Перекомпиляция запускается при смене `material.version` (`needsUpdate = true`) или ключа программы, а не при замене поля `uniforms`.' },
    { text: 'Three выбросит ошибку: поле `uniforms` только для чтения', explain: 'Поле обычное, присваивание проходит без ошибок — в этом и подвох: код выглядит рабочим, а эффекта нет.' },
    { text: 'Все остальные uniform-ы обнулятся, а `uTime` станет 5', explain: 'Рендерер продолжает читать старый объект, значения в нём не трогаются.' },
  ],
});

export const colorQuiz = quiz({
  id: 'three-sh-color-quiz',
  level: 'M',
  question: 'Куб с `MeshBasicMaterial({ color: "#ff8800" })` оранжевый, а плоскость с вашим `ShaderMaterial` и `uniform vec3 uColor` (в нём тот же `new THREE.Color("#ff8800")`) выглядит темнее и «грязнее». Почему?',
  code: `void main() {
  gl_FragColor = vec4(uColor, 1.0);
}`,
  options: [
    { text: '`THREE.Color` хранит цвет в линейном виде, а шейдер пишет его в экран без обратного перевода в sRGB', correct: true, explain: 'Из строки `"#ff8800"` Three переводит цвет в линейное пространство (`#808080` превращается в `r ≈ 0.216`). Встроенные материалы в конце шейдера вызывают `linearToOutputTexel` и возвращают sRGB. В вашем шейдере этого нет, и линейные числа попадают на экран как есть — получается тёмнее. Лечится строкой `#include <colorspace_fragment>` в конце фрагментного шейдера.' },
    { text: 'У `ShaderMaterial` по умолчанию включено затемнение', explain: 'Никакого затемнения нет — шейдер делает ровно то, что написано.' },
    { text: 'Нужно умножить цвет на `uTime`', explain: 'Время никак не связано с яркостью цвета.' },
    { text: 'Plane освещается, а куб — нет', explain: '`MeshBasicMaterial` вообще не реагирует на свет, и ваш шейдер тоже. Дело не в свете.' },
  ],
});

export const uniformsTask = exercise({
  id: 'three-sh-uniforms',
  title: 'ShaderMaterial: объект uniforms под шейдер',
  level: 'J',
  env: 'react',
  starter: `
import * as THREE from 'three';

// Шейдеры уже написаны (ниже). Три цели:
// 1) makeMaterial() — новый ShaderMaterial, в uniforms которого есть ВСЕ uniform-ы, объявленные в шейдерах,
//    и у каждого значение нужного типа в JS:
//      float → число, vec2 → THREE.Vector2, vec3 → THREE.Color, mat4 → THREE.Matrix4.
//    Каждый uniform — объект вида { value: ... }. Начальные значения:
//      uTime = 0, uAmp = 0.3, uColor = '#ff8800', uResolution = (800, 600), uView = единичная матрица.
//    Встроенные uniform-ы (projectionMatrix, modelViewMatrix...) не объявляй: их добавит Three.
// 2) Каждый вызов makeMaterial() даёт свой объект uniforms (материалы не делят значения).
// 3) tick(material, seconds) записывает время в uTime, НЕ создавая новый объект uniform-а.
const VERT = \`
uniform float uTime;
uniform float uAmp;
uniform mat4 uView;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  p.z += sin(p.x * 3.0 + uTime) * uAmp;
  gl_Position = projectionMatrix * modelViewMatrix * uView * vec4(p, 1.0);
}\`;

const FRAG = \`
uniform vec3 uColor;
uniform vec2 uResolution;
varying vec2 vUv;
void main() {
  vec2 px = gl_FragCoord.xy / uResolution;
  gl_FragColor = vec4(uColor * (0.5 + 0.5 * px.x), 1.0);
}\`;

export function makeMaterial() {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG });
}

export function tick(material, seconds) {
}
`,
  solution: `
import * as THREE from 'three';

const VERT = \`
uniform float uTime;
uniform float uAmp;
uniform mat4 uView;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  p.z += sin(p.x * 3.0 + uTime) * uAmp;
  gl_Position = projectionMatrix * modelViewMatrix * uView * vec4(p, 1.0);
}\`;

const FRAG = \`
uniform vec3 uColor;
uniform vec2 uResolution;
varying vec2 vUv;
void main() {
  vec2 px = gl_FragCoord.xy / uResolution;
  gl_FragColor = vec4(uColor * (0.5 + 0.5 * px.x), 1.0);
}\`;

export function makeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAmp: { value: 0.3 },
      uColor: { value: new THREE.Color('#ff8800') },
      uResolution: { value: new THREE.Vector2(800, 600) },
      uView: { value: new THREE.Matrix4() },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
  });
}

export function tick(material, seconds) {
  material.uniforms.uTime.value = seconds;
}
`,
  tests: `
const TYPE_OK = {
  float: (v) => typeof v === 'number',
  vec2: (v) => !!v && v.isVector2 === true,
  vec3: (v) => !!v && v.isColor === true,
  mat4: (v) => !!v && v.isMatrix4 === true,
};
const declared = (src) => [...src.matchAll(/^\\s*uniform\\s+(\\w+)\\s+(\\w+)\\s*;/gm)].map((m) => ({ type: m[1], name: m[2] }));

it('ShaderMaterial с теми же шейдерами', () => {
  const m = makeMaterial();
  expect(m.isShaderMaterial).toBe(true);
  expect(declared(m.vertexShader).length + declared(m.fragmentShader).length).toBe(5);
});

it('каждый объявленный uniform есть в объекте uniforms и имеет значение нужного типа', () => {
  const m = makeMaterial();
  const all = [...declared(m.vertexShader), ...declared(m.fragmentShader)];
  for (const u of all) {
    if (!m.uniforms[u.name]) throw new Error('В uniforms нет ' + u.name + ' (объявлен как ' + u.type + ')');
    if (!TYPE_OK[u.type](m.uniforms[u.name].value)) {
      throw new Error('У ' + u.name + ' (' + u.type + ') значение не того типа: ' + String(m.uniforms[u.name].value));
    }
  }
});

it('начальные значения', () => {
  const u = makeMaterial().uniforms;
  expect(u.uTime.value).toBe(0);
  expect(u.uAmp.value).toBeCloseTo(0.3, 6);
  expect(u.uColor.value.getHexString()).toBe('ff8800');
  expect([u.uResolution.value.x, u.uResolution.value.y]).toEqual([800, 600]);
  expect(u.uView.value.elements[0]).toBe(1);
  expect(u.uView.value.elements[5]).toBe(1);
  expect(u.uView.value.elements[12]).toBe(0);
});

it('материалы не делят объект uniforms', () => {
  const a = makeMaterial();
  const b = makeMaterial();
  expect(a.uniforms).not.toBe(b.uniforms);
  expect(a.uniforms.uColor.value).not.toBe(b.uniforms.uColor.value);
  expect(a.uniforms.uResolution.value).not.toBe(b.uniforms.uResolution.value);
});

it('tick меняет .value, а не заменяет uniform', () => {
  const m = makeMaterial();
  const uniform = m.uniforms.uTime;
  const all = m.uniforms;
  tick(m, 2.5);
  expect(m.uniforms).toBe(all);
  expect(m.uniforms.uTime).toBe(uniform);
  expect(uniform.value).toBe(2.5);
  tick(m, 4);
  expect(uniform.value).toBe(4);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое uniforms у ShaderMaterial', text: '`uniforms` — обычный объект: ключ — имя переменной в GLSL, значение — объект с полем `value`. Three сам заглядывает в `value` и отправляет число на видеокарту. Поэтому `{ uTime: { value: 0 } }`, а не `{ uTime: 0 }`.' },
      { title: 'Тип в GLSL → тип в JS', text: '`float` — число, `vec2` — `Vector2`, `vec3` — `Color` (или `Vector3`, если это не цвет), `mat4` — `Matrix4`. Тип значения определяет, какой вызов `gl.uniform...` сделает Three, поэтому перепутанный тип — тихая ошибка, а не падение.', code: `uniforms: {\n  uTime: { value: 0 },\n  uColor: { value: new THREE.Color('#ff8800') },\n}` },
      { title: 'Один раз создать, потом менять .value', text: 'Рендерер запоминает объекты uniforms при компиляции. Поэтому в `tick` обновляем поле `value` у уже существующего объекта. Замена `material.uniforms.uTime = { value: t }` работает случайно, а замена всего `material.uniforms` — нет.', code: `material.uniforms.uTime.value = seconds;` },
      { title: 'Свой объект на материал', text: 'Объект `{ value }` живёт по ссылке. Если вынести `uniforms` в константу и отдать её двум материалам, они будут вместе менять значения. Создавай объект внутри функции-фабрики.' },
    ],
    mistakes: [
      'Написать `{ uTime: 0 }` без обёртки `{ value }` — Three прочитает `undefined`.',
      'Объявить `projectionMatrix`/`modelViewMatrix` — они приходят из шапки Three, повторное объявление не скомпилируется.',
      'Выбрать `Vector3` для цвета и забыть, что `THREE.Color` ещё и переводит sRGB → линейный.',
    ],
  },
  hints: [
    'Список uniform-ов смотри в шейдерах: строки, начинающиеся с `uniform`. Для каждого — запись `{ value: ... }`.',
    'Цвет: `new THREE.Color(\'#ff8800\')`, разрешение: `new THREE.Vector2(800, 600)`, единичная матрица — `new THREE.Matrix4()`.',
    'В `tick` не нужно ничего создавать: `material.uniforms.uTime.value = seconds`.',
  ],
});

export const sharedBugTask = exercise({
  id: 'three-sh-shared-uniforms',
  title: '🐞 Второй материал перекрашивает первый',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import * as THREE from 'three';

// tinted(hex) должна делать материал, у которого цвет uColor — свой. Сейчас созданные материалы
// перекрашивают друг друга. Исправь, не меняя шейдеры и сигнатуру.
const VERT = \`
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}\`;
const FRAG = \`
uniform vec3 uColor;
void main() {
  gl_FragColor = vec4(uColor, 1.0);
}\`;

const uniforms = { uColor: { value: new THREE.Color() } };

export function tinted(hex) {
  uniforms.uColor.value.set(hex);
  return new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
}
`,
  solution: `
import * as THREE from 'three';

const VERT = \`
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}\`;
const FRAG = \`
uniform vec3 uColor;
void main() {
  gl_FragColor = vec4(uColor, 1.0);
}\`;

export function tinted(hex) {
  const uniforms = { uColor: { value: new THREE.Color(hex) } };
  return new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG });
}
`,
  tests: `
it('цвет задан', () => {
  expect(tinted('#ff0000').uniforms.uColor.value.getHexString()).toBe('ff0000');
});

it('второй материал не перекрашивает первый', () => {
  const a = tinted('#ff0000');
  const b = tinted('#0000ff');
  expect(a.uniforms.uColor.value.getHexString()).toBe('ff0000');
  expect(b.uniforms.uColor.value.getHexString()).toBe('0000ff');
});

it('у материалов разные объекты uniforms и разные цвета-объекты', () => {
  const a = tinted('#ff0000');
  const b = tinted('#0000ff');
  expect(a.uniforms).not.toBe(b.uniforms);
  expect(a.uniforms.uColor).not.toBe(b.uniforms.uColor);
  expect(a.uniforms.uColor.value).not.toBe(b.uniforms.uColor.value);
});

it('изменение цвета одного материала не трогает остальные', () => {
  const list = ['#ff0000', '#00ff00', '#0000ff'].map(tinted);
  list[1].uniforms.uColor.value.set('#ffffff');
  expect(list[0].uniforms.uColor.value.getHexString()).toBe('ff0000');
  expect(list[2].uniforms.uColor.value.getHexString()).toBe('0000ff');
});

it('шейдеры на месте', () => {
  const m = tinted('#ff0000');
  expect(m.fragmentShader).toContain('uniform vec3 uColor');
  expect(m.vertexShader).toContain('gl_Position');
});
`,
  walkthrough: {
    steps: [
      { title: 'Воспроизведи', text: 'Создай `a = tinted("#f00")`, затем `b = tinted("#00f")` и посмотри на `a.uniforms.uColor.value`. Он синий: оба материала держат ссылку на один и тот же объект `uniforms`.' },
      { title: 'Найди общий объект', text: 'Константа `uniforms` вынесена на уровень модуля. `new ShaderMaterial({ uniforms })` не копирует её — он кладёт ту же ссылку в `material.uniforms`. Любое изменение видят все материалы.' },
      { title: 'Создай объект внутри фабрики', text: 'Самый простой путь — собирать `uniforms` в самой функции, чтобы каждый вызов получал свой объект и свой `Color`.', code: `const uniforms = { uColor: { value: new THREE.Color(hex) } };` },
      { title: 'Если шаблон общий', text: 'Когда набор uniform-ов большой и лежит в общей константе, копируют: `THREE.UniformsUtils.clone(BASE)` (глубокое копирование, `Color` и `Vector` клонируются) или `material.clone()` — он делает то же самое сам.' },
    ],
    mistakes: [
      'Починить тест, пересоздавая только `Color`, но оставляя общий объект `uniforms`: следующий `tinted` снова заменит значение.',
      'Хранить «настройки по умолчанию» как общую константу и передавать её материалам напрямую.',
    ],
  },
  hints: [
    'Сравни в консоли `tinted("#f00").uniforms === tinted("#00f").uniforms`.',
    'Куда ведёт ссылка `uniforms`, если константа объявлена вне функции?',
    'Либо создай объект внутри `tinted`, либо скопируй шаблон через `THREE.UniformsUtils.clone`.',
  ],
});

export const patchTask = exercise({
  id: 'three-sh-before-compile',
  title: 'onBeforeCompile: волна поверх MeshStandardMaterial',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// makeWavy(amp) → { material, uTime }
// Нужен MeshStandardMaterial (со светом и тенями), у которого вершины качаются волной:
//   transformed.y += sin(position.x * 3.0 + uTime) * AMP;
// Как устроено в Three: перед компиляцией он зовёт material.onBeforeCompile(shader), где shader содержит
// vertexShader, fragmentShader и uniforms. В строке шейдера ещё стоят директивы #include <имя>.
// Сделай:
// 1) объяви uniform float uTime; сразу после строки #include <common>;
//    объект uTime ({ value: 0 }) верни наружу и положи в shader.uniforms.uTime — тогда он будет тем же объектом;
// 2) код волны вставь сразу ПОСЛЕ #include <begin_vertex> (там объявлена переменная transformed);
// 3) амплитуду впиши в шейдер константой: const float AMP = <число>; (число с точкой: 1 → 1.0);
// 4) два материала с разной амплитудой не должны делить скомпилированную программу:
//    задай material.customProgramCacheKey, зависящий от amp.
// Остальные директивы #include и фрагментный шейдер не трогай.
export function makeWavy(amp) {
  const material = new THREE.MeshStandardMaterial();
  const uTime = { value: 0 };
  return { material, uTime };
}
`,
  solution: `
import * as THREE from 'three';

export function makeWavy(amp) {
  const material = new THREE.MeshStandardMaterial();
  const uTime = { value: 0 };
  const AMP = Number.isInteger(amp) ? amp.toFixed(1) : String(amp);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\\nuniform float uTime;\\nconst float AMP = ' + AMP + ';')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\\ntransformed.y += sin(position.x * 3.0 + uTime) * AMP;');
  };
  material.customProgramCacheKey = () => 'wavy-' + AMP;
  return { material, uTime };
}
`,
  tests: `
const include = /^[ \\t]*#include +<([\\w\\d./]+)>/gm;
const resolve = (s) => s.replace(include, (_m, name) => resolve(THREE.ShaderChunk[name]));
const compileVertex = (material) => {
  const shader = {
    uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms),
    vertexShader: THREE.ShaderLib.standard.vertexShader,
    fragmentShader: THREE.ShaderLib.standard.fragmentShader,
  };
  material.onBeforeCompile(shader, {});
  return shader;
};

it('это MeshStandardMaterial', () => {
  expect(makeWavy(0.2).material.isMeshStandardMaterial).toBe(true);
});

it('uTime кладётся в shader.uniforms тем же объектом', () => {
  const { material, uTime } = makeWavy(0.2);
  const shader = compileVertex(material);
  expect(shader.uniforms.uTime).toBe(uTime);
  uTime.value = 3;
  expect(shader.uniforms.uTime.value).toBe(3);
});

it('uniform объявлен один раз и до main', () => {
  const { material } = makeWavy(0.2);
  const src = compileVertex(material).vertexShader;
  expect(src.split('uniform float uTime;').length - 1).toBe(1);
  expect(src.indexOf('uniform float uTime;')).toBeLessThan(src.indexOf('void main'));
});

it('волна стоит после begin_vertex и до project_vertex', () => {
  const { material } = makeWavy(0.2);
  const resolved = resolve(compileVertex(material).vertexShader);
  const iBegin = resolved.indexOf('vec3 transformed = vec3( position );');
  const iWave = resolved.indexOf('transformed.y +=');
  const iProject = resolved.indexOf('vec4 mvPosition');
  expect(iBegin).toBeGreaterThan(-1);
  expect(iWave).toBeGreaterThan(iBegin);
  expect(iProject).toBeGreaterThan(iWave);
});

it('остальные директивы и фрагментный шейдер целы', () => {
  const { material } = makeWavy(0.2);
  const shader = compileVertex(material);
  expect(shader.vertexShader).toContain('#include <project_vertex>');
  expect(shader.vertexShader).toContain('#include <beginnormal_vertex>');
  expect(shader.fragmentShader).toBe(THREE.ShaderLib.standard.fragmentShader);
});

it('амплитуда вписана константой AMP, число — корректный GLSL float', () => {
  for (const amp of [0.25, 1, 2]) {
    const src = compileVertex(makeWavy(amp).material).vertexShader;
    const m = src.match(/const\\s+float\\s+AMP\\s*=\\s*([^;]+);/);
    if (!m) throw new Error('Нет строки const float AMP = ...; для amp = ' + amp);
    expect(Number(m[1])).toBe(amp);
    if (!/[.eE]/.test(m[1])) throw new Error('В GLSL ES 3.00 число ' + m[1] + ' — int, а нужен float: пиши 1.0');
  }
});

it('customProgramCacheKey: разная амплитуда — разный ключ, одинаковая — одинаковый', () => {
  const a = makeWavy(0.2).material;
  const b = makeWavy(0.5).material;
  const a2 = makeWavy(0.2).material;
  expect(a.customProgramCacheKey()).not.toBe(b.customProgramCacheKey());
  expect(a.customProgramCacheKey()).toBe(a2.customProgramCacheKey());
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем патчить, а не писать свой шейдер', text: 'У `MeshStandardMaterial` уже есть свет, тени, туман, карты, tone mapping — огромный шейдер из кусочков `#include <...>`. Свой `ShaderMaterial` пришлось бы писать заново. `onBeforeCompile` даёт перехватить строку шейдера прямо перед компиляцией и вставить пару строк.' },
      { title: 'Что в shader', text: 'Объект `shader` содержит `vertexShader`, `fragmentShader` и `uniforms`. В строке ещё нет развёрнутых кусков: стоят директивы вроде `#include <begin_vertex>`. Вставку делают обычным `.replace(...)`: в начале — `uniform`, после нужной директивы — свой код.', code: `shader.vertexShader = shader.vertexShader\n  .replace('#include <common>', '#include <common>\\nuniform float uTime;')` },
      { title: 'Новый uniform — в shader.uniforms', text: 'Чтобы Three отправлял значение, объект надо положить в `shader.uniforms`. Кладём тот же `uTime`, который вернули наружу: меняешь его `.value` — шейдер видит.', code: `shader.uniforms.uTime = uTime;` },
      { title: 'Ключ программы', text: 'Три помнит скомпилированные шейдеры по ключу, а ключ по умолчанию — **текст функции** `onBeforeCompile` (`toString()`). У двух замыканий с разным `amp` текст одинаковый, и второй материал получил бы программу первого — с чужой амплитудой. Решение — свой `customProgramCacheKey`.', code: `material.customProgramCacheKey = () => 'wavy-' + AMP;` },
    ],
    mistakes: [
      'Вставить код волны до `#include <begin_vertex>`: переменной `transformed` ещё нет, шейдер не скомпилируется.',
      'Заменить директиву целиком (`replace(\'#include <begin_vertex>\', \'...\')`) — потеряется объявление `transformed`.',
      'Записать амплитуду как `1` без точки: в GLSL ES 3.00 это `int`, а не `float`.',
      'Не задать `customProgramCacheKey`: разные материалы тихо делят одну программу.',
    ],
  },
  hints: [
    'Директивы остаются в тексте, пока Three сам не развернёт их позже: ищи в `shader.vertexShader` подстроки `#include <common>` и `#include <begin_vertex>`.',
    'В `replace` повтори найденную директиву в начале новой строки: `\'#include <begin_vertex>\\n...\'` — тогда ничего не пропадёт.',
    'Ключ — любая строка, главное, чтобы разная амплитуда давала разные строки.',
  ],
});

export const includesTask = exercise({
  id: 'three-sh-includes',
  title: '🔧 Разворачиваем #include как Three и vite-plugin-glsl',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// resolveIncludes(source, chunks) → строка, где каждая строка-директива
//    #include <имя>
// заменена на текст chunks[имя], причём внутри подставленного текста директивы разворачиваются тоже (рекурсивно).
// Правила (как в Three, WebGLProgram.js):
//  • директива — только в начале строки, перед ней допустимы пробелы и табы (вместе с ними она и заменяется);
//  • один и тот же кусок подставляется столько раз, сколько встретился;
//  • нет куска с таким именем — бросить Error с текстом \`Can not resolve #include <имя>\`;
//  • кусок, который (прямо или через другие) включает сам себя, — бросить Error, в тексте которого есть слово
//    \`cycle\` и цепочка имён, например \`cycle: a -> b -> a\`.
export function resolveIncludes(source, chunks) {
  return source;
}
`,
  solution: `
import * as THREE from 'three';

const PATTERN = /^[ \\t]*#include +<([\\w\\d./]+)>/gm;

export function resolveIncludes(source, chunks, stack = []) {
  return source.replace(PATTERN, (_match, name) => {
    const text = chunks[name];
    if (text === undefined) throw new Error('Can not resolve #include <' + name + '>');
    if (stack.includes(name)) throw new Error('cycle: ' + [...stack, name].join(' -> '));
    return resolveIncludes(text, chunks, [...stack, name]);
  });
}
`,
  tests: `
it('без директив строка не меняется', () => {
  expect(resolveIncludes('void main() {}', {})).toBe('void main() {}');
});

it('подставляет кусок на место директивы', () => {
  const chunks = { head: 'uniform float uT;' };
  expect(resolveIncludes('#include <head>\\nvoid main() {}', chunks)).toBe('uniform float uT;\\nvoid main() {}');
});

it('отступ перед директивой заменяется вместе с ней', () => {
  expect(resolveIncludes('a\\n\\t#include <x>\\nb', { x: 'X' })).toBe('a\\nX\\nb');
});

it('разворачивает вложенные куски', () => {
  const chunks = { a: 'A1\\n#include <b>\\nA2', b: 'B' };
  expect(resolveIncludes('#include <a>', chunks)).toBe('A1\\nB\\nA2');
});

it('один кусок дважды — подставляется дважды', () => {
  const chunks = { x: 'X' };
  expect(resolveIncludes('#include <x>\\n#include <x>', chunks)).toBe('X\\nX');
});

it('директива не в начале строки не трогается', () => {
  const chunks = { x: 'X' };
  expect(resolveIncludes('// see #include <x>', chunks)).toBe('// see #include <x>');
});

it('неизвестное имя — ошибка с именем', () => {
  expect(() => resolveIncludes('#include <nope>', {})).toThrow('Can not resolve #include <nope>');
  expect(() => resolveIncludes('#include <a>', { a: '#include <missing>' })).toThrow('missing');
});

it('цикл — ошибка, а не бесконечная рекурсия', () => {
  expect(() => resolveIncludes('#include <a>', { a: '#include <b>', b: '#include <a>' })).toThrow(/cycle: a -> b -> a/);
  expect(() => resolveIncludes('#include <a>', { a: '#include <a>' })).toThrow(/cycle/);
});

it('на настоящих шейдерах Three не остаётся директив', () => {
  const out = resolveIncludes(THREE.ShaderLib.standard.vertexShader, THREE.ShaderChunk);
  expect(out).not.toMatch(/#include/);
  expect(out).toContain('vec4 mvPosition');
  expect(out).toContain('vec3 transformed = vec3( position );');
  expect(out.length).toBeGreaterThan(THREE.ShaderLib.standard.vertexShader.length * 3);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Строки `#include <...>` — не GLSL: их понимает **Three** (а в проектах — ещё и плагин сборки вроде vite-plugin-glsl, но для файлов). Перед компиляцией он склеивает шейдер из кусочков `ShaderChunk`. Если понимаешь, как это делается, понятно и почему `onBeforeCompile` ищет подстроки в тексте с директивами.' },
      { title: 'Регулярка', text: 'Директива — это строка, в начале которой (после пробелов и табов) стоит `#include`, затем имя в угловых скобках. Флаг `m` делает `^` началом каждой строки, `g` — все вхождения.', code: `const PATTERN = /^[ \\t]*#include +<([\\w\\d./]+)>/gm;` },
      { title: 'Рекурсия', text: 'Подставленный кусок сам может содержать директивы, поэтому результат `chunks[name]` снова пропускаем через `resolveIncludes`.' },
      { title: 'Ошибки', text: 'Нет куска — понятная ошибка с именем (иначе в шейдер попал бы `undefined`). Цикл ловим стеком имён: если имя уже в стеке, значит кусок включает сам себя, и рекурсия не закончилась бы.', code: `if (stack.includes(name)) throw new Error('cycle: ' + [...stack, name].join(' -> '));` },
    ],
    mistakes: [
      'Использовать `String.replaceAll(\'#include <x>\', ...)` и не разворачивать вложенное.',
      'Забыть флаг `m`: директива не на первой строке не найдётся.',
      'Не передавать стек в рекурсию: цикл `a → a` превратится в «Maximum call stack size exceeded».',
    ],
  },
  hints: [
    '`source.replace(regex, (match, name) => ...)` вызывает функцию для каждой найденной директивы; `name` — захваченное имя.',
    'Результат подстановки сам надо прогнать через ту же функцию.',
    'Чтобы поймать цикл, передавай в рекурсию список имён, которые уже «открыты».',
  ],
});

export const dreiTask = exercise({
  id: 'three-sh-drei-material',
  title: '🔧 Свой shaderMaterial из drei',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// defineShaderMaterial(defaults, vertexShader, fragmentShader) → класс (наследник THREE.ShaderMaterial).
// Так устроен shaderMaterial из @react-three/drei: uniform-ы читаются и пишутся как обычные поля.
//   const Wave = defineShaderMaterial({ uTime: 0, uColor: new THREE.Color('red') }, vert, frag);
//   const m = new Wave({ transparent: true });   // аргумент — параметры ShaderMaterial
//   m.uTime = 2;                                  // то же, что m.uniforms.uTime.value = 2
//   m.uColor                                      // Color, лежит в m.uniforms.uColor.value
// Требования:
//  • у каждого экземпляра свои uniforms: значения из defaults копируются (UniformsUtils.clone), сам defaults не меняется;
//  • у класса есть строковое статическое поле key (уникальное у каждого класса): R3F по нему пересоздаёт материал при горячей замене.
export function defineShaderMaterial(defaults, vertexShader, fragmentShader) {
  return class extends THREE.ShaderMaterial {};
}
`,
  solution: `
import * as THREE from 'three';

export function defineShaderMaterial(defaults, vertexShader, fragmentShader) {
  class Material extends THREE.ShaderMaterial {
    constructor(parameters) {
      super({ vertexShader, fragmentShader, ...parameters });
      for (const name in defaults) {
        this.uniforms[name] = new THREE.Uniform(defaults[name]);
        Object.defineProperty(this, name, {
          get() { return this.uniforms[name].value; },
          set(value) { this.uniforms[name].value = value; },
        });
      }
      this.uniforms = THREE.UniformsUtils.clone(this.uniforms);
    }
  }
  Material.key = THREE.MathUtils.generateUUID();
  return Material;
}
`,
  tests: `
const VERT = 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = 'uniform float uTime; uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor * uTime, 1.0); }';
const make = () => {
  const defaults = { uTime: 0, uColor: new THREE.Color('#ff0000') };
  return { defaults, Wave: defineShaderMaterial(defaults, VERT, FRAG) };
};

it('экземпляр — ShaderMaterial с нашими шейдерами', () => {
  const { Wave } = make();
  const m = new Wave();
  expect(m).toBeInstanceOf(THREE.ShaderMaterial);
  expect(m.vertexShader).toBe(VERT);
  expect(m.fragmentShader).toBe(FRAG);
});

it('значения по умолчанию лежат в uniforms.value', () => {
  const { Wave } = make();
  const m = new Wave();
  expect(m.uniforms.uTime.value).toBe(0);
  expect(m.uniforms.uColor.value.getHexString()).toBe('ff0000');
});

it('поле читает и пишет uniform', () => {
  const { Wave } = make();
  const m = new Wave();
  m.uTime = 3;
  expect(m.uniforms.uTime.value).toBe(3);
  expect(m.uTime).toBe(3);
  m.uniforms.uTime.value = 7;
  expect(m.uTime).toBe(7);
});

it('экземпляры независимы', () => {
  const { Wave } = make();
  const a = new Wave();
  const b = new Wave();
  a.uTime = 1;
  expect(b.uTime).toBe(0);
  expect(a.uniforms).not.toBe(b.uniforms);
  a.uColor.set('#00ff00');
  expect(b.uColor.getHexString()).toBe('ff0000');
});

it('defaults не изменяется', () => {
  const { defaults, Wave } = make();
  const m = new Wave();
  m.uColor.set('#0000ff');
  m.uTime = 5;
  expect(defaults.uColor.getHexString()).toBe('ff0000');
  expect(defaults.uTime).toBe(0);
});

it('параметры ShaderMaterial передаются дальше', () => {
  const { Wave } = make();
  const m = new Wave({ transparent: true, side: THREE.DoubleSide });
  expect(m.transparent).toBe(true);
  expect(m.side).toBe(THREE.DoubleSide);
});

it('у класса есть уникальный key', () => {
  const a = make().Wave;
  const b = make().Wave;
  expect(typeof a.key).toBe('string');
  expect(a.key.length).toBeGreaterThan(0);
  expect(a.key).not.toBe(b.key);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что нужно от helper-а', text: 'В R3F материалы описывают в JSX: `<waveMaterial uTime={t} />`. R3F ставит свойство `material.uTime = t`. У `ShaderMaterial` такого свойства нет — есть `material.uniforms.uTime.value`. Helper `shaderMaterial` из drei делает мост: для каждого имени из `defaults` создаёт свойство-«зеркало».' },
      { title: 'Свойства через defineProperty', text: 'Для каждого ключа — геттер и сеттер, которые читают и пишут `this.uniforms[name].value`. Геттер обращается к `this.uniforms` в момент вызова, поэтому подмена объекта позже не ломает мост.', code: `Object.defineProperty(this, name, {\n  get() { return this.uniforms[name].value; },\n  set(value) { this.uniforms[name].value = value; },\n});` },
      { title: 'Копирование на экземпляр', text: 'Значения по умолчанию — общие, их нельзя отдавать экземплярам по ссылке: тогда `a.uColor.set(...)` перекрасит `b` и сам `defaults` (та же ошибка, что в задаче «Второй материал перекрашивает первый»). После цикла делаем `UniformsUtils.clone`.', code: `this.uniforms = THREE.UniformsUtils.clone(this.uniforms);` },
      { title: 'key', text: 'Статическое поле `key` — уникальная строка класса. R3F в drei ставит её в JSX как `key={Wave.key}`: при горячей замене модуля (HMR) класс новый, ключ новый, значит React пересоздаёт материал.' },
    ],
    mistakes: [
      'Положить `defaults[name]` в `uniforms` и не клонировать: общий `Color` на все экземпляры.',
      'Сделать `get() { return value; }` на замыкании вместо `this.uniforms[name].value` — поле перестаёт видеть изменения uniforms напрямую.',
      'Передать `parameters` не в `super`, а присвоить уже после — `transparent` и `side` теряются.',
    ],
  },
  hints: [
    'Внутри класса: `super({ vertexShader, fragmentShader, ...parameters })`, потом цикл `for (const name in defaults)`.',
    '`new THREE.Uniform(value)` создаёт `{ value }`; свойство экземпляра — `Object.defineProperty(this, name, { get, set })`.',
    'Клонировать надо после цикла — `THREE.UniformsUtils.clone(this.uniforms)` копирует значения (Color, Vector).',
  ],
});

export const shaderMaterialDemo = playground({
  id: 'three-sh-material-demo',
  title: 'Три способа получить свой шейдер в Three.js',
  env: 'react',
  code: `
import { useMemo, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';

// Одна и та же волна в трёх материалах.
const VERT = \`
varying vec2 vUv;
uniform float uTime;
uniform float uAmp;
void main() {
  vUv = uv;
  vec3 p = position;
  p.z += sin(p.x * 3.0 + uTime * 2.0) * uAmp;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}\`;
const FRAG = \`
varying vec2 vUv;
uniform vec3 uColor;
void main() {
  gl_FragColor = vec4(uColor * (0.35 + 0.65 * vUv.y), 1.0);
  #include <colorspace_fragment>
}\`;

// RawShaderMaterial: ни шапки, ни #include — всё объявляем сами (GLSL ES 1.00 стиль).
const RAW_VERT = \`
precision mediump float;
uniform mat4 projectionMatrix;
uniform mat4 modelViewMatrix;
attribute vec3 position;
attribute vec2 uv;
\` + VERT;
const RAW_FRAG = \`
precision mediump float;
\` + FRAG.replace('#include <colorspace_fragment>', '// в Raw нет #include: цвет остаётся линейным, поэтому темнее');

function Plane({ children }) {
  return (
    <mesh rotation={[-0.9, 0, 0]}>
      <planeGeometry args={[4, 3, 96, 64]} />
      {children}
    </mesh>
  );
}

function Wave({ mode, amp, color }) {
  const uniforms = useMemo(() => ({
    uTime: { value: 0 },
    uAmp: { value: 0.3 },
    uColor: { value: new THREE.Color('#38bdf8') },
  }), []);

  const patched = useMemo(() => {
    const material = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.35, side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uAmp = uniforms.uAmp;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\\nuniform float uTime;\\nuniform float uAmp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\\ntransformed.z += sin(position.x * 3.0 + uTime * 2.0) * uAmp;')
        // нормаль волны: наклон dz/dx = 3·uAmp·cos(...), нормаль к графику z(x) — (−dz/dx, 0, 1).
        // Без этой строки свет считает плоскость ровной, и волна освещена одним цветом.
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\\nobjectNormal = normalize(vec3(-3.0 * uAmp * cos(position.x * 3.0 + uTime * 2.0), 0.0, 1.0));');
    };
    return material;
  }, [uniforms]);

  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime;
    uniforms.uAmp.value = amp;
    uniforms.uColor.value.set(color);
    patched.color.set(color);
  });

  if (mode === 'patched') {
    return <Plane><primitive object={patched} attach="material" /></Plane>;
  }
  if (mode === 'raw') {
    return (
      <Plane>
        <rawShaderMaterial key="raw" uniforms={uniforms} vertexShader={RAW_VERT} fragmentShader={RAW_FRAG} side={THREE.DoubleSide} />
      </Plane>
    );
  }
  return (
    <Plane>
      <shaderMaterial key="sm" uniforms={uniforms} vertexShader={VERT} fragmentShader={FRAG} side={THREE.DoubleSide} />
    </Plane>
  );
}

const MODES = [
  ['sm', 'ShaderMaterial — шапка и #include от Three, цвет как у встроенных'],
  ['raw', 'RawShaderMaterial — шапки нет, объявляем всё сами, цвет линейный (темнее)'],
  ['patched', 'MeshStandardMaterial + onBeforeCompile — волна поверх готового света'],
];

export default function App() {
  const [mode, setMode] = useState('sm');
  const [amp, setAmp] = useState(0.3);
  const [color, setColor] = useState('#38bdf8');
  return (
    <div style={{ fontFamily: 'system-ui', color: '#e2e8f0', background: '#0b1020', padding: 12 }}>
      <div style={{ height: 300, borderRadius: 8, overflow: 'hidden' }}>
        <Canvas camera={{ position: [0, 0, 5], fov: 45 }}>
          <color attach="background" args={['#0b1020']} />
          <ambientLight intensity={0.5} />
          <directionalLight position={[2, 3, 4]} intensity={2.5} />
          <Wave mode={mode} amp={amp} color={color} />
        </Canvas>
      </div>
      <div style={{ display: 'grid', gap: 6, marginTop: 10, fontSize: 13 }}>
        {MODES.map(([id, label]) => (
          <label key={id}>
            <input type="radio" checked={mode === id} onChange={() => setMode(id)} /> {label}
          </label>
        ))}
        <label>
          амплитуда uAmp: {amp.toFixed(2)}{' '}
          <input type="range" min="0" max="0.8" step="0.01" value={amp} onChange={(e) => setAmp(+e.target.value)} />
        </label>
        <label>
          цвет uColor: <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        </label>
      </div>
    </div>
  );
}
`,
});

export const dreiDemo = playground({
  id: 'three-sh-drei-demo',
  title: 'shaderMaterial из drei: uniform-ы как props',
  env: 'react',
  code: `
import { useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, extend, useFrame } from '@react-three/fiber';
import { shaderMaterial } from '@react-three/drei';

// 1. Класс материала: значения по умолчанию + шейдеры.
const RippleMaterial = shaderMaterial(
  { uTime: 0, uSpeed: 2, uColor: new THREE.Color('#f472b6') },
  \`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }\`,
  \`
  varying vec2 vUv;
  uniform float uTime;
  uniform float uSpeed;
  uniform vec3 uColor;
  void main() {
    float d = distance(vUv, vec2(0.5));
    float ring = 0.5 + 0.5 * sin(d * 40.0 - uTime * uSpeed);
    gl_FragColor = vec4(uColor * ring, 1.0);
    #include <colorspace_fragment>
  }\`,
);

// 2. extend делает из класса тег <rippleMaterial />.
extend({ RippleMaterial });

function Disc({ speed, color }) {
  const ref = useRef();
  // 3. Каждый кадр пишем поле — оно зеркалит uniforms.uTime.value.
  useFrame((state) => {
    ref.current.uTime = state.clock.elapsedTime;
  });
  return (
    <mesh>
      <circleGeometry args={[1.6, 64]} />
      {/* key={RippleMaterial.key} — пересоздать материал при горячей замене кода */}
      <rippleMaterial key={RippleMaterial.key} ref={ref} uSpeed={speed} uColor={color} />
    </mesh>
  );
}

export default function App() {
  const [speed, setSpeed] = useState(2);
  const [color, setColor] = useState('#f472b6');
  return (
    <div style={{ fontFamily: 'system-ui', color: '#e2e8f0', background: '#0b1020', padding: 12 }}>
      <div style={{ height: 280, borderRadius: 8, overflow: 'hidden' }}>
        <Canvas camera={{ position: [0, 0, 4], fov: 45 }}>
          <Disc speed={speed} color={color} />
        </Canvas>
      </div>
      <div style={{ display: 'grid', gap: 6, marginTop: 10, fontSize: 13 }}>
        <label>
          uSpeed: {speed.toFixed(1)}{' '}
          <input type="range" min="0" max="8" step="0.1" value={speed} onChange={(e) => setSpeed(+e.target.value)} />
        </label>
        <label>
          uColor: <input type="color" value={color} onChange={(e) => setColor(e.target.value)} />
        </label>
      </div>
    </div>
  );
}
`,
});
