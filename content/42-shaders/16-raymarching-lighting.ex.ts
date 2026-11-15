import { exercise, playground, quiz } from '../../src/data/types';

// Урок 42/16 — Raymarching: нормали, тени, ambient occlusion, туман. Сцена из урока 15 «одетая» светом.
// Тесты: задачи показывают не «красивую картинку», а проверяемую карту — нормаль в цвете среза, тень на полу
// сверху, AO на поле и шаре; тесты сверяют каждый пиксель с моделью на JS (`JS_COMMON`). Итоговая задача
// сравнивается с эталоном через `diff`, а его «ослабленные» версии подсказывают, какого этапа не хватает.

const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях
uniform float uTime;      // секунды
uniform vec2 uMouse;      // курсор в пикселях, (0,0) — пока мышь не трогали
out vec4 fragColor;`;

// координаты пикселя: центр холста — (0, 0), по вертикали от -1 до 1, по горизонтали — с учётом соотношения сторон
const UV = `vec2 uv = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;`;

const SD_SPHERE = String.raw`// шар радиусом r с центром в начале координат: > 0 снаружи, < 0 внутри
float sdSphere(vec3 p, float r) {
  return length(p) - r;
}`;

const SD_PLANE = String.raw`// горизонтальная плоскость (пол) на высоте h
float sdPlane(vec3 p, float h) {
  return p.y - h;
}`;

const SD_BOX = String.raw`// коробка с полуразмерами b
float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}`;

const SD_TORUS = String.raw`// тор: кольцо радиусом t.x вокруг оси y, толщина трубки t.y
float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y);
  return length(q) - t.y;
}`;

const SMIN = String.raw`// гладкий минимум (урок 15)
float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}`;

// сцена задач: шар радиусом 1 в начале координат лежит на полу y = -1 (касается его в точке (0, -1, 0))
const MAP_SIMPLE = String.raw`float map(vec3 p) {
  return min(sdSphere(p, 1.0), sdPlane(p, -1.0));
}`;

const MARCH = String.raw`const int MAX_STEPS = 100;
const float MAX_DIST = 30.0;
const float EPS = 0.001;

// идёт по лучу ro + rd·t шагами «на расстояние до сцены»; возвращает t попадания или -1.0, если мимо (урок 15)
float march(vec3 ro, vec3 rd) {
  float t = 0.0;
  for (int i = 0; i < MAX_STEPS; i++) {
    float d = map(ro + rd * t);
    if (d < EPS) return t;
    t += d;
    if (t > MAX_DIST) break;
  }
  return -1.0;
}`;

const CAMERA = String.raw`// поворот камеры: стоим в ro, смотрим на точку ta (урок 15)
mat3 setCamera(vec3 ro, vec3 ta) {
  vec3 fw = normalize(ta - ro);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
  vec3 up = cross(fw, right);
  return mat3(right, up, fw);
}`;

const SKY = String.raw`// небо: светлее у горизонта
vec3 background(vec3 rd) {
  return mix(vec3(0.78, 0.84, 0.92), vec3(0.32, 0.5, 0.78), clamp(rd.y * 1.5 + 0.2, 0.0, 1.0));
}

// пол в клетку
vec3 checker(vec3 p) {
  float c = mod(floor(p.x) + floor(p.z), 2.0);
  return mix(vec3(0.55), vec3(0.8), c);
}`;

const NORMAL_CENTRAL = String.raw`// нормаль = направление, куда расстояние растёт быстрее всего; считаем центральными разностями (6 проб)
vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.001, 0.0);
  return normalize(vec3(
    map(p + e.xyy) - map(p - e.xyy),
    map(p + e.yxy) - map(p - e.yxy),
    map(p + e.yyx) - map(p - e.yyx)
  ));
}`;

const NORMAL_TETRA = String.raw`// то же самое четырьмя пробами по вершинам тетраэдра
vec3 calcNormal(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float h = 0.001;
  return normalize(
    k.xyy * map(p + k.xyy * h) +
    k.yyx * map(p + k.yyx * h) +
    k.yxy * map(p + k.yxy * h) +
    k.xxx * map(p + k.xxx * h)
  );
}`;

const HARD_SHADOW = String.raw`// 1.0 — свет доходит, 0.0 — путь к свету перекрыт; луч идёт от точки ro в сторону света rd
float hardShadow(vec3 ro, vec3 rd) {
  float t = 0.02; // не начинаем с самой поверхности: там расстояние ≈ 0 и луч «увидит» её саму
  for (int i = 0; i < 64; i++) {
    float d = map(ro + rd * t);
    if (d < 0.001) return 0.0; // во что-то уткнулись — тень
    t += d;
    if (t > 20.0) break;       // далеко ушли — свет свободен
  }
  return 1.0;
}`;

const SOFT_SHADOW = String.raw`// мягкая тень: 1.0 — свет, 0.0 — полная тень, между ними — полутень; k — резкость края
float softShadow(vec3 ro, vec3 rd, float k) {
  float res = 1.0;
  float t = 0.02;
  for (int i = 0; i < 64; i++) {
    float h = map(ro + rd * t);
    if (h < 0.001) return 0.0;
    res = min(res, k * h / t); // h / t ≈ насколько близко к краю предмета прошёл луч
    t += h;
    if (t > 20.0) break;
  }
  return res;
}`;

const AO = String.raw`// ambient occlusion: 1.0 — вокруг открыто, меньше — точка в углу или щели
float calcAO(vec3 p, vec3 n) {
  float occ = 0.0;
  float w = 1.0;
  for (int i = 1; i <= 5; i++) {
    float h = 0.06 * float(i);  // высота пробы над поверхностью: 0.06 ... 0.30
    float d = map(p + n * h);   // сколько до сцены в этой точке; в чистом поле d == h
    occ += (h - d) * w;         // «недостача» расстояния = закрытость
    w *= 0.6;                   // дальние пробы весят меньше
  }
  return clamp(1.0 - 1.5 * occ, 0.0, 1.0);
}`;

const FOG = String.raw`// туман: чем дальше точка (t), тем больше она «растворяется» в цвете неба
vec3 applyFog(vec3 col, vec3 fogCol, float t, float density) {
  return mix(col, fogCol, 1.0 - exp(-density * t));
}`;

// ───────────────────────── песочницы ─────────────────────────

export const normalDemo = playground({
  id: 'shader16-normal',
  title: 'Нормаль как градиент расстояния: шаг eps, шесть проб и четыре',
  env: 'glsl',
  code: `
${HEAD}

uniform int uView;       // @range 0 2 0 — 0: нормаль цветом, 1: свет, 2: ошибка относительно точной нормали (×5)
uniform float uEpsExp;   // @range -6 -0.5 -3 — шаг eps = 10^x: -3 → 0.001, -6 → 0.000001, -0.5 → 0.32
uniform bool uTetra;     // @toggle false — четыре пробы вместо шести

${SD_SPHERE}

${SD_PLANE}

${SD_BOX}

float map(vec3 p) {
  float box = sdBox(p - vec3(-1.3, -0.3, 0.0), vec3(0.7)); // коробка с острыми рёбрами
  float ball = sdSphere(p - vec3(1.2, -0.2, 0.0), 0.8);
  return min(min(box, ball), sdPlane(p, -1.0));
}

${MARCH}

${SKY}

vec3 normalCentral(vec3 p, float e) {
  vec2 k = vec2(e, 0.0);
  return normalize(vec3(
    map(p + k.xyy) - map(p - k.xyy),
    map(p + k.yxy) - map(p - k.yxy),
    map(p + k.yyx) - map(p - k.yyx)
  ));
}

vec3 normalTetra(vec3 p, float h) {
  const vec2 k = vec2(1.0, -1.0);
  return normalize(
    k.xyy * map(p + k.xyy * h) +
    k.yyx * map(p + k.yyx * h) +
    k.yxy * map(p + k.yxy * h) +
    k.xxx * map(p + k.xxx * h)
  );
}

