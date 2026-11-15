import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало шейдеров урока: версия, точность, размер холста, выход.
const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях (ширина, высота)
out vec4 fragColor;       // цвет пикселя: r, g, b, a от 0 до 1`;

// Центрированные координаты из урока 04: (0, 0) — середина, по высоте от −1 до 1.
const P_LINE = `vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  float px = 2.0 / uResolution.y;   // размер одного пикселя в единицах p`;

// ───────────── фигуры урока (каждая выводится в тексте по шагам) ─────────────

const SD_CIRCLE = `
// Круг: центр c, радиус r. Снаружи > 0, на границе 0, внутри < 0.
float sdCircle(vec2 p, vec2 c, float r) {
  return length(p - c) - r;
}`;

const SD_BOX = `
// Прямоугольник с центром в нуле, b — половинки сторон.
float sdBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;                                   // на сколько точка вышла за стороны по x и по y
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);  // снаружи — длина «выхода», внутри — глубина
}`;

const SD_ROUNDBOX = `
// Скруглённый прямоугольник: b — половинки сторон ВМЕСТЕ со скруглением, r — радиус углов.
float sdRoundBox(vec2 p, vec2 b, float r) {
  return sdBox(p, b - r) - r;   // прямоугольник поменьше, «раздутый» на r
}`;

const SD_POLYGON = `
// Правильный n-угольник: r — до вершины, вершина вверху.
float sdPolygon(vec2 p, float r, int n) {
  float an = 6.2831853 / float(n);                  // угол одного сектора
  float a = atan(p.x, p.y);                         // угол от оси y по часовой стрелке
  float b = mod(a, an) - 0.5 * an;                  // угол от середины «своей» стороны: −an/2..an/2
  vec2 q = length(p) * vec2(cos(b), abs(sin(b)));   // точка, повёрнутая к стороне: x — к стороне, y — вдоль
  vec2 e = vec2(q.x - r * cos(0.5 * an), max(q.y - r * sin(0.5 * an), 0.0));
  return length(e) * sign(e.x);
}`;

const SD_STAR = `
// Звезда: n лучей, r — до кончика (верхний — на оси y), ri — до впадины.
float sdStar(vec2 p, float r, float ri, int n) {
  float an = 3.14159265 / float(n);                 // половина сектора одного луча
  float a = atan(p.x, p.y);
  float b = abs(mod(a + an, 2.0 * an) - an);        // 0 — на луче, an — во впадине
  vec2 q = length(p) * vec2(sin(b), cos(b));        // точка в «половинке луча»
  vec2 pa = q - vec2(0.0, r);                       // от кончика
  vec2 ba = ri * vec2(sin(an), cos(an)) - vec2(0.0, r);  // от кончика до впадины
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float s = sign(ba.x * pa.y - ba.y * pa.x);        // < 0 — по ту же сторону ребра, что и центр
  return length(pa - ba * h) * s;
}`;

// Картинка поля (как в SdfViz): оранжевое — снаружи, голубое — внутри, линии уровня через 0.1 и жирнее через 0.5.
const FIELD = `
// Картинка поля расстояний: оранжевое — снаружи, голубое — внутри; тёмные линии — там, где d кратно 0.1
// (жирные — кратно 0.5), белая линия — граница d = 0. px — размер пикселя в единицах p (для толщины линий).
vec3 fieldColor(float d, float px) {
  vec3 col = d > 0.0 ? vec3(0.9, 0.6, 0.3) : vec3(0.65, 0.85, 1.0);
  col *= 0.35 + 0.65 * (1.0 - exp(-4.0 * abs(d)));      // темнее у границы
  float l1 = abs(fract(d / 0.1 + 0.5) - 0.5) * 0.1;      // расстояние до ближайшего уровня, кратного 0.1
  float l5 = abs(fract(d / 0.5 + 0.5) - 0.5) * 0.5;      // ... кратного 0.5
  col *= mix(0.7, 1.0, smoothstep(0.0, px, l1));
  col *= mix(0.35, 1.0, smoothstep(0.0, 1.5 * px, l5));
  return mix(vec3(1.0), col, smoothstep(0.0, 1.5 * px, abs(d)));
}`;

// Вывод в задачах: r — расстояние со знаком (тест читает число точно, на экране отрицательное обрежется в 0),
// g — 1 внутри, b — полосы равного расстояния (чтобы на холсте было видно форму поля).
const SCENE_MAIN = `
void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  float d = scene(p);
  fragColor = vec4(d, d < 0.0 ? 1.0 : 0.0, 0.5 + 0.5 * cos(d * 60.0), 1.0);
}`;

// Модели фигур на JS для тестов (те же формулы) и сравнение картинки с моделью по всем пикселям.
const TESTS_PRELUDE = `
const N = 32;
const P = (x, y) => [(2 * x + 1) / N - 1, (2 * y + 1) / N - 1];   // центр пикселя (x, y) в координатах p
const len = (x, y) => Math.hypot(x, y);
const gmod = (x, y) => x - y * Math.floor(x / y);                  // mod из GLSL
const circ = (p, c, r) => len(p[0] - c[0], p[1] - c[1]) - r;
const box = (p, b) => {
  const qx = Math.abs(p[0]) - b[0], qy = Math.abs(p[1]) - b[1];
  return len(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
};
const rbox = (p, b, r) => box(p, [b[0] - r, b[1] - r]) - r;
const seg = (p, a, b) => {
  const pa = [p[0] - a[0], p[1] - a[1]], ba = [b[0] - a[0], b[1] - a[1]];
  const h = Math.min(1, Math.max(0, (pa[0] * ba[0] + pa[1] * ba[1]) / (ba[0] * ba[0] + ba[1] * ba[1])));
  return len(pa[0] - ba[0] * h, pa[1] - ba[1] * h);
};
const poly = (p, r, n) => {
  const an = 2 * Math.PI / n, b = gmod(Math.atan2(p[0], p[1]), an) - an / 2, l = len(p[0], p[1]);
  const ex = l * Math.cos(b) - r * Math.cos(an / 2), ey = Math.max(l * Math.abs(Math.sin(b)) - r * Math.sin(an / 2), 0);
  return len(ex, ey) * Math.sign(ex);
};
const star = (p, r, ri, n) => {
  const an = Math.PI / n, b = Math.abs(gmod(Math.atan2(p[0], p[1]) + an, 2 * an) - an), l = len(p[0], p[1]);
  const pa = [l * Math.sin(b), l * Math.cos(b) - r], ba = [ri * Math.sin(an), ri * Math.cos(an) - r];
  const h = Math.min(1, Math.max(0, (pa[0] * ba[0] + pa[1] * ba[1]) / (ba[0] * ba[0] + ba[1] * ba[1])));
  return len(pa[0] - ba[0] * h, pa[1] - ba[1] * h) * Math.sign(ba[0] * pa[1] - ba[1] * pa[0]);
};
const compare = (img, model) => {
  let worst = 0, where = '';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const err = Math.abs(img.px(x, y)[0] - model(P(x, y)));
    if (!(err <= worst)) { worst = err; where = x + ', ' + y + ': шейдер ' + img.px(x, y)[0].toFixed(3) + ', нужно ' + model(P(x, y)).toFixed(3); }
  }
  return { worst, where };
};`;

// ───────────────────────── песочницы ─────────────────────────

