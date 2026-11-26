// Модель для UniformStateViz (урок 39/05): куда попадает значение uniform. Две программы A и B с одинаковым шейдером
// (`uniform float uTime; uniform vec3 uColor;`), у каждой своя копия значений; контекст помнит только текущую
// программу. Location — адрес внутри одной программы и одной линковки. Правила сверены с WebGL2 в Chrome
// (uniformstate.test.ts выполняет те же вызовы и сравнивает ошибки и значения после каждого).

export type ProgId = 'A' | 'B';
export type UniformName = 'uTime' | 'uColor';
/** Переменные JavaScript, в которых лежат location: aTime — uTime программы A и т. д. */
export type LocVar = 'aTime' | 'aColor' | 'bTime' | 'bColor';
export type Vec3 = [number, number, number];

export type UniformCall =
  | { op: 'useProgram'; prog: ProgId | null }
  | { op: 'linkProgram'; prog: ProgId }
  /** Заново взять оба адреса программы: aTime и aColor (или bTime и bColor). */
  | { op: 'getLocations'; prog: ProgId }
  | { op: 'uniform1f'; loc: LocVar | null; x: number }
  | { op: 'uniform3f'; loc: LocVar; v: Vec3 };

export type GlError = 'INVALID_OPERATION';

export interface ProgramState {
  /** Сколько раз программа слинкована: location помнит номер линковки, в которой получен. */
  link: number;
  uTime: number;
  uColor: Vec3;
}

export interface UniformState {
  current: ProgId | null;
  programs: Record<ProgId, ProgramState>;
  /** Для каждой переменной: какой программы и какой линковки этот адрес. */
  locs: Record<LocVar, { prog: ProgId; name: UniformName; link: number }>;
}

export interface CallResult {
  /** ok — сработало, error — флаг ошибки, skip — молча ничего (location null). */
  kind: 'ok' | 'error' | 'skip';
  error?: GlError;
  /** Какое значение изменилось. */
  changed?: { prog: ProgId; name: UniformName };
  /** Объяснение по-русски. */
  text: string;
}

export const LOC_OF: Record<LocVar, { prog: ProgId; name: UniformName }> = {
  aTime: { prog: 'A', name: 'uTime' },
  aColor: { prog: 'A', name: 'uColor' },
  bTime: { prog: 'B', name: 'uTime' },
  bColor: { prog: 'B', name: 'uColor' },
};

const TYPE: Record<UniformName, string> = { uTime: 'float', uColor: 'vec3' };

/** Начало: обе программы слинкованы, адреса взяты, значения — нули, текущей программы нет. */
export function initialUniformState(): UniformState {
  const prog = (): ProgramState => ({ link: 1, uTime: 0, uColor: [0, 0, 0] });
  const locs = {} as UniformState['locs'];
  for (const v of Object.keys(LOC_OF) as LocVar[]) locs[v] = { ...LOC_OF[v], link: 1 };
  return { current: null, programs: { A: prog(), B: prog() }, locs };
}

/** Браузер хранит числа uniform в 32 битах: 0.6 → 0.6000000238418579. */
const f32 = (x: number) => Math.fround(x);

function clone(s: UniformState): UniformState {
  return {
    current: s.current,
    programs: {
      A: { ...s.programs.A, uColor: [...s.programs.A.uColor] as Vec3 },
      B: { ...s.programs.B, uColor: [...s.programs.B.uColor] as Vec3 },
    },
    locs: { aTime: { ...s.locs.aTime }, aColor: { ...s.locs.aColor }, bTime: { ...s.locs.bTime }, bColor: { ...s.locs.bColor } },
  };
}

