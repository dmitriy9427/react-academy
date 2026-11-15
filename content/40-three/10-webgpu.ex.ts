import { exercise, quiz } from '../../src/data/types';

// ───────────────────────── квизы ─────────────────────────

export const initQuiz = quiz({
  id: 'three-webgpu-init-quiz',
  level: 'M',
  question:
    'Вы заменили `WebGLRenderer` на `WebGPURenderer` из `three/webgpu` и оставили остальной код как был. В консоли: `THREE.Renderer: .render() called before the backend is initialized`. Что случилось и как лечить?',
  code: `const renderer = new WebGPURenderer({ canvas });
renderer.setSize(innerWidth, innerHeight);
renderer.render(scene, camera);`,
  options: [
    { text: 'Рендерер WebGPU готовится асинхронно (нужно получить адаптер и устройство). До `await renderer.init()` рисовать нельзя; лечение — `await renderer.init()` до первого `render`, либо запускать кадры через `renderer.setAnimationLoop(...)`, который сам дожидается инициализации', correct: true, explain: 'В исходнике r187 `render()` бросает ошибку, если `_initialized === false`, а `setAnimationLoop` начинается со строки `if (this._initialized === false) await this.init()`. Получение GPU-устройства у браузера — асинхронный запрос, поэтому конструктор не может «сразу всё приготовить».' },
    { text: 'Не хватает `renderer.compile(scene, camera)` перед первым кадром', explain: '`compile` заранее собирает шейдеры, чтобы убрать подвисание на первом кадре. Но он тоже требует инициализированного рендерера: ошибка про `init()` не про шейдеры.' },
    { text: 'В браузере нет WebGPU, поэтому конструктор оставил рендерер «пустым»; нужно вернуться на `WebGLRenderer`', explain: 'Если WebGPU нет, `WebGPURenderer` при `init()` сам переключится на запасной бэкенд WebGL2. Ошибка же пришла до `init()`, и причина в ней другая — в порядке вызовов.' },
    { text: 'У `WebGPURenderer` метод называется `renderAsync`, а `render` убрали', explain: '`render` есть и работает. `renderAsync` — как раз устаревший (с r181) способ, вместо него рекомендуют `await renderer.init()` один раз и обычный `render`.' },
  ],
});

export const shaderMaterialQuiz = quiz({
  id: 'three-webgpu-shadermaterial-quiz',
  level: 'M',
  question:
    'В проекте есть пол из `MeshStandardMaterial`, эффект воды из `ShaderMaterial` с GLSL и ещё `RawShaderMaterial`. Вы переходите на `WebGPURenderer`. Что произойдёт с каждым из них?',
  options: [
    { text: '`MeshStandardMaterial` рендерер сам заменит узловой версией (`MeshStandardNodeMaterial`) по имени типа и скопирует поля. Для `ShaderMaterial` и `RawShaderMaterial` соответствия нет: в консоли будет ошибка `Material "ShaderMaterial" is not compatible`, а вода нарисуется пустым стандартным узловым материалом. GLSL надо переписать на TSL (или на WGSL-узел)', correct: true, explain: 'Это видно в `NodeLibrary.fromMaterial` (в таблице 13 типов материалов нет `ShaderMaterial`) и в `NodeBuilder`: если результат `null`, пишется `error(...)` и подставляется `new NodeMaterial()`. Узнать об этом лучше до переезда: пройтись по сцене и посмотреть `material.type` у каждого.' },
    { text: 'Всё заработает как раньше: GLSL автоматически переводится в WGSL', explain: 'Автоперевода нет. WebGPU принимает только WGSL, а у запасного WebGL2-бэкенда есть свой построитель GLSL из узлов, но готовые строки GLSL из `ShaderMaterial` ни он, ни WebGPU-бэкенд не разбирают.' },
    { text: 'Все три материала перестанут рисоваться, потому что `WebGPURenderer` умеет только узловые материалы', explain: 'Стандартные материалы three для удобства переезда отображаются в узловые автоматически (по таблице типов), так что пол останется.' },
    { text: 'Заработают только материалы, у которых совпадают `uniforms`', explain: 'Имена `uniforms` ничего не решают: у `ShaderMaterial` в рендерер-таблице просто нет записи, а у стандартных материалов нет строк шейдера, которые надо было бы совмещать.' },
  ],
});

