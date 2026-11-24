// Модель ShaderCompileViz (урок 39/02): разбор лога компилятора, примеры шейдеров с ошибками и полный отчёт
// «скомпилировать → слинковать → спросить программу». Компилирует НАСТОЯЩИЙ WebGL2 страницы — модель только
// разбирает то, что ответил драйвер. Сверка примеров с Chrome — shaderlog.test.ts.

/** Одна строка лога: `ERROR: 0:5: 'foo' : undeclared identifier`. */
export interface LogEntry {
  severity: 'ERROR' | 'WARNING' | 'INFO';
  /** Номер «строки-источника» (у WebGL всегда 0: один исходник на шейдер). */
  source: number | null;
  /** Номер строки исходника, с 1 (`#version` — строка 1). null — сообщение без строки (логи линковки). */
  line: number | null;
  /** На каком слове споткнулся компилятор (`'foo'`), без кавычек; может быть пустым. */
  token: string;
  message: string;
}

/**
 * Разобрать лог getShaderInfoLog / getProgramInfoLog. Формат ANGLE (Chrome, Edge, Safari) и Firefox один:
 * `ТИП: источник:строка: 'слово' : сообщение`. Строки другого вида (логи линковки) — как есть, line = null.
 * Функция самодостаточна (без импортов): тест вставляет её текст в страницу Chrome.
 */
export function parseShaderLog(log: string | null): LogEntry[] {
  const out: LogEntry[] = [];
  // слово в кавычках бывает самим переводом строки: ERROR: 0:2: '<перевод строки>' : #version directive…
  const text0 = (log ?? '').replace(/'\n'/g, "'\\n'");
  for (const raw of text0.split('\n')) {
    const text = raw.replace(/\0/g, '').trim();
    if (!text) continue;
    const m = /^(ERROR|WARNING|INFO):\s*(\d+):(\d+):\s*(?:'([^']*)'\s*:\s*)?(.*)$/.exec(text);
    if (m) {
      out.push({
        severity: m[1] as LogEntry['severity'],
        source: Number(m[2]),
        line: Number(m[3]),
        token: (m[4] ?? '').trim(),
        message: m[5].trim(),
      });
    } else {
      const sev = /^(ERROR|WARNING|INFO):\s*(.*)$/.exec(text);
      out.push({
        severity: (sev?.[1] as LogEntry['severity']) ?? 'ERROR',
        source: null,
        line: null,
        token: '',
        message: sev ? sev[2] : text,
      });
    }
  }
  return out;
}

/** Типы из getActiveAttrib / getActiveUniform → как они пишутся в GLSL. */
export const GL_TYPE_NAMES: Record<number, string> = {
  0x1404: 'int',
  0x1405: 'uint',
  0x1406: 'float',
  0x8b50: 'vec2',
  0x8b51: 'vec3',
  0x8b52: 'vec4',
  0x8b53: 'ivec2',
  0x8b54: 'ivec3',
  0x8b55: 'ivec4',
  0x8b56: 'bool',
  0x8b57: 'bvec2',
  0x8b58: 'bvec3',
  0x8b59: 'bvec4',
  0x8b5a: 'mat2',
  0x8b5b: 'mat3',
  0x8b5c: 'mat4',
  0x8b5e: 'sampler2D',
  0x8b5f: 'sampler3D',
  0x8b60: 'samplerCube',
  0x8b62: 'sampler2DShadow',
  0x8b65: 'mat2x3',
  0x8b66: 'mat2x4',
  0x8b67: 'mat3x2',
  0x8b68: 'mat3x4',
  0x8b69: 'mat4x2',
  0x8b6a: 'mat4x3',
  0x8dc1: 'sampler2DArray',
  0x8dc6: 'uvec2',
  0x8dc7: 'uvec3',
  0x8dc8: 'uvec4',
};

/** Объявления в исходнике: атрибуты (`in` вершинного шейдера) и uniform обоих. Нужны, чтобы показать «выкинутые». */
export function declared(vs: string, fs: string): { attributes: string[]; uniforms: string[] } {
  const strip = (s: string) => s.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const names = (src: string, kw: string) =>
    [...strip(src).matchAll(new RegExp(`(?:^|[;\\s)])${kw}\\s+(?:(?:lowp|mediump|highp)\\s+)?\\w+\\s+(\\w+)`, 'g'))].map(
      (m) => m[1],
    );
  return {
    attributes: names(vs, 'in'),
    uniforms: [...new Set([...names(vs, 'uniform'), ...names(fs, 'uniform')])],
  };
}

