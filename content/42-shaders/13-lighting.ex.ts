import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало шейдеров урока.
const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях (ширина, высота)
uniform float uTime;      // секунды
out vec4 fragColor;       // цвет пикселя: r, g, b, a от 0 до 1`;

// Три ползунка: куда направлен свет. Вектор (uLx, uLy, uLz) указывает ОТ сферы К источнику; длина не важна — её уберёт normalize.
const LIGHT_UNI = `uniform float uLx; // @range -1 1 0.5 0.01
uniform float uLy; // @range -1 1 0.6 0.01
uniform float uLz; // @range -1 1.5 0.8 0.01`;

// «Станок» для задач: рисует сферу, считает нормаль, вызывает shade(n, l, v) и кодирует результат для экрана.
const SPHERE_MAIN = `
void main() {
  // Центр холста — (0, 0), y вверх. Делим на высоту, чтобы клетки были квадратными; множитель 1.2 — сфера радиуса 1
  // занимает примерно 83 % высоты холста.
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y * 1.2;
  float r2 = dot(p, p);                      // x² + y²
  if (r2 > 1.0) {
    fragColor = vec4(vec3(0.08), 1.0);       // мимо сферы — тёмный фон
    return;
  }
  vec3 n = vec3(p, sqrt(1.0 - r2));          // нормаль сферы: x² + y² + z² = 1  →  z = √(1 − x² − y²)
  vec3 l = normalize(vec3(uLx, uLy, uLz));   // направление НА источник света, длина 1
  vec3 v = vec3(0.0, 0.0, 1.0);              // направление НА глаз: камера смотрит вдоль −z, поэтому на нас указывает +z
  vec3 col = shade(n, l, v);
  fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);   // линейный свет → кодировка экрана (урок 06)
}`;

// Cook-Torrance — полная модель «микрограней» (разбор по частям — в уроке). Общий кусок: песочница и решение 🔧-задачи.
const GGX_FN = `
const float PI = 3.14159265;

// Освещённость точки: диффузная часть + блик, с учётом косинуса угла падения. Свет «яркости π»: тогда
// для матовой поверхности без блика получается ровно albedo · max(n·l, 0), как у Ламберта.
vec3 cookTorrance(vec3 n, vec3 l, vec3 v, float rough, float metal, vec3 base) {
  float nl = max(dot(n, l), 0.0);
  float nv = max(dot(n, v), 0.0);
  if (nl <= 0.0) return vec3(0.0);                 // свет с обратной стороны — этой точке света не достаётся
  vec3 h = normalize(l + v);                       // «половинный» вектор: куда должна смотреть микрограни, чтобы отразить свет в глаз
  float nh = max(dot(n, h), 0.0);
  float vh = max(dot(v, h), 0.0);

  float a = rough * rough;                         // «альфа»: шероховатость, возведённая в квадрат (так ползунок равномернее)
  float a2 = a * a;
  float dd = nh * nh * (a2 - 1.0) + 1.0;
  float D = a2 / (PI * dd * dd);                   // D: какая доля микрограней смотрит в сторону h (GGX)

  float k = (rough + 1.0) * (rough + 1.0) / 8.0;
  float G = (nl / (nl * (1.0 - k) + k)) * (nv / (nv * (1.0 - k) + k));   // G: доля микрограней, не затенённых соседями

  vec3 F0 = mix(vec3(0.04), base, metal);          // F0: отражение при взгляде «в лоб»; у диэлектриков ≈ 4 %, у металла — цвет металла
  vec3 F = F0 + (1.0 - F0) * pow(clamp(1.0 - vh, 0.0, 1.0), 5.0);        // F: Френель по Шлику

  vec3 spec = D * G * F / max(4.0 * nl * nv, 1e-4);   // блик
  vec3 kd = (1.0 - F) * (1.0 - metal);                // что не отразилось и не у металла — рассеялось внутри
  vec3 diff = kd * base / PI;                         // матовая часть
  return (diff + spec) * nl * PI;
}`;

// ───────────────────────── песочницы ─────────────────────────

export const normalDemo = playground({
  id: 'glsl-light-normal-demo',
  title: 'Нормаль сферы без модели: z = √(1 − x² − y²), цвет = нормаль',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform int uChan; // @range 0 3 0 1

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y * 1.2;
  float r2 = dot(p, p);
  if (r2 > 1.0) { fragColor = vec4(vec3(0.08), 1.0); return; }

  vec3 n = vec3(p, sqrt(1.0 - r2));   // нормаль сферы радиуса 1 в точке (x, y, z) — это сама точка (x, y, z)

  // Компоненты нормали лежат в −1…+1, а цвет — в 0…1. Сдвигаем: n * 0.5 + 0.5 (−1 → 0, 0 → 0.5, +1 → 1).
  vec3 col = n * 0.5 + 0.5;
  // uChan: 0 — все три; 1 — только x (красный); 2 — только y (зелёный); 3 — только z (синий)
  if (uChan == 1) col = vec3(col.x, 0.0, 0.0);
  if (uChan == 2) col = vec3(0.0, col.y, 0.0);
  if (uChan == 3) col = vec3(0.0, 0.0, col.z);
  fragColor = vec4(col, 1.0);
}
`,
});

export const lambertDemo = playground({
  id: 'glsl-light-lambert-demo',
  title: 'Ламберт: яркость = max(n·l, 0). Режим 1 показывает «сырой» косинус — минус синим',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
${LIGHT_UNI}
uniform float uAmb;  // @range 0 0.3 0.06 0.01
uniform int uMode;   // @range 0 1 0 1
uniform bool uMax;   // @toggle true
uniform bool uGamma; // @toggle true

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y * 1.2;
  float r2 = dot(p, p);
  if (r2 > 1.0) { fragColor = vec4(vec3(0.08), 1.0); return; }

  vec3 n = vec3(p, sqrt(1.0 - r2));
  vec3 l = normalize(vec3(uLx, uLy, uLz));

  float nl = dot(n, l);                  // косинус угла между нормалью и направлением на свет: от −1 до +1
  vec3 col;
  if (uMode == 1) {
    col = nl > 0.0 ? vec3(nl) : vec3(0.0, 0.0, -nl);    // режим 1: плюс — серым, минус («свет с обратной стороны») — синим
  } else {
    float d = uMax ? max(nl, 0.0) : nl;                 // выключите uMax: отрицательный «свет» вычтет цвет
    vec3 albedo = vec3(0.9, 0.45, 0.25);                // albedo — доля света, которую поверхность отражает по каналам
    col = albedo * (uAmb + (1.0 - uAmb) * d);           // uAmb — свет «со всех сторон» (ambient), чтобы тень не была абсолютно чёрной
  }
  if (uGamma) col = pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2));   // выключите: тени станут слишком тёмными и контрастными
  fragColor = vec4(col, 1.0);
}
`,
});