void main() {
  ${UV}
  vec3 ro = vec3(0.0, 0.6, -4.5);
  vec3 rd = normalize(vec3(uv, 1.8));
  float t = march(ro, rd);
  if (t < 0.0) { fragColor = vec4(background(rd), 1.0); return; }
  vec3 p = ro + rd * t;

  float e = pow(10.0, uEpsExp);
  vec3 n = uTetra ? normalTetra(p, e) : normalCentral(p, e);

  vec3 col;
  if (uView == 0) {
    col = n * 0.5 + 0.5;                                    // -1..1 → 0..1, чтобы нормаль была видна цветом
  } else if (uView == 1) {
    vec3 sun = normalize(vec3(0.6, 0.8, -0.5));
    col = vec3(0.9) * (0.9 * max(dot(n, sun), 0.0) + 0.3 * (0.5 + 0.5 * n.y));
  } else {
    col = vec3(length(n - normalCentral(p, 0.0005)) * 5.0); // чем светлее, тем дальше от почти точной нормали
  }
  fragColor = vec4(col, 1.0);
}
`,
});

export const shadowDemo = playground({
  id: 'shader16-shadow',
  title: 'Тени: нет, жёсткая, мягкая — двигайте солнце и резкость k',
  env: 'glsl',
  code: `
${HEAD}

uniform int uShadow;    // @range 0 2 2 — 0: без тени, 1: жёсткая, 2: мягкая
uniform float uK;       // @range 1 64 10 — резкость края мягкой тени: больше — резче
uniform float uSunAz;   // @range -3.14 3.14 0.9 — откуда светит: поворот вокруг сцены
uniform float uSunEl;   // @range 0.15 1.5 0.8 — высота солнца над горизонтом, радианы
uniform bool uAcne;     // @toggle false — включить баг: теневой луч стартует прямо с поверхности (t = 0)

${SD_SPHERE}

${SD_PLANE}

${SD_BOX}

float map(vec3 p) {
  float ball = sdSphere(p - vec3(1.3, -0.2, 0.0), 0.8);
  float box = sdBox(p - vec3(-1.3, -0.3, 0.0), vec3(0.7));
  float pillar = sdBox(p - vec3(0.0, 0.0, 1.4), vec3(0.12, 1.0, 0.12)); // тонкий столб: тень от него расплывается
  return min(min(min(ball, box), pillar), sdPlane(p, -1.0));
}

${MARCH}

${CAMERA}

${SKY}

${NORMAL_CENTRAL}

float hardShadowRay(vec3 ro, vec3 rd, float t0) {
  float t = t0;
  for (int i = 0; i < 64; i++) {
    float d = map(ro + rd * t);
    if (d < 0.001) return 0.0;
    t += d;
    if (t > 20.0) break;
  }
  return 1.0;
}

float softShadowRay(vec3 ro, vec3 rd, float k, float t0) {
  float res = 1.0;
  float t = t0;
  for (int i = 0; i < 64; i++) {
    float h = map(ro + rd * t);
    if (h < 0.001) return 0.0;
    res = min(res, k * h / t);
    t += h;
    if (t > 20.0) break;
  }
  return res;
}

void main() {
  ${UV}
  vec3 ro = vec3(0.0, 1.6, -5.0);
  vec3 rd = setCamera(ro, vec3(0.0, -0.4, 0.5)) * normalize(vec3(uv, 1.8));
  float t = march(ro, rd);
  if (t < 0.0) { fragColor = vec4(background(rd), 1.0); return; }

  vec3 p = ro + rd * t;
  vec3 n = calcNormal(p);
  vec3 sun = vec3(cos(uSunEl) * sin(uSunAz), sin(uSunEl), -cos(uSunEl) * cos(uSunAz));
  vec3 albedo = p.y < -0.99 ? checker(p) : vec3(0.95, 0.55, 0.35);

  float t0 = uAcne ? 0.0 : 0.02;
  float shadow = 1.0;
  if (uShadow == 1) shadow = hardShadowRay(p, sun, t0);
  if (uShadow == 2) shadow = softShadowRay(p, sun, uK, t0);

  float diffuse = max(dot(n, sun), 0.0) * shadow;
  float sky = 0.5 + 0.5 * n.y;
  fragColor = vec4(albedo * (0.9 * diffuse + 0.3 * sky), 1.0);
}
`,
});

export const aoDemo = playground({
  id: 'shader16-ao',
  title: 'Ambient occlusion: пять проб вдоль нормали и AO «по шагам»',
  env: 'glsl',
  code: `
${HEAD}

uniform int uMode;        // @range 0 2 0 — 0: только AO, 1: ambient-свет с AO, 2: «дешёвый» AO по числу шагов raymarching
uniform float uRadius;    // @range 0.05 1 0.3 — на какую высоту над поверхностью смотрим
uniform float uStrength;  // @range 0 4 1.5 — насколько сильно темнеть в щелях

${SD_SPHERE}

${SD_PLANE}

${SD_BOX}

float map(vec3 p) {
  float ball = sdSphere(p - vec3(1.2, -0.2, 0.0), 0.8);
  float box = sdBox(p - vec3(-1.3, -0.3, 0.0), vec3(0.7));
  float bar = sdBox(p - vec3(0.0, -0.8, 0.9), vec3(1.6, 0.2, 0.15)); // низкая перекладина: под ней и рядом — щель
  return min(min(min(ball, box), bar), sdPlane(p, -1.0));
}

${MARCH}

${CAMERA}

${SKY}

${NORMAL_CENTRAL}

// AO с настраиваемой высотой и силой: пять проб на высотах radius·(0.2 … 1.0)
float aoCustom(vec3 p, vec3 n) {
  float occ = 0.0;
  float w = 1.0;
  for (int i = 1; i <= 5; i++) {
    float h = uRadius * float(i) / 5.0;
    occ += (h - map(p + n * h)) * w;
    w *= 0.6;
  }
  return clamp(1.0 - uStrength * occ, 0.0, 1.0);
}

// число шагов raymarching: чем больше шагов потратил луч, тем теснее вокруг пути — грубая замена AO
float stepsAO(vec3 ro, vec3 rd) {
  float t = 0.0;
  int steps = 0;
  for (int i = 0; i < MAX_STEPS; i++) {
    float d = map(ro + rd * t);
    if (d < EPS) break;
    t += d;
    steps = i;
    if (t > MAX_DIST) break;
  }
  return 1.0 - float(steps) / 60.0;
}

void main() {
  ${UV}
  vec3 ro = vec3(0.0, 1.4, -5.0);
  vec3 rd = setCamera(ro, vec3(0.0, -0.4, 0.5)) * normalize(vec3(uv, 1.8));
  float t = march(ro, rd);
  if (t < 0.0) { fragColor = vec4(background(rd), 1.0); return; }

  vec3 p = ro + rd * t;
  vec3 n = calcNormal(p);
  float ao = aoCustom(p, n);

  vec3 col;
  if (uMode == 0) {
    col = vec3(ao);
  } else if (uMode == 1) {
    vec3 albedo = p.y < -0.99 ? checker(p) : vec3(0.95, 0.55, 0.35);
    col = albedo * 0.9 * (0.5 + 0.5 * n.y) * ao; // только свет неба: так AO виден лучше всего
  } else {
    col = vec3(clamp(stepsAO(ro, rd), 0.0, 1.0));
  }
  fragColor = vec4(col, 1.0);
}
`,
});

export const sceneDemo = playground({
  id: 'shader16-scene',
  title: 'Всё вместе: нормаль, мягкая тень, AO, туман и гамма — включайте по одному',
  env: 'glsl',
  code: `
${HEAD}

uniform bool uShadow;    // @toggle true — мягкая тень от солнца
uniform bool uAO;        // @toggle true — ambient occlusion
uniform bool uFog;       // @toggle true — туман
uniform bool uGamma;     // @toggle true — гамма-коррекция в конце
uniform float uK;        // @range 2 64 12 — резкость края тени
uniform float uDensity;  // @range 0 0.15 0.04 — густота тумана

${SD_SPHERE}

${SD_PLANE}

${SD_BOX}

${SD_TORUS}

${SMIN}