/** Один вызов: новое состояние и что случилось. Старое состояние не меняется. */
export function applyCall(s: UniformState, call: UniformCall): { state: UniformState; result: CallResult } {
  const next = clone(s);
  switch (call.op) {
    case 'useProgram':
      next.current = call.prog;
      return {
        state: next,
        result: {
          kind: 'ok',
          text: call.prog
            ? `Текущая программа — ${call.prog}. Значения в A и B не тронуты: они лежат в самих программах.`
            : 'Текущей программы нет. Любая запись uniform (кроме null) теперь — ошибка.',
        },
      };
    case 'linkProgram': {
      const p = next.programs[call.prog];
      p.link += 1;
      p.uTime = 0;
      p.uColor = [0, 0, 0];
      const vars = call.prog === 'A' ? 'aTime и aColor' : 'bTime и bColor';
      return {
        state: next,
        result: {
          kind: 'ok',
          text: `Программа ${call.prog} слинкована заново: все её uniform — нули, а старые адреса ${vars} больше не действуют.`,
        },
      };
    }
    case 'getLocations':
      for (const v of Object.keys(LOC_OF) as LocVar[]) if (LOC_OF[v].prog === call.prog) next.locs[v].link = next.programs[call.prog].link;
      return {
        state: next,
        result: { kind: 'ok', text: `Адреса программы ${call.prog} взяты заново — с ними можно писать после линковки.` },
      };
    case 'uniform1f':
    case 'uniform3f': {
      if (call.loc === null)
        return {
          state: s,
          result: { kind: 'skip', text: 'location = null: WebGL молча пропускает запись. Ни ошибки, ни значения.' },
        };
      const loc = s.locs[call.loc];
      const err = (text: string): { state: UniformState; result: CallResult } => ({
        state: s,
        result: { kind: 'error', error: 'INVALID_OPERATION', text: `${text} Значение никуда не записано.` },
      });
      if (s.current === null) return err('Текущей программы нет — писать некуда (нужен useProgram).');
      if (loc.prog !== s.current)
        return err(`${call.loc} — адрес в программе ${loc.prog}, а текущая — ${s.current}. Чужой адрес.`);
      if (loc.link !== s.programs[loc.prog].link)
        return err(`${call.loc} получен до повторной линковки программы ${loc.prog} — адрес устарел.`);
      const want = call.op === 'uniform1f' ? 'float' : 'vec3';
      if (TYPE[loc.name] !== want)
        return err(`${loc.name} объявлен как ${TYPE[loc.name]}, а ${call.op} пишет ${want}. Тип не совпал.`);
      const p = next.programs[loc.prog];
      if (call.op === 'uniform1f') p.uTime = f32(call.x);
      else p.uColor = call.v.map(f32) as Vec3;
      return {
        state: next,
        result: { kind: 'ok', changed: { prog: loc.prog, name: loc.name }, text: `Записано в программу ${loc.prog}: ${loc.name}.` },
      };
    }
  }
}

export interface UniformStep {
  call: UniformCall;
  result: CallResult;
  state: UniformState;
}

/** Все вызовы по порядку: каждый шаг — вызов, результат и состояние после него. */
export function runCalls(calls: UniformCall[]): UniformStep[] {
  const out: UniformStep[] = [];
  let s = initialUniformState();
  for (const call of calls) {
    const r = applyCall(s, call);
    s = r.state;
    out.push({ call, result: r.result, state: s });
  }
  return out;
}

const num = (n: number) => String(n);
const PROG_VAR: Record<ProgId, string> = { A: 'progA', B: 'progB' };

/** Вызов как строка кода JavaScript (переменные progA, progB, aTime, aColor, bTime, bColor). */
export function callToCode(c: UniformCall): string {
  switch (c.op) {
    case 'useProgram':
      return `gl.useProgram(${c.prog ? PROG_VAR[c.prog] : 'null'});`;
    case 'linkProgram':
      return `gl.linkProgram(${PROG_VAR[c.prog]});`;
    case 'getLocations': {
      const p = c.prog === 'A' ? 'a' : 'b';
      const v = PROG_VAR[c.prog];
      return `${p}Time = gl.getUniformLocation(${v}, 'uTime'); ${p}Color = gl.getUniformLocation(${v}, 'uColor');`;
    }
    case 'uniform1f':
      return `gl.uniform1f(${c.loc ?? 'null'}, ${num(c.x)});`;
    case 'uniform3f':
      return `gl.uniform3f(${c.loc}, ${c.v.map(num).join(', ')});`;
  }
}