export const specDemo = playground({
  id: 'glsl-light-spec-demo',
  title: 'Блики: Phong (слева) и Blinn-Phong (справа). У Blinn-Phong показатель в uK раз больше',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
${LIGHT_UNI}
uniform float uShin; // @range 2 128 32 1
uniform float uK;    // @range 1 8 4 0.5
uniform bool uOnly;  // @toggle false

// Phong: зеркальное отражение света R относительно нормали; блик ярок, когда R смотрит в глаз.
float phongSpec(vec3 n, vec3 l, vec3 v, float shin) {
  if (dot(n, l) <= 0.0) return 0.0;
  vec3 r = reflect(-l, n);                    // reflect(I, N) = I − 2·dot(N, I)·N; свет идёт ОТ источника, то есть вдоль −l
  return pow(max(dot(r, v), 0.0), shin);
}

// Blinn-Phong: «половинный» вектор h между светом и глазом; блик ярок, когда нормаль смотрит вдоль h.
float blinnSpec(vec3 n, vec3 l, vec3 v, float shin) {
  if (dot(n, l) <= 0.0) return 0.0;
  vec3 h = normalize(l + v);
  return pow(max(dot(n, h), 0.0), shin);
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y * 1.2;
  bool left = p.x < 0.0;                                   // два шара: слева Phong, справа Blinn-Phong
  vec2 q = p - vec2(left ? -1.2 : 1.2, 0.0);
  float r2 = dot(q, q);
  if (r2 > 1.0) { fragColor = vec4(vec3(0.08), 1.0); return; }

  vec3 n = vec3(q, sqrt(1.0 - r2));
  vec3 l = normalize(vec3(uLx, uLy, uLz));
  vec3 v = vec3(0.0, 0.0, 1.0);

  float spec = left ? phongSpec(n, l, v, uShin) : blinnSpec(n, l, v, uShin * uK);
  vec3 albedo = vec3(0.9, 0.45, 0.25);
  vec3 col = albedo * (0.06 + 0.94 * max(dot(n, l), 0.0)) + vec3(0.7) * spec;
  if (uOnly) col = vec3(spec);                             // только блик: хорошо видно форму и размер пятна
  fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}
`,
});

export const looksDemo = playground({
  id: 'glsl-light-looks-demo',
  title: 'Три «вида» одной сферы: Френель с «каймой», мультяшные ступени, matcap (покраска по нормали)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
${LIGHT_UNI}
uniform int uMode;   // @range 0 2 0 1
uniform int uSteps;  // @range 2 8 3 1
uniform float uF0;   // @range 0 1 0.04 0.01
uniform float uRim;  // @range 0 2 1 0.01

// Френель по Шлику: отражение растёт от F0 (смотрим в лоб) до 1 (смотрим вскользь).
float schlick(float cosTheta, float f0) {
  return f0 + (1.0 - f0) * pow(clamp(1.0 - cosTheta, 0.0, 1.0), 5.0);
}

// «Нарисованный» шар: цвет берётся только из направления нормали в кадре (x и y), света в сцене нет.
vec3 matcap(vec2 c) {
  float key = dot(c, normalize(vec2(-0.6, 0.8)));                // «ключевой» свет сверху-слева, нарисованный на глаз
  vec3 col = mix(vec3(0.10, 0.14, 0.30), vec3(1.0, 0.82, 0.65), smoothstep(-0.9, 0.9, key));
  col += vec3(0.9) * smoothstep(0.82, 0.95, key);                // нарисованный блик
  col += vec3(0.15, 0.35, 0.6) * smoothstep(0.7, 1.0, length(c));  // голубая подсветка по краю
  return col;
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y * 1.2;
  float r2 = dot(p, p);
  if (r2 > 1.0) { fragColor = vec4(vec3(0.08), 1.0); return; }

  vec3 n = vec3(p, sqrt(1.0 - r2));
  vec3 l = normalize(vec3(uLx, uLy, uLz));
  vec3 v = vec3(0.0, 0.0, 1.0);
  vec3 albedo = vec3(0.9, 0.45, 0.25);
  float d = max(dot(n, l), 0.0);

  vec3 col;
  if (uMode == 0) {
    // Ламберт + «кайма»: у края шара нормаль почти перпендикулярна взгляду (n·v → 0), Френель там большой
    float f = schlick(max(dot(n, v), 0.0), uF0);
    col = albedo * (0.06 + 0.94 * d) + vec3(0.5, 0.7, 1.0) * uRim * f;
  } else if (uMode == 1) {
    // Toon: яркость режем на uSteps ступеней: floor(d · ступени) / (ступени − 1)
    float k = min(floor(d * float(uSteps)), float(uSteps - 1));
    col = albedo * (0.06 + 0.94 * k / float(uSteps - 1));
  } else {
    col = matcap(n.xy);
  }
  fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}
`,
});

export const pbrDemo = playground({
  id: 'glsl-light-pbr-demo',
  title: 'Микрограни (GGX): шероховатость и металличность. Включите «ряд» — шесть шаров с разной шероховатостью',
  env: 'glsl',
  aspect: 2.5,
  code: `
${HEAD}
${LIGHT_UNI}
uniform float uRough; // @range 0.05 1 0.4 0.01
uniform float uMetal; // @range 0 1 0 0.01
uniform bool uRow;    // @toggle true
${GGX_FN}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y * 1.2;
  vec2 q = p;
  float rough = uRough;
  if (uRow) {
    float i = clamp(floor(p.x / 1.2 + 0.5), -2.0, 2.0);          // номер шара: −2…2
    q = (p - vec2(i * 1.2, 0.0)) / 0.55;                          // каждый шар радиуса 0.55
    rough = mix(0.08, 1.0, (i + 2.0) / 4.0);                      // слева направо шероховатость растёт
  }
  float r2 = dot(q, q);
  if (r2 > 1.0) { fragColor = vec4(vec3(0.08), 1.0); return; }

  vec3 n = vec3(q, sqrt(1.0 - r2));
  vec3 l = normalize(vec3(uLx, uLy, uLz));
  vec3 v = vec3(0.0, 0.0, 1.0);
  vec3 base = vec3(0.95, 0.64, 0.54);                              // базовый цвет «меди»
  vec3 col = cookTorrance(n, l, v, rough, uMetal, base) + 0.03 * base;
  fragColor = vec4(pow(clamp(col, 0.0, 1.0), vec3(1.0 / 2.2)), 1.0);
}
`,
});

// ───────────────────────── тесты: модель на JS ─────────────────────────

// Пиксель (x, y) картинки n×n: центр ((x+0.5)), p = ((2·(x+0.5) − n)/n)·1.2. Модель сферы и общие помощники.
const TESTS_PRELUDE = `
const N = 32;
const S = 1.2;
const BG = 0.08;
const ALB = [0.9, 0.45, 0.25];
const V = [0, 0, 1];
const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const gam = (c) => Math.pow(Math.min(Math.max(c, 0), 1), 1 / 2.2);
const ident = (c) => c;
const sphereAt = (x, y, n) => {
  const px = (2 * (x + 0.5) - n) / n * S, py = (2 * (y + 0.5) - n) / n * S;
  const r2 = px * px + py * py;
  return { r2, n3: r2 <= 1 ? [px, py, Math.sqrt(1 - r2)] : null };
};
const U = (lx, ly, lz, extra) => Object.assign({ uLx: lx, uLy: ly, uLz: lz }, extra || {});
// Сравнивает всю картинку с моделью shade(n, l, v) → [r, g, b] (до кодировки). Пиксели у самого края круга пропускаем.
const worstShade = (img, shade, light, n, enc) => {
  n = n || N; enc = enc || gam;
  const L = nrm(light);
  let worst = 0, where = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const s = sphereAt(x, y, n);
    if (Math.abs(s.r2 - 1) < 0.02) continue;
    const want = s.n3 ? shade(s.n3, L, V).map(enc) : [BG, BG, BG];
    const got = img.px(x, y);
    for (let ch = 0; ch < 3; ch++) {
      const err = Math.abs(got[ch] - want[ch]);
      if (err > worst) { worst = err; where = x + ', ' + y + ' (канал ' + 'rgb'[ch] + ': получилось ' + got[ch].toFixed(3) + ', ждали ' + want[ch].toFixed(3) + ')'; }
    }
  }
  return { worst, where };
};
const lam = (n, L) => Math.max(dot(n, L), 0);
const matte = (n, L) => ALB.map((a) => a * (0.06 + 0.94 * lam(n, L)));
`;

// ── 1. нормаль сферы (J) ──

