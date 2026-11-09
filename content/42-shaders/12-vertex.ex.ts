import { exercise, playground, quiz } from '../../src/data/types';

// Урок 42/12 — вершинные шейдеры. Шейдер, который пишет gl_Position, песочница рисует на сетке (плоскость 2×2 в XZ
// или сфера) с атрибутами position/uv/normal и матрицами uModel/uView/uProjection орбитальной камеры. Фрагментный
// шейдер подбирается по выходам (vUv — клетка, vNormal — свет, vColor — цвет). Тесты: transform({ points, uniforms })
// — выходы каждой вершины через transform feedback (матрицы по умолчанию единичные), camera() — матрицы камеры.

const ATTRS = `#version 300 es
// атрибуты — свои у каждой вершины (имена как в Three.js)
in vec3 position; // где вершина лежит в сетке
in vec2 uv;       // её текстурные координаты 0..1
in vec3 normal;   // куда смотрит поверхность в этой вершине`;

const MATRICES = `// uniforms — одинаковые для всех вершин
uniform mat4 uModel;      // объект → мир
uniform mat4 uView;       // мир → камера
uniform mat4 uProjection; // камера → clip space`;

const HEAD = `${ATTRS}

${MATRICES}
uniform float uTime;      // секунды`;

// ── JS-помощники тестов: матрицы 4×4 по столбцам, как в WebGL ──
const JS_MATH = String.raw`
const mul = (m, v) => [0, 1, 2, 3].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * v[3]);
const fmt = (v) => '(' + v.map((x) => x.toFixed(3)).join(', ') + ')';
const far = (a, b, eps) => a.some((x, i) => Math.abs(x - b[i]) > eps);
`;

// ───────────────────────── песочницы ─────────────────────────

export const firstVertexDemo = playground({
  id: 'shader12-first-vertex',
  title: 'Первый вершинный шейдер: сетка 8×8, камера, путь одной вершины',
  env: 'glsl',
  mesh: { segments: 8 },
  wireframe: true,
  code: `
${HEAD}
uniform bool uMvp; // @toggle true — умножать на матрицы (выключи: gl_Position = position как есть)

out vec2 vUv; // передать во фрагментный шейдер: он раскрасит клетку 10×10 по uv

void main() {
  vUv = uv;
  vec4 p = vec4(position, 1.0); // точка: w = 1

  if (uMvp) {
    // справа налево: объект → мир → камера → clip space
    gl_Position = uProjection * uView * uModel * p;
  } else {
    // без камеры: x, y, z сразу считаются NDC — плоскость y = 0 видна «с ребра», то есть линией
    gl_Position = p;
  }
}
`,
});

export const waveDemo = playground({
  id: 'shader12-wave',
  title: 'Бегущая волна: смещаем y до матриц',
  env: 'glsl',
  mesh: { segments: 64 },
  code: `
${HEAD}
uniform float uAmp;   // @range 0 0.4 0.15 — амплитуда A: высота гребня
uniform float uFreq;  // @range 0.5 20 6 — волновое число k: гребней на единицу длины ≈ k / 2π
uniform float uSpeed; // @range 0 6 2 — угловая скорость ω, радиан в секунду

out vec2 vUv;

void main() {
  vec3 p = position;
  // y = A · sin(k·x − ω·t): гребень бежит вдоль +x со скоростью ω / k
  p.y += uAmp * sin(uFreq * p.x - uSpeed * uTime);

  vUv = uv;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`,
});

export const sparseDemo = playground({
  id: 'shader12-sparse',
  title: 'Та же волна на редкой сетке 12×12: когда вершин меньше, чем нужно волне',
  env: 'glsl',
  mesh: { segments: 12 },
  wireframe: true,
  code: `
${HEAD}
uniform float uFreq; // @range 1 40 6 — попробуй 19, 25 и 37

out vec2 vUv;

void main() {
  vec3 p = position;
  // шаг сетки 2 / 12 ≈ 0.167; длина волны 2π / k. При k ≈ 19 на волну меньше двух вершин
  p.y += 0.15 * sin(uFreq * p.x - 2.0 * uTime);
  vUv = uv;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`,
});

export const breatheDemo = playground({
  id: 'shader12-breathe',
  title: 'Сфера дышит и превращается в куб: смещение вдоль нормали и морфинг',
  env: 'glsl',
  mesh: { kind: 'sphere', segments: 32 },
  aspect: 1.4,
  code: `
${HEAD}
uniform float uBreath; // @range 0 0.3 0.1 — насколько раздувается
uniform float uBumps;  // @range 0 0.3 0 — бугры: волны по поверхности
uniform float uMorph;  // @range 0 1 0 — 0 — сфера, 1 — куб

out vec3 vNormal;

void main() {
  // морфинг: у каждой вершины две позиции — на сфере и на кубе, — между ними mix
  vec3 onCube = position / max(abs(position.x), max(abs(position.y), abs(position.z)));
  vec3 p = mix(position, onCube, uMorph);

  // дыхание: сдвиг вдоль нормали — каждая точка отходит «от себя наружу»
  float bumps = uBumps * sin(6.0 * position.x + uTime * 2.0) * sin(6.0 * position.y) * sin(6.0 * position.z);
  p += normal * (uBreath * (0.5 + 0.5 * sin(uTime * 2.0)) + bumps);

  // нормаль — от сферы: после куба и бугров она уже неточная (об этом — раздел про нормали)
  vNormal = normal;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`,
});

