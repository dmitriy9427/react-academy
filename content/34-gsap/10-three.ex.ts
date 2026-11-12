import { exercise, playground, quiz } from '../../src/data/types';

export const frameFightQuiz = quiz({
  id: 'gsap-three-frame-fight-quiz',
  level: 'M',
  question: 'Куб должен уехать вправо твином, а ещё покачиваться в кадровом цикле. Разработчик написал и то и другое. Что увидит пользователь?',
  code: `function Cube() {
  const mesh = useRef();

  useEffect(() => {
    gsap.to(mesh.current.position, { x: 3, duration: 2 }); // уехать вправо
  }, []);

  useFrame((state) => {
    mesh.current.position.x = Math.sin(state.clock.elapsedTime) * 0.5; // покачивание
  });

  return <mesh ref={mesh}>...</mesh>;
}`,
  options: [
    {
      text: 'Куб качается около нуля, а «уехать вправо» не видно совсем',
      correct: true,
      explain: 'Оба кода пишут одно и то же число `position.x`. Твин пишет в такте GSAP, `useFrame` — в цикле R3F, и порядок двух независимых циклов не определён. Но `useFrame` стоит непосредственно перед отрисовкой: что бы ни записал твин, к рисованию там уже лежит результат `useFrame`. Побеждает тот, кто пишет последним перед отрисовкой, а это всегда `useFrame`.',
    },
    {
      text: 'Куб плавно уезжает вправо на 3 и по дороге покачивается',
      explain: 'Так было бы, если бы `useFrame` **прибавлял** покачивание к значению твина. Он же **присваивает** абсолютное число, и сумма не получается.',
    },
    {
      text: 'GSAP заметит конфликт и остановит твин',
      explain: 'GSAP не знает про `useFrame`. Конфликты между твинами решает `overwrite`, но это касается только твинов GSAP, а не чужих присваиваний.',
    },
    {
      text: 'React выдаст предупреждение про двойную запись в `position`',
      explain: '`position` — не состояние React, а обычный объект `Vector3` внутри three.js. React ничего про него не знает.',
    },
  ],
});

export const demandQuiz = quiz({
  id: 'gsap-three-demand-quiz',
  level: 'M',
  question: '`<Canvas frameloop="demand">` перерисовывает сцену только по требованию: при изменении свойств или вызове `invalidate()`. Внутри лежит куб, а `gsap.to(mesh.current.position, { x: 3, duration: 1 })` запущен без `onUpdate`. Что будет на экране?',
  options: [
    {
      text: 'Куб останется на месте: значения `position.x` меняются, но кадров никто не просит',
      correct: true,
      explain: 'Твин честно пишет в `position.x` на каждом такте GSAP, но R3F рисует только по запросу. Исправление: `onUpdate: () => invalidate()`, где `invalidate` берётся из `useThree((s) => s.invalidate)`. Тогда каждый шаг твина просит один кадр.',
    },
    {
      text: 'Куб поедет, но рывками, раз в несколько кадров',
      explain: 'Без запроса кадров нет вообще. Рывки были бы, если бы запросы приходили, но редко.',
    },
    {
      text: 'Куб поедет плавно: GSAP сам вызывает `requestAnimationFrame`, этого хватит',
      explain: 'GSAP вызывает `requestAnimationFrame` для своего такта и пишет числа. Рисует же R3F, а он ждёт `invalidate()`.',
    },
    {
      text: 'R3F выбросит ошибку: в режиме `demand` твины запрещены',
      explain: 'Режим `demand` — только про отрисовку. Твин по-прежнему работает, просто его результат не показывается.',
    },
  ],
});

export const colorQuiz = quiz({
  id: 'gsap-three-color-quiz',
  level: 'M',
  question: 'Твин ведёт `r`, `g`, `b` объекта `THREE.Color` от чёрного (`#000000`) к белому (`#ffffff`). Какой цвет получится ровно на середине (`progress(0.5)`)? В three.js включено управление цветом по умолчанию: `new Color(\'#808080\')` хранит линейное число `r = 0.2159`.',
  options: [
    {
      text: '`#bcbcbc`: светлее, чем «серединный» серый `#808080`',
      correct: true,
      explain: 'У `Color` числа `r`, `g`, `b` — **линейные** (пропорциональные количеству света), а на экран они уходят через гамма-кривую sRGB. Твин ведёт линейные числа от 0 до 1, на середине это `0.5`, а линейное 0.5 в sRGB — это `bc` (188 из 255). Запуск настоящего GSAP с `Color` даёт ровно `#bcbcbc`, так же, как `Color.lerpColors`.',
    },
    {
      text: '`#808080`: ровно середина между 0 и 255',
      explain: 'Так было бы, если бы твин вёл числа sRGB (как в CSS: `rgb(128 128 128)`). У `THREE.Color` внутри другие числа.',
    },
    {
      text: '`#404040`',
      explain: 'Это сумма двух ошибок сразу: перепутана и шкала, и направление гамма-кривой.',
    },
    {
      text: 'Ничего не получится: GSAP не умеет менять `Color`',
      explain: 'GSAP умеет менять любое числовое свойство любого объекта. `r`, `g`, `b` — обычные числовые свойства.',
    },
  ],
});