float map(vec3 p) {
  // кость: коробка ∩ шар, минус ямка
  vec3 c = p - vec3(-1.6, -0.25, 0.0);
  float dice = max(sdBox(c, vec3(0.75)), sdSphere(c, 1.0));
  dice = max(dice, -sdSphere(c - vec3(0.0, 0.85, 0.0), 0.2));

  // капли: плавают и сливаются
  vec3 b = p - vec3(1.4, 0.0, 0.0);
  float blobs = sdSphere(b - vec3(0.0, 0.45 * sin(uTime), 0.0), 0.5);
  blobs = smin(blobs, sdSphere(b - vec3(0.55 * cos(uTime * 0.7), -0.3, 0.3), 0.45), 0.4);
  blobs = smin(blobs, sdTorus(b - vec3(0.0, -0.7, 0.0), vec2(0.6, 0.12)), 0.4);

  // ряд колонн вдали
  vec3 q = p - vec3(0.0, 0.0, 6.0);
  q.x = mod(q.x + 1.5, 3.0) - 1.5;
  float columns = sdBox(q, vec3(0.3, 2.0, 0.3));

  return min(min(dice, blobs), min(columns, sdPlane(p, -1.0)));
}

${MARCH}

${CAMERA}

${SKY}

${NORMAL_TETRA}

${SOFT_SHADOW}

${AO}

${FOG}

vec3 render(vec3 ro, vec3 rd) {
  float t = march(ro, rd);
  vec3 sky = background(rd);
  vec3 col = sky;
  if (t > 0.0) {
    vec3 p = ro + rd * t;
    vec3 n = calcNormal(p);
    vec3 albedo = p.y < -0.99 ? checker(p) : (p.x < -0.5 ? vec3(0.95, 0.93, 0.88) : vec3(0.95, 0.4, 0.35));
    vec3 sun = normalize(vec3(0.6, 0.8, -0.5));

    float shadow = uShadow ? softShadow(p, sun, uK) : 1.0;
    float ao = uAO ? calcAO(p, n) : 1.0;
    float diffuse = max(dot(n, sun), 0.0) * shadow;
    float ambient = (0.5 + 0.5 * n.y) * ao;
    col = albedo * (0.9 * diffuse + 0.3 * ambient);
    if (uFog) col = applyFog(col, sky, t, uDensity);
  }
  return uGamma ? pow(col, vec3(1.0 / 2.2)) : col;
}

void main() {
  ${UV}
  float a = uMouse.x > 0.0 ? uMouse.x / uResolution.x * 6.2832 : 0.4 + 0.25 * uTime;
  float h = uMouse.y > 0.0 ? mix(-0.5, 4.0, uMouse.y / uResolution.y) : 1.6;
  vec3 ro = vec3(4.5 * sin(a), h, -4.5 * cos(a));
  vec3 rd = setCamera(ro, vec3(0.0)) * normalize(vec3(uv, 1.8));
  fragColor = vec4(render(ro, rd), 1.0);
}
`,
});

// ───────────────────────── общий код тестов ─────────────────────────

// модель сцены задач и пикселей на JS: шар радиусом 1 в нуле и пол y = -1
const JS_COMMON = String.raw`
const len3 = (v) => Math.hypot(v[0], v[1], v[2]);
const unit = (v) => { const l = len3(v); return [v[0] / l, v[1] / l, v[2] / l]; };
const uvOf = (x, y, w, h) => [(2 * (x + 0.5) - w) / h, (2 * (y + 0.5) - h) / h];
const mapJS = (p) => Math.min(len3(p) - 1, p[1] + 1);
const SUN = unit([0.6, 0.8, -0.5]);
const along = (p, d, s) => [p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s];
// мягкая тень по тому же алгоритму, что и в эталоне
function softJS(ro, rd, k) {
  let res = 1, t = 0.02;
  for (let i = 0; i < 64; i++) {
    const h = mapJS(along(ro, rd, t));
    if (h < 0.001) return 0;
    res = Math.min(res, (k * h) / t);
    t += h;
    if (t > 20) break;
  }
  return res;
}
// AO: пять проб вдоль нормали
function aoJS(p, n) {
  let occ = 0, w = 1;
  for (let i = 1; i <= 5; i++) {
    const h = 0.06 * i;
    occ += (h - mapJS(along(p, n, h))) * w;
    w *= 0.6;
  }
  return Math.min(1, Math.max(0, 1 - 1.5 * occ));
}
`;

// ───────────────────────── задачи ─────────────────────────

// 1. Туман (J)
const FOG_MAIN = `
uniform float uDensity; // @range 0 0.3 0.05 — густота тумана

void main() {
  float t = gl_FragCoord.x * 40.0 / uResolution.x; // «расстояние» растёт слева направо от 0 до 40
  vec3 col = vec3(0.9, 0.5, 0.3);                  // оранжевый предмет
  vec3 fogCol = vec3(0.5, 0.6, 0.75);              // цвет тумана (цвет неба на горизонте)
  fragColor = vec4(applyFog(col, fogCol, t, uDensity), 1.0);
}
`;

export const fogMix = exercise({
  id: 'shader16-fog',
  title: 'Туман: растворить цвет в небе',
  level: 'J',
  env: 'glsl',
  starter: `${HEAD}
${FOG_MAIN.split('void main')[0]}
// TODO: вернуть цвет col, смешанный с fogCol. Доля тумана: 1 - exp(-density * t).
// t = 0 → туман не виден, t → бесконечности → виден только туман.
vec3 applyFog(vec3 col, vec3 fogCol, float t, float density) {
  return col;
}

void main${FOG_MAIN.split('void main')[1]}`,
  solution: `${HEAD}
${FOG_MAIN.split('void main')[0]}
${FOG}

void main${FOG_MAIN.split('void main')[1]}`,
  tests: `
const W = 32;
const col = [0.9, 0.5, 0.3];
const fog = [0.5, 0.6, 0.75];
const want = (x, d) => { const t = ((x + 0.5) * 40) / W; const f = 1 - Math.exp(-d * t); return col.map((c, i) => c * (1 - f) + fog[i] * f); };
const check = async (d) => {
  const img = await render({ size: [W, 1], uniforms: { uDensity: d } });
  const bad = [];
  for (let x = 0; x < W; x++) {
    const got = img.px(x, 0), w = want(x, d);
    if ([0, 1, 2].some((i) => Math.abs(got[i] - w[i]) > 0.002)) bad.push('x = ' + x + ': получено ' + got.slice(0, 3).map((v) => v.toFixed(3)) + ', нужно ' + w.map((v) => v.toFixed(3)));
  }
  return bad.slice(0, 4);
};
it('густота 0.05: слева почти чистый цвет, справа почти туман', async () => {
  expect(await check(0.05)).toEqual([]);
});
it('густота 0.2: туман наступает быстрее', async () => {
  expect(await check(0.2)).toEqual([]);
});
it('густота 0: тумана нет вообще', async () => {
  const img = await render({ size: [W, 1], uniforms: { uDensity: 0 } });
  for (const x of [0, 15, 31]) expect(img.px(x, 0).slice(0, 3), 'x = ' + x).toEqual(col.map((c) => expect.closeTo(c, 3)));
});
`,
  hints: [
    'Доля тумана `f = 1.0 - exp(-density * t)`: при t = 0 она 0, при большом t стремится к 1.',
    '`mix(a, b, f)` даёт `a * (1 - f) + b * f` — то есть `mix(col, fogCol, f)`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем нужна доля', text: 'Туман — это «вес» цвета тумана в итоговом цвете. Вес должен расти с расстоянием: рядом 0 (виден только предмет), далеко 1 (виден только туман). Функция `1 - exp(-density * t)` как раз такая: при t = 0 даёт 1 − 1 = 0, при t = 20 и density = 0.05 даёт 1 − e⁻¹ ≈ 0.63, при t = 40 — ≈ 0.86.' },
      { title: 'Смешивание', text: '`mix(col, fogCol, f)` — линейная интерполяция: `col * (1 - f) + fogCol * f`. Один вызов вместо ручной формулы.', code: `float f = 1.0 - exp(-density * t);\nreturn mix(col, fogCol, f);` },
      { title: 'Почему цвет неба', text: 'Если туман окрашен в цвет неба на горизонте, далёкий пол незаметно «переходит» в небо, и шва между ними нет. Поэтому в `render` туман берёт `background(rd)`, а не отдельную константу.' },
    ],
    mistakes: [
      'Забыть `1.0 -` : тогда доля тумана равна `exp(-density * t)` — рядом всё в тумане, далеко его нет (наоборот).',
      'Написать `exp(-density * t * t)`: это «гауссов» туман, он остаётся прозрачным дольше и густеет резче — это другая, тоже допустимая формула, но в этой задаче нужна простая.',
      'Передать в `mix` саму `exp(...)` без `1.0 -`: `mix(col, fogCol, exp(...))` — то же, что первая ошибка.',
    ],
  },
});

// 2. calcNormal центральными разностями (J)
const NORMAL_MAIN = `
uniform float uZ; // @range -1.5 1.5 0.3 — глубина среза: смотрим плоскость z = uZ

