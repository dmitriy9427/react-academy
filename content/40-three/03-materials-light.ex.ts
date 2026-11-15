import { exercise, playground, quiz } from '../../src/data/types';

export const metalQuiz = quiz({
  id: 'three-ml-metal-quiz',
  level: 'M',
  question: 'Почему хромированный шар почти чёрный? Свет есть, тени выключены.',
  code: `scene.add(new THREE.AmbientLight(0xffffff, 1));
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.position.set(5, 10, 3);
scene.add(sun);

const ball = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 32),
  new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 1, roughness: 0.1 }),
);`,
  options: [
    { text: 'У металла нет рассеянной части: он только отражает. Отражать нечего — ни scene.environment, ни envMap нет', correct: true, explain: 'В шейдере диффузный цвет = `color · (1 − metalness)` — у металла ноль. Свет от `AmbientLight` и `HemisphereLight` идёт как раз в рассеянную часть, поэтому металлу он не помогает. Остаётся одно маленькое пятно блика от солнца (roughness 0.1 — узкое). Нужна карта окружения: `scene.environment = pmrem.fromScene(...).texture` или HDRI.' },
    { text: 'DirectionalLight не освещает MeshStandardMaterial — нужен PointLight', explain: 'Освещает: прямой свет даёт блик. Беда в том, что блик при roughness 0.1 занимает крошечную часть шара, а всё остальное должно отражать окружение.' },
    { text: 'Нужно включить renderer.shadowMap.enabled', explain: 'Тени только убирают свет, а не добавляют. Тут света не хватает сам по себе.' },
    { text: 'roughness 0.1 слишком мал: шероховатость нужно поднять до 1, тогда шар станет светлым', explain: 'Шар станет серым пятном с широким тусклым бликом, но это уже не хром. Чинят окружение, а не материал.' },
  ],
});

export const costQuiz = quiz({
  id: 'three-ml-cost-quiz',
  level: 'M',
  question: 'В сцене уже есть DirectionalLight с тенью. Что из этого дороже всего добавить в каждый кадр?',
  options: [
    { text: 'PointLight с castShadow = true', correct: true, explain: 'Тень точечного света — кубическая карта: сцена рисуется из лампы **шесть раз** (по грани куба на каждое направление). Плюс сам источник — ещё одна итерация цикла по лампам в каждом пикселе каждого освещённого материала.' },
    { text: 'Ещё один DirectionalLight без тени', explain: 'Это одна итерация цикла по лампам в шейдере: дешевле всех вариантов с тенью. Правда, первый кадр после добавления перекомпилирует шейдеры: число ламп входит в код программы.' },
    { text: 'AmbientLight', explain: 'Самый дешёвый свет: одно число на весь объект, без направления и без цикла.' },
    { text: 'SpotLight с castShadow = true', explain: 'Тень прожектора — одна карта из одной перспективной камеры: дорого, но в шесть раз дешевле точечной.' },
  ],
});

export const biasQuiz = quiz({
  id: 'three-ml-bias-quiz',
  level: 'S',
  question: 'Загрузили модель из glTF (материалы двусторонние), на освещённых гранях — полосы-«зебра». Что поможет? (несколько ответов)',
  options: [
    { text: 'light.shadow.normalBias = 0.02–0.05: точка ищется в карте, сдвинувшись по нормали к свету', correct: true, explain: '`normalBias` сдвигает проверяемую точку вдоль её нормали в мировых единицах. На косых поверхностях, где полосы сильнее всего, сдвиг по нормали работает лучше, чем по глубине, и меньше отрывает тени.' },
    { text: 'Маленький отрицательный bias, например −0.0005', correct: true, explain: 'В three bias прибавляется к глубине точки перед сравнением (`depth + bias ≤ записанной` → свет), поэтому от полос помогает отрицательный. Слишком большой оторвёт тень от основания (питер-пэн).' },
    { text: 'material.shadowSide = THREE.BackSide — в карту пишутся только задние грани, как у односторонних материалов', correct: true, explain: 'У `DoubleSide` в карту попадают все грани, и освещённая поверхность сравнивает себя с собой же. У замкнутой модели задние грани лежат глубже, поэтому на лицевых полос нет.' },
    { text: 'Поднять mapSize до 4096 — полосы исчезнут', explain: 'Мельче тексели — мельче и полосы, но не исчезнут: при равенстве «точка = её же запись» половина точек внутри текселя всё равно окажется глубже. Плюс в 16 раз больше памяти, чем 1024².' },
  ],
});

export const unitsQuiz = quiz({
  id: 'three-ml-units-quiz',
  level: 'M',
  question: 'Проект обновили со старой версии three (до r155) на r187. Всё стало темнее, а точечные лампы освещают только то, что рядом. Почему? (несколько ответов)',
  options: [
    { text: 'Интенсивности теперь физические: рассеянный свет делится на π, и прежняя intensity 1 даёт в π раз меньше', correct: true, explain: 'Белая поверхность под `DirectionalLight` с intensity 1 в лоб даёт 1/π ≈ 0.32 линейной яркости. В старом режиме (`useLegacyLights`) интенсивность внутри умножалась на π. Режим удалён в r165.' },
    { text: 'У PointLight и SpotLight decay по умолчанию 2 — обратные квадраты: в 4 раза дальше — в 16 раз темнее', correct: true, explain: 'Физическое затухание. Интенсивность точечного света — в канделах: для комнаты это десятки и сотни, а не 1.' },
    { text: 'В r187 по умолчанию включена тональная компрессия ACES', explain: 'Нет, `toneMapping` по умолчанию `NoToneMapping`. Её включают сами.' },
    { text: 'MeshStandardMaterial стал по умолчанию металлическим', explain: 'Нет: `metalness = 0`, `roughness = 1`.' },
  ],
});

