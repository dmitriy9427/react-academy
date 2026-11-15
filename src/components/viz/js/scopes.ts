/**
 * Модель «две фазы»: как меняется таблица переменных функции от вызова до конца.
 * Сценарий — код и список операций по строкам. Модель не разбирает JS, а повторяет правила фазы 1 и фазы 2;
 * тест запускает тот же код по-настоящему и сверяет вывод.
 */

export type Kind = 'var' | 'let' | 'const' | 'function';

/** Ячейка таблицы переменных. */
export type Cell = { state: 'undefined' } | { state: 'tdz' } | { state: 'value'; text: string };

export interface Decl {
  kind: Kind;
  name: string;
  /** Для function — тело уже готово после фазы 1. */
  line: number;
}

export type Op =
  | { op: 'log'; line: number; name: string; try?: boolean } // console.log(name)
  | { op: 'logTypeof'; line: number; name: string; try?: boolean } // console.log(typeof name)
  | { op: 'call'; line: number; name: string; returns: string; try?: boolean } // console.log(name()) — returns: что вернёт функция
  | { op: 'init'; line: number; name: string; text: string }; // var a = 1 / let b = 2 / const c = ...

export interface Scenario {
  id: string;
  label: string;
  code: string;
  /** Имя вызываемой функции и номер строки вызова. */
  callLine: number;
  title: string;
  /** Внешние (глобальные) переменные: имя → текст значения. */
  outer: Record<string, string>;
  decls: Decl[];
  ops: Op[];
}

export interface Hit {
  name: string;
  where: 'inner' | 'outer' | 'missing';
  status: 'ok' | 'undefined' | 'tdz' | 'missing';
}

export interface PhaseStep {
  phase: 'вызов' | 'создание' | 'выполнение';
  lines: number[];
  /** Таблица переменных функции (порядок — порядок объявлений). */
  env: { name: string; kind: Kind; cell: Cell }[];
  out: string[];
  note: string;
  hit?: Hit;
  /** Имя ошибки, если строка её бросила и никто не поймал. */
  fatal?: string;
  /** Имя ошибки, которую поймал catch (она попала в вывод). */
  caught?: string;
}

const FN = 'ƒ';

function cellText(c: Cell): string {
  return c.state === 'undefined' ? 'undefined' : c.state === 'tdz' ? '‹не инициализирована›' : c.text;
}

/** Все шаги сценария. Исполняет и сразу показывает состояние после каждой операции. */
export function runScenario(s: Scenario): PhaseStep[] {
  const env = new Map<string, { kind: Kind; cell: Cell }>();
  const snapshot = () => s.decls.map((d) => ({ name: d.name, kind: d.kind, cell: env.get(d.name)!.cell }));
  const out: string[] = [];
  const steps: PhaseStep[] = [];

  steps.push({
    phase: 'вызов',
    lines: [s.callLine],
    env: [],
    out: [],
    note: `Вызвали функцию. Создаётся контекст выполнения и новое окружение — пока пустое. Внешнее окружение (глобальное) уже есть: ${
      Object.keys(s.outer).length ? Object.entries(s.outer).map(([k, v]) => `${k} = ${v}`).join(', ') : 'в нём нет нужных нам имён'
    }.`,
  });

  for (const d of s.decls) {
    const cell: Cell = d.kind === 'var' ? { state: 'undefined' } : d.kind === 'function' ? { state: 'value', text: FN } : { state: 'tdz' };
    env.set(d.name, { kind: d.kind, cell });
  }
  steps.push({
    phase: 'создание',
    lines: s.decls.map((d) => d.line),
    env: snapshot(),
    out: [],
    note:
      'Фаза 1: движок прошёл по всему телу, ничего не выполняя, и завёл запись для каждого объявления. var — undefined, function — сразу готовая функция, let и const — запись есть, а значения нет (TDZ).',
  });

  const lookup = (name: string): Hit => {
    const own = env.get(name);
    if (own) {
      return { name, where: 'inner', status: own.cell.state === 'tdz' ? 'tdz' : own.cell.state === 'undefined' ? 'undefined' : 'ok' };
    }
    if (name in s.outer) return { name, where: 'outer', status: 'ok' };
    return { name, where: 'missing', status: 'missing' };
  };
  const errorName = (h: Hit, isTypeof: boolean): string | null => {
    if (h.status === 'tdz') return 'ReferenceError';
    if (h.status === 'missing') return isTypeof ? null : 'ReferenceError';
    return null;
  };
  const valueOf = (h: Hit): string => (h.where === 'outer' ? s.outer[h.name] : cellText(env.get(h.name)!.cell));

  for (const op of s.ops) {
    const base = { phase: 'выполнение' as const, lines: [op.line] };
    if (op.op === 'init') {
      const e = env.get(op.name)!;
      e.cell = { state: 'value', text: op.text };
      steps.push({
        ...base,
        env: snapshot(),
        out: [...out],
        note:
          e.kind === 'var'
            ? `Присваивание: ${op.name} меняется с undefined на ${op.text}. Сама запись появилась в фазе 1, а значение — только сейчас.`
            : `Дошли до строки объявления: ${op.name} инициализируется значением ${op.text}. С этого момента TDZ для неё закончилась.`,
        hit: { name: op.name, where: 'inner', status: 'ok' },
      });
      continue;
    }
    const h = lookup(op.name);
    let err: string | null = null;
    let printed: string | null = null;
    let note = '';
    if (op.op === 'log') {
      err = errorName(h, false);
      if (!err) {
        const v = valueOf(h);
        printed = v.replace(/^'(.*)'$/, '$1'); // console.log строки печатает без кавычек
        note = `Читаем ${op.name}: ищем в окружении функции — ${h.where === 'inner' ? 'нашли' : 'нет, идём наружу — нашли'}, значение ${v}.`;
      }
    } else if (op.op === 'logTypeof') {
      err = errorName(h, true);
      if (!err) {
        printed = h.status === 'missing' ? 'undefined' : typeofText(valueOf(h));
        note =
          h.status === 'missing'
            ? `typeof ${op.name}: имени нет ни в одном окружении. Для typeof это не ошибка — результат 'undefined'.`
            : `typeof ${op.name}: имя найдено, значение ${valueOf(h)} → '${printed}'.`;
      }
    } else {
      err = errorName(h, false);
      if (!err && h.status === 'undefined') err = 'TypeError';
      if (!err) {
        printed = op.returns;
        note = `Вызываем ${op.name}(): в записи лежит функция, вызов проходит.`;
      }
    }
    if (err) {
      const tdz = h.status === 'tdz';
      note =
        err === 'TypeError'
          ? `${op.name} найдена, но в ней undefined (поднята только переменная, а не функция) → TypeError: ${op.name} is not a function.`
          : tdz
            ? `Поиск остановился в окружении функции: запись ${op.name} там уже есть (фаза 1), но не инициализирована. До внешней одноимённой переменной поиск не доходит → ReferenceError: Cannot access '${op.name}' before initialization.`
            : `${op.name} нет ни в одном окружении → ReferenceError: ${op.name} is not defined.`;
      if (op.try) out.push(err);
      steps.push({
        ...base,
        env: snapshot(),
        out: [...out],
        note,
        hit: h,
        ...(op.try ? { caught: err } : { fatal: err }),
      });
      if (!op.try) break;
      continue;
    }
    out.push(printed!);
    steps.push({ ...base, env: snapshot(), out: [...out], note, hit: h });
  }
  return steps;
}

