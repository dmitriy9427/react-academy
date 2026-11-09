import { exercise, playground, quiz } from '../../src/data/types';

// Урок 42/15 — Raymarching: идея и 3D SDF. Вся сцена — во фрагментном шейдере: из каждого пикселя идёт луч,
// и шагает по нему на расстояние до ближайшей поверхности (sphere tracing).
// Тесты: у задач со сценой есть флажок uDebug — шейдер выводит не картинку, а числа (расстояние, t, направление),
// и тесты сверяют их с эталоном на JS в каждом пикселе.

const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях
uniform float uTime;      // секунды
uniform vec2 uMouse;      // курсор в пикселях, (0,0) — пока мышь не трогали
out vec4 fragColor;`;

const DEBUG = `uniform bool uDebug;      // @toggle false — показать числа, которые читают тесты, вместо картинки`;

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

const SD_BOX = String.raw`// коробка с полуразмерами b (половина ширины, высоты, глубины)
float sdBox(vec3 p, vec3 b) {
  vec3 q = abs(p) - b;                 // насколько точка вылезает за грани по каждой оси
  return length(max(q, 0.0))           // снаружи: расстояние до ближайшей точки коробки
       + min(max(q.x, max(q.y, q.z)), 0.0); // внутри: до ближайшей грани, со знаком минус
}`;

const SD_TORUS = String.raw`// тор (бублик): кольцо радиусом t.x вокруг оси y, толщина трубки t.y
float sdTorus(vec3 p, vec2 t) {
  vec2 q = vec2(length(p.xz) - t.x, p.y); // точка в «срезе» трубки: от окружности кольца и по высоте
  return length(q) - t.y;
}`;

const SMIN = String.raw`// гладкий минимум: как min, но в полосе |a - b| < k две фигуры плавно сливаются
float smin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / k;
  return min(a, b) - h * h * k * 0.25;
}`;

const CAMERA = String.raw`// поворот камеры: стоим в ro, смотрим на точку ta (вывод — в разделе «Камера look-at»)
mat3 setCamera(vec3 ro, vec3 ta) {
  vec3 fw = normalize(ta - ro);                           // вперёд — на цель
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fw)); // вправо — перпендикулярно «вверх мира» и «вперёд»
  vec3 up = cross(fw, right);                             // настоящий «вверх» камеры
  return mat3(right, up, fw);                             // столбцы: куда идут x, y и z луча
}`;

const MARCH = String.raw`const int MAX_STEPS = 100;  // больше шагов — дольше, но меньше «недолётов» на лучах вскользь
const float MAX_DIST = 30.0; // дальше — считаем, что луч ушёл в небо
const float EPS = 0.001;     // ближе — считаем, что попали в поверхность

// идёт по лучу ro + rd·t шагами «на расстояние до сцены»; возвращает t попадания или -1.0, если мимо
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

const LIGHT = String.raw`// нормаль — направление, в котором расстояние растёт быстрее всего (подробно — урок 16)
vec3 calcNormal(vec3 p) {
  vec2 e = vec2(0.001, 0.0);
  return normalize(vec3(
    map(p + e.xyy) - map(p - e.xyy),
    map(p + e.yxy) - map(p - e.yxy),
    map(p + e.yyx) - map(p - e.yyx)
  ));
}

// простой свет (уроки 13 и 16): солнце сверху справа плюс немного неба
vec3 shade(vec3 p, vec3 albedo) {
  vec3 n = calcNormal(p);
  vec3 sun = normalize(vec3(0.6, 0.8, -0.5));
  float diffuse = max(dot(n, sun), 0.0);
  float sky = 0.5 + 0.5 * n.y;
  return albedo * (0.9 * diffuse + 0.3 * sky);
}

// фон — небо: светлее у горизонта
vec3 background(vec3 rd) {
  return mix(vec3(0.78, 0.84, 0.92), vec3(0.32, 0.5, 0.78), clamp(rd.y * 1.5 + 0.2, 0.0, 1.0));
}

// пол в клетку, остальное — цвет объекта
vec3 checker(vec3 p) {
  float c = mod(floor(p.x) + floor(p.z), 2.0);
  return mix(vec3(0.55), vec3(0.8), c);
}`;

// цвет пикселя по итогу march: свет на поверхности, туман вдали, небо — если мимо
const RENDER = String.raw`vec3 render(vec3 ro, vec3 rd, vec3 albedo) {
  float t = march(ro, rd);
  if (t < 0.0) return background(rd);
  vec3 p = ro + rd * t;
  vec3 col = shade(p, p.y < -0.99 ? checker(p) : albedo);
  return mix(col, background(rd), 1.0 - exp(-0.004 * t * t)); // туман: дальше — ближе к цвету неба
}`;

// орбита камеры: мышь по x крутит, по y поднимает; пока мышь не трогали — медленно вращается сама
const ORBIT = String.raw`  float a = uMouse.x > 0.0 ? uMouse.x / uResolution.x * 6.2832 : 0.4 + 0.25 * uTime;
  float h = uMouse.y > 0.0 ? mix(-0.5, 4.0, uMouse.y / uResolution.y) : 1.6;
  vec3 ro = vec3(4.5 * sin(a), h, -4.5 * cos(a)); // камера на окружности радиусом 4.5
  vec3 ta = vec3(0.0, 0.0, 0.0);                  // смотрит в центр сцены`;

// ───────────────────────── песочницы ─────────────────────────

export const firstMarchDemo = playground({
  id: 'shader15-first-march',
  title: 'Первый raymarching: шар и пол, четыре способа посмотреть на один и тот же луч',
  env: 'glsl',
  code: `
${HEAD}

uniform int uView;       // @range 0 3 3 — 0: попал/мимо, 1: глубина t, 2: число шагов, 3: со светом
uniform float uFocal;    // @range 0.5 4 1.5 — фокусное расстояние: больше — уже угол обзора
uniform int uMaxSteps;   // @range 1 200 100 — сколько шагов разрешено лучу
uniform float uEps;      // @range 0.0001 0.2 0.001 — насколько близко считать «попал»

${SD_SPHERE}

${SD_PLANE}

// вся сцена — одна функция: расстояние от точки p до ближайшей поверхности
float map(vec3 p) {
  float ball = sdSphere(p - vec3(0.0, 0.0, 0.0), 1.0); // шар радиусом 1 в начале координат
  float ground = sdPlane(p, -1.0);                    // пол под ним
  return min(ball, ground);                           // ближайшая из двух
}

${LIGHT}

void main() {
  ${UV}
  vec3 ro = vec3(0.0, 0.3, -3.5);        // камера: отступила назад по z и чуть поднялась
  vec3 rd = normalize(vec3(uv, uFocal)); // луч через этот пиксель

  float t = 0.0;
  int steps = 0;
  bool hit = false;
  for (int i = 0; i < 200; i++) {
    if (i >= uMaxSteps) break;
    float d = map(ro + rd * t); // 1. сколько до ближайшей поверхности
    if (d < uEps) { hit = true; break; } // 2. почти вплотную — попали
    t += d;                     // 3. шагаем ровно на d: ближе d ничего нет
    steps++;
    if (t > 30.0) break;        // 4. ушли слишком далеко — мимо
  }

  vec3 col;
  if (uView == 0) col = vec3(hit ? 1.0 : 0.0);
  else if (uView == 1) col = vec3(hit ? 1.0 - t / 10.0 : 0.0);  // ближе — светлее
  else if (uView == 2) col = mix(vec3(0.05, 0.1, 0.3), vec3(1.0, 0.85, 0.2), float(steps) / 50.0);
  else {
    vec3 p = ro + rd * t;
    col = hit ? shade(p, p.y < -0.99 ? checker(p) : vec3(0.9, 0.5, 0.3)) : background(rd);
  }
  fragColor = vec4(col, 1.0);
}
`,
});

export const primitivesDemo = playground({
  id: 'shader15-primitives',
  title: 'Примитивы: шар, коробка со скруглением, тор, пол — двигай мышью камеру',
  env: 'glsl',
  code: `
${HEAD}

uniform float uRound;  // @range 0 0.5 0.1 — скругление коробки
uniform float uTube;   // @range 0.05 0.6 0.25 — толщина трубки тора
uniform bool uSpin;    // @toggle true — вращать коробку

${SD_SPHERE}

${SD_PLANE}

${SD_BOX}

${SD_TORUS}

// поворот на плоскости на угол a (против часовой)
mat2 rot(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c, s, -s, c);
}

float map(vec3 p) {
  float ball = sdSphere(p - vec3(-1.8, 0.0, 0.0), 0.9);

  // коробка: двигаем и поворачиваем ТОЧКУ в обратную сторону, а не саму коробку
  vec3 q = p - vec3(0.0, -0.1, 1.2);
  if (uSpin) q.xz = rot(-uTime * 0.7) * q.xz;
  float box = sdBox(q, vec3(0.7 - uRound)) - uRound; // минус радиус — скруглённые углы

  float ring = sdTorus(p - vec3(1.8, -0.3, 0.0), vec2(0.8, uTube));
  float ground = sdPlane(p, -1.0);
  return min(min(ball, box), min(ring, ground));
}

${LIGHT}

${MARCH}

${RENDER}

${CAMERA}

void main() {
  ${UV}
${ORBIT}
  vec3 rd = setCamera(ro, ta) * normalize(vec3(uv, 1.8));
  vec3 col = render(ro, rd, vec3(0.9, 0.55, 0.3));
  fragColor = vec4(col, 1.0);
}
`,
});