const WAVE2 = String.raw`// высота поверхности: волна вдоль x, «гофр» вдоль z
const float A = 0.18;
const float K = 4.0;
const float W = 2.0;
float height(vec2 xz, float t) {
  return A * sin(K * xz.x - W * t) * cos(K * xz.y);
}`;

export const normalsDemo = playground({
  id: 'shader12-normals',
  title: 'Нормали после деформации: старая, конечные разности, аналитическая',
  env: 'glsl',
  mesh: { segments: 64 },
  code: `
${HEAD}
uniform int uMode; // @range 0 2 2 — 0: нормаль из атрибута, 1: конечные разности, 2: аналитическая
uniform float uEps; // @range 0.001 0.5 0.01 — шаг ε для конечных разностей

out vec3 vNormal;

${WAVE2}

void main() {
  vec3 p = position;
  p.y = height(p.xz, uTime);

  vec3 n = normal; // режим 0: (0, 1, 0) — как у ровной плоскости
  if (uMode == 1) {
    // две соседние точки на поверхности: шаг ε по x и по z
    vec3 px = vec3(p.x + uEps, height(p.xz + vec2(uEps, 0.0), uTime), p.z);
    vec3 pz = vec3(p.x, height(p.xz + vec2(0.0, uEps), uTime), p.z + uEps);
    n = normalize(cross(pz - p, px - p)); // порядок: чтобы нормаль смотрела вверх
  } else if (uMode == 2) {
    // производные высоты по x и по z — вручную
    float s = sin(K * p.x - W * uTime);
    float c = cos(K * p.x - W * uTime);
    float dx = A * K * c * cos(K * p.z);
    float dz = -A * K * s * sin(K * p.z);
    n = normalize(vec3(-dx, 1.0, -dz));
  }

  vNormal = n;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`,
});

export const pointsDemo = playground({
  id: 'shader12-points',
  title: 'Сетка точками: gl_PointSize и перспектива',
  env: 'glsl',
  mesh: { kind: 'sphere', segments: 24, primitive: 'points' },
  aspect: 1.4,
  code: `
${HEAD}
uniform vec2 uResolution;
uniform float uSize;         // @range 0.01 0.2 0.05 — размер точки в единицах мира
uniform bool uPerspective;   // @toggle true — дальние точки меньше

out vec3 vColor;

void main() {
  vec3 p = position * (1.0 + 0.15 * sin(uTime * 2.0 + position.y * 5.0));
  vec4 view = uView * uModel * vec4(p, 1.0); // в пространстве камеры: камера в нуле, смотрит вдоль −Z
  gl_Position = uProjection * view;

  // uProjection[1][1] = 1 / tan(fov/2): сколько «половин экрана» в единице мира на расстоянии 1
  float pixelsPerUnit = uProjection[1][1] * uResolution.y * 0.5;
  float depth = uPerspective ? -view.z : 3.6;
  gl_PointSize = uSize * pixelsPerUnit / depth;

  vColor = 0.5 + 0.5 * normal; // цвет по направлению: видно, где какая сторона
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const mvp = exercise({
  id: 'shader12-mvp',
  title: 'Поставь вершину на экран: model, view, projection',
  level: 'J',
  env: 'glsl',
  mesh: { segments: 8 },
  wireframe: true,
  starter: `
${HEAD}

out vec2 vUv;

void main() {
  // TODO 1: передай во фрагментный шейдер текстурные координаты вершины
  // TODO 2: переведи точку из объекта в clip space тремя матрицами (порядок важен!)
  gl_Position = vec4(position, 1.0);
}
`,
  solution: `
${HEAD}

out vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = uProjection * uView * uModel * vec4(position, 1.0);
}
`,
  tests: `
${JS_MATH}
const pts = [[1, 0, 1], [-1, 0, 1], [0.25, 0, -0.75], [-1, 0, -1]];

it('с единичными матрицами точка не меняется: gl_Position = (x, y, z, 1)', async () => {
  const out = await transform({ points: pts });
  const wrong = out.flatMap((o, i) => (far(o.position, [...pts[i], 1], 1e-6) ? [fmt(pts[i]) + ' → ' + fmt(o.position)] : []));
  expect(wrong).toEqual([]);
});

it('с камерой и сдвигом объекта — то же, что uProjection · uView · uModel · p на JS', async () => {
  const u = camera({}, 1.6);
  u.uModel = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.5, 0.2, 0, 1]; // объект сдвинут на (0.5, 0.2, 0)
  const out = await transform({ points: pts, uniforms: u });
  const wrong = [];
  out.forEach((o, i) => {
    const want = mul(u.uProjection, mul(u.uView, mul(u.uModel, [...pts[i], 1])));
    if (far(o.position, want, 1e-4)) wrong.push(fmt(pts[i]) + ': ждали ' + fmt(want) + ', получили ' + fmt(o.position));
  });
  expect(wrong).toEqual([]);
});