export const flyTo = exercise({
  id: 'gsap-three-fly-to',
  title: 'Облёт: твин по `camera.position` и взгляд на точку',
  level: 'J',
  env: 'react',
  starter: `
import gsap from 'gsap';
import * as THREE from 'three';

// flyTo(camera, to, lookAt, duration) -> твин (GSAP Tween), уже стоящий на паузе.
//   camera — THREE.PerspectiveCamera; to — объект с любыми из полей { x, y, z } (что не указано, не двигается);
//   lookAt — THREE.Vector3: на каждом шаге твина камера должна смотреть на эту точку (camera.lookAt);
//   duration — секунды, по умолчанию 2. Кривая — 'power2.inOut'.
// Твин не должен двигать камеру, пока его не запустили.
export function flyTo(camera, to, lookAt, duration = 2) {
  return null;
}
`,
  solution: `
import gsap from 'gsap';
import * as THREE from 'three';

export function flyTo(camera, to, lookAt, duration = 2) {
  return gsap.to(camera.position, {
    ...to,
    duration,
    ease: 'power2.inOut',
    paused: true,
    onUpdate: () => camera.lookAt(lookAt),
  });
}
`,
  tests: `
gsap.defaults({ lazy: false });

const make = () => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 0, 10);
  return camera;
};

it('возвращает твин на паузе и не двигает камеру сам', () => {
  const camera = make();
  const tween = flyTo(camera, { x: 4 }, new THREE.Vector3(), 2);
  expect(tween.paused()).toBe(true);
  expect(camera.position.x).toBe(0);
  expect(tween.duration()).toBe(2);
});

it('длительность по умолчанию — 2 секунды', () => {
  expect(flyTo(make(), { x: 1 }, new THREE.Vector3()).duration()).toBe(2);
});

it('середина пути: симметричная кривая даёт ровно половину', () => {
  const camera = make();
  const tween = flyTo(camera, { x: 4, y: 2, z: -10 }, new THREE.Vector3());
  tween.progress(0.5);
  expect(camera.position.x).toBeCloseTo(2, 4);
  expect(camera.position.y).toBeCloseTo(1, 4);
  expect(camera.position.z).toBeCloseTo(0, 4);
});

it('кривая power2.inOut: на четверти времени пройдено 6.25 % пути', () => {
  const camera = make();
  const tween = flyTo(camera, { x: 8 }, new THREE.Vector3());
  tween.progress(0.25);
  expect(camera.position.x).toBeCloseTo(8 * gsap.parseEase('power2.inOut')(0.25), 4);
  expect(camera.position.x).toBeCloseTo(0.5, 4);
});

it('поля, которых нет в to, не двигаются', () => {
  const camera = make();
  camera.position.set(1, 2, 3);
  flyTo(camera, { z: 9 }, new THREE.Vector3()).progress(1);
  expect(camera.position.toArray()).toEqual([1, 2, 9]);
});

it('в конце камера смотрит на точку', () => {
  const camera = make();
  const look = new THREE.Vector3(5, 0, 0);
  flyTo(camera, { x: 0, y: 0, z: 0 }, look).progress(1);
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  expect(dir.x).toBeCloseTo(1, 4);
  expect(dir.y).toBeCloseTo(0, 4);
  expect(dir.z).toBeCloseTo(0, 4);
});

it('взгляд следует за точкой на каждом шаге, а не только в конце', () => {
  const camera = make();
  const look = new THREE.Vector3(0, 0, 0);
  const tween = flyTo(camera, { x: 6 }, look);
  tween.progress(0.5);
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  // камера в (3, 0, 10), смотрит на (0, 0, 0): вектор (-3, 0, -10), нормированный
  const len = Math.hypot(3, 10);
  expect(dir.x).toBeCloseTo(-3 / len, 4);
  expect(dir.z).toBeCloseTo(-10 / len, 4);
});
`,
  walkthrough: {
    steps: [
      { title: 'Цель твина — `camera.position`', text: 'GSAP умеет менять числовые свойства любого объекта. У `THREE.Vector3` это `x`, `y`, `z`, поэтому `gsap.to(camera.position, { x: 4 })` работает без плагинов и обёрток. Свойств, которых нет в `to`, твин не трогает: ключи берутся прямо из объекта `to`.', code: `gsap.to(camera.position, { ...to, duration })` },
      { title: 'Пауза', text: '`paused: true` — твин создан, но не идёт. Запускает его вызывающий (`tween.play()`) или, как в тестах, ставит время руками (`tween.progress(0.5)`). Так твин проверяем без ожидания кадров.', code: `paused: true` },
      { title: 'Взгляд на точку', text: 'Куда смотрит камера, хранится в её повороте (`quaternion`), а не в позиции. Если сдвинуть камеру, поворот останется прежним, и она «отвернётся» от цели. Поэтому на каждом шаге твина зовём `camera.lookAt(lookAt)`: это пересчитывает поворот так, чтобы камера смотрела на точку.', code: `onUpdate: () => camera.lookAt(lookAt)` },
      { title: 'Проверка на числах', text: 'Камера в `(0, 0, 10)`, уезжает на `x: 4`. На `progress(0.5)` симметричная кривая `power2.inOut` даёт ровно половину пути: `x = 2`. На `progress(0.25)` значение кривой — `0.0625` (у `power2` в GSAP степень три: `4 · 0.25³`), поэтому при `x: 8` камера будет в `x = 0.5`.' },
    ],
    mistakes: [
      'Твинить не `camera.position`, а `camera` целиком: у камеры нет числового свойства `x`, твин молча ничего не сделает (в консоли GSAP напишет «Invalid property»).',
      'Вызвать `camera.lookAt` один раз до твина: камера смотрит на точку из начальной позиции, а по пути «отворачивается».',
      'Забыть `paused: true` и запустить облёт при создании: тест увидит камеру, уже сдвинутую на кадр-другой.',
    ],
  },
  hints: [
    'Цель твина — `camera.position`: у `Vector3` есть числовые свойства `x`, `y`, `z`.',
    'Поля из `to` можно высыпать в настройки твина оператором `...to`.',
    'Чтобы камера следила за точкой, добавьте `onUpdate` с вызовом `camera.lookAt(lookAt)`.',
  ],
});

