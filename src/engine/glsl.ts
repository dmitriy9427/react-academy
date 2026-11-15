// Шейдерная среда (модуль 42): фрагментный шейдер GLSL ES 3.00 рисуется на настоящем GPU через WebGL2.
//
// Как устроено:
//  - ученик пишет фрагментный шейдер целиком, начиная с `#version 300 es` — без скрытых добавок, поэтому номера
//    строк в ошибках компилятора совпадают с редактором;
//  - вершинный шейдер дан: один треугольник на весь экран (без буферов, через gl_VertexID) и `out vec2 vUv`;
//  - тесты задач (env 'glsl') — обычные тесты harness, в них есть SHADER, render(), compile(), diff():
//    render рисует шейдер в float-текстуру и возвращает пиксели, тесты проверяют цвета в точках;
//  - в приложении рисует воркер (OffscreenCanvas), в `npm test` — настоящий Chrome (content/shader.test.ts).
//
// gpuKit и gpuRender не ссылаются ни на что снаружи: в тестах их исходник передаётся в браузер строкой.

export const BUILTIN_UNIFORMS = [
  'uTime', 'uResolution', 'uMouse', 'uMouseDown', 'uFrame', 'uState', 'uScene', 'uPrevious', 'uPass',
  'uModel', 'uView', 'uProjection', 'uCameraPos', 'uTexture', 'uTexture2', 'uTexture3',
] as const;

/**
 * Текстуры (урок 14): шейдер объявил `uniform sampler2D uTexture;` (`uTexture2`, `uTexture3`) — песочница кладёт в них
 * встроенные картинки 256×256 (рисуются кодом в gpuKit.textureImage, одинаково в превью и в тестах) с выбранными
 * фильтрацией и wrap. Строка 0 картинки — низ (v = 0), как у gl_FragCoord: texture(uTexture, uv) показывает её прямо.
 */
export const TEXTURE_UNIFORMS = ['uTexture', 'uTexture2', 'uTexture3'] as const;
export type TextureUniform = (typeof TEXTURE_UNIFORMS)[number];
export const TEXTURE_UNITS: Record<TextureUniform, number> = { uTexture: 3, uTexture2: 4, uTexture3: 5 };
export type TextureImageName = 'grid' | 'photo' | 'noise' | 'checker';
export const TEXTURE_IMAGES: Record<TextureImageName, string> = {
  photo: 'фото-заглушка',
  grid: 'тестовая сетка',
  noise: 'шум',
  checker: 'мелкая шахматка',
};
export type TextureFilter = 'nearest' | 'linear' | 'mipmap';
export type TextureWrap = 'repeat' | 'clamp' | 'mirror';
/** Своя картинка: RGBA 0..1 построчно снизу (в текстуре — 8 бит на канал). */
export interface CustomTextureImage {
  width: number;
  height: number;
  pixels: number[];
}
export interface TextureSettings {
  image: TextureImageName | CustomTextureImage;
  filter: TextureFilter;
  wrap: TextureWrap;
}
/** Поле `textures` песочницы и задачи: имя картинки или настройки целиком/частью. */
export type TextureConfig = Partial<Record<TextureUniform, TextureImageName | Partial<TextureSettings>>>;
export const DEFAULT_TEXTURES: Record<TextureUniform, TextureSettings> = {
  uTexture: { image: 'photo', filter: 'mipmap', wrap: 'repeat' },
  uTexture2: { image: 'noise', filter: 'mipmap', wrap: 'repeat' },
  uTexture3: { image: 'grid', filter: 'mipmap', wrap: 'repeat' },
};
const TEXTURE_RE = /^\s*uniform\s+(?:(?:lowp|mediump|highp)\s+)?sampler2D\s+(uTexture[23]?)\s*;/gm;
/** Какие из uTexture/uTexture2/uTexture3 объявлены в исходнике. */
export function usedTextures(source: string): TextureUniform[] {
  const found = new Set([...source.matchAll(TEXTURE_RE)].map((m) => m[1]));
  return TEXTURE_UNIFORMS.filter((n) => found.has(n));
}
/** Настройки → запрос к GPU. */
export function textureData(t: TextureSettings): TextureData {
  return typeof t.image === 'string' ? { image: t.image, filter: t.filter, wrap: t.wrap } : { ...t.image, filter: t.filter, wrap: t.wrap };
}
export function resolveTextures(config: TextureConfig = {}): Record<TextureUniform, TextureSettings> {
  const one = (n: TextureUniform): TextureSettings => {
    const c = config[n];
    return { ...DEFAULT_TEXTURES[n], ...(typeof c === 'string' ? { image: c } : c) };
  };
  return { uTexture: one('uTexture'), uTexture2: one('uTexture2'), uTexture3: one('uTexture3') };
}

/**
 * Режим «состояние между кадрами» (урок 18, ping-pong): шейдер объявил `uniform sampler2D uState;`.
 * Тогда каждый шаг он читает прошлый результат из uState и пишет новый — в другую текстуру; текстуры меняются местами.
 */
export const STATE_RE = /^\s*uniform\s+(?:(?:lowp|mediump|highp)\s+)?sampler2D\s+uState\s*;/m;
export const usesState = (source: string) => STATE_RE.test(source);

/**
 * Режим «постпроцессинг» (урок 17): шейдер объявил `uniform sampler2D uScene;` или `uPrevious`.
 * Сначала шейдер сцены рисует картинку в текстуру uScene, затем шейдер ученика проходит по ней `passes` раз:
 * uPass — номер прохода (0, 1, …), uPrevious — выход прошлого прохода (на проходе 0 — та же сцена). Последний проход
 * идёт на экран. Промежуточные текстуры — float (значения больше 1 не обрезаются), фильтр LINEAR, края CLAMP_TO_EDGE.
 */
export const POST_RE = /^\s*uniform\s+(?:(?:lowp|mediump|highp)\s+)?sampler2D\s+u(?:Scene|Previous)\s*;/m;
export const usesPost = (source: string) => !usesState(source) && POST_RE.test(source);

/**
 * Сцена по умолчанию для постпроцессинга: небо, пол в клетку в перспективе, три шара и два фонаря.
 * Фонари ярче 1 (HDR: 4–6) — на экране они просто белые, а bloom по ним видно. В альфе — глубина 0..1 (0 — близко).
 */
export const DEFAULT_SCENE = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
out vec4 fragColor;

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y; // y от −0.5 до 0.5, x — по пропорции
  vec3 col = mix(vec3(0.05, 0.06, 0.12), vec3(0.18, 0.12, 0.28), uv.y); // небо
  float depth = 1.0;

  // пол: строка экрана ниже горизонта (y = −0.05) — точка пола на расстоянии z
  if (p.y < -0.05) {
    float z = 0.3 / (-0.05 - p.y);
    vec2 floorXZ = vec2(p.x * z, z + uTime * 0.5);
    float cell = mod(floor(floorXZ.x) + floor(floorXZ.y), 2.0);
    col = mix(vec3(0.12, 0.13, 0.16), vec3(0.55, 0.57, 0.62), cell);
    col = mix(col, vec3(0.12, 0.1, 0.2), clamp(z / 12.0, 0.0, 1.0)); // дымка вдали
    depth = clamp(z / 12.0, 0.0, 1.0);
  }

  // шары: центр, радиус, цвет, глубина (ближний закрывает дальний)
  vec3 balls[3] = vec3[3](vec3(-0.45, 0.02, 0.2), vec3(0.08 + 0.08 * sin(uTime), -0.08, 0.15), vec3(0.52, 0.06, 0.17));
  vec3 colors[3] = vec3[3](vec3(0.95, 0.35, 0.25), vec3(0.25, 0.75, 0.45), vec3(0.3, 0.45, 0.95));
  float depths[3] = float[3](0.45, 0.3, 0.6);
  for (int i = 0; i < 3; i++) {
    vec2 d = p - balls[i].xy;
    float r = balls[i].z;
    if (dot(d, d) < r * r && depths[i] < depth) {
      vec3 n = vec3(d / r, sqrt(max(0.0, 1.0 - dot(d, d) / (r * r)))); // нормаль полусферы
      float light = max(0.0, dot(n, normalize(vec3(-0.5, 0.6, 0.7))));
      col = colors[i] * (0.15 + 0.85 * light);
      depth = depths[i];
    }
  }

  // фонари: маленькие и очень яркие (HDR)
  if (length(p - vec2(-0.12, 0.3)) < 0.025) { col = vec3(6.0, 5.0, 2.5); depth = 0.8; }
  if (length(p - vec2(0.3 + 0.1 * cos(uTime * 0.7), 0.22)) < 0.018) { col = vec3(4.0, 1.5, 4.0); depth = 0.7; }

  fragColor = vec4(col, depth);
}`;

export const FULLSCREEN_VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  // вершины 0, 1, 2 → (0,0), (2,0), (0,2): треугольник накрывает квадрат [0,1]² с запасом
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Показ состояния по умолчанию: текстура uState как есть (rgb, без обрезки — экран обрежет сам). */
export const STATE_COPY_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uState;
in vec2 vUv;
out vec4 fragColor;
void main() {
  fragColor = vec4(texture(uState, vUv).rgb, 1.0);
}`;

