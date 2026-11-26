// Модель для GpuMemoryViz (урок 39/13): что остаётся в видеопамяти, когда сцене меняют геометрию и текстуру.
// Сцена: куб boxGeometry(1) с litMaterial и плоскость planeGeometry(2, 2) с texturedMaterial(текстура 1024 × 1024).
// «Сменить геометрию» — кубу дают новый boxGeometry(1); «сменить текстуру» — плоскости новую Texture 1024². Старый объект
// JavaScript становится мусором, но копия на видеокарте живёт в складе рендерера (Map держит ссылку), пока не вызван
// dispose(): ManagedGeometries.release удаляет VAO и буферы, Textures.release — текстуру. Программы от смены геометрии и
// текстуры не появляются — шейдеры те же.
// Считаем то, что видно из журнала recordGl (create* − delete*), и байты по складам рендерера: у геометрии — размер всех
// массивов атрибутов и индексов, у текстуры — ширина × высота × 4 (RGBA8, без mipmap). Сверено в Chrome (gpumemory.test.ts).

/** boxGeometry(1): 24 вершины × (3 координаты + 3 нормали) × 4 байта + 36 индексов × 2 байта. */
export const CUBE_BYTES = 24 * 6 * 4 + 36 * 2;
/** planeGeometry: 4 вершины × (3 + 3 + 2 uv) × 4 + 6 индексов × 2. */
export const PLANE_BYTES = 4 * 8 * 4 + 6 * 2;
export const TEX_SIZE = 1024;
export const TEXTURE_BYTES = TEX_SIZE * TEX_SIZE * 4;

export type Action = { kind: 'geometry' | 'texture'; dispose: boolean };

export interface Counts {
  /** Записи складов рендерера. */
  geometries: number;
  textures: number;
  programs: number;
  /** Живые объекты WebGL: create* − delete* по журналу. */
  buffers: number;
  vaos: number;
  glTextures: number;
  glPrograms: number;
  /** Байт на видеокарте по складам. */
  bytes: number;
}

/** Первый кадр: две геометрии (у куба 3 буфера: позиции, нормали, индексы; у плоскости 4 — ещё uv), 2 программы, 1 текстура. */
export const START: Counts = {
  geometries: 2,
  textures: 1,
  programs: 2,
  buffers: 7,
  vaos: 2,
  glTextures: 1,
  glPrograms: 2,
  bytes: CUBE_BYTES + PLANE_BYTES + TEXTURE_BYTES,
};

/** Счётчики после каждого действия (и кадра после него); первый элемент — после первого кадра. */
export function simulate(actions: Action[]): Counts[] {
  const out: Counts[] = [START];
  let c = START;
  for (const a of actions) {
    if (a.dispose) {
      out.push(c);                                       // старое ушло, новое пришло: всё как было
      continue;
    }
    c =
      a.kind === 'geometry'
        ? { ...c, geometries: c.geometries + 1, buffers: c.buffers + 3, vaos: c.vaos + 1, bytes: c.bytes + CUBE_BYTES }
        : { ...c, textures: c.textures + 1, glTextures: c.glTextures + 1, bytes: c.bytes + TEXTURE_BYTES };
    out.push(c);
  }
  return out;
}

export const mib = (bytes: number) => bytes / (1024 * 1024);
export const bytesText = (b: number) =>
  b >= 1024 * 1024 ? `${Number(mib(b).toFixed(2)).toLocaleString('ru-RU')} МиБ` : b >= 1024 ? `${Number((b / 1024).toFixed(1)).toLocaleString('ru-RU')} КиБ` : `${b} Б`;

// ───────── Сцена для настоящего WebGL: тот же код и в визуализации, и в тесте ─────────

/** Дописывается после MINI_THREE_13; buildMemoryScene(gl) → { renderer, scene, camera, swap(kind, dispose), stores() }. */
export const MEMORY_SCENE = `
function buildMemoryScene(gl) {
  const renderer = new Renderer(gl);
  const scene = new Scene();
  const camera = new PerspectiveCamera(50, 1, 0.1, 50);
  camera.position = [0, 0, 5];
  // Одни и те же байты для всех текстур: на видеокарте каждая всё равно своя копия
  const pixels = new Uint8Array(${TEX_SIZE} * ${TEX_SIZE} * 4);
  for (let i = 0; i < pixels.length; i += 4) {
    const x = (i / 4) % ${TEX_SIZE}, y = Math.floor(i / 4 / ${TEX_SIZE});
    const on = (x >> 7 ^ y >> 7) & 1;
    pixels.set(on ? [255, 200, 60, 255] : [40, 60, 140, 255], i);
  }
  const cube = new Mesh(boxGeometry(1), litMaterial([0.9, 0.4, 0.2]));
  cube.position = [-0.9, 0, 0];
  cube.rotation = [0.5, 0.6, 0];
  const plane = new Mesh(planeGeometry(2, 2), texturedMaterial(new Texture(pixels, ${TEX_SIZE}, ${TEX_SIZE}, 'nearest')));
  plane.position = [1.1, 0, 0];
  scene.add(cube);
  scene.add(plane);
  function swap(kind, dispose) {
    if (kind === 'geometry') {
      const old = cube.geometry;
      cube.geometry = boxGeometry(1);
      if (dispose) old.dispose();
    } else {
      const old = plane.material.uniforms.uMap.value;
      plane.material.uniforms.uMap.value = new Texture(pixels, ${TEX_SIZE}, ${TEX_SIZE}, 'nearest');
      if (dispose) old.dispose();
    }
  }
  function stores() {
    let bytes = 0;
    for (const geometry of renderer.geometries.map.keys()) {
      for (const a of Object.values(geometry.attributes)) bytes += a.array.byteLength;
      if (geometry.index) bytes += geometry.index.byteLength;
    }
    for (const t of renderer.textures.map.keys()) bytes += t.width * t.height * 4;
    return { geometries: renderer.geometries.map.size, textures: renderer.textures.map.size, programs: renderer.programs.byKey.size, bytes };
  }
  return { renderer, scene, camera, cube, swap, stores };
}
`;

/** Живые объекты WebGL по именам вызовов журнала. */
export function liveFromCalls(names: Iterable<string>) {
  const n: Record<string, number> = {};
  for (const name of names) n[name] = (n[name] ?? 0) + 1;
  const d = (a: string, b: string) => (n[a] ?? 0) - (n[b] ?? 0);
  return {
    buffers: d('createBuffer', 'deleteBuffer'),
    vaos: d('createVertexArray', 'deleteVertexArray'),
    glTextures: d('createTexture', 'deleteTexture'),
    glPrograms: d('createProgram', 'deleteProgram'),
  };
}