export const opsDemo = playground({
  id: 'shader15-ops',
  title: 'Операции над фигурами: объединение, пересечение, вычитание, гладкое слияние',
  env: 'glsl',
  code: `
${HEAD}

uniform int uOp;   // @range 0 3 0 — 0: объединение, 1: пересечение, 2: коробка минус шар, 3: гладкое объединение
uniform float uK;  // @range 0.01 1.5 0.5 — ширина «перемычки» для гладкого объединения

${SD_SPHERE}

${SD_PLANE}

${SD_BOX}

${SMIN}

float map(vec3 p) {
  float box = sdBox(p, vec3(0.8));
  // шар ездит туда-сюда по x, чтобы было видно, как меняется результат
  float ball = sdSphere(p - vec3(0.9 * sin(uTime * 0.8), 0.5, -0.3), 0.75);

  float shape;
  if (uOp == 0) shape = min(box, ball);          // A или B
  else if (uOp == 1) shape = max(box, ball);     // A и B
  else if (uOp == 2) shape = max(box, -ball);    // A без B
  else shape = smin(box, ball, uK);              // A или B, плавно
  return min(shape, sdPlane(p, -0.8));
}

${LIGHT}

${MARCH}

${RENDER}

${CAMERA}

void main() {
  ${UV}
${ORBIT}
  vec3 rd = setCamera(ro, ta) * normalize(vec3(uv, 1.8));
  fragColor = vec4(render(ro, rd, vec3(0.35, 0.65, 0.95)), 1.0);
}
`,
});

export const repeatDemo = playground({
  id: 'shader15-repeat',
  title: 'Бесконечное повторение одним mod: лес колонн за ту же цену, что одна колонна',
  env: 'glsl',
  code: `
${HEAD}

uniform float uCell;   // @range 1.5 6 3 — размер ячейки повторения
uniform bool uLimit;   // @toggle false — ограничить повторение квадратом 7×7 ячеек
uniform bool uSteps;   // @toggle false — раскрасить по числу шагов (видно, где лучам тяжело)

${SD_PLANE}

${SD_BOX}

${SD_SPHERE}

float map(vec3 p) {
  vec3 q = p;
  if (uLimit) {
    // номер ячейки, обрезанный до -3..3: за краем повторяется крайняя колонна, а не новая
    vec2 id = clamp(floor(p.xz / uCell + 0.5), -3.0, 3.0);
    q.xz = p.xz - uCell * id;
  } else {
    // сдвинуть на полъячейки, взять остаток, сдвинуть обратно: q.xz от -uCell/2 до uCell/2
    q.xz = mod(p.xz + 0.5 * uCell, uCell) - 0.5 * uCell;
  }
  float column = sdBox(q - vec3(0.0, 0.5, 0.0), vec3(0.3, 1.5, 0.3));
  float ball = sdSphere(q - vec3(0.0, 2.4, 0.0), 0.55);
  return min(min(column, ball), sdPlane(p, -1.0));
}

${LIGHT}

const int MAX_STEPS = 150;
const float MAX_DIST = 60.0;
const float EPS = 0.001;

void main() {
  ${UV}
  // камера летит вперёд между колоннами и смотрит чуть вниз
  vec3 ro = vec3(0.5 * uCell, 1.2, uTime * 1.5);
  vec3 rd = normalize(vec3(uv, 1.6));
  rd.yz = mat2(0.98, -0.2, 0.2, 0.98) * rd.yz;

  float t = 0.0;
  int steps = 0;
  bool hit = false;
  for (int i = 0; i < MAX_STEPS; i++) {
    float d = map(ro + rd * t);
    if (d < EPS * t) { hit = true; break; } // EPS растёт с расстоянием: вдали точность не нужна
    t += d;
    steps++;
    if (t > MAX_DIST) break;
  }

  vec3 col = background(rd);
  if (hit) {
    vec3 p = ro + rd * t;
    col = shade(p, p.y < -0.99 ? checker(p) : vec3(0.85, 0.75, 0.6));
    col = mix(col, background(rd), 1.0 - exp(-0.0012 * t * t));
  }
  if (uSteps) col = mix(vec3(0.05, 0.1, 0.3), vec3(1.0, 0.85, 0.2), float(steps) / 80.0);
  fragColor = vec4(col, 1.0);
}
`,
});