void main() {
  ${UV}
  vec3 p = vec3(uv * 2.0, uZ);       // точка пространства над этим пикселем (x, y — по экрану, z — uZ)
  fragColor = vec4(calcNormal(p) * 0.5 + 0.5, 1.0); // нормаль, -1..1 → 0..1, чтобы её было видно цветом
}
`;

const NORMAL_TESTS_COMMON = `
${JS_COMMON}
const W = 16;
const H = 16;
const decode = (px) => [px[0] * 2 - 1, px[1] * 2 - 1, px[2] * 2 - 1];
async function normalProblems(z) {
  const img = await render({ size: [W, H], uniforms: { uZ: z } });
  const bad = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const uv = uvOf(x, y, W, H);
      const p = [uv[0] * 2, uv[1] * 2, z];
      const sd = len3(p) - 1, fd = p[1] + 1;
      if (Math.abs(sd - fd) < 0.05 || len3(p) < 0.15) continue; // шов между шаром и полом, центр шара — не проверяем
      const want = sd < fd ? unit(p) : [0, 1, 0];
      const got = decode(img.px(x, y));
      if (Math.max(...got.map((g, i) => Math.abs(g - want[i]))) > 0.01)
        bad.push('(' + x + ', ' + y + '): получено ' + got.map((v) => v.toFixed(2)) + ', нужно ' + want.map((v) => v.toFixed(2)));
    }
  return bad.slice(0, 4);
}
it('нормаль шара смотрит от центра, нормаль пола — вверх (срез z = 0.3)', async () => {
  expect(await normalProblems(0.3)).toEqual([]);
});
it('то же на срезе z = -0.8', async () => {
  expect(await normalProblems(-0.8)).toEqual([]);
});
it('длина нормали равна 1', async () => {
  const img = await render({ size: [W, H], uniforms: { uZ: 0.5 } });
  for (const [x, y] of [[3, 3], [12, 5], [8, 12], [1, 14]]) expect(len3(decode(img.px(x, y))), 'пиксель (' + x + ', ' + y + ')').toBeCloseTo(1, 2);
});
`;

export const centralNormal = exercise({
  id: 'shader16-normal-central',
  title: 'Нормаль из расстояния: центральные разности',
  level: 'J',
  env: 'glsl',
  starter: `${HEAD}

${SD_SPHERE}

${SD_PLANE}

${MAP_SIMPLE}

// нормаль в точке p — единичный вектор, куда расстояние до сцены растёт быстрее всего
vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.001, 0.0); // шаг: e.xyy = (0.001, 0, 0), e.yxy = (0, 0.001, 0), e.yyx = (0, 0, 0.001)
  // TODO: для каждой оси (x, y, z) вычесть расстояние «чуть назад» из расстояния «чуть вперёд»,
  //       собрать три числа в vec3 и нормализовать
  return vec3(0.0, 1.0, 0.0);
}
${NORMAL_MAIN}`,
  solution: `${HEAD}

${SD_SPHERE}

${SD_PLANE}

${MAP_SIMPLE}

${NORMAL_CENTRAL}
${NORMAL_MAIN}`,
  tests: `${NORMAL_TESTS_COMMON}`,
  hints: [
    'Для оси x: `map(p + e.xyy) - map(p - e.xyy)`. Для y и z меняется положение `x` в записи: `e.yxy`, `e.yyx`.',
    'Три таких разности — компоненты `vec3(...)`; в конце `normalize(...)` — длина вектора нам не важна, только направление.',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Расстояние до сцены `map(p)` растёт, когда мы удаляемся от поверхности. Быстрее всего оно растёт в направлении «строго от поверхности» — это и есть нормаль. Чтобы узнать, как быстро оно растёт вдоль оси x, сделаем два замера: чуть правее и чуть левее, и вычтем.' },
      { title: 'Числа', text: 'Точка (0.6, 0.8, 0) на шаре радиусом 1, шаг 0.1: вдоль x расстояния 0.0630 и −0.0566 (разность 0.1196), вдоль y — 0.0817 и −0.0780 (0.1597), вдоль z — по 0.0050 (разность 0). Вектор (0.1196, 0.1597, 0), длина 0.1995, после деления — (0.599, 0.800, 0): это и есть (0.6, 0.8, 0), точная нормаль шара.' },
      { title: 'В коде', text: 'Каждая разность — два вызова `map`. Всего шесть.', code: `return normalize(vec3(\n  map(p + e.xyy) - map(p - e.xyy),\n  map(p + e.yxy) - map(p - e.yxy),\n  map(p + e.yyx) - map(p - e.yyx)\n));` },
    ],
    mistakes: [
      'Не нормализовать: длина вектора зависит от eps, а освещение предполагает длину 1 (скалярное произведение с направлением света перестанет быть косинусом).',
      'Для всех трёх осей написать `e.xyy`: нормаль всегда будет смотреть вдоль x — «шар освещён как плоский диск».',
      'Поставить eps слишком маленьким (1e-7): разность двух почти равных 32-битных чисел — в основном шум округления.',
    ],
  },
});

// 3. Нормаль четырьмя пробами (M)
export const tetraNormal = exercise({
  id: 'shader16-normal-tetra',
  title: 'Нормаль четырьмя пробами (тетраэдр)',
  level: 'M',
  env: 'glsl',
  starter: `${HEAD}

${SD_SPHERE}

${SD_PLANE}

${MAP_SIMPLE}

// TODO: перепиши calcNormal на четыре пробы map вместо шести. Подсказка — направления из вершин тетраэдра:
//   (+1, -1, -1), (-1, -1, +1), (-1, +1, -1), (+1, +1, +1).
// Результат = normalize(Σ направление_i · map(p + направление_i · h)).
${NORMAL_CENTRAL}
${NORMAL_MAIN}`,
  solution: `${HEAD}

${SD_SPHERE}

${SD_PLANE}

${MAP_SIMPLE}

${NORMAL_TETRA}
${NORMAL_MAIN}`,
  tests: `${NORMAL_TESTS_COMMON}