export const insideDemo = playground({
  id: 'glsl-sdf2d-inside-demo',
  title: 'Три способа описать круг: «внутри ли?», квадрат расстояния и расстояние — попробуйте нарисовать обводку',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uR;     // @range 0.15 0.6 0.2 0.01
uniform float uT;     // @range 0.005 0.1 0.03 0.005
uniform int uMode;    // @range 0 1 0 1
${FIELD}

void main() {
  ${P_LINE}
  // Три круга радиуса uR: слева, в центре, справа. q — координаты относительно центра своего круга.
  float col3 = floor((p.x + 1.8) / 1.2);            // 0, 1, 2 — номер трети холста
  vec2 q = p - vec2(-1.2 + 1.2 * col3, 0.0);
  vec3 color;

  if (col3 < 0.5) {
    // 1) «Внутри ли?» — ответ да/нет. Ни расстояния, ни обводки, ни мягкого края из него не получить.
    bool inside = length(q) < uR;
    color = inside ? vec3(0.9) : vec3(0.1);
  } else {
    // 2) Квадрат расстояния минус r²: знак верный (минус внутри), но число — не расстояние.
    // 3) Расстояние: length − r.
    float v = col3 < 1.5 ? dot(q, q) - uR * uR : length(q) - uR;
    if (uMode == 0) {
      // Обводка: красим, где |v| < uT. У «расстояния» кольцо толщиной 2·uT при любом радиусе,
      // у квадрата расстояния толщина зависит от радиуса — подвигайте uR.
      color = abs(v) < uT ? vec3(1.0, 0.6, 0.2) : vec3(0.1);
    } else {
      color = fieldColor(v, px);   // режим 1: само поле — сравните расстояние между линиями уровня
    }
  }
  fragColor = vec4(color, 1.0);
}
`,
});

export const circleDemo = playground({
  id: 'glsl-sdf2d-circle-demo',
  title: 'Поле расстояний круга: двигайте центр и радиус — линии уровня всегда идут через 0.1',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uCx;    // @range -1.2 1.2 0.3 0.01
uniform float uCy;    // @range -0.8 0.8 -0.1 0.01
uniform float uR;     // @range 0.05 0.9 0.5 0.01
${SD_CIRCLE}
${FIELD}

void main() {
  ${P_LINE}
  float d = sdCircle(p, vec2(uCx, uCy), uR);
  fragColor = vec4(fieldColor(d, px), 1.0);
}
`,
});

export const boxDemo = playground({
  id: 'glsl-sdf2d-box-demo',
  title: 'Прямоугольник: слева точная формула, справа «дешёвая» max(q.x, q.y) — смотрите на углы (режим: поле, обводка, свечение)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uBx;    // @range 0.1 0.7 0.45 0.01
uniform float uBy;    // @range 0.1 0.7 0.3 0.01
uniform int uMode;    // @range 0 2 0 1
uniform float uT;     // @range 0.01 0.25 0.1 0.01
${SD_BOX}
${FIELD}

// Дешёвый вариант: только «на сколько вышли за самую дальнюю сторону».
float sdBoxCheap(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return max(q.x, q.y);
}

void main() {
  ${P_LINE}
  bool left = p.x < 0.0;
  vec2 q = p - vec2(left ? -0.9 : 0.9, 0.0);         // центр левого и правого прямоугольника
  vec2 b = vec2(uBx, uBy);
  float d = left ? sdBox(q, b) : sdBoxCheap(q, b);

  vec3 color;
  if (uMode == 0) color = fieldColor(d, px);                                   // 0: поле
  else if (uMode == 1) color = abs(d) < uT ? vec3(1.0, 0.6, 0.2) : vec3(0.1);  // 1: толстая обводка |d| < uT
  else color = vec3(0.1) + vec3(1.0, 0.55, 0.2) * exp(-12.0 * max(d, 0.0) / (uT * 10.0)); // 2: свечение
  color *= smoothstep(0.0, 2.0 * px, abs(p.x));                               // тёмная черта посередине
  fragColor = vec4(color, 1.0);
}
`,
});

export const roundBoxDemo = playground({
  id: 'glsl-sdf2d-roundbox-demo',
  title: 'Скругление: sdBox(p, b − r) − r против «просто вычесть r» — пунктир показывает заданный размер b',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uR;     // @range 0 0.4 0.15 0.01
uniform int uMode;    // @range 0 1 0 1
${SD_BOX}
${FIELD}

void main() {
  ${P_LINE}
  vec2 b = vec2(0.8, 0.45);                          // какого размера хотим кнопку
  float d = uMode == 0
    ? sdBox(p, b - uR) - uR                          // 0: правильно — сначала уменьшить, потом раздуть
    : sdBox(p, b) - uR;                              // 1: только раздуть — кнопка растёт на r со всех сторон
  vec3 color = fieldColor(d, px);
  // Пунктир — контур прямоугольника b, в который кнопка должна вписаться.
  float frame = abs(sdBox(p, b));
  float dash = step(0.5, fract((p.x + p.y) * 8.0));
  color = mix(color, vec3(0.1), (1.0 - smoothstep(0.0, 1.5 * px, frame)) * dash);
  fragColor = vec4(color, 1.0);
}
`,
});

export const segmentDemo = playground({
  id: 'glsl-sdf2d-segment-demo',
  title: 'Отрезок и капсула: режим 1 красит долю h — видно три зоны (за концом a, вдоль, за концом b)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uBx;    // @range -1.6 1.6 0.9 0.01
uniform float uBy;    // @range -0.9 0.9 0.4 0.01
uniform float uThick; // @range 0 0.4 0.1 0.01
uniform int uMode;    // @range 0 1 0 1
${FIELD}

void main() {
  ${P_LINE}
  vec2 a = vec2(-0.8, -0.3);
  vec2 b = vec2(uBx, uBy);
  vec2 pa = p - a, ba = b - a;
  float hRaw = dot(pa, ba) / dot(ba, ba);              // проекция на ПРЯМУЮ: от −∞ до +∞
  float h = clamp(hRaw, 0.0, 1.0);                     // на ОТРЕЗОК: только 0..1
  float d = length(pa - ba * h) - uThick;

  vec3 color;
  if (uMode == 0) {
    color = fieldColor(d, px);                         // 0: поле капсулы
  } else {
    // 1: доля h цветом: синий — h = 0 (ближе всего конец a), красный — h = 1 (конец b), между — градиент.
    // Там, где h «упёрлось» в 0 или 1, цвет постоянный — это зоны концов, линии уровня там — дуги.
    color = mix(vec3(0.2, 0.4, 1.0), vec3(1.0, 0.3, 0.2), h);
    color *= 0.6 + 0.4 * step(0.0, hRaw) * step(hRaw, 1.0);   // зоны концов — темнее
    color = mix(color, vec3(1.0), 1.0 - smoothstep(0.0, 1.5 * px, abs(d)));
  }
  fragColor = vec4(color, 1.0);
}
`,
});

export const polygonDemo = playground({
  id: 'glsl-sdf2d-polygon-demo',
  title: 'Правильный многоугольник через «складывание» в сектор (режим: поле, секторы, сложенные координаты, дешёвая формула)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform int uN;       // @range 3 12 5 1
uniform float uR;     // @range 0.2 0.95 0.7 0.01
uniform int uMode;    // @range 0 3 0 1
${FIELD}

void main() {
  ${P_LINE}
  float an = 6.2831853 / float(uN);
  float a = atan(p.x, p.y);
  float b = mod(a, an) - 0.5 * an;
  vec2 q = length(p) * vec2(cos(b), abs(sin(b)));
  vec2 e = vec2(q.x - uR * cos(0.5 * an), max(q.y - uR * sin(0.5 * an), 0.0));
  float d = length(e) * sign(e.x);

  vec3 color;
  if (uMode == 0) {
    color = fieldColor(d, px);                                        // 0: точное поле
  } else if (uMode == 1) {
    // 1: номер сектора floor(a / an) — каждый сектор своим оттенком: у каждого «своя» сторона.
    float k = mod(floor(a / an), 3.0);
    color = fieldColor(d, px) * (k == 0.0 ? vec3(1.0) : k == 1.0 ? vec3(0.75, 0.9, 1.0) : vec3(1.0, 0.85, 0.75));
  } else if (uMode == 2) {
    // 2: шахматка в сложенных координатах q — во всех секторах одна и та же картинка (и отражена по |sin|).
    vec2 c = floor(q * 8.0);
    color = mix(vec3(0.15), vec3(0.85), mod(c.x + c.y, 2.0));
    color = mix(color, vec3(1.0, 0.5, 0.1), 1.0 - smoothstep(0.0, 1.5 * px, abs(d)));
  } else {
    // 3: дешёвая формула — только расстояние до прямой стороны. Внутри то же, снаружи у вершин занижает.
    color = fieldColor(q.x - uR * cos(0.5 * an), px);
  }
  fragColor = vec4(color, 1.0);
}
`,
});