/**
 * Показ частиц (display: 'points'): каждая клетка состояния — частица, (r, g) — её позиция в долях экрана 0..1,
 * (b, a) — скорость в долях экрана за секунду (только для цвета). Вершинный шейдер сам достаёт данные по gl_VertexID через texelFetch — буферов вершин нет.
 */
export const POINTS_VERTEX = `#version 300 es
precision highp float;
uniform sampler2D uState;
uniform vec2 uResolution;
out float vSpeed;
void main() {
  ivec2 size = textureSize(uState, 0);
  ivec2 id = ivec2(gl_VertexID % size.x, gl_VertexID / size.x);
  vec4 s = texelFetch(uState, id, 0);
  vSpeed = length(s.zw);
  gl_Position = vec4(s.xy * 2.0 - 1.0, 0.0, 1.0);
  gl_PointSize = max(2.5, uResolution.x / 200.0);
}`;

export const POINTS_FRAGMENT = `#version 300 es
precision highp float;
in float vSpeed;
out vec4 fragColor;
void main() {
  if (length(gl_PointCoord - 0.5) > 0.5) discard;
  vec3 slow = vec3(0.15, 0.4, 1.0);
  vec3 fast = vec3(1.0, 0.6, 0.2);
  fragColor = vec4(mix(slow, fast, clamp(vSpeed * 2.5, 0.0, 1.0)) * 0.55, 1.0); // скорость 0.4 доли экрана в секунду и больше — оранжевый
}`;

// ───────────────────────── вершинный режим (урок 12) ─────────────────────────
//
// Если шейдер пишет gl_Position — это вершинный шейдер. Песочница рисует сетку (плоскость или сферу) с атрибутами
// `in vec3 position; in vec2 uv; in vec3 normal;` (имена как в Three.js) и матрицами uModel/uView/uProjection
// (орбитальная камера мышью), а фрагментный шейдер подбирает по выходам ученика: vUv — клетчатая раскраска,
// vNormal — освещение, vColor — свой цвет. Тесты читают выходы каждой вершины через transform feedback.

export const VERTEX_RE = /\bgl_Position\b/;
export const isVertexShader = (source: string) => VERTEX_RE.test(source);

export type MeshKind = 'plane' | 'sphere';
export interface MeshOptions {
  kind?: MeshKind;
  segments?: number;
  primitive?: 'triangles' | 'points';
}

export interface Varying {
  name: string;
  type: 'float' | 'vec2' | 'vec3' | 'vec4';
  size: number;
}

const VARYING_SIZE = { float: 1, vec2: 2, vec3: 3, vec4: 4 } as const;

/** Выходы вершинного шейдера (`out vec3 vNormal;`) — только float-типы: их можно прочитать transform feedback. */
export function vertexOutputs(source: string): Varying[] {
  const re = /^\s*(?:(?:smooth|centroid)\s+)?out\s+(?:(?:lowp|mediump|highp)\s+)?(float|vec2|vec3|vec4)\s+(\w+)\s*;/gm;
  return [...source.matchAll(re)].map(([, type, name]) => ({ name, type: type as Varying['type'], size: VARYING_SIZE[type as Varying['type']] }));
}

/** Что читать transform feedback: gl_Position, gl_PointSize (если шейдер его пишет) и выходы ученика. */
export function feedbackVaryings(source: string): Varying[] {
  const list: Varying[] = [{ name: 'gl_Position', type: 'vec4', size: 4 }];
  if (/\bgl_PointSize\s*=/.test(source)) list.push({ name: 'gl_PointSize', type: 'float', size: 1 });
  return list.concat(vertexOutputs(source));
}

/**
 * Фрагментный шейдер по выходам вершинного: объявляет только то, что вершинный шейдер передаёт (иначе — ошибка
 * линковки). vUv — клетка 10×10 (видно растяжение), vColor — цвет как есть, vNormal — рассеянный свет (Ламберт).
 */
export function meshFragment(vertex: string, points = false): string {
  const outs = vertexOutputs(vertex);
  const has = (name: string, type: Varying['type']) => outs.some((o) => o.name === name && o.type === type);
  const uv = has('vUv', 'vec2');
  const normal = has('vNormal', 'vec3');
  const color = has('vColor', 'vec3');
  return [
    '#version 300 es',
    'precision highp float;',
    uv && 'in vec2 vUv;',
    normal && 'in vec3 vNormal;',
    color && 'in vec3 vColor;',
    'out vec4 fragColor;',
    'void main() {',
    points && '  if (length(gl_PointCoord - 0.5) > 0.5) discard; // круглая точка',
    '  vec3 color = vec3(0.93, 0.56, 0.26);',
    uv && '  float check = mod(floor(vUv.x * 10.0) + floor(vUv.y * 10.0), 2.0); // клетка 10×10 по uv',
    uv && '  color = mix(vec3(0.96, 0.64, 0.32), vec3(0.52, 0.32, 0.62), check);',
    color && '  color = vColor;',
    normal && '  vec3 n = normalize(vNormal);',
    normal && '  if (!gl_FrontFacing) n = -n; // изнанка: нормаль смотрит от камеры',
    normal && '  float light = max(dot(n, normalize(vec3(0.5, 0.8, 0.3))), 0.0); // Ламберт, свет сверху-справа',
    normal && '  color *= 0.22 + 0.78 * light;',
    '  fragColor = vec4(color, 1.0);',
    '}',
  ].filter(Boolean).join('\n');
}

/** Каркас: рёбра треугольников поверх заливки. */
export const WIRE_FRAGMENT = `#version 300 es
precision highp float;
out vec4 fragColor;
void main() {
  fragColor = vec4(0.08, 0.09, 0.13, 1.0);
}`;

/** Цвет фона в вершинном режиме — и на экране, и в render() тестов. */
export const MESH_BACKGROUND: [number, number, number, number] = [0.07, 0.08, 0.11, 1];

// ── матрицы 4×4 по столбцам (как ждёт uniformMatrix4fv без транспонирования) ──

export type Mat4 = number[];
export type Vec3 = [number, number, number];

export const identity = (): Mat4 => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** Перспектива OpenGL: fovY — угол обзора по вертикали (радианы), z в NDC от −1 (near) до 1 (far). */
export function perspective(fovY: number, aspect: number, near: number, far: number): Mat4 {
  const f = 1 / Math.tan(fovY / 2);
  const nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
}