export const revealUniforms = exercise({
  id: 'gsap-three-reveal-uniforms',
  title: 'Анимация uniform-ов шейдера: прогресс и цвет',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';
import * as THREE from 'three';

// revealTimeline(material, hex, duration) -> таймлайн GSAP на паузе.
//   material — THREE.ShaderMaterial с uniforms:
//     uProgress: { value: 0 }              — число;
//     uColor:    { value: new THREE.Color() } — цвет.
//   За duration секунд (по умолчанию 1), с линейной кривой ('none'), одновременно:
//     1) uProgress.value идёт от текущего значения к 1;
//     2) uColor.value идёт от текущего цвета к hex (например '#ff8800').
// Шейдер читает uniform-ы каждый кадр сам, поэтому onUpdate не нужен.
export function revealTimeline(material, hex, duration = 1) {
  return gsap.timeline({ paused: true });
}
`,
  solution: `
import gsap from 'gsap';
import * as THREE from 'three';

export function revealTimeline(material, hex, duration = 1) {
  const { uProgress, uColor } = material.uniforms;
  const to = new THREE.Color(hex);
  const tl = gsap.timeline({ paused: true, defaults: { duration, ease: 'none' } });
  tl.to(uProgress, { value: 1 }, 0);
  tl.to(uColor.value, { r: to.r, g: to.g, b: to.b }, 0);
  return tl;
}
`,
  tests: `
gsap.defaults({ lazy: false });

const make = (color = '#000000') =>
  new THREE.ShaderMaterial({
    uniforms: { uProgress: { value: 0 }, uColor: { value: new THREE.Color(color) } },
  });

it('возвращает таймлайн на паузе, значения не меняются, пока его не запустили', () => {
  const material = make();
  const tl = revealTimeline(material, '#ff0000');
  expect(tl.paused()).toBe(true);
  expect(material.uniforms.uProgress.value).toBe(0);
  expect(material.uniforms.uColor.value.getHexString()).toBe('000000');
});

it('длительность по умолчанию — 1 секунда, можно задать свою', () => {
  expect(revealTimeline(make(), '#ff0000').duration()).toBe(1);
  expect(revealTimeline(make(), '#ff0000', 3).duration()).toBe(3);
});

it('uProgress идёт линейно от 0 к 1', () => {
  const material = make();
  const tl = revealTimeline(material, '#ff0000', 2);
  tl.seek(0.5);
  expect(material.uniforms.uProgress.value).toBeCloseTo(0.25, 4);
  tl.seek(2);
  expect(material.uniforms.uProgress.value).toBeCloseTo(1, 4);
});

it('цвет идёт одновременно с прогрессом: на середине — линейная смесь', () => {
  const material = make('#000000');
  const tl = revealTimeline(material, '#ffffff', 1);
  tl.progress(0.5);
  const expected = new THREE.Color().lerpColors(new THREE.Color('#000000'), new THREE.Color('#ffffff'), 0.5);
  const c = material.uniforms.uColor.value;
  expect(c.r).toBeCloseTo(expected.r, 4);
  expect(c.g).toBeCloseTo(expected.g, 4);
  expect(c.b).toBeCloseTo(expected.b, 4);
  expect(c.getHexString()).toBe('bcbcbc');
  expect(material.uniforms.uProgress.value).toBeCloseTo(0.5, 4);
});

it('в конце цвет — ровно заданный', () => {
  const material = make('#102030');
  revealTimeline(material, '#ff8800').progress(1);
  expect(material.uniforms.uColor.value.getHexString()).toBe('ff8800');
});

it('идёт от текущего цвета, а не от чёрного', () => {
  const material = make('#ff0000');
  const tl = revealTimeline(material, '#0000ff');
  tl.progress(0);
  expect(material.uniforms.uColor.value.getHexString()).toBe('ff0000');
});

it('объект uColor и сам uniform остаются теми же', () => {
  const material = make();
  const before = material.uniforms.uColor.value;
  const uniform = material.uniforms.uColor;
  revealTimeline(material, '#00ff00').progress(1);
  expect(material.uniforms.uColor).toBe(uniform);
  expect(material.uniforms.uColor.value).toBe(before);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое uniform', text: '`uniform` — число, цвет или вектор, которое JS передаёт шейдеру перед кадром. В three.js uniform лежит в объекте вида `{ value: ... }`. Шейдер читает `value` каждый кадр сам, поэтому твину достаточно менять это поле.' },
      { title: 'Число: цель — объект uniform', text: 'Для `uProgress` целью твина будет сам объект `{ value: 0 }`, а свойство — `value`. Так же вы твинили бы любой счётчик.', code: `tl.to(uProgress, { value: 1 }, 0);` },
      { title: 'Цвет: цель — компоненты', text: 'Твин `gsap.to(uColor, { value: цвет })` не сработает: `value` — это объект, а не число, и GSAP не умеет смешивать два объекта `Color`. Нужно вести три числа `r`, `g`, `b` самого цвета `uColor.value`. Целевые числа берём у `new THREE.Color(hex)`: оно уже переводит hex в те же линейные числа, что хранит `uColor`.', code: `const to = new THREE.Color(hex);\ntl.to(uColor.value, { r: to.r, g: to.g, b: to.b }, 0);` },
      { title: 'Одновременно', text: 'Позиция `0` в конце каждого `to` ставит оба твина на начало таймлайна, поэтому они идут параллельно. `defaults` задаёт кривую `none` и длительность один раз для обоих.', code: `gsap.timeline({ paused: true, defaults: { duration, ease: 'none' } })` },
    ],
    mistakes: [
      'Вести `uColor` вместо `uColor.value`: у uniform нет числового `r`, твин ничего не поменяет.',
      'Создавать новый `THREE.Color` и подменять `uColor.value`: шейдер продолжит читать то, что лежало в uniform при первой отрисовке, а в React-превью это ещё и ломает сравнение свойств.',
      'Ждать «сероватой» середины, как в CSS: на `progress(0.5)` из чёрного в белый получается `#bcbcbc`, потому что три числа линейные, а не sRGB (разбор — в квизе про цвет).',
    ],
  },
  hints: [
    'У uniform-ов `uProgress` и `uColor` есть поле `value`. Число ведётся через `{ value: 1 }`, цвет — через его три числа `r`, `g`, `b`.',
    'Цель цвета: `const to = new THREE.Color(hex)`, дальше `to.r`, `to.g`, `to.b`.',
    'Чтобы оба твина шли одновременно, поставьте обоим позицию `0` в таймлайне.',
  ],
});