/** Шейдеры обеих программ: левая половина холста — программа A, правая — B. Столбик высотой uTime / 3 цвета uColor. */
export const VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;
export const FS = `#version 300 es
precision mediump float;
uniform float uTime;
uniform vec3 uColor;
in vec2 vUv;
out vec4 outColor;
void main() {
  float bar = step(vUv.y, uTime / 3.0);
  outColor = vec4(mix(uColor * 0.3, uColor, bar), 1.0);
}`;

/** Начало кода: две программы с одним шейдером, адреса взяты, текущей программы нет. */
export const SETUP_CODE = `const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
const vs = sh(gl.VERTEX_SHADER, ${JSON.stringify(VS)});
const fs = sh(gl.FRAGMENT_SHADER, ${JSON.stringify(FS)});
const mk = () => { const p = gl.createProgram(); gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p); return p; };
const progA = mk(), progB = mk();
let aTime = gl.getUniformLocation(progA, 'uTime'), aColor = gl.getUniformLocation(progA, 'uColor');
let bTime = gl.getUniformLocation(progB, 'uTime'), bColor = gl.getUniformLocation(progB, 'uColor');`;

/** Кнопки визуализации: что можно вызвать. */
export const BUTTONS: { group: string; calls: UniformCall[] }[] = [
  {
    group: 'Программа',
    calls: [
      { op: 'useProgram', prog: 'A' },
      { op: 'useProgram', prog: 'B' },
      { op: 'useProgram', prog: null },
      { op: 'linkProgram', prog: 'A' },
      { op: 'getLocations', prog: 'A' },
    ],
  },
  {
    group: 'Запись в A (адреса aTime, aColor)',
    calls: [
      { op: 'uniform1f', loc: 'aTime', x: 1.5 },
      { op: 'uniform3f', loc: 'aColor', v: [1, 0.6, 0.2] },
    ],
  },
  {
    group: 'Запись в B (адреса bTime, bColor)',
    calls: [
      { op: 'uniform1f', loc: 'bTime', x: 2.5 },
      { op: 'uniform3f', loc: 'bColor', v: [0.2, 0.5, 1] },
    ],
  },
  {
    group: 'Ошибки',
    calls: [
      { op: 'uniform1f', loc: 'aColor', x: 1 },
      { op: 'uniform1f', loc: null, x: 1 },
    ],
  },
];

/** Готовые последовательности: «показать» вместо нажатия по одной. */
export const PRESETS: { id: string; label: string; calls: UniformCall[] }[] = [
  {
    id: 'right',
    label: 'Правильный порядок',
    calls: [
      { op: 'useProgram', prog: 'A' },
      { op: 'uniform1f', loc: 'aTime', x: 1.5 },
      { op: 'uniform3f', loc: 'aColor', v: [1, 0.6, 0.2] },
      { op: 'useProgram', prog: 'B' },
      { op: 'uniform1f', loc: 'bTime', x: 2.5 },
      { op: 'uniform3f', loc: 'bColor', v: [0.2, 0.5, 1] },
    ],
  },
  {
    id: 'early',
    label: 'Запись «заранее»',
    calls: [
      { op: 'uniform1f', loc: 'aTime', x: 1.5 },
      { op: 'uniform3f', loc: 'aColor', v: [1, 0.6, 0.2] },
      { op: 'useProgram', prog: 'B' },
      { op: 'uniform3f', loc: 'aColor', v: [1, 0.6, 0.2] },
      { op: 'uniform3f', loc: 'bColor', v: [0.2, 0.5, 1] },
    ],
  },
  {
    id: 'relink',
    label: 'Повторная линковка',
    calls: [
      { op: 'useProgram', prog: 'A' },
      { op: 'uniform3f', loc: 'aColor', v: [1, 0.6, 0.2] },
      { op: 'linkProgram', prog: 'A' },
      { op: 'uniform3f', loc: 'aColor', v: [1, 0.6, 0.2] },
      { op: 'getLocations', prog: 'A' },
      { op: 'uniform3f', loc: 'aColor', v: [1, 0.6, 0.2] },
    ],
  },
];