export const sceneDemo = playground({
  id: 'shader15-scene',
  title: 'Всё вместе: игральная кость из CSG, сливающиеся капли и ряд колонн',
  env: 'glsl',
  code: `
${HEAD}

uniform float uBlend;  // @range 0.01 1 0.4 — насколько капли сливаются
uniform float uFocal;  // @range 0.8 3 1.8 — фокусное расстояние

${SD_SPHERE}

${SD_PLANE}

${SD_BOX}

${SD_TORUS}

${SMIN}

float map(vec3 p) {
  // 1. кость: пересечение коробки и шара даёт скруглённый кубик, минус шесть ямок
  vec3 c = p - vec3(-1.6, -0.25, 0.0);
  float dice = max(sdBox(c, vec3(0.75)), sdSphere(c, 1.0));
  dice = max(dice, -sdSphere(c - vec3(0.0, 0.85, 0.0), 0.2));  // ямка сверху
  dice = max(dice, -sdSphere(c - vec3(0.0, 0.0, -0.85), 0.2)); // ямка спереди

  // 2. капли: три шара, которые плавают и сливаются через smin
  vec3 b = p - vec3(1.4, 0.0, 0.0);
  float blobs = sdSphere(b - vec3(0.0, 0.45 * sin(uTime), 0.0), 0.5);
  blobs = smin(blobs, sdSphere(b - vec3(0.55 * cos(uTime * 0.7), -0.3, 0.3), 0.45), uBlend);
  blobs = smin(blobs, sdTorus(b - vec3(0.0, -0.7, 0.0), vec2(0.6, 0.12)), uBlend);

  // 3. ряд колонн вдали: повторение по x, только позади сцены
  vec3 q = p - vec3(0.0, 0.0, 6.0);
  q.x = mod(q.x + 1.5, 3.0) - 1.5;
  float columns = sdBox(q, vec3(0.3, 2.0, 0.3));

  return min(min(dice, blobs), min(columns, sdPlane(p, -1.0)));
}

${LIGHT}

${MARCH}

${CAMERA}

void main() {
  ${UV}
${ORBIT}
  vec3 rd = setCamera(ro, ta) * normalize(vec3(uv, uFocal));
  float t = march(ro, rd);
  vec3 col = background(rd);
  if (t > 0.0) {
    vec3 p = ro + rd * t;
    vec3 albedo = p.y < -0.99 ? checker(p) : p.x < -0.5 ? vec3(0.95, 0.93, 0.88) : vec3(0.95, 0.4, 0.35);
    col = mix(shade(p, albedo), background(rd), 1.0 - exp(-0.003 * t * t));
  }
  fragColor = vec4(col, 1.0);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

// общий код тестов: координаты пикселя и векторы на JS
const JS_COMMON = String.raw`
const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const uvOf = (x, y, w, h) => [(2 * (x + 0.5) - w) / h, (2 * (y + 0.5) - h) / h];
const len3 = (v) => Math.hypot(v[0], v[1], v[2]);
const sdSphereJS = (p, r) => len3(p) - r;
const sdBoxJS = (p, b) => {
  const q = [Math.abs(p[0]) - b[0], Math.abs(p[1]) - b[1], Math.abs(p[2]) - b[2]];
  return len3(q.map((v) => Math.max(v, 0))) + Math.min(Math.max(q[0], q[1], q[2]), 0);
};
// сравнить канал ch каждого пикселя с эталоном want(x, y); вернуть первые несовпадения понятными строками
function mismatches(img, w, h, ch, want, digits = 3) {
  const bad = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const got = img.px(x, y)[ch];
      const exp = want(x, y);
      if (!(Math.abs(got - exp) < 0.5 * 10 ** -digits)) bad.push('(' + x + ', ' + y + '): ' + got.toFixed(4) + ' вместо ' + exp.toFixed(4));
    }
  return bad.slice(0, 5);
}
`;

// 1. Луч из пикселя (J)
const RAY_SOLUTION = `
${HEAD}

uniform float uFocal; // @range 0.5 4 1.5 — расстояние от камеры до экрана

void main() {
  vec2 uv = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  vec3 rd = normalize(vec3(uv, uFocal));
  fragColor = vec4(rd * 0.5 + 0.5, 1.0); // -1..1 → 0..1, чтобы направление было видно цветом
}
`;

export const rayDir = exercise({
  id: 'shader15-ray-dir',
  title: 'Луч через каждый пиксель',
  level: 'J',
  env: 'glsl',
  starter: `
${HEAD}

uniform float uFocal; // @range 0.5 4 1.5 — расстояние от камеры до экрана

void main() {
  // TODO 1: uv — пиксель относительно центра холста: по вертикали от -1 до 1,
  //         по горизонтали — столько же единиц на пиксель (то есть с учётом соотношения сторон)
  vec2 uv = vec2(0.0);

  // TODO 2: rd — направление луча из камеры (0, 0, 0) через точку (uv.x, uv.y, uFocal), длиной 1
  vec3 rd = vec3(0.0, 0.0, 1.0);

  fragColor = vec4(rd * 0.5 + 0.5, 1.0); // -1..1 → 0..1, чтобы направление было видно цветом
}
`,
  solution: RAY_SOLUTION,
  tests: `
${JS_COMMON}
const W = 16;
const H = 8;
const ray = (x, y, f) => { const uv = uvOf(x, y, W, H); return norm([uv[0], uv[1], f]); };
const dirAt = (img, x, y) => img.px(x, y).slice(0, 3).map((c) => c * 2 - 1);
const close = (got, want, msg) => want.forEach((v, i) => expect(got[i], msg + ', компонента ' + 'xyz'[i]).toBeCloseTo(v, 3));

it('луч через пиксель рядом с центром смотрит почти прямо вперёд, на +z', async () => {
  const img = await render({ size: [W, H], uniforms: { uFocal: 1.5 } });
  close(dirAt(img, 8, 4), ray(8, 4, 1.5), 'пиксель (8, 4)');
});
it('углы: x и y луча — по положению пикселя, по горизонтали с учётом соотношения сторон 2:1', async () => {
  const img = await render({ size: [W, H], uniforms: { uFocal: 1.5 } });
  close(dirAt(img, 0, 0), ray(0, 0, 1.5), 'левый нижний пиксель (0, 0)');
  close(dirAt(img, 15, 7), ray(15, 7, 1.5), 'правый верхний пиксель (15, 7)');
  close(dirAt(img, 15, 0), ray(15, 0, 1.5), 'правый нижний пиксель (15, 0)');
});
it('длина направления — 1 в каждом пикселе (normalize)', async () => {
  const img = await render({ size: [W, H], uniforms: { uFocal: 1.5 } });
  for (const [x, y] of [[0, 0], [3, 6], [15, 7], [9, 2]]) expect(len3(dirAt(img, x, y)), 'пиксель (' + x + ', ' + y + ')').toBeCloseTo(1, 3);
});
it('uFocal меняет угол обзора: при 3 лучи ближе к оси z, при 0.75 — расходятся шире', async () => {
  for (const f of [3, 0.75]) {
    const img = await render({ size: [W, H], uniforms: { uFocal: f } });
    close(dirAt(img, 0, 7), ray(0, 7, f), 'uFocal = ' + f + ', пиксель (0, 7)');
  }
});
`,
  hints: [
    'Центр холста — `uResolution / 2`. `2.0 * gl_FragCoord.xy - uResolution` даёт от `-uResolution` до `+uResolution`; делим на `uResolution.y` — по вертикали ровно от −1 до 1.',
    'Направление — это точка на экране минус камера: `vec3(uv, uFocal) - vec3(0.0)`. Длина 1 — `normalize(...)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'uv на числах',
        text: 'Холст 16×8, пиксель (15, 7): центр — gl_FragCoord = (15.5, 7.5). 2·(15.5, 7.5) − (16, 8) = (15, 7); делим на 8 — uv = (1.875, 0.875). По вертикали −1..1 (край — ±1 у границы, у центра последнего пикселя 0.875), по горизонтали −2..2: холст вдвое шире. Делить обе оси на одну высоту — значит, что круг на экране останется кругом.',
      },
      {
        title: 'Направление',
        text: 'Камера в (0,0,0), экран — плоскость z = uFocal. Точка экрана для пикселя — (1.875, 0.875, 1.5). Вектор от камеры к ней — она сама. Длина √(1.875² + 0.875² + 1.5²) ≈ 2.556; после normalize — (0.734, 0.342, 0.587). Длина 1 нужна, чтобы t в raymarching было расстоянием: точка ro + rd·t лежит ровно на t от камеры.',
        code: `vec2 uv = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
vec3 rd = normalize(vec3(uv, uFocal));`,
      },
      {
        title: 'Как ещё',
        text: 'Через угол обзора: `rd = normalize(vec3(uv * tan(fov / 2.0), 1.0))` — то же самое при uFocal = 1 / tan(fov/2). Через матрицу: в Three.js луч получают обратной проекцией `camera.projectionMatrixInverse` точки (x, y, −1) в NDC. Ось z у нас смотрит вперёд; в OpenGL и Three.js камера смотрит вдоль −z — тогда `vec3(uv, -uFocal)`.',
      },
    ],
    mistakes: [
      'Делить на `uResolution` (вектор) вместо `uResolution.y`: по горизонтали тоже −1..1, на широком холсте шар растянется в эллипс.',
      'Забыть `normalize`: картинка будет похожей, но t перестанет быть расстоянием, и шаги raymarching будут неверной длины.',
      'Оставить uv от 0 до 1 (`gl_FragCoord.xy / uResolution`): камера будет смотреть в угол экрана, а не в центр.',
    ],
  },
});


// 2. Коробка и тор (M)
const PRIMS_HEAD = `
${HEAD}
${DEBUG}
uniform float uZ;         // @range -1 1 0 — срез для режима uDebug: плоскость z = uZ`;

const PRIMS_REST = `
${SD_PLANE}

float map(vec3 p) {
  float box = sdBox(p - vec3(-1.1, 0.0, 0.0), vec3(0.7, 0.5, 0.6));
  float ring = sdTorus(p - vec3(1.2, 0.0, 0.0), vec2(0.7, 0.25));
  return min(min(box, ring), sdPlane(p, -0.5));
}

${LIGHT}

${MARCH}

${RENDER}

${CAMERA}

void main() {
  ${UV}
  if (uDebug) {
    // срез: точка p = (uv · 2, uZ); r — расстояние до коробки, g — до тора (обе в начале координат)
    vec3 p = vec3(uv * 2.0, uZ);
    fragColor = vec4(sdBox(p, vec3(1.0, 0.5, 0.75)), sdTorus(p, vec2(1.2, 0.3)), 0.0, 1.0);
    return;
  }
${ORBIT}
  vec3 rd = setCamera(ro, ta) * normalize(vec3(uv, 1.8));
  fragColor = vec4(render(ro, rd, vec3(0.9, 0.55, 0.3)), 1.0);
}
`;