it('в calcNormal не больше четырёх вызовов map', () => {
  const src = SHADER.replace(/\\/\\/.*$/gm, '').replace(/\\/\\*[\\s\\S]*?\\*\\//g, '');
  const m = src.match(/vec3\\s+calcNormal\\s*\\([^)]*\\)\\s*\\{([\\s\\S]*?)\\n\\}/);
  expect(m, 'не нашёл функцию calcNormal').not.toBeNull();
  const calls = (m[1].match(/\\bmap\\s*\\(/g) || []).length;
  expect(calls, 'вызовов map в calcNormal: ' + calls).toBeLessThanOrEqual(4);
  expect(calls).toBeGreaterThan(0);
});
`,
  hints: [
    'Удобно хранить направления как `vec2 k = vec2(1.0, -1.0)`: `k.xyy` = (1, −1, −1), `k.yyx` = (−1, −1, 1), `k.yxy` = (−1, 1, −1), `k.xxx` = (1, 1, 1).',
    'Каждое слагаемое — «направление × расстояние в точке p + направление·h». Сумма четырёх слагаемых — вектор, который остаётся нормализовать.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему четыре, а не шесть', text: 'Расстояние рядом с точкой p приближённо равно `f(p) + h·(v · g)`, где g — градиент (нужная нам нормаль), v — направление проб. Если взять четыре направления v₁…v₄ так, что `Σ vᵢ = 0` и `Σ vᵢ vᵢᵀ = 4·I` (единичная матрица, умноженная на 4), то в сумме `Σ vᵢ · f(p + h vᵢ)` слагаемое `f(p)` сокращается (оно умножается на `Σ vᵢ = 0`), а остаётся `4h · g`. Четыре вершины тетраэдра (+1,−1,−1), (−1,−1,+1), (−1,+1,−1), (+1,+1,+1) обладают обоими свойствами.' },
      { title: 'Проверка свойств', text: 'Сумма по x: 1 − 1 − 1 + 1 = 0; по y: −1 − 1 + 1 + 1 = 0; по z: −1 + 1 − 1 + 1 = 0. Сумма x·x = 4, x·y = 1·(−1) + (−1)(−1) + (−1)(1) + 1·1 = 0, и так для остальных пар.' },
      { title: 'В коде', text: 'Четыре вызова вместо шести — это на треть дешевле, а в тяжёлых сценах `map` стоит дорого.', code: `const vec2 k = vec2(1.0, -1.0);\nreturn normalize(\n  k.xyy * map(p + k.xyy * h) +\n  k.yyx * map(p + k.yyx * h) +\n  k.yxy * map(p + k.yxy * h) +\n  k.xxx * map(p + k.xxx * h)\n);` },
    ],
    mistakes: [
      'Перепутать направления и взять, например, (1,1,1), (1,1,−1), (1,−1,1), (−1,1,1): `Σ v` уже не ноль — `f(p)` не сокращается, нормаль «уезжает» в сторону.',
      'Забыть умножить направление на значение `map` (оставить только `k.xyy * h`): получится постоянный вектор.',
      'Взять `h` порядка 0.1: на шаре радиусом 1 нормаль отклоняется на ≈ 0.05; при `h = 0.001` — на 0.0005.',
    ],
  },
});

// 4. Жёсткая тень (🐞)
const SHADOW_MAIN = `
void main() {
  ${UV}
  vec3 p = vec3(uv.x * 4.0, -1.0, uv.y * 4.0); // точка пола; смотрим сверху: вправо — x, вверх по экрану — z
  vec3 sun = normalize(vec3(0.6, 0.8, -0.5));   // направление НА солнце
  fragColor = vec4(vec3(SHADOW_CALL), 1.0);
}
`;

const HARD_SHADOW_BUG = String.raw`// 1.0 — свет доходит, 0.0 — путь к свету перекрыт; луч идёт от точки ro в сторону света rd
float hardShadow(vec3 ro, vec3 rd) {
  float t = 0.0;
  for (int i = 0; i < 64; i++) {
    float d = map(ro + rd * t);
    if (d < 0.001) return 0.0; // во что-то уткнулись — тень
    t += d;
    if (t > 20.0) break;       // далеко ушли — свет свободен
  }
  return 1.0;
}`;

export const shadowAcne = exercise({
  id: 'shader16-shadow-acne',
  title: '🐞 Пол весь в тени: теневой луч видит сам себя',
  level: 'M',
  kind: 'bug',
  env: 'glsl',
  starter: `${HEAD}

${SD_SPHERE}

${SD_PLANE}

${MAP_SIMPLE}

${HARD_SHADOW_BUG}
${SHADOW_MAIN.replace('SHADOW_CALL', 'hardShadow(p, sun)')}`,
  solution: `${HEAD}

${SD_SPHERE}

${SD_PLANE}

${MAP_SIMPLE}

${HARD_SHADOW}
${SHADOW_MAIN.replace('SHADOW_CALL', 'hardShadow(p, sun)')}`,
  tests: `
${JS_COMMON}
const W = 32;
const H = 32;
const S = 4;
// тень от шара на пол: луч из точки p к солнцу пересекает шар единичного радиуса (формула «луч и шар», урок 15)
function model(p) {
  const b = p[0] * SUN[0] + p[1] * SUN[1] + p[2] * SUN[2];
  const c = p[0] * p[0] + p[1] * p[1] + p[2] * p[2] - 1;
  const disc = b * b - c;
  return { lit: !(b < 0 && disc > 0), disc, c };
}
it('далеко от шара пол освещён (значение 1)', async () => {
  const img = await render({ size: [W, H] });
  for (const [x, y] of [[0, 0], [31, 0], [31, 31], [0, 31], [20, 3]]) {
    const uv = uvOf(x, y, W, H);
    const p = [uv[0] * S, -1, uv[1] * S];
    if (model(p).lit) expect(img.px(x, y)[0], 'пиксель (' + x + ', ' + y + ')').toBeCloseTo(1, 2);
  }
});
it('тень от шара видна там, где путь к солнцу перекрыт', async () => {
  const img = await render({ size: [W, H] });
  let dark = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (img.px(x, y)[0] < 0.5) dark++;
  expect(dark, 'тёмных пикселей: ' + dark).toBeGreaterThan(8);
  expect(dark, 'тёмных пикселей: ' + dark + ' — тень не может занимать почти всю карту').toBeLessThan(250);
});
it('каждый пиксель карты совпадает с геометрией (кроме границы тени)', async () => {
  const img = await render({ size: [W, H] });
  const bad = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const uv = uvOf(x, y, W, H);
      const p = [uv[0] * S, -1, uv[1] * S];
      const m = model(p);
      if (Math.abs(m.disc) < 0.08 || m.c < 0.15) continue; // край тени и пятно у точки касания — не проверяем
      const want = m.lit ? 1 : 0;
      if (Math.abs(img.px(x, y)[0] - want) > 0.01) bad.push('(' + x + ', ' + y + '): ' + img.px(x, y)[0].toFixed(2) + ' вместо ' + want);
    }
  expect(bad.slice(0, 5)).toEqual([]);
});
`,
  hints: [
    'Точка `p` лежит на самой поверхности пола: `map(p)` там ≈ 0. Что вернёт первый же шаг цикла, пока `t = 0`?',
    'Начни луч чуть в стороне от поверхности: `float t = 0.02;`. Или сдвинь начало луча вдоль нормали — `p + n * 0.02`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'Весь пол — чёрный. Тень от шара не там, где надо, а везде. Значит, функция говорит «путь к солнцу перекрыт» для любой точки, даже если рядом ничего нет.' },
      { title: 'Где ломается', text: 'Теневой луч начинается в точке `p` — на самой поверхности. `map(p)` там 0 (для пола — ровно 0). Условие `d < 0.001` срабатывает на первой же итерации, при `t = 0`: луч «упёрся» в поверхность, с которой стартовал.' },
      { title: 'Как чинить', text: 'Оттолкнуться от поверхности: начать с маленького `t` (0.02). Тогда на высоте 0.02 · 0.8 = 0.016 над полом `map` ≈ 0.016 — больше порога 0.001, цикл идёт дальше. Второй способ — сдвинуть начало вдоль нормали: `p + n * 0.02`. Оба называют «bias» (смещение) или «поправка на самопересечение».', code: `float t = 0.02;` },
      { title: 'Откуда название acne', text: 'Если поправка слишком мала (или её нет), у шара вместо чёрной сплошной тени получается «крапинки» — шумовые пятна там, где точка из-за ошибок float оказалась чуть внутри поверхности. По-английски — shadow acne, «угри».' },
    ],
    mistakes: [
      'Сделать поправку слишком большой (0.5): тонкие предметы и пятно у самой точки касания шара и пола пропадают — тень «отрывается» от предмета (peter panning).',
      'Заменить порог 0.001 на больший: тень начнёт срабатывать, когда луч просто пролетает рядом с предметом.',
      'Поправить только `t` у мягкой тени и забыть у жёсткой (или наоборот): у каждого теневого цикла своё начало.',
    ],
  },
});

// 5. Мягкая тень (M)
const SOFT_MAIN = `
uniform float uK; // @range 1 64 8 — резкость края: больше — резче