const NORMAL_SOL = `${HEAD}

// Нормаль сферы радиуса 1 в точке её поверхности, видимой в пикселе с координатой p (x, y): z — «высота» точки над экраном.
vec3 sphereNormal(vec2 p) {
  return vec3(p, sqrt(1.0 - dot(p, p)));
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y * 1.2;
  if (dot(p, p) > 1.0) { fragColor = vec4(vec3(0.08), 1.0); return; }
  vec3 n = sphereNormal(p);
  fragColor = vec4(n * 0.5 + 0.5, 1.0);
}
`;

export const sphereNormal = exercise({
  id: 'glsl-light-sphere-normal',
  title: 'Нормаль сферы по координатам пикселя',
  level: 'J',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}

// Нормаль сферы радиуса 1 в точке её поверхности, видимой в пикселе с координатой p = (x, y), центр сферы — (0, 0).
// Нормаль — вектор длины 1, смотрящий от центра наружу. Для единичной сферы он совпадает с самой точкой (x, y, z),
// где x² + y² + z² = 1. Верните эту точку; значение z найдите из равенства.
vec3 sphereNormal(vec2 p) {
  return vec3(0.0, 0.0, 1.0);
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / uResolution.y * 1.2;
  if (dot(p, p) > 1.0) { fragColor = vec4(vec3(0.08), 1.0); return; }
  vec3 n = sphereNormal(p);
  fragColor = vec4(n * 0.5 + 0.5, 1.0);   // нормаль −1…+1 → цвет 0…1
}
`,
  solution: NORMAL_SOL,
  tests: `
${TESTS_PRELUDE}
it('цвет каждого пикселя сферы — нормаль, сдвинутая в 0…1 (n · 0.5 + 0.5)', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = worstShade(img, (n) => n, [0, 0, 1], N, (c) => c * 0.5 + 0.5);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('в центре нормаль смотрит прямо на нас: (0, 0, 1) → цвет (0.5, 0.5, 1)', async () => {
  const img = await render({ size: [31, 31] });
  const c = img.px(15, 15);
  expect(c[0]).toBeCloseTo(0.5, 2);
  expect(c[1]).toBeCloseTo(0.5, 2);
  expect(c[2]).toBeCloseTo(1, 2);
});
it('у правого края нормаль смотрит вправо: красный → 1, синий → 0.5', async () => {
  const img = await render({ size: [64, 64] });
  const c = img.px(56, 32);   // p.x = (2·56.5 − 64)/64·1.2 ≈ 0.92, z ≈ 0.39
  expect(c[0]).toBeGreaterThan(0.9);
  expect(c[2]).toBeLessThan(0.75);
});
`,
  hints: [
    'Нормаль единичной сферы в точке `(x, y, z)` — просто вектор `(x, y, z)`: длина 1, смотрит от центра. `x` и `y` у вас есть — это `p`.',
    'Точка лежит на сфере, поэтому `x² + y² + z² = 1`. Отсюда `z = sqrt(1 − x² − y²)`. `x² + y²` — это `dot(p, p)`.',
    'Берём `z` положительный: мы видим ту половину сферы, что повёрнута к нам. Ответ: `vec3(p, sqrt(1.0 - dot(p, p)))`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Точка и нормаль — один и тот же вектор', text: 'У шара с центром в начале координат стрелка «от центра к точке на поверхности» перпендикулярна поверхности — это и есть нормаль. Если радиус равен 1, её длина уже 1, нормализовать не нужно.' },
      { title: 'Зная x и y, находим z', text: 'Пиксель даёт `p = (x, y)`: «где точка на экране». Высоту `z` над экраном найдём из уравнения сферы `x² + y² + z² = 1`. Для `p = (0.6, 0)`: `z² = 1 − 0.36 = 0.64`, `z = 0.8`; нормаль `(0.6, 0, 0.8)`, её длина `√(0.36 + 0.64) = 1`.', code: `float z = sqrt(1.0 - dot(p, p));` },
      { title: 'Собираем вектор', text: 'Первые две компоненты — `p`, третья — `z`. Если `dot(p, p) > 1`, точка вне сферы: `sqrt` отрицательного числа — но у нас этот случай отсекла `main` раньше.', code: `return vec3(p, sqrt(1.0 - dot(p, p)));` },
    ],
    mistakes: [
      'Нормализовать `vec3(p, 0.0)`: получится длина 1, но все нормали лежат в плоскости экрана — шар станет «плоским веером», а не сферой.',
      'Взять `z = 1.0 − dot(p, p)` без корня: нормаль окажется короче 1, цвета в центре верные, у краёв — нет.',
      'Забыть, что цвет `n * 0.5 + 0.5` — только способ **показать** нормаль: сама нормаль остаётся в диапазоне −1…+1, и в дальнейших формулах (`dot(n, l)`) используется она, а не цвет.',
    ],
  },
});

// ── 2. Ламберт (J) ──

const LAMBERT_SOL = `${HEAD}
${LIGHT_UNI}

// Диффузная яркость: доля света, которую ловит точка с нормалью n от источника в направлении l (оба вектора длины 1).
float diffuse(vec3 n, vec3 l) {
  return max(dot(n, l), 0.0);
}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 albedo = vec3(0.9, 0.45, 0.25);
  return albedo * (0.06 + 0.94 * diffuse(n, l));
}
${SPHERE_MAIN}
`;

export const lambert = exercise({
  id: 'glsl-light-lambert',
  title: 'Закон Ламберта: яркость матовой поверхности',
  level: 'J',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
${LIGHT_UNI}

// Диффузная яркость точки поверхности: какая доля света источника до неё доходит.
// n — нормаль, l — направление НА источник света (оба длины 1). Правило: чем меньше угол между ними, тем светлее;
// когда свет бьёт сзади (угол больше 90°), точка света не получает — яркость 0, а не отрицательная.
float diffuse(vec3 n, vec3 l) {
  return 0.0;
}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 albedo = vec3(0.9, 0.45, 0.25);                 // albedo — цвет поверхности: какую долю каждого канала она отражает
  return albedo * (0.06 + 0.94 * diffuse(n, l));       // 0.06 — немного «рассеянного» света, чтобы тень не была чёрной
}
${SPHERE_MAIN}
`,
  solution: LAMBERT_SOL,
  tests: `
${TESTS_PRELUDE}
it('освещение совпадает с моделью (свет сверху-справа-спереди)', async () => {
  const img = await render({ size: [N, N], uniforms: U(0.5, 0.6, 0.8) });
  const { worst, where } = worstShade(img, matte, [0.5, 0.6, 0.8]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('и при свете слева-снизу', async () => {
  const img = await render({ size: [N, N], uniforms: U(-0.8, -0.3, 0.5) });
  const { worst, where } = worstShade(img, matte, [-0.8, -0.3, 0.5]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('свет позади шара: вся видимая половина в тени, остаётся только рассеянный свет 0.06', async () => {
  const img = await render({ size: [N, N], uniforms: U(0, 0, -1) });
  const c = img.px(16, 16);
  expect(c[0], 'красный в центре').toBeCloseTo(gam(0.9 * 0.06), 2);
  const { worst, where } = worstShade(img, matte, [0, 0, -1]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('свет прямо на нас: центр самый яркий и равен albedo', async () => {
  const img = await render({ size: [31, 31], uniforms: U(0, 0, 1) });
  const c = img.px(15, 15);
  expect(c[0]).toBeCloseTo(gam(0.9), 2);
  expect(c[1]).toBeCloseTo(gam(0.45), 2);
});
`,
  hints: [
    'Яркость зависит от угла между нормалью и направлением на свет. Угол «прячется» в скалярном произведении: для векторов длины 1 `dot(n, l)` — это косинус угла между ними.',
    'Угол 0° → косинус 1 (свет бьёт в лоб, максимум); 90° → 0 (свет скользит вдоль поверхности); больше 90° → косинус отрицательный, а света быть меньше нуля не может.',
    'Ответ: `max(dot(n, l), 0.0)`. Если убрать `max`, на теневой стороне яркость станет отрицательной, и цвет «вычтется».',
  ],
  walkthrough: {
    steps: [
      { title: 'Что значит «меньше света»', text: 'Поверхность, повёрнутая к свету под углом θ, «ловит» меньше лучей на единицу площади: тот же пучок света растягивается на большую площадь. Доля ловимого света равна `cos θ`. Угол 0° → 1; 60° → 0.5; 90° → 0.' },
      { title: 'Косинус через dot', text: 'Для двух векторов длины 1 `dot(n, l) = cos θ`. Пример: нормаль `(0.6, 0, 0.8)`, свет `(1, 1, 1)/√3 = (0.577, 0.577, 0.577)`: `0.6·0.577 + 0 + 0.8·0.577 = 0.808` — точка освещена на 81 %.', code: `float c = dot(n, l);` },
      { title: 'Тёмная сторона', text: 'Если свет сзади, `dot` отрицателен (в примере для нормали `(−0.8, 0, 0.6)` получится −0.115). Отрицательного света не бывает, поэтому обрезаем снизу нулём.', code: `return max(dot(n, l), 0.0);` },
    ],
    mistakes: [
      'Забыть `max`: на тёмной стороне яркость уходит в минус — цвет «вычитается», а на границе света и тени получается тёмная кайма.',
      'Передать в `diffuse` не нормализованное `l` (например, `vec3(uLx, uLy, uLz)` напрямую): `dot` перестанет быть косинусом, шар окажется слишком ярким или тёмным. Векторы направлений должны быть длины 1 — в «станке» это сделано `normalize`.',
      'Умножить на `dot(n, l)` ещё и цвет света в квадрате или применить `pow(…, 2.2)` дважды: гамма-кодировка в «станке» уже есть, считаем в линейном свете.',
    ],
  },
});