export const starDemo = playground({
  id: 'glsl-sdf2d-star-demo',
  title: 'Звезда: лучи n, впадина ri; режим 1 показывает «половинки лучей» и ребро, до которого считается расстояние',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform int uN;       // @range 3 12 5 1
uniform float uR;     // @range 0.3 0.95 0.85 0.01
uniform float uRi;    // @range 0.05 0.95 0.38 0.01
uniform int uMode;    // @range 0 1 0 1
${SD_STAR}
${FIELD}

void main() {
  ${P_LINE}
  float d = sdStar(p, uR, min(uRi, uR), uN);
  vec3 color = fieldColor(d, px);
  if (uMode == 1) {
    // Границы «половинок»: каждая — от луча до впадины, угол an = π/n. Внутри половинки — одно ребро.
    float an = 3.14159265 / float(uN);
    float a = atan(p.x, p.y);
    float edge = abs(fract(a / an + 0.5) - 0.5) * an * length(p);   // расстояние до ближайшей границы половинки
    color = mix(color, vec3(0.1), (1.0 - smoothstep(0.0, 1.5 * px, edge)) * 0.8);
    // Многоугольник для сравнения: при ri = r·cos(π/n) звезда превращается в него.
    float rPoly = uR * cos(an);
    color = mix(color, vec3(0.2, 0.9, 0.4), (1.0 - smoothstep(0.0, 1.5 * px, abs(length(p) - rPoly))) * 0.7);
  }
  fragColor = vec4(color, 1.0);
}
`,
});

export const displayDemo = playground({
  id: 'glsl-sdf2d-display-demo',
  title: 'Одно d — пять картинок: step, smoothstep, обводка, полосы sin(d·k), всё вместе (режим и параметры)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform int uMode;    // @range 0 4 4 1
uniform float uW;     // @range 0.001 0.2 0.01 0.001
uniform float uT;     // @range 0.005 0.15 0.03 0.005
uniform float uK;     // @range 5 150 60 1
${SD_BOX}
${SD_ROUNDBOX}
${SD_STAR}

void main() {
  ${P_LINE}
  // Сцена: скруглённая плашка слева и звезда справа (объединение — min, подробно в уроке 08).
  float d = min(sdRoundBox(p - vec2(-0.8, 0.0), vec2(0.6, 0.4), 0.15), sdStar(p - vec2(0.85, 0.0), 0.7, 0.3, 5));
  vec3 bg = vec3(0.08, 0.09, 0.13);
  vec3 color;

  if (uMode == 0) {
    color = vec3(1.0 - step(0.0, d));                           // 0: заливка — жёсткий край
  } else if (uMode == 1) {
    color = vec3(1.0 - smoothstep(-uW, uW, d));                 // 1: мягкий край шириной 2·uW
  } else if (uMode == 2) {
    color = vec3(1.0 - smoothstep(-uW, uW, abs(d) - uT));       // 2: обводка: кольцо |d| < uT
  } else if (uMode == 3) {
    color = vec3(0.5 + 0.5 * sin(d * uK));                      // 3: полосы — линии равного расстояния
  } else {
    // 4: всё вместе: фон с полосами снаружи, заливка, обводка.
    color = bg + 0.04 * sin(d * uK) * step(0.0, d);
    color = mix(color, vec3(0.25, 0.55, 1.0), 1.0 - smoothstep(-uW, uW, d));
    color = mix(color, vec3(1.0, 0.75, 0.3), 1.0 - smoothstep(-uW, uW, abs(d) - uT));
  }
  fragColor = vec4(color, 1.0);
}
`,
});

export const aliasDemo = playground({
  id: 'glsl-sdf2d-alias-demo',
  title: 'Крупные пиксели: слева step (лесенка), справа smoothstep шириной в пиксель (наведите лупу на край)',
  env: 'glsl',
  pixels: [40, 20],
  aspect: 2,
  code: `
${HEAD}
uniform float uWpx;   // @range 0.25 4 1 0.25
${SD_CIRCLE}

void main() {
  ${P_LINE}
  bool left = p.x < 0.0;
  float d = sdCircle(p, vec2(left ? -1.0 : 1.0, 0.0), 0.75);
  float w = uWpx * 0.5 * px;   // полуширина перехода: uWpx пикселей на весь переход
  float v = left ? 1.0 - step(0.0, d) : 1.0 - smoothstep(-w, w, d);
  fragColor = vec4(vec3(v), 1.0);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const circleTask = exercise({
  id: 'glsl-sdf2d-circle',
  title: 'Круг со сдвинутым центром',
  level: 'J',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}

// Верни расстояние со знаком от точки p до круга с центром c и радиусом r.
// Сейчас функция считает, что центр всегда в нуле.
float sdCircle(vec2 p, vec2 c, float r) {
  return length(p) - r;
}

float scene(vec2 p) {
  return sdCircle(p, vec2(0.3, -0.2), 0.45);
}
${SCENE_MAIN}
`,
  solution: `
${HEAD}

float sdCircle(vec2 p, vec2 c, float r) {
  return length(p - c) - r;
}

float scene(vec2 p) {
  return sdCircle(p, vec2(0.3, -0.2), 0.45);
}
${SCENE_MAIN}
`,
  tests: `
${TESTS_PRELUDE}
const model = (p) => circ(p, [0.3, -0.2], 0.45);

it('в каждом пикселе r — расстояние со знаком до круга', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = compare(img, model);
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-3);
});
it('у центра круга d ≈ −r, в углу холста — положительное', async () => {
  const img = await render({ size: [N, N] });
  // пиксель (20, 12): p ≈ (0.281, −0.219) — почти центр (0.3, −0.2)
  expect(img.px(20, 12)[0], 'у центра круга').toBeLessThan(-0.4);
  expect(img.px(0, 31)[0], 'левый верхний угол').toBeGreaterThan(0.9);
});
`,
  hints: [
    'Расстояние от точки до центра — длина вектора «от центра к точке», то есть `p − c`.',
    'Граница — точки на расстоянии `r` от центра, значит, расстояние до границы — «до центра» минус `r`.',
    '`return length(p - c) - r;`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Вектор от центра к точке',
        text: 'Круг с центром в нуле: `length(p) − r`. Если центр в точке `c`, нужно расстояние не до нуля, а до `c`: это длина вектора `p − c`. Сдвиг фигуры в SDF всегда делается так: из координат вычитают точку, куда фигуру поставили.',
      },
      {
        title: 'Минус радиус',
        text: 'Пиксель `(20, 12)`: `p = (0.281, −0.219)`, `p − c = (−0.019, −0.019)`, длина `0.027`, минус `0.45` — `−0.423`: глубоко внутри, почти в центре. Угол `(0, 31)`: `p = (−0.969, 0.969)`, `p − c = (−1.269, 1.169)`, длина `1.725`, `d = 1.275` — снаружи.',
        code: `return length(p - c) - r;`,
      },
    ],
    mistakes: [
      '`length(p + c)` — круг уедет в точку `−c` (вниз-влево вместо вверх-вправо): сдвиг в SDF — вычитание.',
      '`length(p) - c` — вектор минус вектор даёт `vec2`, а функция возвращает `float`: ошибка компиляции.',
      '`length(p - c) < r` — это «внутри или нет» (`bool`), а нужно само расстояние.',
    ],
  },
});

export const boxBug = exercise({
  id: 'glsl-sdf2d-box-bug',
  title: 'Найди баг: у прямоугольника квадратное «свечение» в углах',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}

// Прямоугольник с центром в нуле, b — половинки сторон.
// Заливка выглядит правильно, но обводка и полосы вокруг углов — квадратные, а должны быть скруглёнными.
float sdBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return max(q.x, q.y);
}

float scene(vec2 p) {
  return sdBox(p, vec2(0.55, 0.35));
}
${SCENE_MAIN}
`,
  solution: `
