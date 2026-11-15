import { exercise, playground, predict, quiz } from '../../src/data/types';

// ───────────────────────── квизы и предсказание ─────────────────────────

export const outputQuiz = quiz({
  id: 'three-post-output-quiz',
  level: 'M',
  question:
    'Вы заменили `renderer.render(scene, camera)` на `composer.render()` с цепочкой `RenderPass → UnrealBloomPass`. Свечение появилось, но вся картинка стала заметно темнее и контрастнее, чем была. Что вы забыли?',
  code: `const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 1.2, 0.4, 1.0));
// …и больше ничего`,
  options: [
    { text: 'Добавить в конец `OutputPass`: пока рендер идёт в буфер, three не применяет ни тон-маппинг, ни перевод в sRGB, поэтому в конвейере лежат «сырые» линейные числа, а `OutputPass` делает то, что обычно делает сам рендерер при выводе на экран', correct: true, explain: 'Когда `renderer.setRenderTarget` указывает на буфер, программы материалов собираются без тон-маппинга и с линейным выводом (`WebGLPrograms.js`). Линейное 0.2159 без перевода показывается как 0.2159·255 = 55 (тёмно-серый) вместо 128 (средне-серый) — отсюда «темнее и контрастнее».' },
    { text: 'Поставить `renderer.outputColorSpace = THREE.LinearSRGBColorSpace`', explain: 'Это поле как раз и читает `OutputPass`, чтобы решить, переводить ли результат в sRGB. Если сделать его линейным, перевода не будет вовсе, то есть станет ещё темнее.' },
    { text: 'Увеличить `strength` у `UnrealBloomPass`', explain: '`strength` — яркость самого свечения. Темнота относится ко всей картинке, а не только к ореолам.' },
    { text: 'Включить `antialias: true` в `WebGLRenderer`', explain: 'Сглаживание убирает «лесенку» на краях и к яркости и контрасту не относится (к тому же оно действует только на экранный буфер, не на буфер композера).' },
  ],
});

export const msaaQuiz = quiz({
  id: 'three-post-msaa-quiz',
  level: 'M',
  question:
    'Без композера у вас был `new THREE.WebGLRenderer({ antialias: true })` и гладкие края. После подключения `EffectComposer` на краях снова «лесенка», хотя `antialias: true` остался. Почему и что делать?',
  options: [
    { text: 'Сглаживание рендерера (MSAA) работает только для экранного буфера, а композер рисует в свои буферы с `samples = 0`. Лечение: дать буферу `samples: 4` или добавить проход `SMAAPass` (перед `OutputPass`) / `FXAAPass` (после него)', correct: true, explain: 'У `WebGLRenderTarget` по умолчанию `samples = 0` (исходник `RenderTarget.js`). Свой буфер можно передать вторым аргументом `new EffectComposer(renderer, target)`: его клон станет вторым буфером и унаследует `samples`. Каждый вариант платит по-своему: MSAA — памятью, SMAA/FXAA — временем одного прохода.' },
    { text: 'Это баг three: `antialias` надо повторить в `new EffectComposer(renderer, { antialias: true })`', explain: 'У второго аргумента нет такого поля: это готовый `WebGLRenderTarget`, а не набор настроек.' },
    { text: 'Надо поднять `renderer.setPixelRatio` до 3', explain: 'Больше пикселей уменьшает «лесенку», но это дорогое лечение (память растёт в квадрат), и оно не отменяет причину.' },
    { text: 'Надо отключить `OutputPass`', explain: '`OutputPass` на края не влияет: он только применяет тон-маппинг и цветовое пространство.' },
  ],
});

export const memoryQuiz = quiz({
  id: 'three-post-memory-quiz',
  level: 'M',
  question:
    'Холст 1920×1080 CSS-пикселей, `devicePixelRatio = 2`, у композера два буфера с `type: HalfFloatType` (формат RGBA, 4 канала по 2 байта). Сколько видеопамяти занимают только эти два буфера (без буфера глубины и без проходов)?',
  options: [
    { text: 'Около 133 МБ: `3840 × 2160 × 8 байт ≈ 66,4 МБ` на буфер, два буфера', correct: true, explain: 'Буфер в физических пикселях: 1920·2 × 1080·2 = 3840 × 2160 = 8 294 400 пикселей; RGBA16F — 8 байт на пиксель: 66 355 200 байт ≈ 66,4 МБ; два буфера ≈ 132,7 МБ.' },
    { text: 'Около 17 МБ: `1920 × 1080 × 8 байт`', explain: 'Это размер при `devicePixelRatio = 1`. Композер умножает размер на `pixelRatio` (в исходнике `_width * _pixelRatio`), а при 2 в каждой стороне пикселей вдвое больше, то есть вчетверо больше всего.' },
    { text: 'Около 66 МБ: 4 байта на пиксель, как у обычной RGBA-картинки', explain: '4 байта на пиксель — это 8 бит на канал. У `HalfFloatType` каждый из четырёх каналов занимает 2 байта, то есть 8 байт на пиксель; 66 МБ получается только для одного буфера.' },
    { text: 'Около 265 МБ: буфер на каждый из трёх проходов цепочки', explain: 'Число буферов не растёт с числом проходов: проходы по очереди читают из одного и пишут в другой (ping-pong). Исключение — внутренние буферы отдельных проходов, например у bloom.' },
  ],
});

export const composerPredict = predict({
  id: 'three-post-swap-predict',
  level: 'M',
  code: `// Мини-модель цикла EffectComposer.render: два буфера, A читаем, B пишем.
// swap = true — проход пишет в «пишущий» буфер, после него буферы меняются местами.
// swap = false — проход дорисовывает прямо в «читаемый» буфер.
let read = 'A', write = 'B';
const passes = [['render', false], ['blur', true], ['grain', true], ['output', true]];
for (const [name, swap] of passes) {
  console.log(name + ': читает ' + read + ', пишет ' + write);
  if (swap) [read, write] = [write, read];
}`,
  expected: ['render: читает A, пишет B', 'blur: читает A, пишет B', 'grain: читает B, пишет A', 'output: читает A, пишет B'],
});

// ───────────────────────── песочница ─────────────────────────