// ── 3. Blinn-Phong (M) ──

const BLINN_SOL = `${HEAD}
${LIGHT_UNI}
uniform float uShin; // @range 2 256 64 1

// Блик Блинна-Фонга: яркость пятна, когда нормаль смотрит вдоль «половинного» вектора между светом и глазом.
float specBlinn(vec3 n, vec3 l, vec3 v, float shin) {
  if (dot(n, l) <= 0.0) return 0.0;
  vec3 h = normalize(l + v);
  return pow(max(dot(n, h), 0.0), shin);
}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 albedo = vec3(0.9, 0.45, 0.25);
  float d = max(dot(n, l), 0.0);
  return albedo * (0.06 + 0.94 * d) + vec3(0.7) * specBlinn(n, l, v, uShin);
}
${SPHERE_MAIN}
`;

export const blinn = exercise({
  id: 'glsl-light-blinn',
  title: 'Блик Блинна-Фонга',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
${LIGHT_UNI}
uniform float uShin; // @range 2 256 64 1

// Блик: яркость пятна света на глянцевой поверхности (число 0…1). Контракт:
//  • n — нормаль, l — на свет, v — на глаз (все длины 1); shin — «глянцевость»: чем больше, тем меньше и резче пятно;
//  • если точка не освещена (dot(n, l) ≤ 0), блика нет — верните 0;
//  • иначе: h = normalize(l + v) — вектор «посередине» между светом и глазом; блик = pow(max(dot(n, h), 0.0), shin).
float specBlinn(vec3 n, vec3 l, vec3 v, float shin) {
  return 0.0;
}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 albedo = vec3(0.9, 0.45, 0.25);
  float d = max(dot(n, l), 0.0);
  return albedo * (0.06 + 0.94 * d) + vec3(0.7) * specBlinn(n, l, v, uShin);   // блик добавляем поверх матового цвета
}
${SPHERE_MAIN}
`,
  solution: BLINN_SOL,
  tests: `
${TESTS_PRELUDE}
const blinnModel = (shin) => (n, L, Vv) => {
  const h = nrm([L[0] + Vv[0], L[1] + Vv[1], L[2] + Vv[2]]);
  const s = dot(n, L) <= 0 ? 0 : Math.pow(Math.max(dot(n, h), 0), shin);
  return matte(n, L).map((c) => c + 0.7 * s);
};
it('блик с показателем 64 совпадает с моделью', async () => {
  const img = await render({ size: [N, N], uniforms: U(0.5, 0.6, 0.8, { uShin: 64 }) });
  const { worst, where } = worstShade(img, blinnModel(64), [0.5, 0.6, 0.8]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('с показателем 8 пятно шире — и тоже совпадает', async () => {
  const img = await render({ size: [N, N], uniforms: U(-0.4, 0.5, 0.7, { uShin: 8 }) });
  const { worst, where } = worstShade(img, blinnModel(8), [-0.4, 0.5, 0.7]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('блик есть: самое яркое пятно светлее, чем у матового шара', async () => {
  const img = await render({ size: [N, N], uniforms: U(0, 0, 1, { uShin: 64 }) });
  let max = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) max = Math.max(max, img.px(x, y)[2]);
  expect(max, 'синий канал: у матового шара не больше gam(0.25) ≈ 0.53').toBeGreaterThan(0.7);
});
it('на неосвещённой стороне блика нет (низкий показатель 2 и свет почти скользит из-за края)', async () => {
  const light = [0.995, 0, -0.0995];
  const img = await render({ size: [N, N], uniforms: U(light[0], light[1], light[2], { uShin: 2 }) });
  const { worst, where } = worstShade(img, blinnModel(2), light);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
`,
  hints: [
    'Сначала проверьте, освещена ли точка: если `dot(n, l) <= 0`, возвращайте `0.0` — блик не бывает на тёмной стороне.',
    '«Половинный» вектор `h` — направление ровно посередине между `l` и `v`. Сложите их и верните длину 1: `normalize(l + v)`.',
    'Нормаль смотрит вдоль `h` — зеркало «ловит» свет прямо в глаз. Насколько точно, показывает `dot(n, h)`; `pow(…, shin)` сужает пятно. Не забудьте `max(…, 0.0)` под `pow`: у `pow` отрицательное основание не определено.',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея: зеркало и половинный вектор', text: 'Крошечный участок зеркала отправит свет `l` в глаз `v` только если его нормаль смотрит ровно посередине между ними — вдоль `h = normalize(l + v)`. Чем сильнее нормаль отклонена от `h`, тем слабее блик.' },
      { title: 'Числа', text: 'Свет `(0, 0.6, 0.8)`, глаз `(0, 0, 1)`: сумма `(0, 0.6, 1.8)`, длина `√(0.36 + 3.24) = 1.897`, `h = (0, 0.316, 0.949)`. Для точки с нормалью `(0, 0.3, 0.954)`: `n·h = 0.095 + 0.905 = 0.9999`, а `0.9999^64 = 0.99` — почти максимум.', code: `vec3 h = normalize(l + v);` },
      { title: 'Острота через степень', text: 'Косинус около 1 в узком конусе: при угле 10° он 0.985, при 30° уже 0.866. Степень делает пятно меньше: `0.985^64 = 0.38`, `0.866^64 = 0.0001`. Чем больше показатель, тем острее блик.', code: `return pow(max(dot(n, h), 0.0), shin);` },
      { title: 'Защита от «призрачного» блика', text: 'Если свет с обратной стороны, а `dot(n, h)` всё ещё положительный (у самого края), без проверки останется слабый блик на тёмной стороне. Поэтому в начале функции — `if (dot(n, l) <= 0.0) return 0.0;`.' },
    ],
    mistakes: [
      'Не нормализовать `h`: длина `l + v` не 1, косинус «раздувается» и пятно получается слишком большим и ярким.',
      'Взять `pow(dot(n, h), shin)` без `max`: на части пикселей `dot` отрицателен, а `pow` от отрицательного — неопределённое значение (на видеокартах разное).',
      'Использовать вместо `h` направление отражения `reflect(-l, n)` и `dot(r, v)`: это Phong — формула другая и показатель надо другой (в 4 раза меньше).',
    ],
  },
});

// ── 4. 🐞 Phong ──

const PHONG_SOL_BODY = `
// Phong: R — куда уйдёт луч, отразившись от точки; блик ярок, когда R смотрит в глаз.
float specPhong(vec3 n, vec3 l, vec3 v, float shin) {
  float d = dot(n, l);
  if (d <= 0.0) return 0.0;
  vec3 r = reflect(-l, n);
  return pow(max(dot(r, v), 0.0), shin);
}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 albedo = vec3(0.9, 0.45, 0.25);
  float d = max(dot(n, l), 0.0);
  return albedo * (0.06 + 0.94 * d) + vec3(0.7) * specPhong(n, l, v, uShin);
}
${SPHERE_MAIN}
`;

const PHONG_SOL = `${HEAD}
${LIGHT_UNI}
uniform float uShin; // @range 2 128 32 1
${PHONG_SOL_BODY}`;

export const phongBug = exercise({
  id: 'glsl-light-phong-bug',
  title: '🐞 Блик не там: найдите ошибку в Phong',
  level: 'M',
  kind: 'bug',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
${LIGHT_UNI}
uniform float uShin; // @range 2 128 32 1

// Phong: R — куда уйдёт луч, отразившись от точки; блик ярок, когда R смотрит в глаз.
// Баг: свет падает сверху-справа, а блик появляется на шаре не там, где должен — и меняется «наоборот», когда двигаешь ползунок света.
float specPhong(vec3 n, vec3 l, vec3 v, float shin) {
  float d = dot(n, l);
  if (d <= 0.0) return 0.0;
  vec3 r = reflect(l, n);
  return pow(max(dot(r, v), 0.0), shin);
}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 albedo = vec3(0.9, 0.45, 0.25);
  float d = max(dot(n, l), 0.0);
  return albedo * (0.06 + 0.94 * d) + vec3(0.7) * specPhong(n, l, v, uShin);
}
${SPHERE_MAIN}
`,
  solution: PHONG_SOL,
  tests: `
${TESTS_PRELUDE}
const phongModel = (shin) => (n, L) => {
  const nl = dot(n, L);
  const r = [2 * nl * n[0] - L[0], 2 * nl * n[1] - L[1], 2 * nl * n[2] - L[2]];
  const s = nl <= 0 ? 0 : Math.pow(Math.max(dot(r, V), 0), shin);
  return matte(n, L).map((c) => c + 0.7 * s);
};
it('картинка совпадает с моделью Phong (свет справа-сверху)', async () => {
  const img = await render({ size: [N, N], uniforms: U(0.6, 0.5, 0.8, { uShin: 32 }) });
  const { worst, where } = worstShade(img, phongModel(32), [0.6, 0.5, 0.8]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('блик на стороне света: самый яркий пиксель справа и выше центра', async () => {
  const img = await render({ size: [N, N], uniforms: U(0.6, 0.5, 0.8, { uShin: 32 }) });
  let best = -1, bx = 0, by = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = img.px(x, y)[2]; if (c > best) { best = c; bx = x; by = y; } }
  expect(bx, 'столбец самого яркого пикселя (центр — 15.5)').toBeGreaterThan(15.5);
  expect(by, 'строка самого яркого пикселя; строки считаются снизу, центр — 15.5').toBeGreaterThan(15.5);
});
it('и при другом свете (слева-внизу) и другом показателе', async () => {
  const img = await render({ size: [N, N], uniforms: U(-0.5, -0.4, 0.9, { uShin: 12 }) });
  const { worst, where } = worstShade(img, phongModel(12), [-0.5, -0.4, 0.9]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
`,
  hints: [
    '`reflect(I, N)` отражает вектор `I`, **идущий к поверхности**. Свет идёт от источника к точке, то есть вдоль `−l` (ведь `l` — направление **на** источник).',
    'Проверьте на числах: нормаль `(0, 0, 1)`, свет `l = (0.6, 0, 0.8)`. Свет идёт вдоль `(−0.6, 0, −0.8)`, после отражения — `(−0.6, 0, 0.8)`: ушёл влево. Что даёт `reflect(l, n)` с `l` вместо `−l`?',
    'Замените `reflect(l, n)` на `reflect(-l, n)`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что делает reflect', text: '`reflect(I, N) = I − 2·dot(N, I)·N` — зеркальное отражение **падающего** луча `I` от поверхности с нормалью `N`. Падающий луч направлен к поверхности: от света к точке.' },
      { title: 'Какой вектор у нас', text: '`l` — направление **на** свет, то есть обратное движению света. Падающий луч — это `−l`. Для `n = (0, 0, 1)` и `l = (0.6, 0, 0.8)`: `reflect(−l, n) = (−0.6, 0, −0.8) − 2·(−0.8)·(0, 0, 1) = (−0.6, 0, 0.8)` — свет ушёл влево и вперёд, как и положено зеркалу.' },
      { title: 'К чему приводит ошибка', text: '`reflect(l, n)` отражает луч, который идёт **на** источник. Для того же примера получаем `(0.6, 0, −0.8)`: направлен назад и вправо, `dot(r, v) < 0` — блика нет там, где он должен быть; перекошенный блик появляется там, где `r` случайно смотрит в глаз.', code: `vec3 r = reflect(-l, n);` },
    ],
    mistakes: [
      'Менять `l` на `−l` где-то ещё (в `diffuse`, в знаке `dot`): `diffuse` как раз работает правильно — ломать нужно только аргумент `reflect`.',
      'Лечить симптом: умножать результат на −1 или использовать `abs`. Блик «в нужном месте» без правильного `r` будет не там, когда свет сдвигают.',
      'Не проверять на числах: ошибку со знаком проще всего увидеть на одной точке с простой нормалью `(0, 0, 1)`.',
    ],
  },
});

// ── 5. Френель (M) ──

const FRESNEL_SOL = `${HEAD}
${LIGHT_UNI}
uniform float uF0;  // @range 0 1 0.04 0.01
uniform float uRim; // @range 0 2 1 0.01

// Френель по Шлику: доля света, которую поверхность отражает, как функция угла взгляда.
float fresnel(vec3 n, vec3 v, float f0) {
  float c = max(dot(n, v), 0.0);
  return f0 + (1.0 - f0) * pow(clamp(1.0 - c, 0.0, 1.0), 5.0);
}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 albedo = vec3(0.9, 0.45, 0.25);
  float d = max(dot(n, l), 0.0);
  return albedo * (0.06 + 0.94 * d) + vec3(0.5, 0.7, 1.0) * uRim * fresnel(n, v, uF0);
}
${SPHERE_MAIN}
`;

export const fresnel = exercise({
  id: 'glsl-light-fresnel',
  title: 'Френель по Шлику: свечение у края',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
${LIGHT_UNI}
uniform float uF0;  // @range 0 1 0.04 0.01
uniform float uRim; // @range 0 2 1 0.01

// Френель: чем более вскользь мы смотрим на поверхность, тем больше она отражает. Контракт (аппроксимация Шлика):
//  • c = max(dot(n, v), 0) — косинус угла между нормалью и взглядом (1 — смотрим в лоб, 0 — вскользь);
//  • результат: f0 + (1 − f0) · (1 − c)^5. Для c = 1 получится f0, для c = 0 — единица.
float fresnel(vec3 n, vec3 v, float f0) {
  return 0.0;
}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 albedo = vec3(0.9, 0.45, 0.25);
  float d = max(dot(n, l), 0.0);
  return albedo * (0.06 + 0.94 * d) + vec3(0.5, 0.7, 1.0) * uRim * fresnel(n, v, uF0);   // голубая «кайма» по краю
}
${SPHERE_MAIN}
`,
  solution: FRESNEL_SOL,
  tests: `
${TESTS_PRELUDE}
const schlick = (c, f0) => f0 + (1 - f0) * Math.pow(Math.min(Math.max(1 - Math.max(c, 0), 0), 1), 5);
const fresnelModel = (f0, rim) => (n, L, Vv) => matte(n, L).map((c, i) => c + [0.5, 0.7, 1.0][i] * rim * schlick(dot(n, Vv), f0));
it('с f0 = 0.04 картинка совпадает с моделью', async () => {
  const img = await render({ size: [N, N], uniforms: U(0.5, 0.6, 0.8, { uF0: 0.04, uRim: 1 }) });
  const { worst, where } = worstShade(img, fresnelModel(0.04, 1), [0.5, 0.6, 0.8]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('и с f0 = 0.3, rim = 0.5', async () => {
  const img = await render({ size: [N, N], uniforms: U(-0.5, 0.3, 0.7, { uF0: 0.3, uRim: 0.5 }) });
  const { worst, where } = worstShade(img, fresnelModel(0.3, 0.5), [-0.5, 0.3, 0.7]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('в центре (взгляд в лоб) вклад Френеля равен f0, у края — почти 1', async () => {
  const img = await render({ size: [64, 64], uniforms: U(0, 0, -1, { uF0: 0.04, uRim: 1 }) });   // свет сзади: матовая часть — один рассеянный свет
  const blue = (x, y) => img.px(x, y)[2];
  const center = Math.pow(blue(32, 32), 2.2) - 0.06 * 0.25;
  expect(center, 'вклад в центре').toBeCloseTo(0.04 * 1.0, 2);
  expect(blue(58, 32), 'у края синий канал заметно выше').toBeGreaterThan(blue(32, 32) + 0.15);
});
`,
  hints: [
    'Косинус угла между нормалью и взглядом — `dot(n, v)`. В лоб (центр шара) он 1, у края шара — около 0.',
    'Формула Шлика: `f0 + (1 − f0) · (1 − c)^5`. Проверьте границы: `c = 1` → `f0`; `c = 0` → `f0 + (1 − f0) = 1`.',
    '`pow` от отрицательного не определён, а из-за ошибок округления `1 − c` может оказаться чуть меньше 0: оберните в `clamp(…, 0.0, 1.0)`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что показывает Френель', text: 'Стекло, вода, лак, пластик — у всех в лоб отражается всего 2–8 % света (`f0 ≈ 0.04`), а скользящий взгляд даёт зеркало. Поэтому у края шара «кайма» светлее. У металлов `f0` большой (0.5–0.95).' },
      { title: 'Формула Шлика', text: 'Точная формула Френеля сложна; Шлик предложил приближение: `F = f0 + (1 − f0)·(1 − cos θ)^5`, где `θ` — угол между нормалью и взглядом. Числа для `f0 = 0.04`: `c = 1` → 0.04; `c = 0.5` → 0.04 + 0.96·0.03125 = 0.07; `c = 0.1` → 0.04 + 0.96·0.59 = 0.61; `c = 0` → 1.' },
      { title: 'Код', text: 'Косинус — `dot(n, v)`, обрезанный снизу нулём, затем пятая степень «потерянной» части.', code: `float c = max(dot(n, v), 0.0);\nreturn f0 + (1.0 - f0) * pow(clamp(1.0 - c, 0.0, 1.0), 5.0);` },
    ],
    mistakes: [
      'Взять `pow(c, 5.0)` вместо `pow(1.0 − c, 5.0)`: кайма окажется в центре шара, а у края будет тёмный.',
      'Взять `dot(n, l)` вместо `dot(n, v)`: Френель зависит от **угла взгляда**, а не от направления света.',
      'Забыть `max(…, 0.0)` или `clamp`: у самого края `1 − c` может оказаться чуть меньше нуля, а `pow` от отрицательного числа — неопределён, получатся мерцающие пиксели.',
    ],
  },
});

// ── 6. toon (M) ──

const TOON_SOL = `${HEAD}
${LIGHT_UNI}
uniform int uSteps; // @range 2 8 3 1

// Мультяшная яркость: непрерывное d (0…1) превращаем в одну из steps ровных ступеней: 0, 1/(steps−1), …, 1.
float toon(float d, int steps) {
  float k = min(floor(d * float(steps)), float(steps - 1));
  return k / float(steps - 1);
}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 albedo = vec3(0.9, 0.45, 0.25);
  float d = max(dot(n, l), 0.0);
  return albedo * (0.06 + 0.94 * toon(d, uSteps));
}
${SPHERE_MAIN}
`;

export const toon = exercise({
  id: 'glsl-light-toon',
  title: 'Toon-шейдинг: яркость ступенями',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
${LIGHT_UNI}
uniform int uSteps; // @range 2 8 3 1

// Мультяшная яркость: непрерывное d (0…1) → одна из steps ровных ступеней. Контракт:
//  • ступени: 0, 1/(steps − 1), 2/(steps − 1), …, 1 — всего steps штук (при steps = 3 это 0, 0.5, 1);
//  • d от 0 до 1/steps попадает на ступень 0, от 1/steps до 2/steps — на ступень 1 и т. д.; d = 1 — на последнюю (1), а не за её пределы.
float toon(float d, int steps) {
  return d;
}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 albedo = vec3(0.9, 0.45, 0.25);
  float d = max(dot(n, l), 0.0);
  return albedo * (0.06 + 0.94 * toon(d, uSteps));
}
${SPHERE_MAIN}
`,
  solution: TOON_SOL,
  tests: `
${TESTS_PRELUDE}
const toonModel = (steps) => (n, L) => {
  const d = lam(n, L);
  const k = Math.min(Math.floor(d * steps), steps - 1);
  return ALB.map((a) => a * (0.06 + 0.94 * k / (steps - 1)));
};
it('три ступени: картинка совпадает с моделью', async () => {
  const img = await render({ size: [N, N], uniforms: U(0.5, 0.6, 0.8, { uSteps: 3 }) });
  const { worst, where } = worstShade(img, toonModel(3), [0.5, 0.6, 0.8]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('пять ступеней, другой свет', async () => {
  const img = await render({ size: [N, N], uniforms: U(-0.6, 0.2, 0.7, { uSteps: 5 }) });
  const { worst, where } = worstShade(img, toonModel(5), [-0.6, 0.2, 0.7]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('при d = 1 ровно последняя ступень: центр при свете «в лоб» равен albedo, а не ярче', async () => {
  const img = await render({ size: [31, 31], uniforms: U(0, 0, 1, { uSteps: 3 }) });
  const c = img.px(15, 15);
  expect(c[0]).toBeCloseTo(gam(0.9), 2);
  expect(c[1]).toBeCloseTo(gam(0.45), 2);
});
it('число различных значений яркости равно числу ступеней (на освещённой части)', async () => {
  const img = await render({ size: [64, 64], uniforms: U(0.4, 0.5, 0.9, { uSteps: 4 }) });
  const seen = new Set();
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const s = sphereAt(x, y, 64);
    if (!s.n3) continue;
    seen.add(Math.round(img.px(x, y)[0] * 200));
  }
  expect(seen.size, 'различных уровней красного').toBe(4);
});
`,
  hints: [
    'Если d от 0 до 1 умножить на `steps`, целая часть (`floor`) скажет, в какой полосе мы: при `steps = 3` — 0, 1 или 2 (и 3 при `d = 1` ровно).',
    'Целое число полосы надо превратить обратно в яркость 0…1: поделить на `steps − 1` — последняя ступень станет единицей.',
    'При `d = 1` получится `floor(3) = 3` — ступени с таким номером нет. Обрежьте номер сверху: `min(floor(d * float(steps)), float(steps - 1))`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что такое toon', text: 'Мультфильмы рисуют свет не плавно, а несколькими ровными пятнами: «свет, полутень, тень». В шейдере это квантование: гладкое число `d` из `[0, 1]` заменяют на одну из нескольких ступеней.' },
      { title: 'Номер полосы', text: 'Умножаем `d` на число ступеней и берём `floor`: при `steps = 3` значение `d = 0.2` → `0.6` → 0; `0.5` → `1.5` → 1; `0.9` → `2.7` → 2. То есть полосы по трети.', code: `float k = floor(d * float(steps));` },
      { title: 'Обратно в яркость и крайний случай', text: 'Номера 0, 1, 2 при `steps = 3` превращаем в 0, 0.5, 1 делением на `steps − 1 = 2`. Но `d = 1` даёт `floor(3) = 3` и яркость 1.5: ярче белого. Обрезаем номер сверху.', code: `float k = min(floor(d * float(steps)), float(steps - 1));\nreturn k / float(steps - 1);` },
    ],
    mistakes: [
      'Делить на `steps`, а не на `steps − 1`: самая яркая ступень окажется 0.67 (при `steps = 3`) вместо 1, шар будет тусклым.',
      'Не обрезать `min(…, steps − 1)`: яркость `1.5` в центре и пересвет на границе света; тест с источником «в лоб» ловит именно это.',
      'Смешивать `int` и `float`: в GLSL `d * steps` с `int steps` — ошибка компиляции; число ступеней нужно привести: `float(steps)`.',
    ],
  },
});

// ── 7. 🔧 GGX ──

const GGX_SOL = `${HEAD}
${LIGHT_UNI}
uniform float uRough; // @range 0.05 1 0.4 0.01
uniform float uMetal; // @range 0 1 0 0.01
${GGX_FN}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 base = vec3(0.95, 0.64, 0.54);
  return cookTorrance(n, l, v, uRough, uMetal, base) + 0.03 * base;
}
${SPHERE_MAIN}
`;

export const ggx = exercise({
  id: 'glsl-light-ggx',
  title: '🔧 Микрограни: соберите Cook-Torrance (GGX)',
  level: 'S',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
${LIGHT_UNI}
uniform float uRough; // @range 0.05 1 0.4 0.01
uniform float uMetal; // @range 0 1 0 0.01
const float PI = 3.14159265;

// Физически-основанное (PBR) освещение одной точки: матовая часть + блик от микрограней. Вернуть яркость по каналам.
// Входы: n, l, v — нормаль, на свет, на глаз (длины 1); rough — шероховатость 0…1; metal — «металличность» 0…1; base — базовый цвет.
//
// План (каждая строка — одна формула, подробный разбор — в уроке):
//  1. nl = max(dot(n, l), 0), nv = max(dot(n, v), 0); если nl ≤ 0 — вернуть vec3(0).
//  2. h = normalize(l + v); nh = max(dot(n, h), 0); vh = max(dot(v, h), 0).
//  3. a = rough·rough; a2 = a·a; dd = nh·nh·(a2 − 1) + 1; D = a2 / (PI · dd · dd).
//  4. k = (rough + 1)² / 8; G = (nl / (nl·(1 − k) + k)) · (nv / (nv·(1 − k) + k)).
//  5. F0 = mix(vec3(0.04), base, metal); F = F0 + (1 − F0) · (1 − vh)^5 (внутри pow — clamp 0…1).
//  6. spec = D · G · F / max(4·nl·nv, 1e-4); kd = (1 − F) · (1 − metal); diff = kd · base / PI.
//  7. результат: (diff + spec) · nl · PI. (Свет «яркости π» — тогда для матового тела получается просто base · nl.)
vec3 cookTorrance(vec3 n, vec3 l, vec3 v, float rough, float metal, vec3 base) {
  return vec3(0.0);
}

vec3 shade(vec3 n, vec3 l, vec3 v) {
  vec3 base = vec3(0.95, 0.64, 0.54);                                           // базовый цвет «меди»
  return cookTorrance(n, l, v, uRough, uMetal, base) + 0.03 * base;            // + немного рассеянного света
}
${SPHERE_MAIN}
`,
  solution: GGX_SOL,
  tests: `
${TESTS_PRELUDE}
const BASE = [0.95, 0.64, 0.54];
const ggxModel = (rough, metal) => (n, L, Vv) => {
  const PI = Math.PI;
  const nl = Math.max(dot(n, L), 0), nv = Math.max(dot(n, Vv), 0);
  let out = [0, 0, 0];
  if (nl > 0) {
    const h = nrm([L[0] + Vv[0], L[1] + Vv[1], L[2] + Vv[2]]);
    const nh = Math.max(dot(n, h), 0), vh = Math.max(dot(Vv, h), 0);
    const a = rough * rough, a2 = a * a, dd = nh * nh * (a2 - 1) + 1;
    const D = a2 / (PI * dd * dd);
    const k = (rough + 1) * (rough + 1) / 8;
    const G = (nl / (nl * (1 - k) + k)) * (nv / (nv * (1 - k) + k));
    out = BASE.map((b) => {
      const f0 = 0.04 + (b - 0.04) * metal;
      const F = f0 + (1 - f0) * Math.pow(Math.min(Math.max(1 - vh, 0), 1), 5);
      const spec = D * G * F / Math.max(4 * nl * nv, 1e-4);
      const kd = (1 - F) * (1 - metal);
      return (kd * b / PI + spec) * nl * PI;
    });
  }
  return out.map((c, i) => c + 0.03 * BASE[i]);
};
it('диэлектрик (metal = 0), rough = 0.5: совпадает с моделью', async () => {
  const img = await render({ size: [N, N], uniforms: U(0.5, 0.6, 0.8, { uRough: 0.5, uMetal: 0 }) });
  const { worst, where } = worstShade(img, ggxModel(0.5, 0), [0.5, 0.6, 0.8]);
  expect(worst, 'пиксель ' + where).toBeLessThan(5e-3);
});
it('металл (metal = 1), rough = 0.3, свет сбоку', async () => {
  const img = await render({ size: [N, N], uniforms: U(-0.7, 0.3, 0.6, { uRough: 0.3, uMetal: 1 }) });
  const { worst, where } = worstShade(img, ggxModel(0.3, 1), [-0.7, 0.3, 0.6]);
  expect(worst, 'пиксель ' + where).toBeLessThan(5e-3);
});
it('смесь: rough = 0.8, metal = 0.4, свет почти спереди', async () => {
  const img = await render({ size: [N, N], uniforms: U(0.2, -0.3, 1, { uRough: 0.8, uMetal: 0.4 }) });
  const { worst, where } = worstShade(img, ggxModel(0.8, 0.4), [0.2, -0.3, 1]);
  expect(worst, 'пиксель ' + where).toBeLessThan(5e-3);
});
it('свет почти скользит из-за края шара: здесь Френель по v·h заметен', async () => {
  const img = await render({ size: [N, N], uniforms: U(1, 0, -0.3, { uRough: 0.5, uMetal: 0 }) });
  const { worst, where } = worstShade(img, ggxModel(0.5, 0), [1, 0, -0.3]);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('свет сзади: освещённости нет, остаётся 0.03 · base', async () => {
  const img = await render({ size: [N, N], uniforms: U(0, 0, -1, { uRough: 0.5, uMetal: 0 }) });
  const c = img.px(16, 16);
  expect(c[0]).toBeCloseTo(gam(0.03 * BASE[0]), 2);
});
it('у металла матовой части нет: при metal = 1 и свете «в лоб» цвет — цвет металла (F0 = base)', async () => {
  const dull = await render({ size: [31, 31], uniforms: U(0, 0, 1, { uRough: 1, uMetal: 1 }) });
  const diel = await render({ size: [31, 31], uniforms: U(0, 0, 1, { uRough: 1, uMetal: 0 }) });
  const m = dull.px(15, 15), d = diel.px(15, 15);
  expect(m[0] - m[2], 'у меди красный сильнее синего').toBeGreaterThan(0.08);
  expect(m[0]).not.toBeCloseTo(d[0], 2);
});
`,
  hints: [
    'Идите строго по плану в комментарии: каждый пункт — одна-две строки GLSL. Сначала векторы и скалярные произведения (пункты 1–2), потом `D`, `G`, `F`, потом сборка.',
    'Не забудьте: `pow` принимает `float`, поэтому `F` для трёх каналов считается выражением над `vec3` — а `pow(clamp(1.0 − vh, 0.0, 1.0), 5.0)` — одно число, умножаемое на `(1.0 − F0)`.',
    'Если картинка почти правильная, но блик слишком яркий или тусклый, проверьте: `a = rough·rough` (а не `rough`), `a2 = a·a`, `k = (rough + 1)²/8`, а в конце умножение на `nl · PI`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея: поверхность — море микрограней', text: 'Даже гладкая на ощупь поверхность — миллионы крошечных зеркал-граней, повёрнутых по-разному. Блик ярок, когда много граней смотрят вдоль `h`. Шероховатость `rough` — разброс их направлений: 0 — все одинаково (зеркало), 1 — хаос (матовое).' },
      { title: 'D — сколько граней смотрит в нужную сторону', text: 'GGX: `D = a² / (π · (nh²·(a² − 1) + 1)²)`, `a = rough²`. Пример для `rough = 0.5`: `a = 0.25`, `a² = 0.0625`; при `nh = 1` (нормаль точно по `h`): `dd = 1·(0.0625 − 1) + 1 = 0.0625`, `D = 0.0625 / (π · 0.0039) = 5.1`; при `nh = 0.9`: `dd = 0.81·(−0.9375) + 1 = 0.2406`, `D = 0.0625 / (π · 0.0579) = 0.34`. Резкий спад — пятно блика.' },
      { title: 'G и F', text: '`G` учитывает, что на косых углах грани затеняют друг друга (формула Шлика-GGX, `k = (rough + 1)² / 8`). `F` — уже знакомый Френель с `F0`: для диэлектрика 0.04, для металла — цвет самого металла (`mix(0.04, base, metal)`).' },
      { title: 'Сборка и энергия', text: 'Блик `spec = D·G·F / (4·nl·nv)`. То, что не отразилось (`1 − F`) и не поглотил металл (`1 − metal`), рассеялось: `diff = kd · base / π`. Сумма умножается на `nl` (закон Ламберта) и на яркость света `π`, чтобы деление на `π` у матовой части сократилось.', code: `return (diff + spec) * nl * PI;` },
    ],
    mistakes: [
      'Использовать `rough` вместо `a = rough²` в `D`: блик окажется слишком острым при малых значениях и «ползунок» будет работать неравномерно.',
      'Забыть `max(4.0·nl·nv, 1e-4)`: на краю шара `nv → 0`, деление на ноль даёт бесконечность и белые точки по контуру.',
      'Считать `F0` как `vec3(0.04)` всегда: металл потеряет цвет (серебристый блик вместо медного). У металла `F0 = base`.',
      'Не умножить на `nl`: освещённость не уменьшается к границе света и тени — шар выглядит плоским.',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const lambertQuiz = quiz({
  id: 'glsl-light-lambert-quiz',
  level: 'M',
  question: 'Угол между нормалью поверхности и направлением на источник света равен 60°. Какую долю света получает точка (по закону Ламберта)?',
  options: [
    { text: '0.5: cos 60° = 0.5', correct: true, explain: 'Яркость матовой поверхности — косинус угла: 0° → 1, 60° → 0.5, 90° → 0. Ту же величину даёт `dot(n, l)` для векторов длины 1.' },
    { text: 'Примерно 0.33: угол 60° — это треть от 180°', explain: 'Яркость не линейна по углу. Линейная «шкала» дала бы 1 − 60/90 = 0.33, но поверхность ловит именно косинус угла.' },
    { text: 'Около 0.87: cos 30° = 0.87, ведь 90° − 60° = 30°', explain: '0.87 — это косинус угла 30°, а у нас между нормалью и светом 60°. Не путайте угол с нормалью и угол с поверхностью (дополнительный до 90°).' },
    { text: '0: свет не доходит, потому что угол больше 45°', explain: 'Свет перестаёт доходить при угле 90° и больше, не при 45°.' },
  ],
});

export const blinnQuiz = quiz({
  id: 'glsl-light-blinn-quiz',
  level: 'M',
  question: 'Блик в Phong с показателем 32 выглядит хорошо. Какой показатель взять в Blinn-Phong, чтобы пятно получилось примерно такого же размера?',
  options: [
    { text: 'Около 128 — примерно в 4 раза больше', correct: true, explain: 'Угол между `r` и `v` в Phong вдвое больше угла между `n` и `h` в Blinn-Phong для той же точки. Для малых углов `cos^m(θ) ≈ exp(−mθ²/2)`, поэтому одинаковое пятно даёт `m_Blinn ≈ 4·m_Phong`. Проверка: при 0.1 рад `cos(0.2)^32 = 0.525`, `cos(0.1)^128 = 0.527`.' },
    { text: '32 — формулы одинаковы, нужен тот же показатель', explain: 'Формулы разные: в Blinn-Phong угол вдвое меньше, и пятно при том же показателе получается шире.' },
    { text: 'Около 8 — Blinn-Phong «острее»', explain: 'Наоборот: при том же показателе Blinn-Phong даёт пятно **шире**, поэтому показатель нужен больше, а не меньше.' },
    { text: 'Не зависит: показатель нужен только для яркости', explain: 'Показатель задаёт сужение конуса и размер пятна; яркость блика — отдельный множитель.' },
  ],
});

export const fresnelQuiz = quiz({
  id: 'glsl-light-fresnel-quiz',
  level: 'M',
  question: 'Стеклянный шар (`F0 = 0.04`). У самого края силуэта косинус угла `n·v` около 0.1. Сколько света отражается по Шлику?',
  options: [
    { text: 'Около 0.6 — больше половины, край блестит как зеркало', correct: true, explain: '`0.04 + 0.96·(1 − 0.1)^5 = 0.04 + 0.96·0.59 = 0.61`. В лоб (`n·v = 1`) — всего 0.04, но вскользь даже стекло работает почти как зеркало.' },
    { text: '0.04 — у стекла всегда 4 %', explain: '0.04 — это только взгляд «в лоб». Френель как раз описывает рост отражения к краю.' },
    { text: '0.1 — отражение равно косинусу', explain: 'Косинус — вход формулы, а не результат: результат считается через `(1 − cos)^5`.' },
    { text: 'Почти 0: пятая степень гасит значение', explain: 'Пятая степень гасит число, близкое к 0; но `1 − 0.1 = 0.9`, а `0.9^5 = 0.59` — немного убывает. Гасится лишь при взгляде в лоб.' },
  ],
});