it('vUv — те же числа, что пришли в атрибут uv', async () => {
  const out = await transform({ points: [{ position: [0, 0, 0], uv: [0.25, 0.75] }, { position: [1, 0, 0], uv: [1, 0] }] });
  expect(out[0].vUv).toEqual([0.25, 0.75]);
  expect(out[1].vUv).toEqual([1, 0]);
});
`,
  hints: [
    '`vUv = uv;` — выход вершинного шейдера получит фрагментный: между вершинами он будет плавно интерполирован.',
    'Матрицы применяются справа налево: сначала ближайшая к вектору. `uProjection * uView * uModel * vec4(position, 1.0)` — сначала model, потом view, потом projection.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Почему vec4 и w = 1',
        text: 'Матрица 4×4 умеет и поворачивать, и переносить, только если у точки четыре координаты: перенос сидит в четвёртом столбце и умножается на w. У точки w = 1 — перенос действует; у направления (нормали) w = 0 — не действует.',
        code: `vec4(position, 1.0)`,
      },
      {
        title: 'Порядок на числах',
        text: 'Вершина (1, 0, 1) объекта, сдвинутого на (0.5, 0.2, 0): uModel даёт мировую точку (1.5, 0.2, 1). uView переводит её в систему камеры (камера в нуле, смотрит вдоль −Z), uProjection — в clip space, где GPU поделит x, y, z на w. Поменять порядок — значит, например, сдвигать объект уже в системе камеры: перенос окажется не там.',
        code: `gl_Position = uProjection * uView * uModel * vec4(position, 1.0);`,
      },
      {
        title: 'Выход для фрагментного шейдера',
        text: 'Всё, что объявлено `out` в вершинном шейдере и `in` с тем же именем во фрагментном, связывается при линковке. Значение считается в трёх вершинах треугольника, а пиксель внутри получает смесь с барицентрическими весами (урок 01).',
        code: `vUv = uv;`,
      },
    ],
    mistakes: [
      '`vec4(position, 0.0)` — w = 0: перенос камеры не действует, а после деления на w координаты уходят в бесконечность — сетка пропадает.',
      'Умножать в обратном порядке: `uModel * uView * uProjection * p` — компилируется, но картинка искажена или пуста.',
    ],
  },
});

export const order = exercise({
  id: 'shader12-order',
  title: 'Сетка вытянута и улетает за край',
  kind: 'bug',
  level: 'J',
  env: 'glsl',
  mesh: { segments: 8 },
  wireframe: true,
  starter: `
${HEAD}

out vec2 vUv;

void main() {
  vUv = uv;
  vec4 world = vec4(position, 1.0) * uModel;
  vec4 view = world * uView;
  gl_Position = view * uProjection;
}
`,
  solution: `
${HEAD}

out vec2 vUv;

void main() {
  vUv = uv;
  vec4 world = uModel * vec4(position, 1.0);
  vec4 view = uView * world;
  gl_Position = uProjection * view;
}
`,
  tests: `
${JS_MATH}
it('с камерой и сдвинутым объектом gl_Position совпадает с P · V · M · p', async () => {
  const u = camera({ yaw: 0.9, pitch: 0.5 }, 1.5);
  u.uModel = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.3, 0, -0.2, 1]; // объект сдвинут на (0.3, 0, −0.2)
  const pts = [[1, 0, 1], [0, 0, 0], [-0.5, 0, 0.75]];
  const out = await transform({ points: pts, uniforms: u });
  const wrong = [];
  out.forEach((o, i) => {
    const want = mul(u.uProjection, mul(u.uView, mul(u.uModel, [...pts[i], 1])));
    if (far(o.position, want, 1e-4)) wrong.push(fmt(pts[i]) + ': ждали ' + fmt(want) + ', получили ' + fmt(o.position));
  });
  expect(wrong).toEqual([]);
});
it('центр плоскости — в центре экрана (камера смотрит на начало координат)', async () => {
  const [o] = await transform({ points: [[0, 0, 0]], uniforms: camera({}, 1.6) });
  expect(o.ndc[0]).toBeCloseTo(0, 4);
  expect(o.ndc[1]).toBeCloseTo(0, 4);
});
`,
  hints: [
    'В GLSL `v * M` — это не «то же самое с другой стороны», а умножение на транспонированную матрицу.',
    'Матрица слева от вектора: `uModel * p`, потом `uView * world`, потом `uProjection * view`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что делает v * M',
        text: 'GLSL разрешает оба порядка, но `v * M` считает «строку на матрицу» — то же, что `transpose(M) * v`. У матрицы вида перенос стоит в четвёртом столбце; после транспонирования он оказывается в четвёртой строке и попадает в w. Вместо переноса камеры получается деление на странный w — сетка растягивается и уезжает.',
      },
      {
        title: 'Исправление',
        text: 'Матрицы WebGL хранятся по столбцам и рассчитаны на запись «матрица слева».',
        code: `vec4 world = uModel * vec4(position, 1.0);
vec4 view = uView * world;
gl_Position = uProjection * view;`,
      },
    ],
    mistakes: ['Исправить только последнюю строку: ошибка в `world` и `view` останется, а тест с камерой покажет расхождение.'],
  },
});

const WAVE_SOLUTION = `
${HEAD}
uniform float uAmp;   // @range 0 0.4 0.15
uniform float uFreq;  // @range 0.5 20 6
uniform float uSpeed; // @range 0 6 2

out vec2 vUv;

