// Модель для TextureUnitsViz (урок 39/06): текстура → текстурный юнит → сэмплер. Три готовые текстуры (base 2×2 RGBA,
// mask 4×1 R8, noise 2×2 RGBA), юниты 0…31 (на схеме 0…7), «текущий юнит» контекста и два сэмплера программы
// uBase, uMask. Шейдер — как в задаче twoUnits: color = base.rgb × mask.r. Правила и цвета сверены с WebGL2 в Chrome
// (textureunits.test.ts выполняет те же вызовы и сравнивает ошибки, привязки, значения сэмплеров и пиксели).

export type TexId = 'base' | 'mask' | 'noise';
export type SamplerName = 'uBase' | 'uMask';
export type Rgba = [number, number, number, number];

/** Сколько юнитов у контекста (MAX_COMBINED_TEXTURE_IMAGE_UNITS в Chrome) и сколько нарисовано на схеме. */
export const MAX_UNITS = 32;
export const SHOWN_UNITS = 8;
/** gl.TEXTURE0 — число 0x84C0 = 33984; gl.TEXTURE1 = 33985 и т. д. */
export const TEXTURE0 = 0x84c0;

export type TexCall =
  /** raw: передать просто число unit (ошибка новичка), иначе gl.TEXTURE0 + unit. */
  | { op: 'activeTexture'; unit: number; raw?: boolean }
  | { op: 'bindTexture'; tex: TexId | null }
  /** asEnum: передать gl.TEXTURE0 + value вместо номера (ошибка новичка). */
  | { op: 'uniform1i'; sampler: SamplerName; value: number; asEnum?: boolean };

export type GlError = 'INVALID_ENUM' | 'INVALID_VALUE';

export interface TexState {
  /** Номер текущего юнита (ACTIVE_TEXTURE − TEXTURE0). */
  active: number;
  /** Что лежит в строке TEXTURE_2D каждого юнита. */
  units: (TexId | null)[];
  samplers: Record<SamplerName, number>;
}

export interface CallResult {
  kind: 'ok' | 'error';
  error?: GlError;
  /** Что изменилось: юнит или сэмплер — подсветить. */
  changed?: { unit?: number; sampler?: SamplerName };
  text: string;
}

export interface TextureInfo {
  id: TexId;
  width: number;
  height: number;
  /** internalformat и что значит один тексель. */
  format: 'RGBA8' | 'R8';
  /** Тексели снизу вверх (строка 0 — v от 0), каждый — RGBA в байтах так, как его отдаёт texture(): у R8 g = b = 0, a = 255. */
  texels: Rgba[][];
  /** Байты для texImage2D (строка 0 первой). */
  bytes: number[];
}

const r8 = (r: number): Rgba => [r, 0, 0, 255];

export const TEXTURES: Record<TexId, TextureInfo> = {
  base: {
    id: 'base',
    width: 2,
    height: 2,
    format: 'RGBA8',
    texels: [
      [
        [255, 0, 0, 255],
        [0, 255, 0, 255],
      ],
      [
        [0, 0, 255, 255],
        [255, 255, 0, 255],
      ],
    ],
    bytes: [255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 0, 255],
  },
  mask: {
    id: 'mask',
    width: 4,
    height: 1,
    format: 'R8',
    texels: [[r8(255), r8(0), r8(255), r8(0)]],
    bytes: [255, 0, 255, 0],
  },
  noise: {
    id: 'noise',
    width: 2,
    height: 2,
    format: 'RGBA8',
    texels: [
      [
        [40, 40, 40, 255],
        [220, 220, 220, 255],
      ],
      [
        [160, 160, 160, 255],
        [90, 90, 90, 255],
      ],
    ],
    bytes: [40, 40, 40, 255, 220, 220, 220, 255, 160, 160, 160, 255, 90, 90, 90, 255],
  },
};
export const TEX_IDS: TexId[] = ['base', 'mask', 'noise'];

/** Что отдаёт texture() из юнита без текстуры: в WebGL 2 — непрозрачный чёрный. */
export const EMPTY: Rgba = [0, 0, 0, 255];

export function initialTexState(): TexState {
  return { active: 0, units: Array.from({ length: MAX_UNITS }, () => null), samplers: { uBase: 0, uMask: 0 } };
}

function clone(s: TexState): TexState {
  return { active: s.active, units: [...s.units], samplers: { ...s.samplers } };
}