export const rigBug = exercise({
  id: 'gsap-three-rig-bug',
  title: '🐞 Камера «дрожит», а облёт не доезжает',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import gsap from 'gsap';
import * as THREE from 'three';

// createRig(camera) -> { mouse, flyTo(to, duration), frame() }
// «Рига» камеры: плавные облёты от GSAP плюс лёгкий параллакс от мыши в кадровом цикле.
//   mouse — { x, y }, числа от −1 до 1; их обновляет обработчик мыши.
//   flyTo(to, duration) — твин на паузе: опорная точка base идёт к to ({ x, y, z }, любые поля), ease 'none'.
//   frame() — вызывается каждый кадр (как useFrame): камера стоит в base + сдвиг от мыши:
//        x = base.x + mouse.x · 0.5,  y = base.y + mouse.y · 0.3,  z = base.z.
//   Вызов frame() много раз подряд (без движений мыши и твина) ничего не должен менять.
// Начальная опорная точка — (0, 0, 5). Сейчас облёт не доезжает, а кадры сдвигают камеру всё дальше.
export function createRig(camera) {
  const mouse = { x: 0, y: 0 };
  camera.position.set(0, 0, 5);
  return {
    mouse,
    flyTo(to, duration = 1) {
      return gsap.to(camera.position, { ...to, duration, ease: 'none', paused: true });
    },
    frame() {
      camera.position.x += mouse.x * 0.5;
      camera.position.y += mouse.y * 0.3;
    },
  };
}
`,
  solution: `
import gsap from 'gsap';
import * as THREE from 'three';

export function createRig(camera) {
  const mouse = { x: 0, y: 0 };
  const base = new THREE.Vector3(0, 0, 5);
  camera.position.copy(base);
  return {
    mouse,
    flyTo(to, duration = 1) {
      return gsap.to(base, { ...to, duration, ease: 'none', paused: true });
    },
    frame() {
      camera.position.set(base.x + mouse.x * 0.5, base.y + mouse.y * 0.3, base.z);
    },
  };
}
`,
  tests: `
gsap.defaults({ lazy: false });

const make = () => {
  const camera = new THREE.PerspectiveCamera();
  return { camera, rig: createRig(camera) };
};

it('в начале камера в (0, 0, 5)', () => {
  const { camera } = make();
  expect(camera.position.toArray()).toEqual([0, 0, 5]);
});

it('кадр без движений мыши ничего не меняет, сколько раз его ни вызывай', () => {
  const { camera, rig } = make();
  for (let i = 0; i < 10; i++) rig.frame();
  expect(camera.position.toArray()).toEqual([0, 0, 5]);
});

it('параллакс от мыши: сдвиг не накапливается', () => {
  const { camera, rig } = make();
  rig.mouse.x = 1;
  rig.mouse.y = -1;
  for (let i = 0; i < 5; i++) rig.frame();
  expect(camera.position.x).toBeCloseTo(0.5, 6);
  expect(camera.position.y).toBeCloseTo(-0.3, 6);
  expect(camera.position.z).toBeCloseTo(5, 6);
});

it('мышь вернулась в центр — камера вернулась на опорную точку', () => {
  const { camera, rig } = make();
  rig.mouse.x = 1;
  rig.frame();
  rig.mouse.x = 0;
  rig.frame();
  expect(camera.position.x).toBeCloseTo(0, 6);
});

it('облёт виден через кадровый цикл: на середине камера на полпути', () => {
  const { camera, rig } = make();
  const tween = rig.flyTo({ x: 4, z: 1 }, 2);
  tween.progress(0.5);
  rig.frame();
  expect(camera.position.x).toBeCloseTo(2, 4);
  expect(camera.position.z).toBeCloseTo(3, 4);
});

it('облёт и параллакс складываются', () => {
  const { camera, rig } = make();
  rig.flyTo({ x: 4 }, 2).progress(0.5);
  rig.mouse.x = 1;
  rig.mouse.y = 1;
  rig.frame();
  expect(camera.position.x).toBeCloseTo(2.5, 4);
  expect(camera.position.y).toBeCloseTo(0.3, 4);
});

it('облёт доезжает до цели', () => {
  const { camera, rig } = make();
  rig.flyTo({ x: 4, y: 2, z: -3 }, 1).progress(1);
  rig.frame();
  expect(camera.position.toArray()).toEqual([4, 2, -3]);
});

it('длительность облёта по умолчанию — 1 секунда', () => {
  expect(make().rig.flyTo({ x: 1 }).duration()).toBe(1);
});

it('твин не запускается сам', () => {
  const { camera, rig } = make();
  const tween = rig.flyTo({ x: 4 }, 1);
  expect(tween.paused()).toBe(true);
  rig.frame();
  expect(camera.position.x).toBe(0);
});

it('второй облёт стартует оттуда, где закончился первый', () => {
  const { camera, rig } = make();
  rig.flyTo({ x: 4 }, 1).progress(1);
  rig.flyTo({ x: 0 }, 1).progress(0.5);
  rig.frame();
  expect(camera.position.x).toBeCloseTo(2, 4);
});
`,
  walkthrough: {
    steps: [
      { title: 'Два автора одного числа', text: 'Позицию камеры пишут двое: твин (плавный облёт) и `frame()` (параллакс от мыши). Если оба пишут `camera.position` напрямую, итог зависит от порядка и от того, присваивают они или прибавляют.' },
      { title: 'Первая ошибка: `+=` в кадровом цикле', text: '`camera.position.x += mouse.x * 0.5` прибавляет сдвиг при каждом вызове, поэтому камера уезжает вбок на 0.5 каждый кадр, пока мышь не в центре. Кадровый цикл должен **вычислять** позицию заново из опорных значений, а не накапливать.', code: `camera.position.set(base.x + mouse.x * 0.5, base.y + mouse.y * 0.3, base.z);` },
      { title: 'Вторая ошибка: твин не там', text: 'Если твин ведёт `camera.position`, а `frame()` тут же её пересчитывает, твин невидим: кадровый цикл стоит последним и затирает его запись. Твин должен вести **опорную точку** `base`, а камеру ставит только `frame()`: у каждого значения один автор.', code: `gsap.to(base, { ...to, duration, ease: 'none', paused: true })` },
      { title: 'Проверка на числах', text: 'Твин ведёт `base` к `x: 4`. На середине `base.x = 2`. Мышь в крайнем правом положении (`mouse.x = 1`): `camera.x = 2 + 1 · 0.5 = 2.5`, и это число не меняется, сколько ни вызывай `frame()`.' },
    ],
    mistakes: [
      'Править `camera.position` и твином, и в `useFrame`: кто последним пишет перед отрисовкой, тот и виден, а второй автор «не работает».',
      'Накапливать сдвиг (`+=`) в кадровом цикле: результат зависит от числа кадров, то есть от частоты экрана.',
      'Возвращаться к исходной позиции «вручную» после движения мыши: опорная точка и сдвиг должны жить отдельно, тогда складывать их можно каждый кадр заново.',
    ],
  },
  hints: [
    'Заведите опорную точку `base = new THREE.Vector3(0, 0, 5)`: твин будет водить её, а не камеру.',
    'В `frame()` не прибавляйте сдвиг, а вычисляйте позицию заново: `camera.position.set(...)` из `base` и `mouse`.',
    'Проверьте себя: два вызова `frame()` подряд (без движений мыши) должны дать ровно то же положение, что один.',
  ],
});

export const scrollPath = exercise({
  id: 'gsap-three-scroll-path',
  title: 'Путь камеры по скроллу',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';
import * as THREE from 'three';

// createScrollPath(camera, stops) -> scrub(p)
//   stops — массив точек [[x, y, z], ...], минимум две; камера проходит их по порядку по прямым,
//   каждый отрезок занимает одинаковую долю пути (кривая 'none').
//   scrub(p) — p от 0 до 1 (доля прокрутки страницы): ставит камеру на путь.
//   p вне [0, 1] зажимается до края. Порядок вызовов не важен: scrub(0.9), затем scrub(0.1) — снова точный ответ.
//   При создании камера не двигается; scrub(0) обязан поставить её ровно в stops[0],
//   где бы она ни стояла до этого.
export function createScrollPath(camera, stops) {
  return function scrub(p) {};
}
`,
  solution: `
import gsap from 'gsap';
import * as THREE from 'three';

export function createScrollPath(camera, stops) {
  const point = new THREE.Vector3(...stops[0]);
  const tl = gsap.timeline({ paused: true, defaults: { duration: 1, ease: 'none' } });
  for (let i = 1; i < stops.length; i++) {
    const [x, y, z] = stops[i];
    tl.to(point, { x, y, z });
  }
  return function scrub(p) {
    tl.progress(Math.min(1, Math.max(0, p)));
    camera.position.copy(point);
  };
}
`,
  tests: `
gsap.defaults({ lazy: false });

const STOPS = [[0, 0, 10], [4, 0, 10], [4, 6, 2]];

const make = (stops = STOPS) => {
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(9, 9, 9);
  return { camera, scrub: createScrollPath(camera, stops) };
};

it('при создании камера не двигается', () => {
  const { camera } = make();
  expect(camera.position.toArray()).toEqual([9, 9, 9]);
});

it('scrub(0) ставит камеру ровно в первую точку, откуда бы она ни стартовала', () => {
  const { camera, scrub } = make();
  scrub(0);
  expect(camera.position.toArray()).toEqual([0, 0, 10]);
});

it('scrub(1) — последняя точка', () => {
  const { camera, scrub } = make();
  scrub(1);
  expect(camera.position.toArray()).toEqual([4, 6, 2]);
});

it('середина двух отрезков — вторая точка', () => {
  const { camera, scrub } = make();
  scrub(0.5);
  expect(camera.position.x).toBeCloseTo(4, 4);
  expect(camera.position.y).toBeCloseTo(0, 4);
  expect(camera.position.z).toBeCloseTo(10, 4);
});

it('четверть пути — середина первого отрезка', () => {
  const { camera, scrub } = make();
  scrub(0.25);
  expect(camera.position.toArray().map((n) => Math.round(n * 1e4) / 1e4)).toEqual([2, 0, 10]);
});

it('три четверти пути — середина второго отрезка', () => {
  const { camera, scrub } = make();
  scrub(0.75);
  expect(camera.position.x).toBeCloseTo(4, 4);
  expect(camera.position.y).toBeCloseTo(3, 4);
  expect(camera.position.z).toBeCloseTo(6, 4);
});

it('вперёд-назад даёт один и тот же ответ', () => {
  const { camera, scrub } = make();
  scrub(0.9);
  scrub(0.1);
  expect(camera.position.x).toBeCloseTo(0.8, 4);
  expect(camera.position.y).toBeCloseTo(0, 4);
  expect(camera.position.z).toBeCloseTo(10, 4);
  scrub(1);
  scrub(0.25);
  expect(camera.position.x).toBeCloseTo(2, 4);
});

it('p вне [0, 1] зажимается', () => {
  const { camera, scrub } = make();
  scrub(-3);
  expect(camera.position.toArray()).toEqual([0, 0, 10]);
  scrub(7);
  expect(camera.position.toArray()).toEqual([4, 6, 2]);
});

it('любое число точек: четыре точки — три равных отрезка', () => {
  const { camera, scrub } = make([[0, 0, 0], [3, 0, 0], [3, 3, 0], [3, 3, 3]]);
  scrub(1 / 3);
  expect(camera.position.toArray().map((n) => Math.round(n * 1e4) / 1e4)).toEqual([3, 0, 0]);
  scrub(0.5);
  expect(camera.position.x).toBeCloseTo(3, 4);
  expect(camera.position.y).toBeCloseTo(1.5, 4);
  scrub(1);
  expect(camera.position.toArray()).toEqual([3, 3, 3]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Скролл задаёт число `p` от 0 до 1, а вся «хореография» камеры — таймлайн на паузе, в котором `p` и есть `progress`. Скролл ничего не знает про камеру, а камера ничего не знает про скролл: они связаны одним числом.' },
      { title: 'Проблема старта', text: 'Твин запоминает начальное значение в момент, когда впервые рисуется. Если вести сразу `camera.position`, первый отрезок начнётся оттуда, где камера стоит в тот момент (а не из `stops[0]`). Поэтому ведём собственную точку, заранее поставленную в `stops[0]`, а камеру переносим из неё.', code: `const point = new THREE.Vector3(...stops[0]);` },
      { title: 'Отрезки', text: 'Каждый отрезок — один `to` с длительностью 1. Таймлайн сам склеивает их друг за другом, общая длительность равна числу отрезков, и `progress` переводит долю в нужный момент. Поэтому четыре точки сами делятся на три равные трети пути.', code: `tl.to(point, { x, y, z });` },
      { title: 'scrub', text: 'Функция зажимает `p`, выставляет прогресс и копирует точку в камеру. `progress()` каждый раз считает значение заново с нуля, а не прибавляет, поэтому порядок вызовов неважен: можно прыгать вперёд и назад.', code: `tl.progress(Math.min(1, Math.max(0, p)));\ncamera.position.copy(point);` },
    ],
    mistakes: [
      'Вести `camera.position` напрямую: первый отрезок начинается из текущего положения камеры, и `scrub(0)` не попадает в `stops[0]`.',
      'Считать долю по скроллу и не думать о краях: прокрутка с «резиновым» отскоком даёт `p` чуть меньше 0 или больше 1. `progress()` у GSAP такие значения зажимает сам (проверено запуском), но всё, что вы считаете от `p` самостоятельно (подсветку, звук), зажимать надо.',
      'Задавать разную длительность отрезкам, когда нужны равные: тогда «четверть пути» не совпадает с серединой первого отрезка.',
    ],
  },
  hints: [
    'Заведите свою точку `new THREE.Vector3(...stops[0])` и ведите её, а не камеру.',
    'Для каждой точки, начиная со второй, добавьте в таймлайн `to` с длительностью 1 и `ease: \'none\'`.',
    'В `scrub` зажмите `p`, вызовите `tl.progress(p)` и скопируйте точку в камеру.',
  ],
});