${HEAD}

float sdBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

float scene(vec2 p) {
  return sdBox(p, vec2(0.55, 0.35));
}
${SCENE_MAIN}
`,
  tests: `
${TESTS_PRELUDE}
const B = [0.55, 0.35];
const model = (p) => box(p, B);

it('внутри и напротив сторон — верно (это было верно и до исправления)', async () => {
  const img = await render({ size: [N, N] });
  // (16, 16): p ≈ (0.03, 0.03), внутри; (31, 16): p ≈ (0.97, 0.03), напротив правой стороны
  expect(img.px(16, 16)[0]).toBeCloseTo(model(P(16, 16)), 3);
  expect(img.px(31, 16)[0]).toBeCloseTo(model(P(31, 16)), 3);
});
it('в зоне угла — расстояние до угла, а не до самой дальней стороны', async () => {
  const img = await render({ size: [N, N] });
  // (31, 31): p ≈ (0.97, 0.97), q = (0.42, 0.62) — до угла √(0.42² + 0.62²) ≈ 0.747, а max даёт 0.62
  expect(img.px(31, 31)[0], 'правый верхний угол холста').toBeCloseTo(model(P(31, 31)), 3);
});
it('во всех пикселях — точное расстояние', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = compare(img, model);
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-3);
});
`,
  hints: [
    'Посмотрите на точку напротив угла, где обе компоненты `q` положительны: ближайшая точка прямоугольника — сам угол. Какое до него расстояние?',
    'Снаружи в зоне угла расстояние — длина вектора `q`, в зоне стороны — одна положительная компонента. Обе ситуации даёт `length(max(q, 0.0))`.',
    'Внутри `length(max(q, 0.0)) = 0`, а нужно отрицательное: добавьте `min(max(q.x, q.y), 0.0)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Где `max` врёт',
        text: '`max(q.x, q.y)` — «на сколько вышли за самую дальнюю сторону». Напротив стороны это и есть расстояние, внутри — тоже (глубина до ближайшей стороны с минусом). Но в зоне угла обе компоненты `q` положительны, и ближайшая точка — угол: расстояние `√(q.x² + q.y²)`, а `max` берёт только большую компоненту. Пиксель `(31, 31)`: `q = (0.42, 0.62)`, нужно `0.747`, `max` даёт `0.62`.',
      },
      {
        title: 'Снаружи: длина выхода',
        text: '`max(q, 0.0)` обнуляет компоненты, по которым точка не вышла. В углу остаются обе — длина вектора до угла; у стороны остаётся одна — длина равна ей. Внутри обе обнулятся — длина 0.',
        code: `return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);`,
      },
      {
        title: 'Внутри: глубина',
        text: 'Внутри обе компоненты отрицательны, ближайшая сторона — та, у которой компонента ближе к нулю, то есть `max(q.x, q.y)`. `min(…, 0.0)` оставляет эту глубину внутри и даёт 0 снаружи, чтобы не испортить первое слагаемое.',
      },
    ],
    mistakes: [
      '`length(q)` без `max(q, 0.0)`: напротив стороны отрицательная компонента тоже попадёт в длину — расстояние завысится.',
      'Только `length(max(q, 0.0))`: внутри везде 0 — фигура «пустая», заливка `d < 0` пропадёт.',
      '`min(q.x, q.y)` вместо `max` во втором слагаемом: внутри возьмётся дальняя сторона.',
    ],
  },
});

export const roundBoxTask = exercise({
  id: 'glsl-sdf2d-roundbox',
  title: 'Скруглённый прямоугольник заданного размера',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
${SD_BOX}

// Скруглённый прямоугольник: b — половинки сторон ВМЕСТЕ со скруглением (кнопка должна поместиться
// ровно в прямоугольник b), r — радиус углов. Сейчас кнопка выходит за b на r со всех сторон.
float sdRoundBox(vec2 p, vec2 b, float r) {
  return sdBox(p, b) - r;
}

float scene(vec2 p) {
  return sdRoundBox(p, vec2(0.7, 0.45), 0.25);
}
${SCENE_MAIN}
`,
  solution: `
${HEAD}
${SD_BOX}

float sdRoundBox(vec2 p, vec2 b, float r) {
  return sdBox(p, b - r) - r;
}

float scene(vec2 p) {
  return sdRoundBox(p, vec2(0.7, 0.45), 0.25);
}
${SCENE_MAIN}
`,
  tests: `
${TESTS_PRELUDE}
const model = (p) => rbox(p, [0.7, 0.45], 0.25);

it('кнопка помещается в прямоугольник b: напротив правой стороны d = |x| − 0.7', async () => {
  const img = await render({ size: [N, N] });
  // (27, 16): p ≈ (0.72, 0.03) — сразу за правой стороной, до неё ≈ 0.019
  expect(img.px(27, 16)[0], 'правая сторона должна быть на x = 0.7').toBeCloseTo(model(P(27, 16)), 3);
  expect(img.px(27, 16)[1], 'точка за правой стороной — снаружи').toBe(0);
});
it('угол скруглён радиусом 0.25', async () => {
  const img = await render({ size: [N, N] });
  // (26, 22): p ≈ (0.66, 0.41) — в квадрате b, но за дугой угла
  expect(img.px(26, 22)[0]).toBeCloseTo(model(P(26, 22)), 3);
  expect(img.px(26, 22)[1], 'за скруглением — снаружи').toBe(0);
});
it('во всех пикселях — точное расстояние', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = compare(img, model);
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-3);
});
`,
  hints: [
    '`− r` «раздувает» любую фигуру на `r`: граница сдвигается наружу, углы становятся дугами радиуса `r`. Поэтому сначала нужна фигура поменьше.',
    'На сколько меньше? Чтобы после раздувания на `r` сторона оказалась на `b`, до раздувания она должна быть на `b − r`.',
    '`return sdBox(p, b - r) - r;`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что делает `− r`',
        text: '`d − r` равно нулю там, где `d = r`, то есть на линии уровня `r` исходного поля. Линия уровня прямоугольника — это прямые напротив сторон и дуги радиуса `r` у углов: скруглённый прямоугольник. Но он на `r` больше исходного со всех сторон.',
      },
      {
        title: 'Сначала уменьшить',
        text: 'Берём прямоугольник с половинками `b − r = (0.45, 0.2)`, его линия уровня `0.25` проходит на `0.45 + 0.25 = 0.7` по x и `0.2 + 0.25 = 0.45` по y — ровно `b`.',
        code: `return sdBox(p, b - r) - r;`,
      },
      {
        title: 'Проверка на пикселе',
        text: '`(27, 16)`: `p = (0.719, 0.031)`; `q = abs(p) − (0.45, 0.2) = (0.269, −0.169)`; снаружи только по x: `0.269`; минус `0.25` — `0.019`. Это и есть расстояние до правой стороны `x = 0.7`.',
      },
    ],
    mistakes: [
      '`sdBox(p, b) - r` (как в заготовке) — кнопка больше на `r`: «плывёт» вёрстка, кнопка не помещается в отведённое место.',
      '`sdBox(p, b - r)` без `− r` — прямоугольник с острыми углами и меньше нужного.',
      '`sdBox(p, b) + r` — фигура уменьшится, а углы останутся острыми: `+ r` сдвигает границу внутрь, а линии уровня внутри прямоугольника — прямоугольники без скруглений.',
    ],
  },
});

export const segmentTask = exercise({
  id: 'glsl-sdf2d-segment',
  title: 'Капсула: расстояние до отрезка',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}

// Расстояние от p до отрезка от a до b (толщина 0).
// План: 1) pa = p − a, ba = b − a; 2) доля пути h ближайшей точки: проекция pa на ba, зажатая в 0..1;
// 3) ответ — длина от p до точки a + ba·h. Сейчас считается только расстояние до конца a.
float sdSegment(vec2 p, vec2 a, vec2 b) {
  return length(p - a);
}

float scene(vec2 p) {
  return sdSegment(p, vec2(-0.5, -0.3), vec2(0.4, 0.5)) - 0.15;   // капсула толщиной 0.15
}
${SCENE_MAIN}
`,
  solution: `
${HEAD}

float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h);
}

float scene(vec2 p) {
  return sdSegment(p, vec2(-0.5, -0.3), vec2(0.4, 0.5)) - 0.15;
}
${SCENE_MAIN}
`,
  tests: `
${TESTS_PRELUDE}
const A = [-0.5, -0.3], B = [0.4, 0.5];
const model = (p) => seg(p, A, B) - 0.15;

it('сбоку от середины отрезка — расстояние по перпендикуляру', async () => {
  const img = await render({ size: [N, N] });
  // (20, 10): p ≈ (0.28, −0.34) — справа-снизу от середины
  expect(img.px(20, 10)[0]).toBeCloseTo(model(P(20, 10)), 3);
});
it('за концами — расстояние до конца (h зажата в 0..1)', async () => {
  const img = await render({ size: [N, N] });
  // (0, 0): p ≈ (−0.97, −0.97) — за концом a; (31, 31): p ≈ (0.97, 0.97) — за концом b
  expect(img.px(0, 0)[0], 'за концом a').toBeCloseTo(model(P(0, 0)), 3);
  expect(img.px(31, 31)[0], 'за концом b').toBeCloseTo(model(P(31, 31)), 3);
});
it('во всех пикселях — точное расстояние', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = compare(img, model);
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-3);
});
`,
  hints: [
    'Точка отрезка: `a + ba·h`, где `h` от 0 (в `a`) до 1 (в `b`). Ближайшая к `p` — где вектор от неё до `p` перпендикулярен отрезку.',
    'Из перпендикулярности: `h = dot(pa, ba) / dot(ba, ba)` — проекция на прямую. Но прямая бесконечна, а отрезок — нет: `clamp(h, 0.0, 1.0)`.',
    '`vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * h);`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Проекция на прямую',
        text: 'Точки прямой через `a` и `b`: `a + ba·h`. Вектор от такой точки до `p`: `pa − ba·h`. Ближайшая — где он перпендикулярен `ba`: `dot(pa − ba·h, ba) = 0` → `h = dot(pa, ba) / dot(ba, ba)`.',
      },
      {
        title: 'Зажать в отрезок',
        text: 'Если `h < 0`, проекция легла за концом `a` — ближайшая точка отрезка сам `a`; если `h > 1` — `b`. `clamp(h, 0.0, 1.0)` делает ровно это. Угол холста `(0, 0)`: `pa = (−0.47, −0.67)`, `ba = (0.9, 0.8)`, `dot = −0.957`, `h = −0.66` → 0, расстояние до `a` `0.818`, минус толщина — `0.668`.',
        code: `vec2 pa = p - a, ba = b - a;
float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
return length(pa - ba * h);`,
      },
    ],
    mistakes: [
      'Без `clamp` — расстояние до бесконечной прямой: капсула превратится в полосу через весь холст.',
      '`dot(pa, ba) / length(ba)` — это длина проекции в единицах, а не доля: `h` получится в `|ba|` раз больше.',
      '`length(pa - ba) * h` — длина считается не от той точки; нужна точка `a + ba·h`, то есть вектор `pa − ba·h`.',
    ],
  },
});