export const boxTorus = exercise({
  id: 'shader15-box-torus',
  title: 'Расстояние до коробки и тора',
  level: 'M',
  env: 'glsl',
  starter: `${PRIMS_HEAD}

// коробка с полуразмерами b (половина ширины, высоты, глубины)
float sdBox(vec3 p, vec3 b) {
  // TODO: расстояние со знаком до коробки с центром в начале координат
  // подсказка: q = abs(p) - b — насколько точка вылезает за грани по каждой оси
  return length(p) - b.x;
}

// тор: кольцо радиусом t.x вокруг оси y, толщина трубки t.y
float sdTorus(vec3 p, vec2 t) {
  // TODO: расстояние со знаком до тора с центром в начале координат
  return length(p) - t.x;
}
${PRIMS_REST}`,
  solution: `${PRIMS_HEAD}

${SD_BOX}

${SD_TORUS}
${PRIMS_REST}`,
  tests: `
${JS_COMMON}
const W = 32;
const H = 16;
const B = [1.0, 0.5, 0.75];
const T = [1.2, 0.3];
const pAt = (x, y, z) => { const uv = uvOf(x, y, W, H); return [uv[0] * 2, uv[1] * 2, z]; };
const sdTorusJS = (p, t) => Math.hypot(Math.hypot(p[0], p[2]) - t[0], p[1]) - t[1];
const slice = (z) => render({ size: [W, H], uniforms: { uDebug: true, uZ: z } });

it('коробка: центр внутри (−0.5 — до ближайшей грани), напротив грани и напротив угла', async () => {
  const img = await slice(0);
  // пиксель (16, 8): p ≈ (0.125, 0.125, 0) — ближе всего верхняя грань y = 0.5
  expect(img.px(16, 8)[0], 'точка (0.125, 0.125, 0) внутри коробки').toBeCloseTo(sdBoxJS(pAt(16, 8, 0), B), 3);
  expect(img.px(16, 8)[0], 'внутри расстояние отрицательное').toBeLessThan(0);
  // пиксель (31, 8): p ≈ (3.875, 0.125, 0) — напротив правой грани x = 1: расстояние 2.875
  expect(img.px(31, 8)[0], 'напротив грани x = 1').toBeCloseTo(2.875, 3);
  // пиксель (31, 15): p ≈ (3.875, 1.875, 0) — напротив угла (1, 0.5): √(2.875² + 1.375²)
  expect(img.px(31, 15)[0], 'напротив ребра: до угла, а не до грани').toBeCloseTo(Math.hypot(2.875, 1.375), 3);
});
it('коробка: каждый пиксель двух срезов совпадает с эталоном', async () => {
  for (const z of [0, 0.9]) {
    const img = await slice(z);
    expect(mismatches(img, W, H, 0, (x, y) => sdBoxJS(pAt(x, y, z), B)), 'срез z = ' + z).toEqual([]);
  }
});
it('тор: в середине кольца пусто, внутри трубки — отрицательно', async () => {
  const img = await slice(0);
  // центр (0.125, 0.125, 0): от окружности кольца 1.2 − 0.125, трубка 0.3 — снаружи
  expect(img.px(16, 8)[1], 'дырка бублика — снаружи').toBeGreaterThan(0.5);
  // пиксель (20, 8): p ≈ (1.125, 0.125, 0) — внутри трубки справа
  expect(img.px(20, 8)[1], 'внутри трубки').toBeCloseTo(sdTorusJS(pAt(20, 8, 0), T), 3);
  expect(img.px(20, 8)[1]).toBeLessThan(0);
});
it('тор: каждый пиксель двух срезов совпадает с эталоном', async () => {
  for (const z of [0, 0.6]) {
    const img = await slice(z);
    expect(mismatches(img, W, H, 1, (x, y) => sdTorusJS(pAt(x, y, z), T)), 'срез z = ' + z).toEqual([]);
  }
});
`,
  hints: [
    'Коробка: `vec3 q = abs(p) - b;` — отрицательные компоненты значат «по этой оси точка внутри полосы». Снаружи — `length(max(q, 0.0))`, внутри — самое большое (ближе всего к нулю) из q: `max(q.x, max(q.y, q.z))`, но не больше 0.',
    'Тор: сначала расстояние до окружности кольца в «срезе»: по горизонтали `length(p.xz) - t.x`, по вертикали `p.y`. Это точка на плоскости; её расстояние до центра трубки минус толщина — ответ.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Коробка: три случая на числах',
        text: 'Полуразмеры b = (1, 0.5, 0.75). Точка (3.875, 0.125, 0): q = (2.875, −0.375, −0.75) — вылезает только по x. max(q, 0) = (2.875, 0, 0), длина 2.875 — расстояние до правой грани. Точка (3.875, 1.875, 0): q = (2.875, 1.375, −0.75) — вылезает по двум осям, ближайшая точка коробки — ребро, длина (2.875, 1.375, 0) = 3.187. Точка (0.125, 0.125, 0): q = (−0.875, −0.375, −0.75), все внутри; ближайшая грань — та, где |q| меньше: −0.375 (верх). Первая часть даёт 0, вторая — −0.375.',
      },
      {
        title: 'Почему формула из двух частей',
        text: 'Снаружи длина max(q, 0) — расстояние до ближайшей точки коробки: компоненты, где точка внутри полосы, обнуляются (по этой оси сдвигаться не нужно). Внутри эта часть 0, а расстояние — до ближайшей грани, это максимум отрицательных q. min(…, 0) выключает вторую часть снаружи. Обе части непрерывно сходятся к 0 на поверхности.',
        code: `vec3 q = abs(p) - b;
return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);`,
      },
      {
        title: 'Тор: 3D → 2D',
        text: 'Тор — окружность (кольцо радиуса t.x), «обмотанная» трубкой толщиной t.y. Расстояние до тора = расстояние до окружности кольца минус t.y. Окружность лежит в плоскости xz: по горизонтали точка отстоит от неё на length(p.xz) − t.x, по вертикали — на p.y. Получилась 2D-точка q, длина q — расстояние до окружности. Точка (1.125, 0.125, 0): q = (1.125 − 1.2, 0.125) = (−0.075, 0.125), |q| = 0.146, минус 0.3 = −0.154 — внутри трубки.',
        code: `vec2 q = vec2(length(p.xz) - t.x, p.y);
return length(q) - t.y;`,
      },
      {
        title: 'Как ещё',
        text: 'Скруглённая коробка — `sdBox(p, b - r) - r`: уменьшили коробку и «раздули» её на r. Пустая коробка (рамка, только рёбра) и десятки других примитивов — в справочнике Иниго Килеса (iquilezles.org, статья distfunctions): там же для каждого указано, точная это SDF или только оценка. Тор, лежащий в другой плоскости, — перестановка осей: `p.xy` вместо `p.xz`.',
      },
    ],
    mistakes: [
      'Только `length(max(q, 0.0))`: снаружи верно, внутри везде 0 — raymarching работает, но изнутри коробки (и для операций вычитания) расстояние неверное.',
      'Брать `min(q.x, q.y, q.z)` внутри: это самая «глубокая» ось, а ближайшая грань — у наибольшего (ближайшего к нулю) q.',
      'Тор как `length(p) - t.x`: получится шар, дырки нет.',
    ],
  },
});

// 3. Свой цикл sphere tracing (M, 🔧)
const MARCH_HEAD = `
${HEAD}
${DEBUG}
uniform float uRadius;    // @range 0.3 1.5 1 — радиус шара

${SD_SPHERE}

${SD_PLANE}

float map(vec3 p) {
  return min(sdSphere(p, uRadius), sdPlane(p, -1.0));
}

${LIGHT}

const int MAX_STEPS = 100;
const float MAX_DIST = 30.0;
const float EPS = 0.001;`;

const MARCH_MAIN = `
void main() {
  ${UV}
  vec3 ro = vec3(0.0, 0.0, -3.0);
  vec3 rd = normalize(vec3(uv, 1.5));
  float t = march(ro, rd);
  if (uDebug) {
    fragColor = vec4(t, 0.0, 0.0, 1.0); // для тестов: само t (или -1)
    return;
  }
  vec3 p = ro + rd * t;
  vec3 col = t < 0.0 ? background(rd) : shade(p, p.y < -0.99 ? checker(p) : vec3(0.9, 0.5, 0.3));
  fragColor = vec4(col, 1.0);
}
`;