void main() {
  vec3 p = position;
  p.y += uAmp * sin(uFreq * p.x - uSpeed * uTime);
  vUv = uv;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`;

export const wave = exercise({
  id: 'shader12-wave-ex',
  title: 'Бегущая волна по плоскости',
  level: 'M',
  env: 'glsl',
  mesh: { segments: 64 },
  starter: `
${HEAD}
uniform float uAmp;   // @range 0 0.4 0.15
uniform float uFreq;  // @range 0.5 20 6
uniform float uSpeed; // @range 0 6 2

out vec2 vUv;

void main() {
  vec3 p = position;
  // TODO: подними вершину на A · sin(k·x − ω·t): uAmp, uFreq, uSpeed, uTime
  vUv = uv;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`,
  solution: WAVE_SOLUTION,
  tests: `
const REF = \`${WAVE_SOLUTION}\`;
const u = { uAmp: 0.2, uFreq: 4, uSpeed: 2 };
const xs = [-1, -0.5, 0, 0.25, 0.5, 1];
const wave = (x, t) => 0.2 * Math.sin(4 * x - 2 * t);

it('высота — A · sin(k·x − ω·t) при t = 0 и t = 0.5', async () => {
  const wrong = [];
  for (const t of [0, 0.5]) {
    const out = await transform({ points: xs.map((x) => [x, 0, 0.3]), uniforms: { ...u, uTime: t } });
    out.forEach((o, i) => {
      const want = wave(xs[i], t);
      if (Math.abs(o.position[1] - want) > 1e-4) wrong.push('x = ' + xs[i] + ', t = ' + t + ': ждали y = ' + want.toFixed(4) + ', получили ' + o.position[1].toFixed(4));
    });
  }
  expect(wrong).toEqual([]);
});
it('двигается только y: x и z вершины прежние', async () => {
  const out = await transform({ points: [[0.5, 0, -0.25], [-0.75, 0, 0.6]], uniforms: { ...u, uTime: 1 } });
  expect(out[0].position[0]).toBe(0.5);
  expect(out[0].position[2]).toBe(-0.25);
  expect(out[1].position[2]).toBeCloseTo(0.6, 6);
});
it('волна учитывает и начальную высоту вершины (+=, а не =)', async () => {
  const [o] = await transform({ points: [[0.5, 0.3, 0]], uniforms: { ...u, uTime: 0 } });
  expect(o.position[1]).toBeCloseTo(0.3 + wave(0.5, 0), 4);
});
it('смещение — до матриц: с камерой совпадает с эталоном', async () => {
  const o = { uniforms: { ...camera({}, 1.3), ...u, uTime: 0.7 } };
  const [a, b] = await Promise.all([transform(o), transformSource(REF, o)]);
  const worst = Math.max(...a.map((v, i) => Math.max(...v.position.map((c, k) => Math.abs(c - b[i].position[k])))));
  expect(worst).toBeLessThan(1e-4);
});
`,
  hints: [
    'Высота: `uAmp * sin(uFreq * p.x - uSpeed * uTime)` — прибавь к `p.y`.',
    'Меняй `p` до умножения на матрицы: волна должна быть в пространстве объекта, а не экрана.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Формула на числах',
        text: 'A = 0.2, k = 4, ω = 2, t = 0.5, вершина x = 0.5: аргумент 4·0.5 − 2·0.5 = 1, sin 1 ≈ 0.841, высота 0.2·0.841 ≈ 0.168. Через полсекунды (t = 1) аргумент 0, высота 0 — гребень ушёл вправо.',
        code: `p.y += uAmp * sin(uFreq * p.x - uSpeed * uTime);`,
      },
      {
        title: 'Почему гребень бежит',
        text: 'Гребень там, где аргумент равен π/2: k·x − ω·t = π/2, то есть x = (π/2 + ω·t) / k. С ростом t x растёт со скоростью ω / k = 0.5 единицы в секунду. Знак минус перед ω·t — волна вправо; плюс — влево.',
      },
      {
        title: 'Почему до матриц',
        text: 'До матриц числа — в единицах сетки: амплитуда 0.2 — это 10% её ширины при любой камере. После projection они в clip space: та же прибавка к y означала бы разную высоту в зависимости от расстояния до камеры (это следующая задача).',
      },
    ],
    mistakes: [
      '`p.y = ...` вместо `p.y += ...` — у плоскости y = 0, разницы не видно, но на поднятой сетке вершины «прилипнут» к нулю.',
      'Взять `uv.x` вместо `p.x`: uv — 0..1, x — −1..1; частота окажется вдвое меньше.',
    ],
  },
});

const WAVE_CLIP_FIX = `
${HEAD}
uniform float uAmp; // @range 0 0.4 0.15

out vec2 vUv;

void main() {
  vec3 p = position;
  p.y += uAmp * sin(6.0 * p.x - 2.0 * uTime);
  vUv = uv;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`;