export const polygonTask = exercise({
  id: 'glsl-sdf2d-polygon',
  title: 'Правильный многоугольник: сложить в сектор',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
uniform int uN;   // @range 3 10 6 1

// Правильный n-угольник: r — расстояние от центра до вершины, вершина вверху.
// Угол сектора и угол точки уже посчитаны. Допиши: 1) угол b от середины «своей» стороны (mod);
// 2) точку q = length(p) · (cos b, |sin b|); 3) расстояние до отрезка-стороны x = r·cos(an/2), |y| ≤ r·sin(an/2).
// Сейчас вместо многоугольника — описанная окружность.
float sdPolygon(vec2 p, float r, int n) {
  float an = 6.2831853 / float(n);
  float a = atan(p.x, p.y);
  return length(p) - r;
}

float scene(vec2 p) {
  return sdPolygon(p, 0.75, uN);
}
${SCENE_MAIN}
`,
  solution: `
${HEAD}
uniform int uN;   // @range 3 10 6 1

float sdPolygon(vec2 p, float r, int n) {
  float an = 6.2831853 / float(n);
  float a = atan(p.x, p.y);
  float b = mod(a, an) - 0.5 * an;
  vec2 q = length(p) * vec2(cos(b), abs(sin(b)));
  vec2 e = vec2(q.x - r * cos(0.5 * an), max(q.y - r * sin(0.5 * an), 0.0));
  return length(e) * sign(e.x);
}

float scene(vec2 p) {
  return sdPolygon(p, 0.75, uN);
}
${SCENE_MAIN}
`,
  tests: `
${TESTS_PRELUDE}
for (const n of [6, 3, 5]) {
  it('n = ' + n + ': во всех пикселях — точное расстояние', async () => {
    const img = await render({ size: [N, N], uniforms: { uN: n } });
    const { worst, where } = compare(img, (p) => poly(p, 0.75, n));
    expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-3);
  });
}
it('шестиугольник: точка напротив стороны снаружи', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 6 } });
  // (31, 16): p ≈ (0.97, 0.03) — справа; у шестиугольника с вершиной вверху справа сторона на x = 0.75·cos 30° ≈ 0.65
  expect(img.px(31, 16)[0]).toBeCloseTo(poly(P(31, 16), 0.75, 6), 3);
  expect(img.px(31, 16)[0], 'это расстояние до стороны, а не до окружности').toBeGreaterThan(0.3);
});
`,
  hints: [
    '`mod(a, an)` — угол внутри своего сектора, от 0 до `an`. Середина стороны сектора — на `an / 2`, значит, угол от неё: `mod(a, an) − 0.5 * an`.',
    'Если «повернуть» точку так, чтобы её сектор смотрел вдоль оси x, её координаты — `length(p) · (cos b, sin b)`; `abs` у синуса складывает две половины сектора в одну.',
    'Сторона в этих координатах — вертикальный отрезок `x = ap`, `|y| ≤ h`. Расстояние до него: `vec2 e = vec2(q.x − ap, max(q.y − h, 0.0)); return length(e) * sign(e.x);`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Угол от своей стороны',
        text: 'Секторы по `an = 2π/n` начинаются с вершины вверху (`a = 0`). Середина стороны — на `an/2` от начала сектора. `mod(a, an)` даёт угол внутри сектора (для отрицательных `a` тоже от 0 до `an`, урок 03), минус `an/2` — угол от середины стороны.',
        code: `float b = mod(a, an) - 0.5 * an;`,
      },
      {
        title: 'Повернуть к стороне',
        text: 'Расстояние не меняется при повороте. Поворачиваем точку так, чтобы середина её стороны оказалась на оси x: координаты — `length(p) · (cos b, sin b)`. Сторона симметрична, поэтому `abs(sin b)`: обе половины сектора считаются одинаково.',
        code: `vec2 q = length(p) * vec2(cos(b), abs(sin(b)));`,
      },
      {
        title: 'Расстояние до стороны-отрезка',
        text: 'Сторона — отрезок `x = r·cos(an/2)` (апофема), `|y| ≤ r·sin(an/2)` (половина стороны). Если `q.y` в пределах — расстояние `q.x − ap`; если за концом — до вершины, `length(q.x − ap, q.y − h)`. Обе ветки — одна формула с `max`, знак берём от `q.x − ap`.',
        code: `vec2 e = vec2(q.x - r * cos(0.5 * an), max(q.y - r * sin(0.5 * an), 0.0));