export const sphereTrace = exercise({
  id: 'shader15-march',
  title: '🔧 Свой цикл sphere tracing',
  level: 'M',
  env: 'glsl',
  starter: `${MARCH_HEAD}

// идёт по лучу ro + rd·t; возвращает t первой точки, где до сцены меньше EPS, или -1.0, если луч ушёл
// дальше MAX_DIST или кончились MAX_STEPS шагов
float march(vec3 ro, vec3 rd) {
  // TODO: начать с t = 0; на каждом шаге узнать расстояние до сцены в точке ro + rd * t,
  //       при попадании вернуть t, иначе шагнуть на это расстояние
  return -1.0;
}
${MARCH_MAIN}`,
  solution: `${MARCH_HEAD}

float march(vec3 ro, vec3 rd) {
  float t = 0.0;
  for (int i = 0; i < MAX_STEPS; i++) {
    float d = map(ro + rd * t);
    if (d < EPS) return t;
    t += d;
    if (t > MAX_DIST) break;
  }
  return -1.0;
}
${MARCH_MAIN}`,
  tests: `
${JS_COMMON}
const W = 32;
const H = 16;
// эталон — точное пересечение луча с шаром и с полом (школьная геометрия, без шагов)
function exact(x, y, R) {
  const uv = uvOf(x, y, W, H);
  const rd = norm([uv[0], uv[1], 1.5]);
  const ro = [0, 0, -3];
  const b = ro[0] * rd[0] + ro[1] * rd[1] + ro[2] * rd[2];
  const disc = b * b - (9 - R * R);
  const tBall = disc >= 0 ? -b - Math.sqrt(disc) : Infinity;
  const tFloor = rd[1] < 0 ? -1 / rd[1] : Infinity;
  return { t: Math.min(tBall, tFloor), rd, disc };
}
const traced = (R) => render({ size: [W, H], uniforms: { uDebug: true, uRadius: R } });

it('луч в центр шара: t = 3 − радиус', async () => {
  const img = await traced(1);
  // пиксель (16, 8) — почти по оси; точное значение — из геометрии
  expect(img.px(16, 8)[0], 'центр, радиус 1').toBeCloseTo(exact(16, 8, 1).t, 2);
  expect(img.px(16, 8)[0]).toBeGreaterThan(1.9);
});
it('лучи вверх, мимо шара, уходят в небо: -1', async () => {
  const img = await traced(1);
  expect(img.px(2, 15)[0], 'левый верхний угол').toBe(-1);
  expect(img.px(29, 14)[0], 'правый верхний угол').toBe(-1);
});
it('лучи вниз попадают в пол там, где он есть', async () => {
  const img = await traced(1);
  for (const [x, y] of [[2, 0], [16, 0], [30, 2]]) expect(img.px(x, y)[0], 'пиксель (' + x + ', ' + y + ')').toBeCloseTo(exact(x, y, 1).t, 2);
});
it('весь кадр при двух радиусах совпадает с точным пересечением (кроме лучей вскользь)', async () => {
  for (const R of [1, 0.6]) {
    const img = await traced(R);
    const bad = [];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const e = exact(x, y, R);
        const got = img.px(x, y)[0];
        // вскользь (у контура шара и у горизонта) лучу нужно много шагов — эти пиксели не проверяем
        const graze = Math.abs(e.disc) < 0.08 || (e.rd[1] < 0 && e.rd[1] > -0.15);
        if (graze) continue;
        const want = e.t > 30 ? -1 : e.t;
        if (Math.abs(got - want) > 0.01) bad.push('(' + x + ', ' + y + '): ' + got.toFixed(3) + ' вместо ' + want.toFixed(3));
      }
    expect(bad.slice(0, 5), 'радиус ' + R).toEqual([]);
  }
});
`,
  hints: [
    'Цикл `for (int i = 0; i < MAX_STEPS; i++)`, внутри: `float d = map(ro + rd * t);`. Если `d < EPS` — `return t;`.',
    'Иначе `t += d;` — шагнуть ровно на расстояние до ближайшей поверхности. Если `t > MAX_DIST` — `break`, а после цикла `return -1.0;`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Шаги на числах',
        text: 'Камера (0, 0, −3), шар радиусом 1 в центре, луч почти вдоль z. Точка t = 0: до шара 3 − 1 = 2, до пола 1 → d = 1 (ближе пол!). Шагаем на 1: t = 1, точка (≈0, ≈0, −2), до шара 1, до пола 1 → d = 1, t = 2. Точка (0, 0, −1): до шара 0 → попали, t = 2. Хотя ближайшим сначала был пол, шаг на 1 ничего не пропустил: в шаре радиусом 1 вокруг точки нет поверхностей.',
      },
      {
        title: 'Весь цикл',
        text: 'Три выхода: попали (d < EPS) — вернуть t; улетели (t > MAX_DIST) — промах; кончились шаги — тоже промах (луч, скорее всего, идёт вскользь вдоль поверхности, и шаги стали крошечными). Цикл с постоянной границей — так GLSL ES 3.00 его точно разворачивает и не ругается.',
        code: `float t = 0.0;
for (int i = 0; i < MAX_STEPS; i++) {
  float d = map(ro + rd * t);
  if (d < EPS) return t;
  t += d;
  if (t > MAX_DIST) break;
}
return -1.0;`,
      },
      {
        title: 'Как ещё',
        text: 'Возвращать не только t, но и число шагов (`vec2(t, float(i))`) — пригодится для свечения и дешёвой «тени в углах». Делать порог относительным: `d < EPS * t` — вдали пиксель покрывает большую область, и точность 0.001 там не нужна (так в repeatDemo). Шагать с запасом `t += d * 0.9`, если SDF не точная (после деформаций). А для шара и плоскости вообще можно без цикла — точным пересечением, как в эталоне теста; raymarching нужен, когда формулы пересечения нет.',
      },
    ],
    mistakes: [
      'Проверять `d < EPS` после `t += d`: при попадании t уже уйдёт на d вперёд (немного, но точка окажется «за» поверхностью на величину EPS).',
      'Шагать на константу (`t += 0.1`): тонкие объекты пропускаются, а шагов нужно в десятки раз больше.',
      'Возвращать t после цикла, если шаги кончились: пиксели вскользь станут «попаданиями» в пустоту, вокруг шара появится ореол.',
    ],
  },
});

// 4. Операции: объединение, пересечение, вычитание (M)
const OPS_HEAD = `
${HEAD}
${DEBUG}
uniform float uZ;         // @range -1 1 0 — срез для режима uDebug

${SD_SPHERE}

${SD_PLANE}

${SD_BOX}`;

const OPS_REST = `
float map(vec3 p) {
  float box = sdBox(p, vec3(0.8));
  float ball = sdSphere(p - vec3(0.6, 0.6, -0.4), 0.7);
  // кубик минус шар, а к нему — пол
  return opUnion(opSubtract(box, ball), sdPlane(p, -0.8));
}

${LIGHT}

${MARCH}

${RENDER}

${CAMERA}

void main() {
  ${UV}
  if (uDebug) {
    // срез z = uZ: a — коробка, b — шар; r — объединение, g — пересечение, b — a без b
    vec3 p = vec3(uv * 2.0, uZ);
    float a = sdBox(p, vec3(0.8));
    float b = sdSphere(p - vec3(0.6, 0.6, 0.0), 0.6);
    fragColor = vec4(opUnion(a, b), opIntersect(a, b), opSubtract(a, b), 1.0);
    return;
  }
${ORBIT}
  vec3 rd = setCamera(ro, ta) * normalize(vec3(uv, 1.8));
  fragColor = vec4(render(ro, rd, vec3(0.35, 0.65, 0.95)), 1.0);
}
`;

export const csgOps = exercise({
  id: 'shader15-csg',
  title: 'Объединение, пересечение, вычитание',
  level: 'M',
  env: 'glsl',
  starter: `${OPS_HEAD}

// A или B: точка снаружи, только если снаружи обеих фигур
float opUnion(float a, float b) {
  return a; // TODO
}

// A и B: точка внутри, только если внутри обеих
float opIntersect(float a, float b) {
  return a; // TODO
}

// A без B: внутри A и снаружи B
float opSubtract(float a, float b) {
  return a; // TODO
}
${OPS_REST}`,
  solution: `${OPS_HEAD}

// A или B: точка снаружи, только если снаружи обеих фигур
float opUnion(float a, float b) {
  return min(a, b);
}

// A и B: точка внутри, только если внутри обеих
float opIntersect(float a, float b) {
  return max(a, b);
}

// A без B: внутри A и снаружи B
float opSubtract(float a, float b) {
  return max(a, -b);
}
${OPS_REST}`,
  tests: `
${JS_COMMON}
const W = 32;
const H = 16;
const pAt = (x, y, z) => { const uv = uvOf(x, y, W, H); return [uv[0] * 2, uv[1] * 2, z]; };
const A = (p) => sdBoxJS(p, [0.8, 0.8, 0.8]);
const B = (p) => sdSphereJS([p[0] - 0.6, p[1] - 0.6, p[2]], 0.6);
const slice = (z) => render({ size: [W, H], uniforms: { uDebug: true, uZ: z } });

it('в центре шара (внутри обеих фигур): объединение и пересечение отрицательные, вычитание — положительное', async () => {
  const img = await slice(0);
  // пиксель (18, 10): p ≈ (0.625, 0.625, 0) — в центре шара и внутри коробки
  const [u, i, s] = img.px(18, 10);
  expect(u, 'объединение').toBeLessThan(0);
  expect(i, 'пересечение').toBeLessThan(0);
  expect(s, 'коробка без шара: здесь шар вырезан — снаружи').toBeGreaterThan(0);
});
it('объединение — каждый пиксель как min(a, b)', async () => {
  const img = await slice(0);
  expect(mismatches(img, W, H, 0, (x, y) => Math.min(A(pAt(x, y, 0)), B(pAt(x, y, 0))))).toEqual([]);
});
it('пересечение — каждый пиксель как max(a, b)', async () => {
  const img = await slice(0.3);
  expect(mismatches(img, W, H, 1, (x, y) => Math.max(A(pAt(x, y, 0.3)), B(pAt(x, y, 0.3))))).toEqual([]);
});
it('вычитание — каждый пиксель как max(a, −b)', async () => {
  for (const z of [0, 0.3]) {
    const img = await slice(z);
    expect(mismatches(img, W, H, 2, (x, y) => Math.max(A(pAt(x, y, z)), -B(pAt(x, y, z)))), 'срез z = ' + z).toEqual([]);
  }
});
`,
  hints: [
    'Объединение: ближайшая поверхность — ближайшая из двух, `min(a, b)`. Пересечение: точка внутри (< 0), только если оба < 0, то есть больший из них < 0 — `max(a, b)`.',
    'Вычитание — пересечение A с «вывернутым» B: у `-b` внутри и снаружи меняются местами. `max(a, -b)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Знак решает, где мы',
        text: 'a < 0 — внутри A, b < 0 — внутри B. «Внутри A или B» — хотя бы одно отрицательное: значит, отрицательный минимум. «Внутри A и B» — оба отрицательные: значит, отрицательный максимум. «Внутри A и не внутри B» — a < 0 и −b < 0: max(a, −b) < 0. Всё булево — в знаке min/max.',
      },
      {
        title: 'На числах',
        text: 'Точка (0.625, 0.625, 0) — центр шара. Коробка 0.8: q = |p| − 0.8 = (−0.175, −0.175, −0.8), все отрицательные, a = max(q) = −0.175. Шар радиусом 0.6, мы в центре: b = −0.6. min = −0.6 (внутри объединения), max = −0.175 (внутри пересечения), max(a, −b) = max(−0.175, 0.6) = 0.6 — снаружи: шар выгрыз эту точку.',
        code: `float opUnion(float a, float b) { return min(a, b); }
float opIntersect(float a, float b) { return max(a, b); }
float opSubtract(float a, float b) { return max(a, -b); }`,
      },
      {
        title: 'Честно ли это расстояние',
        text: 'Объединение снаружи — точное расстояние. Пересечение и вычитание дают **оценку снизу**: настоящее расстояние может быть больше (например, у вырезанной ямки рядом с её краем). Для sphere tracing это безопасно — шаги будут короче, но поверхность не проскочим. Опасна обратная ошибка — завысить расстояние.',
      },
      {
        title: 'Как ещё',
        text: 'Порядок аргументов вычитания в справочниках разный: у Иниго Килеса `opSubtraction(d1, d2) = max(-d1, d2)` — «из d2 вырезать d1». В hg_sdf (библиотека демосцены Mercury) — `fOpDifference(a, b) = max(a, -b)`, как у нас. Гладкие версии этих же операций — через smin (следующая задача): вычитание — `-smin(-a, b, k)`.',
      },
    ],
    mistakes: [
      'Вычитание как `a - b`: это не расстояние, а разность чисел — фигура «плывёт», и шаги становятся неверными.',
      'Перепутать min и max: объединение превратится в пересечение — на месте двух фигур останется только их общая часть.',
      'Применять операции к цветам или к t вместо расстояний: операции работают только над результатами SDF в одной и той же точке p.',
    ],
  },
});