function typeofText(v: string): string {
  if (v === FN) return 'function';
  if (/^'/.test(v)) return 'string';
  if (/^-?\d/.test(v)) return 'number';
  return 'undefined';
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'hoisting',
    label: 'var, function, let',
    title: 'Две фазы функции demo',
    code: `function demo() {
  console.log(a);
  console.log(f());
  var a = 1;
  let b = 2;
  function f() { return 'f'; }
  console.log(b);
}
demo();`,
    callLine: 9,
    outer: {},
    decls: [
      { kind: 'var', name: 'a', line: 4 },
      { kind: 'let', name: 'b', line: 5 },
      { kind: 'function', name: 'f', line: 6 },
    ],
    ops: [
      { op: 'log', line: 2, name: 'a' },
      { op: 'call', line: 3, name: 'f', returns: 'f' },
      { op: 'init', line: 4, name: 'a', text: '1' },
      { op: 'init', line: 5, name: 'b', text: '2' },
      { op: 'log', line: 7, name: 'b' },
    ],
  },
  {
    id: 'shadow',
    label: 'let затеняет внешнюю',
    title: 'Локальная let затеняет внешнюю с начала функции',
    code: `let x = 'outer';
function f() {
  try { console.log(x); } catch (e) { console.log(e.name); }
  let x = 'inner';
  console.log(x);
}
f();`,
    callLine: 7,
    outer: { x: "'outer'" },
    decls: [{ kind: 'let', name: 'x', line: 4 }],
    ops: [
      { op: 'log', line: 3, name: 'x', try: true },
      { op: 'init', line: 4, name: 'x', text: "'inner'" },
      { op: 'log', line: 5, name: 'x' },
    ],
  },
  {
    id: 'fnexpr',
    label: 'var g = function',
    title: 'Функция-выражение: поднята только переменная',
    code: `function run() {
  try { g(); } catch (e) { console.log(e.name); }
  var g = function () { return 1; };
  console.log(g());
}
run();`,
    callLine: 6,
    outer: {},
    decls: [{ kind: 'var', name: 'g', line: 3 }],
    ops: [
      { op: 'call', line: 2, name: 'g', returns: '1', try: true },
      { op: 'init', line: 3, name: 'g', text: FN },
      { op: 'call', line: 4, name: 'g', returns: '1' },
    ],
  },
  {
    id: 'typeof',
    label: 'typeof и TDZ',
    title: 'typeof безопасен для необъявленных имён, но не для TDZ',
    code: `function t() {
  console.log(typeof nope);
  try { console.log(typeof later); } catch (e) { console.log(e.name); }
  let later = 1;
  console.log(typeof later);
}
t();`,
    callLine: 7,
    outer: {},
    decls: [{ kind: 'let', name: 'later', line: 4 }],
    ops: [
      { op: 'logTypeof', line: 2, name: 'nope' },
      { op: 'logTypeof', line: 3, name: 'later', try: true },
      { op: 'init', line: 4, name: 'later', text: '1' },
      { op: 'logTypeof', line: 5, name: 'later' },
    ],
  },
];