return length(e) * sign(e.x);`,
      },
    ],
    mistakes: [
      'Без `− 0.5 * an`: углы считаются от вершины, а не от середины стороны — многоугольник повернётся на полсектора и поле будет неверным.',
      'Без `abs(sin(b))`: у половины сектора `q.y` отрицательно, `max(q.y − h, 0)` всегда 0 — у вершин с одной стороны расстояние занизится.',
      'Вернуть только `q.x − ap` — внутри и напротив сторон верно, но снаружи у вершин занижает (это «дешёвая» формула из песочницы).',
    ],
  },
});

export const starTask = exercise({
  id: 'glsl-sdf2d-star',
  title: 'Звезда: половинка луча и расстояние до ребра со знаком',
  level: 'S',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
uniform int uN;     // @range 3 10 5 1
uniform float uRi;  // @range 0.1 0.85 0.35 0.01

// Звезда: n лучей, r — до кончика (верхний — на оси y), ri — до впадины.
// Сложи точку в «половинку луча» (от кончика до соседней впадины, угол an = π/n), найди расстояние
// до ребра «кончик (0, r) → впадина ri·(sin an, cos an)» и знак: внутри — по ту же сторону ребра, что центр.
// Сейчас вместо звезды — круг радиуса r.
float sdStar(vec2 p, float r, float ri, int n) {
  float an = 3.14159265 / float(n);
  float a = atan(p.x, p.y);
  return length(p) - r;
}

float scene(vec2 p) {
  return sdStar(p, 0.85, uRi, uN);
}
${SCENE_MAIN}
`,
  solution: `
${HEAD}
uniform int uN;     // @range 3 10 5 1
uniform float uRi;  // @range 0.1 0.85 0.35 0.01

float sdStar(vec2 p, float r, float ri, int n) {
  float an = 3.14159265 / float(n);
  float a = atan(p.x, p.y);
  float b = abs(mod(a + an, 2.0 * an) - an);
  vec2 q = length(p) * vec2(sin(b), cos(b));
  vec2 pa = q - vec2(0.0, r);
  vec2 ba = ri * vec2(sin(an), cos(an)) - vec2(0.0, r);
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  float s = sign(ba.x * pa.y - ba.y * pa.x);
  return length(pa - ba * h) * s;
}

float scene(vec2 p) {
  return sdStar(p, 0.85, uRi, uN);
}
${SCENE_MAIN}
`,
  tests: `
${TESTS_PRELUDE}
const cases = [[5, 0.35], [3, 0.2], [7, 0.55]];
for (const [n, ri] of cases) {
  it('n = ' + n + ', ri = ' + ri + ': во всех пикселях — точное расстояние', async () => {
    const img = await render({ size: [N, N], uniforms: { uN: n, uRi: ri } });
    const { worst, where } = compare(img, (p) => star(p, 0.85, ri, n));
    expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-3);
  });
}
it('знак: у центра и в луче — внутри, во впадине между лучами — снаружи', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 5, uRi: 0.35 } });
  expect(img.px(16, 16)[1], 'у центра').toBe(1);
  expect(img.px(16, 25)[1], 'в верхнем луче, p ≈ (0.03, 0.66)').toBe(1);
  // (21, 21): p ≈ (0.34, 0.34) — между верхним и правым лучом, дальше впадины
  expect(img.px(21, 21)[1], 'между лучами').toBe(0);
});
it('при ri = r·cos(π/n) звезда — правильный многоугольник', async () => {
  const ri = 0.85 * Math.cos(Math.PI / 6);
  const img = await render({ size: [N, N], uniforms: { uN: 6, uRi: ri } });
  const { worst, where } = compare(img, (p) => poly(p, 0.85, 6));
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-3);
});
`,
  hints: [
    'Сложение: `mod(a + an, 2.0 * an) − an` — угол от ближайшего луча, от `−an` до `an`; `abs` складывает две половинки луча в одну: `b` от 0 (на луче) до `an` (во впадине).',
    'В половинке — одно ребро от кончика `(0, r)` до впадины `ri·(sin an, cos an)`. Точка: `q = length(p) · (sin b, cos b)`. Расстояние до ребра — как до отрезка (`clamp` проекции).',
    'Знак — по векторному произведению `ba.x·pa.y − ba.y·pa.x` (pa — от кончика к точке, ba — от кончика к впадине): у центра оно отрицательно, значит, внутри — минус. Итог: `length(pa − ba·h) * sign(...)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Сложить в половинку луча',
        text: 'У звезды `2n` одинаковых кусков: от каждого луча до соседней впадины и обратно, по углу `an = π/n`. `mod(a + an, 2.0 * an) − an` — угол от ближайшего луча (от `−an` до `an`), `abs` отражает вторую половинку на первую. Поворачиваем точку так, чтобы луч смотрел вверх: `q = length(p) · (sin b, cos b)`.',
        code: `float b = abs(mod(a + an, 2.0 * an) - an);
vec2 q = length(p) * vec2(sin(b), cos(b));`,
      },
      {
        title: 'Расстояние до ребра',
        text: 'В половинке граница звезды — одно ребро: от кончика `(0, r)` до впадины `ri·(sin an, cos an)`. Расстояние до него — как до отрезка из задачи про капсулу.',
        code: `vec2 pa = q - vec2(0.0, r);
vec2 ba = ri * vec2(sin(an), cos(an)) - vec2(0.0, r);
float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);`,
      },
      {
        title: 'Знак: с какой стороны ребра',
        text: '`ba.x·pa.y − ba.y·pa.x` — «векторное произведение» в 2D: его знак говорит, слева или справа от направления `ba` лежит точка. Для центра `(0, 0)`: `pa = (0, −r)`, получается `−r·ri·sin(an) < 0`. Значит, отрицательно — со стороны центра, внутри.',
        code: `float s = sign(ba.x * pa.y - ba.y * pa.x);
return length(pa - ba * h) * s;`,
      },
    ],
    mistakes: [
      'Без `abs` у угла: во второй половинке луча точка «видит» ребро зеркально не той стороной — звезда кривая и несимметричная.',
      '`mod(a, 2.0 * an)` без сдвига на `an`: лучи повернутся на пол-луча — вверху окажется впадина.',
      'Знак от `length(p) < …` (сравнение с окружностью): у ребра между кончиком и впадиной ни одна окружность не совпадает с границей — знак будет неверным в половине пикселей.',
    ],
  },
});

const DISPLAY_LIB = `
${SD_BOX}
${SD_ROUNDBOX}`;