void main() {
  ${UV}
  vec3 p = vec3(uv.x * 4.0, -1.0, uv.y * 4.0); // точка пола, вид сверху
  vec3 sun = normalize(vec3(0.6, 0.8, -0.5));
  fragColor = vec4(vec3(softShadow(p, sun, uK)), 1.0);
}
`;

export const softShadowTask = exercise({
  id: 'shader16-soft-shadow',
  title: 'Мягкая тень: полутень из того, как близко прошёл луч',
  level: 'M',
  env: 'glsl',
  starter: `${HEAD}

${SD_SPHERE}

${SD_PLANE}

${MAP_SIMPLE}

// 1.0 — свет, 0.0 — полная тень, между ними — полутень; k — резкость края (больше — резче)
float softShadow(vec3 ro, vec3 rd, float k) {
  float t = 0.02;
  for (int i = 0; i < 64; i++) {
    float h = map(ro + rd * t);
    if (h < 0.001) return 0.0;
    // TODO: запомнить, насколько близко луч подошёл к предмету: чем меньше h / t, тем темнее
    t += h;
    if (t > 20.0) break;
  }
  return 1.0; // TODO: вернуть не 1.0, а самое тёмное значение, встреченное по пути
}
${SOFT_MAIN}`,
  solution: `${HEAD}

${SD_SPHERE}

${SD_PLANE}

${MAP_SIMPLE}

${SOFT_SHADOW}
${SOFT_MAIN}`,
  tests: `
${JS_COMMON}
const W = 32;
const H = 32;
const S = 4;
async function problems(k) {
  const img = await render({ size: [W, H], uniforms: { uK: k } });
  const bad = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const uv = uvOf(x, y, W, H);
      const want = softJS([uv[0] * S, -1, uv[1] * S], SUN, k);
      const got = img.px(x, y)[0];
      if (Math.abs(got - want) > 0.02) bad.push('(' + x + ', ' + y + '): ' + got.toFixed(3) + ' вместо ' + want.toFixed(3));
    }
  return { bad: bad.slice(0, 5), img };
}
const halftones = (img) => { let n = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = img.px(x, y)[0]; if (v > 0.05 && v < 0.95) n++; } return n; };
it('резкость k = 8: каждый пиксель совпадает с моделью', async () => {
  expect((await problems(8)).bad).toEqual([]);
});
it('резкость k = 24: каждый пиксель совпадает с моделью', async () => {
  expect((await problems(24)).bad).toEqual([]);
});
it('у тени есть полутон, и чем больше k, тем он уже', async () => {
  const soft = halftones((await problems(4)).img);
  const sharp = halftones((await problems(32)).img);
  expect(soft, 'полутоновых пикселей при k = 4: ' + soft).toBeGreaterThan(12);
  expect(sharp, 'при k = 32: ' + sharp + ' — должно быть меньше, чем при k = 4 (' + soft + ')').toBeLessThan(soft);
});
`,
  hints: [
    'Заведи `float res = 1.0;` до цикла. В цикле после проверки попадания: `res = min(res, k * h / t);`.',
    'В конце верни `res` вместо `1.0`. `h / t` — приблизительно синус угла, под которым луч прошёл мимо предмета: чем ближе проход, тем меньше число и темнее тень.',
    'Если тень «чёрно-белая»: проверь, что `res` обновляется на КАЖДОМ шаге, а не только при попадании.',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Жёсткая тень отвечает «да/нет». Но настоящий источник света — не точка, а диск: часть диска предмет перекрывает, часть — нет. Раз мы шагаем по теневому лучу и в каждой точке знаем расстояние до ближайшего предмета, можно оценить, насколько луч «чуть не задел» предмет — и дать полутень.' },
      { title: 'Что значит h / t', text: 'На шаге t луч прошёл от предмета на расстоянии h. С точки старта это выглядит как угол с синусом ≈ h / t: близко от предмета и рядом со стартом — угол большой (луч далёк), далеко от старта и совсем рядом с предметом — малый (луч едва не задел). Пример на числах: t = 2, h = 0.15 → при k = 8 значение 8 · 0.15 / 2 = 0.6.' },
      { title: 'Минимум за весь путь', text: 'Нас интересует самый опасный момент: `res = min(res, k * h / t)`. Если луч где-то прошёл очень близко — тень темнее. В конце `res` оставляется как есть: все значения ≥ k·0.001/20 > 0, а меньшие 1 — это и есть полутень (`min` с начальным 1.0 не даст значению выйти за 1).' },
      { title: 'Что делает k', text: 'Множитель k растягивает или сжимает полутень: при k = 2 значение 1 достигается только далеко от предмета (широкая полутень), при k = 32 почти сразу (резкий край). При k → ∞ получается обычная жёсткая тень.', code: `float res = 1.0;\n...\nres = min(res, k * h / t);\n...\nreturn res;` },
    ],
    mistakes: [
      'Делить на `t` до первого шага без начального смещения (`t = 0`): деление на ноль, NaN.',
      'Брать `h / t` без `k`: полутень слишком широкая и серая везде, где луч пролетал в пределах нескольких единиц от любого предмета.',
      'Возвращать `res` только после попадания (`if (h < 0.001) return res`): при полном перекрытии тень будет серой, а не чёрной.',
    ],
  },
});

// 6. AO (M)
const AO_MAIN = `
uniform int uSurface; // @range 0 1 0 — 0: пол сверху, 1: передняя половина шара

void main() {
  ${UV}
  vec3 p;
  vec3 n;
  if (uSurface == 0) {
    p = vec3(uv.x * 2.5, -1.0, uv.y * 2.5); // точка пола
    n = vec3(0.0, 1.0, 0.0);
  } else {
    float r2 = dot(uv, uv);
    if (r2 > 0.96) { fragColor = vec4(-1.0, 0.0, 0.0, 1.0); return; } // вне шара — пропуск
    p = vec3(uv, -sqrt(1.0 - r2));          // точка на шаре, повёрнутая к камере
    n = p;                                  // у шара нормаль — сама точка (радиус 1)
  }
  fragColor = vec4(vec3(calcAO(p, n)), 1.0);
}
`;

export const aoTask = exercise({
  id: 'shader16-ao-task',
  title: 'Ambient occlusion: пять проб вдоль нормали',
  level: 'M',
  env: 'glsl',
  starter: `${HEAD}

${SD_SPHERE}

${SD_PLANE}

${MAP_SIMPLE}

// 1.0 — вокруг точки открыто; меньше — точка в углу, щели или под предметом
float calcAO(vec3 p, vec3 n) {
  // TODO: пять проб вдоль нормали на высотах h = 0.06, 0.12, ..., 0.30.
  //   В пробе: d = map(p + n * h). Если вокруг пусто, d == h; если что-то мешает, d < h.
  //   Накапливай occ += (h - d) * w, начни с w = 1.0 и после каждой пробы умножай w на 0.6.
  //   Результат: clamp(1.0 - 1.5 * occ, 0.0, 1.0)
  return 1.0;
}
${AO_MAIN}`,
  solution: `${HEAD}

${SD_SPHERE}

${SD_PLANE}

${MAP_SIMPLE}

${AO}
${AO_MAIN}`,
  tests: `