export interface ShaderReport {
  ok: boolean;
  log: string;
  entries: LogEntry[];
}

export interface ProgramReport {
  vs: ShaderReport;
  fs: ShaderReport;
  /** null — линковку не пробовали (какой-то шейдер не скомпилирован). */
  link: { ok: boolean; log: string; entries: LogEntry[] } | null;
  attributes: { name: string; type: string; size: number; location: number }[];
  uniforms: { name: string; type: string; size: number }[];
  /** Объявлены в исходнике, но программа их не знает: компилятор выкинул как неиспользуемые. */
  stripped: { attributes: string[]; uniforms: string[] };
  /** Что получил драйвер после ANGLE (WEBGL_debug_shaders), если расширение есть. */
  translated: { vs: string; fs: string } | null;
}

/** Полный путь: compile ×2 → link → интроспекция. Всё созданное удаляется. */
export function inspectProgram(gl: WebGL2RenderingContext, vsSource: string, fsSource: string): ProgramReport {
  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    const ok = gl.getShaderParameter(s, gl.COMPILE_STATUS) as boolean;
    const log = gl.getShaderInfoLog(s) ?? '';
    return { shader: s, report: { ok, log, entries: parseShaderLog(log) } };
  };
  const v = compile(gl.VERTEX_SHADER, vsSource);
  const f = compile(gl.FRAGMENT_SHADER, fsSource);
  const dbg = gl.getExtension('WEBGL_debug_shaders');
  const translated =
    dbg && v.report.ok && f.report.ok
      ? { vs: dbg.getTranslatedShaderSource(v.shader), fs: dbg.getTranslatedShaderSource(f.shader) }
      : null;

  const report: ProgramReport = {
    vs: v.report,
    fs: f.report,
    link: null,
    attributes: [],
    uniforms: [],
    stripped: { attributes: [], uniforms: [] },
    translated,
  };
  if (v.report.ok && f.report.ok) {
    const p = gl.createProgram()!;
    gl.attachShader(p, v.shader);
    gl.attachShader(p, f.shader);
    gl.linkProgram(p);
    const ok = gl.getProgramParameter(p, gl.LINK_STATUS) as boolean;
    const log = gl.getProgramInfoLog(p) ?? '';
    report.link = { ok, log, entries: parseShaderLog(log) };
    if (ok) {
      const na = gl.getProgramParameter(p, gl.ACTIVE_ATTRIBUTES) as number;
      for (let i = 0; i < na; i++) {
        const a = gl.getActiveAttrib(p, i)!;
        report.attributes.push({
          name: a.name,
          type: GL_TYPE_NAMES[a.type] ?? `0x${a.type.toString(16)}`,
          size: a.size,
          location: gl.getAttribLocation(p, a.name),
        });
      }
      report.attributes.sort((a, b) => a.location - b.location);
      const nu = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
      for (let i = 0; i < nu; i++) {
        const u = gl.getActiveUniform(p, i)!;
        report.uniforms.push({ name: u.name, type: GL_TYPE_NAMES[u.type] ?? `0x${u.type.toString(16)}`, size: u.size });
      }
      const d = declared(vsSource, fsSource);
      const base = (n: string) => n.replace(/\[0\]$/, '');
      report.stripped = {
        attributes: d.attributes.filter((n) => !report.attributes.some((a) => a.name === n)),
        uniforms: d.uniforms.filter((n) => !report.uniforms.some((u) => base(u.name) === n)),
      };
    }
    gl.deleteProgram(p);
  }
  gl.deleteShader(v.shader);
  gl.deleteShader(f.shader);
  return report;
}