export const displayTask = exercise({
  id: 'glsl-sdf2d-display',
  title: 'Плашка с кольцом фокуса: мягкий край и обводка с отступом',
  level: 'M',
  env: 'glsl',
  pixels: [64, 64],
  aspect: 1,
  starter: `
${HEAD}
${DISPLAY_LIB}

const vec3 BG = vec3(0.08, 0.09, 0.13);    // фон
const vec3 FILL = vec3(0.25, 0.55, 1.0);   // заливка плашки
const vec3 RING = vec3(1.0, 0.75, 0.3);    // кольцо фокуса
const float W = 0.02;                       // полуширина мягкого перехода
const float G = 0.15;                       // на каком расстоянии от плашки проходит середина кольца
const float T = 0.04;                       // полутолщина кольца

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  float d = sdRoundBox(p, vec2(0.6, 0.4), 0.2);
  // 1) Заливка FILL с мягким краем шириной 2·W вокруг d = 0 (сейчас край жёсткий).
  // 2) Кольцо фокуса RING снаружи плашки: середина кольца — там, где d = G, толщина 2·T, край тоже мягкий.
  //    Между плашкой и кольцом остаётся полоска фона — как outline-offset в CSS.
  vec3 col = d < 0.0 ? FILL : BG;
  fragColor = vec4(col, 1.0);
}
`,
  solution: `
${HEAD}
${DISPLAY_LIB}

const vec3 BG = vec3(0.08, 0.09, 0.13);
const vec3 FILL = vec3(0.25, 0.55, 1.0);
const vec3 RING = vec3(1.0, 0.75, 0.3);
const float W = 0.02;
const float G = 0.15;
const float T = 0.04;

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  float d = sdRoundBox(p, vec2(0.6, 0.4), 0.2);
  vec3 col = mix(BG, FILL, 1.0 - smoothstep(-W, W, d));
  col = mix(col, RING, 1.0 - smoothstep(-W, W, abs(d - G) - T));
  fragColor = vec4(col, 1.0);
}
`,
  tests: `
${TESTS_PRELUDE}
const M = 64;
const Q = (x, y) => [(2 * x + 1) / M - 1, (2 * y + 1) / M - 1];   // центр пикселя холста 64×64
const BG = [0.08, 0.09, 0.13], FILL = [0.25, 0.55, 1.0], RING = [1.0, 0.75, 0.3], W = 0.02, G = 0.15, T = 0.04;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mixv = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const sd = (p) => rbox(p, [0.6, 0.4], 0.2);
const model = (p) => {
  const d = sd(p);
  const c = mixv(BG, FILL, 1 - ss(-W, W, d));
  return mixv(c, RING, 1 - ss(-W, W, Math.abs(d - G) - T));
};
const near = (got, want) => Math.max(...want.map((v, i) => Math.abs(got[i] - v)));
// первый пиксель строки y = 32 справа от центра, у которого d больше заданного
const rightOf = (dmin) => { for (let x = 32; x < M; x++) if (sd(Q(x, 32)) > dmin) return x; return M - 1; };

it('в центре — заливка, в углу холста — фон', async () => {
  const img = await render({ size: [M, M] });
  expect(near(img.px(32, 32), FILL), 'центр: FILL').toBeLessThan(1e-3);
  expect(near(img.px(0, 0), BG), 'угол: BG').toBeLessThan(1e-3);
});
it('край заливки мягкий: у границы — цвет между FILL и BG, как у smoothstep(−W, W, d)', async () => {
  const img = await render({ size: [M, M] });
  const x = rightOf(-W);   // первый пиксель с d > −W — внутри перехода
  const got = img.px(x, 32), want = model(Q(x, 32));
  expect(near(got, want), 'пиксель (' + x + ', 32), d = ' + sd(Q(x, 32)).toFixed(3) + ': нужно ' + want.map((v) => v.toFixed(2)).join(', ')).toBeLessThan(2e-3);
});
it('между плашкой и кольцом — полоска фона, на d ≈ G — кольцо', async () => {
  const img = await render({ size: [M, M] });
  const gap = rightOf(0.05), ring = rightOf(G - 0.01);
  expect(near(img.px(gap, 32), BG), 'зазор, d = ' + sd(Q(gap, 32)).toFixed(3)).toBeLessThan(0.02);
  expect(near(img.px(ring, 32), RING), 'кольцо, d = ' + sd(Q(ring, 32)).toFixed(3)).toBeLessThan(0.02);
});
it('во всех пикселях цвет как у мягких переходов smoothstep(−W, W, …)', async () => {
  const img = await render({ size: [M, M] });
  let worst = 0, where = '';
  for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
    const e = near(img.px(x, y), model(Q(x, y)));
    if (e > worst) { worst = e; where = x + ', ' + y; }
  }
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(2e-3);
});
`,
  hints: [
    'Мягкий край: доля заливки `1.0 − smoothstep(−W, W, d)` — 1 глубоко внутри, 0 снаружи, 0.5 ровно на границе. Смешать: `mix(BG, FILL, доля)`.',
    'Кольцо — тоже фигура со своей SDF. Обводка по границе — `abs(d) − T`; кольцо, сдвинутое наружу на `G`, — `abs(d − G) − T`: оно отрицательно там, где `|d − G| < T`.',
    '`col = mix(BG, FILL, 1.0 - smoothstep(-W, W, d)); col = mix(col, RING, 1.0 - smoothstep(-W, W, abs(d - G) - T));`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Заливка с мягким краем',
        text: '`smoothstep(−W, W, d)` плавно растёт от 0 до 1, когда `d` проходит от `−W` до `W`. `1 −` переворачивает: внутри 1, снаружи 0. На границе (d = 0) — ровно 0.5, так что граница фигуры не сдвигается.',
        code: `vec3 col = mix(BG, FILL, 1.0 - smoothstep(-W, W, d));`,
      },
      {
        title: 'Кольцо — ещё одна SDF',
        text: '`d − G` — плашка, раздутая на `G` (её граница проходит на расстоянии `G` от плашки). `abs(d − G)` — расстояние до этой линии без знака, `abs(d − G) − T` — кольцо толщиной `2T` вокруг неё: от `d = 0.11` до `d = 0.19`. Между `d = 0.02` и `0.09` остаётся фон.',
        code: `col = mix(col, RING, 1.0 - smoothstep(-W, W, abs(d - G) - T));`,
      },
    ],
    mistakes: [
      '`smoothstep(0.0, W, d)` — половина значения на `d = W/2`: плашка «раздуется» на `W/2`, а внутренняя половина края станет жёсткой.',
      '`abs(d) − T` — обводка по самой границе, без отступа: закроет край заливки.',
      '`abs(d) − G` — кольцо от `−G` до `G`: толстая обводка поверх плашки вместо кольца с зазором.',
    ],
  },
});

const PLAY_LIB = `
${SD_BOX}
${SD_ROUNDBOX}
${SD_POLYGON}`;

const PLAY_SOLUTION = `
${HEAD}
${PLAY_LIB}

const vec3 BG = vec3(0.08, 0.09, 0.13);
const vec3 ACCENT = vec3(0.95, 0.35, 0.25);
const float W = 0.02;

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  float button = sdRoundBox(p, vec2(0.75), 0.25);
  vec2 t = p - vec2(0.05, 0.0);                       // центр треугольника
  float tri = sdPolygon(vec2(-t.y, t.x), 0.38, 3);    // поворот на 90°: вершина «вверху» смотрит вправо
  vec3 col = mix(BG, ACCENT, 1.0 - smoothstep(-W, W, button));
  col = mix(col, vec3(1.0), 1.0 - smoothstep(-W, W, tri));
  fragColor = vec4(col, 1.0);
}
`;