export const followModel = exercise({
  id: 'gsap-three-follower',
  title: '🔧 Мини-damp: плавное следование, не зависящее от частоты кадров',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// createFollower(position, lambda = 4) -> { target, update(dt) }
//   position — THREE.Vector3, который мы двигаем (например, camera.position);
//   target — Vector3-копия position в момент создания; его меняет кто-то снаружи (скролл, мышь);
//   update(dt) — dt в секундах, вызывается каждый кадр (как useFrame). За шаг:
//        k = 1 − e^(−lambda · dt)
//        position += (target − position) · k          (для x, y, z)
//      Если после шага расстояние до target меньше 0.001 — поставить position ровно в target.
//      Вернуть true, пока position ещё не равен target; false — когда уже равен.
//   Смысл k: за секунду остаётся e^(−lambda) разницы, сколько бы кадров на неё ни пришлось.
export function createFollower(position, lambda = 4) {
  return { target: new THREE.Vector3(), update(dt) { return false; } };
}
`,
  solution: `
import * as THREE from 'three';

export function createFollower(position, lambda = 4) {
  const target = position.clone();
  return {
    target,
    update(dt) {
      const k = 1 - Math.exp(-lambda * dt);
      position.x += (target.x - position.x) * k;
      position.y += (target.y - position.y) * k;
      position.z += (target.z - position.z) * k;
      if (position.distanceTo(target) < 0.001) position.copy(target);
      return !position.equals(target);
    },
  };
}
`,
  tests: `
const run = (position, target, lambda, fps, seconds) => {
  const follower = createFollower(position, lambda);
  follower.target.copy(target);
  const dt = 1 / fps;
  for (let i = 0; i < Math.round(fps * seconds); i++) follower.update(dt);
  return position;
};

it('target — копия начальной позиции, а не сама позиция', () => {
  const position = new THREE.Vector3(1, 2, 3);
  const follower = createFollower(position);
  expect(follower.target.toArray()).toEqual([1, 2, 3]);
  expect(follower.target).not.toBe(position);
  follower.target.set(9, 9, 9);
  expect(position.toArray()).toEqual([1, 2, 3]);
});

it('один шаг: k = 1 − e^(−λ·dt)', () => {
  const position = new THREE.Vector3(0, 0, 0);
  const follower = createFollower(position, 4);
  follower.target.set(10, -10, 5);
  const moving = follower.update(1 / 60);
  const k = 1 - Math.exp(-4 / 60); // 0.0645
  expect(position.x).toBeCloseTo(10 * k, 6);
  expect(position.y).toBeCloseTo(-10 * k, 6);
  expect(position.z).toBeCloseTo(5 * k, 6);
  expect(moving).toBe(true);
});

it('совпадает с THREE.MathUtils.damp на случайных шагах', () => {
  let seed = 5;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  for (let n = 0; n < 100; n++) {
    const start = new THREE.Vector3(rnd() * 50, rnd() * 50, rnd() * 50);
    const target = new THREE.Vector3(100 + rnd() * 50, -100 - rnd() * 50, 100 + rnd() * 50);
    const lambda = 1 + rnd() * 9;
    const dt = 0.005 + rnd() * 0.05;
    const position = start.clone();
    const follower = createFollower(position, lambda);
    follower.target.copy(target);
    follower.update(dt);
    expect(position.x).toBeCloseTo(THREE.MathUtils.damp(start.x, target.x, lambda, dt), 6);
    expect(position.y).toBeCloseTo(THREE.MathUtils.damp(start.y, target.y, lambda, dt), 6);
    expect(position.z).toBeCloseTo(THREE.MathUtils.damp(start.z, target.z, lambda, dt), 6);
  }
});

it('частота кадров не важна: 30, 60 и 144 кадра в секунду за 1 секунду дают одно и то же', () => {
  const target = new THREE.Vector3(10, -4, 2);
  const a = run(new THREE.Vector3(), target, 4, 30, 1);
  const b = run(new THREE.Vector3(), target, 4, 60, 1);
  const c = run(new THREE.Vector3(), target, 4, 144, 1);
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(c.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
  // и это именно 10 · (1 − e^(−4)) = 9.8168
  expect(b.x).toBeCloseTo(10 * (1 - Math.exp(-4)), 5);
});

it('dt = 0 — камера стоит на месте, но движение ещё не закончено', () => {
  const position = new THREE.Vector3();
  const follower = createFollower(position);
  follower.target.set(5, 0, 0);
  expect(follower.update(0)).toBe(true);
  expect(position.x).toBe(0);
});

it('уже на месте: update возвращает false и ничего не меняет', () => {
  const position = new THREE.Vector3(3, 3, 3);
  const follower = createFollower(position);
  expect(follower.update(1 / 60)).toBe(false);
  expect(position.toArray()).toEqual([3, 3, 3]);
});

it('в конце position ровно в target, а update возвращает false', () => {
  const position = new THREE.Vector3();
  const follower = createFollower(position, 6);
  follower.target.set(7, -2, 1);
  let moving = true;
  let frames = 0;
  while (moving && frames < 2000) { moving = follower.update(1 / 60); frames++; }
  expect(moving).toBe(false);
  expect(position.toArray()).toEqual([7, -2, 1]);
  expect(frames).toBeLessThan(2000);
});

it('lambda по умолчанию — 4', () => {
  const position = new THREE.Vector3();
  const follower = createFollower(position);
  follower.target.set(10, 0, 0);
  follower.update(1 / 60);
  expect(position.x).toBeCloseTo(10 * (1 - Math.exp(-4 / 60)), 6);
});

it('порог 0.001: ближе — прилипает к цели, дальше — нет', () => {
  const near = new THREE.Vector3();
  const f1 = createFollower(near, 0.0001);
  f1.target.set(0.0009, 0, 0);
  expect(f1.update(1 / 60)).toBe(false);
  expect(near.x).toBe(0.0009);
  const far = new THREE.Vector3();
  const f2 = createFollower(far, 0.0001);
  f2.target.set(0.5, 0, 0);
  expect(f2.update(1 / 60)).toBe(true);
  expect(far.x).toBeLessThan(0.5);
  const mid = new THREE.Vector3();
  const f3 = createFollower(mid, 0.0001);
  f3.target.set(0.005, 0, 0);
  expect(f3.update(1 / 60)).toBe(true);
  expect(mid.x).toBeLessThan(0.005);
});

it('цель можно двигать на ходу: следует за новой', () => {
  const position = new THREE.Vector3();
  const follower = createFollower(position, 5);
  follower.target.set(10, 0, 0);
  for (let i = 0; i < 30; i++) follower.update(1 / 60);
  follower.target.set(-10, 0, 0);
  for (let i = 0; i < 600; i++) follower.update(1 / 60);
  expect(position.x).toBe(-10);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это нужно', text: 'Скролл задаёт камере цель, но если ставить камеру в цель сразу, картинка дёргается вслед за колесом мыши. Нужно «догонять»: каждый кадр делать шаг к цели. Самое простое — `позиция += (цель − позиция) · 0.1`. Но тогда скорость догоняния зависит от частоты кадров: на экране 144 Гц камера догонит цель за 1 секунду почти полностью (`0.9^144 ≈ 0.0000003` остатка), а на 60 Гц — на 99.8 % (`0.9^60 ≈ 0.0018`).' },
      { title: 'Коэффициент, не зависящий от кадров', text: 'Хотим: за секунду остаётся доля `e^(−λ)` разницы при любом числе кадров. Если за кадр длительностью `dt` остаётся доля `e^(−λ·dt)`, то за `n` кадров общей длительностью 1 секунда остаётся `(e^(−λ·dt))^n = e^(−λ·n·dt) = e^(−λ)`. Значит шаг: `k = 1 − e^(−λ·dt)`, и `позиция += (цель − позиция) · k`. Это та же формула, что у `THREE.MathUtils.damp`.', code: `const k = 1 - Math.exp(-lambda * dt);` },
      { title: 'На числах', text: '`λ = 4`, цель 10, старт 0. Один кадр 60 Гц: `k = 1 − e^(−4/60) = 0.06449`, позиция `0.6449`. Два кадра 60 Гц: `0.6449 + (10 − 0.6449) · 0.06449 = 1.2483`. Один кадр в два раза длиннее (30 Гц): `k = 1 − e^(−4/30) = 0.12483`, позиция `10 · 0.12483 = 1.2483`. То же самое число: два коротких шага равны одному длинному. За секунду любым путём: `10 · (1 − e^(−4)) = 9.8168`.' },
      { title: 'Конец движения', text: 'Экспонента не доходит до цели никогда: остаток становится всё меньше, но не нуль. Поэтому когда до цели меньше 0.001, ставим точку ровно в цель. И `update` возвращает «ещё движемся?»: в режиме `frameloop="demand"` по этому флагу решают, звать ли `invalidate()` и просить следующий кадр.', code: `if (position.distanceTo(target) < 0.001) position.copy(target);\nreturn !position.equals(target);` },
    ],
    mistakes: [
      'Брать фиксированный `0.1` вместо `1 − e^(−λ·dt)`: на мониторах разной частоты камера догоняет с разной скоростью.',
      'Сравнивать расстояние с нулём: из-за экспоненты и дробных чисел цель не достигается никогда, анимация «дышит» бесконечно и в режиме `demand` кадры просятся вечно.',
      'Делать `target = position`, а не его копию: двигая цель, вы двигали бы саму камеру, и догонять было бы нечего.',
    ],
  },
  hints: [
    '`target` — копия `position` (`position.clone()`), иначе это один и тот же объект.',
    'Шаг: `k = 1 - Math.exp(-lambda * dt)`, затем для каждой из осей `position.x += (target.x - position.x) * k`.',
    'После шага: `if (position.distanceTo(target) < 0.001) position.copy(target)`; вернуть `!position.equals(target)`.',
  ],
});

export const threeDemo = playground({
  id: 'gsap-three-demo',
  env: 'react',
  title: 'GSAP и R3F: облёт, параллакс, uniform и режим demand',
  code: `
import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';

const VIEWS = {
  front: { x: 0, y: 0, z: 5 },
  top: { x: 0, y: 4, z: 3 },
  side: { x: 5, y: 1, z: 2 },
};

function Scene({ view, tint, mouse, onTween }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  const base = useRef(new THREE.Vector3(0, 0, 5));
  const mesh = useRef();
  const uniforms = useMemo(() => ({ uColor: { value: new THREE.Color('#4f46e5') } }), []);

  // 1. Твин по base (а не по camera.position): камеру ставит только useFrame
  useEffect(() => {
    const to = VIEWS[view];
    const tween = gsap.to(base.current, {
      ...to,
      duration: 1.2,
      ease: 'power2.inOut',
      onStart: () => onTween(true),
      onUpdate: invalidate,
      onComplete: () => onTween(false),
    });
    return () => tween.kill();
  }, [view]);

  // 2. Твин по uniform-у: три числа цвета
  useEffect(() => {
    const to = new THREE.Color(tint);
    const tween = gsap.to(uniforms.uColor.value, { r: to.r, g: to.g, b: to.b, duration: 0.6, onUpdate: invalidate });
    return () => tween.kill();
  }, [tint]);

  // 3. Кадровый цикл: опорная точка + параллакс от мыши. Присваиваем, не прибавляем.
  useFrame(() => {
    camera.position.set(base.current.x + mouse.current.x * 0.4, base.current.y + mouse.current.y * 0.3, base.current.z);
    camera.lookAt(0, 0, 0);
  });

  return (
    <mesh ref={mesh} rotation={[0.4, 0.6, 0]}>
      <boxGeometry args={[1.6, 1.6, 1.6]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={'varying vec3 vN; void main() { vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'}
        fragmentShader={'uniform vec3 uColor; varying vec3 vN; void main() { float l = 0.55 + 0.45 * dot(normalize(vN), normalize(vec3(0.6, 0.8, 0.4))); gl_FragColor = vec4(uColor * l, 1.0); }'}
      />
    </mesh>
  );
}

export default function App() {
  const [view, setView] = useState('front');
  const [tint, setTint] = useState('#4f46e5');
  const [demand, setDemand] = useState(true);
  const [busy, setBusy] = useState(false);
  const mouse = useRef({ x: 0, y: 0 });
  const btn = (active) => ({ marginRight: 6, padding: '4px 10px', borderRadius: 6, border: '1px solid #888', background: active ? '#4f46e5' : 'transparent', color: active ? '#fff' : 'inherit', cursor: 'pointer' });

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ marginBottom: 8 }}>
        {Object.keys(VIEWS).map((name) => (
          <button key={name} style={btn(view === name)} onClick={() => setView(name)}>{name}</button>
        ))}
      </div>
      <div style={{ marginBottom: 8 }}>
        {['#4f46e5', '#e11d48', '#16a34a'].map((c) => (
          <button key={c} style={{ ...btn(tint === c), background: c, color: '#fff', border: '2px solid ' + (tint === c ? '#000' : c) }} onClick={() => setTint(c)}>цвет</button>
        ))}
        <label style={{ marginLeft: 8, fontSize: 14 }}>
          <input type="checkbox" checked={demand} onChange={(e) => setDemand(e.target.checked)} /> frameloop="demand"
        </label>
      </div>
      <div
        style={{ width: 360, height: 240, border: '2px solid #888', borderRadius: 8, overflow: 'hidden' }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          mouse.current.x = ((e.clientX - r.left) / r.width) * 2 - 1;
          mouse.current.y = -(((e.clientY - r.top) / r.height) * 2 - 1);
        }}
      >
        <Canvas key={demand ? 'd' : 'a'} frameloop={demand ? 'demand' : 'always'} camera={{ position: [0, 0, 5], fov: 50 }}>
          <Scene view={view} tint={tint} mouse={mouse} onTween={setBusy} />
        </Canvas>
      </div>
      <p style={{ fontSize: 14, marginTop: 8 }}>
        Твин идёт: {busy ? 'да' : 'нет'}. В режиме demand кадры рисуются только пока идут твины (и при смене размера), параллакс от мыши
        виден только при включённом режиме always: кадров без запроса нет.
      </p>
    </div>
  );
}
`,
});