// 5. 🐞 Повторение пространства (M)
const REP_HEAD = `
${HEAD}
${DEBUG}
uniform float uY;         // @range -1 1 0 — высота горизонтального среза для режима uDebug

${SD_SPHERE}

${SD_PLANE}`;

const REP_REST = `
${LIGHT}

${CAMERA}

void main() {
  ${UV}
  if (uDebug) {
    // горизонтальный срез y = uY: точка (x, uY, z), x и z — uv · 3
    fragColor = vec4(map(vec3(uv.x * 3.0, uY, uv.y * 3.0)), 0.0, 0.0, 1.0);
    return;
  }
  vec3 ro = vec3(0.3, 1.5 + 0.5 * sin(uTime * 0.5), uTime);
  vec3 rd = setCamera(ro, ro + vec3(0.6 * sin(uTime * 0.3), -0.45, 1.0)) * normalize(vec3(uv, 1.6));
  float t = 0.0;
  bool hit = false;
  for (int i = 0; i < 150; i++) {
    float d = map(ro + rd * t);
    if (d < 0.001 * t) { hit = true; break; }
    t += d;
    if (t > 40.0) break;
  }
  vec3 col = background(rd);
  if (hit) {
    vec3 p = ro + rd * t;
    col = mix(shade(p, p.y < -0.99 ? checker(p) : vec3(0.95, 0.5, 0.35)), col, 1.0 - exp(-0.002 * t * t));
  }
  fragColor = vec4(col, 1.0);
}
`;

const REP_MAP = (cell: string) => `
// бесконечная сетка шаров: шар радиусом 0.5 в каждой ячейке 2×2 по x и z, плюс пол
float map(vec3 p) {
  vec3 q = p;
${cell}
  float balls = sdSphere(q, 0.5);
  return min(balls, sdPlane(p, -1.0));
}
`;

export const repeatBug = exercise({
  id: 'shader15-repeat-bug',
  title: '🐞 Бесконечные шары разрезаны на четвертинки',
  level: 'M',
  kind: 'bug',
  env: 'glsl',
  starter: `${REP_HEAD}
${REP_MAP('  q.xz = mod(q.xz, 2.0); // каждая ячейка 2×2 — своя копия пространства')}
${REP_REST}`,
  solution: `${REP_HEAD}
${REP_MAP('  q.xz = mod(q.xz + 1.0, 2.0) - 1.0; // каждая ячейка 2×2 — своя копия пространства, центр ячейки — 0')}
${REP_REST}`,
  tests: `
${JS_COMMON}
const W = 32;
const H = 16;
const mod = (a, n) => ((a % n) + n) % n;
// эталон: шары в точках (2i, 0, 2j), пол на -1
function mapJS(p) {
  const q = [mod(p[0] + 1, 2) - 1, p[1], mod(p[2] + 1, 2) - 1];
  return Math.min(sdSphereJS(q, 0.5), p[1] + 1);
}
const pAt = (x, y, h) => { const uv = uvOf(x, y, W, H); return [uv[0] * 3, h, uv[1] * 3]; };
const slice = (h) => render({ size: [W, H], uniforms: { uDebug: true, uY: h } });

it('шар целиком вокруг узла сетки: чуть левее и чуть правее узла (0, 0, 0) — внутри', async () => {
  const img = await slice(0);
  // пиксели (15, 7) и (16, 8): p ≈ (−0.19, 0, −0.19) и (0.19, 0, 0.19)
  expect(img.px(15, 7)[0], 'точка (−0.19, 0, −0.19) — в шаре у начала координат').toBeLessThan(0);
  expect(img.px(16, 8)[0], 'точка (0.19, 0, 0.19)').toBeLessThan(0);
});
it('между узлами (посередине ячейки) шара нет', async () => {
  const img = await slice(0);
  // пиксель (18, 8): p ≈ (0.94, 0, 0.19) — почти середина между шарами в 0 и 2
  expect(img.px(18, 8)[0], 'между шарами').toBeCloseTo(mapJS(pAt(18, 8, 0)), 3);
  expect(img.px(18, 8)[0]).toBeGreaterThan(0.3);
});
it('весь срез на двух высотах совпадает с сеткой шаров в узлах (2i, 0, 2j)', async () => {
  for (const h of [0, 0.3]) {
    const img = await slice(h);
    expect(mismatches(img, W, H, 0, (x, y) => mapJS(pAt(x, y, h))), 'срез y = ' + h).toEqual([]);
  }
});
`,
  hints: [
    '`mod(x, 2.0)` даёт от 0 до 2. Шар стоит в нуле — у левого нижнего угла ячейки; остальные три четверти шара попадают в соседние ячейки, где своя копия пространства их не рисует.',
    'Нужно, чтобы центр ячейки был нулём: сдвинуть на половину ячейки, взять остаток, сдвинуть обратно.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что делает mod',
        text: 'mod(x, 2) «сворачивает» ось: −0.2 → 1.8, 0.2 → 0.2, 2.2 → 0.2. Значит, точка x = −0.2 рядом с шаром в нуле получает q.x = 1.8 — и шар (в q = 0) от неё далеко. Видна только та четверть шара, где обе координаты (x и z) от 0 до 0.5: отсюда «четвертинки».',
      },
      {
        title: 'Исправление',
        text: 'mod(x + 1, 2) − 1 даёт −1..1: −0.2 → mod(0.8, 2) − 1 = −0.2, 0.2 → 0.2, 1.8 → mod(2.8, 2) − 1 = −0.2 (рядом со следующим шаром в 2). Центр ячейки — 0, шар радиусом 0.5 помещается в неё целиком, и каждая точка видит ближайший шар.',
        code: 'q.xz = mod(q.xz + 1.0, 2.0) - 1.0;',
      },
      {
        title: 'Как ещё',
        text: 'Через номер ячейки: `vec2 id = floor(p.xz / c + 0.5); q.xz = p.xz - c * id;` — то же самое, но id можно использовать (разный цвет, высота, фаза анимации у каждой копии) и ограничить: `id = clamp(id, -3.0, 3.0)` — конечное число копий (repeatDemo с флажком uLimit). Если фигура не помещается в ячейку или у копий разные размеры — смотреть и соседнюю ячейку, иначе расстояние завышено и появляются срезы.',
      },
    ],
    mistakes: [
      'Повторять и пол (`sdPlane(q, …)`): здесь ничего не сломается, но для фигур, зависящих от x и z, пол должен считаться по исходной p.',
      'Фигура больше ячейки: шар радиусом 1.2 в ячейке 2 обрежется плоскими гранями — расстояние до соседа больше, чем до «своей» копии.',
      '`fract(p)` вместо mod: это mod(p, 1) — ячейка фиксирована размером 1 и та же проблема с центром.',
    ],
  },
});

// 6. 🔧 Камера look-at (S)
const LOOK_HEAD = `
${HEAD}
${DEBUG}
uniform float uAngle;     // @range 0 6.2832 0.8 — где камера на окружности вокруг сцены
uniform float uHeight;    // @range -0.5 4 2 — высота камеры

${SD_SPHERE}

${SD_PLANE}

${SD_BOX}

float map(vec3 p) {
  float ball = sdSphere(p - vec3(0.0, 0.0, 0.0), 0.8);
  float box = sdBox(p - vec3(1.6, -0.4, 0.8), vec3(0.4, 0.6, 0.4));
  return min(min(ball, box), sdPlane(p, -1.0));
}

${LIGHT}

${MARCH}

${RENDER}`;