export const clipWave = exercise({
  id: 'shader12-clip-wave',
  title: 'Волна ведёт себя странно, когда крутишь камеру',
  kind: 'bug',
  level: 'M',
  env: 'glsl',
  mesh: { segments: 64 },
  starter: `
${HEAD}
uniform float uAmp; // @range 0 0.4 0.15

out vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = uProjection * uView * uModel * vec4(position, 1.0);
  // волна
  gl_Position.y += uAmp * sin(6.0 * position.x - 2.0 * uTime);
}
`,
  solution: WAVE_CLIP_FIX,
  tests: `
${JS_MATH}
const REF = \`${WAVE_CLIP_FIX}\`;
it('с разных сторон камеры результат совпадает с волной в мире', async () => {
  const wrong = [];
  for (const cam of [{}, { yaw: 2.4, pitch: 0.3, distance: 6 }, { pitch: 1.3 }]) {
    const o = { uniforms: { ...camera(cam, 1.3), uAmp: 0.2, uTime: 0.4 } };
    const [a, b] = await Promise.all([transform(o), transformSource(REF, o)]);
    const worst = Math.max(...a.map((v, i) => Math.max(...v.position.map((c, k) => Math.abs(c - b[i].position[k])))));
    if (worst > 1e-4) wrong.push('камера ' + JSON.stringify(cam) + ': расхождение ' + worst.toFixed(3));
  }
  expect(wrong).toEqual([]);
});
it('камера сверху (pitch ≈ 1.5): гребни видны как полосы света, а не сдвиг картинки вверх', async () => {
  const top = { uniforms: { ...camera({ pitch: 1.5 }, 1), uAmp: 0.3, uTime: 0 } };
  const [o] = await transform({ ...top, points: [[0.25, 0, 0]] });
  const [r] = await transformSource(REF, { ...top, points: [[0.25, 0, 0]] });
  // волна в мире поднимает точку к камере: экранный y почти не меняется
  expect(Math.abs(o.ndc[1] - r.ndc[1])).toBeLessThan(1e-3);
});
`,
  hints: [
    'В какой системе координат живёт `gl_Position`? Что значит «прибавить 0.15 к y» там — и что значит в мире?',
    'Перенеси смещение до умножения на матрицы: в `position.y` (точнее, в копию `vec3 p = position;`).',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Где живёт gl_Position',
        text: '`gl_Position` — clip space: экран получается после деления на w, а w ≈ расстояние до камеры. Прибавка 0.15 к y clip-координаты на расстоянии 3.6 даёт сдвиг 0.15 / 3.6 ≈ 0.04 в NDC (2% высоты экрана), а на расстоянии 7 — вдвое меньше. И это всегда «вверх по экрану»: смотри сверху — волна станет не горбами, а сдвигом картинки вверх.',
      },
      {
        title: 'Исправление',
        text: 'Деформация формы — до матриц: тогда волна — свойство поверхности, и любая камера видит одну и ту же волну.',
        code: `vec3 p = position;
p.y += uAmp * sin(6.0 * p.x - 2.0 * uTime);
gl_Position = uProjection * uView * uModel * vec4(p, 1.0);`,
      },
    ],
    mistakes: ['Умножить прибавку на `gl_Position.w`: при одной камере совпадёт, но «вверх по экрану» — всё равно не «вверх в мире».'],
  },
});

export const breathe = exercise({
  id: 'shader12-breathe-ex',
  title: 'Дышащая сфера: сдвиг вдоль нормали',
  level: 'M',
  env: 'glsl',
  mesh: { kind: 'sphere', segments: 32 },
  aspect: 1.2,
  starter: `
${HEAD}
uniform float uBreath; // @range 0 0.4 0.2

out vec3 vNormal;

void main() {
  // TODO: раздуй сферу вдоль нормали на uBreath · (0.5 + 0.5·sin(2·uTime))
  vec3 p = position;
  // TODO: передай нормаль во фрагментный шейдер (он посчитает свет)
  vNormal = vec3(0.0, 1.0, 0.0);
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`,
  solution: `
${HEAD}
uniform float uBreath; // @range 0 0.4 0.2

out vec3 vNormal;

void main() {
  float grow = uBreath * (0.5 + 0.5 * sin(2.0 * uTime));
  vec3 p = position + normal * grow;
  vNormal = normal;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`,
  tests: `
const grow = (b, t) => b * (0.5 + 0.5 * Math.sin(2 * t));
const pts = [
  { position: [1, 0, 0], normal: [1, 0, 0] },
  { position: [0, -1, 0], normal: [0, -1, 0] },
  { position: [0.6, 0, 0.8], normal: [0.6, 0, 0.8] },
];
it('каждая точка отходит вдоль своей нормали', async () => {
  const wrong = [];
  for (const t of [0, 0.4, 2]) {
    const g = grow(0.2, t);
    const out = await transform({ points: pts, uniforms: { uBreath: 0.2, uTime: t } });
    out.forEach((o, i) => {
      const want = pts[i].position.map((c, k) => c + pts[i].normal[k] * g);
      if (want.some((c, k) => Math.abs(c - o.position[k]) > 1e-4)) wrong.push('t = ' + t + ', точка ' + JSON.stringify(pts[i].position) + ': ждали ' + want.map((c) => c.toFixed(3)) + ', получили ' + o.position.slice(0, 3).map((c) => c.toFixed(3)));
    });
  }
  expect(wrong).toEqual([]);
});
it('радиус сферы: 1 + uBreath·(0.5 + 0.5·sin 2t) — на всей сетке', async () => {
  const out = await transform({ mesh: { kind: 'sphere', segments: 6 }, uniforms: { uBreath: 0.3, uTime: 0.3 } });
  const r = out.map((o) => Math.hypot(o.position[0], o.position[1], o.position[2]));
  expect(Math.min(...r)).toBeCloseTo(1 + grow(0.3, 0.3), 4);
  expect(Math.max(...r)).toBeCloseTo(1 + grow(0.3, 0.3), 4);
});
it('vNormal — нормаль вершины', async () => {
  const out = await transform({ points: pts, uniforms: { uBreath: 0.2 } });
  expect(out[2].vNormal.map((c) => +c.toFixed(5))).toEqual([0.6, 0, 0.8]);
  expect(out[1].vNormal.map((c) => +c.toFixed(5))).toEqual([0, -1, 0]);
});
`,
  hints: [
    'Сдвиг вдоль нормали: `position + normal * grow` — у сферы нормаль совпадает с направлением от центра.',
    '`0.5 + 0.5 * sin(...)` переводит синус из −1..1 в 0..1: сфера не сжимается меньше исходной.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Сдвиг на числах',
        text: 'uBreath = 0.2, t = 0.4: sin 0.8 ≈ 0.717, grow = 0.2 · (0.5 + 0.359) ≈ 0.172. Точка (0.6, 0, 0.8) с той же нормалью уходит в (0.6, 0, 0.8) + 0.172 · (0.6, 0, 0.8) = (0.703, 0, 0.937) — на расстояние 1.172 от центра.',
        code: `vec3 p = position + normal * grow;`,
      },
      {
        title: 'Почему нормаль, а не position',
        text: 'У сферы радиуса 1 с центром в нуле `normal == position`, и `position * (1.0 + grow)` даст то же. Но у любой другой сетки (куб, тор, персонаж) «от центра» и «наружу от поверхности» — разные направления; сдвиг вдоль нормали — общий приём (так делают «надутые» обводки и displacement).',
      },
      {
        title: 'Нормаль после сдвига',
        text: 'Равномерное раздувание сферы направление поверхности не меняет — старая нормаль верна. Для бугров это уже не так (раздел про нормали).',
        code: `vNormal = normal;`,
      },
    ],
    mistakes: ['`p += normal * uBreath * sin(2.0 * uTime)` — сфера будет и сжиматься до радиуса 0.8 и выворачиваться при больших uBreath.'],
  },
});