export const lambertShade = exercise({
  id: 'three-ml-lambert',
  title: 'Ламберт на числах',
  level: 'J',
  starter: `
// lambert(normal, toLight, color, intensity) -> [r, g, b]
//   normal  — нормаль поверхности [x, y, z], НЕ обязательно единичной длины;
//   toLight — направление ОТ точки К свету [x, y, z], тоже не обязательно единичное;
//   color   — цвет поверхности [r, g, b] в линейном пространстве, 0…1;
//   intensity — color · intensity источника (одно число).
// Как в three (BRDF_Lambert): яркость канала = intensity · max(0, n·l) · color / π,
// где n и l — нормализованные векторы. Свет с обратной стороны (n·l < 0) не светит, а не «светит в минус».
function lambert(normal, toLight, color, intensity) {
  return [0, 0, 0];
}
`,
  solution: `
function normalize(v) {
  const len = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / len, v[1] / len, v[2] / len];
}

function lambert(normal, toLight, color, intensity) {
  const n = normalize(normal);
  const l = normalize(toLight);
  const cos = Math.max(0, n[0] * l[0] + n[1] * l[1] + n[2] * l[2]);
  const k = (intensity * cos) / Math.PI;
  return [color[0] * k, color[1] * k, color[2] * k];
}
`,
  tests: `
const close = (a, b) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));

it('свет в лоб: intensity = π даёт ровно цвет', () => {
  close(lambert([0, 1, 0], [0, 1, 0], [1, 0.5, 0.2], Math.PI), [1, 0.5, 0.2]);
});

it('свет под 60° к нормали — половина (cos 60° = 0.5)', () => {
  const l = [Math.sin(Math.PI / 3), Math.cos(Math.PI / 3), 0];
  close(lambert([0, 1, 0], l, [1, 1, 1], Math.PI), [0.5, 0.5, 0.5]);
});

it('нормаль и направление нормализуются', () => {
  close(lambert([0, 5, 0], [3, 3, 0], [1, 1, 1], Math.PI), [Math.SQRT1_2, Math.SQRT1_2, Math.SQRT1_2]);
});

it('свет сзади и сбоку — ноль, не отрицательное число', () => {
  close(lambert([0, 1, 0], [0, -1, 0], [1, 1, 1], 3), [0, 0, 0]);
  close(lambert([0, 1, 0], [1, 0, 0], [1, 1, 1], 3), [0, 0, 0]);
});

it('intensity 1 в лоб даёт 1/π, а не 1', () => {
  close(lambert([0, 0, 1], [0, 0, 1], [1, 1, 1], 1), [1 / Math.PI, 1 / Math.PI, 1 / Math.PI]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что считаем', text: 'Матовая поверхность рассеивает пришедший свет поровну во все стороны. Сколько пришло, зависит от угла: пучок под углом размазывается по большей площади — множитель `cos` угла между нормалью и направлением на свет, то есть `n·l` для единичных векторов.' },
      { title: 'Нормализовать', text: 'Скалярное произведение равно косинусу, только когда оба вектора длины 1. Нормаль из данных бывает любой длины (масштаб, интерполяция между вершинами) — поэтому шейдеры нормализуют её в каждом пикселе.', code: `const n = normalize(normal);
const l = normalize(toLight);` },
      { title: 'Отсечь обратную сторону', text: 'Отрицательный косинус значит «свет за поверхностью». Он не забирает свет, его просто нет: `max(0, …)` — как `saturate(dot(n, l))` в шейдере three.', code: `const cos = Math.max(0, dot(n, l));` },
      { title: 'Поделить на π', text: 'Если сложить отражённое во все стороны полусферы, `cos/π` даёт в сумме ровно 1: белая поверхность отражает весь свет, не больше. Поэтому в three intensity 1 в лоб даёт 0.318, и для «полной» яркости ставят около 3.', code: `const k = (intensity * cos) / Math.PI;
return [color[0] * k, color[1] * k, color[2] * k];` },
    ],
    mistakes: [
      'Не нормализовать векторы: длинная нормаль даёт «свет» больше 1 и пересвеченные пятна.',
      'Забыть `max(0, …)`: свет с обратной стороны вычитается из рассеянного неба, и тени становятся чернее чёрного.',
      'Перепутать направление: `toLight` — от точки к свету. Направление «куда светит лампа» — противоположное, с ним `n·l` меняет знак.',
    ],
  },
  hints: ['Сначала нормализуйте оба вектора: делите на `Math.hypot(x, y, z)`.', 'Косинус = скалярное произведение единичных векторов, обрежьте снизу нулём.', 'Множитель общий для трёх каналов: `intensity · cos / π`.'],
});

export const phongShade = exercise({
  id: 'three-ml-blinn-phong',
  title: 'Блинн–Фонг как в three',
  level: 'M',
  starter: `
// phongShade({ normal, toLight, toEye, color, specular, shininess, intensity }) -> { diffuse, specular }
//   Все векторы — [x, y, z], не обязательно единичные. color, specular — числа 0…1 (один канал).
//   Как в шейдере MeshPhongMaterial (RE_Direct_BlinnPhong, three r187):
//     irradiance = intensity · max(0, n·l)
//     diffuse    = irradiance · color / π
//     h          = normalize(l + v)                — «середина» между светом и глазом
//     F          = specular + (1 − specular) · 2^((−5.55473·c − 6.98316)·c),  c = max(0, v·h)   — Френель (Шлик)
//     D          = (shininess / 2 + 1) / π · max(0, n·h)^shininess
//     specular   = irradiance · F · 0.25 · D
function phongShade({ normal, toLight, toEye, color, specular, shininess, intensity }) {
  return { diffuse: 0, specular: 0 };
}
`,
  solution: `
const norm = (v) => {
  const len = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / len, v[1] / len, v[2] / len];
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function phongShade({ normal, toLight, toEye, color, specular, shininess, intensity }) {
  const n = norm(normal);
  const l = norm(toLight);
  const v = norm(toEye);
  const irradiance = intensity * Math.max(0, dot(n, l));
  const h = norm([l[0] + v[0], l[1] + v[1], l[2] + v[2]]);
  const c = Math.max(0, dot(v, h));
  const F = specular + (1 - specular) * 2 ** ((-5.55473 * c - 6.98316) * c);
  const D = ((shininess / 2 + 1) / Math.PI) * Math.max(0, dot(n, h)) ** shininess;
  return {
    diffuse: (irradiance * color) / Math.PI,
    specular: irradiance * F * 0.25 * D,
  };
}
`,
  tests: `
const base = { normal: [0, 1, 0], color: 0.8, specular: 0.04, shininess: 30, intensity: 1 };
const dir = (deg) => [Math.sin((deg * Math.PI) / 180), Math.cos((deg * Math.PI) / 180), 0];

it('свет и глаз в лоб: рассеянный 0.8/π, блик по формуле', () => {
  const r = phongShade({ ...base, toLight: [0, 1, 0], toEye: [0, 1, 0] });
  expect(r.diffuse).toBeCloseTo(0.8 / Math.PI, 6);
  expect(r.specular).toBeCloseTo(0.051134, 5);
});

it('блик ярче всего в зеркальном направлении', () => {
  const mirror = phongShade({ ...base, toLight: dir(-40), toEye: dir(40) }).specular;
  const off = phongShade({ ...base, toLight: dir(-40), toEye: dir(0) }).specular;
  expect(mirror).toBeCloseTo(0.041412, 5);
  expect(off).toBeLessThan(mirror / 4);
});

it('рассеянная часть от глаза не зависит', () => {
  const a = phongShade({ ...base, toLight: dir(-40), toEye: dir(40) }).diffuse;
  const b = phongShade({ ...base, toLight: dir(-40), toEye: dir(-70) }).diffuse;
  expect(a).toBeCloseTo(b, 10);
  expect(a).toBeCloseTo((0.8 * Math.cos((40 * Math.PI) / 180)) / Math.PI, 6);
});

it('больше shininess — пятно уже: в стороне от зеркала блик падает сильнее', () => {
  const ratio = (s) =>
    phongShade({ ...base, shininess: s, toLight: dir(-40), toEye: dir(25) }).specular /
    phongShade({ ...base, shininess: s, toLight: dir(-40), toEye: dir(40) }).specular;
  expect(ratio(100)).toBeLessThan(ratio(10));
});

it('у края Френель усиливает блик', () => {
  const grazing = phongShade({ ...base, toLight: dir(-80), toEye: dir(80) }).specular / Math.cos((80 * Math.PI) / 180);
  const front = phongShade({ ...base, toLight: dir(-10), toEye: dir(10) }).specular / Math.cos((10 * Math.PI) / 180);
  expect(grazing).toBeGreaterThan(front * 3);
});

it('свет из-под поверхности — ни блика, ни рассеянного', () => {
  const r = phongShade({ ...base, toLight: [0, -1, 0.2], toEye: [0, 1, 0] });
  expect(r.diffuse).toBe(0);
  expect(r.specular).toBe(0);
});

it('векторы нормализуются', () => {
  const a = phongShade({ ...base, normal: [0, 3, 0], toLight: [0, 2, 0], toEye: [0, 7, 0] });
  expect(a.specular).toBeCloseTo(0.051134, 5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Две части', text: 'Свет, отражённый от пластика, — сумма рассеянного (как у Ламберта, от взгляда не зависит) и блика (отражение лампы, видно только с определённого направления). В three обе умножаются на одну `irradiance = intensity · cos`.', code: `const irradiance = intensity * Math.max(0, dot(n, l));
const diffuse = (irradiance * color) / Math.PI;` },
      { title: 'Половинный вектор', text: 'Блик виден, если поверхность в этой точке работает как зеркало между светом и глазом. Зеркальная нормаль для такой пары — ровно посередине: `h = normalize(l + v)`. Чем ближе `h` к настоящей нормали, тем ярче. Блинн придумал это вместо отражённого луча `reflect(−l, n)` у Фонга: дешевле и ведёт себя лучше у края.', code: `const h = norm([l[0] + v[0], l[1] + v[1], l[2] + v[2]]);` },
      { title: 'Ширина пятна', text: '`(n·h)^shininess`: чем больше степень, тем быстрее спадает при отклонении — пятно уже. Множитель `(s/2 + 1)/π` сохраняет энергию: узкое пятно делается ярче, широкое — тусклее.', code: `const D = ((shininess / 2 + 1) / Math.PI) * Math.max(0, dot(n, h)) ** shininess;` },
      { title: 'Френель', text: 'Почти всё отражает сильнее, если смотреть по касательной: озеро у берега — зеркало, под ногами — прозрачное. `specular` — отражение в лоб (`F0`), к краю растёт к 1. Формула Шлика с экспонентой — та, что в `common.glsl` three.', code: `const c = Math.max(0, dot(v, h));
const F = specular + (1 - specular) * 2 ** ((-5.55473 * c - 6.98316) * c);` },
      { title: 'Собрать', text: '0.25 — упрощённый геометрический член (`G_BlinnPhong_Implicit`).', code: `return { diffuse, specular: irradiance * F * 0.25 * D };` },
    ],
    mistakes: [
      'Брать `dot(n, v)` вместо `dot(n, h)` — блик тогда смотрит на камеру, а не туда, где отражается лампа.',
      'Не умножать блик на `irradiance`: блик появляется и на неосвещённой стороне.',
      'Забыть нормализовать `l + v`: длина суммы до 2, и `n·h` перестаёт быть косинусом.',
    ],
  },
  hints: ['Нормализуйте `normal`, `toLight`, `toEye` и сумму `l + v`.', 'Если `n·l ≤ 0`, обе части — ноль: `irradiance` уже содержит `max(0, …)`.', 'Проверьте в лоб: `c = 1`, `2^(−12.538) ≈ 0.000168`, F ≈ 0.04016, D = 16/π.'],
});

export const pointLightAt = exercise({
  id: 'three-ml-point-light',
  title: 'Сколько света от PointLight',
  level: 'M',
  starter: `
// pointLightAt(light, point, normal) -> irradiance (число)
//   light = { position: [x, y, z], intensity, distance = 0, decay = 2 } — как у THREE.PointLight
//   point — точка поверхности, normal — её нормаль (не обязательно единичная).
// Как в three (getDistanceAttenuation):
//   d = расстояние от точки до лампы, l = направление от точки к лампе (единичное)
//   falloff = 1 / max(d^decay, 0.01)
//   если distance > 0: falloff *= clamp(1 − (d / distance)^4, 0, 1)^2   — свет гаснет ровно на distance
//   ответ = intensity · falloff · max(0, n·l)
function pointLightAt(light, point, normal) {
  return 0;
}
`,
  solution: `
function pointLightAt(light, point, normal) {
  const { position, intensity, distance = 0, decay = 2 } = light;
  const L = [position[0] - point[0], position[1] - point[1], position[2] - point[2]];
  const d = Math.hypot(L[0], L[1], L[2]);
  const nl = Math.hypot(normal[0], normal[1], normal[2]);
  const cos = d === 0 ? 1 : Math.max(0, (L[0] * normal[0] + L[1] * normal[1] + L[2] * normal[2]) / (d * nl));
  let falloff = 1 / Math.max(d ** decay, 0.01);
  if (distance > 0) {
    const w = Math.min(1, Math.max(0, 1 - (d / distance) ** 4));
    falloff *= w * w;
  }
  return intensity * falloff * cos;
}
`,
  tests: `
const up = [0, 1, 0];

it('лампа 16 кд в 4 м над точкой: 16 / 4² = 1', () => {
  expect(pointLightAt({ position: [0, 4, 0], intensity: 16 }, [0, 0, 0], up)).toBeCloseTo(1, 10);
});

it('decay по умолчанию 2: вдвое дальше — вчетверо темнее', () => {
  const a = pointLightAt({ position: [0, 2, 0], intensity: 10 }, [0, 0, 0], up);
  const b = pointLightAt({ position: [0, 4, 0], intensity: 10 }, [0, 0, 0], up);
  expect(a / b).toBeCloseTo(4, 10);
});

it('косой свет: умножается на косинус', () => {
  // лампа в (0, 4, 0), точка (4, 0, 0): d = √32, cos = 4 / √32
  expect(pointLightAt({ position: [0, 4, 0], intensity: 16 }, [4, 0, 0], [0, 5, 0])).toBeCloseTo((16 / 32) * (4 / Math.sqrt(32)), 10);
});

it('distance: окно (1 − (d/distance)^4)², за distance — ноль', () => {
  expect(pointLightAt({ position: [0, 4, 0], intensity: 16, distance: 8 }, [0, 0, 0], up)).toBeCloseTo(0.9375 ** 2, 10);
  expect(pointLightAt({ position: [0, 4, 0], intensity: 16, distance: 4 }, [0, 0, 0], up)).toBe(0);
  expect(pointLightAt({ position: [0, 4, 0], intensity: 16, distance: 3 }, [0, 0, 0], up)).toBe(0);
});

it('decay = 0 — без затухания', () => {
  expect(pointLightAt({ position: [0, 100, 0], intensity: 2, decay: 0 }, [0, 0, 0], up)).toBeCloseTo(2, 10);
});

it('вплотную к лампе — не бесконечность: делитель не меньше 0.01', () => {
  expect(pointLightAt({ position: [0, 0.05, 0], intensity: 1 }, [0, 0, 0], up)).toBeCloseTo(100, 10);
});

it('лампа под поверхностью — ноль', () => {
  expect(pointLightAt({ position: [0, -2, 0], intensity: 16 }, [0, 0, 0], up)).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда квадрат', text: 'Лампа излучает во все стороны. На расстоянии d этот свет распределён по сфере площадью 4πd² — вдвое дальше, площадь вчетверо больше, на каждый квадратный метр вчетверо меньше. Отсюда `1/d²`, `decay = 2`.', code: `const L = sub(position, point);
const d = Math.hypot(L[0], L[1], L[2]);
let falloff = 1 / Math.max(d ** decay, 0.01);` },
      { title: 'Защита от нуля', text: 'Вплотную к лампе `d²` стремится к нулю и свет — к бесконечности. three ограничивает делитель снизу числом 0.01 — максимум сто intensity.' },
      { title: 'Окно distance', text: 'Физический свет никогда не кончается. `distance` — договорённость: дальше свет ноль. Чтобы не было резкого края, three умножает на гладкое окно `(1 − (d/distance)⁴)²`: у самой лампы почти 1, к distance плавно 0.', code: `if (distance > 0) {
  const w = Math.min(1, Math.max(0, 1 - (d / distance) ** 4));
  falloff *= w * w;
}` },
      { title: 'Угол', text: 'Как у Ламберта: косой пучок размазан по большей площади. Косинус — скалярное произведение нормализованных векторов, отрицательное обрезаем.', code: `const cos = Math.max(0, dot(L, normal) / (d * len(normal)));
return intensity * falloff * cos;` },
    ],
    mistakes: [
      'Делить на `d`, а не на `d²` (так было с `decay = 1` в старых версиях three) — дальние стены пересвечены.',
      'Окно без возведения в квадрат или без обрезки в [0, 1]: за `distance` выражение `1 − (d/distance)⁴` отрицательно, а в квадрате снова положительно — свет «возвращается».',
      'Забыть, что `toLight` нужно нормализовать: длина вектора до лампы — это и есть `d`.',
    ],
  },
  hints: ['Вектор от точки к лампе `L`, его длина — `d`, косинус — `dot(L, n) / (d · |n|)`.', 'Сначала `1 / max(d^decay, 0.01)`, потом окно — только при `distance > 0`.', 'Окно обрежьте в [0, 1] и только потом возведите в квадрат.'],
});

export const fitShadowCamera = exercise({
  id: 'three-ml-fit-shadow-camera',
  title: 'Подогнать камеру тени под сцену',
  level: 'S',
  env: 'react',
  starter: `
import * as THREE from 'three';

// fitShadowCamera(light, box, margin = 0) -> light.shadow.camera
//   light — THREE.DirectionalLight (position и target уже стоят, matrixWorld обоих обновлены);
//   box — THREE.Box3: всё, что должно отбрасывать и принимать тень.
// Камера тени — OrthographicCamera. three ставит её в позицию света и поворачивает на light.target
// (light.shadow.updateMatrices). Подберите left/right/top/bottom/near/far так, чтобы все 8 углов box
// попали в кадр и кадр был НЕ БОЛЬШЕ нужного (+ margin с каждой стороны), затем updateProjectionMatrix().
//
// План:
//   1. временная камера: position = мировая позиция света, lookAt(мировая позиция target), updateMatrixWorld();
//   2. каждый угол box перевести в её пространство: corner.applyMatrix4(cam.matrixWorldInverse);
//   3. left/right — min/max x, bottom/top — min/max y; камера смотрит в −z: near = −max z, far = −min z.
export function fitShadowCamera(light, box, margin = 0) {
  return light.shadow.camera;
}
`,
  solution: `
import * as THREE from 'three';

export function fitShadowCamera(light, box, margin = 0) {
  const cam = light.shadow.camera;
  // временная камера там, где её поставит three; у обычного Object3D lookAt поворачивал бы на цель +z, у камеры — −z
  const tmp = cam.clone();
  tmp.position.setFromMatrixPosition(light.matrixWorld);
  tmp.lookAt(new THREE.Vector3().setFromMatrixPosition(light.target.matrixWorld));
  tmp.updateMatrixWorld();

  const min = new THREE.Vector3(Infinity, Infinity, Infinity);
  const max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (let i = 0; i < 8; i++) {
    const c = new THREE.Vector3(
      i & 1 ? box.max.x : box.min.x,
      i & 2 ? box.max.y : box.min.y,
      i & 4 ? box.max.z : box.min.z,
    ).applyMatrix4(tmp.matrixWorldInverse);
    min.min(c);
    max.max(c);
  }
  cam.left = min.x - margin;
  cam.right = max.x + margin;
  cam.bottom = min.y - margin;
  cam.top = max.y + margin;
  cam.near = -max.z - margin;
  cam.far = -min.z + margin;
  cam.updateProjectionMatrix();
  return cam;
}
`,
  tests: `
function corners(box) {
  const out = [];
  for (let i = 0; i < 8; i++) out.push(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z));
  return out;
}
function setup(pos, target = [0, 0, 0]) {
  const light = new THREE.DirectionalLight(0xffffff, 3);
  light.position.set(...pos);
  light.target.position.set(...target);
  light.updateMatrixWorld();
  light.target.updateMatrixWorld();
  return light;
}
// NDC углов так, как их увидит three в проходе теней
function ndc(light, box) {
  light.shadow.updateMatrices(light);
  const cam = light.shadow.camera;
  return corners(box).map((c) => c.clone().applyMatrix4(cam.matrixWorldInverse).applyMatrix4(cam.projectionMatrix));
}
const box = new THREE.Box3(new THREE.Vector3(-2, 0, -3), new THREE.Vector3(4, 2, 1));

it('все углы в кадре, и кадр плотный', () => {
  const light = setup([5, 10, 3]);
  fitShadowCamera(light, box);
  const p = ndc(light, box);
  for (const v of p) for (const k of ['x', 'y', 'z']) expect(Math.abs(v[k])).toBeLessThanOrEqual(1 + 1e-6);
  for (const k of ['x', 'y', 'z']) {
    expect(Math.max(...p.map((v) => v[k]))).toBeCloseTo(1, 6);
    expect(Math.min(...p.map((v) => v[k]))).toBeCloseTo(-1, 6);
  }
});

it('учитывает target, а не начало координат', () => {
  const light = setup([10, 8, -4], [1, 0, -1]);
  fitShadowCamera(light, box);
  const p = ndc(light, box);
  for (const v of p) for (const k of ['x', 'y', 'z']) expect(Math.abs(v[k])).toBeLessThanOrEqual(1 + 1e-6);
  expect(Math.max(...p.map((v) => v.x))).toBeCloseTo(1, 6);
});

it('margin расширяет кадр на margin с каждой стороны', () => {
  const light = setup([5, 10, 3]);
  const cam = fitShadowCamera(light, box);
  const w = cam.right - cam.left;
  const h = cam.top - cam.bottom;
  const depth = cam.far - cam.near;
  fitShadowCamera(light, box, 0.5);
  expect(cam.right - cam.left).toBeCloseTo(w + 1, 6);
  expect(cam.top - cam.bottom).toBeCloseTo(h + 1, 6);
  expect(cam.far - cam.near).toBeCloseTo(depth + 1, 6);
});

it('возвращает ту же камеру тени и обновляет её проекцию', () => {
  const light = setup([5, 10, 3]);
  const cam = fitShadowCamera(light, box);
  expect(cam).toBe(light.shadow.camera);
  const fresh = cam.clone();
  fresh.updateProjectionMatrix();
  expect(cam.projectionMatrix.elements).toEqual(fresh.projectionMatrix.elements);
});

it('камеру не нужно «сбрасывать»: второй вызов даёт тот же кадр', () => {
  const light = setup([5, 10, 3]);
  fitShadowCamera(light, box);
  const a = [light.shadow.camera.left, light.shadow.camera.top, light.shadow.camera.far];
  fitShadowCamera(light, box);
  expect([light.shadow.camera.left, light.shadow.camera.top, light.shadow.camera.far]).toEqual(a);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Камера тени по умолчанию — куб ±5 м, глубина 0.5…500. Если сцена 100 м, тени за этим кубом просто нет. Если сцена 2 м — 90% карты пропадает на пустоту, и тень из 2048² текселей выглядит, как из 200². Плотный кадр — самый дешёвый способ сделать тень чётче.' },
      { title: 'Посмотреть глазами света', text: 'Границы камеры задаются в её собственном пространстве: x — вправо в её кадре, y — вверх, она смотрит в −z. Поэтому строим такую же камеру там, где её поставит three: в позиции света, повёрнутой на target.', code: `const tmp = cam.clone();
tmp.position.setFromMatrixPosition(light.matrixWorld);
tmp.lookAt(new THREE.Vector3().setFromMatrixPosition(light.target.matrixWorld));
tmp.updateMatrixWorld();` },
      { title: 'Углы в пространство камеры', text: 'Ящик в мире — 8 углов. `matrixWorldInverse` переводит мировую точку в координаты камеры (37/05). Ограничивающий прямоугольник углов в этих координатах и есть нужный кадр.', code: `const c = corner.applyMatrix4(tmp.matrixWorldInverse);
min.min(c);
max.max(c);` },
      { title: 'Границы', text: 'x и y — прямо. Глубина: камера смотрит в −z, поэтому ближайшая точка — с наибольшим z: `near = −max.z`, дальняя — `far = −min.z`. После — `updateProjectionMatrix()`, иначе матрица проекции останется старой.', code: `cam.left = min.x - margin;
cam.right = max.x + margin;
cam.bottom = min.y - margin;
cam.top = max.y + margin;
cam.near = -max.z - margin;
cam.far = -min.z + margin;
cam.updateProjectionMatrix();` },
    ],
    mistakes: [
      'Использовать `Object3D.lookAt` для временного узла: у обычных объектов он поворачивает на цель ось +z, у камер и света — −z. Кадр получается развёрнутым.',
      'Смотреть на начало координат вместо `light.target`: если target сдвинут, кадр съезжает.',
      'Взять границы по мировым x/z ящика: при косом свете кадр камеры повёрнут, и углы вылезают.',
      'Перепутать знаки near/far: камера смотрит в −z, ближние точки имеют большие z.',
    ],
  },
  hints: [
    'Временная камера: `cam.clone()`, поставить в позицию света, `lookAt` на мировую позицию target, `updateMatrixWorld()`.',
    'Углы Box3: биты номера 0…7 выбирают min или max по каждой оси.',
    '`near = −max.z`, `far = −min.z` — камера смотрит в −z.',
  ],
});

export const shadowSetupBug = exercise({
  id: 'three-ml-shadow-setup-bug',
  title: 'Тени не появляются',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import * as THREE from 'three';

// setupShadows(renderer, light, casters, ground)
//   renderer — WebGLRenderer, light — DirectionalLight, casters — массив мешей (отбрасывают тень и принимают её
//   друг от друга), ground — плоскость пола (FrontSide), на которую падают тени.
// Тени не видны вовсе, а когда их «включили» — на объектах полосы и в консоли предупреждение.
// Найдите и исправьте ошибки. Пол сам ничего не затеняет — в проходе теней он лишний.
export function setupShadows(renderer, light, casters, ground) {
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = 0.001;

  for (const mesh of casters) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  ground.castShadow = true;
}
`,
  solution: `
import * as THREE from 'three';

export function setupShadows(renderer, light, casters, ground) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.02;

  for (const mesh of casters) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  ground.receiveShadow = true;
  ground.castShadow = false;
}
`,
  tests: `
function make() {
  const renderer = { shadowMap: { enabled: false, type: THREE.PCFShadowMap } };
  const light = new THREE.DirectionalLight(0xffffff, 3);
  const mat = new THREE.MeshStandardMaterial();
  const casters = [new THREE.Mesh(new THREE.BoxGeometry(), mat), new THREE.Mesh(new THREE.SphereGeometry(), mat)];
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), mat);
  setupShadows(renderer, light, casters, ground);
  return { renderer, light, casters, ground };
}

it('карта теней включена у рендерера', () => {
  expect(make().renderer.shadowMap.enabled).toBe(true);
});

it('тип карты существует в r187 (PCFSoftShadowMap удалён — предупреждение и откат на PCF)', () => {
  const { renderer } = make();
  expect(renderer.shadowMap.type).not.toBe(THREE.PCFSoftShadowMap);
  expect([THREE.BasicShadowMap, THREE.PCFShadowMap, THREE.VSMShadowMap]).toContain(renderer.shadowMap.type);
});

it('свет и объекты отбрасывают тень, объекты принимают', () => {
  const { light, casters } = make();
  expect(light.castShadow).toBe(true);
  for (const m of casters) {
    expect(m.castShadow).toBe(true);
    expect(m.receiveShadow).toBe(true);
  }
});

it('пол принимает тень и не рисуется в проход теней', () => {
  const { ground } = make();
  expect(ground.receiveShadow).toBe(true);
  expect(ground.castShadow).toBe(false);
});

it('bias не положительный (в three он прибавляется к глубине и добавляет полос) и небольшой', () => {
  const { light } = make();
  expect(light.shadow.bias).toBeLessThanOrEqual(0);
  expect(light.shadow.bias).toBeGreaterThan(-0.01);
});
`,
  walkthrough: {
    steps: [
      { title: 'Три выключателя', text: 'Тень появляется, только если включено всё: `renderer.shadowMap.enabled` (иначе проход теней не запускается вообще), `light.castShadow` (иначе у света нет карты), `castShadow` у тех, кто загораживает, и `receiveShadow` у тех, на кого падает. По умолчанию всё `false` — тени дорогие, их включают явно.', code: `renderer.shadowMap.enabled = true;
ground.receiveShadow = true;` },
      { title: 'Тип карты', text: 'В r187 `PCFSoftShadowMap` удалён: рендерер пишет предупреждение и подставляет `PCFShadowMap`. Сам PCF стал мягким: несколько выборок по диску, ширина — `light.shadow.radius`.', code: `renderer.shadowMap.type = THREE.PCFShadowMap;` },
      { title: 'Знак bias', text: 'В шейдере three: `shadowCoord.z += bias`, и точка освещена, если её глубина не больше записанной. Положительный bias делает точку «глубже» — полос больше. Помогает маленький отрицательный bias и `normalBias` — сдвиг точки по нормали.', code: `light.shadow.bias = -0.0005;
light.shadow.normalBias = 0.02;` },
      { title: 'Лишний draw call', text: 'Пол никого не затеняет, а с `castShadow = true` он рисуется в карту теней ещё раз в каждом кадре. Для `FrontSide`-материала three пишет в карту задние грани, и пол, повёрнутый к свету лицом, туда даже не попадёт — только зря займёт проход.', code: `ground.castShadow = false;` },
    ],
    mistakes: [
      'Перепутать `castShadow` и `receiveShadow` у пола — самая частая причина «тень не видна».',
      'Лечить полосы огромным bias (−0.01 и больше): тень отрывается от основания объекта.',
      'Включить `castShadow` у всех мешей сцены «на всякий случай»: каждый — лишний draw call в проходе теней.',
    ],
  },
  hints: ['Есть общий выключатель теней у рендерера.', 'Пол должен принимать тень, а не отбрасывать.', 'Посмотрите на знак `bias`: как он применяется в шейдере three?'],
});

export const chooseMaterial = exercise({
  id: 'three-ml-choose-material',
  title: 'Подобрать материал по задаче',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// chooseMaterial(need, color) -> материал THREE с цветом color
//   'hud'      — метка над объектом: цвет ровно как задан, свет и тени не влияют;
//   'rocks'    — тысячи матовых камней в игре для телефонов: самое дешёвое из освещаемых;
//   'chrome'   — хромированная деталь: metalness 1, roughness не больше 0.2;
//   'rubber'   — резина: не металл, roughness не меньше 0.8;
//   'carPaint' — автомобильная краска: лак поверх цвета (clearcoat 1, clearcoatRoughness не больше 0.1);
//   'glass'    — стекло: пропускает свет (transmission 1), гладкое (roughness ≤ 0.1), ior 1.5, thickness > 0.
// Выбирайте самый дешёвый класс, который умеет то, что нужно.
export function chooseMaterial(need, color) {
  return new THREE.MeshStandardMaterial({ color });
}
`,
  solution: `
import * as THREE from 'three';

export function chooseMaterial(need, color) {
  switch (need) {
    case 'hud':
      return new THREE.MeshBasicMaterial({ color });
    case 'rocks':
      return new THREE.MeshLambertMaterial({ color });
    case 'chrome':
      return new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.1 });
    case 'rubber':
      return new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.9 });
    case 'carPaint':
      return new THREE.MeshPhysicalMaterial({ color, metalness: 0.4, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.05 });
    case 'glass':
      return new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: 0, transmission: 1, ior: 1.5, thickness: 0.5 });
    default:
      throw new Error('Неизвестная задача: ' + need);
  }
}
`,
  tests: `
const C = 0x3366aa;
const hex = (m) => m.color.getHex();

it('hud — MeshBasicMaterial', () => {
  const m = chooseMaterial('hud', C);
  expect(m.type).toBe('MeshBasicMaterial');
  expect(hex(m)).toBe(C);
});

it('rocks — MeshLambertMaterial: освещается, но без блика и PBR', () => {
  const m = chooseMaterial('rocks', C);
  expect(m.type).toBe('MeshLambertMaterial');
  expect(hex(m)).toBe(C);
});

it('chrome — Standard, металл, гладкий', () => {
  const m = chooseMaterial('chrome', C);
  expect(m.type).toBe('MeshStandardMaterial');
  expect(m.metalness).toBe(1);
  expect(m.roughness).toBeLessThanOrEqual(0.2);
  expect(hex(m)).toBe(C);
});

it('rubber — Standard, диэлектрик, шершавый', () => {
  const m = chooseMaterial('rubber', C);
  expect(m.type).toBe('MeshStandardMaterial');
  expect(m.metalness).toBe(0);
  expect(m.roughness).toBeGreaterThanOrEqual(0.8);
});

it('carPaint — Physical с лаком', () => {
  const m = chooseMaterial('carPaint', C);
  expect(m.type).toBe('MeshPhysicalMaterial');
  expect(m.clearcoat).toBe(1);
  expect(m.clearcoatRoughness).toBeLessThanOrEqual(0.1);
  expect(hex(m)).toBe(C);
});

it('glass — Physical, пропускает свет', () => {
  const m = chooseMaterial('glass', C);
  expect(m.type).toBe('MeshPhysicalMaterial');
  expect(m.transmission).toBe(1);
  expect(m.roughness).toBeLessThanOrEqual(0.1);
  expect(m.ior).toBeCloseTo(1.5, 6);
  expect(m.thickness).toBeGreaterThan(0);
});

it('Physical только там, где без него никак', () => {
  for (const need of ['chrome', 'rubber']) expect(chooseMaterial(need, C).type).not.toBe('MeshPhysicalMaterial');
});
`,
  walkthrough: {
    steps: [
      { title: 'Лестница цены', text: 'Basic (свет не считает) → Lambert (только рассеянный) → Phong (+ блик) → Standard (PBR: roughness, metalness, окружение) → Physical (+ лак, стекло, ткань, переливы). Каждая ступень — больше математики в каждом пикселе. Берут нижнюю ступень, которая умеет нужное.' },
      { title: 'Без света и без PBR', text: 'Метка над объектом не должна темнеть в тени — Basic. Тысячи матовых камней на телефоне — Lambert: ни блика, ни PBR не видно на матовом, а пиксели дешевле.', code: `case 'hud': return new THREE.MeshBasicMaterial({ color });
case 'rocks': return new THREE.MeshLambertMaterial({ color });` },
      { title: 'Standard — по умолчанию для «реального»', text: 'Хром и резина различаются двумя числами одной модели: `metalness` (металл отражает цветом, без рассеянной части) и `roughness` (ширина блика). Physical тут не нужен.', code: `case 'chrome': return new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: 0.1 });
case 'rubber': return new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.9 });` },
      { title: 'Physical — когда слоёв больше одного', text: 'Лак — второй прозрачный блестящий слой поверх краски (`clearcoat`). Стекло пропускает свет (`transmission`), преломляет с `ior` 1.5 и требует `thickness` для толщины. Transmission дорогой: three рисует непрозрачную часть сцены в отдельную текстуру, чтобы смотреть сквозь стекло.', code: `case 'carPaint': return new THREE.MeshPhysicalMaterial({ color, clearcoat: 1, clearcoatRoughness: 0.05 });
case 'glass': return new THREE.MeshPhysicalMaterial({ color, roughness: 0, transmission: 1, ior: 1.5, thickness: 0.5 });` },
    ],
    mistakes: [
      'Стекло через `transparent: true, opacity: 0.2` — получается полупрозрачная плёнка без преломления и с проблемами сортировки.',
      'Physical «на всякий случай» везде — платите за слои, которых нет.',
      'Basic для объектов сцены: они не реагируют на свет и выглядят плоскими наклейками.',
    ],
  },
  hints: ['Проверяют `material.type` — строку с именем класса.', 'Лак и стекло умеет только `MeshPhysicalMaterial`.', 'У каждого класса параметры можно передать объектом в конструктор.'],
});

export const lightingDemo = playground({
  id: 'three-ml-lighting-demo',
  env: 'react',
  title: 'Свет, материалы и тени на настоящем WebGL',
  code: `
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const MATERIALS = {
  lambert: () => new THREE.MeshLambertMaterial(),
  phong: () => new THREE.MeshPhongMaterial({ shininess: 60 }),
  standard: () => new THREE.MeshStandardMaterial(),
  physical: () => new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.05 }),
};

export default function App() {
  const host = useRef(null);
  const api = useRef(null);
  const [s, setS] = useState({
    material: 'standard', roughness: 0.35, metalness: 0, env: false,
    light: 'directional', shadows: true, bias: 0, normalBias: 0, doubleSide: true, mapSize: 512, helper: false,
  });
  const set = (k) => (e) => setS((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.type === 'range' ? Number(e.target.value) : e.target.value }));

  useEffect(() => {
    const el = host.current;
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    // размер на странице задаёт CSS, буфер — setSize(w, h, false) из ResizeObserver
    renderer.domElement.style.cssText = 'display:block;width:100%;height:100%';
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x15161c);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(4.2, 3.4, 5.6);
    camera.lookAt(0, 0.9, 0);

    // окружение без файлов: «комната» с яркими панелями → PMREM
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new THREE.Scene();
    room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: 0x707080, side: THREE.BackSide })));
    for (const [x, y, z, c] of [[0, 9, 0, 0xffffff], [9, 3, 4, 0xffd2a0], [-9, 4, -3, 0xa0c8ff]]) {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }));
      panel.position.set(x, y, z);
      panel.lookAt(0, 0, 0);
      room.add(panel);
    }
    const envTex = pmrem.fromScene(room, 0.04).texture;

    const shared = { material: MATERIALS.standard() };
    const meshes = [
      new THREE.Mesh(new THREE.TorusKnotGeometry(0.7, 0.25, 160, 24), shared.material),
      new THREE.Mesh(new THREE.SphereGeometry(0.8, 64, 32), shared.material),
      new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 1.2), shared.material),
    ];
    meshes[0].position.set(0, 1.5, 0);
    meshes[1].position.set(-2.4, 0.8, 0.6);
    meshes[2].position.set(2.3, 0.6, -0.4);
    meshes[2].rotation.y = 0.5;
    for (const m of meshes) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ color: 0x808088, roughness: 0.9 }));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const hemi = new THREE.HemisphereLight(0x8899bb, 0x221a14, 0.6);
    scene.add(hemi);
    const lights = {
      directional: new THREE.DirectionalLight(0xffffff, 3),
      point: new THREE.PointLight(0xffffff, 60),
      spot: new THREE.SpotLight(0xffffff, 120, 0, Math.PI / 7, 0.4),
    };
    lights.directional.position.set(5, 7, 3);
    lights.point.position.set(2, 4, 2);
    lights.spot.position.set(4, 7, 3);
    for (const l of Object.values(lights)) { l.castShadow = true; scene.add(l); }
    const sun = lights.directional;
    Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
    sun.shadow.camera.updateProjectionMatrix();
    const helper = new THREE.CameraHelper(sun.shadow.camera);
    scene.add(helper);

    const ro = new ResizeObserver(() => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    });
    ro.observe(el);

    const timer = new THREE.Timer();
    timer.connect(document);
    renderer.setAnimationLoop((t) => {
      timer.update(t);
      const dt = Math.min(timer.getDelta(), 0.1);
      meshes[0].rotation.y += dt * 0.4;
      meshes[0].rotation.x += dt * 0.2;
      const a = timer.getElapsed() * 0.3;
      lights.point.position.set(Math.cos(a) * 3, 3.5, Math.sin(a) * 3);
      renderer.render(scene, camera);
    });

    api.current = { renderer, scene, meshes, shared, lights, helper, envTex, ground };
    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      timer.dispose();
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      shared.material.dispose();
      ground.material.dispose();
      for (const l of Object.values(lights)) l.shadow.map?.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  // настройки → сцена
  useEffect(() => {
    const a = api.current;
    if (!a) return;
    if (a.shared.kind !== s.material) {
      a.shared.material.dispose();
      a.shared.material = MATERIALS[s.material]();
      a.shared.kind = s.material;
      for (const m of a.meshes) m.material = a.shared.material;
    }
    const m = a.shared.material;
    m.color.set(0xd0a070);
    if ('roughness' in m) { m.roughness = s.roughness; m.metalness = s.metalness; }
    m.side = s.doubleSide ? THREE.DoubleSide : THREE.FrontSide;
    m.needsUpdate = true;
    a.scene.environment = s.env ? a.envTex : null;
    a.renderer.shadowMap.enabled = s.shadows;
    for (const [k, l] of Object.entries(a.lights)) {
      // не visible = false: другое число ламп — новые шейдеры; гасим яркостью
      l.intensity = k === s.light ? { directional: 3, point: 60, spot: 120 }[k] : 0;
      l.castShadow = k === s.light;
      l.shadow.bias = s.bias;
      l.shadow.normalBias = s.normalBias;
      if (l.shadow.mapSize.x !== s.mapSize) {
        l.shadow.mapSize.set(s.mapSize, s.mapSize);
        l.shadow.map?.dispose();
        l.shadow.map = null;
      }
    }
    a.helper.visible = s.helper && s.light === 'directional';
    a.ground.material.needsUpdate = true;
  }, [s]);

  const row = { display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', fontSize: 13, margin: '4px 0' };
  return (
    <div style={{ fontFamily: 'system-ui', color: '#ddd', background: '#15161c', padding: 8 }}>
      <div ref={host} style={{ width: '100%', height: 300 }} />
      <div style={row}>
        <select value={s.material} onChange={set('material')}>
          <option value="lambert">Lambert</option>
          <option value="phong">Phong</option>
          <option value="standard">Standard</option>
          <option value="physical">Physical (лак)</option>
        </select>
        <label>roughness <input type="range" min="0" max="1" step="0.01" value={s.roughness} onChange={set('roughness')} /></label>
        <label>metalness <input type="range" min="0" max="1" step="0.01" value={s.metalness} onChange={set('metalness')} /></label>
        <label><input type="checkbox" checked={s.env} onChange={set('env')} /> scene.environment</label>
      </div>
      <div style={row}>
        <select value={s.light} onChange={set('light')}>
          <option value="directional">DirectionalLight</option>
          <option value="point">PointLight (6 проходов тени)</option>
          <option value="spot">SpotLight</option>
        </select>
        <label><input type="checkbox" checked={s.shadows} onChange={set('shadows')} /> тени</label>
        <label><input type="checkbox" checked={s.doubleSide} onChange={set('doubleSide')} /> DoubleSide</label>
        <label><input type="checkbox" checked={s.helper} onChange={set('helper')} /> камера тени</label>
      </div>
      <div style={row}>
        <label>bias {s.bias.toFixed(4)} <input type="range" min="-0.01" max="0.002" step="0.0001" value={s.bias} onChange={set('bias')} /></label>
        <label>normalBias {s.normalBias.toFixed(2)} <input type="range" min="0" max="0.2" step="0.01" value={s.normalBias} onChange={set('normalBias')} /></label>
        <select value={s.mapSize} onChange={(e) => setS((p) => ({ ...p, mapSize: Number(e.target.value) }))}>
          {[256, 512, 1024, 2048].map((n) => <option key={n} value={n}>mapSize {n}</option>)}
        </select>
      </div>
    </div>
  );
}
`,
});