/** На каком языке исходник после ANGLE: по первым строкам. */
export function translatedLanguage(src: string): string {
  if (/#include <metal_stdlib>/.test(src)) return 'Metal Shading Language (macOS / iOS)';
  if (/\bSV_Position\b|\bfloat4\b|cbuffer|register\(/.test(src)) return 'HLSL (Direct3D, Windows)';
  if (/#version\s+4\d\d/.test(src)) return 'GLSL для настольного OpenGL';
  if (/#version\s+3\d\d\s+es/.test(src)) return 'GLSL ES (OpenGL ES или Vulkan через SPIR-V)';
  return 'родной язык шейдеров системы';
}

// ── Примеры ────────────────────────────────────────────────────────────────────────────────────────────────────

const VS_OK = `#version 300 es
in vec2 aPosition;
in vec3 aColor;
in vec2 aUv;        // объявлен, но не используется
uniform vec2 uOffset;
uniform float uScale;
out vec3 vColor;

void main() {
  vColor = aColor;
  gl_Position = vec4(aPosition * uScale + uOffset, 0.0, 1.0);
}`;

const FS_OK = `#version 300 es
precision highp float;
in vec3 vColor;
uniform vec3 uLights[3];
uniform float uTime;  // объявлен, но не используется
out vec4 outColor;

void main() {
  outColor = vec4(vColor * uLights[1], 1.0);
}`;

export interface ShaderExample {
  id: string;
  label: string;
  /** Что увидеть в этом примере. */
  note: string;
  vs: string;
  fs: string;
  /** Ожидание для сверки с Chrome: строки ошибок в каждом шейдере и итог линковки (null — не дошло). */
  expect: { vsLines: number[]; fsLines: number[]; link: boolean | null };
}

export const EXAMPLES: ShaderExample[] = [
  {
    id: 'ok',
    label: 'Всё хорошо',
    note:
      'Оба шейдера скомпилированы, программа слинкована. В таблице программы нет aUv и uTime: они объявлены, но не влияют на результат — компилятор их выкинул. uLights — массив: имя с [0] и размер 3.',
    vs: VS_OK,
    fs: FS_OK,
    expect: { vsLines: [], fsLines: [], link: true },
  },
  {
    id: 'undeclared',
    label: 'Опечатка в имени',
    note:
      'vColour вместо vColor: компилятор не знает такой переменной. Номер строки — 9, если считать с #version как строки 1. Слово в кавычках — то, на котором компилятор споткнулся.',
    vs: VS_OK,
    fs: FS_OK.replace('vec4(vColor * uLights[1], 1.0)', 'vec4(vColour * uLights[1], 1.0)'),
    expect: { vsLines: [], fsLines: [9], link: null },
  },
  {
    id: 'int-float',
    label: 'Целое в float',
    note:
      'В GLSL ES нет неявного превращения int → float: 1 — целое, 1.0 — дробное. Самая частая ошибка тех, кто пришёл из JavaScript.',
    vs: VS_OK.replace('void main() {\n', 'void main() {\n  float k = 2;\n'),
    fs: FS_OK,
    expect: { vsLines: [10], fsLines: [], link: null },
  },
  {
    id: 'version',
    label: 'Пустая строка до #version',
    note:
      '#version 300 es обязан быть самой первой строкой — даже пустая строка перед ним ломает шейдер (частый случай: шаблонная строка JS начинается с переноса строки сразу после обратной кавычки). Остальные ошибки — следствие первой: без #version компилятор читает шейдер как старый GLSL ES 1.00, где нет in и out. Чини первую ошибку в логе — остальные часто уходят сами.',
    vs: '\n' + VS_OK,
    fs: FS_OK,
    expect: { vsLines: [2, 3, 4, 5, 8], fsLines: [], link: null },
  },
  {
    id: 'precision',
    label: 'Нет precision',
    note:
      'Во фрагментном шейдере у float нет точности по умолчанию — её надо объявить (precision highp float или highp). Одна причина — четыре ошибки: на каждом объявлении с float внутри. В вершинном точность по умолчанию highp, там можно не писать.',
    vs: VS_OK,
    fs: FS_OK.replace('precision highp float;\n', ''),
    expect: { vsLines: [], fsLines: [2, 3, 4, 5], link: null },
  },
  {
    id: 'varying-type',
    label: 'Линковка: типы out/in',
    note:
      'Каждый шейдер по отдельности правильный — ошибку находит только линковка: vec3 на выходе вершинного и vec4 на входе фрагментного. У лога линковки нет номеров строк.',
    vs: VS_OK,
    fs: FS_OK.replace('in vec3 vColor;', 'in vec4 vColor;').replace('vec4(vColor * uLights[1], 1.0)', 'vColor * vec4(uLights[1], 1.0)'),
    expect: { vsLines: [], fsLines: [], link: false },
  },
  {
    id: 'varying-missing',
    label: 'Линковка: нет out',
    note:
      'Фрагментный ждёт vNormal, а вершинный такой не выдаёт. Компиляция фрагментного проходит: он не знает, кто будет с ним в паре.',
    vs: VS_OK,
    fs: FS_OK.replace('in vec3 vColor;', 'in vec3 vColor;\nin vec3 vNormal;').replace(
      'vec4(vColor * uLights[1], 1.0)',
      'vec4(vColor * uLights[1] + vNormal, 1.0)',
    ),
    expect: { vsLines: [], fsLines: [], link: false },
  },
];