/** Один вызов: новое состояние и что случилось. Старое состояние не меняется. */
export function applyCall(s: TexState, call: TexCall): { state: TexState; result: CallResult } {
  const next = clone(s);
  switch (call.op) {
    case 'activeTexture': {
      if (call.raw)
        return {
          state: s,
          result: {
            kind: 'error',
            error: 'INVALID_ENUM',
            text: `activeTexture ждёт gl.TEXTURE0 + номер (${TEXTURE0} + ${call.unit}), а получила просто ${call.unit}. Текущий юнит не изменился — остался ${s.active}.`,
          },
        };
      if (call.unit < 0 || call.unit >= MAX_UNITS)
        return {
          state: s,
          result: { kind: 'error', error: 'INVALID_ENUM', text: `Юнита ${call.unit} нет: их ${MAX_UNITS} (0…${MAX_UNITS - 1}).` },
        };
      next.active = call.unit;
      const lying = s.units[call.unit];
      return {
        state: next,
        result: {
          kind: 'ok',
          changed: { unit: call.unit },
          text: `Текущий юнит — ${call.unit}. Следующие bindTexture, texImage2D и texParameteri пойдут в него. ${lying ? `Сейчас в нём лежит ${lying}.` : 'Сейчас он пуст.'}`,
        },
      };
    }
    case 'bindTexture': {
      const old = s.units[s.active];
      next.units[s.active] = call.tex;
      const where = call.tex ? s.units.findIndex((t, i) => t === call.tex && i !== s.active) : -1;
      let text: string;
      if (call.tex === null) text = `Юнит ${s.active} освобождён${old ? `: ${old} больше не читается отсюда (сама текстура цела)` : ''}.`;
      else if (old && old !== call.tex)
        text = `${call.tex} положена в юнит ${s.active} и ВЫТЕСНИЛА ${old}: та не удалена, но из юнита ${s.active} её больше не прочитать.`;
      else text = `${call.tex} положена в юнит ${s.active}.`;
      if (where >= 0) text += ` Она же лежит и в юните ${where}: одна текстура может быть в нескольких гнёздах.`;
      return { state: next, result: { kind: 'ok', changed: { unit: s.active }, text } };
    }
    case 'uniform1i': {
      const v = call.asEnum ? TEXTURE0 + call.value : call.value;
      if (v < 0 || v >= MAX_UNITS)
        return {
          state: s,
          result: {
            kind: 'error',
            error: 'INVALID_VALUE',
            text: call.asEnum
              ? `gl.TEXTURE${call.value} — это число ${v}, а сэмплер хранит НОМЕР юнита (0…${MAX_UNITS - 1}). Запись отклонена, ${call.sampler} по-прежнему ${s.samplers[call.sampler]}.`
              : `Юнита ${v} нет (0…${MAX_UNITS - 1}). Запись отклонена, ${call.sampler} по-прежнему ${s.samplers[call.sampler]}.`,
          },
        };
      next.samplers[call.sampler] = v;
      const t = s.units[v];
      return {
        state: next,
        result: {
          kind: 'ok',
          changed: { sampler: call.sampler },
          text: `${call.sampler} читает юнит ${v}${t ? ` — сейчас там ${t}` : ' — сейчас он пуст: texture() вернёт (0, 0, 0, 1)'}. Это значение живёт в программе, а не в юните.`,
        },
      };
    }
  }
}

export interface TexStep {
  call: TexCall;
  result: CallResult;
  state: TexState;
}

export function runCalls(calls: TexCall[]): TexStep[] {
  const out: TexStep[] = [];
  let s = initialTexState();
  for (const call of calls) {
    const r = applyCall(s, call);
    s = r.state;
    out.push({ call, result: r.result, state: s });
  }
  return out;
}

/** Холст результата делим на 4 столбца × 2 строки: ровно по текселям обеих текстур. Строка 0 — низ (v < 0.5). */
export const GRID_COLS = 4;
export const GRID_ROWS = 2;

/** NEAREST + CLAMP_TO_EDGE: тексель, в который попала точка (u, v). */
export function sampleNearest(tex: TexId | null, u: number, v: number): Rgba {
  if (!tex) return EMPTY;
  const t = TEXTURES[tex];
  const x = Math.min(t.width - 1, Math.max(0, Math.floor(u * t.width)));
  const y = Math.min(t.height - 1, Math.max(0, Math.floor(v * t.height)));
  return t.texels[y][x];
}

/** Что читает сэмплер: какой юнит и какая текстура там лежит. */
export function samplerSource(s: TexState, name: SamplerName): { unit: number; tex: TexId | null } {
  const unit = s.samplers[name];
  return { unit, tex: s.units[unit] ?? null };
}

/** Пиксель результата в клетке (col, row): base.rgb × mask.r, как в шейдере, с округлением до байта. */
export function resultCell(s: TexState, col: number, row: number): Rgba {
  const u = (col + 0.5) / GRID_COLS;
  const v = (row + 0.5) / GRID_ROWS;
  const b = sampleNearest(samplerSource(s, 'uBase').tex, u, v);
  const m = sampleNearest(samplerSource(s, 'uMask').tex, u, v)[0] / 255;
  return [Math.round(b[0] * m), Math.round(b[1] * m), Math.round(b[2] * m), 255];
}

