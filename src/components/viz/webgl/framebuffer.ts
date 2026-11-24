// Модель для FramebufferViz (урок 39/09): куда пишет draw call и откуда читает сэмплер.
// Три своих framebuffer (A, B, C), три текстуры (A, B, C), экран 8×8 (framebuffer по умолчанию, null).
// Модель знает: какой framebuffer привязан, что к нему прикреплено, полон ли он (checkFramebufferStatus),
// viewport (bindFramebuffer его НЕ меняет), какая текстура в юните 0 и что программы делают с пикселями.
// Ошибки — как в Chrome: прикрепить к экрану — INVALID_OPERATION; рисовать или чистить неполный framebuffer —
// INVALID_FRAMEBUFFER_OPERATION; программа читает текстуру, в которую сейчас пишет, — INVALID_OPERATION (петля
// обратной связи), а clear в той же ситуации проходит. Сверено с WebGL2 в Chrome: framebuffer.test.ts выполняет тот
// же код (SETUP_CODE + callToCode) и сравнивает экран, каждую текстуру, ошибки и статусы.

export type Name = 'A' | 'B' | 'C';
export type ProgName = 'scene' | 'copy' | 'invert' | 'trail';
export type RGBA = [number, number, number, number];
export type Rect = [number, number, number, number];

export interface Img {
  w: number;
  h: number;
  /** RGBA8, строки снизу вверх. */
  px: Uint8Array;
}

export type FbCall =
  | { op: 'bindFramebuffer'; fb: Name | null }
  | { op: 'bindTexture'; tex: Name }
  | { op: 'texImage2D'; w: number; h: number }
  | { op: 'framebufferTexture2D'; tex: Name }
  | { op: 'viewport'; rect: Rect }
  | { op: 'clear'; color: RGBA }
  | { op: 'checkStatus' }
  | { op: 'draw'; prog: ProgName };

export type Status = 'FRAMEBUFFER_COMPLETE' | 'FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT' | 'FRAMEBUFFER_INCOMPLETE_ATTACHMENT';

export interface FbState {
  /** Что привязано к FRAMEBUFFER: null — экран. */
  bound: Name | null;
  /** Что прикреплено к COLOR_ATTACHMENT0 каждого framebuffer. */
  attach: Record<Name, Name | null>;
  /** Память текстуры (null — texImage2D ещё не вызывали). */
  tex: Record<Name, Img | null>;
  screen: Img;
  /** Текстура в юните 0 (из него читает сэмплер uSrc). */
  unit0: Name | null;
  viewport: Rect;
  /** Результат последнего вызова. */
  error: 'INVALID_OPERATION' | 'INVALID_FRAMEBUFFER_OPERATION' | null;
  status: Status | null;
  /** Последний draw/clear: куда писал и откуда читал (для стрелок). */
  wrote: 'screen' | Name | null;
  read: Name | null;
  /** Сколько пикселей перекрашено последним draw/clear. */
  painted: number;
}

export const SCREEN_W = 8;
export const SCREEN_H = 8;

const byte = (c: number) => Math.round(Math.min(1, Math.max(0, c)) * 255);
const img = (w: number, h: number): Img => ({ w, h, px: new Uint8Array(w * h * 4) });

export function initialState(): FbState {
  return {
    bound: null,
    attach: { A: null, B: null, C: null },
    tex: { A: null, B: null, C: null },
    screen: img(SCREEN_W, SCREEN_H),
    unit0: null,
    viewport: [0, 0, SCREEN_W, SCREEN_H],
    error: null,
    status: null,
    wrote: null,
    read: null,
    painted: 0,
  };
}

/** Сцена: жёлтый круг (центр 0.4; 0.6, радиус 0.25), под ним зелёная полоса, фон тёмно-синий. Как SCENE_FS. */
export const YELLOW: RGBA = [255, 204, 0, 255];
export const GREEN: RGBA = [51, 153, 51, 255];
export const NAVY: RGBA = [51, 51, 102, 255];
export function scenePixel(u: number, v: number): RGBA {
  if ((u - 0.4) ** 2 + (v - 0.6) ** 2 < 0.0625) return YELLOW;
  if (v < 0.25) return GREEN;
  return NAVY;
}

function sample(t: Img, u: number, v: number): RGBA {
  // NEAREST + CLAMP_TO_EDGE
  const x = Math.min(t.w - 1, Math.max(0, Math.floor(u * t.w)));
  const y = Math.min(t.h - 1, Math.max(0, Math.floor(v * t.h)));
  const i = (y * t.w + x) * 4;
  return [t.px[i], t.px[i + 1], t.px[i + 2], t.px[i + 3]];
}