/** Матрица вида: камера в eye смотрит на target; после неё камера в начале координат и смотрит вдоль −Z. */
export function lookAt(eye: Vec3, target: Vec3, up: Vec3 = [0, 1, 0]): Mat4 {
  const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const norm = (a: Vec3): Vec3 => {
    const l = Math.hypot(...a) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  };
  const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = norm(sub(eye, target));
  const x = norm(cross(up, z));
  const y = cross(z, x);
  return [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
}

/** Орбитальная камера: угол вокруг оси Y (yaw), высота над плоскостью (pitch), расстояние до цели. */
export interface Orbit {
  yaw: number;
  pitch: number;
  distance: number;
  /** Угол обзора по вертикали, радианы. */
  fov?: number;
  target?: Vec3;
}

export const DEFAULT_ORBIT: Orbit = { yaw: 0.6, pitch: 0.6, distance: 3.6, fov: Math.PI / 4 };

export function orbitEye({ yaw, pitch, distance, target = [0, 0, 0] }: Orbit): Vec3 {
  return [
    target[0] + distance * Math.cos(pitch) * Math.sin(yaw),
    target[1] + distance * Math.sin(pitch),
    target[2] + distance * Math.cos(pitch) * Math.cos(yaw),
  ];
}

/** uniforms камеры для вершинного шейдера: uModel (единичная), uView, uProjection, uCameraPos. */
export function cameraUniforms(orbit: Orbit, aspect: number) {
  const eye = orbitEye(orbit);
  return {
    uModel: identity(),
    uView: lookAt(eye, orbit.target ?? [0, 0, 0]),
    uProjection: perspective(orbit.fov ?? Math.PI / 4, aspect, 0.1, 100),
    uCameraPos: eye,
  };
}

export type UniformValue = number | boolean | number[];
export type UniformValues = Record<string, UniformValue>;

export interface GpuRequest {
  fragment: string;
  width: number;
  height: number;
  uniforms?: UniformValues;
  /** Вершинный шейдер; по умолчанию FULLSCREEN_VERTEX. */
  vertex?: string;
  /**
   * Ping-pong: сколько шагов симуляции сделать (шейдер читает uState — результат прошлого шага).
   * Без поля — один обычный проход. width × height — размер текстур состояния.
   */
  steps?: number;
  /** Начальное состояние: RGBA построчно снизу вверх (width·height·4 чисел). Без него — нули. */
  init?: number[];
  /** uFrame первого шага (по умолчанию 0; когда задан init — 1, чтобы шейдер не затёр его своим `uFrame == 0`). */
  frame?: number;
  /** Вершинный режим: нарисовать сетку (vertex — шейдер ученика) с буфером глубины. */
  mesh?: MeshOptions;
  /**
   * Вершинный режим, transform feedback: прогнать вершины через vertex и вернуть его выходы (без рисования).
   * position/uv/normal — атрибуты подряд (по 3, 2, 3 числа на вершину), varyings — что читать, components — сумма их размеров.
   */
  transform?: { position: number[]; uv: number[]; normal: number[]; varyings: string[]; components: number };
  /**
   * Постпроцессинг: сначала сцена (свой фрагментный шейдер или готовые пиксели RGBA построчно снизу) рисуется в
   * текстуру uScene, затем fragment прогоняется `passes` раз (uPass, uPrevious).
   */
  scene?: { fragment?: string; pixels?: number[] };
  passes?: number;
  /**
   * Текстуры uTexture/uTexture2/uTexture3 (блоки 3, 4, 5): встроенная картинка по имени или свои пиксели RGBA 0..1 построчно
   * снизу (хранятся в 8 битах, как обычная картинка: 0.5 → 128/255).
   */
  textures?: Partial<Record<TextureUniform, TextureData>>;
}

export interface TextureData {
  image?: TextureImageName;
  width?: number;
  height?: number;
  pixels?: number[];
  filter: TextureFilter;
  wrap: TextureWrap;
}

export interface GpuResult {
  ok: boolean;
  /** Где сломалось: компиляция вершинного/фрагментного шейдера, линковка, нет WebGL2. */
  stage?: 'vertex' | 'fragment' | 'link' | 'context';
  log?: string;
  width: number;
  height: number;
  /** RGBA построчно снизу вверх (как gl_FragCoord), без ограничения 0..1, если есть float-рендер. */
  pixels?: number[];
  float?: boolean;
  /** transform feedback: выходы всех вершин подряд (components чисел на вершину). */
  outputs?: number[];
}

/** Компиляция программы и установка uniforms — общее для живого превью и для тестов. */
export function gpuKit() {
  type GL = WebGL2RenderingContext;
  type Err = { stage: 'vertex' | 'fragment' | 'link'; log: string };

  function compileShader(gl: GL, type: number, source: string): WebGLShader | string {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
    const log = gl.getShaderInfoLog(shader) || 'Шейдер не скомпилировался (компилятор не сообщил причину)';
    gl.deleteShader(shader);
    return log;
  }

  function createProgram(gl: GL, vertex: string, fragment: string, varyings?: string[]): WebGLProgram | Err {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vertex);
    if (typeof vs === 'string') return { stage: 'vertex', log: vs };
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragment);
    if (typeof fs === 'string') {
      gl.deleteShader(vs);
      return { stage: 'fragment', log: fs };
    }
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    // transform feedback: какие выходы вершинного шейдера записывать в буфер — задаётся до линковки
    if (varyings) gl.transformFeedbackVaryings(program, varyings, gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
    const log = gl.getProgramInfoLog(program) || 'Программа не слинковалась';
    gl.deleteProgram(program);
    return { stage: 'link', log };
  }

  /** Активные uniforms программы: имя → тип и location. Неиспользуемые компилятор выбрасывает — их здесь нет. */
  function activeUniforms(gl: GL, program: WebGLProgram) {
    const out: Record<string, { type: number; size: number; loc: WebGLUniformLocation }> = {};
    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let i = 0; i < count; i++) {
      const info = gl.getActiveUniform(program, i);
      if (!info) continue;
      const name = info.name.replace(/\[0\]$/, '');
      const loc = gl.getUniformLocation(program, info.name);
      if (loc) out[name] = { type: info.type, size: info.size, loc };
    }
    return out;
  }

  function setUniforms(gl: GL, uniforms: ReturnType<typeof activeUniforms>, values: Record<string, unknown>) {
    for (const name in uniforms) {
      if (!(name in values)) continue;
      const { type, loc } = uniforms[name];
      const raw = values[name];
      const v = (Array.isArray(raw) ? raw : [raw]).map((x) => (typeof x === 'boolean' ? (x ? 1 : 0) : Number(x)));
      switch (type) {
        case gl.FLOAT: gl.uniform1fv(loc, v); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(loc, v); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(loc, v); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(loc, v); break;
        case gl.INT: case gl.BOOL: gl.uniform1iv(loc, v.map(Math.round)); break;
        case gl.INT_VEC2: case gl.BOOL_VEC2: gl.uniform2iv(loc, v.map(Math.round)); break;
        case gl.INT_VEC3: case gl.BOOL_VEC3: gl.uniform3iv(loc, v.map(Math.round)); break;
        case gl.INT_VEC4: case gl.BOOL_VEC4: gl.uniform4iv(loc, v.map(Math.round)); break;
        case gl.FLOAT_MAT2: gl.uniformMatrix2fv(loc, false, v); break;
        case gl.FLOAT_MAT3: gl.uniformMatrix3fv(loc, false, v); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(loc, false, v); break;
        case gl.SAMPLER_2D: gl.uniform1iv(loc, v.map(Math.round)); break;
        default: break;
      }
    }
  }

  /**
   * Сетка для вершинного шейдера. plane — квадрат 2×2 в плоскости XZ (y = 0, нормаль +Y), uv: u вдоль x,
   * v от ближнего края (z = 1) к дальнему; sphere — сфера радиуса 1 (как SphereGeometry в Three.js).
   */
  function geometry(kind: 'plane' | 'sphere' = 'plane', segments = 32) {
    const position: number[] = [];
    const uv: number[] = [];
    const normal: number[] = [];
    const index: number[] = [];
    const cols = kind === 'sphere' ? segments * 2 : segments;
    const rows = segments;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const u = i / cols;
        const v = j / rows;
        if (kind === 'sphere') {
          const theta = Math.PI * (1 - v); // v = 0 — южный полюс, v = 1 — северный
          const phi = 2 * Math.PI * u;
          const p = [-Math.cos(phi) * Math.sin(theta), Math.cos(theta), Math.sin(phi) * Math.sin(theta)];
          position.push(p[0], p[1], p[2]);
          normal.push(p[0], p[1], p[2]);
        } else {
          position.push(-1 + 2 * u, 0, 1 - 2 * v);
          normal.push(0, 1, 0);
        }
        uv.push(u, v);
      }
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = j * (cols + 1) + i;
        const b = a + 1;
        const c = a + cols + 1;
        const d = c + 1;
        index.push(a, b, c, b, d, c);
      }
    }
    const lines: number[] = [];
    for (let t = 0; t < index.length; t += 3) lines.push(index[t], index[t + 1], index[t + 1], index[t + 2], index[t + 2], index[t]);
    return { position, uv, normal, index, lines, count: position.length / 3 };
  }

  /** Атрибут по имени: если шейдер его не объявил или не использует (location −1) — пропустить. */
  function attribute(gl: GL, program: WebGLProgram, name: string, data: number[], size: number) {
    const loc = gl.getAttribLocation(program, name);
    if (loc < 0) return;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  }

  // ── встроенные картинки для текстур (урок 14): рисуются кодом, одинаково в превью, воркере и тестах ──
  const imageCache = new Map<string, Uint8Array>();

  /** Целочисленный хеш узла решётки → 0..1 (как PCG из урока 10, только на JS). */
  function hash(x: number, y: number, seed: number) {
    let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(seed, 0x9e3779b9);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  /** Value noise с периодом period узлов (бесшовный по обеим осям). */
  function vnoise(x: number, y: number, period: number, seed: number) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const w = (i: number) => ((i % period) + period) % period;
    const a = hash(w(xi), w(yi), seed);
    const b = hash(w(xi + 1), w(yi), seed);
    const c = hash(w(xi), w(yi + 1), seed);
    const d = hash(w(xi + 1), w(yi + 1), seed);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  /** FBM: октавы удваивают частоту и период — сумма остаётся бесшовной. */
  function fbm(u: number, v: number, base: number, octaves: number, seed: number) {
    let sum = 0;
    let amp = 0.5;
    let total = 0;
    for (let o = 0; o < octaves; o++) {
      const f = base << o;
      sum += amp * vnoise(u * f, v * f, f, seed + o);
      total += amp;
      amp *= 0.5;
    }
    return sum / total;
  }

  /** Цвет фото-заглушки в точке (u, v): небо, солнце, облака, горы, холмы с елями, озеро с отражением, берег. */
  function photoColor(u: number, v: number): number[] {
    const H = 0.36; // горизонт (уровень воды)
    const mix = (a: number[], b: number[], t: number) => a.map((x, i) => x + (b[i] - x) * Math.min(1, Math.max(0, t)));
    const land = (x: number, y: number): number[] => {
      const t = (y - H) / (1 - H);
      let c = mix([0.98, 0.66, 0.38], [0.16, 0.34, 0.68], Math.pow(t, 0.6));
      const d = Math.hypot((x - 0.72) * 1.0, y - 0.66);
      c = mix(c, [1, 0.93, 0.75], Math.exp(-d * 9) * 0.8);
      if (d < 0.055) c = [1, 0.97, 0.86];
      const cloud = fbm(x * 1.0, y * 3.0, 4, 4, 11);
      c = mix(c, [0.97, 0.95, 0.98], Math.max(0, cloud - 0.55) * 2.2 * Math.min(1, t * 2));
      const far = H + 0.08 + 0.2 * fbm(x, 0.5, 3, 5, 21);
      if (y < far) {
        const haze = (y - H) / (far - H);
        c = mix([0.36, 0.4, 0.55], [0.55, 0.58, 0.7], haze * 0.6);
        if (y > far - 0.025 && fbm(x * 4, y * 4, 8, 2, 5) > 0.45) c = [0.92, 0.94, 0.98]; // снег на гребне
      }
      const near = H + 0.03 + 0.08 * fbm(x, 0.25, 2, 4, 31);
      if (y < near) {
        const g = fbm(x * 2, y * 2, 16, 3, 41);
        c = [0.1 + 0.08 * g, 0.24 + 0.12 * g, 0.12 + 0.05 * g];
      }
      // ели на холмах: треугольники с основанием на линии холма
      for (let k = 0; k < 9; k++) {
        const tx = 0.05 + k * 0.11 + 0.04 * hash(k, 3, 77);
        const base = H + 0.03 + 0.08 * fbm(tx, 0.25, 2, 4, 31) - 0.01;
        const th = 0.06 + 0.05 * hash(k, 9, 77);
        const rel = (y - base) / th;
        if (rel >= 0 && rel <= 1 && Math.abs(x - tx) < 0.022 * (1 - rel)) c = [0.05, 0.14 + 0.04 * hash(k, 1, 7), 0.08];
      }
      return c;
    };
    if (v >= H) return land(u, v);
    if (v < 0.07 + 0.02 * Math.sin(u * 9)) {
      const s = fbm(u * 3, v * 3, 32, 2, 51);
      return [0.55 + 0.15 * s, 0.45 + 0.12 * s, 0.32 + 0.1 * s]; // песок у берега
    }
    const depth = (H - v) / H;
    const ripple = 0.012 * Math.sin(v * 260 + 6 * fbm(u, v, 4, 2, 61)) * (0.3 + depth);
    const r = land(u + ripple, 2 * H - v);
    return mix(r, [0.06, 0.18, 0.28], 0.35 + 0.35 * depth);
  }

  /** Встроенная картинка size×size, RGBA8, строка 0 — низ. */
  function textureImage(name: string, size = 256) {
    const key = `${name}@${size}`;
    let data = imageCache.get(key);
    if (!data) {
      data = new Uint8Array(size * size * 4);
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const u = (x + 0.5) / size;
          const v = (y + 0.5) / size;
          let c: number[];
          if (name === 'grid') {
            // 8×8 клеток: цвет клетки зависит от (u, v), через одну темнее; белые линии по границам; буква F — видно,
            // перевёрнута картинка или отражена
            const cell = size / 8;
            const i = Math.floor(x / cell);
            const j = Math.floor(y / cell);
            const k = (i + j) % 2 ? 0.55 : 1;
            c = [((i + 0.5) / 8) * k, ((j + 0.5) / 8) * k, 0.6 * k];
            if (x % cell === 0 || y % cell === 0) c = [1, 1, 1];
            const F =
              (u >= 0.4 && u < 0.45 && v >= 0.34 && v < 0.66) ||
              (v >= 0.6 && v < 0.66 && u >= 0.4 && u < 0.62) ||
              (v >= 0.47 && v < 0.53 && u >= 0.4 && u < 0.56);
            if (F) c = [1, 1, 1];
          } else if (name === 'checker') {
            const s = Math.max(1, size / 64); // 64×64 клетки по 4 пикселя
            const b = (Math.floor(x / s) + Math.floor(y / s)) % 2;
            c = [b, b, b];
          } else if (name === 'noise') {
            const n = Math.min(1, Math.max(0, (fbm(u, v, 8, 5, 3) - 0.5) * 1.8 + 0.5));
            c = [n, n, n];
          } else {
            c = photoColor(u, v);
          }
          const i4 = (y * size + x) * 4;
          for (let ch = 0; ch < 3; ch++) data[i4 + ch] = Math.round(Math.min(1, Math.max(0, c[ch])) * 255);
          data[i4 + 3] = 255;
        }
      imageCache.set(key, data);
    }
    return { width: size, height: size, data };
  }

  /** Создать текстуру из TextureData на текущем активном блоке и задать фильтр, wrap и mipmaps. */
  function uploadTexture(gl: GL, t: { image?: string; width?: number; height?: number; pixels?: number[]; filter: string; wrap: string }) {
    const img = t.pixels
      ? { width: t.width ?? 1, height: t.height ?? 1, data: Uint8Array.from(t.pixels, (c) => Math.round(Math.min(1, Math.max(0, c)) * 255)) }
      : textureImage(t.image ?? 'photo');
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, img.width, img.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, img.data);
    const wrap = t.wrap === 'clamp' ? gl.CLAMP_TO_EDGE : t.wrap === 'mirror' ? gl.MIRRORED_REPEAT : gl.REPEAT;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    const near = t.filter === 'nearest';
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, near ? gl.NEAREST : gl.LINEAR);
    if (t.filter === 'mipmap') {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, near ? gl.NEAREST : gl.LINEAR);
    }
    return tex;
  }

  /** Положить текстуры в блоки 3 (uTexture), 4 (uTexture2) и 5 (uTexture3); активным остаётся блок 0. */
  function bindTextures(gl: GL, textures: Record<string, Parameters<typeof uploadTexture>[1] | undefined> = {}) {
    const made: WebGLTexture[] = [];
    for (const [name, unit] of [['uTexture', 3], ['uTexture2', 4], ['uTexture3', 5]] as const) {
      const t = textures[name];
      if (!t) continue;
      gl.activeTexture(gl.TEXTURE0 + unit);
      made.push(uploadTexture(gl, t));
    }
    gl.activeTexture(gl.TEXTURE0);
    return made;
  }

  return { compileShader, createProgram, activeUniforms, setUniforms, geometry, attribute, textureImage, uploadTexture, bindTextures };
}