export const whenQuiz = quiz({
  id: 'three-webgpu-when-quiz',
  level: 'M',
  question: 'Для какой из этих задач переезд на WebGPU даёт больше всего, а для какой почти ничего?',
  options: [
    { text: 'Много: симуляция частиц (сотни тысяч), живущих целиком на видеокарте (compute-шейдер пишет позиции в буфер, отрисовка читает их же). Почти ничего: лендинг с одной моделью и несколькими материалами', correct: true, explain: 'Compute-шейдеры (расчёты без рисования) в WebGL недоступны; их там изображают хитростями с текстурами. Для простой сцены WebGPU быстрее, но заметно это будет только на слабом CPU или при тысячах объектов, а переезд стоит работы (материалы, постобработка, зависимости).' },
    { text: 'Много — для любой сцены: WebGPU вдвое быстрее WebGL всегда', explain: 'Такого числа нет. Выигрыш зависит от нагрузки: он есть там, где WebGL упирался в накладные расходы CPU (много объектов и состояний) или нужны compute-шейдеры. Если сцена упирается в заливку пикселей на GPU, разницы почти не будет.' },
    { text: 'Много — для статичных сайтов с картинками: WebGPU ускоряет вёрстку', explain: 'WebGPU не имеет отношения к вёрстке (DOM): это интерфейс к видеокарте для рисования и расчётов.' },
    { text: 'Ничего ни для чего: WebGPU нужен только для игр на консолях', explain: 'WebGPU — веб-стандарт; на нём работают и Three.js, и другие библиотеки. Вопрос только в том, нужна ли вам его мощность.' },
  ],
});

// ───────────────────────── задачи ─────────────────────────

export const auditTask = exercise({
  id: 'three-webgpu-audit',
  title: 'Аудит материалов перед переездом',
  level: 'J',
  starter: `
// Перед переездом на WebGPURenderer хочется заранее узнать, какие материалы сцены переедут сами, а какие надо
// переписывать. Материал здесь — простой объект { type, isNodeMaterial? }:
//   type            — строка вроде 'MeshStandardMaterial' (у настоящего материала это поле material.type)
//   isNodeMaterial  — true у узловых материалов (MeshBasicNodeMaterial и т. п.), у обычных поля нет
//
// auditMaterials(materials) возвращает массив строк, по одной на материал, в том же порядке:
//   'node'          — уже узловой (isNodeMaterial === true): ничего делать не надо
//   'auto'          — type есть в таблице AUTO ниже: рендерер сам подставит узловую версию
//   'incompatible'  — иначе (ShaderMaterial, RawShaderMaterial…): нужно переписывать на TSL
// Проверка узлового материала идёт раньше, чем проверка таблицы.
const AUTO = [
  'MeshPhongMaterial', 'MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshToonMaterial', 'MeshBasicMaterial',
  'MeshLambertMaterial', 'MeshNormalMaterial', 'MeshMatcapMaterial', 'LineBasicMaterial', 'LineDashedMaterial',
  'PointsMaterial', 'SpriteMaterial', 'ShadowMaterial',
];

function auditMaterials(materials) {
  return [];
}
`,
  solution: `
const AUTO = [
  'MeshPhongMaterial', 'MeshStandardMaterial', 'MeshPhysicalMaterial', 'MeshToonMaterial', 'MeshBasicMaterial',
  'MeshLambertMaterial', 'MeshNormalMaterial', 'MeshMatcapMaterial', 'LineBasicMaterial', 'LineDashedMaterial',
  'PointsMaterial', 'SpriteMaterial', 'ShadowMaterial',
];

function auditMaterials(materials) {
  return materials.map((m) => {
    if (m.isNodeMaterial === true) return 'node';
    if (AUTO.includes(m.type)) return 'auto';
    return 'incompatible';
  });
}
`,
  tests: `
it('стандартные материалы переезжают сами', () => {
  expect(auditMaterials([{ type: 'MeshStandardMaterial' }, { type: 'SpriteMaterial' }])).toEqual(['auto', 'auto']);
});
it('ShaderMaterial и RawShaderMaterial надо переписывать', () => {
  expect(auditMaterials([{ type: 'ShaderMaterial' }, { type: 'RawShaderMaterial' }])).toEqual(['incompatible', 'incompatible']);
});
it('материалы без записи в таблице тоже несовместимы', () => {
  expect(auditMaterials([{ type: 'MeshDepthMaterial' }])).toEqual(['incompatible']);
});
it('узловой материал — node, даже если его type есть в таблице', () => {
  expect(auditMaterials([{ type: 'MeshBasicNodeMaterial', isNodeMaterial: true }, { type: 'MeshBasicMaterial', isNodeMaterial: true }]))
    .toEqual(['node', 'node']);
});
it('порядок и длина сохраняются', () => {
  const r = auditMaterials([{ type: 'ShaderMaterial' }, { type: 'MeshPhongMaterial' }, { type: 'X', isNodeMaterial: true }]);
  expect(r).toEqual(['incompatible', 'auto', 'node']);
  expect(auditMaterials([])).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Рендерер WebGPU переводит обычный материал в узловой по таблице «имя типа → узловой класс». Типов в таблице 13. Всё, чего там нет, он заменит пустым материалом и напишет ошибку. Список таких материалов выгодно получить до переезда.' },
      { title: 'Порядок проверок', text: 'Сначала узловой ли материал (`isNodeMaterial === true`): такой «переезжать» не нужно. Потом проверка по таблице. Остальное — несовместимое.', code: `if (m.isNodeMaterial === true) return 'node';` },
      { title: 'Одна строка на материал', text: '`map` сохраняет порядок и длину массива, поэтому результат можно сопоставить с исходным списком по индексу.' },
    ],
    mistakes: [
      'Проверять таблицу раньше `isNodeMaterial`: тогда узловой материал с «обычным» типом получит `auto`.',
      'Сравнивать `type` по подстроке (`includes(\'Mesh\')`): `MeshDepthMaterial` тоже начинается с Mesh, но в таблице его нет.',
      'Возвращать только список проблемных материалов: из него не видно, какому материалу сцены какая строка соответствует.',
    ],
  },
  hints: [
    '`materials.map((m) => …)` — по строке на каждый материал.',
    '`AUTO.includes(m.type)` отвечает, есть ли тип в таблице.',
    'Узловые материалы проверяйте первыми.',
  ],
});