export function status(s: FbState, fb: Name): Status {
  const t = s.attach[fb];
  if (!t) return 'FRAMEBUFFER_INCOMPLETE_MISSING_ATTACHMENT';
  return s.tex[t] ? 'FRAMEBUFFER_COMPLETE' : 'FRAMEBUFFER_INCOMPLETE_ATTACHMENT';
}

/** Куда сейчас пишет рисование: картинка экрана или текстура. */
function target(s: FbState): Img | null {
  if (s.bound === null) return s.screen;
  const t = s.attach[s.bound];
  return t ? s.tex[t] : null;
}

const cloneImg = (i: Img): Img => ({ w: i.w, h: i.h, px: i.px.slice() });

export function step(prev: FbState, c: FbCall): FbState {
  const s: FbState = {
    ...prev,
    attach: { ...prev.attach },
    tex: { ...prev.tex },
    error: null,
    status: null,
    wrote: null,
    read: null,
    painted: 0,
  };
  switch (c.op) {
    case 'bindFramebuffer':
      s.bound = c.fb;
      break;
    case 'bindTexture':
      s.unit0 = c.tex;
      break;
    case 'texImage2D':
      if (s.unit0) s.tex[s.unit0] = img(c.w, c.h);
      break;
    case 'framebufferTexture2D':
      if (s.bound === null) s.error = 'INVALID_OPERATION';
      else s.attach[s.bound] = c.tex;
      break;
    case 'viewport':
      s.viewport = c.rect.slice() as Rect;
      break;
    case 'checkStatus':
      s.status = s.bound === null ? 'FRAMEBUFFER_COMPLETE' : status(s, s.bound);
      break;
    case 'clear':
    case 'draw': {
      if (s.bound !== null && status(s, s.bound) !== 'FRAMEBUFFER_COMPLETE') {
        s.error = 'INVALID_FRAMEBUFFER_OPERATION';
        break;
      }
      const reads = c.op === 'draw' && c.prog !== 'scene';
      const writeTex = s.bound === null ? null : s.attach[s.bound];
      if (reads && s.unit0 && s.unit0 === writeTex) {
        s.error = 'INVALID_OPERATION'; // петля обратной связи: ничего не нарисовано
        s.wrote = writeTex;
        s.read = s.unit0;
        break;
      }
      const dst = cloneImg(target(s)!);
      const src = reads && s.unit0 ? s.tex[s.unit0] : null;
      let painted = 0;
      if (c.op === 'clear') {
        const b = c.color.map(byte);
        for (let i = 0; i < dst.w * dst.h; i++) dst.px.set(b, i * 4);
        painted = dst.w * dst.h;
      } else {
        const [vx, vy, vw, vh] = s.viewport;
        for (let y = Math.max(0, vy); y < Math.min(dst.h, vy + vh); y++)
          for (let x = Math.max(0, vx); x < Math.min(dst.w, vx + vw); x++) {
            const u = (x + 0.5 - vx) / vw;
            const v = (y + 0.5 - vy) / vh;
            let out: RGBA;
            if (c.prog === 'scene') out = scenePixel(u, v);
            else if (!src) out = [0, 0, 0, 255]; // в юните нет текстуры с памятью: сэмплер читает (0, 0, 0, 1)
            else if (c.prog === 'copy') out = sample(src, u, v);
            else if (c.prog === 'invert') {
              const p = sample(src, u, v);
              out = [255 - p[0], 255 - p[1], 255 - p[2], 255];
            } else {
              // trail: если сосед слева жёлтый — взять его (жёлтое «течёт» вправо на пиксель за проход)
              const left = sample(src, u - 1 / src.w, v);
              out = left[0] > 229 ? left : sample(src, u, v);
            }
            dst.px.set(out, (y * dst.w + x) * 4);
            painted++;
          }
      }
      if (s.bound === null) s.screen = dst;
      else s.tex[writeTex!] = dst;
      s.wrote = s.bound === null ? 'screen' : writeTex;
      s.read = reads ? s.unit0 : null;
      s.painted = painted;
      break;
    }
  }
  return s;
}

export function simulate(calls: FbCall[]): FbState[] {
  const out = [initialState()];
  for (const c of calls) out.push(step(out[out.length - 1], c));
  return out;
}

// ── Код для настоящего WebGL2 ─────────────────────────────────────────────────────────────────────────────────