/** Вся сетка результата: [строка][столбец], строка 0 — низ. */
export function resultGrid(s: TexState): Rgba[][] {
  return Array.from({ length: GRID_ROWS }, (_, row) => Array.from({ length: GRID_COLS }, (_, col) => resultCell(s, col, row)));
}

/** Вызов как строка кода JavaScript (переменные base, mask, noise, uBase, uMask). */
export function callToCode(c: TexCall): string {
  switch (c.op) {
    case 'activeTexture':
      return c.raw ? `gl.activeTexture(${c.unit});` : `gl.activeTexture(gl.TEXTURE${c.unit});`;
    case 'bindTexture':
      return `gl.bindTexture(gl.TEXTURE_2D, ${c.tex ?? 'null'});`;
    case 'uniform1i':
      return `gl.uniform1i(${c.sampler}, ${c.asEnum ? `gl.TEXTURE${c.value}` : c.value});`;
  }
}

export const VS = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;
export const FS = `#version 300 es
precision highp float;
uniform sampler2D uBase;
uniform sampler2D uMask;
in vec2 vUv;
out vec4 color;
void main() {
  color = vec4(texture(uBase, vUv).rgb * texture(uMask, vUv).r, 1.0);
}`;

const GL_FORMAT: Record<TextureInfo['format'], [string, string]> = { RGBA8: ['gl.RGBA8', 'gl.RGBA'], R8: ['gl.R8', 'gl.RED'] };

/**
 * Начало кода: программа, три текстуры. Загружаем через последний юнит (как Three.js), потом освобождаем его —
 * юниты 0…31 пусты, текущий — 0, оба сэмплера — 0.
 */
export const SETUP_CODE = `const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const program = gl.createProgram();
gl.attachShader(program, sh(gl.VERTEX_SHADER, ${JSON.stringify(VS)}));
gl.attachShader(program, sh(gl.FRAGMENT_SHADER, ${JSON.stringify(FS)}));
gl.linkProgram(program);
gl.useProgram(program);
const uBase = gl.getUniformLocation(program, 'uBase'), uMask = gl.getUniformLocation(program, 'uMask');
gl.activeTexture(gl.TEXTURE0 + ${MAX_UNITS - 1});
gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
const makeTexture = (w, h, internalFormat, format, bytes) => {
  const t = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFormat, w, h, 0, format, gl.UNSIGNED_BYTE, new Uint8Array(bytes));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return t;
};
${TEX_IDS.map((id) => {
  const t = TEXTURES[id];
  const [i, f] = GL_FORMAT[t.format];
  return `const ${id} = makeTexture(${t.width}, ${t.height}, ${i}, ${f}, ${JSON.stringify(t.bytes)});`;
}).join('\n')}
gl.bindTexture(gl.TEXTURE_2D, null);
gl.activeTexture(gl.TEXTURE0);`;

/** Кнопки ошибок (обычные вызовы — щелчками по схеме). */
export const ERROR_BUTTONS: TexCall[] = [
  { op: 'activeTexture', unit: 1, raw: true },
  { op: 'uniform1i', sampler: 'uMask', value: 1, asEnum: true },
];

const RIGHT: TexCall[] = [
  { op: 'activeTexture', unit: 0 },
  { op: 'bindTexture', tex: 'base' },
  { op: 'activeTexture', unit: 1 },
  { op: 'bindTexture', tex: 'mask' },
  { op: 'uniform1i', sampler: 'uBase', value: 0 },
  { op: 'uniform1i', sampler: 'uMask', value: 1 },
];

export const PRESETS: { id: string; label: string; calls: TexCall[] }[] = [
  { id: 'right', label: 'Правильно', calls: RIGHT },
  {
    id: 'evict',
    label: 'Вторая вытеснила первую',
    calls: [
      { op: 'activeTexture', unit: 0 },
      { op: 'bindTexture', tex: 'base' },
      { op: 'bindTexture', tex: 'mask' },
      { op: 'uniform1i', sampler: 'uBase', value: 0 },
      { op: 'uniform1i', sampler: 'uMask', value: 0 },
    ],
  },
  {
    id: 'empty',
    label: 'Сэмплер на пустой юнит',
    calls: [...RIGHT.slice(0, 5), { op: 'uniform1i', sampler: 'uMask', value: 2 }],
  },
  {
    id: 'enum',
    label: 'uniform1i(…, gl.TEXTURE1)',
    calls: [...RIGHT.slice(0, 5), { op: 'uniform1i', sampler: 'uMask', value: 1, asEnum: true }],
  },
];