export const playIcon = exercise({
  id: 'glsl-sdf2d-play-icon',
  title: 'Кнопка «play» из двух SDF',
  level: 'S',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
${PLAY_LIB}

const vec3 BG = vec3(0.08, 0.09, 0.13);
const vec3 ACCENT = vec3(0.95, 0.35, 0.25);
const float W = 0.02;   // полуширина мягкого края

// Кнопка: скруглённый квадрат (половинки 0.75, скругление 0.25) цвета ACCENT, на нём белый правильный
// треугольник (r = 0.38) остриём ВПРАВО, центр треугольника — в точке (0.05, 0.0). Снаружи — BG.
// Оба края мягкие, как в прошлой задаче. sdPolygon рисует вершину вверху — треугольник нужно повернуть.
void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  fragColor = vec4(BG, 1.0);
}
`,
  solution: PLAY_SOLUTION,
  tests: `
${TESTS_PRELUDE}
const BG = [0.08, 0.09, 0.13], ACCENT = [0.95, 0.35, 0.25], WHITE = [1, 1, 1];
const REF_SRC = ${JSON.stringify(PLAY_SOLUTION)};
const near = (got, want) => Math.max(...want.map((v, i) => Math.abs(got[i] - v)));
// пиксель, центр которого ближе всего к точке p
const at = (img, p) => img.px(Math.round((p[0] + 1) * N / 2 - 0.5), Math.round((p[1] + 1) * N / 2 - 0.5));

it('фон снаружи кнопки, в том числе за скруглённым углом', async () => {
  const img = await render({ size: [N, N] });
  expect(near(img.px(0, 16), BG), 'слева от кнопки').toBeLessThan(1e-3);
  // (27, 27): p ≈ (0.72, 0.72) — внутри квадрата 0.75, но за дугой скругления радиуса 0.25
  expect(near(img.px(27, 27), BG), 'за скруглённым углом, p ≈ (0.72, 0.72)').toBeLessThan(1e-3);
});
it('кнопка цвета ACCENT, у центра — белый треугольник', async () => {
  const img = await render({ size: [N, N] });
  expect(near(at(img, [-0.5, 0.5]), ACCENT), 'левый верх кнопки').toBeLessThan(1e-3);
  expect(near(at(img, [0.0, -0.55]), ACCENT), 'низ кнопки').toBeLessThan(1e-3);
  expect(near(at(img, [0.0, 0.0]), WHITE), 'у центра — треугольник').toBeLessThan(1e-3);
});
it('треугольник смотрит вправо, размеры и мягкие края — как у эталона', async () => {
  const o = { size: [64, 64] };
  const mine = await render(o);
  const dRight = diff(mine, await renderSource(REF_SRC, o));
  const dLeft = diff(mine, await renderSource(REF_SRC.replace('vec2(-t.y, t.x)', 'vec2(t.y, -t.x)'), o));
  const dUp = diff(mine, await renderSource(REF_SRC.replace('vec2(-t.y, t.x)', 't'), o));
  if (dLeft < dRight) throw new Error('треугольник смотрит влево — поверните точку в другую сторону');
  if (dUp < dRight) throw new Error('треугольник смотрит вверх — его нужно повернуть');
  expect(dRight, 'отличие от эталона').toBeLessThan(1e-3);
});
it('центр треугольника в (0.05, 0), r = 0.38: левая сторона на x ≈ −0.14, острие на x ≈ 0.43', async () => {
  const img = await render({ size: [64, 64] });
  // (26, 32): p ≈ (−0.17, 0.02) — сразу слева от левой стороны; (46, 32): p ≈ (0.45, 0.02) — сразу за острием
  expect(near(img.px(26, 32), ACCENT), 'слева от треугольника, p ≈ (−0.17, 0.02): центр не сдвинут на 0.05?').toBeLessThan(0.02);
  expect(near(img.px(46, 32), ACCENT), 'за острием, p ≈ (0.45, 0.02): треугольник больше r = 0.38?').toBeLessThan(0.02);
  expect(near(img.px(43, 32), WHITE), 'перед острием, p ≈ (0.36, 0.02)').toBeLessThan(0.02);
});
`,
  hints: [
    'Две фигуры — два расстояния: `sdRoundBox(p, vec2(0.75), 0.25)` и треугольник `sdPolygon(…, 0.38, 3)`. Цвет — два слоя `mix`, как в прошлой задаче.',
    'Сдвиг: координаты относительно центра треугольника — `t = p − vec2(0.05, 0.0)`. Поворот: если фигура рисуется вершиной вверх, а нужно вправо, подставьте точку, повёрнутую в обратную сторону — на +90°: `(x, y) → (−y, x)`.',
    '`float tri = sdPolygon(vec2(-t.y, t.x), 0.38, 3);` — проверьте: точка справа `(0.38, 0)` превращается в `(0, 0.38)`, то есть в верхнюю вершину.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Кнопка',
        text: 'Скруглённый квадрат из урока: `sdRoundBox(p, vec2(0.75), 0.25)`. Заливка с мягким краем: `mix(BG, ACCENT, 1 − smoothstep(−W, W, button))`.',
        code: `float button = sdRoundBox(p, vec2(0.75), 0.25);
vec3 col = mix(BG, ACCENT, 1.0 - smoothstep(-W, W, button));`,
      },
      {
        title: 'Повернуть треугольник',
        text: 'SDF фигуры, повёрнутой на угол θ, — это исходная SDF от точки, повёрнутой на −θ. Нам нужно повернуть треугольник на −90° (вершина сверху → справа), значит, точку — на +90°: `(x, y) → (−y, x)`. Проверка: `(0.38, 0)` → `(0, 0.38)` — верхняя вершина. Подробно о поворотах — урок 09.',
        code: `vec2 t = p - vec2(0.05, 0.0);
float tri = sdPolygon(vec2(-t.y, t.x), 0.38, 3);`,
      },
      {
        title: 'Слой поверх',
        text: 'Белый треугольник поверх кнопки: ещё один `mix` с той же мягкостью.',
        code: `col = mix(col, vec3(1.0), 1.0 - smoothstep(-W, W, tri));`,
      },
    ],
    mistakes: [
      '`vec2(t.y, -t.x)` — поворот на −90°: треугольник смотрит влево.',
      'Сдвиг после поворота (`sdPolygon(vec2(-p.y, p.x) - vec2(0.05, 0.0), …)`) — центр уедет вверх, а не вправо: сдвиг тоже повернётся.',
      'Треугольник `sdPolygon(p, …)` без поворота — остриё вверх.',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const distanceQuiz = quiz({
  id: 'glsl-sdf2d-distance-quiz',
  level: 'J',
  question: 'Круг радиуса 0.25 с центром в нуле можно описать и через `dot(p, p) − 0.0625` (0.0625 = 0.25²): знак тот же, что у `length(p) − 0.25`. Что пойдёт не так, если рисовать через него обводку `abs(v) < 0.02`?',
  options: [
    { text: 'Толщина кольца будет зависеть от радиуса: это не расстояние', correct: true, explain: '`dot(p, p) − r² = (|p| − r)(|p| + r)`: у границы это расстояние, умноженное примерно на `2r`. Условие `|v| < 0.02` даёт кольцо `|расстояние| < 0.02 / (2r)`: при r = 0.25 — 0.04, вдвое толще, чем у `length(p) − r`; при r = 2 — 0.005, вчетверо тоньше. Совпадает только при r = 0.5.' },
    { text: 'Ничего: знак правильный — значит, и обводка правильная', explain: 'Для заливки хватает знака, для обводки, мягкого края и свечения нужно само расстояние.' },
    { text: 'Кольцо пропадёт: `dot(p, p)` всегда положительно', explain: '`dot(p, p)` положителен, но минус `0.0625` делает значение отрицательным внутри.' },
    { text: 'Ошибка компиляции: `dot` нельзя вычитать из числа', explain: '`dot` возвращает `float`, вычитание числа из числа допустимо.' },
  ],
});

export const boxQuiz = quiz({
  id: 'glsl-sdf2d-box-quiz',
  level: 'M',
  question: 'Прямоугольник с половинками сторон `b = (0.5, 0.3)`. Чему равно расстояние со знаком в точке `p = (−0.9, 0.7)`?',
  options: [
    { text: '`√0.32 ≈ 0.566`', correct: true, explain: '`abs(p) = (0.9, 0.7)`, `q = abs(p) − b = (0.4, 0.4)`: обе компоненты положительны — зона угла, ближе всего угол `(−0.5, 0.3)`. Расстояние `√(0.16 + 0.16) ≈ 0.566`. Минус у x ничего не меняет: прямоугольник симметричен.' },
    { text: '`0.4`', explain: 'Это `max(q.x, q.y)` — расстояние до прямой стороны. В зоне угла ближайшая точка — угол, до него дальше.' },
    { text: '`0.8`', explain: 'Это сумма компонент `q.x + q.y` — путь «по клеткам», а не по прямой.' },
    { text: '`−0.3`', explain: 'Точка снаружи (обе компоненты `q` положительны), расстояние положительно.' },
  ],
});

export const edgeQuiz = quiz({
  id: 'glsl-sdf2d-edge-quiz',
  level: 'M',
  question: 'Край фигуры нарисован как `1.0 − smoothstep(0.0, w, d)` вместо `1.0 − smoothstep(−w, w, d)`. Что изменится?',
  options: [
    { text: 'Фигура станет чуть больше: значение 0.5 окажется на d = w/2, а не на границе', correct: true, explain: 'У `smoothstep(0, w, d)` середина перехода на `d = w/2`, то есть снаружи. Вся фигура визуально раздуется на `w/2`, а внутри у границы (`d < 0`) край будет без сглаживания.' },
    { text: 'Ничего: ширина перехода одна и та же', explain: 'Ширина — `w` против `2w`, но главное — смещение середины перехода с границы наружу.' },
    { text: 'Фигура станет меньше на w', explain: 'Переход лежит снаружи границы (d от 0 до w), значит, фигура визуально больше, а не меньше.' },
    { text: 'Край станет жёстким, как у step', explain: 'Нет, переход остаётся плавным, только сдвинутым и вдвое уже.' },
  ],
});