const VS = `#version 300 es
out vec2 vUv;
void main() {
  // полноэкранный треугольник без буфера: вершины 0, 1, 2 → (-1,-1), (3,-1), (-1,3)
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FS: Record<ProgName, string> = {
  scene: `
void main() {
  if (distance(vUv, vec2(0.4, 0.6)) < 0.25) color = vec4(1.0, 0.8, 0.0, 1.0);
  else if (vUv.y < 0.25) color = vec4(0.2, 0.6, 0.2, 1.0);
  else color = vec4(0.2, 0.2, 0.4, 1.0);
}`,
  copy: `
uniform sampler2D uSrc;
void main() { color = texture(uSrc, vUv); }`,
  invert: `
uniform sampler2D uSrc;
void main() { color = vec4(1.0 - texture(uSrc, vUv).rgb, 1.0); }`,
  trail: `
uniform sampler2D uSrc;
void main() {
  vec4 left = texture(uSrc, vUv - vec2(1.0 / float(textureSize(uSrc, 0).x), 0.0));
  color = left.r > 0.9 ? left : texture(uSrc, vUv);
}`,
};

export const FRAGMENT_SOURCES = FS;

/** Подготовка, общая для визуализации и теста: программы, текстуры (NEAREST, CLAMP), framebuffer A, B, C. */
export const SETUP_CODE = `
const VS = ${JSON.stringify(VS)};
const head = '#version 300 es\\nprecision highp float;\\nin vec2 vUv;\\nout vec4 color;\\n';
const FS = ${JSON.stringify(FS)};
const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
const prog = {};
for (const name of Object.keys(FS)) {
  const p = gl.createProgram();
  gl.attachShader(p, compile(gl.VERTEX_SHADER, VS));
  gl.attachShader(p, compile(gl.FRAGMENT_SHADER, head + FS[name]));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
  prog[name] = p;
}
const tex = {}, fb = {};
for (const n of ['A', 'B', 'C']) {
  tex[n] = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex[n]);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  fb[n] = gl.createFramebuffer();
}
gl.bindTexture(gl.TEXTURE_2D, null);
gl.bindVertexArray(gl.createVertexArray());
`;

const num = (n: number) => String(Math.round(n * 100) / 100);

/** Вызов как код (строки через \n). */
export function callToCode(c: FbCall): string {
  switch (c.op) {
    case 'bindFramebuffer':
      return `gl.bindFramebuffer(gl.FRAMEBUFFER, ${c.fb ? `fb.${c.fb}` : 'null'});`;
    case 'bindTexture':
      return `gl.bindTexture(gl.TEXTURE_2D, tex.${c.tex});`;
    case 'texImage2D':
      return `gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, ${c.w}, ${c.h}, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);`;
    case 'framebufferTexture2D':
      return `gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.${c.tex}, 0);`;
    case 'viewport':
      return `gl.viewport(${c.rect.join(', ')});`;
    case 'clear':
      return `gl.clearColor(${c.color.map(num).join(', ')});\ngl.clear(gl.COLOR_BUFFER_BIT);`;
    case 'checkStatus':
      return 'gl.checkFramebufferStatus(gl.FRAMEBUFFER);';
    case 'draw':
      return `gl.useProgram(prog.${c.prog});\ngl.drawArrays(gl.TRIANGLES, 0, 3);`;
  }
}

export interface FbScenario {
  id: string;
  label: string;
  notes: Record<number, string>;
  calls: FbCall[];
}

const DARK: RGBA = [0.1, 0.1, 0.1, 1];

/** Нарисовать сцену в текстуру `t` через framebuffer `f` размером w×h. */
const renderScene = (f: Name, t: Name, w: number, h: number): FbCall[] => [
  { op: 'bindFramebuffer', fb: f },
  { op: 'bindTexture', tex: t },
  { op: 'texImage2D', w, h },
  { op: 'framebufferTexture2D', tex: t },
  { op: 'viewport', rect: [0, 0, w, h] },
  { op: 'draw', prog: 'scene' },
];

export const SCENARIOS: FbScenario[] = [
  {
    id: 'rtt',
    label: 'Рендер в текстуру',
    calls: [
      { op: 'bindFramebuffer', fb: 'A' },
      { op: 'checkStatus' },
      { op: 'bindTexture', tex: 'A' },
      { op: 'texImage2D', w: 4, h: 4 },
      { op: 'framebufferTexture2D', tex: 'A' },
      { op: 'checkStatus' },
      { op: 'viewport', rect: [0, 0, 4, 4] },
      { op: 'draw', prog: 'scene' },
      { op: 'bindFramebuffer', fb: null },
      { op: 'viewport', rect: [0, 0, 8, 8] },
      { op: 'draw', prog: 'copy' },
    ],
    notes: {
      0: 'Подготовка уже сделана (код под схемой): четыре программы, текстуры A, B, C с фильтром NEAREST и пустые framebuffer A, B, C. Сейчас привязан экран — framebuffer по умолчанию, null.',
      1: 'bindFramebuffer(FRAMEBUFFER, fb.A): теперь все draw call и clear пишут в framebuffer A. Но к нему ещё ничего не прикреплено — писать некуда.',
      2: 'checkFramebufferStatus отвечает MISSING_ATTACHMENT: «нет ни одного вложения». Рисовать в такой framebuffer — ошибка INVALID_FRAMEBUFFER_OPERATION.',
      4: 'texImage2D с data = null выделяет память текстуре A: 4×4 пикселя, все (0, 0, 0, 0). null значит «заполнять нечем, только выдели».',
      5: 'framebufferTexture2D прикрепляет текстуру A к COLOR_ATTACHMENT0 привязанного framebuffer. Это не копия: framebuffer хранит ссылку на текстуру.',
      6: 'COMPLETE — можно рисовать.',
      7: 'viewport — это НЕ часть framebuffer: при bindFramebuffer он не меняется. Цель 4×4, значит и viewport (0, 0, 4, 4).',
      8: 'Draw call программы scene пишет в текстуру A: 16 пикселей. Экран не изменился — он всё ещё пустой.',
      9: 'bindFramebuffer(null) — снова рисуем на экран. Текстура A осталась с картинкой.',
      10: 'Экран 8×8 — viewport снова на весь экран.',
      11: 'Программа copy читает текстуру из юнита 0 (там A — её привязали на шаге 3) и рисует на весь экран. Картинка 4×4 растянута вдвое: NEAREST даёт крупные квадраты.',
    },
  },
  {
    id: 'viewport',
    label: 'Забытый viewport',
    calls: [
      { op: 'bindFramebuffer', fb: 'A' },
      { op: 'bindTexture', tex: 'A' },
      { op: 'texImage2D', w: 4, h: 4 },
      { op: 'framebufferTexture2D', tex: 'A' },
      { op: 'draw', prog: 'scene' },
      { op: 'bindFramebuffer', fb: null },
      { op: 'draw', prog: 'copy' },
      { op: 'viewport', rect: [0, 0, 4, 4] },
      { op: 'clear', color: DARK },
      { op: 'draw', prog: 'copy' },
    ],
    notes: {
      0: 'Тот же рендер в текстуру 4×4, но viewport не трогаем: он остался (0, 0, 8, 8) — размер экрана.',
      5: 'Сцена растянута на 8×8, а у цели только 4×4: в текстуру попала левая нижняя четверть картинки (всё, что за краем, отброшено). Ошибки нет — ничего не сообщит, что картинка не та.',
      7: 'На экране — та самая четверть, растянутая вдвое: зелёная полоса толстая, от круга виден край.',
      8: 'Обратная ошибка: viewport(0, 0, 4, 4) поставили для цели и забыли вернуть.',
      9: 'clear viewport не смотрит — залит весь экран.',
      10: 'А draw call рисует только в левую нижнюю четверть экрана: «картинка в углу» — самый частый симптом забытого viewport после рендера в текстуру.',
    },
  },
  {
    id: 'loop',
    label: 'Петля обратной связи',
    calls: [
      ...renderScene('A', 'A', 8, 8),
      { op: 'draw', prog: 'invert' },
      { op: 'bindFramebuffer', fb: 'B' },
      { op: 'bindTexture', tex: 'B' },
      { op: 'texImage2D', w: 8, h: 8 },
      { op: 'framebufferTexture2D', tex: 'B' },
      { op: 'bindTexture', tex: 'A' },
      { op: 'draw', prog: 'invert' },
    ],
    notes: {
      6: 'Сцена в текстуре A 8×8. Framebuffer A всё ещё привязан, текстура A — в юните 0.',
      7: 'Хотим инвертировать картинку «на месте»: программа invert читает текстуру A и пишет… в неё же. WebGL отвечает INVALID_OPERATION и не рисует ничего: это петля обратной связи (feedback loop). Видеокарта читает и пишет пиксели параллельно и через кэши — результат был бы непредсказуем, поэтому WebGL запрещает это сразу.',
      8: 'Чтобы ничего не ломать, рисуем в другую текстуру. Framebuffer B…',
      11: '…с текстурой B 8×8 в COLOR_ATTACHMENT0.',
      12: 'Читать будем из A: кладём её в юнит 0.',
      13: 'invert читает A, пишет в B — разные текстуры, ошибки нет. В B — негатив: жёлтый (255, 204, 0) стал (0, 51, 255). Заметь: clear в ту же текстуру, из которой читают, был бы разрешён — он ничего не читает.',
    },
  },
  {
    id: 'pingpong',
    label: 'Ping-pong',
    calls: [
      ...renderScene('A', 'A', 8, 8),
      { op: 'bindFramebuffer', fb: 'B' },
      { op: 'bindTexture', tex: 'B' },
      { op: 'texImage2D', w: 8, h: 8 },
      { op: 'framebufferTexture2D', tex: 'B' },
      { op: 'bindTexture', tex: 'A' },
      { op: 'draw', prog: 'trail' },
      { op: 'bindFramebuffer', fb: 'A' },
      { op: 'bindTexture', tex: 'B' },
      { op: 'draw', prog: 'trail' },
      { op: 'bindFramebuffer', fb: 'B' },
      { op: 'bindTexture', tex: 'A' },
      { op: 'draw', prog: 'trail' },
      { op: 'bindFramebuffer', fb: null },
      { op: 'bindTexture', tex: 'B' },
      { op: 'draw', prog: 'copy' },
    ],
    notes: {
      6: 'Сцена в A. Эффект trail за один проход сдвигает жёлтое на пиксель вправо («след»). Чтобы получить три пикселя, нужно три прохода, каждый читает результат прошлого.',
      12: 'Проход 1: читаем A → пишем B. Новая текстура для записи создаётся один раз, дальше они только меняются ролями.',
      15: 'Проход 2: роли поменялись — читаем B → пишем A. Петли нет: каждый раз пишем не в ту, из которой читаем.',
      18: 'Проход 3: снова A → B. Так работает EffectComposer в Three.js: readBuffer и writeBuffer, после каждого прохода swapBuffers().',
      21: 'Результат последнего прохода — в B: показываем её на экране. Круг вытянут вправо на три пикселя.',
    },
  },
  {
    id: 'status',
    label: 'Неполный framebuffer',
    calls: [
      { op: 'bindFramebuffer', fb: 'C' },
      { op: 'checkStatus' },
      { op: 'clear', color: DARK },
      { op: 'framebufferTexture2D', tex: 'C' },
      { op: 'checkStatus' },
      { op: 'draw', prog: 'scene' },
      { op: 'bindTexture', tex: 'C' },
      { op: 'texImage2D', w: 8, h: 8 },
      { op: 'checkStatus' },
      { op: 'draw', prog: 'scene' },
      { op: 'bindFramebuffer', fb: null },
      { op: 'framebufferTexture2D', tex: 'C' },
    ],
    notes: {
      2: 'Пустой framebuffer: MISSING_ATTACHMENT.',
      3: 'clear в него — INVALID_FRAMEBUFFER_OPERATION: ни один пиксель не изменён. Подсказка в самом имени ошибки — «что-то с framebuffer».',
      4: 'Прикрепили текстуру C, но у неё ещё нет памяти (texImage2D не вызывали).',
      5: 'INCOMPLETE_ATTACHMENT: вложение есть, но в него нельзя рисовать. Тот же статус бывает у формата, в который рисовать нельзя (RGBA32F без расширения EXT_color_buffer_float, LUMINANCE).',
      6: 'Draw call — снова INVALID_FRAMEBUFFER_OPERATION.',
      8: 'Память выделена. Вложение то же — framebuffer держит ссылку на текстуру и видит её новый размер.',
      9: 'COMPLETE.',
      10: 'Нарисовано: 64 пикселя в текстуре C.',
      12: 'Прикрепить текстуру к экрану (null) нельзя — INVALID_OPERATION: у framebuffer по умолчанию свои буферы, ими управляет браузер.',
    },
  },
];

/** Код сценария целиком (для сверки с WebGL): после каждого вызова — запись ошибки и статуса. */
export function scenarioCode(s: FbScenario): string {
  return s.calls
    .map((c) => {
      const code = callToCode(c);
      const res = c.op === 'checkStatus' ? `const r = ${code.slice(0, -1)};` : `${code}\nconst r = 0;`;
      return `{\n${res}\nLOG.push([gl.getError(), r]);\n}`;
    })
    .join('\n');
}