/** Нарисовать шейдер один раз и прочитать все пиксели. Вызывается в воркере или в браузере теста. */
export function gpuRender(req: GpuRequest, vertexDefault: string): GpuResult {
  const kit = gpuKit();
  const { width, height } = req;
  const fail = (stage: GpuResult['stage'], log: string): GpuResult => ({ ok: false, stage, log, width, height });

  const canvas = new OffscreenCanvas(width, height);
  const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true }) as WebGL2RenderingContext | null;
  if (!gl) return fail('context', 'Браузер не дал WebGL2: шейдеры здесь не запустить');
  const lose = () => gl.getExtension('WEBGL_lose_context')?.loseContext();

  const program = kit.createProgram(gl, req.vertex ?? vertexDefault, req.fragment, req.transform?.varyings);
  if (!(program instanceof WebGLProgram)) {
    lose();
    return fail(program.stage, program.log);
  }

  // float-текстура: значения не обрезаются до 0..1 и не округляются до 1/255 — тесты видят точные числа
  const float = !!gl.getExtension('EXT_color_buffer_float');
  const makeTarget = (data: Float32Array | null) => {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, width, height, 0, gl.RGBA, gl.FLOAT, data);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE,
      data ? Uint8Array.from(data, (c) => Math.round(Math.min(1, Math.max(0, c)) * 255)) : null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    // REPEAT: сосед за правым краем — первый столбец (поле «тор», как в игре «Жизнь» на GPU)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb };
  };

  gl.viewport(0, 0, width, height);
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  kit.bindTextures(gl, req.textures);
  const active = kit.activeUniforms(gl, program);
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const base: Record<string, unknown> = {
    uTime: 0, uFrame: 0, uMouse: [0, 0], uMouseDown: 0, uResolution: [width, height], uState: 0, uScene: 1, uPrevious: 2, uPass: 0,
    uTexture: 3, uTexture2: 4, uTexture3: 5,
    uModel: I, uView: I, uProjection: I, uCameraPos: [0, 0, 0],
    ...req.uniforms,
  };

  if (req.transform) {
    // transform feedback: вершинный шейдер считает, растеризации нет, выходы пишутся в буфер подряд
    const t = req.transform;
    const count = t.position.length / 3;
    kit.attribute(gl, program, 'position', t.position, 3);
    kit.attribute(gl, program, 'uv', t.uv, 2);
    kit.attribute(gl, program, 'normal', t.normal, 3);
    kit.setUniforms(gl, active, base);
    const out = gl.createBuffer();
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, out);
    gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, count * t.components * 4, gl.STATIC_READ);
    const tf = gl.createTransformFeedback();
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, tf);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, out);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, count);
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, null);
    const data = new Float32Array(count * t.components);
    gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, out);
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, data);
    lose();
    return { ok: true, width, height, outputs: Array.from(data) };
  }

  if (req.mesh) {
    // сетка с глубиной: ближний треугольник закрывает дальний
    if (float) {
      makeTarget(null);
      const depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    }
    const g = kit.geometry(req.mesh.kind, req.mesh.segments);
    kit.attribute(gl, program, 'position', g.position, 3);
    kit.attribute(gl, program, 'uv', g.uv, 2);
    kit.attribute(gl, program, 'normal', g.normal, 3);
    kit.setUniforms(gl, active, base);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0.07, 0.08, 0.11, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (req.mesh.primitive === 'points') {
      gl.drawArrays(gl.POINTS, 0, g.count);
    } else {
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.index), gl.STATIC_DRAW);
      gl.drawElements(gl.TRIANGLES, g.index.length, gl.UNSIGNED_INT, 0);
    }
  } else if (req.scene) {
    // постпроцессинг: сцена → текстура S; проходы пишут по очереди в A и B, каждый читает прошлый (uPrevious) и S (uScene).
    // Фильтр LINEAR: выборка между центрами texel смешивает соседей (так работают blur с «бесплатными» выборками).
    // RGBA32F фильтруется только с OES_texture_float_linear, иначе — RGBA16F (фильтруется всегда, точность ~3 знака).
    const linear32 = float && !!gl.getExtension('OES_texture_float_linear');
    const postTarget = (data: Float32Array | null) => {
      const tex = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (float) gl.texImage2D(gl.TEXTURE_2D, 0, linear32 ? gl.RGBA32F : gl.RGBA16F, width, height, 0, gl.RGBA, gl.FLOAT, data);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE,
        data ? Uint8Array.from(data, (c) => Math.round(Math.min(1, Math.max(0, c)) * 255)) : null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, null);
      const fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fb };
    };
    const S = postTarget(req.scene.pixels ? Float32Array.from(req.scene.pixels) : null);
    if (req.scene.fragment) {
      const sp = kit.createProgram(gl, vertexDefault, req.scene.fragment);
      if (!(sp instanceof WebGLProgram)) {
        lose();
        return fail(sp.stage, `Шейдер сцены (не твой) не собрался:\n${sp.log}`);
      }
      gl.useProgram(sp);
      gl.bindFramebuffer(gl.FRAMEBUFFER, S.fb);
      kit.setUniforms(gl, kit.activeUniforms(gl, sp), base);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(program);
    }
    const pair = [postTarget(null), postTarget(null)];
    const n = Math.max(1, Math.round(req.passes ?? 1));
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, S.tex);
    for (let i = 0; i < n; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, pair[i % 2].fb);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, i === 0 ? S.tex : pair[(i - 1) % 2].tex);
      kit.setUniforms(gl, active, { ...base, uPass: i });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, pair[(n - 1) % 2].fb);
  } else if (req.steps === undefined) {
    if (float) makeTarget(null);
    kit.setUniforms(gl, active, base);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  } else {
    // ping-pong: читаем из одной текстуры, пишем в другую, меняем местами. Читать и писать одну и ту же нельзя:
    // пиксели считаются параллельно, и сосед мог бы увидеть уже новое значение (WebGL такое запрещает).
    const pair = [makeTarget(req.init ? Float32Array.from(req.init) : null), makeTarget(null)];
    const frame0 = req.frame ?? (req.init ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0);
    for (let i = 0; i < req.steps; i++) {
      const src = pair[i % 2];
      const dst = pair[(i + 1) % 2];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      kit.setUniforms(gl, active, { ...base, uFrame: frame0 + i, uTime: (frame0 + i) / 60, ...req.uniforms });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, pair[req.steps % 2].fb);
  }

  let pixels: number[];
  if (float) {
    const buf = new Float32Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.FLOAT, buf);
    pixels = Array.from(buf);
  } else {
    const buf = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    pixels = Array.from(buf, (b) => b / 255);
  }
  lose();
  return { ok: true, width, height, pixels, float };
}