export const morph = exercise({
  id: 'shader12-morph',
  title: 'Морфинг: сфера ↔ куб',
  level: 'M',
  env: 'glsl',
  mesh: { kind: 'sphere', segments: 32 },
  aspect: 1.2,
  wireframe: true,
  starter: `
${HEAD}
uniform float uMorph; // @range 0 1 0.6 — 0 — сфера, 1 — куб

out vec2 vUv;

void main() {
  // TODO: точка на кубе [−1, 1]³ — та же точка, поделённая на свою наибольшую по модулю координату
  vec3 onCube = position;
  // TODO: смешай сферу и куб по uMorph
  vec3 p = position;
  vUv = uv;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`,
  solution: `
${HEAD}
uniform float uMorph; // @range 0 1 0.6 — 0 — сфера, 1 — куб

out vec2 vUv;

void main() {
  vec3 a = abs(position);
  vec3 onCube = position / max(a.x, max(a.y, a.z));
  vec3 p = mix(position, onCube, uMorph);
  vUv = uv;
  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`,
  tests: `
const s = Math.SQRT1_2;
const pts = [[s, s, 0], [0.6, -0.8, 0], [0, 0, -1], [0.48, 0.6, 0.64]];
const cube = (p) => { const m = Math.max(...p.map(Math.abs)); return p.map((c) => c / m); };
const mix = (a, b, t) => a.map((c, i) => c + (b[i] - c) * t);
it('uMorph = 1: каждая точка — на поверхности куба (наибольшая |координата| = 1)', async () => {
  const out = await transform({ points: pts, uniforms: { uMorph: 1 } });
  const wrong = out.flatMap((o, i) => (cube(pts[i]).some((c, k) => Math.abs(c - o.position[k]) > 1e-4) ? [JSON.stringify(pts[i]) + ' → ' + o.position.slice(0, 3).map((c) => c.toFixed(3))] : []));
  expect(wrong).toEqual([]);
});
it('uMorph = 0 — сфера как есть, 0.25 — четверть пути', async () => {
  const zero = await transform({ points: pts, uniforms: { uMorph: 0 } });
  expect(zero[1].position.slice(0, 3).map((c) => +c.toFixed(5))).toEqual([0.6, -0.8, 0]);
  const q = await transform({ points: pts, uniforms: { uMorph: 0.25 } });
  const want = mix(pts[0], cube(pts[0]), 0.25);
  expect(q[0].position[0]).toBeCloseTo(want[0], 4);
  expect(q[0].position[1]).toBeCloseTo(want[1], 4);
});
`,
  hints: [
    'Наибольшая по модулю координата: `max(abs(p.x), max(abs(p.y), abs(p.z)))`. Деление на неё растягивает точку вдоль её же направления, пока она не упрётся в грань куба.',
    'Смесь: `mix(position, onCube, uMorph)` — это `position + (onCube − position) · uMorph`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Проекция на куб',
        text: 'Точка (0.707, 0.707, 0) на сфере: наибольшая |координата| 0.707, после деления — (1, 1, 0), ребро куба. Точка (0.6, −0.8, 0): делим на 0.8 — (0.75, −1, 0), нижняя грань. Направление не меняется — точка скользит по лучу из центра.',
        code: `vec3 a = abs(position);
vec3 onCube = position / max(a.x, max(a.y, a.z));`,
      },
      {
        title: 'Морфинг — это mix',
        text: 'У каждой вершины две позиции — «форма A» и «форма B», — и одна доля t. Так устроены morph targets в Three.js и blend shapes в анимации лиц: целевые позиции лежат в отдельных атрибутах, а t — uniform.',
        code: `vec3 p = mix(position, onCube, uMorph);`,
      },
    ],
    mistakes: ['Делить на `length(position)` — это проекция на сферу, у которой и так длина 1: ничего не изменится.'],
  },
});

const NORMAL_SOLUTION = `
${HEAD}

out vec3 vNormal;

${WAVE2}

void main() {
  vec3 p = position;
  p.y = height(p.xz, uTime);

  float s = sin(K * p.x - W * uTime);
  float c = cos(K * p.x - W * uTime);
  float dx = A * K * c * cos(K * p.z);  // ∂h/∂x
  float dz = -A * K * s * sin(K * p.z); // ∂h/∂z
  vNormal = normalize(vec3(-dx, 1.0, -dz));

  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`;