export const backendTask = exercise({
  id: 'three-webgpu-pick-backend',
  title: 'Выбор бэкенда с откатом',
  level: 'M',
  starter: `
// Модель того, что делает WebGPURenderer.init(): пробует WebGPU, а если не получилось — WebGL2.
//
// pickBackend({ gpu, webgl2, forceWebGL, log }) — async-функция, возвращает 'webgpu' или 'webgl2'.
//   gpu         — аналог navigator.gpu; может быть undefined (браузер без WebGPU).
//                 gpu.requestAdapter() возвращает промис с адаптером или null (адаптера нет). Может и отклониться.
//   webgl2      — true, если контекст WebGL2 создать удастся
//   forceWebGL  — true: WebGPU вообще не пробуем (аналог параметра forceWebGL)
//   log(text)   — сообщение для консоли
//
// Порядок:
//   1. forceWebGL не стоит: пробуем gpu.requestAdapter(). Адаптер есть (не null) → вернуть 'webgpu'.
//      Любая неудача (gpu не определён и обращение к нему падает, адаптер null, промис отклонился) →
//      log('WebGPU is not available, running under WebGL2 backend.') и идём дальше.
//   2. Если webgl2 === true → вернуть 'webgl2'.
//   3. Иначе бросить Error('no backend').
// При forceWebGL === true сообщение НЕ пишется: выбор сделан пользователем, а не откатом.
async function pickBackend({ gpu, webgl2, forceWebGL, log }) {
  return null;
}
`,
  solution: `
async function pickBackend({ gpu, webgl2, forceWebGL, log }) {
  if (!forceWebGL) {
    try {
      const adapter = await gpu.requestAdapter();
      if (adapter === null) throw new Error('no adapter');
      return 'webgpu';
    } catch {
      log('WebGPU is not available, running under WebGL2 backend.');
    }
  }
  if (webgl2 === true) return 'webgl2';
  throw new Error('no backend');
}
`,
  tests: `
const MSG = 'WebGPU is not available, running under WebGL2 backend.';
const withGpu = { requestAdapter: async () => ({ name: 'adapter' }) };
function logger() { const lines = []; const log = (t) => lines.push(t); log.lines = lines; return log; }

it('WebGPU есть — берём его и ничего не пишем', async () => {
  const log = logger();
  expect(await pickBackend({ gpu: withGpu, webgl2: true, forceWebGL: false, log })).toBe('webgpu');
  expect(log.lines).toEqual([]);
});
it('gpu не определён (браузер без WebGPU) — откат на WebGL2 с сообщением', async () => {
  const log = logger();
  expect(await pickBackend({ gpu: undefined, webgl2: true, forceWebGL: false, log })).toBe('webgl2');
  expect(log.lines).toEqual([MSG]);
});
it('адаптер null — откат', async () => {
  const log = logger();
  const gpu = { requestAdapter: async () => null };
  expect(await pickBackend({ gpu, webgl2: true, forceWebGL: false, log })).toBe('webgl2');
  expect(log.lines).toEqual([MSG]);
});
it('requestAdapter отклонился — тоже откат, не исключение наружу', async () => {
  const log = logger();
  const gpu = { requestAdapter: async () => { throw new Error('boom'); } };
  expect(await pickBackend({ gpu, webgl2: true, forceWebGL: false, log })).toBe('webgl2');
  expect(log.lines).toEqual([MSG]);
});
it('forceWebGL — WebGPU даже не опрашивается и сообщения нет', async () => {
  const log = logger();
  let asked = 0;
  const gpu = { requestAdapter: async () => { asked++; return {}; } };
  expect(await pickBackend({ gpu, webgl2: true, forceWebGL: true, log })).toBe('webgl2');
  expect(asked).toBe(0);
  expect(log.lines).toEqual([]);
});
it('нет ни WebGPU, ни WebGL2 — ошибка', async () => {
  const log = logger();
  await expect(pickBackend({ gpu: undefined, webgl2: false, forceWebGL: false, log })).rejects.toThrow('no backend');
  await expect(pickBackend({ gpu: withGpu, webgl2: false, forceWebGL: true, log })).rejects.toThrow('no backend');
});
it('WebGPU есть, WebGL2 нет — всё равно webgpu', async () => {
  const log = logger();
  expect(await pickBackend({ gpu: withGpu, webgl2: false, forceWebGL: false, log })).toBe('webgpu');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что копируем', text: 'В three `Renderer.init()` вызывает `backend.init()` в `try`. Если он падает по любой причине (нет `navigator.gpu`, адаптер `null`, устройство не выдано), вызывается `getFallback`, он пишет предупреждение и создаёт WebGL2-бэкенд. Мы повторяем эту логику.' },
      { title: 'Одна ловушка на всё', text: 'Обращение к `gpu.requestAdapter` у `undefined` бросит `TypeError`, пустой адаптер мы бросаем сами, а отклонённый промис бросает `await`. Всё это ловит один `try/catch`: отдельные ветки не нужны.', code: `try {\n  const adapter = await gpu.requestAdapter();\n  if (adapter === null) throw new Error('no adapter');\n  return 'webgpu';\n} catch { log(...); }` },
      { title: 'forceWebGL', text: 'Условие `if (!forceWebGL)` охватывает весь блок с WebGPU: ни опроса, ни сообщения. Падение дальше идёт тем же путём: `webgl2 === true` → `\'webgl2\'`.' },
      { title: 'Последний рубеж', text: 'Ни одного бэкенда нет — бросаем ошибку (у three промис `init()` отклоняется). Страница должна показать запасную картинку или текст, а не пустой холст.' },
    ],
    mistakes: [
      'Проверять только `gpu === undefined`: адаптер `null` и отклонённый промис останутся непойманными.',
      'Писать сообщение и при `forceWebGL`: это не откат, пользователь сам выбрал WebGL2.',
      'Не использовать `await`: тогда `requestAdapter()` вернёт промис, `adapter === null` будет ложным и функция вернёт `webgpu` для любого ответа.',
    ],
  },
  hints: [
    '`try { … } catch { … }` вокруг `await gpu.requestAdapter()` поймает и `undefined.requestAdapter`, и отклонение.',
    'Адаптер `null` — не исключение само по себе. Бросьте его сами, чтобы попасть в `catch`.',
    '`if (!forceWebGL) { … }` — весь блок WebGPU внутри.',
  ],
});