const LOOK_MAIN = `
void main() {
  ${UV}
  vec3 ro = vec3(4.0 * sin(uAngle), uHeight, -4.0 * cos(uAngle)); // камера на окружности радиусом 4
  vec3 ta = vec3(0.0);                                             // смотрит в начало координат
  vec3 rd = setCamera(ro, ta) * normalize(vec3(uv, 1.5));
  if (uDebug) {
    fragColor = vec4(rd * 0.5 + 0.5, 1.0); // для тестов: направление луча
    return;
  }
  fragColor = vec4(render(ro, rd, vec3(0.9, 0.55, 0.3)), 1.0);
}
`;

export const lookAt = exercise({
  id: 'shader15-look-at',
  title: '🔧 Камера, которая смотрит на цель',
  level: 'S',
  env: 'glsl',
  starter: `${LOOK_HEAD}

// матрица поворота камеры: в столбцах — куда в мире смотрят «вправо», «вверх» и «вперёд» камеры
mat3 setCamera(vec3 ro, vec3 ta) {
  // TODO 1: fw — единичный вектор от камеры ro к цели ta
  // TODO 2: right — перпендикулярен «вверх мира» (0, 1, 0) и fw, единичный, смотрит вправо
  // TODO 3: up — перпендикулярен fw и right
  return mat3(1.0); // пока камера всегда смотрит вдоль +z
}
${LOOK_MAIN}`,
  solution: `${LOOK_HEAD}

${CAMERA}
${LOOK_MAIN}`,
  tests: `
${JS_COMMON}
const W = 16;
const H = 8;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function rayJS(x, y, ang, h) {
  const ro = [4 * Math.sin(ang), h, -4 * Math.cos(ang)];
  const fw = norm([-ro[0], -ro[1], -ro[2]]);
  const right = norm(cross([0, 1, 0], fw));
  const up = cross(fw, right);
  const uv = uvOf(x, y, W, H);
  return norm([0, 1, 2].map((k) => uv[0] * right[k] + uv[1] * up[k] + 1.5 * fw[k]));
}
const dirAt = (img, x, y) => img.px(x, y).slice(0, 3).map((c) => c * 2 - 1);
const close = (got, want, msg) => want.forEach((v, i) => expect(got[i], msg + ', компонента ' + 'xyz'[i]).toBeCloseTo(v, 3));
const shot = (ang, h) => render({ size: [W, H], uniforms: { uDebug: true, uAngle: ang, uHeight: h } });

it('центр кадра смотрит на цель: средние лучи почти совпадают с направлением ro → (0, 0, 0)', async () => {
  const img = await shot(0.8, 2);
  const ro = [4 * Math.sin(0.8), 2, -4 * Math.cos(0.8)];
  const fw = norm(ro.map((v) => -v));
  const mid = [0, 1, 2].map((k) => (dirAt(img, 7, 3)[k] + dirAt(img, 8, 4)[k]) / 2);
  close(norm(mid), fw, 'среднее лучей (7, 3) и (8, 4)');
});
it('правая сторона кадра — справа от камеры, верх — вверху мира', async () => {
  const img = await shot(0.8, 2);
  close(dirAt(img, 15, 4), rayJS(15, 4, 0.8, 2), 'правый край (15, 4)');
  close(dirAt(img, 8, 7), rayJS(8, 7, 0.8, 2), 'верхний край (8, 7)');
  expect(dirAt(img, 8, 7)[1], 'верхний луч смотрит выше нижнего').toBeGreaterThan(dirAt(img, 8, 0)[1]);
});
it('все пиксели при трёх положениях камеры совпадают с эталоном', async () => {
  for (const [ang, h] of [[0.8, 2], [2.5, 0.5], [4.2, 3.5]]) {
    const img = await shot(ang, h);
    for (let y = 0; y < H; y += 3)
      for (let x = 0; x < W; x += 3) close(dirAt(img, x, y), rayJS(x, y, ang, h), 'камера ' + ang + '/' + h + ', пиксель (' + x + ', ' + y + ')');
  }
});
`,
  hints: [
    '`vec3 fw = normalize(ta - ro);` — вперёд. Вправо — векторное произведение: `normalize(cross(vec3(0.0, 1.0, 0.0), fw))`. Порядок важен: `cross(fw, up)` смотрит влево, картинка отразится.',
    '`vec3 up = cross(fw, right);` — уже единичный (fw и right единичные и перпендикулярны). Матрица из столбцов: `mat3(right, up, fw)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что делает матрица',
        text: 'Луч в «системе камеры» — (uv.x, uv.y, f): вправо на uv.x, вверх на uv.y, вперёд на f. Чтобы получить его в мире, каждую компоненту умножаем на мировое направление соответствующей оси камеры и складываем: uv.x·right + uv.y·up + f·fw. Это и есть умножение mat3(right, up, fw) на вектор — столбцы матрицы и есть оси.',
      },
      {
        title: 'Оси на числах',
        text: 'uAngle = 0, uHeight = 2: ro = (0, 2, −4), цель — 0. fw = normalize(0, −2, 4) = (0, −0.447, 0.894). right = normalize(cross((0,1,0), fw)) = normalize(1·0.894 − 0·(−0.447), 0·0 − 0·0.894, 0·(−0.447) − 1·0) = (1, 0, 0). up = cross(fw, right) = (−0.447·0 − 0.894·0, 0.894·1 − 0·0, 0·0 − (−0.447)·1) = (0, 0.894, 0.447) — наклонён вперёд, как и камера, смотрящая вниз.',
        code: CAMERA,
      },
      {
        title: 'Как ещё',
        text: 'С наклоном камеры (roll): вместо (0, 1, 0) взять `vec3(sin(cr), cos(cr), 0.0)` — так в шейдерах Иниго Килеса. В Three.js то же делает `camera.lookAt(target)` (матрица `Matrix4.lookAt`), только камера смотрит вдоль −z, поэтому там `cross(up, z)` с z = ro − ta. Особый случай: камера смотрит строго вверх или вниз — fw параллелен (0, 1, 0), cross даёт ноль, normalize — NaN. Лечат другим «вверх» в этом случае или кватернионами.',
      },
    ],
    mistakes: [
      '`cross(fw, vec3(0, 1, 0))` — right смотрит влево: картинка отражается слева направо (бокс справа окажется слева).',
      'Не нормализовать right: при наклонной fw длина cross меньше 1 — картинка сожмётся по горизонтали.',
      'Собрать матрицу строками (`mat3(right.x, up.x, fw.x, …)` построчно): в GLSL конструктор mat3 из трёх vec3 — это столбцы; построчная запись даёт обратный поворот.',
    ],
  },
});

// 7. Гладкое объединение (S)
const SMIN_HEAD = `
${HEAD}
${DEBUG}
uniform float uK;         // @range 0.01 1 0.5 — ширина перемычки

${SD_SPHERE}

${SD_PLANE}`;

const SMIN_REST = `
float map(vec3 p) {
  // два шара сближаются и расходятся; при uDebug время — 0
  float s = 0.75 + 0.35 * sin(uTime);
  float a = sdSphere(p - vec3(-s, 0.0, 0.0), 0.6);
  float b = sdSphere(p - vec3(s, 0.0, 0.0), 0.6);
  return min(smin(a, b, uK), sdPlane(p, -0.8));
}

${LIGHT}

${MARCH}

${RENDER}

${CAMERA}

void main() {
  ${UV}
  if (uDebug) {
    // срез z = 0: r — smin двух шаров в (−0.75, 0, 0) и (0.75, 0, 0) радиусом 0.6
    vec3 p = vec3(uv * 2.0, 0.0);
    fragColor = vec4(smin(sdSphere(p - vec3(-0.75, 0.0, 0.0), 0.6), sdSphere(p - vec3(0.75, 0.0, 0.0), 0.6), uK), 0.0, 0.0, 1.0);
    return;
  }
  vec3 ro = vec3(0.0, 0.6, -4.0);
  vec3 rd = setCamera(ro, vec3(0.0)) * normalize(vec3(uv, 1.8));
  fragColor = vec4(render(ro, rd, vec3(0.4, 0.75, 0.55)), 1.0);
}
`;