export const waveNormal = exercise({
  id: 'shader12-wave-normal',
  title: 'Нормаль волны аналитически',
  level: 'S',
  env: 'glsl',
  mesh: { segments: 64 },
  starter: `
${HEAD}

out vec3 vNormal;

${WAVE2}

void main() {
  vec3 p = position;
  p.y = height(p.xz, uTime);

  // TODO: посчитай производные высоты ∂h/∂x и ∂h/∂z и нормаль (−∂h/∂x, 1, −∂h/∂z), нормированную
  vNormal = normal;

  gl_Position = uProjection * uView * uModel * vec4(p, 1.0);
}
`,
  solution: NORMAL_SOLUTION,
  tests: `
const A = 0.18, K = 4, W = 2;
const want = (x, z, t) => {
  const dx = A * K * Math.cos(K * x - W * t) * Math.cos(K * z);
  const dz = -A * K * Math.sin(K * x - W * t) * Math.sin(K * z);
  const l = Math.hypot(dx, 1, dz);
  return [-dx / l, 1 / l, -dz / l];
};
const pts = [[0, 0, 0], [0.3, 0, 0.2], [-0.7, 0, 0.55], [0.9, 0, -0.4], [0.1, 0, -0.9]];
it('vNormal совпадает с нормалью поверхности в 5 точках, при t = 0 и t = 0.6', async () => {
  const wrong = [];
  for (const t of [0, 0.6]) {
    const out = await transform({ points: pts, uniforms: { uTime: t } });
    out.forEach((o, i) => {
      const w = want(pts[i][0], pts[i][2], t);
      if (w.some((c, k) => Math.abs(c - o.vNormal[k]) > 2e-3)) wrong.push('(' + pts[i][0] + ', ' + pts[i][2] + '), t = ' + t + ': ждали ' + w.map((c) => c.toFixed(3)) + ', получили ' + o.vNormal.map((c) => c.toFixed(3)));
    });
  }
  expect(wrong).toEqual([]);
});
it('нормаль единичной длины', async () => {
  const out = await transform({ mesh: { segments: 6 }, uniforms: { uTime: 0.3 } });
  const len = out.map((o) => Math.hypot(...o.vNormal));
  expect(Math.min(...len)).toBeCloseTo(1, 4);
  expect(Math.max(...len)).toBeCloseTo(1, 4);
});
it('картинка с освещением совпадает с эталоном', async () => {
  const o = { size: [40, 30], uniforms: { uTime: 0.6 } };
  const d = diff(await render(o), await renderSource(\`${NORMAL_SOLUTION}\`, o));
  expect(d).toBeLessThan(0.01);
});
`,
  hints: [
    'Производная `sin(K·x − W·t)` по x — `K·cos(K·x − W·t)`; `cos(K·z)` от x не зависит и остаётся множителем.',
    'По z: `cos(K·z)` даёт `−K·sin(K·z)`, а `sin(K·x − W·t)` — множитель. Нормаль поверхности y = h(x, z): `normalize(vec3(−∂h/∂x, 1, −∂h/∂z))`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Откуда (−h_x, 1, −h_z)',
        text: 'На поверхности y = h(x, z) шаг вдоль x даёт касательный вектор T = (1, h_x, 0), шаг вдоль z — B = (0, h_z, 1). Нормаль перпендикулярна обоим: B × T = (h_z·0 − 1·h_x, 1·1 − 0·0, 0·h_x − h_z·1) = (−h_x, 1, −h_z). Ровная плоскость: h_x = h_z = 0 → (0, 1, 0).',
      },
      {
        title: 'Производные на числах',
        text: 'Точка (0.3, 0.2), t = 0: K·x = 1.2, cos 1.2 ≈ 0.362, cos(0.8) ≈ 0.697 → h_x = 0.18·4·0.362·0.697 ≈ 0.182; sin 1.2 ≈ 0.932, sin 0.8 ≈ 0.717 → h_z = −0.18·4·0.932·0.717 ≈ −0.481. Нормаль (−0.182, 1, 0.481), длина ≈ 1.124, после normalize (−0.162, 0.890, 0.428).',
        code: `float dx = A * K * c * cos(K * p.z);
float dz = -A * K * s * sin(K * p.z);
vNormal = normalize(vec3(-dx, 1.0, -dz));`,
      },
    ],
    mistakes: [
      'Забыть `normalize`: свет `dot(n, l)` станет больше 1 на крутых склонах.',
      'Взять производную только по x: на гребнях «гофра» свет будет неверный (тест в точке (0.3, 0.2) это поймает).',
    ],
  },
});