// ───────────────────────── разбор лога компилятора ─────────────────────────

export interface GlslError {
  /** Номер строки в исходнике (с 1) или null, если компилятор строку не назвал. */
  line: number | null;
  /** Текст компилятора без префикса «ERROR: 0:12:». */
  message: string;
  /** Пояснение по-русски для частых ошибок. */
  hint?: string;
}

const HINTS: [RegExp, string][] = [
  [/undeclared identifier/, 'Имя не объявлено: опечатка, переменная объявлена ниже или внутри другого блока, или забыт `uniform`.'],
  [/cannot convert from '(?:const )?int' to '(?:\w+ )?float'|wrong operand types.*int.*float|wrong operand types.*float.*int/,
    'В GLSL нет неявного перевода int → float: пиши `1.0`, а не `1`, или `float(i)`.'],
  [/cannot convert from/, 'Типы не совпадают: справа и слева должно быть одно и то же (например, `vec3` нельзя присвоить `vec4` — допиши компонент или возьми `.xyz`).'],
  [/wrong operand types/, 'Операция для таких типов не определена: проверь размерность векторов (vec2 с vec3 не складываются) и int/float.'],
  [/not enough data provided for construction/, 'В конструкторе мало чисел: `vec4` нужно 4 компонента (`vec4(color, 1.0)`, где color — vec3).'],
  [/too many arguments/, 'В конструкторе или вызове лишние аргументы.'],
  [/syntax error/, 'Синтаксис: чаще всего пропущена `;` в конце предыдущей строки или лишняя/недостающая скобка.'],
  [/supported in GLSL ES 3\.00 and above only|version directive must occur|#version/, 'Шейдер компилируется как старый GLSL ES 1.0: `#version 300 es` должна быть самой первой строкой — без пустой строки и комментария перед ней.'],
  [/No precision specified/, 'Во фрагментном шейдере у float нет точности по умолчанию: добавь `precision highp float;`.'],
  [/function does not return a value/, 'Функция объявлена с типом результата, но не во всех ветках есть `return`.'],
  [/no matching overloaded function found/, 'Нет такой функции с такими типами аргументов: проверь число и типы аргументов (например, `mix(vec3, vec3, float)`).'],
  [/redefinition/, 'Имя объявлено второй раз в той же области видимости.'],
  [/l-value required|can't modify/, 'Этому нельзя присвоить значение: uniform, `in`-переменная и константа только для чтения.'],
  [/must explicitly write to|gl_FragColor/, 'В GLSL ES 3.00 нет `gl_FragColor`: объяви `out vec4 fragColor;` и пиши в него.'],
  [/'texture2D' : no matching|texture2D/, 'В GLSL ES 3.00 функция называется `texture`, а не `texture2D`.'],
  [/'(?:attribute|varying)' : Illegal use of reserved word/, 'В GLSL ES 3.00 вместо `attribute`/`varying` пишут `in` и `out`.'],
];

export function explainGlslMessage(message: string): string | undefined {
  return HINTS.find(([re]) => re.test(message))?.[1];
}

/**
 * Лог компилятора → список ошибок. Формат ANGLE (Chrome, Firefox, Safari): «ERROR: 0:12: 'x' : undeclared identifier».
 * Повторы «compilation terminated» и пустые строки отбрасываются.
 */
export function parseInfoLog(log: string): GlslError[] {
  const errors: GlslError[] = [];
  for (const raw of log.split('\n')) {
    const text = raw.trim();
    if (!text || /compilation terminated|errors? compiling|^\d+ compilation errors?/i.test(text)) continue;
    const m = /^(?:ERROR|WARNING):\s*\d+:(\d+):\s*(.*)$/.exec(text);
    const line = m ? Number(m[1]) : null;
    const message = (m ? m[2] : text.replace(/^(?:ERROR|WARNING):\s*/, '')).trim();
    const hint = explainGlslMessage(message);
    errors.push(hint ? { line: line || null, message, hint } : { line: line || null, message });
  }
  return errors;
}

export function formatGlslErrors(errors: GlslError[], stage?: GpuResult['stage']): string {
  const where = stage === 'vertex' ? 'вершинный шейдер' : stage === 'link' ? 'линковка программы' : 'шейдер';
  const lines = errors.map((e) => `${e.line ? `строка ${e.line}: ` : ''}${e.message}${e.hint ? `\n  → ${e.hint}` : ''}`);
  return `Не компилируется ${where}:\n${lines.join('\n')}`;
}

// ───────────────────────── слайдеры для своих uniforms ─────────────────────────

export type UniformControl =
  | { name: string; kind: 'range'; int: boolean; min: number; max: number; step: number; value: number }
  | { name: string; kind: 'color'; value: [number, number, number] }
  | { name: string; kind: 'toggle'; value: boolean }
  | { name: string; kind: 'vec2'; min: number; max: number; step: number; value: [number, number] };

const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h.padEnd(6, '0');
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) / 255) as [number, number, number];
};