export const smoothUnion = exercise({
  id: 'shader15-smin',
  title: 'Гладкое объединение: капли, которые сливаются',
  level: 'S',
  env: 'glsl',
  starter: `${SMIN_HEAD}

// гладкий минимум: вдали от «стыка» (|a - b| >= k) — обычный min,
// ближе — min минус поправка, которая при a == b равна k / 4
float smin(float a, float b, float k) {
  // TODO: h — от 1 при a == b до 0 при |a - b| >= k; поправка — h * h * k / 4
  return min(a, b);
}
${SMIN_REST}`,
  solution: `${SMIN_HEAD}

${SMIN}
${SMIN_REST}`,
  tests: `
${JS_COMMON}
const W = 32;
const H = 16;
const pAt = (x, y) => { const uv = uvOf(x, y, W, H); return [uv[0] * 2, uv[1] * 2, 0]; };
const sminJS = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const A = (p) => sdSphereJS([p[0] + 0.75, p[1], p[2]], 0.6);
const B = (p) => sdSphereJS([p[0] - 0.75, p[1], p[2]], 0.6);
const slice = (k) => render({ size: [W, H], uniforms: { uDebug: true, uK: k } });

it('между шарами появилась перемычка: точка у середины стала внутри', async () => {
  const img = await slice(0.8);
  // пиксель (16, 8): p ≈ (0.125, 0.125, 0) — до правого шара 0.037, до левого 0.284
  const mid = img.px(16, 8)[0];
  expect(mid, 'обычный min дал бы 0.037 (снаружи, щель), smin с k = 0.8 — меньше нуля').toBeLessThan(0);
  expect(mid).toBeCloseTo(sminJS(A(pAt(16, 8)), B(pAt(16, 8)), 0.8), 3);
});
it('вдали от стыка — обычный min: у внешнего края левого шара smin ничего не меняет', async () => {
  const img = await slice(0.5);
  // пиксель (8, 8): p ≈ (−1.875, 0.125, 0) — далеко от правого шара (|a − b| > k)
  expect(img.px(8, 8)[0]).toBeCloseTo(Math.min(A(pAt(8, 8)), B(pAt(8, 8))), 3);
});
it('весь срез при двух k совпадает с полиномиальным smin', async () => {
  for (const k of [0.5, 0.2]) {
    const img = await slice(k);
    expect(mismatches(img, W, H, 0, (x, y) => sminJS(A(pAt(x, y)), B(pAt(x, y)), k)), 'k = ' + k).toEqual([]);
  }
});
`,
  hints: [
    '`float h = max(k - abs(a - b), 0.0) / k;` — 1, когда a и b равны (точка ровно «между» фигурами), 0, когда они отличаются на k и больше.',
    'Ответ: `min(a, b) - h * h * k * 0.25`. При a = b поправка k/4, на краю полосы — 0, и функция плавно переходит в обычный min.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Почему min даёт острый «шов»',
        text: 'Там, где a = b, min переключается с одной фигуры на другую: график min(a, b) имеет излом. Поверхность объединения — излом тоже: острое ребро в месте касания. Чтобы ребро стало плавной перемычкой, расстояние у стыка надо уменьшить — «надуть» материал туда, где обе фигуры близко.',
      },
      {
        title: 'Вывод поправки',
        text: 'Нужна поправка, которая равна 0 при |a − b| ≥ k (вдали фигуры не трогаем) и плавно растёт к стыку. Возьмём h = (k − |a − b|) / k от 0 до 1 и поправку c·h². Квадрат даёт нулевую производную на краю полосы — переход в обычный min без излома. Коэффициент c = k/4 подобран так, что в полосе наклон min(a,b) − c·h² не больше 1 — функция остаётся честной оценкой расстояния, и шаги безопасны.',
      },
      {
        title: 'На числах',
        text: 'Шары в (±0.75, 0, 0) радиусом 0.6, зазор между ними 0.3. Точка посередине (0, 0, 0): a = b = 0.75 − 0.6 = 0.15. k = 0.8: h = (0.8 − 0) / 0.8 = 1, поправка 1·0.8/4 = 0.2, smin = 0.15 − 0.2 = −0.05 — точка внутри перемычки. Обычный min дал бы +0.15 — щель. При k = 0.5 поправка 0.125 < 0.15: щель останется. Перемычка закрывает зазор, когда k/4 больше половины зазора. Точка (0.125, 0.125, 0) из теста: b = 0.037, a = 0.284, |a − b| = 0.247, h = (0.8 − 0.247) / 0.8 = 0.69, поправка 0.69²·0.2 = 0.096, smin = 0.037 − 0.096 = −0.059.',
        code: SMIN,
      },
      {
        title: 'Как ещё',
        text: 'Есть экспоненциальный smin `-log(exp(-a/k) + exp(-b/k)) * k` — гладкий везде, но меняет расстояние даже вдали и дороже. Кубический (h³) — ещё более плавный. Гладкое пересечение — `-smin(-a, -b, k)`, гладкое вычитание — `-smin(-a, b, k)`. Цвет в перемычке смешивают тем же h: `mix(colorB, colorA, h)` (в варианте smin, где h считается как `clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)`).',
      },
    ],
    mistakes: [
      'k = 0: деление на ноль, NaN во всей сцене. Поэтому у слайдера минимум 0.01.',
      'Поправка без квадрата (`h * k * 0.25`): на краю полосы излом остаётся — шов просто сдвигается.',
      'Слишком большое k: фигуры «тянутся» друг к другу даже издалека, а сама сцена раздувается — каждая фигура толще, чем была.',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const fovQuiz = quiz({
  id: 'shader15-fov-quiz',
  level: 'M',
  question:
    'uv по вертикали от −1 до 1, луч `rd = normalize(vec3(uv, f))`. Какой угол обзора по вертикали при f = 1 и что будет, если поставить f = 2?',
  options: [
    {
      text: '90°; при f = 2 угол сузится примерно до 53° — как «приближение» объектива',
      correct: true,
      explain: 'Половина угла — атан(1 / f): верхний луч (0, 1, f). При f = 1 это 45°, весь угол 90°. При f = 2 — атан(0.5) ≈ 26.6°, весь ≈ 53°. Больше f — экран дальше от глаза, поле зрения уже, предметы крупнее.',
    },
    { text: '45°; при f = 2 — 90°', explain: '45° — это половина угла (от центра до верхнего края). И f работает наоборот: больше f — угол уже.' },
    { text: '180°: луч может смотреть куда угодно', explain: 'Лучи проходят через экран размером 2 на расстоянии f; на 180° экран был бы бесконечным.' },
    { text: 'Угол зависит от ширины холста в пикселях', explain: 'Мы делим на высоту, поэтому вертикальный угол от пикселей не зависит. Горизонтальный — зависит от соотношения сторон.' },
  ],
});

export const safeStepQuiz = quiz({
  id: 'shader15-safe-step-quiz',
  level: 'M',
  question: 'Луч в точке p, `map(p) = 0.8`. Почему можно шагнуть вдоль луча ровно на 0.8 и не проскочить никакую поверхность?',
  options: [
    {
      text: 'В шаре радиусом 0.8 вокруг p нет ни одной поверхности, а весь отрезок шага лежит внутри этого шара',
      correct: true,
      explain: 'map — расстояние до БЛИЖАЙШЕЙ поверхности в любом направлении. Значит, шар радиусом 0.8 пуст. Шаг длиной 0.8 из центра не выходит за шар — пересечь по пути нечего. Ближайшая поверхность может быть сбоку, а не на луче: тогда следующий шаг просто снова будет безопасным.',
    },
    { text: 'Поверхность лежит ровно в 0.8 впереди по лучу', explain: 'Не обязательно: 0.8 — расстояние в любую сторону, ближайшая точка может быть сбоку. Поэтому шагов обычно несколько.' },
    { text: 'Потому что rd нормализован, а 0.8 меньше 1', explain: 'Нормализация нужна, чтобы шаг t был длиной в мире, но безопасность шага — из определения расстояния, а не из «меньше 1».' },
    { text: 'GPU проверяет пересечения между шагами', explain: 'Ничего между шагами не проверяется — потому и нужно, чтобы шаг был безопасным сам по себе.' },
  ],
});

export const lipschitzQuiz = quiz({
  id: 'shader15-lipschitz-quiz',
  level: 'S',
  question:
    'Сплющенный шар: `float d = length(p / vec3(0.5, 1.0, 1.0)) - 1.0;`. Прямо посреди фигуры, где луч бьёт в неё в лоб вдоль x, на картинке дыры. Почему и как исправить?',
  options: [
    {
      text: 'Вдоль x функция завышает расстояние вдвое — шаг перелетает поверхность; умножить d на 0.5 (самый маленький масштаб)',
      correct: true,
      explain: 'В точке (2, 0, 0) настоящее расстояние до эллипсоида 2 − 0.5 = 1.5, а функция даёт length(4, 0, 0) − 1 = 3. Шаг на 3 проскакивает фигуру. Умножение на 0.5 делает оценку не больше настоящего расстояния: шаги короче, но безопасны. Точной SDF у эллипсоида нет — есть только такие оценки.',
    },
    { text: 'Мал EPS: нужно 0.01 вместо 0.001', explain: 'EPS влияет на то, насколько близко к поверхности остановимся; дыры посреди фигуры — от шагов, которые слишком длинные.' },
    { text: 'Мало MAX_STEPS', explain: 'Нехватка шагов даёт ореол у контуров, где лучи идут вскользь. В лоб лучу нужно всего несколько шагов.' },
    { text: 'Нужно нормализовать p перед делением', explain: 'Нормализация p сделала бы любую точку единичной длины — расстояние потеряется полностью.' },
  ],
});