export const pointSize = exercise({
  id: 'shader12-point-size',
  title: 'Точки, которые уменьшаются с расстоянием',
  level: 'M',
  env: 'glsl',
  mesh: { kind: 'sphere', segments: 24, primitive: 'points' },
  aspect: 1.2,
  starter: `
${HEAD}
uniform float uSize; // @range 4 60 30 — размер в пикселях на расстоянии 1 от камеры

out vec3 vColor;

void main() {
  vec4 view = uView * uModel * vec4(position, 1.0);
  gl_Position = uProjection * view;
  // TODO: размер точки — uSize, делённый на расстояние до камеры вдоль её взгляда
  gl_PointSize = uSize;
  vColor = 0.5 + 0.5 * normal;
}
`,
  solution: `
${HEAD}
uniform float uSize; // @range 4 60 30 — размер в пикселях на расстоянии 1 от камеры

out vec3 vColor;

void main() {
  vec4 view = uView * uModel * vec4(position, 1.0);
  gl_Position = uProjection * view;
  gl_PointSize = uSize / -view.z;
  vColor = 0.5 + 0.5 * normal;
}
`,
  tests: `
it('с единичными матрицами камера в нуле: точка на z = −2 — вдвое меньше uSize, на z = −4 — вчетверо', async () => {
  const out = await transform({ points: [[0, 0, -2], [0.5, 0, -4], [0, 0, -1]], uniforms: { uSize: 40 } });
  expect(out[0].pointSize).toBeCloseTo(20, 4);
  expect(out[1].pointSize).toBeCloseTo(10, 4);
  expect(out[2].pointSize).toBeCloseTo(40, 4);
});
it('с камерой: ближняя к камере точка сферы крупнее дальней', async () => {
  const u = { ...camera({ yaw: 0, pitch: 0, distance: 3 }, 1), uSize: 30 };
  const [near, far] = await transform({ points: [[0, 0, 1], [0, 0, -1]], uniforms: u });
  expect(near.pointSize).toBeCloseTo(15, 3); // расстояние 3 − 1 = 2
  expect(far.pointSize).toBeCloseTo(7.5, 3); // 3 + 1 = 4
});
`,
  hints: [
    'В пространстве камеры она в нуле и смотрит вдоль −Z: точка перед камерой имеет отрицательный `view.z`, расстояние вдоль взгляда — `-view.z`.',
    '`gl_PointSize = uSize / -view.z;`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Почему делить на глубину',
        text: 'Перспектива уменьшает всё обратно пропорционально расстоянию: GPU делит x и y на w, а w = −z в пространстве камеры. `gl_PointSize` задаётся сразу в пикселях и через это деление не проходит — сделаем его сами.',
        code: `gl_PointSize = uSize / -view.z;`,
      },
      {
        title: 'На числах',
        text: 'Камера на расстоянии 3 от центра сферы: ближний полюс в 2 единицах — 30 / 2 = 15 px, дальний в 4 — 7.5 px. В Three.js PointsMaterial с `sizeAttenuation: true` делает то же: `gl_PointSize = size * scale / -mvPosition.z`.',
      },
    ],
    mistakes: [
      '`uSize / view.z` без минуса — размер отрицательный, и точки не рисуются.',
      'Делить на `gl_Position.w` — для перспективы это то же −view.z, но с ортографической камерой w = 1, и зависимость пропадёт: выбирай по смыслу.',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const countQuiz = quiz({
  id: 'shader12-count-quiz',
  level: 'J',
  question: 'Плоскость 64×64 деления на холсте 800×500 пикселей занимает весь экран. Сколько раз за кадр выполнится вершинный шейдер, а сколько — фрагментный?',
  options: [
    {
      text: '4225 вершинных и около 400 000 фрагментных',
      correct: true,
      explain: 'Вершин (64 + 1)² = 4225 — шейдер вершин работает раз на вершину. Фрагментный — раз на закрашенный пиксель: 800·500 = 400 000 (если что-то перекрывается — больше). Поэтому тяжёлое считают во фрагментном только если оно зависит от пикселя.',
    },
    { text: 'Оба по 400 000: GPU считает всё попиксельно', explain: 'Вершинный шейдер не знает о пикселях: он работает до растеризации, раз на вершину.' },
    { text: '4096 вершинных: по одной на квадрат', explain: 'Квадратов 64², но вершин в углах на одну больше по каждой стороне: 65².' },
    { text: '24 576 вершинных: по 3 на каждый из 8192 треугольников', explain: 'С буфером индексов общая вершина считается один раз (и кэшируется). 3 на треугольник было бы без индексов.' },
  ],
});

export const wQuiz = quiz({
  id: 'shader12-w-quiz',
  level: 'M',
  question: 'Вершинный шейдер вернул `gl_Position = vec4(2.0, −1.0, 3.0, 4.0)`. Где эта вершина на холсте 800×600 (x слева, y снизу)?',
  options: [
    {
      text: 'x = 600, y = 225',
      correct: true,
      explain: 'NDC = (2/4, −1/4, 3/4) = (0.5, −0.25, 0.75): внутри куба −1..1, видна. Пиксели: x = (0.5·0.5 + 0.5)·800 = 600, y = (−0.25·0.5 + 0.5)·600 = 225. z = 0.75 пойдёт в буфер глубины.',
    },
    { text: 'Не видна: x = 2 вне диапазона −1..1', explain: 'Диапазон проверяется после деления на w: 2 / 4 = 0.5 — внутри.' },
    { text: 'x = 1200, y = −300', explain: 'Это если не делить на w и не переводить −1..1 в 0..1.' },
    { text: 'x = 600, y = 375', explain: 'Знак y: NDC −0.25 — ниже центра, то есть 225, а не 375.' },
  ],
});

export const sparseQuiz = quiz({
  id: 'shader12-sparse-quiz',
  level: 'S',
  question: 'Плоскость шириной 2 разбита на 12 делений. Волна `sin(k·x)`: с какого k сетка уже не может её показать — гребни превращаются в случайную ломаную?',
  options: [
    {
      text: 'Около 19: на длину волны меньше двух шагов сетки',
      correct: true,
      explain: 'Шаг сетки 2 / 12 ≈ 0.167. Длина волны 2π / k. Нужно хотя бы 2 вершины на волну (предел Найквиста): 2π / k > 0.333 → k < 18.8. На практике для гладкой волны берут 8 и больше вершин на волну: k ≤ 4.7 для этой сетки.',
    },
    { text: 'Около 75: на волну меньше одной вершины', explain: 'Уже при двух вершинах на волну сетка видит только «зубья» вверх-вниз, а меньше — ложную длинную волну (алиасинг).' },
    { text: 'Никогда: GPU интерполирует синус между вершинами', explain: 'Между вершинами интерполируются только varying — линейно. Сама высота считается только в вершинах.' },
    { text: 'Около 6: на волну меньше 12 вершин', explain: '12 — число делений на всю плоскость, а не на волну.' },
  ],
});