/**
 * Свои uniforms из исходника и подсказки в комментарии на той же строке:
 *   uniform float uRadius; // @range 0 1 0.3     — слайдер: min max [значение] [шаг]
 *   uniform int uCount;    // @range 1 12 5      — целый слайдер
 *   uniform vec2 uCenter;  // @range 0 1 0.5     — два слайдера
 *   uniform vec3 uColor;   // @color #ff8800     — выбор цвета
 *   uniform bool uGrid;    // @toggle true       — флажок
 * Без подсказки: float — слайдер 0..1, vec3 — цвет, bool — флажок. Встроенные (uTime…) не показываются.
 */
export function parseUniformControls(source: string): UniformControl[] {
  const out: UniformControl[] = [];
  const re = /^\s*uniform\s+(?:(?:lowp|mediump|highp)\s+)?(float|int|bool|vec2|vec3)\s+(\w+)\s*;[^\n]*?(?:\/\/\s*(@\w+)([^\n]*))?$/gm;
  for (const m of source.matchAll(re)) {
    const [, type, name, tag, rest = ''] = m;
    if ((BUILTIN_UNIFORMS as readonly string[]).includes(name)) continue;
    const words = rest.trim().split(/[\s,]+/).filter(Boolean);
    // числа идут подряд после метки; дальше — свободный комментарий («— сколько вспышек в секунду»)
    const firstText = words.findIndex((w) => !/^[-+]?(\d+\.?\d*|\.\d+)$/.test(w));
    const args = tag === '@range' ? words.slice(0, firstText === -1 ? words.length : firstText) : words;
    const nums = args.map(Number);
    if (type === 'bool' || tag === '@toggle') {
      out.push({ name, kind: 'toggle', value: args[0] === 'true' || args[0] === '1' });
    } else if (type === 'vec3') {
      out.push({ name, kind: 'color', value: hexToRgb(tag === '@color' && args[0] ? args[0] : '#ffffff') });
    } else {
      const int = type === 'int';
      const [min = 0, max = int ? 10 : 1] = tag === '@range' ? nums : [];
      const value = tag === '@range' && args[2] !== undefined ? nums[2] : min;
      const step = tag === '@range' && args[3] !== undefined ? nums[3] : int ? 1 : (max - min) / 200;
      if (type === 'vec2') out.push({ name, kind: 'vec2', min, max, step, value: [value, value] });
      else out.push({ name, kind: 'range', int, min, max, step, value });
    }
  }
  return out;
}

export function controlValues(controls: UniformControl[]): UniformValues {
  return Object.fromEntries(controls.map((c) => [c.name, c.value]));
}

// ───────────────────────── картинка для тестов ─────────────────────────

export type RGBA = [number, number, number, number];

/** Результат render() в тестах: пиксели с началом координат внизу слева, как у gl_FragCoord. */
export class ShaderImage {
  constructor(
    readonly width: number,
    readonly height: number,
    readonly data: number[],
    /** true — значения точные (float), false — округлены до 1/255 и обрезаны до 0..1. */
    readonly float: boolean,
  ) {}

  /** Пиксель по номеру: x — столбец слева, y — строка снизу. */
  px(x: number, y: number): RGBA {
    const cx = Math.min(this.width - 1, Math.max(0, Math.floor(x)));
    const cy = Math.min(this.height - 1, Math.max(0, Math.floor(y)));
    const i = (cy * this.width + cx) * 4;
    return [this.data[i], this.data[i + 1], this.data[i + 2], this.data[i + 3]];
  }