${JS_COMMON}
const W = 32;
const H = 32;
const surfaceProblems = async (surface) => {
  const img = await render({ size: [W, H], uniforms: { uSurface: surface } });
  const bad = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const uv = uvOf(x, y, W, H);
      let want;
      if (surface === 0) want = aoJS([uv[0] * 2.5, -1, uv[1] * 2.5], [0, 1, 0]);
      else {
        const r2 = uv[0] * uv[0] + uv[1] * uv[1];
        if (r2 > 0.96) continue;
        const p = [uv[0], uv[1], -Math.sqrt(1 - r2)];
        want = aoJS(p, p);
      }
      const got = img.px(x, y)[0];
      if (Math.abs(got - want) > 0.01) bad.push('(' + x + ', ' + y + '): ' + got.toFixed(3) + ' вместо ' + want.toFixed(3));
    }
  return { bad: bad.slice(0, 5), img };
};
it('на полу: каждая точка совпадает с моделью', async () => {
  expect((await surfaceProblems(0)).bad).toEqual([]);
});
it('на шаре: каждая точка совпадает с моделью', async () => {
  expect((await surfaceProblems(1)).bad).toEqual([]);
});
it('далеко от шара пол открыт (AO = 1), у точки касания тёмный', async () => {
  const img = await render({ size: [W, H], uniforms: { uSurface: 0 } });
  expect(img.px(0, 0)[0], 'угол карты — открытое место').toBeCloseTo(1, 2);
  expect(img.px(31, 31)[0], 'другой угол').toBeCloseTo(1, 2);
  const mid = img.px(16, 16)[0]; // рядом с точкой касания шара и пола
  expect(mid, 'рядом с касанием шара и пола: ' + mid.toFixed(2)).toBeLessThan(0.4);
});
it('верх шара открыт (AO = 1), низ у пола темнеет', async () => {
  const img = await render({ size: [W, H], uniforms: { uSurface: 1 } });
  expect(img.px(16, 28)[0], 'верхняя часть шара').toBeCloseTo(1, 2);
  expect(img.px(16, 2)[0], 'нижняя часть, у пола').toBeLessThan(0.8);
});
`,
  hints: [
    'Цикл `for (int i = 1; i <= 5; i++)`, внутри `float h = 0.06 * float(i);`. GLSL не приводит `int` к `float` сам — нужен `float(i)`.',
    'Накопление: `occ += (h - d) * w;` — вклад пробы. Затем `w *= 0.6;`.',
    'Если везде получается 0 или 1, проверь знак: `h - d` положительно, когда расстояние в пробе меньше высоты (что-то мешает).',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Точка стоит на поверхности, нормаль n смотрит наружу. Отойдём вдоль n на высоту h и спросим: «далеко ли тут до сцены?». На ровном месте ответ ровно h (ближайшее — наша же поверхность, внизу). Если рядом есть стена, ответ меньше h. Разность h − d — «насколько тесно».' },
      { title: 'Числа', text: 'Пол в точке (0.5, −1, 0), нормаль (0, 1, 0). Пробы: h = 0.06 → d = 0.06 (разность 0); h = 0.12 → d = 0.0121 (0.1079, вес 0.6 → 0.0647); h = 0.18 → d = −0.0396 (0.2196, вес 0.36 → 0.0791); h = 0.24 → d = −0.0903 (0.3303, вес 0.216 → 0.0713); h = 0.30 → d = −0.1398 (0.4398, вес 0.1296 → 0.0570). Сумма occ = 0.2721. AO = 1 − 1.5 · 0.2721 = 0.592.' },
      { title: 'Зачем веса', text: 'Чем выше проба, тем «дальше» предмет и тем меньше его вклад в затенение — поэтому веса 1, 0.6, 0.36, … Без весов далёкая стена сильно темнила бы близкую точку.' },
      { title: 'clamp', text: 'Если проба оказалась внутри соседнего предмета (d отрицательно), разность может быть большой, и `1.0 - 1.5 * occ` уйдёт ниже нуля. `clamp(…, 0.0, 1.0)` возвращает значение в диапазон.' },
    ],
    mistakes: [
      'Считать `d - h` вместо `h - d`: пол станет «светлее 1» там, где тесно, и clamp всё обрежет.',
      'Не завести `float(i)` и написать `0.06 * i`: ошибка компиляции — GLSL не умножает float на int.',
      'Взять слишком большую высоту проб (1.0 и больше): AO превращается в «тень от всего подряд» и затемняет открытые места.',
    ],
  },
});

// 7. 🔧 Итоговый кадр (S)
const FRAME_HEAD = `${HEAD}

${SD_SPHERE}

${SD_PLANE}

${MAP_SIMPLE}

${MARCH}

${CAMERA}

${SKY}

${NORMAL_TETRA}

${SOFT_SHADOW}

${AO}

${FOG}
`;

const FRAME_MAIN = `
void main() {
  ${UV}
  vec3 ro = vec3(0.0, 0.7, -4.6);
  vec3 rd = setCamera(ro, vec3(0.0, -0.3, 0.0)) * normalize(vec3(uv, 1.8));
  fragColor = vec4(render(ro, rd), 1.0);
}
`;

const FRAME_SOLUTION = `// цвет луча: небо, если промах; иначе свет с тенью и AO, туман, гамма
vec3 render(vec3 ro, vec3 rd) {
  float t = march(ro, rd);
  vec3 sky = background(rd);
  vec3 col = sky;
  if (t > 0.0) {
    vec3 p = ro + rd * t;
    vec3 n = calcNormal(p);
    vec3 albedo = p.y < -0.99 ? checker(p) : vec3(0.9, 0.5, 0.3);
    vec3 sun = normalize(vec3(0.6, 0.8, -0.5));

    float diffuse = max(dot(n, sun), 0.0) * softShadow(p, sun, 8.0);
    float ambient = (0.5 + 0.5 * n.y) * calcAO(p, n);
    col = albedo * (0.9 * diffuse + 0.3 * ambient);
    col = applyFog(col, sky, t, 0.06);
  }
  return pow(col, vec3(1.0 / 2.2));
}
`;

const FRAME_STARTER = `// цвет луча: небо, если промах; иначе свет с тенью и AO, туман, гамма
vec3 render(vec3 ro, vec3 rd) {
  float t = march(ro, rd);
  vec3 sky = background(rd);
  vec3 col = sky;
  if (t > 0.0) {
    vec3 p = ro + rd * t;
    vec3 n = calcNormal(p);
    vec3 albedo = p.y < -0.99 ? checker(p) : vec3(0.9, 0.5, 0.3);
    vec3 sun = normalize(vec3(0.6, 0.8, -0.5)); // направление НА солнце

    // TODO 1: diffuse = max(dot(n, sun), 0.0) · мягкая тень (softShadow(p, sun, 8.0))
    // TODO 2: ambient = (0.5 + 0.5 * n.y) · calcAO(p, n)   (свет неба: больше от верхних граней)
    // TODO 3: col = albedo * (0.9 * diffuse + 0.3 * ambient)
    // TODO 4: туман — applyFog(col, sky, t, 0.06)
    col = albedo;
  }
  // TODO 5: гамма — весь расчёт выше в «линейном» свете; для экрана: pow(col, vec3(1.0 / 2.2))
  return col;
}
`;

export const renderFrame = exercise({
  id: 'shader16-frame',
  title: '🔧 Собери кадр: свет, тень, AO, туман, гамма',
  level: 'S',
  env: 'glsl',
  starter: `${FRAME_HEAD}
${FRAME_STARTER}${FRAME_MAIN}`,
  solution: `${FRAME_HEAD}
${FRAME_SOLUTION}${FRAME_MAIN}`,
  tests: `