export const lazyRendererTask = exercise({
  id: 'three-webgpu-lazy-renderer',
  title: '🔧 Ленивая инициализация рендерера',
  level: 'S',
  starter: `
// Мини-версия каркаса Renderer из three: инициализация асинхронная, рисовать можно только после неё.
//
// createLazyRenderer(backend, log) возвращает объект с методами:
//   backend.init()      — async, готовит GPU (может отклониться)
//   backend.draw(scene) — рисует кадр
//   backend.dispatch(node) — запускает compute-шейдер
//   log(text)           — консоль
//
//   init()   — запускает backend.init() при ПЕРВОМ вызове и запоминает промис. Повторные вызовы — до, во время и
//              после готовности — возвращают ТОТ ЖЕ промис (тот же объект), backend.init() вызывается ровно один раз.
//              Если инициализация упала, промис остаётся тем же (отклонённым): заново не пробуем.
//              После успешного завершения initialized === true.
//   initialized — свойство (getter): false, пока init не завершился успешно.
//   render(scene)  — не инициализирован → бросить Error('render() called before init'); иначе backend.draw(scene).
//   setAnimationLoop(cb) — async: дождаться init(), потом запомнить cb (cb === null снимает цикл).
//   frame()        — «тик браузера»: если цикл задан, вызывает cb() один раз; если нет — ничего.
//   computeAsync(node) — async: дождаться init(), потом backend.dispatch(node).
//   compute(node)  — готов (initialized) → backend.dispatch(node) сразу и вернуть undefined;
//                    не готов → log('compute() called before init, use computeAsync()') и вернуть computeAsync(node).
function createLazyRenderer(backend, log) {
  return {};
}
`,
  solution: `
function createLazyRenderer(backend, log) {
  let initPromise = null;
  let initialized = false;
  let loop = null;

  const r = {
    get initialized() {
      return initialized;
    },
    init() {
      if (initPromise === null) {
        initPromise = backend.init().then((v) => {
          initialized = true;
          return v;
        });
      }
      return initPromise;
    },
    render(scene) {
      if (!initialized) throw new Error('render() called before init');
      backend.draw(scene);
    },
    async setAnimationLoop(cb) {
      await r.init();
      loop = cb;
    },
    frame() {
      if (loop !== null) loop();
    },
    async computeAsync(node) {
      await r.init();
      backend.dispatch(node);
    },
    compute(node) {
      if (initialized) {
        backend.dispatch(node);
        return undefined;
      }
      log('compute() called before init, use computeAsync()');
      return r.computeAsync(node);
    },
  };
  return r;
}
`,
  tests: `
function fakeBackend({ fail = false } = {}) {
  const calls = { init: 0, draw: [], dispatch: [] };
  return {
    calls,
    init: () => { calls.init++; return fail ? Promise.reject(new Error('no gpu')) : Promise.resolve(); },
    draw: (s) => calls.draw.push(s),
    dispatch: (n) => calls.dispatch.push(n),
  };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

it('render до init бросает, после — рисует', async () => {
  const b = fakeBackend();
  const r = createLazyRenderer(b, () => {});
  expect(() => r.render('scene')).toThrow('render() called before init');
  expect(r.initialized).toBe(false);
  await r.init();
  expect(r.initialized).toBe(true);
  r.render('scene');
  expect(b.calls.draw).toEqual(['scene']);
});
it('init запускает backend.init один раз и возвращает один и тот же промис', async () => {
  const b = fakeBackend();
  const r = createLazyRenderer(b, () => {});
  const p1 = r.init();
  const p2 = r.init();
  expect(p2).toBe(p1);
  await p1;
  expect(r.init()).toBe(p1);
  expect(b.calls.init).toBe(1);
});
it('initialized не становится true до завершения промиса', async () => {
  let done;
  const b = fakeBackend();
  b.init = () => { b.calls.init++; return new Promise((res) => { done = res; }); };
  const r = createLazyRenderer(b, () => {});
  r.init();
  await flush();
  expect(r.initialized).toBe(false);
  expect(() => r.render('s')).toThrow();
  done();
  await flush();
  expect(r.initialized).toBe(true);
});
it('неудачная инициализация не повторяется, ошибка доходит до вызывающего', async () => {
  const b = fakeBackend({ fail: true });
  const r = createLazyRenderer(b, () => {});
  const p = r.init();
  await expect(p).rejects.toThrow('no gpu');
  expect(r.init()).toBe(p);
  await expect(r.init()).rejects.toThrow('no gpu');
  expect(b.calls.init).toBe(1);
  expect(r.initialized).toBe(false);
});
it('setAnimationLoop сам дожидается init; frame вызывает цикл', async () => {
  const b = fakeBackend();
  const r = createLazyRenderer(b, () => {});
  let ticks = 0;
  const p = r.setAnimationLoop(() => ticks++);
  r.frame();
  expect(ticks).toBe(0);
  await p;
  expect(r.initialized).toBe(true);
  r.frame();
  r.frame();
  expect(ticks).toBe(2);
  await r.setAnimationLoop(null);
  r.frame();
  expect(ticks).toBe(2);
  expect(b.calls.init).toBe(1);
});
it('computeAsync ждёт init', async () => {
  const b = fakeBackend();
  const r = createLazyRenderer(b, () => {});
  const p = r.computeAsync('n1');
  expect(b.calls.dispatch).toEqual([]);
  await p;
  expect(b.calls.dispatch).toEqual(['n1']);
});
it('compute до init пишет предупреждение и уходит в computeAsync', async () => {
  const b = fakeBackend();
  const lines = [];
  const r = createLazyRenderer(b, (t) => lines.push(t));
  const p = r.compute('n2');
  expect(lines).toEqual(['compute() called before init, use computeAsync()']);
  expect(p).toBeInstanceOf(Promise);
  expect(b.calls.dispatch).toEqual([]);
  await p;
  expect(b.calls.dispatch).toEqual(['n2']);
});
it('compute после init выполняется сразу, без предупреждения и без промиса', async () => {
  const b = fakeBackend();
  const lines = [];
  const r = createLazyRenderer(b, (t) => lines.push(t));
  await r.init();
  const res = r.compute('n3');
  expect(res).toBeUndefined();
  expect(b.calls.dispatch).toEqual(['n3']);
  expect(lines).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем так устроено', text: 'У WebGPU получение устройства — асинхронный запрос к браузеру. Поэтому конструктор рендерера мгновенный, а настоящая подготовка — в `init()`. Всё, что трогает GPU, должно знать, готов ли рендерер.' },
      { title: 'init: один промис на всех', text: 'Храним `initPromise`. Если он уже есть, возвращаем его же: так два параллельных вызова не создадут два устройства. Флаг `initialized` ставим в `then`, то есть только когда подготовка закончилась успешно.', code: `if (initPromise === null) {\n  initPromise = backend.init().then((v) => { initialized = true; return v; });\n}\nreturn initPromise;` },
      { title: 'Ошибка запоминается', text: 'Если `backend.init()` отклонился, `initPromise` остаётся отклонённым, и повторный `init()` вернёт его же. В three так и сделано (промис не сбрасывается); перезапускать надо, создав новый рендерер.' },
      { title: 'render строгий, цикл и compute мягкие', text: '`render` до готовности бросает: это ошибка программиста. `setAnimationLoop` и `computeAsync` сами ждут `init()`, а `compute` в неготовом состоянии предупреждает и переходит на `computeAsync`.' },
    ],
    mistakes: [
      'Создавать новый промис в каждом `init()`: `backend.init()` будет вызван много раз, а `===` между вызовами не сохранится.',
      'Ставить `initialized = true` сразу при вызове `init()`: `render` в это время пройдёт, хотя GPU ещё не готов.',
      'Сбрасывать `initPromise` в `catch` «чтобы можно было повторить»: на самом деле у three повторной попытки нет, и тест на неповторность это проверяет.',
      'Делать `compute` всегда асинхронным: после инициализации оно должно выполняться сразу и возвращать `undefined`.',
    ],
  },
  hints: [
    'Две переменные: `initPromise` (null до первого вызова) и `initialized` (false до `then`).',
    '`async setAnimationLoop(cb) { await r.init(); loop = cb; }` — обратите внимание, что `r` — тот же объект, а не `this`, если вы возвращаете литерал.',
    'В `compute` ветка «готов» ничего не возвращает, а ветка «не готов» возвращает `computeAsync(node)`.',
  ],
});