  /** Пиксель под точкой uv (0..1 по каждой оси, (0,0) — низ слева). */
  at(u: number, v: number): RGBA {
    return this.px(u * this.width, v * this.height);
  }

  /** Цвет как на экране: каждый канал обрезан до 0..1. */
  screen(u: number, v: number): RGBA {
    return this.at(u, v).map((c) => Math.min(1, Math.max(0, c))) as RGBA;
  }

  /** Средний цвет всей картинки. */
  mean(): RGBA {
    const sum = [0, 0, 0, 0];
    for (let i = 0; i < this.data.length; i++) sum[i % 4] += this.data[i];
    const n = this.width * this.height;
    return sum.map((s) => s / n) as RGBA;
  }
}

/** Среднее отличие двух картинок по RGB (как на экране, 0..1): 0 — одинаковые. */
export function imageDiff(a: ShaderImage, b: ShaderImage): number {
  if (a.width !== b.width || a.height !== b.height) throw new Error(`Разные размеры: ${a.width}×${a.height} и ${b.width}×${b.height}`);
  const clamp = (c: number) => Math.min(1, Math.max(0, c));
  let sum = 0;
  for (let i = 0; i < a.data.length; i++) if (i % 4 !== 3) sum += Math.abs(clamp(a.data[i]) - clamp(b.data[i]));
  return sum / (a.width * a.height * 3);
}

export interface RenderOptions {
  /** Размер картинки, по умолчанию 32×32. */
  size?: [number, number];
  uniforms?: UniformValues;
  /**
   * Постпроцессинг (шейдер читает uScene/uPrevious): сцена — шейдер GLSL (строка), функция (x, y) → [r, g, b, a]
   * или картинка прошлого render. По умолчанию DEFAULT_SCENE.
   */
  scene?: string | StateInit;
  /** Постпроцессинг: сколько проходов (uPass = 0..passes−1), по умолчанию 1. */
  passes?: number;
  /**
   * Текстуры uTexture/uTexture2: имя встроенной картинки, картинка прошлого render, функция (x, y) → [r, g, b, a]
   * (размер — поле size, по умолчанию 4×4) или объект { image, size, filter, wrap }. Чего не задано — как в
   * DEFAULT_TEXTURES (uTexture — photo, uTexture2 — noise, uTexture3 — grid; mipmap, repeat).
   */
  textures?: TextureTestConfig;
}

export type TextureTestImage = TextureImageName | CustomTextureImage | ShaderImage | ((x: number, y: number) => number[]);
export type TextureTestConfig = Partial<
  Record<TextureUniform, TextureTestImage | { image?: TextureTestImage; size?: [number, number]; filter?: TextureFilter; wrap?: TextureWrap }>
>;

/** Запросы текстур для тех uTexture/uTexture2, что объявлены в исходниках. */
function textureRequests(sources: string, config: TextureTestConfig = {}): GpuRequest['textures'] {
  const used = usedTextures(sources);
  for (const name of Object.keys(config))
    if (!used.includes(name as TextureUniform))
      throw new Error(`Шейдер не объявил \`uniform sampler2D ${name};\` — текстуру ${name} ему не передать`);
  if (used.length === 0) return undefined;
  const out: NonNullable<GpuRequest['textures']> = {};
  for (const name of used) {
    const raw = config[name];
    // объект настроек — тот, у кого нет pixels (иначе это сама картинка) и кто не ShaderImage
    type Opts = { image?: TextureTestImage; size?: [number, number]; filter?: TextureFilter; wrap?: TextureWrap };
    const c: Opts = typeof raw === 'object' && !(raw instanceof ShaderImage) && !('pixels' in raw) ? raw : { image: raw };
    const filter = c.filter ?? DEFAULT_TEXTURES[name].filter;
    const wrap = c.wrap ?? DEFAULT_TEXTURES[name].wrap;
    const image = c.image ?? DEFAULT_TEXTURES[name].image;
    if (typeof image === 'string') out[name] = { image: image as TextureImageName, filter, wrap };
    else if (!(image instanceof ShaderImage) && typeof image === 'object') out[name] = { ...image, filter, wrap };
    else {
      const [width, height] = image instanceof ShaderImage ? [image.width, image.height] : c.size ?? [4, 4];
      out[name] = { width, height, pixels: initPixels(image, width, height), filter, wrap };
    }
  }
  return out;
}

/** Встроенная картинка текстуры как ShaderImage (значения — n/255, как их вернёт texture() с NEAREST). */
export function textureImage(name: TextureImageName, size = 256): ShaderImage {
  const img = gpuKit().textureImage(name, size);
  return new ShaderImage(img.width, img.height, Array.from(img.data, (b) => b / 255), false);
}

export type StateInit = ShaderImage | ((x: number, y: number) => number[]);

export interface SimulateOptions extends RenderOptions {
  /** Сколько шагов ping-pong сделать (по умолчанию 1). */
  steps?: number;
  /**
   * Начальное состояние: функция (x, y) → [r, g, b, a] (x — столбец, y — строка снизу) или картинка прошлого simulate.
   * Если задано, первый шаг идёт с uFrame = 1 — ветка `if (uFrame == 0)` шейдера его не затрёт.
   */
  init?: StateInit;
  /** uFrame первого шага (по умолчанию 0, а с init — 1). */
  frame?: number;
}

function initPixels(init: StateInit, width: number, height: number): number[] {
  if (init instanceof ShaderImage) {
    if (init.width !== width || init.height !== height) throw new Error(`init ${init.width}×${init.height}, а size ${width}×${height}`);
    return init.data.slice();
  }
  const out: number[] = [];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [r = 0, g = 0, b = 0, a = 0] = init(x, y);
      out.push(r, g, b, a);
    }
  return out;
}

// ── вершинный режим в тестах ──

/** Вершина для transform(): [x, y, z] или объект с атрибутами (uv и normal по умолчанию — как у плоскости). */
export type VertexInput = number[] | { position: number[]; uv?: number[]; normal?: number[] };

export interface TransformOptions {
  /** Свои вершины; без них — вершины сетки mesh (по умолчанию плоскость 8×8 делений, 81 вершина). */
  points?: VertexInput[];
  mesh?: MeshOptions;
  /** uModel, uView, uProjection по умолчанию единичные: gl_Position.xyz — та же точка, что в мире. */
  uniforms?: UniformValues;
  /** Текстуры для вершинного шейдера (displacement), как в render. */
  textures?: TextureTestConfig;
}

/** Выход одной вершины: gl_Position, NDC (после деления на w), gl_PointSize и выходы шейдера по именам. */
export interface VertexOut {
  /** Что пришло в атрибуты. */
  input: { position: number[]; uv: number[]; normal: number[] };
  position: number[];
  ndc: number[];
  pointSize?: number;
  [varying: string]: unknown;
}

export interface MeshRenderOptions extends RenderOptions {
  mesh?: MeshOptions;
  /** Камера: по умолчанию DEFAULT_ORBIT (yaw 0.6, pitch 0.6, distance 3.6). */
  camera?: Partial<Orbit>;
  /** Свой фрагментный шейдер; по умолчанию подобранный по выходам (meshFragment). */
  fragment?: string;
}

/** Запрос «только скомпилировать» — для любого режима (вершинный шейдер — с подобранным фрагментным). */
export function compileRequest(source: string): GpuRequest {
  return isVertexShader(source)
    ? { vertex: source, fragment: meshFragment(source), width: 1, height: 1 }
    : { fragment: source, width: 1, height: 1 };
}