export const postDemo = playground({
  id: 'three-post-demo',
  env: 'react',
  title: 'Свой мини-композер: сцена → буфер → полноэкранный проход → экран',
  code: `
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

// Без EffectComposer (дополнений three здесь нет), но по тому же принципу:
// 1) сцену рисуем в WebGLRenderTarget, 2) один полноэкранный проход читает его текстуру и рисует на экран.
// Проход делает всё, что делают UnrealBloomPass (одним размытием, упрощённо) и OutputPass (тон-маппинг + sRGB).
export default function App() {
  const host = useRef(null);
  const out = useRef(null);
  const api = useRef({});
  const [half, setHalf] = useState(true);
  const [output, setOutput] = useState(true);
  const [bloom, setBloom] = useState(1);
  const [threshold, setThreshold] = useState(1);
  api.current.opts = { half, output, bloom, threshold };

  useEffect(() => {
    const el = host.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    const canvas = renderer.domElement;
    canvas.style.cssText = 'display:block;width:100%;height:100%';
    el.appendChild(canvas);

    // сцена: тёмный пол и три «неоновых» шара. emissiveIntensity больше 1 — цвет ярче белого (HDR)
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1020');
    scene.add(new THREE.HemisphereLight('#8899cc', '#112', 0.6));
    const sun = new THREE.DirectionalLight('#ffffff', 1.5);
    sun.position.set(3, 5, 4);
    scene.add(sun);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshStandardMaterial({ color: '#8a8f99', roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);
    const glowing = [['#ff7a18', 6, -2], ['#22d3ee', 4, 0], ['#a3e635', 3, 2]];
    for (const [color, intensity, x] of glowing) {
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.6, 32, 16), new THREE.MeshStandardMaterial({ color: '#111111', emissive: color, emissiveIntensity: intensity }));
      ball.position.set(x, 0.6, 0);
      scene.add(ball);
    }
    const box = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#d6d3d1' }));
    box.position.set(-0.6, 0.5, 1.6);
    box.rotation.y = 0.5;
    scene.add(box);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
    camera.position.set(0, 2.6, 6.5);
    camera.lookAt(0, 0.5, 0);

    // полноэкранный проход: прямоугольник 2×2 в координатах экрана (-1..1), камера ему не нужна
    const pass = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        uTexel: { value: new THREE.Vector2() },
        uOutput: { value: 1 },
        uBloom: { value: 1 },
        uThreshold: { value: 1 },
      },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: \`
        uniform sampler2D tDiffuse;
        uniform vec2 uTexel;          // размер одного пикселя буфера в долях 0..1
        uniform float uOutput, uBloom, uThreshold;
        varying vec2 vUv;
        vec3 toSrgb(vec3 c) {
          return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
        }
        void main() {
          vec3 col = texture2D(tDiffuse, vUv).rgb;
          // «свечение»: усредняем то, что выше порога, в окне 13×13 с шагом в 3 пикселя
          vec3 glow = vec3(0.0);
          float sum = 0.0;
          for (int i = -6; i <= 6; i++) {
            for (int j = -6; j <= 6; j++) {
              vec2 o = vec2(float(i), float(j));
              float w = exp(-dot(o, o) / 18.0);
              vec3 s = texture2D(tDiffuse, vUv + o * uTexel * 3.0).rgb;
              glow += max(s - vec3(uThreshold), 0.0) * w;
              sum += w;
            }
          }
          col += uBloom * 6.0 * glow / sum;
          if (uOutput > 0.5) {
            col = col / (1.0 + col);   // тон-маппинг Рейнхарда: любое число > 1 → меньше 1
            col = toSrgb(col);         // линейные числа → sRGB
          }
          gl_FragColor = vec4(col, 1.0);
        }
      \`,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), pass);
    quad.frustumCulled = false;
    const quadScene = new THREE.Scene();
    quadScene.add(quad);
    const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    let target = null;
    function render() {
      const o = api.current.opts;
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      const type = o.half ? THREE.HalfFloatType : THREE.UnsignedByteType;
      if (!target || target.width !== size.x || target.height !== size.y || target.texture.type !== type) {
        if (target) target.dispose();
        target = new THREE.WebGLRenderTarget(size.x, size.y, { type });
      }
      renderer.setRenderTarget(target);      // 1) рисуем сцену в буфер
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);        // 2) обратно на экран
      pass.uniforms.tDiffuse.value = target.texture;
      pass.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
      pass.uniforms.uOutput.value = o.output ? 1 : 0;
      pass.uniforms.uBloom.value = o.bloom;
      pass.uniforms.uThreshold.value = o.threshold;
      renderer.render(quadScene, quadCamera); // 3) проход читает буфер и выводит на экран
      const bytes = size.x * size.y * (o.half ? 8 : 4);
      out.current.textContent =
        'буфер ' + size.x + '×' + size.y + ', ' + (o.half ? '16 бит на канал (HalfFloat)' : '8 бит на канал') +
        ' = ' + (bytes / 1e6).toFixed(1) + ' МБ · OutputPass: ' + (o.output ? 'есть' : 'нет');
    }
    api.current.render = render;

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      render();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    return () => {
      ro.disconnect();
      if (target) target.dispose();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
      pass.dispose();
      quad.geometry.dispose();
      renderer.dispose();
      el.removeChild(canvas);
      api.current.render = null;
    };
  }, []);

  // сцена статична: перерисовываем только при смене настроек (без requestAnimationFrame)
  useEffect(() => { if (api.current.render) api.current.render(); }, [half, output, bloom, threshold]);

  return (
    <div style={{ fontFamily: 'sans-serif', padding: '0 0 0 48px' }}>
      <div ref={host} style={{ height: 320 }} />
      <div style={{ marginTop: 6, fontSize: 14, display: 'flex', flexWrap: 'wrap', gap: '4px 16px', alignItems: 'center' }}>
        <label><input type="checkbox" checked={output} onChange={(e) => setOutput(e.target.checked)} /> OutputPass (тон-маппинг + sRGB)</label>
        <label><input type="checkbox" checked={half} onChange={(e) => setHalf(e.target.checked)} /> буфер 16 бит (HalfFloat)</label>
        <label>свечение {bloom.toFixed(1)} <input type="range" min="0" max="3" step="0.1" value={bloom} onChange={(e) => setBloom(+e.target.value)} /></label>
        <label>порог {threshold.toFixed(1)} <input type="range" min="0" max="3" step="0.1" value={threshold} onChange={(e) => setThreshold(+e.target.value)} /></label>
      </div>
      <pre ref={out} style={{ margin: '6px 0 0', fontSize: 13 }}></pre>
      <div style={{ fontSize: 13, opacity: 0.8 }}>Выключи OutputPass: картинка станет тёмной и контрастной (линейные числа показаны как есть). Выключи «16 бит»: яркость обрезается до 1, и свечение с порогом 1 пропадает.</div>
    </div>
  );
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const composerModel = exercise({
  id: 'three-post-composer',
  title: 'Модель EffectComposer: куда пишет и откуда читает каждый проход',
  level: 'M',
  starter: `
// simulateComposer(passes, options) -> массив шагов по ВКЛЮЧЁННЫМ проходам, в порядке выполнения.
// passes: [{ name, needsSwap, enabled }]. needsSwap по умолчанию true, enabled по умолчанию true.
// Как устроен EffectComposer (three r187):
//  • два буфера: читаемый 'rt2' и пишущий 'rt1' (в начале именно так);
//  • проход получает (read, write); если у него needsSwap === true, после прохода буферы меняются местами;
//    если needsSwap === false — проход дорисовывает прямо в читаемый буфер, обмена нет;
//  • выключенный проход (enabled === false) пропускается целиком: обмена тоже нет;
//  • ПОСЛЕДНИЙ из включённых проходов рисует на экран (toScreen: true), если options.renderToScreen !== false.
// Шаг: { pass, read, write, toScreen, result }
//   pass — имя; read / write — буферы, которые проход получил; toScreen — рисует ли он на экран;
//   result — куда попал его результат: 'screen', а иначе буфер write (если needsSwap) или read (если нет).
function simulateComposer(passes, options = {}) {
  return [];
}
`,
  solution: `
function simulateComposer(passes, options = {}) {
  const renderToScreen = options.renderToScreen !== false;
  let read = 'rt2';
  let write = 'rt1';
  let last = -1;
  passes.forEach((p, i) => {
    if (p.enabled !== false) last = i;
  });
  const steps = [];
  passes.forEach((p, i) => {
    if (p.enabled === false) return;
    const swap = p.needsSwap !== false;
    const toScreen = renderToScreen && i === last;
    steps.push({ pass: p.name, read, write, toScreen, result: toScreen ? 'screen' : swap ? write : read });
    if (swap) [read, write] = [write, read];
  });
  return steps;
}
`,
  tests: `
const R = { name: 'render', needsSwap: false };
const B = { name: 'bloom', needsSwap: false };
const O = { name: 'output', needsSwap: true };

it('RenderPass, UnrealBloomPass, OutputPass: первые два дорисовывают в читаемый буфер, обмена нет (как в настоящем композере r187)', () => {
  expect(simulateComposer([R, B, O])).toEqual([
    { pass: 'render', read: 'rt2', write: 'rt1', toScreen: false, result: 'rt2' },
    { pass: 'bloom', read: 'rt2', write: 'rt1', toScreen: false, result: 'rt2' },
    { pass: 'output', read: 'rt2', write: 'rt1', toScreen: true, result: 'screen' },
  ]);
});
it('проходы с needsSwap меняют буферы местами после себя', () => {
  const steps = simulateComposer([R, { name: 'grain', needsSwap: true }, { name: 'vignette', needsSwap: true }, O]);
  expect(steps.map((s) => [s.pass, s.read, s.write])).toEqual([
    ['render', 'rt2', 'rt1'],
    ['grain', 'rt2', 'rt1'],
    ['vignette', 'rt1', 'rt2'],
    ['output', 'rt2', 'rt1'],
  ]);
  expect(steps[1].result).toBe('rt1');
  expect(steps[2].result).toBe('rt2');
  expect(steps[3]).toMatchObject({ toScreen: true, result: 'screen' });
});
it('needsSwap не указан — считается true (так по умолчанию в Pass)', () => {
  const steps = simulateComposer([{ name: 'a' }, { name: 'b' }, { name: 'c' }]);
  expect(steps.map((s) => s.read)).toEqual(['rt2', 'rt1', 'rt2']);
  expect(steps[0].result).toBe('rt1');
});
it('выключенный проход пропускается и не меняет буферы', () => {
  const steps = simulateComposer([R, { name: 'grain', needsSwap: true, enabled: false }, O]);
  expect(steps.map((s) => s.pass)).toEqual(['render', 'output']);
  expect(steps[1]).toMatchObject({ read: 'rt2', write: 'rt1' });
});
it('на экран рисует последний ВКЛЮЧЁННЫЙ проход, даже если после него есть выключенные', () => {
  const steps = simulateComposer([R, O, { name: 'fxaa', needsSwap: true, enabled: false }]);
  expect(steps.map((s) => s.toScreen)).toEqual([false, true]);
  expect(steps[1].result).toBe('screen');
});
it('если отключить OutputPass, на экран пойдёт предыдущий проход', () => {
  const steps = simulateComposer([R, B, { ...O, enabled: false }]);
  expect(steps.map((s) => s.toScreen)).toEqual([false, true]);
  expect(steps[1]).toMatchObject({ pass: 'bloom', result: 'screen' });
});
it('renderToScreen: false — на экран не рисует никто, результат лежит в буфере', () => {
  const steps = simulateComposer([R, O], { renderToScreen: false });
  expect(steps.every((s) => s.toScreen === false)).toBe(true);
  expect(steps[1].result).toBe('rt1');
});
it('пустая цепочка — пустой результат; входной массив не меняется', () => {
  expect(simulateComposer([])).toEqual([]);
  const input = [R, O];
  const copy = JSON.stringify(input);
  simulateComposer(input);
  expect(JSON.stringify(input)).toBe(copy);
});
`,
  hints: [
    'Заведи две переменные `read = "rt2"` и `write = "rt1"` и пройди по проходам в порядке массива. Проход без `enabled: false` даёт шаг: запиши `read` и `write` ДО обмена.',
    'Чтобы узнать, какой проход последний из включённых, заранее найди его индекс: пройди по массиву и запоминай индекс каждого прохода, у которого `enabled !== false`.',
    'После шага, если `needsSwap !== false`, поменяй буферы: `[read, write] = [write, read]`. Результат шага: `"screen"`, если он на экране; иначе `write` при обмене и `read` без обмена.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем два буфера', text: 'Проход читает картинку предыдущего и пишет свою. Читать и писать в одну и ту же текстуру одновременно нельзя (GPU запрещает «петлю»), поэтому буфера два: из одного читаем, в другой пишем, после прохода меняем роли.' },
      { title: 'Начальное состояние', text: 'В настоящем композере `writeBuffer = renderTarget1`, `readBuffer = renderTarget2`. Поэтому первый проход получает `read = rt2`, `write = rt1`.', code: `let read = 'rt2';\nlet write = 'rt1';` },
      { title: 'Один проход', text: 'Для каждого включённого прохода запоминаем, что он получил, и считаем, куда попал результат. `needsSwap = false` (RenderPass, UnrealBloomPass) значит «рисую прямо в читаемый буфер»: результат остаётся в `read`, обмена нет.', code: `const swap = p.needsSwap !== false;\nsteps.push({ pass: p.name, read, write, toScreen, result: toScreen ? 'screen' : swap ? write : read });\nif (swap) [read, write] = [write, read];` },
      { title: 'Кто рисует на экран', text: 'В `EffectComposer.render` есть `isLastEnabledPass`: он ищет включённый проход правее. Если такого нет, проход последний и получает `renderToScreen = true`. Выключенные проходы пропускаются в самом начале цикла, поэтому они не двигают ни буферы, ни «последнего».' },
    ],
    mistakes: [
      'Поменять буферы и у `needsSwap: false`-проходов: RenderPass и UnrealBloomPass дорисовывают в читаемый буфер, обмен ломает всю цепочку.',
      'Считать «последним» проход, стоящий в конце массива, даже если он выключен: на экран попадёт то, что рисует последний включённый.',
      'Записать `read` и `write` после обмена, а не до: шаг описывает то, что проход получил.',
    ],
  },
});

export const pipelineLint = exercise({
  id: 'three-post-lint',
  title: 'Проверка порядка проходов: lintPipeline',
  level: 'M',
  starter: `
// lintPipeline(passes) -> массив проблем [{ rule, index }], отсортированный по index (при равных — по порядку правил ниже).
// passes: [{ kind, enabled }]; kind: 'render' | 'ssao' | 'bloom' | 'effect' | 'smaa' | 'fxaa' | 'output'.
// enabled по умолчанию true; выключенные проходы игнорируем (но index — это место в ИСХОДНОМ массиве).
// Правила (почему — в уроке, раздел про OutputPass):
//  'render-first'       — первый включённый проход должен быть 'render': index этого первого прохода.
//  'no-output'          — в непустой цепочке нет включённого 'output': index -1.
//  'two-outputs'        — каждый 'output' кроме первого (иначе тон-маппинг применится дважды): index этого прохода.
//  'linear-after-output' — 'ssao', 'bloom' или 'smaa' стоит ПОСЛЕ включённого 'output': они работают в линейных HDR-числах.
//  'fxaa-before-output' — 'fxaa' стоит ДО включённого 'output' (его считают по sRGB-картинке, то есть после вывода).
// Пустая цепочка (нет включённых проходов) — проблем нет.
function lintPipeline(passes) {
  return [];
}
`,
  solution: `
function lintPipeline(passes) {
  const items = passes.map((p, index) => ({ kind: p.kind, index, enabled: p.enabled !== false })).filter((p) => p.enabled);
  if (items.length === 0) return [];
  const problems = [];
  if (items[0].kind !== 'render') problems.push({ rule: 'render-first', index: items[0].index });
  const outputs = items.filter((p) => p.kind === 'output');
  if (outputs.length === 0) problems.push({ rule: 'no-output', index: -1 });
  outputs.slice(1).forEach((p) => problems.push({ rule: 'two-outputs', index: p.index }));
  const firstOutput = outputs.length ? outputs[0].index : Infinity;
  const lastOutput = outputs.length ? outputs[outputs.length - 1].index : -1;
  for (const p of items) {
    if (['ssao', 'bloom', 'smaa'].includes(p.kind) && p.index > firstOutput) problems.push({ rule: 'linear-after-output', index: p.index });
    if (p.kind === 'fxaa' && p.index < lastOutput) problems.push({ rule: 'fxaa-before-output', index: p.index });
  }
  return problems.sort((a, b) => a.index - b.index);
}
`,
  tests: `
const k = (...kinds) => kinds.map((kind) => ({ kind }));

it('правильная цепочка: render, bloom, output, fxaa — без замечаний', () => {
  expect(lintPipeline(k('render', 'bloom', 'output', 'fxaa'))).toEqual([]);
});
it('минимум — render и output', () => {
  expect(lintPipeline(k('render', 'output'))).toEqual([]);
});
it('пустая цепочка и цепочка из выключенных проходов — без замечаний', () => {
  expect(lintPipeline([])).toEqual([]);
  expect(lintPipeline([{ kind: 'bloom', enabled: false }])).toEqual([]);
});
it('нет OutputPass — no-output с индексом -1 (он идёт первым при сортировке)', () => {
  expect(lintPipeline(k('render', 'bloom'))).toEqual([{ rule: 'no-output', index: -1 }]);
});
it('bloom после output — linear-after-output; то же для ssao и smaa', () => {
  expect(lintPipeline(k('render', 'output', 'bloom'))).toEqual([{ rule: 'linear-after-output', index: 2 }]);
  expect(lintPipeline(k('render', 'output', 'ssao', 'smaa'))).toEqual([
    { rule: 'linear-after-output', index: 2 },
    { rule: 'linear-after-output', index: 3 },
  ]);
});
it('fxaa до output — fxaa-before-output; fxaa без output — только no-output (дубля нет)', () => {
  expect(lintPipeline(k('render', 'fxaa', 'output'))).toEqual([{ rule: 'fxaa-before-output', index: 1 }]);
  expect(lintPipeline(k('render', 'fxaa'))).toEqual([{ rule: 'no-output', index: -1 }]);
});
it('второй OutputPass — two-outputs (первый не считается)', () => {
  expect(lintPipeline(k('render', 'output', 'effect', 'output'))).toEqual([{ rule: 'two-outputs', index: 3 }]);
});
it('render не первым — render-first с индексом первого включённого прохода', () => {
  expect(lintPipeline(k('bloom', 'render', 'output'))).toEqual([{ rule: 'render-first', index: 0 }]);
  expect(lintPipeline(k('render', 'output').map((p) => ({ ...p })).reverse())).toEqual([
    { rule: 'render-first', index: 0 },
  ]);
});
it('выключенные проходы игнорируются, но индекс — из исходного массива', () => {
  const passes = [{ kind: 'render' }, { kind: 'output', enabled: false }, { kind: 'bloom' }, { kind: 'output' }];
  expect(lintPipeline(passes)).toEqual([]);
  const passes2 = [{ kind: 'render' }, { kind: 'output' }, { kind: 'bloom', enabled: false }, { kind: 'smaa' }];
  expect(lintPipeline(passes2)).toEqual([{ rule: 'linear-after-output', index: 3 }]);
});
it('два замечания на одном проходе — в порядке правил из условия', () => {
  expect(lintPipeline(k('fxaa', 'output'))).toEqual([
    { rule: 'render-first', index: 0 },
    { rule: 'fxaa-before-output', index: 0 },
  ]);
});
it('несколько замечаний сразу: порядок по индексу', () => {
  expect(lintPipeline(k('effect', 'fxaa', 'output', 'bloom'))).toEqual([
    { rule: 'render-first', index: 0 },
    { rule: 'fxaa-before-output', index: 1 },
    { rule: 'linear-after-output', index: 3 },
  ]);
});
`,
  hints: [
    'Сначала выбрось выключенные проходы, но запомни исходный индекс у каждого оставшегося (`map((p, index) => ...)` до `filter`).',
    'Правила независимы: пройди по оставшимся проходам и добавляй проблемы в массив. Для «после output» тебе нужен индекс первого `output`, для «до output» — индекс последнего.',
    'Не создавай `fxaa-before-output`, если `output` нет совсем (тогда последний индекс `-1`, и условие `index < -1` не сработает само). В конце отсортируй по `index`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что проверяем', text: 'Рабочая цепочка выглядит так: рендер сцены → линейные эффекты (SSAO, bloom, SMAA) → `OutputPass` → эффекты в sRGB (FXAA). Правила — это проверка этого порядка по числам (почему именно так, объяснено в уроке).' },
      { title: 'Индексы исходного массива', text: 'Отчёт указывает места в массиве, который написал разработчик, поэтому индекс берём до фильтрации выключенных.', code: `const items = passes\n  .map((p, index) => ({ kind: p.kind, index, enabled: p.enabled !== false }))\n  .filter((p) => p.enabled);` },
      { title: 'Правила по одному', text: 'Первый проход: не `render` — `render-first`. Нет `output` — `no-output` (индекс −1). Лишние `output` — `two-outputs`. Для линейных проходов сравниваем индекс с первым `output`, для `fxaa` — с последним.' },
      { title: 'Сортировка', text: 'Сортируем по индексу, а при равенстве — по порядку правил из условия: так результат одинаков при любой реализации.' },
    ],
    mistakes: [
      'Считать индекс после фильтрации: тогда проблемы указывают не на те проходы.',
      'Создавать `fxaa-before-output` для цепочки без `output`: проблема там одна (`no-output`), лишнее замечание сбивает.',
      'Сравнивать с последним `output` для линейных проходов: достаточно, чтобы проход оказался ПОСЛЕ первого `output`.',
    ],
  },
});

export const postUniforms = exercise({
  id: 'three-post-uniforms',
  title: 'Uniforms прохода: время и разрешение',
  level: 'J',
  env: 'react',
  starter: `
import * as THREE from 'three';

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

// makePostMaterial(fragmentShader) -> THREE.ShaderMaterial полноэкранного прохода:
//   uniforms: tDiffuse { value: null }, uTime { value: 0 }, uResolution { value: new THREE.Vector2(1, 1) };
//   vertexShader: VERTEX; fragmentShader — переданный; depthTest и depthWrite выключены (проход ничего не «закрывает»).
export function makePostMaterial(fragmentShader) {
  return null;
}

// resizePost(material, cssWidth, cssHeight, pixelRatio): записать в uResolution размер в ФИЗИЧЕСКИХ пикселях
//   (так gl_FragCoord видит холст): floor(css * pixelRatio) по каждой стороне, как у renderer.getDrawingBufferSize.
//   Менять надо тот же объект Vector2, а не подставлять новый.
export function resizePost(material, cssWidth, cssHeight, pixelRatio) {}

// tickPost(material, dt, maxStep = 0.1) -> новое значение uTime. dt — секунды с прошлого кадра.
//   Время растёт на min(dt, maxStep) (после возврата во вкладку dt может быть минутой — картинка не должна «прыгать»);
//   отрицательный dt не двигает время назад.
export function tickPost(material, dt, maxStep = 0.1) {
  return 0;
}
`,
  solution: `
import * as THREE from 'three';

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export function makePostMaterial(fragmentShader) {
  return new THREE.ShaderMaterial({
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader: VERTEX,
    fragmentShader,
    depthTest: false,
    depthWrite: false,
  });
}

export function resizePost(material, cssWidth, cssHeight, pixelRatio) {
  material.uniforms.uResolution.value.set(Math.floor(cssWidth * pixelRatio), Math.floor(cssHeight * pixelRatio));
}

export function tickPost(material, dt, maxStep = 0.1) {
  const step = Math.min(Math.max(dt, 0), maxStep);
  material.uniforms.uTime.value += step;
  return material.uniforms.uTime.value;
}
`,
  tests: `
const FRAG = 'varying vec2 vUv; uniform sampler2D tDiffuse; void main() { gl_FragColor = texture2D(tDiffuse, vUv); }';

it('makePostMaterial: настоящий ShaderMaterial с тремя uniform-ами и нужными шейдерами', () => {
  const m = makePostMaterial(FRAG);
  expect(m).toBeInstanceOf(THREE.ShaderMaterial);
  expect(Object.keys(m.uniforms).sort()).toEqual(['tDiffuse', 'uResolution', 'uTime']);
  expect(m.uniforms.tDiffuse.value).toBe(null);
  expect(m.uniforms.uTime.value).toBe(0);
  expect(m.uniforms.uResolution.value).toBeInstanceOf(THREE.Vector2);
  expect(m.fragmentShader).toBe(FRAG);
  expect(m.vertexShader).toContain('gl_Position');
});
it('makePostMaterial: разрешение до первого resizePost — (1, 1), а не нули (деление на ноль в шейдере)', () => {
  const m = makePostMaterial(FRAG);
  expect([m.uniforms.uResolution.value.x, m.uniforms.uResolution.value.y]).toEqual([1, 1]);
});
it('makePostMaterial: проход не пишет и не проверяет глубину', () => {
  const m = makePostMaterial(FRAG);
  expect(m.depthTest).toBe(false);
  expect(m.depthWrite).toBe(false);
});
it('два материала не делят uniform-ы', () => {
  const a = makePostMaterial(FRAG);
  const b = makePostMaterial(FRAG);
  tickPost(a, 0.05);
  expect(b.uniforms.uTime.value).toBe(0);
  expect(a.uniforms.uResolution.value).not.toBe(b.uniforms.uResolution.value);
});
it('resizePost: размер в физических пикселях (CSS × pixelRatio)', () => {
  const m = makePostMaterial(FRAG);
  resizePost(m, 400, 300, 2);
  expect(m.uniforms.uResolution.value.x).toBe(800);
  expect(m.uniforms.uResolution.value.y).toBe(600);
  resizePost(m, 400, 300, 1);
  expect([m.uniforms.uResolution.value.x, m.uniforms.uResolution.value.y]).toEqual([400, 300]);
});
it('resizePost: дробное значение округляется вниз, как у renderer.getDrawingBufferSize', () => {
  const m = makePostMaterial(FRAG);
  resizePost(m, 333, 201, 1.5);
  expect([m.uniforms.uResolution.value.x, m.uniforms.uResolution.value.y]).toEqual([499, 301]);
});
it('resizePost: объект Vector2 тот же (меняем значение, а не подставляем новое)', () => {
  const m = makePostMaterial(FRAG);
  const v = m.uniforms.uResolution.value;
  const holder = m.uniforms.uResolution;
  resizePost(m, 100, 100, 2);
  expect(m.uniforms.uResolution).toBe(holder);
  expect(m.uniforms.uResolution.value).toBe(v);
});
it('tickPost: время накапливается и возвращается', () => {
  const m = makePostMaterial(FRAG);
  expect(tickPost(m, 0.016)).toBeCloseTo(0.016, 10);
  expect(tickPost(m, 0.016)).toBeCloseTo(0.032, 10);
  expect(m.uniforms.uTime.value).toBeCloseTo(0.032, 10);
});
it('tickPost: слишком большой dt обрезается до maxStep (по умолчанию 0.1), свой maxStep тоже работает', () => {
  const m = makePostMaterial(FRAG);
  expect(tickPost(m, 60)).toBeCloseTo(0.1, 10);
  expect(tickPost(m, 60, 0.5)).toBeCloseTo(0.6, 10);
});
it('tickPost: отрицательный dt время назад не двигает', () => {
  const m = makePostMaterial(FRAG);
  tickPost(m, 0.05);
  expect(tickPost(m, -1)).toBeCloseTo(0.05, 10);
});
`,
  hints: [
    '`new THREE.ShaderMaterial({ uniforms: {…}, vertexShader, fragmentShader, depthTest: false, depthWrite: false })`. Каждый uniform — объект вида `{ value: … }`; создавай их внутри функции, чтобы два материала не делили один объект.',
    'В `resizePost` не пиши `uniforms.uResolution = …` и не `value = new Vector2`: возьми готовый `material.uniforms.uResolution.value` и вызови у него `.set(x, y)`. Размер — `Math.floor(css * pixelRatio)`.',
    'В `tickPost`: шаг = `Math.min(Math.max(dt, 0), maxStep)`; прибавь к `uTime.value` и верни новое значение.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что нужно проходу', text: 'Полноэкранный проход читает картинку (`tDiffuse`), знает время (`uTime`, чтобы зерно или волна менялись) и размер холста (`uResolution`, чтобы считать долю экрана: `gl_FragCoord.xy / uResolution`).' },
      { title: 'Материал', text: 'Это обычный `ShaderMaterial`. Его можно создать без WebGL — поэтому его поля и проверяются тестами. Глубина не нужна: проход рисует один прямоугольник поверх всего.', code: `new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false })` },
      { title: 'Разрешение в физических пикселях', text: '`gl_FragCoord` измеряется в пикселях холста с учётом `devicePixelRatio`. Холст 400×300 CSS при `pixelRatio = 2` — это 800×600 пикселей, и `gl_FragCoord.x` идёт от 0 до 800. Если разделить на 400, доля уйдёт за 1 (до 2), а эффект «поедет» вдвое. Поэтому в uniform кладут размер буфера, а не CSS-размер.', code: `uniforms.uResolution.value.set(Math.floor(w * dpr), Math.floor(h * dpr));` },
      { title: 'Время с ограничением шага', text: 'Вкладка в фоне не рисует кадры, и первый `dt` после возврата может быть минутой. Ограничение шага (`min(dt, 0.1)`) не даёт анимации скакнуть.', code: `uTime.value += Math.min(Math.max(dt, 0), maxStep);` },
    ],
    mistakes: [
      'Подставлять новый объект в `uniforms.uResolution` на каждом ресайзе: уже созданная программа держит ссылку на старый объект, и новое значение до шейдера не дойдёт (правило из 42/19: создавать один раз, менять `.value`).',
      'Класть в `uResolution` CSS-размер: на экранах с `devicePixelRatio = 2` эффект получится вдвое больше задуманного.',
      'Прибавлять `dt` без ограничения: после возврата во вкладку анимация прыгает.',
    ],
  },
});

export const patchMaterial = exercise({
  id: 'three-post-patch',
  title: '🔧 patchMaterial: безопасная правка встроенного материала через onBeforeCompile',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// patchMaterial(material, spec) -> { uniforms }
// Правит шейдер готового материала перед компиляцией (material.onBeforeCompile). Three вызывает его с объектом
// shader = { vertexShader, fragmentShader, uniforms } — строки ещё содержат директивы вроде «#include <begin_vertex>».
//
// spec = {
//   uniforms: { имя: { type: 'float' | 'vec3' | …, value } },   // type — тип в GLSL
//   vertex:   [ { after | before | replace: 'имя куска', code: 'GLSL' }, … ],
//   fragment: [ … то же … ],
// }
//
// Что делает onBeforeCompile (по порядку):
//  0) сначала вызывает onBeforeCompile, который уже был у материала (цепочка): так работают и два patchMaterial подряд;
//  1) кладёт в shader.uniforms ОБЪЕКТЫ { value }, которые patchMaterial вернул наружу ({ uniforms }): те же самые,
//     а не копии — снаружи меняют .value;
//  2) в КАЖДЫЙ из двух шейдеров вставляет объявления «uniform <type> <имя>;» (по строке на uniform, в порядке spec.uniforms)
//     сразу после строки #include <common> — через перевод строки: '#include <common>\\nuniform float uTime;';
//  3) применяет правки по порядку: для {after: 'x', code} — «#include <x>» + перевод строки + code;
//     для {before: 'x', code} — code + перевод строки + «#include <x>»; для {replace: 'x', code} — вместо директивы только code.
//     Ищется первое вхождение строки '#include <x>' (подстрока, табуляция перед ней остаётся на месте).
//     Нет такой директивы — бросить Error с текстом: patchMaterial: #include <x> не найден в vertex-шейдере
//     (или в fragment-шейдере). Молчаливый «ничего не произошло» — это и есть главная ловушка onBeforeCompile;
//  4) code может содержать символы $& и $1: их надо вставить как есть (у String.replace с текстом они «магические»).
//
// Ключ кэша программ. Three кэширует скомпилированные программы по ключу, а ключ по умолчанию — ТЕКСТ функции
// onBeforeCompile (у всех таких замыканий он одинаков). Задай material.customProgramCacheKey: прежний ключ
// материала (взять до подмены onBeforeCompile!), затем '|' и JSON.stringify([список «имя:тип» uniform-ов, vertex, fragment]).
// Значения uniform-ов в ключ НЕ входят: они меняют число, а не текст шейдера.
export function patchMaterial(material, spec) {
  return { uniforms: {} };
}
`,
  solution: `
import * as THREE from 'three';

export function patchMaterial(material, spec) {
  const uniformSpec = spec.uniforms || {};
  const vertexPatches = spec.vertex || [];
  const fragmentPatches = spec.fragment || [];
  const uniforms = {};
  for (const name of Object.keys(uniformSpec)) uniforms[name] = { value: uniformSpec[name].value };
  const declarations = Object.keys(uniformSpec)
    .map((name) => 'uniform ' + uniformSpec[name].type + ' ' + name + ';')
    .join('\\n');

  const insert = (source, anchor, text, stage) => {
    const directive = '#include <' + anchor + '>';
    if (!source.includes(directive)) throw new Error('patchMaterial: ' + directive + ' не найден в ' + stage + '-шейдере');
    return source.replace(directive, () => text(directive));
  };
  const patchStage = (source, patches, stage) => {
    let result = source;
    if (declarations) result = insert(result, 'common', (d) => d + '\\n' + declarations, stage);
    for (const p of patches) {
      if (p.after !== undefined) result = insert(result, p.after, (d) => d + '\\n' + p.code, stage);
      else if (p.before !== undefined) result = insert(result, p.before, (d) => p.code + '\\n' + d, stage);
      else result = insert(result, p.replace, () => p.code, stage);
    }
    return result;
  };

  const previousKey = material.customProgramCacheKey();
  const previousHook = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previousHook.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = patchStage(shader.vertexShader, vertexPatches, 'vertex');
    shader.fragmentShader = patchStage(shader.fragmentShader, fragmentPatches, 'fragment');
  };
  const key = previousKey + '|' + JSON.stringify([Object.keys(uniformSpec).map((n) => n + ':' + uniformSpec[n].type), vertexPatches, fragmentPatches]);
  material.customProgramCacheKey = () => key;
  return { uniforms };
}
`,
  tests: `
const std = () => ({ vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: {} });
const lineAfter = (src, needle) => { const i = src.indexOf(needle); return src.slice(i + needle.length).split('\\n').slice(0, 3); };

it('uniform-ы: shader.uniforms получает те же объекты { value }, что вернул patchMaterial', () => {
  const m = new THREE.MeshStandardMaterial();
  const { uniforms } = patchMaterial(m, { uniforms: { uTime: { type: 'float', value: 0 }, uTint: { type: 'vec3', value: new THREE.Color('#f00') } } });
  const shader = std();
  m.onBeforeCompile(shader);
  expect(shader.uniforms.uTime).toBe(uniforms.uTime);
  expect(shader.uniforms.uTint).toBe(uniforms.uTint);
  expect(uniforms.uTime.value).toBe(0);
  expect(uniforms.uTint.value.r).toBe(1);
  uniforms.uTime.value = 5;
  expect(shader.uniforms.uTime.value).toBe(5);
});
it('объявления вставлены в оба шейдера сразу после #include <common>, по строке на uniform', () => {
  const m = new THREE.MeshStandardMaterial();
  patchMaterial(m, { uniforms: { uTime: { type: 'float', value: 0 }, uAmp: { type: 'float', value: 1 } } });
  const shader = std();
  m.onBeforeCompile(shader);
  for (const src of [shader.vertexShader, shader.fragmentShader]) {
    expect(src).toContain('#include <common>\\nuniform float uTime;\\nuniform float uAmp;');
    expect(src.split('uniform float uTime;').length - 1).toBe(1);
  }
});
it('after: код идёт сразу после директивы', () => {
  const m = new THREE.MeshStandardMaterial();
  patchMaterial(m, { vertex: [{ after: 'begin_vertex', code: 'transformed.y += 1.0;' }] });
  const shader = std();
  m.onBeforeCompile(shader);
  expect(shader.vertexShader).toContain('#include <begin_vertex>\\ntransformed.y += 1.0;');
});
it('before: код идёт перед директивой; replace: директива заменена кодом', () => {
  const m = new THREE.MeshStandardMaterial();
  patchMaterial(m, {
    fragment: [
      { before: 'dithering_fragment', code: '// before' },
      { replace: 'tonemapping_fragment', code: '// replaced' },
    ],
  });
  const shader = std();
  m.onBeforeCompile(shader);
  expect(shader.fragmentShader).toContain('\\t// before\\n#include <dithering_fragment>');
  expect(shader.fragmentShader).not.toContain('#include <tonemapping_fragment>');
  expect(shader.fragmentShader).toContain('// replaced');
});
it('несколько правок одного куска применяются все', () => {
  const m = new THREE.MeshStandardMaterial();
  patchMaterial(m, { vertex: [{ after: 'begin_vertex', code: '// one' }, { before: 'begin_vertex', code: '// two' }] });
  const shader = std();
  m.onBeforeCompile(shader);
  expect(shader.vertexShader).toContain('// one');
  expect(shader.vertexShader).toContain('// two');
  expect(shader.vertexShader.indexOf('// two')).toBeLessThan(shader.vertexShader.indexOf('// one'));
});
it('директивы нет — ошибка с именем куска и шейдера (не молчаливый пропуск)', () => {
  const m = new THREE.MeshStandardMaterial();
  patchMaterial(m, { fragment: [{ after: 'нет_такого_куска', code: 'x' }] });
  expect(() => m.onBeforeCompile(std())).toThrow(/#include <нет_такого_куска>.*fragment/);
  const m2 = new THREE.MeshStandardMaterial();
  patchMaterial(m2, { vertex: [{ after: 'map_fragment', code: 'x' }] });
  expect(() => m2.onBeforeCompile(std())).toThrow(/#include <map_fragment>.*vertex/);
});
it('символы $& и $1 в коде вставляются как есть', () => {
  const m = new THREE.MeshStandardMaterial();
  patchMaterial(m, { vertex: [{ after: 'begin_vertex', code: '// $& $1 $$' }] });
  const shader = std();
  m.onBeforeCompile(shader);
  expect(shader.vertexShader).toContain('#include <begin_vertex>\\n// $& $1 $$');
});
it('другие директивы и содержимое не затронуты, исходный ShaderLib не изменён', () => {
  const m = new THREE.MeshStandardMaterial();
  const before = THREE.ShaderLib.standard.vertexShader;
  patchMaterial(m, { vertex: [{ after: 'begin_vertex', code: '// x' }] });
  const shader = std();
  m.onBeforeCompile(shader);
  expect(shader.vertexShader.replace('\\n// x', '')).toBe(before);
  expect(THREE.ShaderLib.standard.vertexShader).toBe(before);
  expect(shader.fragmentShader).toBe(THREE.ShaderLib.standard.fragmentShader);
});
it('цепочка: прежний onBeforeCompile вызывается первым, оба патча видны, ключи объединяются', () => {
  const m = new THREE.MeshStandardMaterial();
  const a = patchMaterial(m, { uniforms: { uA: { type: 'float', value: 1 } }, vertex: [{ after: 'begin_vertex', code: '// from-a' }] });
  const keyA = m.customProgramCacheKey();
  const b = patchMaterial(m, { uniforms: { uB: { type: 'float', value: 2 } }, vertex: [{ after: 'begin_vertex', code: '// from-b' }] });
  const shader = std();
  m.onBeforeCompile(shader);
  expect(shader.uniforms.uA).toBe(a.uniforms.uA);
  expect(shader.uniforms.uB).toBe(b.uniforms.uB);
  expect(shader.vertexShader).toContain('// from-a');
  expect(shader.vertexShader).toContain('// from-b');
  expect(m.customProgramCacheKey().startsWith(keyA + '|')).toBe(true);
});
it('чужой onBeforeCompile, поставленный до patchMaterial, тоже вызывается', () => {
  const m = new THREE.MeshStandardMaterial();
  let called = 0;
  m.onBeforeCompile = () => { called++; };
  patchMaterial(m, { vertex: [{ after: 'begin_vertex', code: '// x' }] });
  m.onBeforeCompile(std());
  expect(called).toBe(1);
});
it('ключ программы: разный текст — разные ключи; одинаковый текст и разные значения — один ключ', () => {
  const make = (code, value) => {
    const m = new THREE.MeshStandardMaterial();
    patchMaterial(m, { uniforms: { uTime: { type: 'float', value } }, vertex: [{ after: 'begin_vertex', code }] });
    return m;
  };
  expect(make('transformed.y += 0.2;', 0).customProgramCacheKey()).not.toBe(make('transformed.y += 0.5;', 0).customProgramCacheKey());
  expect(make('transformed.y += 0.2;', 0).customProgramCacheKey()).toBe(make('transformed.y += 0.2;', 99).customProgramCacheKey());
  expect(make('transformed.y += 0.2;', 0).customProgramCacheKey()).not.toBe(new THREE.MeshStandardMaterial().customProgramCacheKey());
});
it('ключ программы зависит от имени и типа uniform-а', () => {
  const key = (name, type) => {
    const m = new THREE.MeshStandardMaterial();
    patchMaterial(m, { uniforms: { [name]: { type, value: 0 } }, vertex: [{ after: 'begin_vertex', code: '// x' }] });
    return m.customProgramCacheKey();
  };
  expect(key('uA', 'float')).not.toBe(key('uB', 'float'));
  expect(key('uA', 'float')).not.toBe(key('uA', 'int'));
});
it('onBeforeCompile можно вызвать повторно (перекомпиляция): результат каждый раз один и тот же', () => {
  const m = new THREE.MeshStandardMaterial();
  patchMaterial(m, { uniforms: { uTime: { type: 'float', value: 0 } }, vertex: [{ after: 'begin_vertex', code: '// x' }] });
  const s1 = std();
  const s2 = std();
  m.onBeforeCompile(s1);
  m.onBeforeCompile(s2);
  expect(s2.vertexShader).toBe(s1.vertexShader);
  expect(s2.vertexShader.split('// x').length - 1).toBe(1);
});
`,
  hints: [
    'Начни с того, что не зависит от шейдера: объекты `{ value }` для uniform-ов (их вернёшь наружу) и текст объявлений. Потом напиши одну функцию `insert(source, anchor, makeText, stage)`: найти `"#include <" + anchor + ">"`, бросить ошибку, если подстроки нет, и заменить.',
    '`source.replace(строка, строка)` трактует `$&` и `$1` в замене особо. Передай функцию: `source.replace(directive, () => text)`: её результат вставляется как есть. Объявления — это тоже вставка «после common».',
    'Перед тем как подменить `material.onBeforeCompile`, запомни прежнюю функцию и прежний `material.customProgramCacheKey()`. Новая функция сначала вызывает прежнюю (с теми же аргументами), потом делает своё. Ключ: `прежний + "|" + JSON.stringify([...])`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что такое «директива» и зачем якорь', text: 'Готовые шейдеры three собраны из кусков: в строке стоит `#include <begin_vertex>`, и three подставляет туда текст куска. `onBeforeCompile` получает шейдер ДО подстановки, поэтому директива ещё видна, и по ней можно вставить свой код в нужное место.' },
      { title: 'Общая функция вставки', text: 'Все три вида правок (`after`, `before`, `replace`) и объявления uniform-ов отличаются только тем, что подставляется вместо директивы. Одна функция ищет директиву, бросает понятную ошибку и заменяет с функцией-подстановкой.', code: `const insert = (source, anchor, text, stage) => {\n  const d = '#include <' + anchor + '>';\n  if (!source.includes(d)) throw new Error('patchMaterial: ' + d + ' не найден в ' + stage + '-шейдере');\n  return source.replace(d, () => text(d));\n};` },
      { title: 'Объявления и порядок', text: 'Объявления идут сразу после `#include <common>`: после него в шейдере можно использовать uniform-ы, а раньше нельзя (до `common` не объявлены даже базовые типы three). Правки применяем по порядку списка.' },
      { title: 'Цепочка и ключ программы', text: 'Если у материала уже есть `onBeforeCompile` (от drei, от другой библиотеки или от прошлого `patchMaterial`), его нельзя затирать: запоминаем прежний и вызываем первым. Ключ собираем из прежнего ключа и текста своих правок (без значений uniform-ов): одинаковые правки делят программу, разные получают свою.', code: `const previousKey = material.customProgramCacheKey(); // до подмены!\nconst previousHook = material.onBeforeCompile;\nmaterial.onBeforeCompile = (shader, renderer) => {\n  previousHook.call(material, shader, renderer);\n  /* свои правки */\n};` },
    ],
    mistakes: [
      'Использовать `source.replace(directive, text)` со строкой: символы вроде `$&` внутри GLSL-кода превратятся в кусок найденного текста.',
      'Молча ничего не делать, если директива не найдена: после обновления three или опечатки эффект пропадёт без единой ошибки.',
      'Не задать `customProgramCacheKey`: два материала с разным кодом, но одинаковым текстом функции, получат одну программу.',
      'Затирать прежний `onBeforeCompile`: чужая правка тихо перестанет работать.',
    ],
  },
});