const REF = ${JSON.stringify(`${FRAME_HEAD}\n${FRAME_SOLUTION}${FRAME_MAIN}`)};
const variant = (from, to) => { if (!REF.includes(from)) throw new Error('внутренняя ошибка теста: нет «' + from + '»'); return REF.replace(from, to); };
const OPTS = { size: [48, 24] };
let mine, ref;
const prepare = async () => { if (!mine) { mine = await render(OPTS); ref = await renderSource(REF, OPTS); } };
// «этап пропущен»: если картинка ближе к эталону без этапа, чем к полному — этапа в шейдере нет
async function stage(what, from, to) {
  await prepare();
  const without = await renderSource(variant(from, to), OPTS);
  const dFull = diff(mine, ref);
  const dWithout = diff(mine, without);
  expect(dFull, what + ': картинка ближе к варианту БЕЗ этого этапа (' + dWithout.toFixed(4) + '), чем к эталону (' + dFull.toFixed(4) + ')').toBeLessThan(dWithout);
}
it('небо над горизонтом и пол, шар на месте (структура кадра)', async () => {
  await prepare();
  expect(diff(mine, ref), 'расхождение с эталоном: ' + diff(mine, ref).toFixed(4)).toBeLessThan(0.1);
});
it('мягкая тень от шара учтена', async () => stage('тень', 'softShadow(p, sun, 8.0)', '1.0'));
it('AO учтён', async () => stage('AO', 'calcAO(p, n)', '1.0'));
it('туман учтён', async () => stage('туман', 'applyFog(col, sky, t, 0.06)', 'col'));
it('гамма учтена', async () => stage('гамма', 'pow(col, vec3(1.0 / 2.2))', 'col'));
it('ни один пиксель не отличается от эталона сильнее чем на 0.05', async () => {
  await prepare();
  let worst = 0, at = '';
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 48; x++) {
      const a = mine.px(x, y), b = ref.px(x, y);
      const d = Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
      if (d > worst) { worst = d; at = '(' + x + ', ' + y + '): ' + a.slice(0, 3).map((v) => v.toFixed(2)) + ' вместо ' + b.slice(0, 3).map((v) => v.toFixed(2)); }
    }
  expect(worst, 'самое большое расхождение в пикселе ' + at).toBeLessThan(0.05);
});
it('картинка совпадает с эталоном при двух размерах', async () => {
  await prepare();
  expect(diff(mine, ref), 'размер 48×24: ' + diff(mine, ref).toFixed(4)).toBeLessThan(0.01);
  const o2 = { size: [30, 30] };
  const m2 = await render(o2);
  const r2 = await renderSource(REF, o2);
  expect(diff(m2, r2), 'размер 30×30: ' + diff(m2, r2).toFixed(4)).toBeLessThan(0.01);
});
`,
  hints: [
    'Тень — множитель к диффузному свету: `max(dot(n, sun), 0.0) * softShadow(p, sun, 8.0)`. AO — множитель к ambient: `(0.5 + 0.5 * n.y) * calcAO(p, n)`.',
    'Итог освещения: `col = albedo * (0.9 * diffuse + 0.3 * ambient);`. Туман: `col = applyFog(col, sky, t, 0.06);` — внутри `if`, до гаммы.',
    'Гамма — в самом конце и для всего: `return pow(col, vec3(1.0 / 2.2));`. Небо тоже проходит через неё (оно у нас считается в линейных числах, как и всё остальное).',
  ],
  walkthrough: {
    steps: [
      { title: 'Порядок этапов', text: 'Сначала геометрия (march → p → n), потом свет с его множителями (тень и AO уменьшают вклад), потом атмосфера (туман смешивает с цветом неба), в самом конце — перевод в «экранные» числа (гамма). Нарушить порядок нельзя: гамма внутри тумана или тень после гаммы дадут неправильные смеси.' },
      { title: 'Свет', text: 'Прямой свет солнца: `max(dot(n, sun), 0.0)` — закон Ламберта (урок 13). Умножаем на тень (0 — закрыто, 1 — свободно). Свет неба: `0.5 + 0.5 * n.y` (сверху светлее). Умножаем на AO — в щелях неба «меньше». Складываем с весами 0.9 и 0.3 и красим цветом поверхности.', code: `float diffuse = max(dot(n, sun), 0.0) * softShadow(p, sun, 8.0);\nfloat ambient = (0.5 + 0.5 * n.y) * calcAO(p, n);\ncol = albedo * (0.9 * diffuse + 0.3 * ambient);` },
      { title: 'Туман и гамма', text: 'Туман берёт цвет неба `sky`, чтобы пол вдали переходил в небо без шва. Гамма — одна строка в конце, для всех пикселей, включая небо: так цвета сцены согласованы с тем, как их показывает экран.', code: `col = applyFog(col, sky, t, 0.06);\n...\nreturn pow(col, vec3(1.0 / 2.2));` },
    ],
    mistakes: [
      'Применить гамму только к поверхностям и не к небу: небо окажется темнее и «чужим».',
      'Поставить туман после гаммы: смесь выполняется в экранных числах, и дальний пол светлеет слишком быстро.',
      'Умножить на тень весь результат (`col * shadow`), а не только прямой свет: тень получится чёрной, хотя небо там продолжает светить.',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const epsQuiz = quiz({
  id: 'shader16-eps-quiz',
  level: 'M',
  question: 'Почему шаг eps для нормали выбирают порядка 0.001, а не 0.1 и не 0.0000001?',
  options: [
    {
      text: 'Слишком большой eps «замазывает» мелкие детали и скругляет острые рёбра; слишком маленький — разность двух почти равных чисел даёт шум округления float',
      correct: true,
      explain: 'При eps = 0.1 пробы на коробке по обе стороны ребра попадают на разные грани — нормаль в углу «усредняется». При eps = 10⁻⁷ расстояния в float32 различаются только на последних значащих цифрах: разность — в основном погрешность (в расчёте на шаре нормаль (0.6, 0.8, 0) превратилась в (0.45, 0.89, 0)).',
    },
    { text: 'Потому что GPU не умеет работать с числами меньше 0.001', explain: 'Умеет: float32 хранит значения вплоть до ~10⁻³⁸. Проблема не в самих числах, а в потере точности при вычитании.' },
    { text: 'Чем меньше eps, тем точнее нормаль, всегда', explain: 'В математике — да. В float32 — нет: ниже ~10⁻⁵ начинает расти шум, потому что у каждого вызова `map` есть своя погрешность ≈ 10⁻⁷.' },
    { text: 'Это значение должно быть равно EPS в `march`', explain: 'Это разные величины с разной целью: EPS в `march` — «насколько близко считать попаданием», eps нормали — размах разности. Совпадают случайно.' },
  ],
});

export const shadowKQuiz = quiz({
  id: 'shader16-shadow-k-quiz',
  level: 'M',
  question: 'В мягкой тени `res = min(res, k * h / t)`. Что произойдёт, если увеличить k с 8 до 32?',
  options: [
    {
      text: 'Полутень сузится: край тени станет резче; в пределе k → ∞ получится жёсткая тень',
      correct: true,
      explain: 'Значение `res` — это `k · h / t`, обрезанное сверху единицей. При большем k оно доходит до 1 уже при меньшем h — то есть точки, чуть дальше от предмета, считаются полностью освещёнными. Полоса, где результат меньше 1, становится уже.',
    },
    { text: 'Тень станет темнее', explain: 'Ядро тени (где луч уткнулся в предмет) всегда 0, независимо от k. Меняется только ширина полутени.' },
    { text: 'Полутень расширится', explain: 'Наоборот: при k = 2 полутень шире. Чем больше k, тем скорее `k * h / t` достигает единицы.' },
    { text: 'Ничего: k сокращается', explain: 'k стоит в числителе и не сокращается: `res` ровно пропорционален k, пока меньше 1.' },
  ],
});

export const aoQuiz = quiz({
  id: 'shader16-ao-quiz',
  level: 'M',
  question: 'Почему на выпуклой поверхности — на лицевой стороне шара — AO везде 1, а в щели между шаром и полом тёмный?',
  options: [
    {
      text: 'У выпуклой поверхности пробы вдоль нормали уходят от шара, расстояние до сцены не меньше высоты пробы — недостачи нет; в щели рядом стоит вторая поверхность, пробы к ней ближе, и d < h',
      correct: true,
      explain: 'Формула считает `h - d`, где h — высота пробы над поверхностью, d — расстояние до сцены в точке пробы. На шаре расстояние до его собственной поверхности как раз ≥ h (шар «отдаляется»), а соседей нет. Рядом с полом ближайшей становится вторая поверхность, d < h, разность положительна — точка темнеет.',
    },
    { text: 'Потому что у шара нормаль всегда смотрит в камеру', explain: 'Нормаль смотрит наружу, не в камеру; камера в расчёте AO вообще не участвует.' },
    { text: 'Потому что AO считает только тени от солнца', explain: 'AO не знает о солнце. Это оценка того, сколько света неба доходит до точки, исходя из геометрии вокруг.' },
    { text: 'Потому что шар слишком гладкий', explain: 'Гладкость тут ни при чём — тот же эффект на шероховатых поверхностях. Важно только то, есть ли рядом другая поверхность.' },
  ],
});