function vertexInputs(opts: TransformOptions) {
  let list: { position: number[]; uv: number[]; normal: number[] }[];
  if (opts.points) {
    list = opts.points.map((p) => {
      const o = Array.isArray(p) ? { position: p } : p;
      const [x = 0, y = 0, z = 0] = o.position;
      return { position: [x, y, z], uv: o.uv ?? [(x + 1) / 2, (1 - z) / 2], normal: o.normal ?? [0, 1, 0] };
    });
  } else {
    const g = gpuKit().geometry(opts.mesh?.kind, opts.mesh?.segments ?? 8);
    list = Array.from({ length: g.count }, (_, i) => ({
      position: g.position.slice(i * 3, i * 3 + 3),
      uv: g.uv.slice(i * 2, i * 2 + 2),
      normal: g.normal.slice(i * 3, i * 3 + 3),
    }));
  }
  return list;
}

/**
 * Глобальные имена для тестов задач env 'glsl'. gpu — как рисовать (воркер или браузер теста).
 * Вершинный шейдер (пишет gl_Position) получает transform/render сетки, фрагментный — render/simulate.
 */
export function shaderTestGlobals(source: string, gpu: (req: GpuRequest) => Promise<GpuResult>): Record<string, unknown> {
  return isVertexShader(source) ? vertexTestGlobals(source, gpu) : fragmentTestGlobals(source, gpu);
}

/** Тесты фрагментного шейдера: render — картинка, simulate — ping-pong. */
export function fragmentTestGlobals(source: string, gpu: (req: GpuRequest) => Promise<GpuResult>) {
  const run = async (req: GpuRequest) => {
    const res = await gpu(req);
    if (!res.ok || !res.pixels) throw new Error(formatGlslErrors(parseInfoLog(res.log ?? ''), res.stage));
    return new ShaderImage(req.width, req.height, res.pixels, !!res.float);
  };
  const draw = async (fragment: string, options: RenderOptions = {}) => {
    fragment = fragment.trim(); // эталон в тестах — шаблонная строка с переводом строки в начале
    const scene = options.scene;
    const [width, height] = options.size ?? (scene instanceof ShaderImage ? [scene.width, scene.height] : [32, 32]);
    if (!usesPost(fragment)) {
      if (scene !== undefined || options.passes !== undefined)
        throw new Error('Шейдер не объявил `uniform sampler2D uScene;` (или uPrevious) — ему неоткуда читать сцену');
      return run({ fragment, width, height, uniforms: options.uniforms, textures: textureRequests(fragment, options.textures) });
    }
    return run({
      fragment,
      width,
      height,
      uniforms: options.uniforms,
      textures: textureRequests(fragment + (typeof scene === 'string' ? scene : scene === undefined ? DEFAULT_SCENE : ''), options.textures),
      scene: typeof scene === 'string' || scene === undefined
        ? { fragment: (scene ?? DEFAULT_SCENE).trim() }
        : { pixels: initPixels(scene, width, height) },
      passes: options.passes ?? 1,
    });
  };
  const sim = async (fragment: string, options: SimulateOptions = {}) => {
    const [width, height] = options.size ?? (options.init instanceof ShaderImage ? [options.init.width, options.init.height] : [32, 32]);
    if (!usesState(fragment)) throw new Error('Шейдер не объявил `uniform sampler2D uState;` — ему неоткуда читать прошлое состояние');
    return run({
      fragment,
      width,
      height,
      uniforms: options.uniforms,
      steps: options.steps ?? 1,
      textures: textureRequests(fragment, options.textures),
      init: options.init ? initPixels(options.init, width, height) : undefined,
      frame: options.frame,
    });
  };
  return {
    SHADER: source,
    /** Нарисовать шейдер ученика. */
    render: (options?: RenderOptions) => draw(source, options),
    /** Нарисовать другой шейдер (например, эталон для сравнения). */
    renderSource: (fragment: string, options?: RenderOptions) => draw(fragment, options),
    /** Ping-pong: сделать steps шагов шейдера ученика и вернуть последнее состояние. */
    simulate: (options?: SimulateOptions) => sim(source, options),
    /** То же для другого шейдера. */
    simulateSource: (fragment: string, options?: SimulateOptions) => sim(fragment, options),
    /** Скомпилировать без проверки картинки: { ok, errors }. */
    compile: async (fragment: string = source) => {
      const res = await gpu({ fragment, width: 1, height: 1 });
      return { ok: res.ok, stage: res.stage, errors: res.ok ? [] : parseInfoLog(res.log ?? '') };
    },
    diff: imageDiff,
    /** Встроенная картинка текстуры (photo, grid, noise, checker) — посчитать ожидаемое в тесте. */
    textureImage,
  };
}

/** Тесты вершинного шейдера: transform() — выходы каждой вершины, render() — картинка сетки с камерой. */
export function vertexTestGlobals(source: string, gpu: (req: GpuRequest) => Promise<GpuResult>) {
  const fail = (res: GpuResult) => new Error(formatGlslErrors(parseInfoLog(res.log ?? ''), res.stage));
  const transform = async (vertex: string, opts: TransformOptions = {}): Promise<VertexOut[]> => {
    vertex = vertex.trim(); // эталон в тестах — шаблонная строка с переводом строки в начале
    const inputs = vertexInputs(opts);
    const varyings = feedbackVaryings(vertex);
    const components = varyings.reduce((n, v) => n + v.size, 0);
    const res = await gpu({
      vertex,
      fragment: meshFragment(vertex, true),
      width: 1,
      height: 1,
      uniforms: opts.uniforms,
      textures: textureRequests(vertex, opts.textures),
      transform: {
        position: inputs.flatMap((v) => v.position),
        uv: inputs.flatMap((v) => v.uv),
        normal: inputs.flatMap((v) => v.normal),
        varyings: varyings.map((v) => v.name),
        components,
      },
    });
    if (!res.ok || !res.outputs) throw fail(res);
    const data = res.outputs;
    return inputs.map((input, i) => {
      const out: VertexOut = { input, position: [], ndc: [] };
      let k = i * components;
      for (const v of varyings) {
        const val = data.slice(k, k + v.size);
        k += v.size;
        if (v.name === 'gl_Position') out.position = val;
        else if (v.name === 'gl_PointSize') out.pointSize = val[0];
        else out[v.name] = v.size === 1 ? val[0] : val;
      }
      const w = out.position[3];
      out.ndc = [out.position[0] / w, out.position[1] / w, out.position[2] / w];
      return out;
    });
  };
  const draw = async (vertex: string, opts: MeshRenderOptions = {}) => {
    vertex = vertex.trim();
    const [width, height] = opts.size ?? [32, 32];
    const mesh = { kind: 'plane' as const, segments: 32, ...opts.mesh };
    const camera = { ...DEFAULT_ORBIT, ...opts.camera };
    const req: GpuRequest = {
      vertex,
      fragment: opts.fragment ?? meshFragment(vertex, mesh.primitive === 'points'),
      width,
      height,
      mesh,
      uniforms: { ...cameraUniforms(camera, width / height), ...opts.uniforms },
      textures: textureRequests(vertex + (opts.fragment ?? ''), opts.textures),
    };
    const res = await gpu(req);
    if (!res.ok || !res.pixels) throw fail(res);
    return new ShaderImage(width, height, res.pixels, !!res.float);
  };
  return {
    SHADER: source,
    /** Прогнать вершины через шейдер ученика (transform feedback): массив выходов по вершинам. */
    transform: (opts?: TransformOptions) => transform(source, opts),
    /** То же для другого вершинного шейдера (эталон). */
    transformSource: (vertex: string, opts?: TransformOptions) => transform(vertex, opts),
    /** Нарисовать сетку шейдером ученика с камерой. */
    render: (opts?: MeshRenderOptions) => draw(source, opts),
    renderSource: (vertex: string, opts?: MeshRenderOptions) => draw(vertex, opts),
    compile: async (vertex: string = source) => {
      const res = await gpu(compileRequest(vertex));
      return { ok: res.ok, stage: res.stage, errors: res.ok ? [] : parseInfoLog(res.log ?? '') };
    },
    diff: imageDiff,
    /** uniforms камеры (uModel, uView, uProjection, uCameraPos) — как в живом превью. */
    camera: (orbit: Partial<Orbit> = {}, aspect = 1) => cameraUniforms({ ...DEFAULT_ORBIT, ...orbit }, aspect),
  };
}
